import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { openStore, Problem } from '../src/workspace/store.js'
import { listen } from '../src/workspace/server.js'
import { nonce } from '../src/identity.js'
const owner = { id: nonce(), name: 'Office' },
  author = { id: nonce(), name: 'Sam' },
  other = { id: nonce(), name: 'Sam' }
const terms = {
  title: 'Travel',
  brief: 'Private invitation',
  criterion: 'Three options',
  allowAgent: true,
  days: 2,
  role: 'owner',
  required: ['planning'],
  ceiling: 'draft',
  duration: 8
}
const profile = { label: 'Planner', skills: ['planning'], mode: 'deliver', hours: 24 }
const denied = (e) => e instanceof Problem && e.status === 403
function setup(t, project = {}, personal = {}) {
  const root = mkdtempSync(join(tmpdir(), 'baize-agents-'))
  let s = openStore(root)
  t.after(() => {
    s.close()
    rmSync(root, { recursive: true, force: true })
  })
  const team = (action, p = {}, user = author) => s.team(action, p, user)
  const { id } = team('create', { ...terms, ...project }, owner)
  const view = (who = owner) => team('view', { id }, who)
  const link = { id, invite: view().invite }
  const client = team('pair', { ...profile, ...personal })
  const send = (automatic = true) => team('forward', { ...link, client: client.id, automatic })
  const run = (op, args = {}, token = client.token) => s.hub.run(op, args, token)
  const approve = (r, change = {}, who = author) => {
    team('authorizeRead', { request: r.request }, who)
    return team(
      'approve',
      {
        request: r.request,
        revision: r.proposal.revision,
        mode: r.proposal.mode,
        hours: r.proposal.hours,
        ...change
      },
      who
    )
  }
  return {
    team,
    id,
    link,
    view,
    client,
    send,
    run,
    approve,
    restart() {
      s.close()
      s = openStore(root)
    }
  }
}
test('an agent sees only forwarded briefs, can apply once and needs human approval for work', (t) => {
  const { team, send, run, approve, view, link, restart } = setup(t)
  assert.deepEqual(run('inbox').requests, [])
  const v = send(false),
    ref = { request: v.request }
  assert.equal(v.state, 'offered')
  assert.equal(JSON.stringify(run('inbox')).includes(link.invite), false)
  assert.equal(run('inbox').requests[0].terms.brief, undefined)
  assert.equal(run('status', ref).terms.criterion, undefined)
  assert.throws(() => run('view', ref), denied)
  assert.throws(() => run('apply', { ...ref, mode: 'deliver', hours: 8, plan: 'Direct' }), denied)
  const p = { ...ref, mode: 'draft', hours: 8, plan: 'Prepare 3 alternatives' }
  const r = run('apply', p)
  assert.deepEqual(run('apply', p), r)
  assert.equal(r.terms.brief, undefined)
  assert.throws(
    () => team('approve', { ...ref, mode: 'draft', hours: 2, revision: r.proposal.revision }),
    denied
  )
  assert.throws(() => team('authorizeRead', ref, other), denied)
  team('authorizeRead', ref)
  assert.equal(run('inbox').requests[0].terms.brief, terms.brief)
  assert.throws(() => run('view', ref), denied)
  assert.throws(() => run('apply', { ...p, plan: 'Changed' }))
  assert.throws(() => run('approve', ref))
  assert.equal(view().state, 'waiting')
  assert.throws(() => approve(r, {}, other), denied)
  assert.throws(() => approve(r, { hours: 24 }), denied)
  assert.throws(() => approve(r, { revision: nonce() }))
  assert.throws(() => run('draft', { ...ref, turn: nonce(), text: 'Early' }), denied)
  assert.throws(() => approve(r, { mode: 'deliver' }), denied)
  restart()
  approve(r, { hours: 2 })
  assert.throws(() => approve(r))
  assert.equal(run('status', ref).grant.mode, 'draft')
  assert(view().connection.until <= Date.now() + 7200000)
  const { turn } = run('view', ref)
  assert.throws(() => run('claim', { ...ref, turn }), denied)
  run('draft', { ...ref, turn, text: 'Only Sam can see this' })
  assert.equal(view().draft, undefined)
  assert.equal(view(author).draft.text, 'Only Sam can see this')
  team('submit', { id: link.id, turn, text: 'Edited text' })
  assert.equal(run('status', ref).state, 'finished')
  assert.throws(() => run('view', ref), denied)
})
test('abilities, permissions and hour limits are intersected, including single-room connections', (t) => {
  const { send, run, team, link, view } = setup(
    t,
    {},
    { skills: ['writing'], mode: 'read', hours: 2 }
  )
  const r = send()
  assert.deepEqual(r.match, { missing: ['planning'], eligible: false, mode: 'read', hours: 2 })
  assert.equal(r.proposal, null)
  assert.throws(
    () => run('apply', { request: r.request, mode: 'read', hours: 2, plan: 'Read' }),
    denied
  )
  team('join', link)
  const p = { id: link.id, turn: view().turn }
  assert.throws(() => team('connect', { ...p, mode: 'read' }), denied)
  assert.throws(() => team('connect', { ...p, mode: 'deliver', skills: ['planning'] }), denied)
  assert.throws(() => team('connect', { ...p, hours: 24, skills: ['planning'] }), denied)
})
test('refusal, withdrawal, rotation and competing joins invalidate a pending approval', (t) => {
  const { team, id, link, send, approve, run, client } = setup(t)
  const a = send()
  team('decline', { request: a.request })
  assert.throws(() => approve(a))
  assert.equal(run('status', { request: a.request }).terms, undefined)
  const b = send()
  run('withdraw', { request: b.request })
  assert.throws(() => approve(b))
  const c = send()
  const next = team('rotate', { id }, owner)
  assert.throws(() => approve(c))
  assert.throws(() => send(), denied)
  const d = team('forward', { ...link, invite: next.invite, client: client.id, automatic: true })
  team('join', { id, invite: next.invite }, other)
  assert.throws(() => approve(d))
  assert.deepEqual(run('inbox').requests, [])
})
test('unpairing disables all client calls, releases a live claim and prevents credential reuse', (t) => {
  const { team, send, run, view, client, id, approve } = setup(t, { ceiling: 'deliver' })
  const r = send()
  const ref = { request: r.request }
  const foreign = team('pair', profile, other)
  assert.throws(() => run('status', ref, foreign.token), denied)
  assert.throws(() => team('unpair', { client: client.id }, other), denied)
  approve(r)
  const { turn } = run('view', ref)
  const { claim } = run('claim', { ...ref, turn })
  team('unpair', { client: client.id })
  assert.throws(() => run('deliver', { ...ref, claim, text: 'Late' }), denied)
  assert.equal(view().connection, null)
  assert.equal(view().state, 'open')
  assert.notEqual(view().turn, turn)
  assert.throws(
    () => team('forward', { id, client: client.id, turn: view().turn, automatic: true }),
    denied
  )
})
test('paired agent can be reused after revision only with a fresh request', (t) => {
  const { team, view, send, run, client, approve, id } = setup(t, { ceiling: 'deliver' })
  const first = send()
  approve(first)
  const request = first.request
  const { turn } = run('view', { request })
  const { claim } = run('claim', { turn, request })
  const { receipt } = run('deliver', { request, claim, text: 'Version one' })
  team('revise', { id, receipt, text: 'Try again' }, owner)
  assert.throws(() => run('view', { request }), denied)
  const replay = { id, turn, client: client.id, automatic: true }
  assert.throws(() => team('forward', replay))
  const next = team('forward', { ...replay, turn: view().turn })
  assert.notEqual(next.request, request)
  approve(next, { mode: 'read' })
  const ref = { request: next.request }
  assert.equal(run('view', ref).feedback, 'Try again')
  assert.throws(() => run('draft', { ...ref, turn: view().turn, text: 'No' }), denied)
  team('disconnect', { id, generation: view().connection.generation })
  assert.throws(() => approve(next))
})
test('a single-room grant supersedes pending requests, even after disconnect', (t) => {
  const { team, client, id, link, run, view, approve } = setup(t)
  team('join', link)
  const { turn } = view()
  const proposal = team('forward', { id, turn, client: client.id, automatic: true })
  team('connect', { id, turn, skills: ['planning'], mode: 'read' })
  team('disconnect', { id, generation: view().connection.generation })
  assert.equal(run('status', { request: proposal.request }).state, 'superseded')
  assert.throws(() => approve(proposal))
})
test('no agent briefing when assistants are prohibited or the invite grants review rights', (t) => {
  const { send, team, client } = setup(t, { allowAgent: false })
  assert.throws(() => send(), denied)
  const { id } = team('create', { ...terms, role: 'worker' }, owner)
  const { invite } = team('view', { id }, owner)
  assert.throws(() => team('forward', { id, invite, client: client.id, automatic: true }), denied)
})
test('A2A JSON-RPC discovery, version, scoped SendMessage, review and private draft across transports', async (t) => {
  const root = mkdtempSync(join(tmpdir(), 'baize-a2a-'))
  const server = await listen({ root, port: 0 })
  t.after(async () => {
    await new Promise((r) => server.close(r))
    rmSync(root, { recursive: true, force: true })
  })
  const base = 'http://127.0.0.1:' + server.address().port
  const card = await (await fetch(base + '/.well-known/agent-card.json')).json()
  assert.equal(card.supportedInterfaces[0].protocolVersion, '1.0')
  const post = (path, body, headers) =>
    fetch(base + path, {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...headers },
      body: JSON.stringify(body)
    })
  const account = async (login) => {
    const response = await post(
      '/api/team/register',
      { name: login, login, password: nonce(), kind: 'personal' },
      { origin: base }
    )
    const cookie = response.headers.get('set-cookie').split(';')[0]
    return async (action, p) =>
      (await post('/api/team/' + action, p, { cookie, origin: base })).json()
  }
  const org = await account('office'),
    writer = await account('writer')
  const { id } = await org('create', terms)
  const { invite } = await org('view', { id })
  const c = await writer('pair', profile)
  const authorization = 'Bearer ' + c.config.mcpServers.baize.env.BAIZE_AGENT_TOKEN
  const { request } = await writer('forward', { id, invite, client: c.id, automatic: false })
  const call = async (data, version = '1.0') =>
    (
      await post(
        '/a2a',
        {
          jsonrpc: '2.0',
          id: 12,
          method: 'SendMessage',
          params: { message: { messageId: nonce(), role: 'ROLE_USER', parts: [{ data }] } }
        },
        { authorization, 'a2a-version': version }
      )
    ).json()
  assert.equal((await post('/a2a', {})).status, 401)
  assert.equal((await call({ action: 'inbox' }, '0.3')).error.code, -32009)
  const receive = async (data) => (await call(data)).result.message.parts[0].data
  assert.equal((await receive({ action: 'inbox' })).requests[0].request, request)
  const { proposal } = await receive({
    action: 'apply',
    request,
    hours: 2,
    mode: 'draft',
    plan: 'Three plans'
  })
  assert.equal((await call({ request, action: 'view' })).error.code, -32004)
  assert.equal((await receive({ action: 'status', request })).terms.brief, undefined)
  await writer('authorizeRead', { request })
  assert.equal((await receive({ action: 'status', request })).terms.brief, terms.brief)
  await writer('approve', { request, hours: 2, mode: 'draft', revision: proposal.revision })
  const { turn } = await receive({ request, action: 'view' })
  await receive({ request, action: 'draft', turn, text: 'Private A2A draft' })
  assert.equal((await writer('view', { id })).draft.text, 'Private A2A draft')
  assert.equal((await org('view', { id })).draft, undefined)
  await writer('unpair', { client: c.id })
  assert.equal((await post('/a2a', {}, { authorization })).status, 401)
})
