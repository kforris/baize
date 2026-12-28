import test from 'node:test'
import assert from 'node:assert/strict'
import { previewSources, guarded } from '../src/personal/sources.js'
import { personal } from '../src/personal/core.js'
import { tmpdir } from 'node:os'
import { mkdtempSync, rmSync } from 'node:fs'
import { join } from 'node:path'
test('opt-in adapters filter credentials and expose conflicts without copying source text', () => {
  const rows = ['agents', 'claude', 'cursor', 'skill'].map((source) => ({
    source,
    text: 'baize: publish allow\napi_key=PRIVATE'
  }))
  rows.push(
    {
      source: 'mcp',
      text: '{"mcpServers":{"PRIVATE":{"url":"PRIVATE","env":{"secret":"PRIVATE"}}}}'
    },
    { source: 'policy', text: '{"rules":{"publish":"deny"}}' },
    { source: 'opencode', text: '{"permission":{"edit":"allow"}}' }
  )
  const r = previewSources(rows, { edit: 'deny' })
  assert.deepEqual(r.conflicts, ['publish'])
  assert.deepEqual(r.changed, ['edit'])
  assert.deepEqual(r.rules, { publish: 'deny', edit: 'allow', share: 'ask', delegate: 'ask' })
  assert.ok(!JSON.stringify(r).includes('PRIVATE'))
  assert.throws(() => previewSources([{ source: 'policy', text: '{"env":"secret"}' }], {}))
})
test('adapter rechecks organization at execution and never resolves its ask locally', async (t) => {
  const home = mkdtempSync(join(tmpdir(), 'adapter-')),
    p = personal({ home })
  t.after(() => {
    p.close()
    rmSync(home, { recursive: true, force: true })
  })
  const d = p.portable()
  d.personal.rules.edit = 'allow'
  p.save(d, p.current().revision)
  let calls = 0,
    effect = 'allow'
  const op = { action: 'edit' },
    hooks = {
      authority: () => ({ organization: { rules: { edit: effect } } }),
      perform: () => ++calls
    }
  assert.equal((await guarded(p, op, hooks)).value, 1)
  for (effect of ['deny', 'ask']) assert.equal((await guarded(p, op, hooks)).authorized, false)
  assert.equal(calls, 1)
  await assert.rejects(guarded(p, op, { ...hooks, authority: () => ({}) }))
})
