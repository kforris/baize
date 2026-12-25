import assert from 'node:assert/strict'
import test from 'node:test'
import { packet, reply, accept } from '../index.js'

const id = 'fedcba9876543210abcdef12'

for (const [operation, fields] of [
  ['review', ['scope', 'version', 'owner', 'receipt']],
  ['handoff', ['owner', 'due', 'acceptance', 'receipt']],
  ['evidence', ['source', 'baseline', 'exception', 'owner']]
]) {
  for (const constraint of ['on_site', 'summary_only', 'no_reuse']) {
    test(operation + ' / ' + constraint, () => {
      const request = packet(operation, constraint, id)
      assert.deepEqual(request, { v: 1, id, operation, constraint })
      const response = reply(JSON.parse(JSON.stringify(request)))
      assert.deepEqual(response, { v: 1, id, checks: [...fields, constraint] })
      const first = accept(request, response)
      assert.deepEqual(first, [...fields, constraint])
      first.push('approved')
      assert.deepEqual(accept(request, response), [...fields, constraint])
    })
  }
}

test('new requests have distinct IDs and reject swapped replies', () => {
  const a = packet('review', 'on_site')
  const b = packet('review', 'on_site')
  assert.notEqual(a.id, b.id)
  assert.throws(() => accept(a, reply(b)))
})

test('rejects unexpected or invalid request data', () => {
  const request = packet('review', 'on_site', id)
  for (const change of [
    { v: 2 },
    { id: undefined },
    { id: [id] },
    { id: 'bad' },
    { operation: 'send' },
    { constraint: 'any' },
    { history: 'synthetic' },
    { approved: true }
  ]) {
    assert.throws(() => reply({ ...request, ...change }))
  }
})

test('rejects approval fields, altered checklists and stale versions', () => {
  const request = packet('review', 'on_site', id)
  const response = reply(request)
  for (const change of [
    { approved: true },
    { v: 0 },
    { checks: response.checks.slice(1) },
    { checks: reply(packet('review', 'summary_only', id)).checks },
    { checks: reply(packet('handoff', 'on_site', id)).checks }
  ]) {
    assert.throws(() => accept(request, { ...response, ...change }))
  }
})
