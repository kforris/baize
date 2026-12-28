import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { resident } from '../src/workspace/resident.js'
import { operations, workspaceChecks } from '../src/personal/operations.js'
import { personal } from '../src/personal/core.js'
test('a denied or undecided sharing rule blocks the proposal in both agent paths', async (t) => {
  const home = mkdtempSync(join(tmpdir(), 'checks-')),
    p = personal({ home })
  const calls = []
  const r = resident({
    root: home,
    identity: 'test',
    check: p.check,
    call: (op) => {
      calls.push(op)
      return {
        requests: [{ state: 'offered', match: { eligible: true, mode: 'draft' }, request: 'q' }]
      }
    }
  })
  t.after(() => {
    r.close()
    p.close()
    rmSync(home, { recursive: true, force: true })
  })
  const d = p.portable()
  for (const share of ['deny', 'ask', 'allow']) {
    d.personal.rules = { draft: 'allow', read: 'allow', share }
    p.save(d, p.current().revision)
    assert.equal(
      workspaceChecks(p.check, 'apply', { mode: 'draft', request: 'q' }, { agent: 'test' }).every(
        (x) => x.effect === 'allow'
      ),
      share === 'allow'
    )
    await r.tick()
  }
  assert.deepEqual(calls, ['inbox', 'inbox', 'inbox', 'apply'])
  assert.throws(() => operations('unknown'))
  assert.throws(() => operations('apply'))
  assert.deepEqual(operations('deliver', null, 1), ['read', 'deliver', 'share', 'spend'])
})
