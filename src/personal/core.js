import { DatabaseSync } from 'node:sqlite'
import { resolve, basename, dirname, join } from 'node:path'
import { existsSync, mkdirSync, realpathSync } from 'node:fs'
import { homedir } from 'node:os'
import { z } from 'zod'
import { nonce, sha256 } from '../identity.js'
export const actions = [
  'read',
  'edit',
  'test',
  'draft',
  'deliver',
  'publish',
  'contact',
  'spend',
  'share',
  'externalModel',
  'delegate',
  'promise'
]
export const scopes = ['personal', 'organization', 'project', 'task', 'agent']
export const decision = z.enum(['allow', 'ask', 'deny'])
export const operation = z.enum(actions)
const field = z.string().trim().min(1).max(180)
export const policy = z.strictObject({
  rules: z.partialRecord(operation, decision).default({}),
  cents: z.int().nonnegative().optional(),
  expires: z.int().positive().optional()
})
export const boundaries = z.strictObject(
  Object.fromEntries(scopes.map((s) => [s, policy.optional()]))
)
export const intent = z.strictObject({
  action: operation,
  agent: field.default('local'),
  target: field.default('current'),
  version: field.default('working'),
  cost: z.int().nonnegative().default(0),
  environment: field.default('local'),
  sensitive: z.boolean().default(false)
})
export const transfer = z.strictObject({
  format: z.literal('baize.personal/1'),
  personal: policy,
  project: policy
})
export const templates = {
  development: { edit: 'allow', test: 'allow', publish: 'ask' },
  research: { read: 'allow', draft: 'allow', share: 'ask', externalModel: 'ask' },
  marketing: { draft: 'allow', publish: 'ask', spend: 'ask' },
  hiring: { draft: 'allow', contact: 'ask', promise: 'ask', share: 'deny' }
}
export function projectRoot(path) {
  let p = realpathSync(resolve(path)),
    start = p
  while (true) {
    if (['.git', '.baize-project'].some((x) => existsSync(join(p, x)))) return p
    if (dirname(p) === p) return start
    p = dirname(p)
  }
}
export function evaluate(layers, input, now = Date.now()) {
  const levels = boundaries.parse(layers),
    op = intent.parse(input)
  const reasons = []
  let cents = null,
    expires = null,
    permit = false
  for (const s of scopes) {
    const p = levels[s]
    if (!p) continue
    const d = p.rules[op.action]
    if (d === 'allow' && ['personal', 'project'].includes(s)) permit = true
    if (d && d !== 'allow') reasons.push({ scope: s, decision: d, reason: 'rule' })
    if (p.cents != null) cents = Math.min(cents ?? p.cents, p.cents)
    if (p.expires != null) expires = Math.min(expires ?? p.expires, p.expires)
  }
  if (expires !== null && expires <= now)
    reasons.push({ scope: 'time', decision: 'deny', reason: 'expired' })
  if (cents != null && op.cost > cents)
    reasons.push({ scope: 'budget', decision: 'deny', reason: 'limit' })
  if (!permit && !reasons.length)
    reasons.push({ scope: 'default', decision: 'ask', reason: 'no prior allow' })
  if (op.sensitive || op.action === 'promise' || (op.cost > 0 && cents === null))
    reasons.push({ scope: 'context', decision: 'ask', reason: 'new exposure' })
  return {
    effect: reasons.some((r) => r.decision === 'deny') ? 'deny' : reasons.length ? 'ask' : 'allow',
    reasons,
    cents,
    expires
  }
}
export function diff(before, after) {
  return [...actions, 'cents', 'expires'].flatMap((k) => {
    const prev = k in before.rules ? before.rules[k] : (before[k] ?? null)
    const next = k in after.rules ? after.rules[k] : (after[k] ?? null)
    return prev === next ? [] : [{ key: k, before: prev, after: next }]
  })
}
export function personal({
  home = process.env.BAIZE_PERSONAL_HOME || join(homedir(), '.baize', 'personal'),
  cwd = process.cwd()
} = {}) {
  const path = projectRoot(cwd)
  const project = sha256(process.platform === 'win32' ? path.toLowerCase() : path)
  mkdirSync(home, { recursive: true, mode: 0o700 })
  const db = new DatabaseSync(join(home, 'personal.db'))
  db.exec(`PRAGMA busy_timeout=3000;
 CREATE TABLE IF NOT EXISTS policies(scope TEXT PRIMARY KEY, policy TEXT NOT NULL, revision TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS approvals(id TEXT PRIMARY KEY, fingerprint TEXT NOT NULL, expires INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS choices(project TEXT, action TEXT, choice TEXT, at INTEGER);`)
  const scope = (k) => (k === 'personal' ? 'user' : 'project/' + project)
  const row = (k) => db.prepare('SELECT * FROM policies WHERE scope=?').get(scope(k))
  function current() {
    const a = row('personal'),
      b = row('project')
    return {
      format: 'baize.personal/1',
      personal: policy.parse(JSON.parse(a?.policy || '{}')),
      project: policy.parse(JSON.parse(b?.policy || '{}')),
      revision: sha256([a?.revision, b?.revision, project].join('/')),
      projectName: basename(path),
      projectId: project
    }
  }
  const portable = () => {
    const { format, personal, project } = current()
    return { format, personal, project }
  }
  const preview = (data) => {
    const s = current(),
      p = transfer.parse(data)
    return {
      revision: s.revision,
      personal: diff(s.personal, p.personal),
      project: diff(s.project, p.project)
    }
  }
  function transaction(fn) {
    db.exec('BEGIN IMMEDIATE')
    try {
      const v = fn()
      db.exec('COMMIT')
      return v
    } catch (e) {
      db.exec('ROLLBACK')
      throw e
    }
  }
  function save(data, revision) {
    return transaction(() => {
      const p = transfer.parse(data),
        d = preview(p)
      if (d.revision !== revision) throw Error('Rules changed. Review again.')
      for (const k of ['personal', 'project'])
        if (d[k].length)
          db.prepare('INSERT OR REPLACE INTO policies VALUES(?,?,?)').run(
            scope(k),
            JSON.stringify(p[k]),
            nonce()
          )
      return current()
    })
  }
  function check(input, context = {}) {
    const s = current(),
      op = intent.parse(input)
    const c = boundaries.omit({ personal: true, project: true }).parse(context)
    const levels = { personal: s.personal, project: s.project, ...c }
    return {
      ...evaluate(levels, op),
      fingerprint: sha256(JSON.stringify([s.revision, op, c])),
      projectName: s.projectName
    }
  }
  function approve(input, context, fingerprint) {
    return transaction(() => {
      const d = check(input, context)
      if (
        d.effect !== 'ask' ||
        d.fingerprint !== fingerprint ||
        d.reasons.some((x) => ['organization', 'task', 'agent'].includes(x.scope))
      )
        throw Error('Approval is stale or not available')
      const ticket = nonce()
      db.prepare('DELETE FROM approvals WHERE expires<=?').run(Date.now())
      db.prepare('INSERT INTO approvals VALUES(?,?,?)').run(
        sha256(ticket),
        d.fingerprint,
        Date.now() + 300000
      )
      db.prepare('INSERT INTO choices VALUES(?,?,?,?)').run(
        project,
        input.action,
        'once',
        Date.now()
      )
      return { ticket }
    })
  }
  function consume(input, context, ticket) {
    return transaction(() => {
      const d = check(input, context)
      const once =
        d.effect === 'ask' &&
        ticket &&
        db
          .prepare('DELETE FROM approvals WHERE id=? AND fingerprint=? AND expires>?')
          .run(sha256(ticket), d.fingerprint, Date.now()).changes === 1
      return { ...d, authorized: d.effect === 'allow' || !!once }
    })
  }
  const suggestions = () =>
    db
      .prepare(
        'SELECT action,COUNT(*) AS times FROM choices WHERE project=? AND at>? GROUP BY action HAVING COUNT(*)>=3'
      )
      .all(project, Date.now() - 30 * 86400000)
  return {
    current,
    portable,
    preview,
    save,
    check,
    approve,
    consume,
    suggestions,
    close: () => db.close()
  }
}
