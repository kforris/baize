import { jwtVerify } from 'jose'
import { z } from 'zod'
import { digest } from '../schema.js'
export function verifyEmployee({ issuer, audience, publicKey }) {
  if (!issuer || !audience || !publicKey || new URL(issuer).protocol !== 'https:')
    throw Error('Pin issuer, audience and verification key')
  return async (token) => {
    const { payload } = await jwtVerify(token, publicKey, {
      algorithms: ['RS256'],
      typ: 'at+jwt',
      issuer,
      audience,
      requiredClaims: ['sub', 'exp', 'iat'],
      maxTokenAge: '15m'
    })
    return { issuer, subject: z.string().min(1).parse(payload.sub) }
  }
}
const brief = z.strictObject({
  kind: z.enum(['interview', 'contract']),
  title: z.string().trim().min(1).max(64),
  sample: z.string().trim().min(1).max(3000),
  criterion: z.string().trim().min(1).max(1000),
  reviewedForSharing: z.literal(true),
  days: z.int().min(1).max(30)
})
async function offer(client, key, details, role = 'worker') {
  const d = brief.parse(details)
  const { id } = await client.create(key, {
    role,
    title: d.title,
    brief: d.sample,
    criterion: d.criterion,
    allowAgent: true,
    days: d.days,
    listed: false,
    ceiling: d.kind === 'interview' ? 'draft' : 'deliver',
    duration: d.kind === 'interview' ? 2 : 8
  })
  const { invite, expires, state } = await client.view(id)
  return { id, invite, expires, state }
}
export function proposeSample(person, key, details) {
  return offer(person, key, details)
}
export function enterprise({ verify, lookup }) {
  async function authorize(identity, permission, resource) {
    const staff = await lookup(identity, permission, resource)
    if (
      !staff ||
      staff.active !== true ||
      !staff.permissions?.includes(permission) ||
      !staff.accountId
    )
      throw Error('Enterprise access denied')
    const { user } = await staff.client.call('me')
    if (!user || user.id !== staff.accountId || user.kind !== 'company')
      throw Error('Workspace account mismatch')
    return staff.client
  }
  const access = async (token, op, resource) => authorize(await verify(token), op, resource)
  const review = async (identity, id, receipt, feedback) => {
    const client = await authorize(identity, 'review', digest.parse(id))
    digest.parse(receipt)
    return feedback === undefined
      ? client.accept(id, receipt)
      : client.revise(id, receipt, feedback)
  }
  return Object.freeze({
    invite: async (token, key, details) =>
      offer(await access(token, 'invite', key), key, details, 'owner'),
    join: async (token, id, invite) => {
      const client = await access(token, 'invite', id)
      const preview = await client.call('preview', { id, invite })
      if (preview.role !== 'owner') throw Error('Expected a candidate proposal')
      return client.join(id, invite)
    },
    transfer: async (token, id, turn, member) =>
      (await access(token, 'transfer', id)).call('proposeTransfer', { id, turn, member }),
    review: async (token, id, receipt, feedback) =>
      review(await verify(token), id, receipt, feedback),
    // Bind only to a server-side adapter which has already verified the external identity.
    slackReview: async (team, subject, id, receipt) =>
      review({ issuer: 'slack:' + team, subject }, id, receipt)
  })
}
