import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { isDeepStrictEqual } from 'node:util'
import { projectRoot } from './core.js'
export function installed(client) {
  const win = process.platform === 'win32'
  for (const folder of (process.env.PATH || process.env.Path || '')
    .split(win ? ';' : ':')
    .filter(Boolean)) {
    if (!folder || !/^(?:[A-Za-z]:[\\/]|\/)/.test(folder)) continue
    const exe = join(folder, client + (win ? '.exe' : ''))
    if (existsSync(exe)) return [exe]
    const js = join(folder, 'node_modules', '@openai', 'codex', 'bin', 'codex.js')
    if (win && client === 'codex' && existsSync(js)) return [process.execPath, js]
  }
}
export function setup(args) {
  const [client, mode] = args
  if (
    args.length > 2 ||
    (mode && mode !== '--apply') ||
    (client && !['opencode', 'codex'].includes(client))
  )
    throw Error('setup [opencode|codex] [--apply]')
  const root = projectRoot(process.cwd()),
    command = [
      process.execPath,
      fileURLToPath(new URL('../../bin/baize.js', import.meta.url)),
      'personal',
      'mcp'
    ]
  const preview = {
    root,
    clients: ['opencode', 'codex'].filter(installed),
    command,
    scope:
      client === 'opencode'
        ? 'project'
        : 'Codex user configuration, project from working directory',
    enforcement: 'baize_check advises only. Guarded workspace tools can stop a request.'
  }
  if (!mode)
    return {
      ...preview,
      changed: false,
      next: 'Select a client with setup opencode --apply or setup codex --apply to read its configuration and add baize.'
    }
  const runner = installed(client)
  if (!runner) throw Error('Client CLI not on PATH')
  const run = (...argv) => {
    try {
      return execFileSync(runner[0], [...runner.slice(1), ...argv], {
        cwd: root,
        windowsHide: true,
        encoding: 'utf8',
        stdio: 'pipe',
        timeout: 25000
      })
    } catch {
      throw Error('Client could not verify configuration. Check the native MCP list.')
    }
  }
  const customHome = client === 'codex' && process.env.BAIZE_PERSONAL_HOME
  const variables = customHome ? { BAIZE_PERSONAL_HOME: customHome } : null
  const read = () => {
    if (client === 'opencode') {
      if (
        ['opencode.jsonc', '.opencode/opencode.json', '.opencode/opencode.jsonc'].some((x) =>
          existsSync(join(root, x))
        )
      )
        throw Error('Review alternate project configuration manually')
      const f = join(root, 'opencode.json')
      if (!existsSync(f)) return
      const m = JSON.parse(readFileSync(f, 'utf8').replace(/^\uFEFF/, '')).mcp
      if (m?.baize) throw Error('Check existing legacy baize entry')
      const entry = m?.servers?.baize
      if (entry !== undefined) return isDeepStrictEqual(entry, { type: 'local', command })
    } else {
      const entry = JSON.parse(run('mcp', 'list', '--json')).find((s) => s.name === 'baize')
      if (entry)
        return (
          entry.enabled === true &&
          isDeepStrictEqual([entry.transport.command, ...(entry.transport.args || [])], command) &&
          !entry.transport.cwd &&
          isDeepStrictEqual(entry.transport.env ?? null, variables)
        )
    }
  }
  const current = read()
  if (current === false)
    throw Error('Existing baize configuration differs. Review it in the client.')
  if (!current) {
    run(
      'mcp',
      'add',
      'baize',
      ...(customHome ? ['--env', 'BAIZE_PERSONAL_HOME=' + customHome] : []),
      '--',
      ...command
    )
    if (!read()) throw Error('Inspect the client configuration before retrying.')
  }
  return { ...preview, changed: !current }
}
