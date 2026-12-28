import { actions, policy, decision, intent } from './core.js'
import { openCode } from './adapter.js'
const rank = ['allow', 'ask', 'deny']
export function combine(rows) {
  const result = { rules: {}, conflicts: [], skipped: 0, sources: [] }
  for (const row of rows) {
    result.skipped += row.skipped ?? 0
    result.sources.push(row.source)
    for (const [k, v] of Object.entries(row.rules)) {
      if (!actions.includes(k) || !rank.includes(v)) throw Error('Unsupported suggestion')
      const prev = result.rules[k]
      if (prev && prev !== v) result.conflicts.push(k)
      if (rank.indexOf(prev) < rank.indexOf(v)) result.rules[k] = v
    }
    result.conflicts.push(...(row.conflicts ?? []))
  }
  result.conflicts = [...new Set(result.conflicts)]
  return result
}
export function scan(source, text) {
  if (typeof text !== 'string' || text.length > 200000)
    throw Error('Select a file below 200k characters')
  if (source === 'opencode') return { source, ...openCode(text) }
  let skipped = 0
  const rows = []
  function put(k, v) {
    if (actions.includes(k) && decision.safeParse(v).success) rows.push({ rules: { [k]: v } })
    else skipped++
  }
  if (source === 'mcp' || source === 'policy') {
    const doc = JSON.parse(text.replace(/^\uFEFF/, ''))
    if (source === 'mcp') {
      // Deliberately ignore command, args, env, names and URLs. A configured server is not a grant.
      for (const server of Object.values(doc.mcpServers ?? doc.mcp?.servers ?? doc.mcp ?? {})) {
        if (server?.disabled || server?.enabled === false) continue
        put('delegate', 'ask')
        if (server.url || server.type === 'remote') put('share', 'ask')
      }
    } else for (const [k, v] of Object.entries(policy.parse(doc).rules)) put(k, v)
  } else if (['agents', 'claude', 'cursor', 'skill'].includes(source)) {
    for (const line of text.split(/\r?\n/)) {
      const match = line.trim().match(/^(?:[-*]\s+)?baize:\s*([a-zA-Z]+)\s+(allow|ask|deny)$/i)
      if (match) put(match[1], match[2].toLowerCase())
      else if (line.trim()) skipped++
    }
  } else throw Error('Unsupported source')
  return { ...combine(rows), skipped, source, sources: [source] }
}
export function previewSources(items, current) {
  const rows = items.map((x) => scan(x.source, x.text))
  const result = combine(rows)
  return {
    ...result,
    items: rows.map(({ source, rules, skipped }) => ({ source, rules, skipped })),
    changed: Object.entries(result.rules)
      .filter(([k, v]) => current[k] && current[k] !== v)
      .map(([k]) => k)
  }
}
export async function guarded(store, request, { authority, perform, ticket }) {
  const op = Object.freeze(intent.parse(request))
  const context = await authority(op)
  if (!context || !context.organization?.rules?.[op.action])
    throw Error('Missing organization decision')
  const effect = decision.parse(context.organization.rules[op.action])
  const verdict = store.check(op, context)
  if (
    effect !== 'allow' ||
    verdict.reasons.some((x) => ['organization', 'task', 'agent'].includes(x.scope))
  )
    return { ...verdict, authorized: false }
  const result = store.consume(op, context, ticket)
  if (!result.authorized) return result
  return { ...result, value: await perform(op) }
}
