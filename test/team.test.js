import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { openStore, Problem } from '../src/workspace/store.js'
import { listen } from '../src/workspace/server.js'
import { nonce } from '../src/identity.js'
const user = (name) => ({ name, id: nonce() })
const owner = user('Studio'),
  worker = user('Kris'),
  reader = user('Studio'),
  outsider = user('Outside')
const brief = {
  title: 'Opening',
  brief: 'Record store',
  criterion: 'Two lines',
  days: 3,
  allowAgent: true
}
const forbidden = (e) => e instanceof Problem && e.status === 403
function folder() {
  const root = mkdtempSync(join(tmpdir(), 'baize-team-'))
  return root
}
function setup(t) {
  const root = folder()
  let store = openStore(root)
  t.after(() => {
    store.close()
    rmSync(root, { recursive: true, force: true })
  })
  const { id } = store.team('create', { ...brief, role: 'worker' }, worker)
  const act = (u, op, body = {}) => store.team(op, { id, ...body }, u)
  const view = (u = worker) => act(u, 'view')
  const join = () => act(owner, 'join', { invite: view().invite })
  const agent = (token, op, body = {}) => store.handle('agent/' + op, { id, ...body }, token)
  return {
    id,
    act,
    view,
    join,
    agent,
    get store() {
      return store
    },
    restart() {
      store.close()
      store = openStore(root)
    }
  }
}
test('private proposals require an unused invitation and cannot be taken over by a legacy session', (t) => {
  const { store, act, id, view, join } = setup(t)
  const { invite } = view()
  assert.deepEqual(store.team('list', {}, outsider), { rooms: [], discover: [] })
  assert.throws(() => act(worker, 'join', { invite }), forbidden)
  assert.throws(() => store.handle('join', { id, invite, name: 'Legacy' }, nonce()), forbidden)
  assert.throws(() => store.handle('preview', { id, invite }), forbidden)
  assert.throws(() => view(outsider), forbidden)
  assert.equal(store.team('preview', { id, invite }).role, 'owner')
  act(worker, 'rotate')
  assert.throws(() => store.team('preview', { id, invite }), forbidden)
  join()
  assert.throws(() => act(reader, 'join', { invite }), forbidden)
  assert.equal(view(owner).names.worker, worker.name)
  assert.equal(view(owner).names.owner, owner.name)
  const listed = store.team('create', { ...brief, role: 'owner', listed: true }, owner)
  assert.equal(store.team('list', {}, outsider).discover[0].id, listed.id)
  store.team('cancel', { id: listed.id }, owner)
  assert.equal(store.team('list', {}, outsider).discover.length, 0)
})
test('a second reader has a separate membership, no principal permissions, and can be removed', (t) => {
  const ctx = setup(t)
  const { act, view, join } = ctx
  join()
  act(owner, 'inviteReader')
  const invite = view(owner).readerInvite
  assert.equal(view().readerInvite, undefined)
  assert.throws(() => act(worker, 'join', { invite }), forbidden)
  act(reader, 'join', { invite })
  assert.throws(() => act(outsider, 'join', { invite }), forbidden)
  act(reader, 'comment', { text: 'Please add a source.' })
  ctx.restart()
  assert.equal(view().comments[0].role, 'reader')
  const { turn } = view()
  assert.throws(() => act(reader, 'submit', { turn, text: 'Approved' }), forbidden)
  assert.throws(() => act(reader, 'connect', { turn }), forbidden)
  assert.throws(() => act(reader, 'inviteReader'), forbidden)
  act(worker, 'submit', { turn, text: 'Two lines' })
  const receipt = view(owner).versions[0].receipt
  assert.throws(() => act(reader, 'accept', { receipt }), forbidden)
  assert.throws(() => act(worker, 'accept', { receipt }), forbidden)
  assert.throws(() => act(reader, 'removeReader', { member: reader.id }), forbidden)
  act(owner, 'removeReader', { member: reader.id })
  assert.throws(() => view(reader), forbidden)
  assert.deepEqual(ctx.store.team('list', {}, reader).rooms, [])
  act(owner, 'accept', { receipt })
  assert.throws(() => act(worker, 'comment', { text: 'Late' }))
  assert.ok(ctx.store.team('list', {}, owner).rooms[0].accepted)
})
test('agent read, private draft, and direct delivery scopes are enforced by the service', (t) => {
  const { view, act, join, agent } = setup(t)
  join()
  const { turn } = view()
  const { key } = act(worker, 'connect', { turn, mode: 'read', hours: 2 })
  assert.equal(agent(key, 'view').mode, 'read')
  assert.throws(() => agent(key, 'draft', { turn, text: 'Private' }), forbidden)
  assert.throws(() => agent(key, 'claim', { turn }), forbidden)
  assert.throws(() => act(worker, 'agent/view'), forbidden)
  act(owner, 'disconnect', { generation: view().connection.generation })
  assert.throws(() => agent(key, 'view'), forbidden)
  const draft = act(worker, 'connect', { turn })
  assert.equal(view().connection.mode, 'draft')
  assert.throws(() => agent(draft.key, 'claim', { turn }), forbidden)
  assert.throws(() => agent(draft.key, 'deliver', { claim: nonce(), text: 'Skip' }), forbidden)
  agent(draft.key, 'draft', { turn, text: 'Private' })
  assert.equal(view(owner).draft, undefined)
  assert.equal(view().draft.text, 'Private')
  act(worker, 'submit', { turn, text: 'Edited' })
  assert.throws(() => agent(draft.key, 'view'), forbidden)
  assert.equal(view().draft, undefined)
  act(owner, 'revise', { receipt: view().versions[0].receipt, text: 'Add second line' })
  const v = view()
  const direct = act(worker, 'connect', { turn: v.turn, mode: 'deliver', hours: 8 })
  assert.throws(() => agent(direct.key, 'draft', { turn: v.turn, text: 'Private' }), forbidden)
  const { claim } = agent(direct.key, 'claim', { turn: v.turn })
  const { receipt } = agent(direct.key, 'deliver', { claim, text: 'Headline\nMusic' })
  act(owner, 'accept', { receipt })
  assert.equal(view().versions[1].agent, true)
  assert.throws(() => agent(direct.key, 'view'), forbidden)
})
test('account sessions persist across restarts and log out independently', async (t) => {
  const ctx = setup(t)
  const credentials = { login: 'writer', password: nonce() }
  const token = await ctx.store.accounts.authenticate('register', {
    ...credentials,
    name: 'Writer',
    kind: 'personal'
  })
  const user = ctx.store.accounts.user(token)
  assert.equal(user.verifier, undefined)
  const { id } = ctx.store.team('create', { ...brief, role: 'worker' }, user)
  ctx.restart()
  await assert.rejects(
    ctx.store.accounts.authenticate('login', { ...credentials, password: nonce() }),
    forbidden
  )
  const token2 = await ctx.store.accounts.authenticate('login', credentials)
  assert.notEqual(token, token2)
  assert.equal(ctx.store.team('list', {}, ctx.store.accounts.user(token2)).rooms[0].id, id)
  ctx.store.accounts.logout(token)
  assert.equal(ctx.store.accounts.user(token), undefined)
  assert.equal(ctx.store.accounts.user(token2).id, user.id)
})
test('network binding requires explicit TLS and web accounts require same-origin requests', async (t) => {
  const root = folder()
  await assert.rejects(listen({ root, port: 0, bind: '0.0.0.0' }), /Direct network/)
  const server = await listen({ root, port: 0 })
  t.after(async () => {
    await new Promise((r) => server.close(r))
    rmSync(root, { recursive: true, force: true })
  })
  const base = 'http://127.0.0.1:' + server.address().port
  const post = (op, data, origin = base, cookie = '') =>
    fetch(base + '/api/team/' + op, {
      method: 'POST',
      headers: { origin, 'content-type': 'application/json', cookie },
      body: JSON.stringify(data)
    })
  const data = { login: 'studio', password: nonce(), kind: 'company', name: 'Studio' }
  assert.equal((await post('register', data, 'https://other.invalid')).status, 403)
  assert.equal((await post('create', brief)).status, 401)
  const r = await post('register', data)
  const header = r.headers.get('set-cookie')
  assert.match(header, /HttpOnly; Path=\/api\/team\/; SameSite=Strict/)
  const cookie = header.split(';')[0]
  assert.equal((await (await post('me', {}, base, cookie)).json()).user.name, data.name)
  await post('logout', {}, base, cookie)
  assert.equal((await post('list', {}, base, cookie)).status, 401)
})
