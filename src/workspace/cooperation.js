import { DatabaseSync } from 'node:sqlite'
import { z } from 'zod'
import { sha256, nonce } from '../identity.js'
// One SQLite file per project. Call only from a host that authenticates each subject.
const label = z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,79}$/)
const amount = z.int().nonnegative()
const text = z.string().trim().min(1).max(1200)
const scope = z.strictObject({
  until: z.int().positive(),
  budget: amount,
  skills: z.array(label).min(1).max(16),
  rights: z
    .array(z.enum(['read', 'write', 'spend', 'delegate']))
    .min(1)
    .max(4)
})
function ensure(ok, why = 'Access denied') {
  if (!ok) throw Error(why)
}
const find = (s, id) => s.grants.find((g) => g.actor === id)
function active(s, id, right) {
  let g = find(s, id),
    chain = []
  while (g) {
    ensure(!g.revoked && g.until > Date.now() && g.rights.includes(right))
    chain.push(g)
    g = g.parent ? find(s, g.parent) : null
  }
  ensure(chain.length > 0 && chain.at(-1).parent === null)
  return chain
}
function reviewer(s, id) {
  ensure(id === s.reviewer)
}
function open(s) {
  ensure(!s.accepted && s.due > Date.now(), 'Project closed')
}
function append(s, actor, type, note) {
  const entry = { actor, type, note: text.parse(note), at: Date.now(), version: s.posts.length + 1 }
  s.posts.push(entry)
  return entry.version
}
export function cooperation(file, initial) {
  const db = new DatabaseSync(file)
  db.exec(`PRAGMA busy_timeout=6000;
   CREATE TABLE IF NOT EXISTS project(id INTEGER PRIMARY KEY CHECK(id=1),body TEXT NOT NULL);`)
  const get = () =>
    JSON.parse(db.prepare('SELECT body FROM project WHERE id=1').get()?.body || 'null')
  // No async or external calls under the lock. Each writer reloads the latest grants and budget.
  function commit(change) {
    db.exec('BEGIN IMMEDIATE')
    try {
      const s = get()
      ensure(s, 'Unknown project')
      const result = change(s)
      db.prepare('UPDATE project SET body=? WHERE id=1').run(JSON.stringify(s))
      db.exec('COMMIT')
      return result
    } catch (e) {
      db.exec('ROLLBACK')
      throw e
    }
  }
  try {
    if (initial) {
      const setup = z
        .strictObject({
          summary: text,
          reviewer: label,
          owner: label,
          due: z.int().positive(),
          budget: amount,
          skills: z.array(label).min(1).max(16)
        })
        .parse(initial)
      const { owner, reviewer, due, budget, skills } = setup
      ensure(owner !== reviewer && due > Date.now(), 'Invalid project')
      const grant = {
        actor: owner,
        parent: null,
        rights: ['read', 'write', 'spend', 'delegate'],
        skills,
        budget,
        spent: 0,
        until: due
      }
      const s = {
        ...setup,
        id: nonce(),
        spent: 0,
        directory: [],
        grants: [grant],
        jobs: [],
        posts: [],
        transfers: [],
        lessons: []
      }
      db.prepare('INSERT INTO project VALUES(1,?)').run(JSON.stringify(s))
    }
    ensure(get(), 'Unknown project')
  } catch (e) {
    db.close()
    throw e
  }
  function volunteer(actor, skills) {
    return commit((s) => {
      open(s)
      label.parse(actor)
      ensure(actor !== s.reviewer && !find(s, actor))
      const row = { actor, skills: z.array(label).min(1).max(16).parse(skills) }
      s.directory = s.directory.filter((d) => d.actor !== actor).concat(row)
    })
  }
  function grant(actor, child, terms) {
    return commit((s) => {
      open(s)
      const direct = actor === s.reviewer
      const chain = direct
        ? [
            {
              until: s.due,
              skills: s.skills,
              rights: ['read', 'write', 'spend', 'delegate'],
              budget: s.budget,
              spent: s.spent
            }
          ]
        : active(s, actor, 'delegate')
      const [parent] = chain
      const g = scope.parse(terms)
      const d = s.directory.find((x) => x.actor === child)
      ensure(d && !find(s, child) && child !== s.reviewer)
      ensure(
        g.until > Date.now() &&
          g.until <= parent.until &&
          g.budget <= Math.min(s.budget - s.spent, ...chain.map((p) => p.budget - p.spent)),
        'Limit exceeded'
      )
      ensure(
        g.rights.every((p) => parent.rights.includes(p)) &&
          g.skills.every((k) => parent.skills.includes(k) && d.skills.includes(k))
      )
      s.grants.push({ ...g, actor: child, parent: direct ? null : actor, spent: 0 })
    })
  }
  function revoke(actor, child) {
    return commit((s) => {
      const g = find(s, child)
      ensure(g && !g.revoked)
      if (actor !== s.reviewer) {
        active(s, actor, 'delegate')
        ensure(g.parent === actor)
      }
      g.revoked = true
    })
  }
  function board(actor) {
    const s = get()
    if (actor !== s.reviewer) active(s, actor, 'read')
    const { id, summary, owner, due, spent, budget, posts, accepted } = s
    return {
      id,
      summary,
      owner,
      due,
      spent,
      budget,
      posts,
      accepted,
      transfer: s.transfer,
      jobs: s.jobs.map(({ actor, key, cost, status, version }) => ({
        actor,
        key,
        cost,
        status,
        version
      }))
    }
  }
  function post(actor, type, note) {
    return commit((s) => {
      open(s)
      active(s, actor, 'write')
      z.enum(['question', 'evidence', 'disagreement', 'proposal']).parse(type)
      return append(s, actor, type, note)
    })
  }
  function reserve(actor, task, registry) {
    const plan = z
      .strictObject({ key: label, skill: label, instruction: text, cost: amount })
      .parse(task)
    return commit((s) => {
      open(s)
      if (registry) {
        const sender = actor
        active(s, sender, 'delegate')
        const existing = s.jobs.find((j) => j.key === plan.key)
        const available = s.grants
          .filter(
            (g) => g.parent === sender && registry.has(g.actor) && g.skills.includes(plan.skill)
          )
          .filter((g) => {
            if (existing && existing.actor !== g.actor) return false
            try {
              const path = active(s, g.actor, 'write')
              if (plan.cost) active(s, g.actor, 'spend')
              return !!existing || path.every((parent) => parent.budget - parent.spent >= plan.cost)
            } catch {
              return false
            }
          })
        ensure(available.length, 'No eligible assistant')
        actor = available.sort((a, b) => a.spent - b.spent)[0].actor
      }
      const chain = active(s, actor, 'write')
      ensure(chain[0].skills.includes(plan.skill))
      const hash = sha256(JSON.stringify([actor, plan]))
      const old = s.jobs.find((j) => j.key === plan.key)
      if (old) {
        ensure(old.hash === hash, 'Work key conflict')
        return { status: old.status, version: old.version }
      }
      if (plan.cost) active(s, actor, 'spend')
      ensure(
        s.budget - s.spent >= plan.cost && chain.every((g) => g.budget - g.spent >= plan.cost),
        'Budget exhausted'
      )
      for (const g of chain) g.spent += plan.cost
      s.spent += plan.cost
      s.jobs.push({ actor, key: plan.key, hash, status: 'uncertain', cost: plan.cost })
      return { status: 'reserved', actor, input: { summary: s.summary, ...plan } }
    })
  }
  function finish(actor, key, note) {
    return commit((s) => {
      open(s)
      const j = s.jobs.find((job) => job.key === key)
      ensure(j && (actor === s.reviewer || actor === j.actor))
      if (actor !== s.reviewer) active(s, actor, 'write')
      if (j.status === 'uncertain') {
        j.version = append(s, actor, 'evidence', note)
        j.status = 'recorded'
      }
      return { status: j.status, version: j.version }
    })
  }
  async function run(actor, task, worker) {
    ensure(typeof worker === 'function')
    const r = reserve(actor, task)
    if (r.status !== 'reserved') return r
    const key = r.input.key
    const evidence = await worker(r.input)
    return finish(actor, key, evidence)
  }
  async function dispatch(sender, task, workers) {
    ensure(workers instanceof Map)
    const registry = new Map(workers)
    ensure([...registry.values()].every((x) => typeof x === 'function'))
    const r = reserve(sender, task, registry)
    if (r.status !== 'reserved') return r
    const key = r.input.key
    const evidence = await registry.get(r.actor)(r.input)
    return finish(r.actor, key, evidence)
  }
  function transfer(actor, next) {
    return commit((s) => {
      open(s)
      reviewer(s, actor)
      ensure(next !== s.owner)
      active(s, next, 'read')
      active(s, next, 'write')
      s.transfer = { id: nonce(), from: s.owner, to: next, consent: [] }
      return s.transfer.id
    })
  }
  function confirm(actor, id) {
    return commit((s) => {
      open(s)
      const x = s.transfer
      ensure(x && x.id === id && [x.from, x.to].includes(actor) && !x.consent.includes(actor))
      active(s, x.to, 'read')
      active(s, x.to, 'write')
      x.consent.push(actor)
      if (x.consent.length === 2) {
        s.owner = x.to
        s.transfers.push(x)
        delete s.transfer
      }
      return s.owner
    })
  }
  function accept(actor, version, conclusion) {
    return commit((s) => {
      open(s)
      reviewer(s, actor)
      ensure(!s.transfer && s.jobs.every((j) => j.status === 'recorded'), 'Open obligations')
      ensure(
        s.posts.at(-1)?.type === 'proposal' && s.posts.length === version,
        'Review the current proposal'
      )
      active(s, s.owner, 'write')
      active(s, s.posts.at(-1).actor, 'write')
      s.accepted = { version, conclusion: text.parse(conclusion), at: Date.now() }
      return s.accepted
    })
  }
  function approveLesson(actor, version, lesson, limits) {
    return commit((s) => {
      reviewer(s, actor)
      ensure(s.accepted && s.accepted.version === version)
      const data = {
        source: s.id.slice(0, 24),
        version,
        lesson: text.max(500).parse(lesson),
        limits: text.max(300).parse(limits)
      }
      const id = 'baize.' + sha256(JSON.stringify(data)).slice(0, 24)
      if (!s.lessons.some((x) => x.id === id)) s.lessons.push({ id, ...data })
      return id
    })
  }
  function lesson(actor, id) {
    const s = get()
    reviewer(s, actor)
    const row = s.lessons.find((x) => x.id === id)
    ensure(row)
    return row
  }
  return Object.freeze({
    summary: () => get().summary,
    discover: (skill) => {
      const s = get()
      return s.directory
        .filter((d) => d.skills.includes(skill) && !find(s, d.actor)?.revoked)
        .map((d) => d.actor)
    },
    volunteer,
    grant,
    revoke,
    board,
    post,
    run,
    dispatch,
    finish,
    transfer,
    confirm,
    accept,
    approveLesson,
    lesson,
    close: () => db.close()
  })
}
