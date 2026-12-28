import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { tmpdir } from 'node:os'
import { createServer } from 'node:http'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { ElicitRequestSchema } from '@modelcontextprotocol/sdk/types.js'
import { personal } from '../src/personal/core.js'
import { resumeOnce } from '../src/personal/resume.js'
import { nonce } from '../src/identity.js'
function context(t, stop) {
  const home = mkdtempSync(join(tmpdir(), 'approve-')),
    p = personal({ home })
  t.after(async () => {
    await stop?.()
    p.close()
    rmSync(home, { recursive: true, force: true })
  })
  return { p, home }
}
test('approval covers the exact request and expires on any change', async (t) => {
  const { p } = context(t)
  let sent = 0
  for (const key of [
    'recipient',
    'origin',
    'args',
    'agent',
    'cost',
    'environment',
    'context',
    'model'
  ]) {
    const req = {
      action: 'deliver',
      args: { claim: nonce(), text: 'A' },
      recipient: 'reviewer',
      origin: 'https://example.org',
      agent: 'first',
      cost: 2
    }
    const r = await resumeOnce(
      p,
      () => req,
      async () => {
        req[key] =
          key === 'args'
            ? { ...req.args, text: 'B' }
            : key === 'cost'
              ? 3
              : key === 'context'
                ? { organization: { rules: { deliver: 'deny' } } }
                : 'other'
        return 'once'
      },
      () => sent++
    )
    assert.ok(r.isError, key)
  }
  assert.equal(sent, 0)
})
test('one conversation prompt resumes one delivery and changes or rejection send nothing', async (t) => {
  const { p, home } = context(t, async () => {
      await client.close()
      await new Promise((ok) => receiver.close(ok))
    }),
    calls = []
  const receiver = createServer(async (req, res) => {
    let s = ''
    for await (const c of req) s += c
    calls.push([req.url, JSON.parse(s).text])
    res.end('{}')
  })
  await new Promise((ok) => receiver.listen(0, '127.0.0.1', ok))
  const client = new Client(
    { name: 'review', version: '1' },
    { capabilities: { elicitation: { form: {} } } }
  )

  let choice = 'cancel',
    count = 0
  const deny = () => {
    const d = p.portable()
    d.project.rules.share = 'deny'
    p.save(d, p.current().revision)
  }
  client.setRequestHandler(ElicitRequestSchema, async ({ params }) => {
    assert.match(params.message, /costCents/)
    count++
    if (choice === 'change') deny()
    return { action: 'accept', content: { choice: choice === 'change' ? 'once' : choice } }
  })
  await client.connect(
    new StdioClientTransport({
      command: process.execPath,
      args: [resolve('bin/baize.js'), 'connect'],
      env: {
        BAIZE_PERSONAL_HOME: home,
        BAIZE_PERSONAL_GUARD: '1',
        BAIZE_PAIRED: '1',
        BAIZE_AGENT_TOKEN: nonce(),
        BAIZE_ORIGIN: 'http://127.0.0.1:' + receiver.address().port
      },
      stderr: 'ignore'
    })
  )
  const data = { request: nonce(), claim: nonce(), text: 'original' }
  for (choice of ['cancel', 'revise', 'once', 'change', 'once']) {
    const r = await client.callTool({ name: 'baize_deliver', arguments: data })
    assert.equal(
      r.isError,
      choice !== 'once' || (calls.length === 1 && count === 4),
      r.content[0].text
    )
  }
  assert.equal(count, 4)
  assert.deepEqual(calls, [['/api/native/deliver', 'original']])
})
