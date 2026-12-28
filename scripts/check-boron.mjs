import { exerciseTeam } from '../examples/cooperate.js'
import { stageLesson } from '../src/workspace/boron.js'
import { join } from 'node:path'
import assert from 'node:assert/strict'
const cli = process.env.BAIZE_BORON_CLI
if (!cli) throw Error('Set BAIZE_BORON_CLI to the absolute path of Boron dist/cli.js')
const result = await exerciseTeam((project, id, root) => {
  const opts = { cli, home: join(root, 'private'), key: 'synthetic' }
  assert.throws(() => stageLesson(project, 'layout', id, opts))
  const a = stageLesson(project, 'editor', id, opts)
  const b = stageLesson(project, 'editor', id, opts)
  assert.equal(a.status, 'staged')
  assert.equal(a.version, b.version)
  assert.equal(a.reviewed, false)
  assert.equal(a.shared, false)
  return { first: a.status, replay: b.status, reviewed: a.reviewed, shared: a.shared }
})
console.log(result)
