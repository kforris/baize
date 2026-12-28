import { createHmac } from 'node:crypto'
import { z } from 'zod'
import { digest } from '../schema.js'
import { nonce, sha256 } from '../identity.js'

export const skill = z.enum(['writing', 'research', 'analysis', 'planning', 'translation'])
export const access = z.enum(['read', 'draft', 'deliver'])
export const hours = z.union([z.literal(2), z.literal(8), z.literal(24)])
const levels = access.options
const limit = (a, b) => levels[Math.min(levels.indexOf(a), levels.indexOf(b))]
const obj = z.strictObject
const short = z
  .string()
  .trim()
  .min(1)
  .max(40)
  .regex(/^[^\p{C}]+$/u)
const profile = obj({ label: short, skills: z.array(skill).min(1).max(5), mode: access, hours })
const forms = {
  pair: profile,
  unpair: obj({ client: digest }),
  devices: obj({}),
  forward: obj({
    id: digest,
    client: digest,
    invite: digest.optional(),
    turn: digest.optional(),
    automatic: z.boolean()
  }),
  authorizeRead: obj({ request: digest }),
  approve: obj({ request: digest, mode: access, hours, revision: digest }),
  decline: obj({ request: digest }),
  requests: obj({})
}
export const commands = {
  inbox: obj({}),
  apply: obj({ request: digest, mode: access, hours, plan: z.string().trim().min(1).max(600) }),
  status: obj({ request: digest }),
  withdraw: obj({ request: digest }),
  view: obj({ request: digest }),
  draft: obj({ request: digest, turn: digest, text: z.string().trim().min(1).max(12000) }),
  claim: obj({ request: digest, turn: digest }),
  deliver: obj({ request: digest, claim: digest, text: z.string().trim().min(1).max(12000) })
}
export function summary({ title, required, ceiling, duration, days, allowAgent }) {
  return { title, required, ceiling, duration, days, allowAgent }
}
export function createHub({ db, secret, key, handle, invitation, Problem }) {
  db.exec(`
 CREATE TABLE IF NOT EXISTS clients (
 id TEXT PRIMARY KEY, user TEXT NOT NULL, token TEXT UNIQUE NOT NULL,
 profile TEXT NOT NULL, until INTEGER NOT NULL
 ) STRICT;
 CREATE TABLE IF NOT EXISTS requests (
 id TEXT PRIMARY KEY, client TEXT NOT NULL REFERENCES clients(id), room TEXT NOT NULL,
 version TEXT NOT NULL, created INTEGER NOT NULL, proposal TEXT, closed TEXT
 ) STRICT;
 CREATE TABLE IF NOT EXISTS reading(request TEXT PRIMARY KEY REFERENCES requests(id), approved INTEGER NOT NULL) STRICT;
 CREATE INDEX IF NOT EXISTS client_requests ON requests(client,room);
 CREATE INDEX IF NOT EXISTS personal_clients ON clients(user);`)
  const deny = (condition, msg = '当前连接不能访问这份申请。') => {
    if (!condition) throw new Problem(msg, 403)
  }
  const check = (condition, msg = '项目或申请已变化，请刷新后重试。') => {
    if (!condition) throw new Problem(msg)
  }
  function parse(schema, body) {
    const p = schema.safeParse(body)
    if (!p.success) throw new Problem('请核对能力、权限、时长和申请内容。', 400)
    return p.data
  }
  const getRoom = (id) =>
    JSON.parse(db.prepare('SELECT data FROM rooms WHERE id=?').get(id)?.data || 'null')
  const byId = (id) =>
    db
      .prepare('SELECT id,user,profile,until FROM clients WHERE id=? AND until>?')
      .get(id, Date.now())
  function forUser(id, user) {
    const c = byId(id)
    deny(c && c.user === user.id)
    return c
  }
  function authenticate(token) {
    deny(digest.safeParse(token).success)
    const c = db
      .prepare('SELECT id,user,profile,until FROM clients WHERE token=? AND until>?')
      .get(sha256(token), Date.now())
    deny(c, '连接已失效。请在「我的 Agent」重新连接。')
    return c
  }
  // A connector never gets a room token, a join link, or an account session.
  const capability = (q) =>
    createHmac('sha256', secret)
      .update('grant/' + q.client + '/' + q.room + '/' + q.id)
      .digest('hex')
  const match = (c, r) => {
    const profile = JSON.parse(c.profile)
    const missing = (r.terms.required || []).filter((k) => !profile.skills.includes(k))
    return {
      missing,
      eligible: !missing.length && r.terms.allowAgent,
      mode: limit(profile.mode, r.terms.ceiling || 'deliver'),
      hours: Math.min(profile.hours, r.terms.duration || 24)
    }
  }
  function request(id) {
    const q = db.prepare('SELECT * FROM requests WHERE id=?').get(id)
    deny(q)
    return q
  }
  const status = (q, c, r) => {
    if (q.closed) return q.closed
    if (!r || !r.members || c.until <= Date.now()) return 'expired'
    if (r.agent?.request === q.id) return r.agent.until > Date.now() ? 'active' : 'expired'
    if (q.version.startsWith('invite/')) {
      if (!r.slot || q.version !== 'invite/' + r.slot || r.expires <= Date.now()) return 'expired'
    } else {
      if (r.members.worker !== c.user || r.agent) return 'expired'
      const u = { id: c.user }
      const v = handle('view', { id: r.id }, key(u), u)
      if (v.state !== 'open' || q.version !== 'turn/' + v.turn) return 'expired'
    }
    return q.proposal ? 'pending' : 'offered'
  }
  const visible = (v) => (v.terms && !v.readable ? { ...v, terms: summary(v.terms) } : v)
  function describe(q, c) {
    const r = getRoom(q.room)
    const state = status(q, c, r)
    const base = { request: q.id, state }
    if (!['active', 'offered', 'pending'].includes(state)) return base
    const proposal = q.proposal ? JSON.parse(q.proposal) : null
    return {
      ...base,
      theme: r.theme,
      terms: r.terms,
      readable:
        state === 'active' || !!db.prepare('SELECT 1 FROM reading WHERE request=?').get(q.id),
      room: q.room,
      joining: q.version.startsWith('invite/'),
      label: JSON.parse(c.profile).label,
      match: match(c, r),
      proposal,
      expires: Math.min(c.until, r.slot ? r.expires : r.agent?.until || c.until),
      executionAuthorized: false,
      ...(state === 'active' ? { grant: { mode: r.agent.mode, until: r.agent.until } } : {})
    }
  }
  function list(client) {
    return db
      .prepare('SELECT * FROM requests WHERE client=? AND closed IS NULL ORDER BY created DESC')
      .all(client.id)
      .map((q) => describe(q, client))
      .filter((d) => d.state !== 'expired')
  }
  function propose(q, c, data, automatic = false) {
    const v = describe(q, c)
    if (v.state === 'pending') {
      const p = v.proposal
      check(data.mode === p.mode && data.hours === p.hours && data.plan === p.plan)
      return v
    }
    check(v.state === 'offered')
    const { mode, hours, plan } = data
    deny(
      v.match.eligible && limit(mode, v.match.mode) === mode && hours <= v.match.hours,
      '申请超过已声明的能力或项目权限。'
    )
    const proposal = { mode, hours, plan, automatic, revision: nonce() }
    db.prepare('UPDATE requests SET proposal=? WHERE id=?').run(JSON.stringify(proposal), q.id)
    return describe(request(q.id), c)
  }
  function forward(p, user) {
    const c = forUser(p.client, user)
    const r = getRoom(p.id)
    deny(r?.members && r.terms.allowAgent, '本项目禁止 Agent 接入。')
    let version
    if (p.invite) {
      deny(
        !p.turn &&
          r.slot &&
          r.creator === 'owner' &&
          r.members.owner !== user.id &&
          r.expires > Date.now() &&
          invitation(r) === p.invite
      )
      version = 'invite/' + r.slot
    } else {
      deny(r.pin && r.members.worker === user.id)
      const v = handle('view', { id: p.id }, key(user), user)
      check(!v.connection && v.state === 'open' && p.turn === v.turn)
      version = 'turn/' + p.turn
    }
    const found = db
      .prepare('SELECT * FROM requests WHERE client=? AND room=? AND version=? AND closed IS NULL')
      .get(c.id, p.id, version)
    if (found) return describe(found, c)
    const id = nonce()
    db.prepare('INSERT INTO requests VALUES (?,?,?,?,?,NULL,NULL)').run(
      id,
      c.id,
      p.id,
      version,
      Date.now()
    )
    const v = describe(request(id), c)
    if (!p.automatic || !v.match.eligible) return v
    return propose(
      request(id),
      c,
      {
        mode: v.match.mode,
        hours: v.match.hours,
        plan: {
          read: '核对简报和要求，仅阅读材料。',
          draft: '按验收标准写私人草稿，交给你决定是否提交。',
          deliver: '按约定认领任务并直接交付，负责人验收。'
        }[v.match.mode]
      },
      true
    )
  }
  function approve(q, c, p, user) {
    const v = describe(q, c)
    check(v.state === 'pending' && v.proposal.revision === p.revision)
    deny(v.readable, '请先确认助手可以读取本次简报。')
    deny(
      v.match.eligible && limit(p.mode, v.proposal.mode) === p.mode && p.hours <= v.proposal.hours,
      '只能缩小申请范围。'
    )
    const r = getRoom(q.room)
    const token = key(user)
    if (v.joining) {
      // Accept only the original single-use invitation. A competing join closes all other requests.
      handle('join', { id: r.id, invite: invitation(r), name: user.name }, token, user)
    }
    const view = handle('view', { id: r.id }, token, user)
    check(view.role === 'worker' && view.state === 'open' && !view.connection)
    const result = handle(
      'connect',
      { id: r.id, label: v.label, mode: p.mode, hours: p.hours, turn: view.turn },
      token,
      user,
      { key: capability(q), client: c.id, request: q.id, until: c.until }
    )
    return { id: r.id, until: result.until }
  }
  function team(action, body, user) {
    const p = parse(forms[action], body)
    if (action === 'pair') {
      const token = nonce(),
        id = nonce(),
        until = Date.now() + 30 * 86400000
      const details = { ...p, skills: [...new Set(p.skills)] }
      db.prepare('INSERT INTO clients VALUES(?,?,?,?,?)').run(
        id,
        user.id,
        sha256(token),
        JSON.stringify(details),
        until
      )
      return { id, token, until }
    }
    if (action === 'unpair') {
      forUser(p.client, user)
      db.prepare('UPDATE clients SET until=0 WHERE id=?').run(p.client)
      return { ok: true }
    }
    if (action === 'devices' || action === 'requests') {
      const clients = db
        .prepare(
          'SELECT id,user,profile,until FROM clients WHERE user=? AND until>? ORDER BY rowid DESC'
        )
        .all(user.id, Date.now())
      if (action === 'devices')
        return {
          devices: clients.map((c) => ({ id: c.id, until: c.until, ...JSON.parse(c.profile) }))
        }
      return { requests: clients.flatMap(list) }
    }
    if (action === 'forward') return forward(p, user)
    const q = request(p.request)
    const c = forUser(q.client, user)
    if (action === 'authorizeRead') {
      const v = describe(q, c)
      deny(['pending', 'offered'].includes(v.state) && v.match.eligible, '能力不匹配或申请已失效。')
      db.prepare('INSERT OR IGNORE INTO reading VALUES(?,?)').run(q.id, Date.now())
      return describe(q, c)
    }
    if (action === 'approve') return approve(q, c, p, user)
    return close(q, c, 'declined')
  }
  function close(q, c, reason) {
    check(['pending', 'offered'].includes(describe(q, c).state))
    db.prepare('UPDATE requests SET closed=? WHERE id=?').run(reason, q.id)
    return { request: q.id, state: reason }
  }
  function run(action, body, token) {
    const c = authenticate(token)
    if (!Object.hasOwn(commands, action)) throw new Problem('找不到这个操作。', 404)
    const p = parse(commands[action], body)
    if (action === 'inbox')
      return { requests: list(c).map(visible), profile: JSON.parse(c.profile) }
    const q = request(p.request)
    deny(q.client === c.id)
    if (action === 'status') return visible(describe(q, c))
    if (action === 'apply') return visible(propose(q, c, p))
    if (action === 'withdraw') return close(q, c, 'withdrawn')
    deny(describe(q, c).state === 'active', '需要本人批准且授权仍在有效期内。')
    const { request: _, ...args } = p
    return handle('agent/' + action, { id: q.room, ...args }, capability(q))
  }
  function supersede(room, except = '') {
    db.prepare(
      "UPDATE requests SET closed='superseded' WHERE room=? AND id<>? AND closed IS NULL"
    ).run(room, except)
  }
  function finish(id) {
    db.prepare("UPDATE requests SET closed='finished' WHERE id=?").run(id)
  }
  return {
    team,
    run,
    authenticate,
    finish,
    supersede,
    valid: (id) => !!byId(id),
    supports: (action) => Object.hasOwn(forms, action)
  }
}
