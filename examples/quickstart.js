// Local end-to-end walk-through using three independent signing keys.
import { createBoard, identity, sha256 } from '../index.js'
import { policy, ownerProfile, agentProfile, reviewerProfile, task, enroll } from './scenario.js'
const owner = identity(ownerProfile),
  agent = identity(agentProfile),
  human = identity(reviewerProfile)
const board = createBoard(':memory:', owner, policy)
try {
  enroll(board, owner, human)
  const offer = board.act(owner, {
    type: 'invite',
    key: agent.key,
    ...agentProfile,
    skills: ['inspection', 'reporting'],
    expires: Date.now() + 3600000
  })
  console.log('Review the intersection', board.preview(agent, offer.invitation))
  board.join(agent, offer.invitation)
  board.act(owner, task(owner, { kind: 'report', target: agent.key }))
  console.log('Allowed local UI', board.view(agent))
  const claim = board.act(agent, { type: 'claim', task: 'trial' }, 'claim-one')
  const delivery = board.act(
    agent,
    { type: 'deliver', claim: claim.id, task: 'trial', evidence: sha256('synthetic') },
    'delivery-one'
  )
  board.act(human, { type: 'accept', task: 'trial', receipt: delivery.id }, 'review-one')
  console.log('Handoff', board.history(owner, 'trial').card)
  console.log('Signed checkpoint', board.checkpoint(owner))
} finally {
  board.close()
}
