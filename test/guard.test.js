import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { tmpdir } from 'node:os'
import { createServer } from 'node:http'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { personal } from '../src/personal/core.js'
import { nonce } from '../src/identity.js'
test('personal guard rechecks a live MCP request before network access', async (t) => {
  const home = mkdtempSync(join(tmpdir(), 'guard-')),
    p = personal({ home })
  const calls = []
  const service = createServer((req, res) => {
    calls.push(req.url)
    res.end('{}')
  })
  await new Promise((ok) => service.listen(0, '127.0.0.1', ok))
  const client = new Client({ name: 'local-check', version: '1' })
  t.after(async () => {
    await client.close()
    p.close()
    await new Promise((ok) => service.close(ok))
    rmSync(home, { recursive: true, force: true })
  })
  const env = {
    BAIZE_PERSONAL_HOME: home,
    BAIZE_PERSONAL_GUARD: '1',
    BAIZE_PAIRED: '1',
    BAIZE_AGENT_TOKEN: nonce(),
    BAIZE_ORIGIN: 'http://127.0.0.1:' + service.address().port
  }
  await client.connect(
    new StdioClientTransport({
      command: process.execPath,
      args: [resolve('bin/baize.js'), 'connect'],
      env,
      stderr: 'ignore'
    })
  )
  const call = () => client.callTool({ name: 'baize_inbox', arguments: {} })
  assert.equal((await call()).isError, true)
  const d = p.portable()
  d.personal.rules.read = 'allow'
  p.save(d, p.current().revision)
  assert.equal((await call()).isError, false)
  d.project.rules.read = 'deny'
  p.save(d, p.current().revision)
  assert.equal((await call()).isError, true)
  assert.deepEqual(calls, ['/api/native/inbox'])
})
