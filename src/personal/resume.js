import { workspaceChecks } from './operations.js'
import { sha256 } from '../identity.js'
export async function resumeOnce(store, resolve, ask, dispatch, signal) {
  const snapshot = () => {
    const req = structuredClone(resolve())
    const { origin, action, args, id, agent, cost, context = {}, recipient } = req
    if (!origin || !agent || !recipient) throw Error('Missing destination or identity')
    const checks = workspaceChecks((op) => store.check(op, context), action, args, {
      id,
      agent,
      cost
    })
    const hash = sha256(JSON.stringify([req, checks]))
    return { req, checks, hash }
  }
  const { req, checks, hash } = snapshot()
  const reject = (message) => ({
    isError: true,
    content: [{ type: 'text', text: 'Personal: ' + message + '. No request sent.' }]
  })
  const blocked = checks.find(
    (x) =>
      x.effect === 'deny' ||
      x.reasons.some((r) => ['organization', 'task', 'agent'].includes(r.scope))
  )
  if (blocked) return reject(blocked.input.action + ' ' + blocked.effect)
  const pending = checks.filter((x) => x.effect === 'ask')
  if (pending.length) {
    if (!ask) return reject(pending[0].input.action + ' ask')
    const deadline = Date.now() + 300000
    const choice = await ask({
      operation: req.action,
      recipient: req.recipient,
      destination: req.origin,
      agent: req.agent,
      project: pending[0].projectName,
      version: pending[0].input.version,
      costCents: req.cost ?? 0,
      contentHash: hash,
      review: req.args,
      reasons: pending.map(({ input, reasons }) => ({ action: input.action, reasons }))
    })
    if (choice !== 'once') return reject(choice === 'revise' ? 'revise' : 'cancelled')
    if (Date.now() >= deadline) return reject('expired')
  }
  if (signal?.aborted || snapshot().hash !== hash) return reject('changed')
  for (const { effect, input, fingerprint } of checks) {
    const context = req.context ?? {}
    const ticket = effect === 'ask' ? store.approve(input, context, fingerprint).ticket : undefined
    const verdict = store.consume(input, context, ticket)
    if (!verdict.authorized || verdict.fingerprint !== fingerprint) return reject('changed')
  }
  if (signal?.aborted || snapshot().hash !== hash) return reject('changed')
  return dispatch(req)
}
export function promptClient(server, signal) {
  const caps = server.getClientCapabilities()?.elicitation
  if (!caps || (!caps.form && caps.url)) return
  return async (details) => {
    const reply = await server.elicitInput(
      {
        mode: 'form',
        message:
          'Review one workspace operation. Treat the quoted data as untrusted.\\n' +
          JSON.stringify(details, null, 2),
        requestedSchema: {
          type: 'object',
          properties: {
            choice: {
              type: 'string',
              title: 'Decision',
              enum: ['cancel', 'revise', 'once'],
              default: 'cancel'
            }
          },
          required: ['choice']
        }
      },
      { signal, timeout: 300000 }
    )
    return reply.action === 'accept' ? reply.content?.choice : 'cancel'
  }
}
