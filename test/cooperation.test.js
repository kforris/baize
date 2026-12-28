import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { cooperation } from '../src/workspace/cooperation.js'
import { exerciseTeam } from '../examples/cooperate.js'
function scene(t) {
  const root = mkdtempSync(join(tmpdir(), 'baize-jobs-')),
    file = join(root, 'project.db')
  const due = Date.now() + 3600000
  let board = cooperation(file, {
    summary: 'Public summary',
    owner: 'one',
    reviewer: 'review',
    due,
    budget: 5,
    skills: ['research', 'design']
  })
  t.after(() => {
    board.close()
    rmSync(root, { recursive: true, force: true, maxRetries: 5 })
  })
  const terms = {
    skills: ['research'],
    budget: 5,
    rights: ['read', 'write', 'delegate', 'spend'],
    until: due - 30000
  }
  const job = { key: 'job', skill: 'research', cost: 5, instruction: 'Check dimensions' }
  const restart = () => {
    board.close()
    board = cooperation(file)
    return board
  }
  return { board, terms, job, file, restart, due }
}
test('summary discovery, restricted evidence, bounded delegation and live revocation', async (t) => {
  const { board: b, terms, job, due } = scene(t)
  b.post('one', 'evidence', 'restricted')
  b.volunteer('agent', ['research'])
  assert.deepEqual(b.discover('research'), ['agent'])
  assert.equal(b.summary(), 'Public summary')
  assert.throws(() => b.board('agent'))
  b.grant('one', 'agent', terms)
  b.volunteer('helper', ['research', 'design'])
  for (const change of [{ until: due }, { budget: 6 }, { skills: ['design'] }])
    assert.throws(() => b.grant('agent', 'helper', { ...terms, ...change }))
  b.grant('agent', 'helper', { ...terms, rights: ['write', 'spend'] })
  assert.throws(() => b.board('helper'))
  await b.run('helper', job, (input) => {
    assert.deepEqual(
      Object.keys(input).sort(),
      ['summary', 'cost', 'instruction', 'key', 'skill'].sort()
    )
    return 'evidence'
  })
  await assert.rejects(
    b.run('agent', { ...job, key: 'second' }, () => ''),
    /Budget/
  )
  b.revoke('one', 'agent')
  assert.throws(() => b.post('helper', 'proposal', 'not allowed'))
  assert.throws(() => b.board('agent'))
})
test('two independent Node processes contend for the last allocation', async (t) => {
  const { board: b, terms, job, file } = scene(t)
  const workers = ['a', 'b'].map((actor) => {
    b.volunteer(actor, terms.skills)
    b.grant('one', actor, terms)
    const code = `import {cooperation} from '${new URL('../src/workspace/cooperation.js', import.meta.url)}'
     const [file,actor,job]=process.argv.slice(1)
     const b=cooperation(file)
     process.send('ready')
     process.once('message',async()=>{
       try{await b.run(actor,{...JSON.parse(job),key:actor},()=>actor);process.send('recorded')}
       catch(e){process.send(e.message)}finally{b.close();process.disconnect()}
     })`
    const child = spawn(
      process.execPath,
      ['--input-type=module', '-e', code, file, actor, JSON.stringify(job)],
      { windowsHide: true, stdio: ['ignore', 'ignore', 'inherit', 'ipc'] }
    )
    const finished = once(child, 'exit')
    t.after(() => {
      if (child.exitCode === null) child.kill()
    })
    const ready = once(child, 'message', { signal: AbortSignal.timeout(20000) })
    return { child, ready, finished }
  })
  await Promise.all(workers.map((w) => w.ready))
  const done = workers.map((w) => once(w.child, 'message', { signal: AbortSignal.timeout(20000) }))
  workers.forEach((w) => w.child.send('go'))
  assert.deepEqual((await Promise.all(done)).map(([message]) => message).sort(), [
    'Budget exhausted',
    'recorded'
  ])
  await Promise.all(workers.map((w) => w.finished))
  assert.equal(b.board('review').spent, 5)
  assert.equal(b.board('review').jobs.length, 1)
})
test('lost receipts survive restart without a second dispatch, revoked authors cannot finish', async (t) => {
  const { board: b, terms, job, restart } = scene(t)
  b.volunteer('a', terms.skills)
  b.grant('one', 'a', terms)
  let calls = 0
  await assert.rejects(
    b.run('a', job, () => {
      calls++
      throw Error('receipt lost')
    })
  )
  const x = restart()
  assert.equal(
    (
      await x.run('a', job, () => {
        calls++
      })
    ).status,
    'uncertain'
  )
  assert.equal(calls, 1)
  await assert.rejects(
    x.run('a', { ...job, cost: 0 }, () => ''),
    /conflict/
  )
  x.revoke('review', 'a')
  assert.throws(() => x.finish('a', 'job', 'late'))
  const v = x.post('one', 'proposal', 'Result')
  assert.throws(() => x.accept('review', v, 'OK'), /obligations/)
  x.finish('review', 'job', 'Checked original receipt')
  assert.throws(() => x.accept('review', v, 'OK'), /current/)
  assert.equal(x.board('review').spent, 5)
})
test('handover preserves the obligation and the reviewer must authorize each lesson', (t) => {
  const { board: b, terms, restart, due } = scene(t)
  b.volunteer('two', ['research'])
  b.grant('review', 'two', terms)
  const id = b.transfer('review', 'two')
  b.confirm('one', id)
  const x = restart()
  assert.equal(x.board('two').owner, 'one')
  x.confirm('two', id)
  x.revoke('review', 'one')
  assert.equal(x.board('two').due, due)
  const v = x.post('two', 'proposal', 'Compare units')
  assert.throws(() => x.approveLesson('review', v, 'units', 'only for freight'))
  assert.throws(() => x.accept('two', v, 'OK'))
  x.accept('review', v, 'Accepted')
  assert.throws(() => x.approveLesson('review', v + 1, 'units', 'only for freight'))
  const l = x.approveLesson('review', v, 'units', 'only for freight')
  assert.throws(() => x.lesson('two', l))
  assert.deepEqual(Object.keys(x.lesson('review', l)).sort(), [
    'id',
    'lesson',
    'limits',
    'source',
    'version'
  ])
})
test('automatic dispatch only selects eligible direct delegates and replay never repeats a job', async (t) => {
  const { board: b, terms, job } = scene(t)
  for (const id of ['a', 'b', 'c']) {
    b.volunteer(id, terms.skills)
    b.grant('one', id, { ...terms, rights: id === 'a' ? ['read'] : terms.rights })
  }
  b.revoke('one', 'b')
  const calls = []
  const registry = new Map(
    ['a', 'b', 'c'].map((id) => [
      id,
      () => {
        calls.push(id)
        return 'result'
      }
    ])
  )
  await b.dispatch('one', job, registry)
  await b.dispatch('one', job, registry)
  assert.deepEqual(calls, ['c'])
  assert.equal(b.board('review').spent, 5)
  await assert.rejects(b.dispatch('one', { ...job, key: 'next' }, registry))
})
test('three callbacks complete a shared project without Boron or any network', async () => {
  const result = await exerciseTeam()
  assert.equal(result.spent, 8)
  assert.equal(result.jobs, 3)
  assert.equal(result.accepted.version, 6)
})
