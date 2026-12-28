import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { tmpdir } from 'node:os'
import { execFileSync } from 'node:child_process'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { openCode } from '../src/personal/adapter.js'
test('OpenCode permissions travel through the CLI to two independent stdio clients', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'transfer-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const env = { BAIZE_PERSONAL_HOME: dir, NODE_NO_WARNINGS: '1' }
  const args = [resolve('bin/baize.js'), 'personal']
  const f = join(dir, 'opencode.json')
  const preview = (...extra) =>
    JSON.parse(
      execFileSync(process.execPath, [...args, 'opencode', f, ...extra], {
        env: { ...process.env, ...env },
        encoding: 'utf8'
      })
    )
  const permissions = [
    ['edit', '*', 'allow'],
    ['shell', 'npm test', 'allow'],
    ['shell', 'git push *', 'ask']
  ].map(([action, resource, effect]) => ({ action, resource, effect }))
  writeFileSync(f, JSON.stringify({ permissions, apiKey: 'never import this' }))
  const d = preview()
  assert.equal(JSON.stringify(d).includes('never import'), false)
  preview(d.review)
  for (const name of ['client-one', 'client-two']) {
    const c = new Client({ name, version: '1' })
    try {
      await c.connect(
        new StdioClientTransport({ command: process.execPath, args: [...args, 'mcp'], env })
      )
      for (const action of ['edit', 'test', 'publish']) {
        const r = await c.callTool({ name: 'baize_check', arguments: { action } })
        assert.equal(JSON.parse(r.content[0].text).effect, action === 'publish' ? 'ask' : 'allow')
      }
    } finally {
      await c.close()
    }
  }
  assert.deepEqual(openCode('{"permission":{"edit":{"*":"allow","secret":"deny"}}}').rules, {
    edit: 'deny'
  })
})
