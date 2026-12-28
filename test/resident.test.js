import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { resident, localOutline } from '../src/workspace/resident.js'
import { nonce } from '../src/identity.js'
import { openStore } from '../src/workspace/store.js'
function folder(t) {
  const root = mkdtempSync(join(tmpdir(), 'baize-resident-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  return root
}
const allow = () => ({ effect: 'allow' })
test('paired resident requests access then waits, drafts privately after consent, stops on revocation', async (t) => {
  const root = mkdtempSync(join(tmpdir(), 'baize-resident-')),
    s = openStore(join(root, 'team'))
  const a = { id: nonce(), name: 'A' },
    b = { id: nonce(), name: 'B' }
  const { id } = s.team(
    'create',
    {
      role: 'owner',
      title: 'Plan',
      brief: 'Read. Prepare',
      criterion: 'Checklist',
      days: 2,
      allowAgent: true
    },
    a
  )
  const view = () => s.team('view', { id }, a)
  const c = s.team('pair', { label: 'Helper', skills: ['planning'], mode: 'draft', hours: 2 }, b)
  const { request } = s.team(
    'forward',
    { id, invite: view().invite, client: c.id, automatic: false },
    b
  )
  const r = resident({
    root,
    identity: c.id,
    call: (op, p) => s.hub.run(op, p, c.token),
    check: allow,
    compose: localOutline
  })
  t.after(() => {
    r.close()
    s.close()
    rmSync(root, { recursive: true, force: true })
  })
  assert.equal((await r.tick()).jobs.length, 0)
  const { proposal } = s.team('authorizeRead', { request }, b)
  assert.equal((await r.tick()).jobs.length, 0)
  s.team('approve', { request, revision: proposal.revision, hours: 2, mode: 'draft' }, b)
  assert.equal((await r.tick()).jobs[0].state, 'drafted')
  assert.match(s.team('view', { id }, b).draft.text, /Checklist/)
  assert.equal(view().draft, undefined)
  s.team('unpair', { client: c.id }, b)
  await assert.rejects(r.tick())
})
function mock(root, extra = {}) {
  const item = {
    state: 'active',
    readable: true,
    request: 'q',
    grant: { mode: 'draft', until: 50000 }
  }
  const remote = {
    inbox: { requests: [item] },
    view: { state: 'open', mode: 'draft', turn: 't', due: 60000 },
    draft: { saved: true }
  }
  const args = {
    root,
    identity: 'one',
    call: (op) => remote[op],
    check: allow,
    compose: () => 'sample',
    now: () => 100,
    ...extra
  }
  return { args, remote, item }
}
test('charge before work, bound retries, avoid repeat after restart or lost response', async (t) => {
  let time = 100,
    calls = 0
  const { args, item } = mock(folder(t), {
    cost: 4,
    budget: 8,
    now: () => time,
    compose: () => {
      if (++calls === 1) throw Object.assign(Error('retry'), { retryable: true })
      return 'ok'
    }
  })
  let r = resident(args)
  assert.equal((await r.tick()).jobs[0].state, 'retry')
  await r.tick()
  assert.equal(calls, 1)
  r.close()
  time += 3000
  r = resident(args)
  assert.equal((await r.tick()).jobs[0].state, 'drafted')
  await r.tick()
  item.request = 'q2'
  assert.equal((await r.tick()).spent, 8)
  assert.equal(calls, 2)
  r.close()
  const call = args.call
  r = resident({
    ...args,
    budget: 12,
    call: (op) => {
      if (op === 'draft') throw Error('lost')
      return call(op)
    }
  })
  assert.equal((await r.tick()).jobs[0].state, 'review')
  await r.tick()
  assert.equal(calls, 3)
  r.close()
})
test('pause or a changed personal decision during work prevents submission', async (t) => {
  for (const option of ['pause', 'change']) {
    let allowed = true
    const { args } = mock(folder(t), {
      check: () => ({ effect: allowed ? 'allow' : 'deny' }),
      compose: () => {
        if (option === 'pause') r.stop(true)
        else allowed = false
        return 'work'
      }
    })
    const r = resident(args)
    assert.equal((await r.tick()).jobs[0].state, 'stopped')
    r.close()
  }
})
test('competing workers cannot both spend on a turn', async (t) => {
  let calls = 0
  const { args } = mock(folder(t), {
    compose: async () => {
      calls++
      return 'ok'
    }
  })
  const a = resident(args),
    b = resident(args)
  await Promise.all([a.tick(), b.tick()])
  assert.equal(calls, 1)
  a.close()
  b.close()
})
