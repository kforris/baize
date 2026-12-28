import { workspace } from '../src/workspace/sdk.js'
import { installWorkspace } from '../src/workspace/plugin.js'
import { nonce } from '../src/identity.js'
import assert from 'node:assert/strict'
export async function exercise(base, createCode) {
  const account = async (kind) => {
    const c = workspace(base, { createCode })
    const login = kind + nonce().slice(0, 10),
      password = nonce()
    const { user } = await c.call('register', { name: login, login, password, kind })
    return { c, user, login, password }
  }
  const { c: owner, login, password } = await account('company'),
    { c: writer } = await account('personal'),
    { c: next, user } = await account('personal')
  const records = new Map(),
    commands = new Map()
  const host = {
    register: (name, fn) => commands.set(name, fn),
    cursor: (id) => records.get(id)?.at(-1)?.cursor,
    recordOnce: (id, cursor, event) => {
      const rows = records.get(id) || []
      if (!rows.some((x) => x.cursor === cursor)) rows.push(event)
      records.set(id, rows)
    }
  }
  installWorkspace(host, owner)
  const input = {
    key: 'pilot-' + nonce().slice(0, 10),
    brief: {
      role: 'owner',
      title: 'Travel',
      brief: 'Internal material',
      criterion: 'Two alternatives',
      allowAgent: true,
      days: 4,
      listed: true
    }
  }
  const { id, invite } = await commands.get('baize.open')(input)
  assert.equal((await commands.get('baize.open')(input)).id, id)
  await assert.rejects(
    commands.get('baize.open')({ ...input, brief: { ...input.brief, title: 'Different' } })
  )
  const listing = (await writer.call('list')).discover.find((x) => x.id === id)
  assert.equal(listing.terms.brief, undefined)
  await writer.join(id, invite)
  let turn = (await writer.view(id)).turn
  await writer.call('connect', { id, turn, mode: 'draft' })
  const generation = (await owner.view(id)).connection.generation
  await commands.get('baize.revoke')({ id, generation })
  await owner.call('inviteReader', { id })
  await next.join(id, (await owner.view(id)).readerInvite)
  turn = (await owner.view(id)).turn
  await owner.call('proposeTransfer', { id, turn, member: user.id })
  const proposal = (await next.view(id)).transfer.id
  await writer.call('confirmTransfer', { id, proposal })
  assert.equal((await writer.view(id)).role, 'worker')
  await assert.rejects(next.submit(id, turn, 'no'))
  await next.call('confirmTransfer', { id, proposal })
  await assert.rejects(writer.view(id))
  await next.submit(id, turn, 'One')
  const first = (await owner.view(id)).versions[0].receipt
  await commands.get('baize.review')({ id, receipt: first, feedback: 'One more' })
  await next.submit(id, (await next.view(id)).turn, 'One and two')
  const receipt = (await owner.view(id)).versions[1].receipt
  await assert.rejects(owner.accept(id, first))
  await commands.get('baize.review')({ id, receipt })
  assert.equal((await commands.get('baize.sync')({ id })).count, 4)
  assert.equal((await commands.get('baize.sync')({ id })).count, 0)
  assert.deepEqual(
    records.get(id).map((x) => x.type),
    ['submitted', 'revision', 'submitted', 'accepted']
  )
  await owner.logout()
  await assert.rejects(owner.events(id))
  await next.logout()
  await writer.logout()
  return { id, login, password, receipt }
}
