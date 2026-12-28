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
mkdirSync(join(home, 'codex'))
const env = {
  PATH: process.env.PATH,
  SystemRoot: process.env.SystemRoot,
  LOCALAPPDATA: join(home, 'local'),
  TEMP: home,
  TMP: home,
  USERPROFILE: home,
  HOME: home,
  CODEX_HOME: join(home, 'codex'),
  XDG_CONFIG_HOME: join(home, 'config'),
  XDG_DATA_HOME: join(home, 'data'),
  XDG_CACHE_HOME: join(home, 'cache'),
  XDG_STATE_HOME: join(home, 'state'),
  OPENCODE_DISABLE_AUTOUPDATE: 'true',
  BAIZE_PERSONAL_HOME: join(home, 'custom'),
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
import { installed } from '../src/personal/setup.js'
async function checkCodex() {
  const [cmd, ...pre] = installed('codex')
  const child = spawn(cmd, [...pre, 'app-server'], { cwd, env, windowsHide: true, stdio: 'pipe' })
  const closed = once(child, 'close')
  child.stderr.resume()
  let seq = 0
  const lines = createInterface({ input: child.stdout })
  const call = (method, params) =>
    new Promise((ok, fail) => {
      const id = ++seq
      const timeout = setTimeout(() => fail(Error('Timeout ' + method)), 18000)
      const read = (line) => {
        const r = JSON.parse(line)
        if (r.id !== id || r.method) return
        clearTimeout(timeout)
        lines.off('line', read)
        if (r.error) fail(Error(method + ' ' + r.error.message.slice(0, 240)))
        else ok(r.result)
      }
      lines.on('line', read)
      child.stdin.write(JSON.stringify({ id, method, params }) + '\n')
    })
  try {
    await call('initialize', {
      clientInfo: { name: 'baize_check', version: '1' },
      capabilities: { experimentalApi: true }
    })
    child.stdin.write('{"method":"initialized"}\n')
    const { thread } = await call('thread/start', {
      cwd,
      ephemeral: true,
      approvalPolicy: 'never',
      sandbox: 'read-only'
    })
    for (const [action, expected] of Object.entries({
      edit: 'allow',
      test: 'allow',
      publish: 'ask'
    })) {
      const reply = await call('mcpServer/tool/call', {
        threadId: thread.id,
        server: 'baize',
        tool: 'baize_check',
        arguments: { action }
      })
      const result = JSON.parse(reply.content[0].text)
      assert.equal(result.effect, expected)
      assert.equal(result.projectName, 'project')
      console.log('Codex', action, result.effect)
    }
  } finally {
    child.stdin.end()
    await Promise.race([closed, wait(3000, undefined, { ref: false })])
    if (child.exitCode === null) child.kill()
    await closed
  }
}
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
  const configure = (...args) =>
    JSON.parse(
      execFileSync(process.execPath, [bin, 'setup', ...args], {
        env,
        cwd,
        encoding: 'utf8',
        windowsHide: true
      })
    )
  const { clients } = configure()
  for (const name of ['codex', 'opencode']) {
    if (!clients.includes(name) && name === 'codex') {
      console.log('SKIP Codex CLI missing')
      continue
    }
    const start = Date.now()
    assert.equal(configure(name, '--apply').changed, true)
    assert.equal(configure(name, '--apply').changed, false)
    console.log(name, 'registered and rechecked in ms', Date.now() - start)
  }
  if (clients.includes('codex')) await checkCodex()
  await trial()
  await trial()
  console.log('PASS OpenCode native MCP calls before and after restart')
} finally {
  rmSync(home, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 })
}
