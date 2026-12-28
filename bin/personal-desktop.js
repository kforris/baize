import { execFile } from 'node:child_process'
import { startPersonal } from '../src/personal/server.js'

const base = 'http://127.0.0.1:4191/'
try {
  await startPersonal({ port: 4191 })
  console.log('Keep this window open while you use Personal. Press Ctrl+C to stop.')
} catch (e) {
  if (e.code !== 'EADDRINUSE') throw e
  const res = await fetch(base, { redirect: 'error', signal: AbortSignal.timeout(2500) })
  if (!res.ok || !(await res.text()).includes('B.A.I.Z.E. Personal'))
    throw Error('Port 4191 is in use.')
  console.log('Personal is already open. Check the project name before making changes.')
}
if (!process.argv.includes('--no-open')) execFile('explorer.exe', [base], { windowsHide: true })
