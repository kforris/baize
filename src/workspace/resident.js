import { workspaceChecks } from '../personal/operations.js'
import { DatabaseSync } from 'node:sqlite'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { mkdirSync } from 'node:fs'
import { setTimeout as wait } from 'node:timers/promises'
import { sha256 } from '../identity.js'
import { digest } from '../schema.js'
import { personal } from '../personal/core.js'
import { report } from './store.js'
import { z } from 'zod'
const cents = z.int().nonnegative()
export function resident({
  root,
  call,
  identity,
  check,
  budget = 0,
  cost = 0,
  compose,
  now = Date.now,
  direct = false
}) {
  cents.parse(cost)
  cents.parse(budget)
  mkdirSync(root, { recursive: true, mode: 0o700 })
  const db = new DatabaseSync(join(root, 'resident.db'))
  db.exec(`PRAGMA busy_timeout=3000;
 CREATE TABLE IF NOT EXISTS jobs(id TEXT PRIMARY KEY, state TEXT, tries INTEGER, next INTEGER, spent INTEGER, receipt TEXT);
 CREATE TABLE IF NOT EXISTS control(id INTEGER PRIMARY KEY, paused INTEGER);
 INSERT OR IGNORE INTO control VALUES(1,0);`)
  const paused = () => !!db.prepare('SELECT paused FROM control').get().paused
  const stop = (value) => db.prepare('UPDATE control SET paused=?').run(value ? 1 : 0)
  const spent = () => db.prepare('SELECT COALESCE(SUM(spent),0) AS amount FROM jobs').get().amount
  const get = (id) => db.prepare('SELECT * FROM jobs WHERE id=?').get(id)
  const status = () => ({
    paused: paused(),
    budget,
    spent: spent(),
    jobs: db
      .prepare('SELECT id,state,tries,next,spent,receipt FROM jobs ORDER BY rowid DESC LIMIT 100')
      .all()
  })
  function reserve(id) {
    db.exec('BEGIN IMMEDIATE')
    try {
      const job = get(id)
      if (paused() || (job && (job.state !== 'retry' || job.next > now()))) return false
      if (cost > budget - spent()) return false
      db.prepare(
        `INSERT INTO jobs VALUES(?,'running',1,0,?,NULL)
 ON CONFLICT(id) DO UPDATE SET state='running',tries=tries+1,spent=spent+excluded.spent`
      ).run(id, cost)
      return true
    } finally {
      db.exec('COMMIT')
    }
  }
  const mark = (id, state, next = 0, receipt = null) =>
    db.prepare('UPDATE jobs SET state=?,next=?,receipt=? WHERE id=?').run(state, next, receipt, id)
  const ok = (action, args, price = 0) =>
    !paused() &&
    workspaceChecks(check, action, args, { agent: identity, cost: price }).every(
      (r) => r.effect === 'allow'
    )
  async function tick() {
    if (!ok('inbox', {})) return status()
    const inbox = await call('inbox', {})
    for (const r of inbox.requests) {
      if (paused()) break
      const request = r.request
      if (
        r.state === 'offered' &&
        r.match.eligible &&
        r.match.mode !== 'read' &&
        ok('apply', { request, mode: 'draft' })
      ) {
        await call('apply', {
          request,
          mode: 'draft',
          hours: 2,
          plan: '整理任务要点和验收清单，仅交给本人复核。'
        })
        continue
      }
      if (r.state !== 'active' || r.grant.until <= now() || !r.readable) continue
      const action = r.grant.mode
      if (action !== 'draft' && !(direct && action === 'deliver')) continue
      if (!ok('view', { request })) continue
      const v = await call('view', { request })
      if (v.state !== 'open' || v.due <= now() || v.mode !== action) continue
      const turn = v.turn,
        id = sha256(JSON.stringify([identity, request, turn, action]))
      const permitted = () => ok(action, { request, turn }, cost)
      if (!permitted() || !reserve(id)) continue
      let sent = false
      try {
        const text = report.parse(
          await compose({ id, terms: v.terms, feedback: v.feedback, action, cost })
        )
        if (!permitted()) {
          mark(id, 'stopped')
          continue
        }
        const fresh = await call('view', { request })
        if (
          !permitted() ||
          fresh.turn !== turn ||
          fresh.state !== 'open' ||
          fresh.mode !== action ||
          fresh.due <= now() ||
          r.grant.until <= now()
        ) {
          mark(id, 'stopped')
          continue
        }
        sent = true
        if (action === 'draft') {
          await call('draft', { request, turn, text })
          mark(id, 'drafted')
        } else {
          const { claim } = await call('claim', { request, turn })
          if (!permitted()) {
            mark(id, 'review')
            continue
          }
          const res = await call('deliver', { request, claim, text })
          mark(id, 'delivered', 0, res.receipt)
        }
      } catch (error) {
        const tries = get(id).tries
        if (!sent && error.retryable === true && tries < 3)
          mark(id, 'retry', now() + 1000 * 2 ** tries)
        else mark(id, 'review')
      }
    }
    return status()
  }
  return { tick, status, stop, close: () => db.close() }
}
export function localOutline({ terms, feedback }) {
  return [
    terms.title,
    '工作清单',
    ...terms.brief
      .split(/[\n。]+/)
      .filter(Boolean)
      .map((x) => '□ ' + x.trim()),
    '验收要点',
    terms.criterion,
    feedback && '上次修改意见\n' + feedback
  ]
    .filter(Boolean)
    .join('\n\n')
}
export async function runResident(cmd = 'once') {
  const root = process.env.BAIZE_RESIDENT_HOME || join(homedir(), '.baize', 'resident')
  const base = process.env.BAIZE_ORIGIN
  const worker = cmd === 'once' || cmd === 'run'
  const token = worker ? digest.parse(process.env.BAIZE_AGENT_TOKEN) : ''
  if (
    worker &&
    (new URL(base).origin !== base ||
      !(base.startsWith('https://') || /^http:\/\/127\.0\.0\.1:\d+$/.test(base)))
  )
    throw Error('Use a local or HTTPS workspace')
  const p = worker ? personal() : null
  async function call(action, body) {
    const r = await fetch(base + '/api/native/' + action, {
      method: 'POST',
      redirect: 'error',
      signal: AbortSignal.timeout(10000),
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
      body: JSON.stringify(body)
    })
    if (!r.ok) throw Error('Workspace unavailable or grant changed')
    return r.json()
  }
  const runner = resident({
    root,
    call,
    identity: sha256(base + '/' + token),
    check: p?.check,
    compose: localOutline
  })
  let closing = false
  const halt = () => {
    closing = true
    runner.stop(true)
  }
  try {
    if (!['once', 'run', 'pause', 'resume', 'status'].includes(cmd))
      throw Error('resident once | run | pause | resume | status')
    if (cmd === 'pause' || cmd === 'resume') runner.stop(cmd === 'pause')
    if (cmd === 'once') return await runner.tick()
    if (cmd !== 'run') return runner.status()
    process.once('SIGINT', halt)
    process.once('SIGTERM', halt)
    console.error('Listening for approved private drafts. Ctrl+C pauses work.')
    let delay = 3000
    while (!closing) {
      try {
        await runner.tick()
        delay = 3000
      } catch {
        console.error('Check server and pairing. Will retry.')
        delay = Math.min(delay * 2, 60000)
      }
      if (!closing) await wait(delay)
    }
  } finally {
    runner.close()
    p?.close()
    process.off('SIGINT', halt)
    process.off('SIGTERM', halt)
  }
}
