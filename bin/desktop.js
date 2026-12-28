// Windows portable bundle entry point. Keep the terminal open while in use.
import { execFile } from 'node:child_process'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { listen } from '../src/workspace/server.js'

const url = 'http://127.0.0.1:4184/'
const root = join(homedir(), '.baize', 'workspace-v4')
try {
  await listen({ root })
  console.log('Keep this window open while using B.A.I.Z.E. Press Ctrl+C to stop.')
} catch (error) {
  if (error.code !== 'EADDRINUSE') throw error
  const response = await fetch(url, { signal: AbortSignal.timeout(3000), redirect: 'error' })
  if (!response.ok || response.headers.get('x-baize-workspace') !== 'alpha.4')
    throw Error('Another application is on port 4184.')
  console.log('B.A.I.Z.E. is already running.')
}
console.log(url)
if (!process.argv.includes('--no-open')) execFile('explorer.exe', [url], { windowsHide: true })
