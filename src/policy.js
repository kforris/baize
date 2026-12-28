import { hash, checkKey } from './identity.js'
import { personal, ui } from './schema.js'

export function ensure(condition, message) {
  if (!condition) throw Error(message)
}

const fields = ['skills', 'actions', 'share']
const humanOnly = new Set(['review', 'simulate', 'accept', 'own'])
function checkScope(scope, role) {
  for (const name of fields)
    ensure(new Set(scope[name]).size === scope[name].length, 'Duplicate grant item')
  ensure(role === 'human' || !scope.actions.some((a) => humanOnly.has(a)), 'Human role required')
}
function subset(a, b) {
  return fields.every((field) => a[field].every((v) => b[field].includes(v)))
}
export function negotiate(profile, offer) {
  const p = personal.parse(profile)
  ensure(p.role === offer.role, 'Role mismatch')
  const grant = {},
    missing = {}
  for (const name of fields) {
    grant[name] = offer[name].filter(
      (x) => p[name].includes(x) && !(p.role === 'agent' && name === 'actions' && humanOnly.has(x))
    )
    missing[name] = offer[name].filter((x) => !grant[name].includes(x))
  }
  return { grant, missing }
}
export function initial() {
  return {
    members: new Map(),
    invites: new Map(),
    tasks: new Map(),
    suggestions: new Map(),
    methods: new Map()
  }
}
export function active(s, key, at) {
  const member = s.members.get(key)
  return member && member.expires > at ? member : null
}
function can(m, action, t) {
  return (
    !!m &&
    m.actions.includes(action) &&
    (!t || m.skills.includes(t.skill)) &&
    (!humanOnly.has(action) || m.role === 'human')
  )
}
function canWork(m, t) {
  return (
    can(m, 'claim', t) &&
    can(m, 'deliver', t) &&
    m.share.includes('digest') &&
    (t.kind === 'report' || m.share.includes('simulation'))
  )
}
function validWork(s, t, at) {
  const worker = active(s, t.worker, at)
  return !!worker && worker.grant === t.workerGrant && canWork(worker, t)
}
function independent(m, t) {
  return (
    can(m, 'review', t) &&
    m.share.includes('digest') &&
    m.key !== t.worker &&
    m.share.includes('simulation')
  )
}
function inRange(s, p) {
  const limits = s.policy.simulator
  return (
    p.revision === s.asset.revision &&
    p.from === s.asset.value &&
    p.to >= limits.min &&
    p.to <= limits.max &&
    p.from !== p.to &&
    Math.abs(p.to - p.from) <= limits.maxStep
  )
}
function gateReady(s, t, at) {
  return validWork(s, t, at) && inRange(s, t.proposal) && at < t.deadline
}
function executable(s, t, at) {
  const reviewer = active(s, t.reviewer, at)
  return gateReady(s, t, at) && independent(reviewer, t) && reviewer.grant === t.reviewGrant
}
function available(s, t) {
  return t.depends.every((id) => s.tasks.get(id)?.state === 'accepted')
}
function visible(m, t, s) {
  return (
    m.key === s.owner ||
    m.key === t.owner ||
    m.key === t.transfer?.to ||
    (m.skills.includes(t.skill) &&
      (!t.target ||
        t.target === m.key ||
        ['review', 'accept', 'simulate'].some((a) => can(m, a, t))))
  )
}

function allowed(s, t, m, at) {
  const actions = []
  if (t.state === 'open' && available(s, t) && (!t.target || t.target === m.key) && canWork(m, t))
    actions.push('claim')
  if (t.state === 'claimed' && t.worker === m.key && canWork(m, t) && validWork(s, t, at))
    actions.push('deliver')
  if (t.state === 'pending' && independent(m, t)) {
    if (gateReady(s, t, at)) actions.push('approve')
    actions.push('reject')
  }
  if (
    t.state === 'approved' &&
    can(m, 'simulate', t) &&
    m.share.includes('simulation') &&
    executable(s, t, at)
  )
    actions.push('simulate')
  if (
    t.state === 'delivered' &&
    can(m, 'accept', t) &&
    m.key !== t.worker &&
    m.share.includes('digest') &&
    (t.kind === 'report' || m.share.includes('simulation'))
  ) {
    actions.push('accept')
    if (m.key === s.owner && t.kind === 'report') actions.push('revise')
  }
  if (t.state === 'accepted' && can(m, 'suggest', t) && m.share.includes('digest'))
    actions.push('suggest')
  if (t.openObligation) {
    if ((t.owner === m.key && can(m, 'own', t)) || s.owner === m.key) actions.push('transfer')
    if (
      t.transfer?.to === m.key &&
      t.transfer.grant === m.grant &&
      active(s, t.transfer.from, at)?.grant === t.transfer.fromGrant &&
      can(m, 'own', t)
    )
      actions.push('take')
    if (
      t.owner === m.key &&
      can(m, 'own', t) &&
      m.share.includes('digest') &&
      t.state === 'accepted'
    )
      actions.push('settle')
  }
  if (m.key === s.owner && ['claimed', 'pending', 'approved'].includes(t.state))
    actions.push('reopen')
  return actions
}

export function transition(s, b, id) {
  const { command: c, key, at } = b
  const admin = key === s.owner
  if (c.type === 'init') {
    ensure(!s.owner && b.seq === 1, 'Duplicate genesis')
    const p = c.policy
    checkScope(p, 'human')
    const { min, initial, max } = p.simulator
    ensure(min <= initial && initial <= max, 'Invalid simulator range')
    Object.assign(s, {
      owner: key,
      policy: p,
      asset: { value: initial, revision: 0 },
      workspace: b.workspace
    })
    s.members.set(key, { ...p, key, grant: id, role: 'human', expires: Number.MAX_SAFE_INTEGER })
    return
  }
  if (c.type === 'join') {
    const invite = s.invites.get(key)
    ensure(
      invite && invite.id === c.invite && invite.expires > at,
      'Invite invalid, used or expired'
    )
    ensure(subset(c, invite), 'Outside invitation')
    checkScope(c, invite.role)
    s.members.set(key, { ...c, key, role: invite.role, expires: invite.expires, grant: id })
    s.invites.delete(key)
    return
  }
  const m = active(s, key, at)
  ensure(m, 'Inactive membership')
  switch (c.type) {
    case 'invite': {
      ensure(admin && c.key !== key && !active(s, c.key, at), 'Owner must invite a new key')
      checkKey(c.key)
      checkScope(c, c.role)
      ensure(c.expires > at && subset(c, s.policy), 'Outside workspace boundary')
      s.invites.set(c.key, { ...c, id })
      return
    }
    case 'revoke':
      ensure(
        admin && c.key !== key && (s.members.has(c.key) || s.invites.has(c.key)),
        'Invalid revocation'
      )
      s.members.delete(c.key)
      s.invites.delete(c.key)
      return
    case 'leave':
      ensure(!admin, 'Workspace owner cannot leave')
      s.members.delete(key)
      return
    case 'narrow':
      ensure(!admin && subset(c, m), 'Cannot expand grant')
      checkScope(c, m.role)
      Object.assign(m, c, { grant: id })
      return
    case 'task': {
      ensure(admin && !s.tasks.has(c.task), 'Owner required or duplicate task')
      ensure(
        s.policy.skills.includes(c.skill) && can(active(s, c.owner, at), 'own', c) && c.due > at,
        'Invalid task scope, owner or deadline'
      )
      ensure(
        new Set(c.depends).size === c.depends.length && c.depends.every((dep) => s.tasks.has(dep)),
        'Unknown or duplicate dependency'
      )
      if (c.target) ensure(canWork(active(s, c.target, at), c), 'Unavailable target')
      const method = s.methods.get(c.skill)
      s.tasks.set(c.task, {
        ...c,
        state: 'open',
        openObligation: true,
        worker: null,
        ...(method ? { method } : {})
      })
      return
    }
    case 'adopt': {
      const suggestion = s.suggestions.get(c.suggestion)
      ensure(
        admin && suggestion && suggestion.author !== key,
        'Independent owner adoption required'
      )
      s.methods.set(suggestion.skill, suggestion.method)
      s.suggestions.delete(c.suggestion)
      return
    }
  }
  const t = s.tasks.get(c.task)
  ensure(t && visible(m, t, s) && allowed(s, t, m, at).includes(c.type), 'Action unavailable')
  switch (c.type) {
    case 'claim':
      Object.assign(t, { state: 'claimed', claim: id, worker: key, workerGrant: m.grant })
      break
    case 'deliver':
      ensure(c.claim === t.claim, 'Stale claim')
      ensure((t.kind === 'simulation') === !!c.proposal, 'Proposal mismatch')
      t.evidence = c.evidence
      if (c.proposal) {
        ensure(
          c.proposal.from === s.asset.value && c.proposal.revision === s.asset.revision,
          'Stale simulator state'
        )
        t.proposal = c.proposal
        t.deadline = Math.min(at + s.policy.gateMs, m.expires)
        t.binding = hash({
          delivery: id,
          workerGrant: m.grant,
          asset: s.asset,
          policy: s.policy,
          deadline: t.deadline
        })
        t.state = 'pending'
      } else {
        t.receipt = id
        t.state = 'delivered'
      }
      break
    case 'approve':
      ensure(c.binding === t.binding, 'Wrong approval binding')
      Object.assign(t, { state: 'approved', approval: id, reviewer: key, reviewGrant: m.grant })
      break
    case 'reject':
      ensure(c.binding === t.binding, 'Wrong rejection binding')
    // fall through
    case 'reopen':
      for (const field of [
        'approval',
        'reviewer',
        'reviewGrant',
        'claim',
        'workerGrant',
        'binding',
        'evidence',
        'deadline',
        'proposal'
      ])
        delete t[field]
      Object.assign(t, { state: 'open', worker: null })
      break
    case 'simulate':
      ensure(c.approval === t.approval, 'Wrong approval')
      // The entire effect is a deterministic in-memory projection of this event.
      s.asset = { value: t.proposal.to, revision: s.asset.revision + 1 }
      t.receipt = id
      t.state = 'delivered'
      break
    case 'revise':
      ensure(c.receipt === t.receipt, 'Wrong receipt')
      // Keep both the original delivery and feedback in the signed history.
      for (const field of ['claim', 'workerGrant', 'evidence', 'receipt']) delete t[field]
      Object.assign(t, { state: 'open', worker: null })
      break
    case 'accept':
      ensure(c.receipt === t.receipt, 'Wrong receipt')
      t.state = 'accepted'
      break
    case 'transfer':
      ensure(c.to !== t.owner && can(active(s, c.to, at), 'own', t), 'Unavailable successor')
      t.transfer = { to: c.to, from: key, fromGrant: m.grant, id, grant: s.members.get(c.to).grant }
      break
    case 'take':
      ensure(c.offer === t.transfer.id && t.transfer.grant === m.grant, 'Wrong transfer')
      t.owner = key
      delete t.transfer
      break
    case 'settle':
      t.openObligation = false
      delete t.transfer
      break
    case 'suggest':
      s.suggestions.set(id, { skill: t.skill, method: c.method, author: key })
      break
    default:
      throw Error('Unknown operation')
  }
}

export function restrict(s, signer, c, at) {
  const { profile, key } = signer
  if (c.type === 'init') {
    ensure(
      profile.role === 'human' && subset(c.policy, profile),
      'Owner profile does not cover policy'
    )
    return
  }
  if (c.type === 'join' || c.type === 'narrow')
    ensure(subset(c, profile), 'Outside personal boundary')
  if (c.type === 'join')
    ensure(s.invites.get(key)?.role === profile.role, 'Invitation role mismatch')
  if (!['leave', 'narrow', 'join'].includes(c.type)) {
    const member = active(s, key, at)
    ensure(
      member && profile.role === member.role && subset(member, profile),
      'Reconcile personal grant first'
    )
  }
}

export function projection(s, signer, at, revision) {
  const m = active(s, signer.key, at)
  ensure(m && m.role === signer.profile.role, 'Inactive membership')
  const { grant } = negotiate(signer.profile, m)
  const viewer = { ...m, ...grant }
  const cards = []
  for (const t of s.tasks.values()) {
    if (!visible(viewer, t, s)) continue
    const { task, kind, skill, criterion, state, worker, owner, due, openObligation } = t
    const actions = subset(m, signer.profile) ? allowed(s, t, viewer, at) : []
    const card = {
      task,
      kind,
      skill,
      criterion,
      state,
      worker,
      owner,
      due,
      openObligation,
      actions,
      depends: t.depends.filter((dep) => visible(viewer, s.tasks.get(dep), s)),
      gate: 'none'
    }
    if (actions.includes('take')) card.offer = t.transfer.id
    if (actions.includes('deliver')) card.claim = t.claim
    if (viewer.share.includes('digest')) {
      for (const field of ['method', 'receipt', 'evidence']) if (t[field]) card[field] = t[field]
    }
    if (kind === 'simulation' && viewer.share.includes('simulation')) {
      card.current = s.asset
      card.limits = s.policy.simulator
      if (t.proposal)
        Object.assign(card, { proposal: t.proposal, binding: t.binding, deadline: t.deadline })
      if (t.approval) card.approval = t.approval
    }
    if (state === 'pending') card.gate = gateReady(s, t, at) ? 'human_required' : 'blocked'
    if (state === 'approved') card.gate = executable(s, t, at) ? 'approved' : 'blocked'
    cards.push(card)
  }
  return ui.parse({
    protocol: 'baize.ui/1',
    goal: s.policy.goal,
    workspace: s.workspace,
    revision,
    viewer: m.key,
    executionAuthorized: false,
    cards
  })
}
