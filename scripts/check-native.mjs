import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { execFileSync, spawn } from 'node:child_process'
import { once } from 'node:events'
import { createInterface } from 'node:readline'
import { randomUUID } from 'node:crypto'
import { setTimeout as wait } from 'node:timers/promises'
const home = mkdtempSync(join(tmpdir(), 'baize-opencode-'))
const cwd = join(home, 'project')
mkdirSync(cwd)
const env = {
  PATH: process.env.PATH,
  SystemRoot: process.env.SystemRoot,
  LOCALAPPDATA: join(home, 'local'),
  TEMP: home,
  TMP: home,
  USERPROFILE: home,
  HOME: home,
  XDG_CONFIG_HOME: join(home, 'config'),
  XDG_DATA_HOME: join(home, 'data'),
  XDG_CACHE_HOME: join(home, 'cache'),
  XDG_STATE_HOME: join(home, 'state'),
  OPENCODE_DISABLE_AUTOUPDATE: 'true',
  BAIZE_PERSONAL_HOME: join(home, 'personal'),
  OPENCODE_PASSWORD: randomUUID(),
  OPENCODE_FLAGS: 'mcp_apps'
}
const cli = (...args) =>
  execFileSync('opencode', args, {
    cwd,
    env,
    timeout: 18000,
    encoding: 'utf8',
    windowsHide: true,
    stdio: 'pipe'
  })
async function trial() {
  const srv = spawn('opencode', ['serve', '--stdio', '--hostname', '127.0.0.1', '--port', '0'], {
    cwd,
    env,
    windowsHide: true,
    stdio: 'pipe'
  })
  const done = once(srv, 'close')
  srv.stderr.resume()
  try {
    const [line] = await once(createInterface({ input: srv.stdout }), 'line', {
      signal: AbortSignal.timeout(20000)
    })
    const { url } = JSON.parse(line)
    if (new URL(url).hostname !== '127.0.0.1') throw Error('Expected loopback')
    const deadline = Date.now() + 40000
    let listed = false
    while (Date.now() < deadline) {
      const list = cli('--server', url, 'mcp', 'list')
      if (/\bbaize\s+connected\b/.test(list)) {
        listed = true
        break
      }
      await wait(850)
    }
    if (!listed) throw Error('OpenCode did not connect within 40 seconds')
    console.log('Connected via native OpenCode list.')
    async function request(path, data) {
      const res = await fetch(url + path, {
        redirect: 'error',
        method: 'POST',
        signal: AbortSignal.timeout(9000),
        headers: {
          'content-type': 'application/json',
          authorization:
            'Basic ' + Buffer.from('opencode:' + env.OPENCODE_PASSWORD).toString('base64')
        },
        body: JSON.stringify(data)
      })
      if (!res.ok) throw Error('OpenCode ' + res.status + ' ' + (await res.text()).slice(0, 180))
      return res.json()
    }
    const session = await request('/api/session', {
      title: 'Local rule check',
      location: { directory: cwd },
      permissions: [{ action: 'baize_baize_check', resource: '*', effect: 'allow' }]
    })
    assert.ok(session.data.id)
    for (const [action, expected] of Object.entries({
      edit: 'allow',
      test: 'allow',
      publish: 'ask'
    })) {
      const r = await request(
        '/api/experimental/mcp/baize/app/call?location%5Bdirectory%5D=' + encodeURIComponent(cwd),
        { sessionID: session.data.id, name: 'baize_check', arguments: { action } }
      )
      assert.equal(r.data.isError, false)
      const result = JSON.parse(r.data.content[0].text)
      assert.equal(result.effect, expected)
      assert.equal(result.projectName, 'project')
      console.log(action, result.effect)
    }
  } finally {
    srv.stdin.end()
    await done
  }
}
try {
  const bin = fileURLToPath(new URL('../bin/baize.js', import.meta.url))
  const preview = (...extra) =>
    JSON.parse(
      execFileSync(process.execPath, [bin, 'personal', 'template', 'development', ...extra], {
        cwd,
        env,
        encoding: 'utf8',
        windowsHide: true,
        stdio: 'pipe'
      })
    )
  preview(preview().review)
  cli('mcp', 'add', 'baize', '--', process.execPath, bin, 'personal', 'mcp')
  await trial()
  await trial()
  console.log('PASS OpenCode native MCP calls before and after restart')
} finally {
  rmSync(home, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 })
}
