import { exclusive } from './maintenance.js'
import { DatabaseSync } from 'node:sqlite'
import { createHmac } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { z } from 'zod'
import { createBoard, openBoard } from '../board.js'
import { createVault, hash, nonce, sha256, unlock } from '../identity.js'
import { summary, createHub, skill, access, hours } from './hub.js'
import { openAccounts } from './accounts.js'
import { digest } from '../schema.js'

const day = 86400000
const task = 'report'
const skills = ['reporting']
const share = ['digest']
const actions = ['own', 'claim', 'deliver', 'accept']
const profile = (role) => ({
  role: role === 'agent' ? 'agent' : 'human',
  skills,
  share,
  actions: role === 'owner' ? actions : ['claim', 'deliver']
})
const other = (role) => (role === 'owner' ? 'worker' : 'owner')
const field = (n) =>
  z
    .string()
    .trim()
    .min(1)
    .max(n)
    .refine((v) => !v.includes('\0'))
const obj = z.strictObject
export const report = field(12000)
const name = field(40)
const inputs = {
  create: obj({
    role: z.enum(['worker', 'owner']),
    name,
    title: field(100),
    brief: field(4000),
    criterion: field(1200),
    days: z.int().min(1).max(30),
    allowAgent: z.boolean()
  }),
  preview: obj({ id: digest, invite: digest }),
  join: obj({ id: digest, invite: digest, name }),
  view: obj({ id: digest }),
  rotate: obj({ id: digest }),
  cancel: obj({ id: digest }),
  submit: obj({ id: digest, turn: digest, text: report }),
  revise: obj({ id: digest, receipt: digest, text: field(1500) }),
  accept: obj({ id: digest, receipt: digest }),
  connect: obj({ id: digest, turn: digest }),
  disconnect: obj({ id: digest, generation: digest }),
  proposeTransfer: obj({ id: digest, turn: digest, member: digest }),
  confirmTransfer: obj({ id: digest, proposal: digest }),
  cancelTransfer: obj({ id: digest, proposal: digest }),
  comment: obj({ id: digest, text: field(2000) }),
  inviteReader: obj({ id: digest }),
  cancelReader: obj({ id: digest }),
  removeReader: obj({ id: digest, member: digest }),
  'agent/draft': obj({ id: digest, turn: digest, text: report }),
  'agent/view': obj({ id: digest }),
  'agent/claim': obj({ id: digest, turn: digest }),
  'agent/deliver': obj({ id: digest, claim: digest, text: report })
}

export class Problem extends Error {
  constructor(message, status = 409) {
    super(message)
    this.status = status
  }
}
function requireAccess(condition) {
  if (!condition) throw new Problem('无法访问。请核对邀请或在原浏览器打开。', 403)
}
function current(condition) {
  if (!condition) throw new Problem('工作进度已变化，请刷新后核对当前版本。')
}

// Only this service owns the signers. Browser and MCP sessions are separate
// capabilities. Neither API takes an arbitrary board command or signing key.
export function openStore(root) {
  mkdirSync(root, { recursive: true, mode: 0o700 })
  const keyFile = join(root, 'host.key')
  if (!existsSync(keyFile)) writeFileSync(keyFile, nonce(), { flag: 'wx', mode: 0o600 })
  const secret = digest.parse(readFileSync(keyFile, 'utf8'))
  const lock = exclusive(root)
  const db = new DatabaseSync(join(root, 'workspace.db'))
  db.exec(
    'CREATE TABLE IF NOT EXISTS rooms (id TEXT PRIMARY KEY, data TEXT NOT NULL) STRICT;' +
      'CREATE TABLE IF NOT EXISTS documents (id TEXT PRIMARY KEY, data TEXT NOT NULL) STRICT'
  )
  db.exec(
    'CREATE TABLE IF NOT EXISTS external_jobs(user TEXT, job TEXT, room TEXT, fingerprint TEXT, PRIMARY KEY(user,job)) STRICT'
  )
  const accounts = openAccounts(db, Problem)
  const cache = new Map()
  const invitation = (r) =>
    createHmac('sha256', secret)
      .update(r.id + '/' + r.slot)
      .digest('hex')
  const file = (r, part) => join(root, r.id + '.' + part)
  const save = (r) =>
    db.prepare('INSERT OR REPLACE INTO rooms VALUES (?, ?)').run(r.id, JSON.stringify(r))

  function signer(r, role) {
    const path = file(r, role + '.vault')
    if (!cache.has(path)) {
      if (!existsSync(path) && !r.pin) createVault(path, secret, profile(role))
      if (cache.size >= 24) cache.delete(cache.keys().next().value)
      cache.set(path, unlock(path, secret))
    }
    return cache.get(path)
  }

  // Persist the document before signing its digest. A failed write cannot
  // leave a signed receipt without a document. Never select text by filename.
  function put(r, text) {
    const doc = { room: r.id, salt: nonce(), text }
    const id = hash(doc)
    db.prepare('INSERT INTO documents VALUES (?, ?)').run(id, JSON.stringify(doc))
    return id
  }
  function read(r, id) {
    const doc = JSON.parse(
      db.prepare('SELECT data FROM documents WHERE id=?').get(id)?.data ?? 'null'
    )
    if (!doc || doc.room !== r.id || hash(doc) !== id)
      throw new Problem('内容与已签收的记录不一致，已暂停操作。')
    return doc.text
  }
  function criterion(r) {
    return (
      'c' +
      hash({ terms: r.terms, names: r.originalNames ?? r.names, due: r.due, id: r.id }).slice(1)
    )
  }
  function enroll(board, owner, member, expires) {
    const { invitation } = board.act(owner, {
      type: 'invite',
      key: member.key,
      ...member.profile,
      expires
    })
    board.join(member, invitation)
  }
  function start(r) {
    const owner = signer(r, 'owner')
    const worker = signer(r, 'worker')
    signer(r, 'agent')
    const board = createBoard(file(r, r.slot + '.db'), owner, {
      goal: r.terms.title,
      mode: 'internal',
      skills,
      actions,
      share,
      gateMs: 300000,
      simulator: { initial: 0, min: 0, max: 1, maxStep: 1 }
    })
    try {
      r.pin = board.workspace
      r.board = r.slot
      r.slot = null
      enroll(board, owner, worker, Number.MAX_SAFE_INTEGER)
      board.act(owner, {
        type: 'task',
        task,
        kind: 'report',
        owner: owner.key,
        skill: skills[0],
        criterion: criterion(r),
        due: r.due,
        depends: []
      })
      save(r)
    } finally {
      board.close()
    }
  }

  function inspect(r, board, owner, agent) {
    const { card, entries } = board.history(owner, task)
    current(card.criterion === criterion(r))
    const versions = []
    let turn
    for (const { id, body } of entries) {
      const c = body.command
      if (['task', 'revise', 'reopen'].includes(c.type)) turn = id
      if (c.type === 'deliver')
        versions.push({
          receipt: id,
          at: body.at,
          agent: body.key === agent.key,
          text: read(r, c.evidence)
        })
      if (c.type === 'revise') versions.at(-1).feedback = read(r, c.evidence)
      if (c.type === 'accept') versions.at(-1).accepted = body.at
    }
    return { card, turn, versions }
  }

  const readerLink = (r) =>
    createHmac('sha256', secret)
      .update('reader/' + r.id + '/' + r.readerSlot)
      .digest('hex')
  const validReader = (r) => r.readerSlot && r.readerUntil > Date.now()
  const memberRole = (r, id) =>
    ['owner', 'worker'].find((k) => r.members[k] === id) ||
    (Object.hasOwn(r.readers, id) ? 'reader' : null)
  function key(user) {
    return createHmac('sha256', secret)
      .update('account/' + user.id)
      .digest('hex')
  }

  // The public, single-browser API cannot supply an account or mint its capabilities.
  const hub = createHub({ db, secret, key, handle, invitation, Problem })
  function team(action, body, user) {
    if (action === 'preview') return handle('preview', body, null, {})
    requireAccess(user && !action.startsWith('agent/'))
    if (hub.supports(action)) return hub.team(action, body, user)
    const token = key(user)
    if (action === 'create' && body && Object.hasOwn(body, 'externalId')) {
      const { externalId, ...spec } = body
      if (
        !z
          .string()
          .regex(/^[a-zA-Z0-9_.-]{1,128}$/)
          .safeParse(externalId).success
      )
        throw new Problem('请使用稳定的外部编号。', 400)
      const fingerprint = sha256(JSON.stringify(spec, Object.keys(spec).sort()))
      db.exec('BEGIN IMMEDIATE')
      try {
        const old = db
          .prepare('SELECT * FROM external_jobs WHERE user=? AND job=?')
          .get(user.id, externalId)
        if (old) {
          current(old.fingerprint === fingerprint)
          const view = handle('view', { id: old.room }, token, user)
          db.exec('COMMIT')
          return { id: old.room, role: view.role }
        }
        const result = handle('create', { ...spec, name: user.name }, token, user)
        db.prepare('INSERT INTO external_jobs VALUES(?,?,?,?)').run(
          user.id,
          externalId,
          result.id,
          fingerprint
        )
        db.exec('COMMIT')
        return result
      } catch (e) {
        db.exec('ROLLBACK')
        throw e
      }
    }
    if (action === 'list') {
      const rooms = [],
        discover = []
      for (const { data } of db.prepare('SELECT data FROM rooms ORDER BY rowid DESC').all()) {
        const r = JSON.parse(data)
        if (!r.members) continue
        const role = memberRole(r, user.id)
        if (role) {
          const v = handle('view', { id: r.id }, token, user)
          rooms.push({
            id: r.id,
            role,
            names: r.names,
            terms: r.terms,
            theme: r.theme,
            listed: r.listed,
            state: v.state,
            active: !!v.invite,
            due: v.due,
            expires: v.expires,
            connected: !!v.connection,
            count: v.versions?.length,
            accepted: v.versions?.at(-1)?.accepted,
            agent: v.versions?.at(-1)?.agent,
            activity: [
              ...(r.comments || []).map((c) => c.at),
              ...(v.versions || []).flatMap((x) => [x.at, x.accepted]).filter(Boolean)
            ].filter((at) => at > Date.now() - 28 * day)
          })
        } else if (r.listed && r.slot && r.expires > Date.now()) {
          discover.push({
            id: r.id,
            terms: summary(r.terms),
            names: r.names,
            theme: r.theme,
            role: other(r.creator),
            expires: r.expires,
            invite: invitation(r)
          })
        }
      }
      return { rooms, discover }
    }
    if (action === 'create' || action === 'join') body = { ...body, name: user.name }
    return handle(action, body, token, user)
  }
  function handle(action, body, token, user = null, grant = null) {
    if (!Object.hasOwn(inputs, action)) throw new Problem('找不到这个操作。', 404)
    let schema = inputs[action]
    if (user && action === 'create')
      schema = schema.extend({
        required: z.array(skill).max(5).default([]),
        ceiling: access.default('deliver'),
        duration: hours.default(24),
        listed: z.boolean().default(false),
        theme: z.int().min(0).max(2).default(0)
      })
    if (user && action === 'connect')
      schema = schema.extend({
        hours: z.union([z.literal(2), z.literal(8), z.literal(24)]).default(2),
        mode: z.enum(['read', 'draft', 'deliver']).default('draft'),
        skills: z.array(skill).max(5).default([]),
        label: name.default('Agent')
      })
    const input = schema.safeParse(body)
    if (!input.success) throw new Problem('请检查必填项和文字长度。', 400)
    const p = input.data
    if (action !== 'preview') requireAccess(digest.safeParse(token).success)
    const session = token && sha256(token)
    if (action === 'create') {
      const { role, name, theme, listed, ...terms } = p
      const r = {
        id: nonce(),
        creator: role,
        ...(user ? { members: { [role]: user.id }, readers: {}, comments: [], theme, listed } : {}),
        names: { [role]: name },
        keys: { [role]: session },
        slot: nonce(),
        expires: Date.now() + 7 * day,
        terms
      }
      save(r)
      return { id: r.id, role }
    }
    const row = db.prepare('SELECT data FROM rooms WHERE id=?').get(p.id)
    requireAccess(row)
    const r = JSON.parse(row.data)
    const isAgent = action.startsWith('agent/')
    if (!isAgent) requireAccess(!!r.members === !!user)
    if (action === 'preview' || action === 'join') {
      if (user && validReader(r) && readerLink(r) === p.invite) {
        if (action === 'preview')
          return {
            terms: r.terms,
            role: 'reader',
            names: r.names,
            theme: r.theme,
            expires: r.readerUntil
          }
        requireAccess(!memberRole(r, user.id))
        r.readers[user.id] = user.name
        r.readerSlot = null
        save(r)
        return { id: r.id, role: 'reader' }
      }
      requireAccess(r.slot && r.expires > Date.now() && invitation(r) === p.invite)
      const role = other(r.creator)
      if (action === 'preview')
        return { terms: r.terms, role, names: r.names, expires: r.expires, theme: r.theme }
      if (user) r.members[role] = user.id
      requireAccess(session !== r.keys[r.creator])
      r.keys[role] = session
      r.names[role] = p.name
      r.due = Date.now() + r.terms.days * day
      start(r)
      return { id: r.id, role }
    }
    const role = isAgent
      ? 'agent'
      : user
        ? memberRole(r, user.id)
        : ['worker', 'owner'].find((k) => r.keys[k] === session)
    if (isAgent)
      requireAccess(
        r.agent?.key === session &&
          r.agent.until > Date.now() &&
          (!r.agent.client || hub.valid(r.agent.client))
      )
    requireAccess(role)
    const info = {
      id: r.id,
      terms: r.terms,
      names: r.names,
      role,
      ...(user ? { theme: r.theme, listed: r.listed } : {})
    }
    if (!r.pin) {
      requireAccess(role === r.creator)
      if (action === 'rotate') {
        r.slot = nonce()
        r.expires = Date.now() + 7 * day
        save(r)
      } else if (action === 'cancel') {
        r.slot = null
        save(r)
      } else current(action === 'view')
      const invite = r.slot && r.expires > Date.now() ? invitation(r) : null
      return { ...info, state: 'waiting', invite, expires: r.expires }
    }

    const board = openBoard(file(r, r.board + '.db'), r.pin)
    try {
      const owner = signer(r, 'owner')
      const agent = signer(r, 'agent')
      const actor = role === 'reader' ? null : signer(r, role)
      let { card, versions, turn } = inspect(r, board, owner, agent)
      const claimed = card.state === 'claimed' && card.worker === agent.key
      function removeAgent() {
        if (claimed) board.act(owner, { type: 'reopen', task, reason: 'disconnected' })
        board.act(owner, { type: 'revoke', key: agent.key })
        if (r.agent.request) hub.finish(r.agent.request)
        r.agent = null
        delete r.draft
        save(r)
      }
      if (
        r.agent &&
        (r.agent.until <= Date.now() || (r.agent.client && !hub.valid(r.agent.client))) &&
        !isAgent
      ) {
        removeAgent()
        ;({ card, versions, turn } = inspect(r, board, owner, agent))
      }
      const mine = () => board.view(actor).cards[0]
      if (isAgent) {
        const view = mine()
        requireAccess(view && card.state !== 'accepted')
        if (action === 'agent/view')
          return {
            terms: r.terms,
            due: r.due,
            turn,
            state: view.state,
            claim: view.claim,
            feedback: versions.at(-1)?.feedback,
            ...(r.members ? { mode: r.agent.mode } : {}),
            executionAuthorized: false
          }
        if (action === 'agent/draft') {
          requireAccess(r.agent.mode === 'draft')
          current(card.state === 'open' && turn === p.turn)
          r.draft = { text: p.text, at: Date.now() }
          save(r)
          return { saved: true, executionAuthorized: false }
        }
        requireAccess(!r.members || r.agent.mode === 'deliver')
        if (action === 'agent/claim') {
          current(turn === p.turn)
          if (view.claim) return { claim: view.claim }
          current(view.actions.includes('claim'))
          return { claim: board.act(actor, { type: 'claim', task }).id }
        }
        current(view.actions.includes('deliver') && p.claim === view.claim)
        const result = board.act(actor, {
          type: 'deliver',
          task,
          claim: p.claim,
          evidence: put(r, p.text)
        })
        return { receipt: result.id, executionAuthorized: false }
      }
      if (action === 'view') {
        const connection = r.agent && {
          until: r.agent.until,
          generation: r.agent.generation,
          ...(user ? { mode: r.agent.mode, label: r.agent.label } : {})
        }
        return {
          ...info,
          ...(user
            ? {
                comments: r.comments,
                transfer:
                  r.transfer?.turn === turn && card.state === 'open' ? r.transfer : undefined,
                handovers: r.handovers ?? [],
                readers: Object.entries(r.readers).map(([id, name]) => ({ id, name })),
                ...(role === 'worker' && r.draft ? { draft: r.draft } : {}),
                ...(role === 'owner' && validReader(r)
                  ? { readerInvite: readerLink(r), readerUntil: r.readerUntil }
                  : {})
              }
            : {}),
          state: card.state,
          due: r.due,
          turn,
          versions,
          agentWorking: card.state === 'claimed' && card.worker === agent.key,
          connection,
          workspace: r.pin
        }
      }
      if (['proposeTransfer', 'confirmTransfer', 'cancelTransfer'].includes(action)) {
        requireAccess(user)
        current(card.state === 'open' && !r.agent && r.due > Date.now())
        if (action === 'proposeTransfer') {
          requireAccess(role === 'owner' && Object.hasOwn(r.readers, p.member))
          current(turn === p.turn)
          r.transfer = {
            id: nonce(),
            turn,
            member: p.member,
            name: r.readers[p.member],
            released: false,
            accepted: false
          }
        } else {
          const x = r.transfer
          current(x?.id === p.proposal && x.turn === turn && Object.hasOwn(r.readers, x.member))
          requireAccess(
            role === 'worker' ||
              user.id === x.member ||
              (action === 'cancelTransfer' && role === 'owner')
          )
          if (action === 'cancelTransfer') delete r.transfer
          else {
            if (role === 'worker') x.released = true
            else x.accepted = true
            if (x.released && x.accepted) {
              const old = r.names.worker
              r.originalNames ??= { ...r.names }
              r.members.worker = x.member
              r.keys.worker = sha256(key({ id: x.member }))
              r.names.worker = x.name
              delete r.readers[x.member]
              delete r.transfer
              delete r.draft
              r.readerSlot = null
              hub.supersede(r.id)
              ;(r.handovers ??= []).push({ from: old, to: x.name, at: Date.now(), turn })
            }
          }
        }
        save(r)
        return { ok: true }
      }
      if (action === 'comment') {
        requireAccess(user)
        current(card.state !== 'accepted')
        r.comments.push({ author: user.name, role, text: p.text, at: Date.now() })
        save(r)
        return { ok: true }
      }
      if (['inviteReader', 'cancelReader', 'removeReader'].includes(action)) {
        requireAccess(user && role === 'owner')
        if (action === 'removeReader') {
          current(Object.hasOwn(r.readers, p.member))
          delete r.readers[p.member]
          if (r.transfer?.member === p.member) delete r.transfer
        }
        r.readerSlot = null
        if (action === 'inviteReader') {
          current(card.state !== 'accepted')
          r.readerSlot = nonce()
          r.readerUntil = Date.now() + day
        }
        save(r)
        return { ok: true }
      }
      requireAccess(role !== 'reader')
      if (action === 'connect') {
        requireAccess(role === 'worker' && r.terms.allowAgent)
        current(!r.agent && card.state === 'open' && p.turn === turn)
        if (user && !grant)
          requireAccess((r.terms.required || []).every((s) => p.skills.includes(s)))
        if (user)
          requireAccess(
            access.options.indexOf(p.mode) <=
              access.options.indexOf(r.terms.ceiling || 'deliver') &&
              p.hours <= (r.terms.duration || 24)
          )
        const key = grant?.key || nonce()
        const until = Math.min(
          r.due,
          Date.now() + (p.hours || 24) * 3600000,
          grant?.until || Number.MAX_SAFE_INTEGER
        )
        current(until > Date.now())
        enroll(board, owner, agent, until)
        delete r.transfer
        r.agent = {
          key: sha256(key),
          ...(grant ? { client: grant.client, request: grant.request } : {}),
          generation: nonce(),
          until,
          ...(user ? { mode: p.mode, label: p.label } : {})
        }
        save(r)
        if (user) hub.supersede(r.id, grant?.request)
        return { key, until }
      }
      if (action === 'disconnect') {
        requireAccess(role === 'worker' || role === 'owner')
        current(r.agent?.generation === p.generation)
        removeAgent()
      } else if (action === 'submit') {
        requireAccess(role === 'worker')
        current(turn === p.turn && card.state !== 'delivered' && card.state !== 'accepted')
        if (user && r.agent && r.agent.mode !== 'deliver') removeAgent()
        current(!r.agent)
        const view = mine()
        const claim =
          view.claim ||
          (view.actions.includes('claim') && board.act(actor, { type: 'claim', task }).id)
        current(claim)
        board.act(actor, { type: 'deliver', task, claim, evidence: put(r, p.text) })
      } else if (action === 'accept' || action === 'revise') {
        requireAccess(role === 'owner')
        current(card.state === 'delivered' && versions.at(-1)?.receipt === p.receipt)
        if (r.agent) removeAgent()
        if (action === 'accept' && user) {
          r.readerSlot = null
          save(r)
        }
        board.act(owner, {
          type: action,
          task,
          receipt: p.receipt,
          ...(action === 'revise' ? { evidence: put(r, p.text) } : {})
        })
      } else current(false)
      return { ok: true }
    } finally {
      board.close()
    }
  }
  return {
    handle,
    team,
    hub,
    accounts,
    close: () => {
      cache.clear()
      db.close()
      lock.close()
    }
  }
}
