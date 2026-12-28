import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { createHmac } from 'node:crypto'
import { SignJWT, generateKeyPair } from 'jose'
import { listen } from '../src/workspace/server.js'
import { workspace } from '../src/workspace/sdk.js'
import { nonce } from '../src/identity.js'
import { enterprise, proposeSample, verifyEmployee } from '../src/workspace/enterprise.js'
import { slackReview } from '../src/workspace/slack.js'
async function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), 'office-')),
    server = await listen({ port: 0, root }),
    base = 'http://127.0.0.1:' + server.address().port
  t.after(async () => {
    await new Promise((ok) => server.close(ok))
    rmSync(root, { recursive: true, force: true, maxRetries: 4 })
  })
  async function account(kind) {
    const c = workspace(base)
    const { user } = await c.call('register', {
      kind,
      name: 'Example',
      login: 'user' + nonce().slice(0, 10),
      password: nonce()
    })
    return { c, user }
  }
  const { c: owner, user } = await account('company'),
    { c: person } = await account('personal')
  const { privateKey, publicKey } = await generateKeyPair('RS256'),
    issuer = 'https://id.example.org',
    audience = 'baize'
  const token = await new SignJWT({})
    .setProtectedHeader({ alg: 'RS256', typ: 'at+jwt' })
    .setSubject('employee-1')
    .setIssuedAt()
    .setIssuer(issuer)
    .setAudience(audience)
    .setExpirationTime('5m')
    .sign(privateKey)
  const staff = {
    active: true,
    accountId: user.id,
    permissions: ['invite', 'review', 'transfer'],
    client: owner
  }
  const verify = verifyEmployee({ issuer, audience, publicKey })
  const office = enterprise({
    verify,
    lookup: ({ issuer: iss, subject }) =>
      (iss === issuer && subject === 'employee-1') || (iss === 'slack:T1' && subject === 'U1')
        ? staff
        : null
  })
  const details = {
    kind: 'interview',
    title: 'Sample assignment',
    sample: 'Two synthetic rows',
    criterion: 'Compare both',
    days: 1,
    reviewedForSharing: true
  }
  return { root, base, owner, person, token, staff, details, office, account }
}
test('interview restricts the invitation, one assistant and the final minute of access', async (t) => {
  const { base, owner, person, token, staff, details, office } = await fixture(t)
  await assert.rejects(office.invite(token + 'x', 'hr1', details))
  await assert.rejects(office.invite(token, 'hr1', { ...details, reviewedForSharing: false }))
  const { id, invite } = await office.invite(token, 'hr1', details)
  assert.equal((await person.call('preview', { id, invite })).terms.brief, details.sample)
  await person.join(id, invite)
  const { turn, due } = await person.view(id)
  await assert.rejects(person.call('connect', { id, turn, mode: 'deliver', hours: 2 }))
  const now = Date.now
  t.mock.method(Date, 'now', () => due - 60000)
  const grant = await person.call('connect', { id, turn, mode: 'draft', hours: 2 })
  assert.equal(grant.until, due)
  const view = async () =>
    fetch(base + '/api/agent/view', {
      method: 'POST',
      headers: {
        authorization: 'Bearer ' + grant.config.mcpServers.baize.env.BAIZE_AGENT_TOKEN,
        'content-type': 'application/json'
      },
      body: JSON.stringify({ id })
    })
  assert.equal((await view()).ok, true)
  await assert.rejects(person.call('connect', { id, turn, mode: 'draft', hours: 2 }))
  Date.now.mock.mockImplementation(() => due)
  assert.equal((await view()).ok, false)
  Date.now.mock.restore()
  assert.equal(Date.now, now)
})
test('candidate initiates and signed office review checks current account, role and receipt', async (t) => {
  const { root, owner, person, token, staff, details, office } = await fixture(t)
  const { id, invite } = await proposeSample(person, 'sample1', details)
  await office.join(token, id, invite)
  const submit = async (text) => {
    await person.submit(id, (await person.view(id)).turn, text)
    return (await owner.events(id)).at(-1)
  }
  const first = await submit('Draft 1')
  await office.review(token, id, first.receipt, 'Compare a second row')
  const latest = await submit('Draft 2')
  await assert.rejects(office.review(token, id, first.receipt))
  const account = staff.accountId
  staff.accountId = nonce()
  await assert.rejects(office.review(token, id, latest.receipt), /mismatch/)
  staff.accountId = account
  const posts = [],
    signingSecret = nonce()
  const open = () =>
    slackReview({
      file: join(root, 'slack.db'),
      team: 'T1',
      channel: 'C1',
      app: 'A1',
      signingSecret,
      token: 'fake',
      office,
      transport: async (url, init) => {
        assert.equal(url, 'https://slack.com/api/chat.postMessage')
        assert.doesNotMatch(init.body, /Draft|synthetic/)
        posts.push(JSON.parse(init.body))
        return Response.json({ ok: true, channel: 'C1', ts: '1.2' })
      }
    })
  let adapter = open()
  try {
    await Promise.all([adapter.notify(latest), adapter.notify(latest)])
    adapter.close()
    adapter = open()
    await adapter.notify(latest)
    assert.equal(posts.length, 1)
    const click = (n, { team = 'T1', user = 'U1', bad = false, age = 0 } = {}) => {
      const raw = Buffer.from(
        new URLSearchParams({
          payload: JSON.stringify({
            type: 'block_actions',
            api_app_id: 'A1',
            team: { id: team },
            channel: { id: 'C1' },
            user: { id: user },
            message: { ts: '1.2' },
            actions: [{ ...posts[0].blocks[0].accessory, action_ts: n }]
          })
        }).toString()
      )
      const stamp = String(Math.floor(Date.now() / 1000) - age)
      const sig = createHmac('sha256', bad ? 'x' : signingSecret)
        .update(`v0:${stamp}:`)
        .update(raw)
        .digest('hex')
      return adapter.receive(raw, {
        'x-slack-request-timestamp': stamp,
        'x-slack-signature': 'v0=' + sig
      })
    }
    for (const bad of [{ bad: true }, { team: 'T2' }, { user: 'other' }, { age: 400 }])
      await assert.rejects(click(1, bad))
    staff.active = false
    await assert.rejects(click(2), /denied/)
    staff.active = true
    staff.permissions = []
    await assert.rejects(click(3), /denied/)
    staff.permissions = ['review']
    assert.equal(await click(4), 'accepted')
    assert.equal(await click(4), 'duplicate')
    assert.equal((await owner.events(id)).filter((e) => e.type === 'accepted').length, 1)
  } finally {
    adapter.close()
  }
})
test('contract handover requires both contributors and preserves the original due date', async (t) => {
  const { owner, person, token, details, office, account } = await fixture(t)
  const { c: next, user } = await account('personal')
  const { id, invite } = await office.invite(token, 'outsourcing1', {
    ...details,
    kind: 'contract'
  })
  await person.join(id, invite)
  await owner.call('inviteReader', { id })
  await next.join(id, (await owner.view(id)).readerInvite)
  const { turn, due } = await owner.view(id)
  await office.transfer(token, id, turn, user.id)
  const proposal = (await next.view(id)).transfer.id
  await person.call('confirmTransfer', { id, proposal })
  await assert.rejects(next.submit(id, turn, 'Early'))
  await next.call('confirmTransfer', { id, proposal })
  await assert.rejects(person.view(id))
  assert.equal((await next.view(id)).due, due)
  await next.submit(id, turn, 'Complete')
  await office.review(token, id, (await owner.events(id))[0].receipt)
})
