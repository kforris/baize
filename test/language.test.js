import test from 'node:test'
import assert from 'node:assert/strict'
import { parsePreference } from '../src/personal/language.js'
import { templates } from '../src/personal/core.js'
test('only understood complete clauses become proposals', () => {
  for (const s of [
    '可以改代码和跑测试，公开发布前先问我',
    '可自行改代码和测试，公开发布须本人确认',
    'Allow edit and run tests, ask before publish'
  ])
    assert.deepEqual(parsePreference(s).rules, templates.development)
  assert.equal(parsePreference('除非得到允许否则不可以发布').skipped, 1)
  const r = parsePreference('允许发布，禁止发布')
  assert.deepEqual(r.conflicts, ['publish'])
  assert.equal(r.rules.publish, 'deny')
})
