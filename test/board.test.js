import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { DatabaseSync } from 'node:sqlite'
import {
  createBoard,
  openBoard,
  identity,
  sha256,
  mailbox,
  encryptFor,
  tokenSigner
} from '../index.js'
import {
  agentProfile,
  ownerProfile,
  reviewerProfile,
  policy,
  task,
  enroll,
  demo
} from '../examples/scenario.js'

const evidence = sha256('synthetic')
function setup(t, options = {}, path = ':memory:', resources) {
  const owner = identity(ownerProfile),
    agent = identity(agentProfile),
    reviewer = identity(reviewerProfile)
  const board = createBoard(path, owner, { ...policy, ...options })
  if (resources) resources.push(board)
  else t.after(() => board.close())
  enroll(board, owner, agent)
  enroll(board, owner, reviewer)
  const act = (actor, type, fields = {}, op) =>
    board.act(actor, { type, task: 'trial', ...fields }, op)
  const create = (fields = {}) => board.act(owner, task(owner, fields))
  const card = (name = 'trial') => board.view(owner).cards.find((c) => c.task === name)
  const submit = (name = 'trial', to = 42) => {
    create({ task: name })
    act(agent, 'claim', { task: name })
    act(agent, 'deliver', {
      task: name,
      claim: board.view(agent).cards.find((x) => x.task === name).claim,
      evidence,
      proposal: { from: 40, to, revision: 0 }
    })
  }
  const approve = (name = 'trial') =>
    act(reviewer, 'approve', { task: name, binding: card(name).binding })
  return { board, owner, agent, reviewer, act, create, card, submit, approve }
}
function diskFixture(t) {
  const dir = mkdtempSync(join(tmpdir(), 'baize-'))
  const path = join(dir, 'board.db')
  const resources = []
  t.after(() => {
    for (const handle of resources) handle.close()
    rmSync(dir, { recursive: true, force: true, maxRetries: 3, retryDelay: 50 })
  })
  const fixture = setup(t, {}, path, resources)
  return { ...fixture, path, resources }
}

test('full demo keeps acceptance and responsibility separate', () => {
  const { steps, verified, agentApprovalBlocked } = demo()
  assert.equal(verified.seq, 15)
  assert.equal(agentApprovalBlocked, true)
  assert.deepEqual(
    steps.map((x) => x.openObligation),
    [true, true, true, true, true, false]
  )
})
test('invitation is key-bound, single use, scoped and private', (t) => {
  const { board, owner, agent, path } = diskFixture(t)
  const guest = identity({
    ...agentProfile,
    localNotes: 'PRIVATE_EXAMPLE',
    actions: ['claim'],
    share: ['digest']
  })
  const { invitation } = board.act(owner, {
    type: 'invite',
    ...agentProfile,
    key: guest.key,
    expires: Date.now() + 100000
  })
  const preview = board.preview(guest, invitation)
  assert.deepEqual(preview.missing.actions, ['deliver', 'suggest'])
  assert.deepEqual(preview.missing.share, ['simulation'])
  assert.throws(() => board.preview(agent, invitation))
  const other = setup(t)
  assert.throws(() => other.board.join(guest, invitation))
  assert.throws(() =>
    board.act(guest, {
      type: 'join',
      invite: preview.invite,
      ...preview.grant,
      actions: ['review']
    })
  )
  board.join(guest, invitation)
  assert.throws(() => board.join(guest, invitation))
  assert.equal(readFileSync(path).includes('PRIVATE_EXAMPLE'), false)
  assert.throws(() => board.act(guest, { type: 'narrow', ...preview.grant, actions: ['deliver'] }))
  assert.throws(() => board.act(agent, { type: 'revoke', key: guest.key }))
})
test('role constraints, strict inputs and signed viewer identity', (t) => {
  const { board, owner, agent, create, act } = setup(t)
  assert.throws(() =>
    board.act(owner, {
      type: 'invite',
      ...agentProfile,
      actions: ['accept'],
      key: identity(agentProfile).key,
      expires: Date.now() + 5000
    })
  )
  assert.throws(() => board.view({ ...agent, key: owner.key }))
  create()
  assert.throws(() => act(agent, 'claim', { approved: true }))
  assert.throws(() => act(agent, 'claim', { raw: 'private' }))
  assert.throws(() => act(agent, 'claim', { actor: owner.key }))
  assert.throws(() => board.act(agent, { type: 'task', ...task(owner, { task: 'unknown' }) }))
})
test('matching, dependency barriers, targeted cards and duplicate operations', (t) => {
  const { board, owner, agent, create, act, card } = setup(t)
  const peer = identity(agentProfile)
  enroll(board, owner, peer)
  create({ kind: 'report', target: agent.key })
  create({ task: 'follow', depends: ['trial'] })
  const roster = board.roster(owner)
  assert.deepEqual(roster.candidates.find((r) => r.key === agent.key).tasks, ['trial'])
  assert.deepEqual(
    board.view(peer).cards.map((c) => [c.task, c.depends]),
    [['follow', []]]
  )
  assert.throws(() => act(peer, 'claim'))
  assert.throws(() => act(peer, 'claim', { task: 'follow' }))
  const first = act(agent, 'claim', {}, 'same')
  assert.deepEqual(act(agent, 'claim', {}, 'same'), first)
  assert.throws(() => act(agent, 'claim'))
  assert.throws(
    () =>
      act(
        agent,
        'deliver',
        { claim: board.view(agent).cards.find((x) => x.task === 'trial').claim, evidence },
        'same'
      ),
    /conflict/
  )
  act(agent, 'deliver', {
    claim: board.view(agent).cards.find((x) => x.task === 'trial').claim,
    evidence
  })
  assert.throws(() => act(owner, 'accept', { receipt: evidence }))
  act(owner, 'accept', { receipt: card().receipt })
  act(peer, 'claim', { task: 'follow' })
})
test('digest-only and narrowing do not leak simulator state or grant actions', (t) => {
  const { board, owner, agent, act, card, create } = setup(t)
  const viewer = identity({ ...agentProfile, share: ['digest'] })
  enroll(board, owner, viewer)
  create()
  assert.equal(board.view(viewer).cards[0].current, undefined)
  assert.throws(() => act(viewer, 'claim'))
  const narrow = { ...agent, profile: { ...agentProfile, share: ['digest'] } }
  assert.deepEqual(board.view(narrow).cards[0].actions, [])
  assert.throws(() => act(narrow, 'claim'))
  board.act(agent, { type: 'narrow', actions: [], skills: [], share: [] })
  assert.equal(board.view(agent).cards.length, 0)
  assert.equal(card().state, 'open')
})
test('approval binds exact evidence and separate human key', (t) => {
  const { agent, reviewer, act, card, submit, approve, board } = setup(t)
  submit()
  const old = card().binding
  assert.throws(() => act(agent, 'approve', { binding: old }))
  assert.throws(() => act(reviewer, 'approve', { binding: evidence }))
  act(reviewer, 'reject', { binding: old, reason: 'retry' })
  act(agent, 'claim')
  act(agent, 'deliver', {
    claim: board.view(agent).cards.find((x) => x.task === 'trial').claim,
    evidence,
    proposal: { from: 40, to: 42, revision: 0 }
  })
  assert.notEqual(card().binding, old)
  assert.throws(() => act(reviewer, 'approve', { binding: old }))
  approve()
})
test('same human key cannot claim and approve or accept its own work', (t) => {
  const { owner, act, create, card, board } = setup(t)
  create()
  act(owner, 'claim')
  act(owner, 'deliver', {
    claim: card().claim,
    evidence,
    proposal: { from: 40, to: 43, revision: 0 }
  })
  assert.throws(() => act(owner, 'approve', { binding: card().binding }))
  create({ task: 'report', kind: 'report' })
  act(owner, 'claim', { task: 'report' })
  act(owner, 'deliver', {
    task: 'report',
    claim: board.view(owner).cards.find((x) => x.task === 'report').claim,
    evidence
  })
  assert.throws(() => act(owner, 'accept', { task: 'report', receipt: card('report').receipt }))
})
test('hard limits and stale revision are checked independently', (t) => {
  const { owner, submit, approve, act, card } = setup(t)
  submit('unsafe', 70)
  assert.throws(() => approve('unsafe'))
  assert.equal(card('unsafe').gate, 'blocked')
  submit('large', 46)
  assert.throws(() => approve('large'))
  submit()
  submit('parallel', 43)
  approve()
  approve('parallel')
  const approval = card().approval
  assert.throws(() => act(owner, 'simulate', { approval: evidence }))
  const r = act(owner, 'simulate', { approval }, 'dispatch')
  assert.deepEqual(act(owner, 'simulate', { approval }, 'dispatch'), r)
  assert.equal(r.executionAuthorized, false)
  assert.throws(() => act(owner, 'simulate', { approval }))
  assert.throws(() =>
    act(owner, 'simulate', { task: 'parallel', approval: card('parallel').approval })
  )
  assert.equal(card('parallel').gate, 'blocked')
  assert.deepEqual(card().current, { value: 42, revision: 1 })
})
for (const who of ['reviewer', 'agent'])
  test('revoke ' + who + ' after approval invalidates pending work', (t) => {
    const f = setup(t)
    f.submit()
    f.approve()
    const approval = f.card().approval
    f.board.act(f.owner, { type: 'revoke', key: f[who].key })
    assert.throws(() => f.board.view(f[who]))
    enroll(f.board, f.owner, f[who])
    assert.throws(() => f.act(f.owner, 'simulate', { approval }))
    assert.equal(f.card().gate, 'blocked')
    f.act(f.owner, 'reopen', { reason: 'access_changed' })
    assert.equal(f.card().state, 'open')
  })
test('deadline during signing is checked again before commit', (t) => {
  let now = Date.now()
  t.mock.method(Date, 'now', () => now)
  const { owner, card, act, submit, approve } = setup(t, { gateMs: 1000 })
  submit()
  approve()
  const slow = {
    ...owner,
    sign: (data) => {
      now += 1001
      return owner.sign(data)
    }
  }
  assert.throws(() => act(slow, 'simulate', { approval: card().approval }))
  assert.equal(card().gate, 'blocked')
  assert.equal(card().current.value, 40)
})
test('expiry invalidates invites and live grants', (t) => {
  let now = Date.now()
  t.mock.method(Date, 'now', () => now)
  const { board, owner, agent } = setup(t)
  const guest = identity(agentProfile)
  const { invitation } = board.act(owner, {
    type: 'invite',
    key: guest.key,
    ...agentProfile,
    expires: now + 1000
  })
  now += 3600001
  assert.throws(() => board.join(guest, invitation))
  assert.throws(() => board.view(agent))
})
test('leaving preserves obligations and learning needs owner adoption', (t) => {
  const { board, agent, owner, reviewer, act, card, create } = setup(t)
  create({ kind: 'report', owner: reviewer.key })
  act(agent, 'claim')
  act(agent, 'deliver', {
    claim: board.view(agent).cards.find((x) => x.task === 'trial').claim,
    evidence
  })
  act(owner, 'accept', { receipt: card().receipt })
  const { id } = act(agent, 'suggest', { method: evidence })
  assert.throws(() => board.act(agent, { type: 'adopt', suggestion: id }))
  board.act(owner, { type: 'adopt', suggestion: id })
  board.act(reviewer, { type: 'leave' })
  assert.equal(card().owner, reviewer.key)
  assert.equal(card().openObligation, true)
  const next = act(owner, 'transfer', { to: owner.key })
  assert.equal(card().owner, reviewer.key)
  assert.throws(() => act(owner, 'take', { offer: evidence }))
  act(owner, 'take', { offer: next.id })
  act(owner, 'settle', { evidence })
  create({ task: 'second' })
  assert.equal(card('second').method, evidence)
  assert.equal(card().method, undefined)
})
test('two separate connections cannot both claim against the same head', (t) => {
  const { board, agent, create, card, owner, path, resources } = diskFixture(t)
  const peer = openBoard(path, board.workspace)
  resources.push(peer)
  create()
  const late = {
    ...agent,
    sign: (data) => {
      peer.act(owner, { type: 'claim', task: 'trial' })
      return agent.sign(data)
    }
  }
  assert.throws(() => board.act(late, { type: 'claim', task: 'trial' }), /changed/)
  assert.equal(card().worker, owner.key)
})
test('signed checkpoint detects rollback, wrong pin, log edits and missing records', () => {
  const dir = mkdtempSync(join(tmpdir(), 'baize-audit-'))
  const path = join(dir, 'board.db')
  const owner = identity(ownerProfile)
  const board = createBoard(path, owner, policy)
  const pin = board.workspace
  const mark = board.checkpoint(owner)
  board.act(owner, task(owner))
  const latest = board.checkpoint(owner)
  assert.throws(() => board.anchor(mark))
  assert.throws(() => board.verify({ ...latest, root: evidence }))
  board.close()
  try {
    assert.throws(() => openBoard(path, evidence))
    const db = new DatabaseSync(path)
    try {
      db.exec('DELETE FROM events WHERE seq=2')
      assert.throws(() => openBoard(path, pin, latest), /rollback/)
      const restored = openBoard(path, pin, mark)
      restored.close()
      db.exec("UPDATE events SET record=replace(record,'training','altered')")
      assert.throws(() => openBoard(path, pin), /signature/)
    } finally {
      db.close()
    }
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
test('partner export contains only a root and no plaintext', (t) => {
  const { board, owner } = setup(t, { mode: 'partner' })
  const mark = board.checkpoint(owner)
  assert.deepEqual(board.anchor(mark), { root: mark.root })
})
test('off-board ciphertext binds context and recipient', () => {
  const a = mailbox(),
    b = mailbox()
  const box = encryptFor(a.key, 'example', 'test:revision-1')
  assert.equal(a.decrypt(box, 'test:revision-1').toString(), 'example')
  assert.throws(() => b.decrypt(box, 'test:revision-1'))
  assert.throws(() => a.decrypt(box, 'test:revision-2'))
  assert.throws(() => a.decrypt({ ...box, data: 'AA' }, 'test:revision-1'))
})
test('disconnected hardware cannot fall back to a software signature', (t) => {
  const { owner, board } = setup(t)
  const missing = join(tmpdir(), 'unavailable-' + board.workspace)
  const token = tokenSigner({
    key: owner.key,
    profile: ownerProfile,
    objectId: '01',
    program: missing,
    modulePath: missing
  })
  const before = board.verify()
  assert.throws(() => board.act(token, task(owner)), /Token/)
  token.close()
  assert.throws(() => board.checkpoint(token), /closed/)
  assert.deepEqual(board.verify(), before)
})
