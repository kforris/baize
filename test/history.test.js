import test from 'node:test'
import assert from 'node:assert/strict'
import { createBoard, identity, sha256 } from '../index.js'
import { policy, agentProfile, ownerProfile, enroll, task } from '../examples/scenario.js'

test('owner audit keeps rejected attempts, receipt and departure without unrelated task text', () => {
  const owner = identity(ownerProfile),
    worker = identity(agentProfile)
  const board = createBoard(':memory:', owner, policy)
  try {
    enroll(board, owner, worker)
    board.act(owner, task(owner, { kind: 'report' }))
    board.act(owner, task(owner, { task: 'other', criterion: 'unrelated' }))
    const claim = { type: 'claim', task: 'trial' }
    const old = board.act(worker, claim)
    board.act(owner, { type: 'reopen', task: 'trial', reason: 'new_revision' })
    const fresh = board.act(worker, claim)
    assert.throws(
      () =>
        board.act(worker, {
          type: 'deliver',
          task: 'trial',
          claim: old.id,
          evidence: sha256('old')
        }),
      /Stale claim/
    )
    const r = board.act(worker, {
      type: 'deliver',
      claim: fresh.id,
      task: 'trial',
      evidence: sha256('evidence')
    })
    assert.throws(() => board.history(worker, 'trial'))
    board.act(worker, { type: 'leave' })
    const record = board.history(owner, 'trial')
    assert.equal(record.card.receipt, r.id)
    assert.equal(record.card.openObligation, true)
    assert.equal(JSON.stringify(record).includes('unrelated'), false)
    assert.deepEqual(
      record.entries.map((e) => e.body.command.type),
      ['invite', 'join', 'task', 'claim', 'reopen', 'claim', 'deliver', 'leave']
    )
  } finally {
    board.close()
  }
})
