import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { openStore } from '../src/workspace/store.js'
import { maintain } from '../src/workspace/maintenance.js'
import { nonce } from '../src/identity.js'
test('offline restore preserves deliverables and invalidates pre-snapshot access', async (t) => {
  const parent = mkdtempSync(join(tmpdir(), 'baize-restore-')),
    root = join(parent, 'base'),
    snapshot = join(parent, 'snapshot'),
    dest = join(parent, 'restored')
  let s = openStore(root)
  t.after(() => {
    s?.close()
    rmSync(parent, { recursive: true, force: true })
  })
  const password = nonce()
  const token = await s.accounts.authenticate('register', {
    name: 'Officer',
    login: 'officer',
    password,
    kind: 'company'
  })
  const a = s.accounts.user(token),
    b = { name: 'Sam', id: nonce() }
  const create = () =>
    s.team(
      'create',
      {
        title: 'Review',
        brief: 'Internal',
        criterion: 'Offer',
        allowAgent: true,
        days: 3,
        role: 'owner'
      },
      a
    ).id
  const id = create(),
    pending = create(),
    view = (id) => s.team('view', { id }, a)
  const p = { id: pending, invite: view(pending).invite }
  s.team('join', { id, invite: view(id).invite }, b)
  s.team('submit', { id, turn: view(id).turn, text: 'Kept' }, b)
  const client = s.team('pair', { label: 'One', skills: ['planning'], mode: 'draft', hours: 2 }, b)
  assert.throws(() => maintain('backup', root, snapshot), /Stop/)
  s.close()
  s = null
  assert.ok(maintain('doctor', root).healthy)
  maintain('backup', root, snapshot)
  assert.throws(() => maintain('restore', snapshot, root))
  maintain('restore', snapshot, dest)
  s = openStore(dest)
  assert.equal(s.accounts.user(token), undefined)
  assert.throws(() => s.hub.authenticate(client.token))
  assert.throws(() => s.team('join', p, b))
  assert.ok(await s.accounts.authenticate('login', { login: 'officer', password }))
  assert.match(JSON.stringify(view(id)), /Kept/)
  writeFileSync(join(snapshot, 'host.key'), nonce())
  assert.throws(() => maintain('restore', snapshot, join(parent, 'bad')), /checksum/)
})
