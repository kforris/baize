import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { randomBytes } from 'node:crypto'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { createBoard, createVault, unlock, identity, sha256 } from '../index.js'
import { createServer } from '../src/mcp.js'
import { policy, ownerProfile, agentProfile, task, enroll } from '../examples/scenario.js'

const cli = fileURLToPath(new URL('../bin/baize.js', import.meta.url))
const example = (name) => fileURLToPath(new URL('../examples/' + name + '.json', import.meta.url))
function temp(t) {
  const dir = mkdtempSync(join(tmpdir(), 'baize-client-'))
  t.after(() => rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }))
  return {
    BAIZE_DB: join(dir, 'board.db'),
    BAIZE_VAULT: join(dir, 'test.vault'),
    BAIZE_PASSPHRASE: randomBytes(24).toString('hex')
  }
}
test('encrypted vault, CLI persistence, wrong pin and non-interactive approval rejection', (t) => {
  const env = temp(t)
  function run(args, input, ok = true) {
    const r = spawnSync(process.execPath, [cli, ...args], {
      encoding: 'utf8',
      env: { ...process.env, BAIZE_CHECKPOINT: '', BAIZE_TOKEN_CONFIG: '', ...env },
      input: JSON.stringify(input),
      timeout: 15000
    })
    if (!ok) {
      assert.equal(r.status, 1)
      return r.stderr
    }
    assert.equal(r.status, 0, r.stderr)
    return JSON.parse(r.stdout)
  }
  const { key } = run(['keygen', example('owner')])
  assert.equal(run(['whoami']).key, key)
  assert.throws(() => createVault(env.BAIZE_VAULT, env.BAIZE_PASSPHRASE, agentProfile))
  assert.throws(() => unlock(env.BAIZE_VAULT, 'wrong-key-for-testing'))
  const { workspace } = run(['init', example('workspace')])
  env.BAIZE_WORKSPACE = workspace
  run(['act', '-', 'test-1'], task({ key }))
  assert.equal(run(['view']).cards[0].state, 'open')
  assert.match(run(['act', '-'], { type: 'approve' }, false), /interactive terminal/)
  assert.equal(run(['checkpoint']).seq, 2)
  env.BAIZE_WORKSPACE = sha256('other')
  assert.match(run(['verify'], undefined, false), /workspace/)
})
test(
  'MCP stdio exposes only the agent surface and rechecks revocation',
  { timeout: 30000 },
  async (t) => {
    const env = temp(t)
    createVault(env.BAIZE_VAULT, env.BAIZE_PASSPHRASE, {
      ...agentProfile,
      localNotes: 'PRIVATE_SAMPLE'
    })
    assert.ok(!readFileSync(env.BAIZE_VAULT, 'utf8').includes('PRIVATE_SAMPLE'))
    const agent = unlock(env.BAIZE_VAULT, env.BAIZE_PASSPHRASE)
    const owner = identity(ownerProfile)
    const board = createBoard(env.BAIZE_DB, owner, policy)
    env.BAIZE_WORKSPACE = board.workspace
    const transport = new StdioClientTransport({
      command: process.execPath,
      args: [cli, 'mcp'],
      env,
      stderr: 'pipe'
    })
    const client = new Client({ name: 'baize-offline-test', version: '1.0.0' })
    try {
      assert.throws(() => createServer(board, owner), /agent/)
      enroll(board, owner, agent)
      board.act(owner, task(owner, { kind: 'report' }))
      await client.connect(transport)
      assert.deepEqual((await client.listTools()).tools.map((t) => t.name).sort(), [
        'baize_claim',
        'baize_deliver',
        'baize_view'
      ])
      const call = (name, args = {}) => client.callTool({ name: 'baize_' + name, arguments: args })
      const view = await call('view')
      assert.equal(JSON.parse(view.content[0].text).cards[0].state, 'open')
      assert.ok(!JSON.stringify(view).includes('PRIVATE_SAMPLE'))
      const claim = { task: 'trial', operation: 'first' }
      assert.equal((await call('claim', { ...claim, approved: true })).isError, true)
      const receipt = await call('claim', claim)
      assert.ok(!receipt.isError)
      assert.deepEqual(await call('claim', claim), receipt)
      const delivered = await call('deliver', {
        claim: JSON.parse(receipt.content[0].text).id,
        task: 'trial',
        operation: 'second',
        evidence: sha256('ok')
      })
      assert.ok(!delivered.isError)
      assert.equal(board.view(owner).cards[0].state, 'delivered')
      board.act(owner, { type: 'revoke', key: agent.key })
      assert.equal((await call('view')).isError, true)
    } finally {
      await client.close()
      board.close()
    }
  }
)
