import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import { personal, intent, decision } from './core.js'
export function openCode(text) {
  const source = JSON.parse(text.replace(/^\uFEFF/, ''))
  const result = { rules: {}, skipped: 0, conflicts: [] }
  const put = (key, value) => {
    const prior = result.rules[key]
    if (prior && prior !== value) result.conflicts.push(key)
    if (!prior || ['allow', 'ask', 'deny'].indexOf(value) > ['allow', 'ask', 'deny'].indexOf(prior))
      result.rules[key] = value
  }
  const rows =
    source.permissions ??
    Object.entries(source.permission ?? {}).flatMap(([action, rules]) =>
      typeof rules === 'string'
        ? [{ action, resource: '*', effect: rules }]
        : Object.entries(rules).map(([resource, effect]) => ({ action, resource, effect }))
    )
  for (const { action, resource, effect, ...other } of rows) {
    if (Object.keys(other).length && effect === 'allow') {
      result.skipped++
      continue
    }
    const v = decision.safeParse(effect)
    if (!v.success) {
      result.skipped++
      continue
    }
    if (['read', 'edit'].includes(action))
      put(action, resource === '*' || effect !== 'allow' ? effect : 'ask')
    else if (['bash', 'shell'].includes(action)) {
      if (['npm test', 'npm run test', 'node --test'].includes(resource)) put('test', effect)
      else if (/^git push(?: |$)/.test(resource))
        put('publish', effect === 'allow' ? 'ask' : effect)
      else if (resource === '*' && effect !== 'allow') {
        put('test', effect)
        put('publish', effect)
      } else result.skipped++
    } else result.skipped++
  }
  return result
}
export async function personalMcp() {
  const p = personal()
  const server = new McpServer({ name: 'baize-personal', version: '1.0.0-beta.1' })
  server.registerTool(
    'baize_check',
    {
      description:
        'Check a proposed action in this project. Only allow permits it. Ask means stop for human approval. This tool never executes the action.',
      inputSchema: intent.shape
    },
    async (op) => ({ content: [{ type: 'text', text: JSON.stringify(p.check(op)) }] })
  )
  server.server.onclose = () => p.close()
  await server.connect(new StdioServerTransport())
}
