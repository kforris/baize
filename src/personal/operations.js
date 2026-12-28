// Personal policy for controlled workspace requests. The remote grant is checked separately.
export function operations(action, mode, price = 0) {
  const operations = {
    inbox: ['read'],
    view: ['read'],
    status: ['read'],
    withdraw: [],
    apply: ['read', 'share', mode],
    draft: ['read', 'draft'],
    claim: ['read', 'deliver', 'share'],
    deliver: ['read', 'deliver', 'share']
  }
  if (
    !Object.hasOwn(operations, action) ||
    (action === 'apply' && !['read', 'draft', 'deliver'].includes(mode))
  )
    throw Error('Unknown workspace operation')
  return [...new Set([...operations[action], ...(price > 0 ? ['spend'] : [])])]
}
export function workspaceChecks(check, action, args, { id, agent, cost = 0 }) {
  return operations(action, args.mode, cost).map((operation) => {
    const input = {
      action: operation,
      target: args.request || id || 'inbox',
      version: args.turn || args.claim || 'current',
      agent,
      cost
    }
    return { input, ...check(input) }
  })
}
