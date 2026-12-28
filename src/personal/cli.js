import { readFileSync, writeFileSync } from 'node:fs'
import { sha256 } from '../identity.js'
import { openCode } from './adapter.js'
import { personal, transfer, templates } from './core.js'
export async function cli([cmd = 'show', arg, next]) {
  if (cmd === 'web') {
    await (await import('./server.js')).startPersonal()
    return
  }
  if (cmd === 'mcp') return (await import('./adapter.js')).personalMcp()
  const p = personal()
  try {
    if (cmd === 'show') return p.current()
    if (cmd === 'check') return p.check(arg?.startsWith('{') ? JSON.parse(arg) : { action: arg })
    if (cmd === 'export') {
      writeFileSync(arg, JSON.stringify(p.portable(), null, 2), { flag: 'wx', mode: 0o600 })
      return { file: arg }
    }
    if (cmd === 'opencode' || cmd === 'template' || cmd === 'import') {
      const incoming =
        cmd === 'import' ? transfer.parse(JSON.parse(readFileSync(arg, 'utf8'))) : p.portable()
      if (cmd === 'template') {
        if (!Object.hasOwn(templates, arg))
          throw Error('Choose development, research, marketing or hiring')
        Object.assign(incoming.personal.rules, templates[arg])
      }
      let scan
      if (cmd === 'opencode') {
        scan = openCode(readFileSync(arg, 'utf8'))
        Object.assign(incoming.personal.rules, scan.rules)
      }
      const preview = p.preview(incoming)
      const review = sha256(JSON.stringify([preview.revision, incoming]))
      if (!next)
        return {
          ...preview,
          scan,
          review,
          applyWith: 'Repeat with the review code as final argument'
        }
      if (next !== review) throw Error('Preview changed. Review again.')
      return p.save(incoming, preview.revision)
    }
    throw Error(
      'personal show | check ACTION | export FILE | import FILE [REVIEW] | template NAME [REVIEW] | opencode FILE [REVIEW] | web | mcp'
    )
  } finally {
    p.close()
  }
}
