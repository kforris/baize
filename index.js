import { randomBytes } from 'node:crypto'
import { isDeepStrictEqual } from 'node:util'

export { createBoard, openBoard } from './src/board.js'
export {
  identity,
  createVault,
  unlock,
  tokenSigner,
  sha256,
  mailbox,
  encryptFor
} from './src/identity.js'
export { negotiate } from './src/policy.js'
export { schemas, jsonSchema } from './src/schema.js'

// G20 v1. The reply lists checks to perform. It conveys no permissions.
const checks = new Map([
  ['review', ['scope', 'version', 'owner', 'receipt']],
  ['handoff', ['owner', 'due', 'acceptance', 'receipt']],
  ['evidence', ['source', 'baseline', 'exception', 'owner']]
])
const constraints = new Set(['on_site', 'summary_only', 'no_reuse'])

function exactFields(value, keys) {
  if (
    !value ||
    Object.getPrototypeOf(value) !== Object.prototype ||
    Reflect.ownKeys(value).length !== keys.length ||
    !keys.every((key) => Object.hasOwn(value, key))
  ) {
    throw new TypeError('Unexpected checklist fields')
  }
}

function validate(operation, constraint, id) {
  if (
    !checks.has(operation) ||
    !constraints.has(constraint) ||
    typeof id !== 'string' ||
    !/^[0-9a-f]{24}$/.test(id)
  ) {
    throw new TypeError('Invalid checklist request')
  }
}

export function packet(operation, constraint, id = randomBytes(12).toString('hex')) {
  validate(operation, constraint, id)
  return { v: 1, id, operation, constraint }
}

export function reply(request) {
  exactFields(request, ['v', 'id', 'operation', 'constraint'])
  if (request.v !== 1) throw new TypeError('Unsupported checklist version')
  const { id, operation, constraint } = request
  validate(operation, constraint, id)
  return { v: 1, id, checks: [...checks.get(operation), constraint] }
}

export function accept(request, response) {
  exactFields(response, ['v', 'id', 'checks'])
  const expected = reply(request)
  if (!isDeepStrictEqual(expected, response)) {
    throw new Error('Checklist does not match the request')
  }
  return expected.checks
}
