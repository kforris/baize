import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { openStore, Problem } from '../src/workspace/store.js'
import { listen } from '../src/workspace/server.js'
import { nonce } from '../src/identity.js'

const proposal = {
  role: 'worker',
  name: 'Contributor',
  title: 'Welcome email',
  brief: 'Public details only',
  criterion: 'One short paragraph',
  days: 2,
  allowAgent: true
}
const forbidden = (e) => e instanceof Problem && e.status === 403
const stale = (e) => e instanceof Problem && e.status === 409
function folder(t, close) {
  const root = mkdtempSync(join(tmpdir(), 'baize-rooms-'))
  t.after(async () => {
    await close()
    rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 })
  })
  return root
}
function open(t, input = proposal) {
  const root = folder(t, () => store.close())
  let store = openStore(root)
  const first = nonce(),
    second = nonce()
  const { id } = store.handle('create', input, first)
  const call = (action, token, p = {}) => store.handle(action, { id, ...p }, token)
  const view = (token = first) => call('view', token)
  const joinRoom = () => call('join', second, { invite: view().invite, name: 'Partner' })
  return {
    root,
    first,
    second,
    id,
    call,
    view,
    joinRoom,
    restart() {
      store.close()
      store = openStore(root)
    }
  }
}

test('one-use links grant only the other role and support rotation, cancellation and expiry', (t) => {
  const { call, view, first, second, joinRoom } = open(t)
  const invite = view().invite
  const info = call('preview', undefined, { invite })
  assert.equal(info.role, 'owner')
  assert.equal(info.names.worker, 'Contributor')
  assert.equal(info.keys, undefined)
  assert.throws(() => call('join', first, { invite, name: 'Same session' }), forbidden)
  assert.throws(() => view(invite), forbidden)
  const next = call('rotate', first).invite
  assert.notEqual(invite, next)
  assert.throws(() => call('preview', undefined, { invite }), forbidden)
  call('cancel', first)
  assert.throws(() => call('preview', undefined, { invite: next }), forbidden)
  const now = Date.now()
  const link = call('rotate', first).invite
  const clock = t.mock.method(Date, 'now', () => now + 8 * 86400000)
  assert.throws(() => call('preview', undefined, { invite: link }), forbidden)
  clock.mock.restore()
  joinRoom()
  assert.equal(view(second).role, 'owner')
  assert.throws(() => call('join', nonce(), { invite: link, name: 'Other' }), forbidden)
  assert.throws(() => call('rotate', first), stale)
})

test('a company can request a revision, stale acceptance and stale drafts fail even after restart', (t) => {
  const {
    call,
    view,
    first: owner,
    second: worker,
    joinRoom,
    restart
  } = open(t, {
    ...proposal,
    role: 'owner',
    allowAgent: false
  })
  joinRoom()
  const turn = view().turn
  assert.throws(() => call('connect', worker, { turn }), forbidden)
  assert.throws(() => call('submit', owner, { turn, text: 'Self-submit' }), forbidden)
  call('submit', worker, { turn, text: 'First' })
  const receipt = view().versions[0].receipt
  assert.throws(() => call('accept', worker, { receipt }), forbidden)
  call('revise', owner, { receipt, text: 'Use a shorter greeting' })
  assert.throws(() => call('submit', worker, { turn, text: 'Stale' }), stale)
  call('submit', worker, { turn: view().turn, text: 'Hi' })
  restart()
  const latest = view()
  assert.equal(latest.versions[0].text, 'First')
  assert.equal(latest.versions[0].feedback, 'Use a shorter greeting')
  assert.equal(latest.versions[1].text, 'Hi')
  assert.throws(() => call('accept', owner, { receipt }), stale)
  assert.throws(() => call('revise', owner, { receipt, text: 'Old' }), stale)
  call('accept', owner, { receipt: latest.versions[1].receipt })
  assert.equal(view(worker).state, 'accepted')
  assert.throws(() => call('submit', worker, { turn: latest.turn, text: 'Again' }), stale)
})

test('disconnected or expired agents lose access, old claims cannot be reused with a new token', (t) => {
  const { call, view, first: worker, second: owner, joinRoom } = open(t)
  joinRoom()
  const turn = view().turn
  const { key } = call('connect', worker, { turn })
  const { claim } = call('agent/claim', key, { turn })
  assert.equal(call('agent/claim', key, { turn }).claim, claim)
  assert.throws(() => call('submit', worker, { turn, text: 'Duplicate' }), stale)
  assert.throws(() => call('accept', key, { receipt: nonce() }), forbidden)
  const { generation } = view().connection
  call('disconnect', owner, { generation })
  assert.throws(() => call('agent/view', key), forbidden)
  const turn2 = view().turn
  assert.notEqual(turn2, turn)
  const next = call('connect', worker, { turn: turn2 })
  assert.throws(() => call('disconnect', owner, { generation }), stale)
  call('agent/claim', next.key, { turn: turn2 })
  assert.throws(() => call('agent/deliver', next.key, { claim, text: 'Late' }), stale)
  t.mock.method(Date, 'now', () => next.until + 1)
  assert.throws(() => call('agent/view', next.key), forbidden)
  assert.equal(view().state, 'open')
  assert.equal(view().connection, null)
  call('submit', worker, { turn: view().turn, text: 'Recovered' })
  assert.equal(view().state, 'delivered')
})

test('modified off-board text blocks review', (t) => {
  const { root, call, view, first, second, joinRoom } = open(t)
  joinRoom()
  call('submit', first, { turn: view().turn, text: 'First' })
  const receipt = view().versions[0].receipt
  const db = new DatabaseSync(join(root, 'workspace.db'))
  db.exec("UPDATE documents SET data='{}'")
  db.close()
  assert.throws(() => call('accept', second, { receipt }), /内容与/)
})

test('the browser endpoint requires same origin, exact host, JSON and scoped inputs', async (t) => {
  const root = folder(t, () => new Promise((resolve) => server.close(resolve)))
  const server = await listen({ root, port: 0 })
  const base = 'http://127.0.0.1:' + server.address().port
  const post = (origin, data, type = 'application/json') =>
    fetch(base + '/api/create', {
      method: 'POST',
      headers: { origin, authorization: 'Bearer ' + nonce(), 'content-type': type },
      body: JSON.stringify(data)
    })
  assert.equal((await post('https://outside.invalid', proposal)).status, 403)
  assert.equal((await post(base, proposal, 'text/plain')).status, 415)
  assert.equal((await post(base, { ...proposal, approve: true })).status, 400)
  assert.equal((await post(base, { ...proposal, brief: 'x'.repeat(65000) })).status, 413)
  const index = await fetch(base)
  assert.match(index.headers.get('content-security-policy'), /frame-ancestors 'none'/)
  assert.equal((await fetch(base + '/workspace.db')).status, 404)
  assert.equal((await post(base, proposal)).status, 200)
})

test('a configured team origin checks host and protects room creation', async (t) => {
  const root = folder(t, () => new Promise((resolve) => server.close(resolve)))
  const origin = 'https://work.example'
  const createCode = nonce()
  await assert.rejects(listen({ root, port: 0, origin }), /CREATE_CODE/)
  const server = await listen({ root, port: 0, origin, createCode })
  const { request } = await import('node:http')
  const post = (host, code) =>
    new Promise((resolve, reject) => {
      const req = request(
        {
          host: '127.0.0.1',
          port: server.address().port,
          path: '/api/create',
          method: 'POST',
          headers: {
            host,
            origin,
            'content-type': 'application/json',
            authorization: 'Bearer ' + nonce(),
            'x-create-code': code
          }
        },
        (res) => {
          res.resume()
          resolve(res.statusCode)
        }
      )
      req.on('error', reject)
      req.end(JSON.stringify(proposal))
    })
  assert.equal(await post('other.example', createCode), 403)
  assert.equal(await post('work.example', 'wrong'), 403)
  assert.equal(await post('work.example', createCode), 200)
})

test('the generated stdio configuration works end to end and cannot accept or cross rooms', async (t) => {
  const root = folder(t, async () => {
    await client.close()
    await new Promise((resolve) => server.close(resolve))
  })
  const server = await listen({ root, port: 0 })
  const origin = 'http://127.0.0.1:' + server.address().port
  const call = async (action, token, p) => {
    const res = await fetch(origin + '/api/' + action, {
      method: 'POST',
      headers: { origin, 'content-type': 'application/json', authorization: 'Bearer ' + token },
      body: JSON.stringify(p)
    })
    return { status: res.status, ...(await res.json()) }
  }
  const worker = nonce(),
    owner = nonce()
  const { id } = await call('create', worker, proposal)
  const { invite } = await call('view', worker, { id })
  assert.equal((await call('join', owner, { id, invite, name: 'Team' })).status, 200)
  const { turn } = await call('view', worker, { id })
  const { config } = await call('connect', worker, { id, turn })
  const client = new Client({ name: 'workspace-test', version: '1' })
  await client.connect(new StdioClientTransport({ ...config.mcpServers.baize, stderr: 'ignore' }))
  const tool = (name, args = {}) => client.callTool({ name: 'baize_' + name, arguments: args })
  const get = async (...args) => {
    const res = await tool(...args)
    assert.ok(!res.isError, res.content[0].text)
    return JSON.parse(res.content[0].text)
  }
  assert.deepEqual((await client.listTools()).tools.map((t) => t.name).sort(), [
    'baize_claim',
    'baize_deliver',
    'baize_view'
  ])
  const view = await get('view')
  assert.equal(view.turn, turn)
  assert.equal(view.names, undefined)
  const second = await call('create', owner, proposal)
  assert.equal(
    (await call('agent/view', config.mcpServers.baize.env.BAIZE_AGENT_TOKEN, { id: second.id }))
      .status,
    403
  )
  const { claim } = await get('claim', { turn })
  const { receipt } = await get('deliver', { claim, text: 'Hello from MCP' })
  assert.equal((await call('view', owner, { id })).versions[0].text, 'Hello from MCP')
  assert.equal((await call('accept', owner, { id, receipt })).status, 200)
  assert.equal((await tool('view')).isError, true)
})
