import { z } from 'zod'

const obj = z.strictObject
export const label = z.string().regex(/^[a-zA-Z][a-zA-Z0-9_.-]{0,63}$/)
export const digest = z.string().regex(/^[0-9a-f]{64}$/)
export const pub = z.string().regex(/^[A-Za-z0-9_-]{59}$/)
export const tick = z.int().min(0)
const dial = z.int().min(0).max(100)
const list = (schema) => z.array(schema).max(32)
const ability = z.enum(['claim', 'deliver', 'review', 'simulate', 'accept', 'own', 'suggest'])
const disclosure = z.enum(['digest', 'simulation'])
export const permissions = {
  skills: list(label),
  actions: list(ability),
  share: list(disclosure)
}
export const scope = obj(permissions)
export const personal = obj({
  ...permissions,
  role: z.enum(['human', 'agent']),
  // Never serialized into a workspace. Only the intersected grant is submitted.
  localNotes: z.string().max(2048).optional()
})
export const workspace = obj({
  goal: z.string().trim().min(1).max(160),
  mode: z.enum(['internal', 'partner']),
  ...permissions,
  gateMs: z.int().min(1000).max(3600000),
  simulator: obj({ initial: dial, min: dial, max: dial, maxStep: z.int().min(1).max(100) })
})
const task = { task: label }
const evidence = { evidence: digest }
export const proposal = obj({ from: dial, to: dial, revision: tick })
export const delivery = obj({ ...task, claim: digest, ...evidence, proposal: proposal.optional() })
const grant = { ...permissions, expires: tick }
const offer = { key: pub, role: z.enum(['agent', 'human']), ...grant }
const op = (type, shape = {}) => obj({ type: z.literal(type), ...shape })
export const command = z.discriminatedUnion('type', [
  op('init', { policy: workspace }),
  op('invite', offer),
  op('join', { invite: digest, ...permissions }),
  op('narrow', permissions),
  op('revoke', { key: pub }),
  op('leave'),
  op('task', {
    ...task,
    skill: label,
    kind: z.enum(['report', 'simulation']),
    owner: pub,
    due: tick,
    criterion: label,
    depends: list(label),
    target: pub.optional()
  }),
  op('claim', task),
  op('deliver', delivery.shape),
  op('approve', { ...task, binding: digest }),
  op('reject', { ...task, binding: digest, reason: label }),
  op('reopen', { ...task, reason: label }),
  op('simulate', { ...task, approval: digest }),
  op('accept', { ...task, receipt: digest }),
  op('revise', { ...task, receipt: digest, ...evidence }),
  op('transfer', { ...task, to: pub }),
  op('take', { ...task, offer: digest }),
  op('settle', { ...task, ...evidence }),
  op('suggest', { ...task, method: digest }),
  op('adopt', { suggestion: digest })
])
export const body = obj({
  v: z.literal(1),
  workspace: digest,
  seq: tick,
  prev: digest,
  at: tick,
  key: pub,
  nonce: digest,
  operation: label,
  command
})
const sig = z.string().regex(/^[A-Za-z0-9_-]{86}$/)
export const event = obj({ body, signature: sig })
export const checkpoint = obj({
  v: z.literal(1),
  workspace: digest,
  seq: tick,
  head: digest,
  root: digest,
  key: pub,
  signature: sig
})
export const ui = obj({
  protocol: z.literal('baize.ui/1'),
  workspace: digest,
  revision: tick,
  goal: workspace.shape.goal,
  viewer: pub,
  executionAuthorized: z.literal(false),
  cards: z.array(
    obj({
      task: label,
      kind: z.enum(['report', 'simulation']),
      skill: label,
      criterion: label,
      state: z.enum(['open', 'claimed', 'pending', 'approved', 'delivered', 'accepted']),
      depends: list(label),
      worker: pub.nullable(),
      owner: pub,
      due: tick,
      openObligation: z.boolean(),
      actions: list(
        z.enum([
          'claim',
          'deliver',
          'approve',
          'reject',
          'simulate',
          'accept',
          'revise',
          'transfer',
          'take',
          'settle',
          'suggest',
          'reopen'
        ])
      ),
      claim: digest.optional(),
      method: digest.optional(),
      evidence: digest.optional(),
      receipt: digest.optional(),
      binding: digest.optional(),
      approval: digest.optional(),
      offer: digest.optional(),
      proposal: proposal.optional(),
      current: obj({ value: dial, revision: tick }).optional(),
      limits: workspace.shape.simulator.optional(),
      deadline: tick.optional(),
      gate: z.enum(['human_required', 'blocked', 'approved', 'none'])
    })
  )
})
export const schemas = { personal, workspace, command, event, checkpoint, ui }
export const jsonSchema = (schema) => z.toJSONSchema(schema, { target: 'draft-2020-12' })
