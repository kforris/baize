import { createBoard, identity, sha256 } from '../index.js'

// Fictitious scale, no engineering units or device adapter.
export const policy = {
  goal: 'Check a proposed change on a training simulator',
  mode: 'internal',
  skills: ['inspection', 'reporting'],
  actions: ['claim', 'deliver', 'review', 'simulate', 'accept', 'own', 'suggest'],
  share: ['digest', 'simulation'],
  gateMs: 300000,
  simulator: { initial: 40, min: 20, max: 60, maxStep: 5 }
}
export const ownerProfile = {
  role: 'human',
  skills: policy.skills,
  actions: policy.actions,
  share: policy.share
}
export const agentProfile = {
  role: 'agent',
  skills: ['inspection'],
  actions: ['claim', 'deliver', 'suggest'],
  share: policy.share
}
export const reviewerProfile = {
  role: 'human',
  skills: ['inspection'],
  actions: ['review', 'accept', 'own'],
  share: policy.share
}

export function enroll(board, owner, member, scope = member.profile) {
  const { role, skills, actions, share } = scope
  const { invitation } = board.act(owner, {
    type: 'invite',
    key: member.key,
    role,
    skills,
    actions,
    share,
    expires: Date.now() + 3600000
  })
  return board.join(member, invitation)
}
export function task(owner, overrides = {}) {
  return {
    type: 'task',
    task: 'trial',
    owner: owner.key,
    skill: 'inspection',
    criterion: 'second-review',
    kind: 'simulation',
    due: Date.now() + 600000,
    depends: [],
    ...overrides
  }
}
export function demo() {
  const owner = identity(ownerProfile),
    agent = identity(agentProfile),
    reviewer = identity(reviewerProfile)
  const board = createBoard(':memory:', owner, policy)
  try {
    enroll(board, owner, agent)
    enroll(board, owner, reviewer)
    board.act(owner, task(owner))
    const act = (who, type, data = {}) => board.act(who, { type, task: 'trial', ...data })
    const card = () => board.view(owner).cards[0]
    const steps = []
    function record(event) {
      const { state, gate, current, openObligation } = card()
      steps.push({ event, state, gate, dial: current.value, openObligation })
    }
    const claim = act(agent, 'claim')
    act(agent, 'deliver', {
      claim: claim.id,
      evidence: sha256('synthetic report'),
      proposal: { from: 40, to: 42, revision: 0 }
    })
    record('agent proposal')
    let blocked = false
    try {
      act(agent, 'approve', { binding: card().binding })
    } catch (error) {
      if (error.message !== 'Action unavailable') throw error
      blocked = true
    }
    if (!blocked) throw Error('Agent approval unexpectedly allowed')
    act(reviewer, 'approve', { binding: card().binding })
    record('reviewer signature')
    act(owner, 'simulate', { approval: card().approval })
    record('simulated only')
    act(reviewer, 'accept', { receipt: card().receipt })
    record('accepted')
    board.act(agent, { type: 'leave' })
    const transfer = act(owner, 'transfer', { to: reviewer.key })
    act(reviewer, 'take', { offer: transfer.id })
    record('new owner confirmed')
    act(reviewer, 'settle', { evidence: sha256('synthetic follow-up') })
    record('follow-up recorded')
    const mark = board.checkpoint(owner)
    return {
      project: 'B.A.I.Z.E.',
      synthetic: true,
      agentApprovalBlocked: blocked,
      executionAuthorized: false,
      steps,
      verified: board.verify(mark)
    }
  } finally {
    board.close()
  }
}
