import { DatabaseSync } from 'node:sqlite'
import { randomUUID } from 'node:crypto'
import { isDeepStrictEqual } from 'node:util'
import { closeSync, openSync } from 'node:fs'
import * as S from './schema.js'
import { canonical, hash, nonce, merkle, signObject, verifyObject } from './identity.js'
import { ensure, initial, transition, negotiate, projection, restrict, active } from './policy.js'

const zero = '0'.repeat(64)
function workspaceId({ key, nonce }) {
  return hash({ key, nonce, protocol: 'baize/1' })
}
function replay(db, pin) {
  const s = initial()
  const ids = [],
    seen = new Map()
  let at = 0
  for (const row of db.prepare('SELECT seq,record FROM events ORDER BY seq').iterate()) {
    const e = S.event.parse(JSON.parse(row.record))
    const b = e.body
    ensure(canonical(e) === row.record, 'Non-canonical record')
    ensure(
      row.seq === ids.length + 1 &&
        b.seq === row.seq &&
        b.prev === (ids.at(-1) ?? zero) &&
        b.at >= at,
      'Broken log sequence'
    )
    ensure(b.workspace === pin, 'Unexpected workspace')
    if (!ids.length) ensure(workspaceId(b) === pin && b.command.type === 'init', 'Invalid genesis')
    verifyObject('event', b, e.signature)
    ensure(!seen.has(b.operation), 'Repeated operation')
    const id = hash(e)
    transition(s, b, id)
    ids.push(id)
    seen.set(b.operation, e)
    at = b.at
  }
  ensure(ids.length > 0, 'Missing genesis')
  return { s, ids, seen, at }
}
function result(e) {
  const receipt = {
    operation: e.body.operation,
    seq: e.body.seq,
    id: hash(e),
    workspace: e.body.workspace,
    executionAuthorized: false
  }
  if (e.body.command.type === 'invite')
    receipt.invitation = 'baize://join/' + Buffer.from(canonical(e)).toString('base64url')
  return receipt
}
function write(db, e) {
  db.prepare('INSERT INTO events(seq,record) VALUES(?,?)').run(e.body.seq, canonical(e))
  return result(e)
}
function signEvent(signer, body) {
  return { body, signature: signObject(signer, 'event', body) }
}
function proof(signer, workspace) {
  signObject(signer, 'read', { workspace, nonce: nonce(), key: signer.key })
}
function check(snapshot, mark) {
  if (!mark) return
  const { signature, ...b } = S.checkpoint.parse(mark)
  const { s, ids } = snapshot
  ensure(b.key === s.owner && b.workspace === s.workspace, 'Wrong checkpoint origin')
  verifyObject('checkpoint', b, signature)
  ensure(
    b.seq > 0 &&
      b.seq <= ids.length &&
      ids[b.seq - 1] === b.head &&
      merkle(ids.slice(0, b.seq)) === b.root,
    'Checkpoint mismatch or rollback'
  )
}
function open(path) {
  const db = new DatabaseSync(path, {
    enableDoubleQuotedStringLiterals: false,
    allowExtension: false
  })
  db.exec('PRAGMA busy_timeout=5000; PRAGMA trusted_schema=OFF; PRAGMA synchronous=FULL')
  return db
}
export function createBoard(path, owner, policy) {
  const command = S.command.parse({ type: 'init', policy })
  restrict(null, owner, command)
  const seed = { key: owner.key, nonce: nonce() }
  const body = S.body.parse({
    ...seed,
    workspace: workspaceId(seed),
    v: 1,
    operation: 'op-' + randomUUID(),
    prev: zero,
    seq: 1,
    at: Date.now(),
    command
  })
  const e = signEvent(owner, body)
  transition(initial(), body, hash(e))
  if (path !== ':memory:') closeSync(openSync(path, 'wx', 0o600))
  const db = open(path)
  try {
    db.exec('CREATE TABLE events(seq INTEGER PRIMARY KEY,record TEXT NOT NULL) STRICT')
    write(db, e)
    return new Board(db, body.workspace)
  } catch (error) {
    db.close()
    throw error
  }
}
export function openBoard(path, pin, checkpoint) {
  S.digest.parse(pin)
  closeSync(openSync(path, 'r'))
  const board = new Board(open(path), pin, checkpoint)
  try {
    board.verify()
    return board
  } catch (error) {
    board.close()
    throw error
  }
}

class Board {
  #db
  #pin
  #mark
  constructor(db, pin, mark) {
    this.#db = db
    this.#pin = pin
    this.#mark = mark ? S.checkpoint.parse(mark) : undefined
  }
  get workspace() {
    return this.#pin
  }
  close() {
    this.#db.close()
  }
  #read() {
    const snapshot = replay(this.#db, this.#pin)
    check(snapshot, this.#mark)
    return snapshot
  }
  verify(mark) {
    const log = this.#read()
    check(log, mark)
    return {
      workspace: this.#pin,
      seq: log.ids.length,
      head: log.ids.at(-1),
      root: merkle(log.ids)
    }
  }
  checkpoint(owner) {
    const log = this.#read()
    ensure(log.s.owner === owner.key, 'Owner required')
    const body = {
      v: 1,
      workspace: this.#pin,
      seq: log.ids.length,
      head: log.ids.at(-1),
      root: merkle(log.ids),
      key: owner.key
    }
    return { ...body, signature: signObject(owner, 'checkpoint', body) }
  }
  anchor(mark) {
    const log = this.#read()
    ensure(log.s.policy.mode === 'partner' && mark, 'Partner checkpoint required')
    check(log, mark)
    return { root: mark.root }
  }
  view(signer) {
    const { s, ids, at } = this.#read()
    proof(signer, this.#pin)
    const now = Date.now()
    ensure(now >= at, 'Clock moved backwards')
    return projection(s, signer, now, ids.length)
  }
  history(owner, task) {
    S.label.parse(task)
    const { s, seen } = this.#read()
    ensure(owner.key === s.owner, 'Owner required')
    proof(owner, this.#pin)
    ensure(s.tasks.has(task), 'Unknown task')
    const entries = []
    const authors = new Set()
    const methods = new Set()
    for (const e of seen.values()) {
      const c = e.body.command
      if (c.task !== task) continue
      authors.add(e.body.key)
      if (c.owner) authors.add(c.owner)
      if (c.to) authors.add(c.to)
      if (c.type === 'suggest') methods.add(hash(e))
    }
    for (const e of seen.values()) {
      const c = e.body.command
      const memberChange = ['invite', 'join', 'leave', 'narrow', 'revoke'].includes(c.type)
      if (
        c.task === task ||
        methods.has(c.suggestion) ||
        (memberChange && authors.has(c.key ?? e.body.key))
      ) {
        entries.push({ id: hash(e), ...e })
      }
    }
    return {
      workspace: this.#pin,
      task,
      entries,
      card: projection(s, owner, Date.now(), seen.size).cards.find((c) => c.task === task)
    }
  }
  // Local owner report. Never registered as an agent tool.
  roster(owner) {
    const { s, at } = this.#read()
    ensure(s.owner === owner.key, 'Owner required')
    proof(owner, this.#pin)
    const now = Date.now()
    ensure(now >= at, 'Clock moved backwards')
    const candidates = []
    for (const [key, m] of s.members) {
      if (!active(s, key, now)) continue
      const { role, actions, skills, share } = m
      const cards = projection(s, { key, profile: { role, actions, skills, share } }, now, 0).cards
      candidates.push({
        key,
        tasks: cards.filter((t) => t.actions.includes('claim')).map((t) => t.task)
      })
    }
    return { candidates, suggestions: [...s.suggestions].map(([id, value]) => ({ id, ...value })) }
  }
  preview(signer, link) {
    const { s, at } = this.#read()
    const prefix = 'baize://join/'
    ensure(
      typeof link === 'string' && link.startsWith(prefix) && link.length < 16384,
      'Malformed invitation'
    )
    const e = S.event.parse(
      JSON.parse(Buffer.from(link.slice(prefix.length), 'base64url').toString())
    )
    verifyObject('event', e.body, e.signature)
    const c = e.body.command
    const now = Date.now()
    ensure(
      e.body.workspace === this.#pin &&
        e.body.key === s.owner &&
        c.type === 'invite' &&
        c.key === signer.key &&
        s.invites.get(signer.key)?.id === hash(e) &&
        c.expires > now &&
        now >= at,
      'Wrong, expired or consumed invitation'
    )
    return { invite: hash(e), expires: c.expires, ...negotiate(signer.profile, c) }
  }
  join(signer, link, operation) {
    const { invite, grant } = this.preview(signer, link)
    return this.act(signer, { type: 'join', invite, ...grant }, operation)
  }
  act(signer, input, operation = 'op-' + randomUUID()) {
    const command = S.command.parse(input)
    ensure(command.type !== 'init', 'Cannot initialize twice')
    const { s, ids, seen, at } = this.#read()
    const old = seen.get(operation)
    if (old) {
      ensure(
        old.body.key === signer.key && isDeepStrictEqual(old.body.command, command),
        'Operation conflict'
      )
      proof(signer, this.#pin)
      return result(old)
    }
    const now = Date.now()
    ensure(now >= at, 'Clock moved backwards')
    restrict(s, signer, command, now)
    const body = S.body.parse({
      v: 1,
      workspace: this.#pin,
      operation,
      at: now,
      key: signer.key,
      seq: ids.length + 1,
      prev: ids.at(-1),
      nonce: nonce(),
      command
    })
    transition(s, body, 'preview')
    // Do not hold a write transaction during card/PIN interaction.
    const e = signEvent(signer, body)
    this.#db.exec('BEGIN IMMEDIATE')
    try {
      const fresh = this.#read()
      const clock = Date.now()
      ensure(fresh.ids.at(-1) === body.prev && clock >= now, 'Board changed while signing')
      if (command.type === 'deliver' && command.proposal)
        ensure(clock < now + fresh.s.policy.gateMs, 'Proposal expired while signing')
      // Expiry, authority, asset revision and bounds are checked at the commit point.
      const live = { ...body, at: clock }
      restrict(fresh.s, signer, command, clock)
      transition(fresh.s, live, hash(e))
      const receipt = write(this.#db, e)
      this.#db.exec('COMMIT')
      return receipt
    } catch (error) {
      this.#db.exec('ROLLBACK')
      throw error
    }
  }
}
