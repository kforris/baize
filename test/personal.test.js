import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { personal, evaluate, templates } from '../src/personal/core.js'
export function local(t) {
  const home = mkdtempSync(join(tmpdir(), 'baize-personal-'))
  const cwd = join(home, 'project')
  mkdirSync(join(cwd, '.git'), { recursive: true })
  mkdirSync(join(cwd, 'src'))
  const opened = []
  t.after(() => {
    for (const x of opened) x.close()
    rmSync(home, { recursive: true, force: true })
  })
  const open = (dir = cwd, h = home) => {
    const p = personal({ home: h, cwd: dir })
    opened.push(p)
    return p
  }
  return { cwd, home, open }
}
test('6A local rules migrate to another client and nested directories identify one project', (t) => {
  const { cwd, home, open } = local(t)
  const first = open()
  const data = first.portable()
  data.personal.rules = templates.development
  data.project.rules.edit = 'deny'
  const v = first.preview(data)
  first.save(data, v.revision)
  assert.throws(() => first.save(data, v.revision))
  const other = open(join(cwd, 'src'))
  assert.equal(other.check({ action: 'edit' }).effect, 'deny')
  assert.equal(other.check({ action: 'test' }).effect, 'allow')
  assert.equal(open(home).check({ action: 'edit' }).effect, 'allow')
  const imported = open(cwd, join(home, 'second'))
  const portable = first.portable()
  imported.save(portable, imported.current().revision)
  assert.deepEqual(imported.portable(), portable)
  assert.equal(imported.check({ action: 'publish' }).effect, 'ask')
  assert.throws(() => imported.preview({ ...portable, token: 'secret' }))
})
test('6A deny wins, a narrower deadline and budget apply, unknown permissions ask', () => {
  const layers = {
    personal: { rules: { edit: 'allow' }, cents: 5000 },
    organization: { rules: { edit: 'ask' }, cents: 10000 },
    project: { rules: { edit: 'allow' }, cents: 1000 },
    agent: { expires: 6 },
    task: { rules: { edit: 'deny' }, expires: 9 }
  }
  const d = evaluate(layers, { action: 'edit' }, 2)
  assert.deepEqual([d.cents, d.expires, d.effect], [1000, 6, 'deny'])
  assert.equal(evaluate({ ...layers, task: {} }, { action: 'edit' }, 2).effect, 'ask')
  assert.equal(evaluate(layers, { action: 'draft' }, 6).effect, 'deny')
  assert.equal(evaluate(layers, { action: 'read', cost: 1001 }, 2).effect, 'deny')
  assert.equal(evaluate({}, { action: 'read' }).effect, 'ask')
})
test('6A one approval binds the exact action, project, version and executor and cannot be replayed', (t) => {
  const p = local(t).open(),
    a = { action: 'publish', target: 'release', agent: 'one' }
  const external = { organization: { rules: { publish: 'ask' } } }
  assert.throws(() => p.approve(a, external, p.check(a, external).fingerprint))
  const { ticket } = p.approve(a, {}, p.check(a).fingerprint)
  for (const change of [
    { version: '2' },
    { agent: 'two' },
    { environment: 'remote' },
    { target: 'other' }
  ])
    assert.equal(p.consume({ ...a, ...change }, {}, ticket).authorized, false)
  assert.equal(p.consume(a, {}, ticket).authorized, true)
  assert.equal(p.consume(a, {}, ticket).authorized, false)
})
