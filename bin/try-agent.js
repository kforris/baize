// Isolated one-person exercise. The reference agent uses only HTTP discovery
// and SendMessage. Sample data never enters the normal workspace.
import { mkdtempSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { randomUUID } from 'node:crypto'
import { execFile } from 'node:child_process'
import { nonce } from '../src/identity.js'
import { openStore } from '../src/workspace/store.js'
import { listen } from '../src/workspace/server.js'
async function prepare(root) {
  const store = openStore(root)
  try {
    const trialSession = await store.accounts.authenticate('register', {
      name: '体验者',
      login: 'trial',
      password: nonce(),
      kind: 'personal'
    })
    const person = store.accounts.user(trialSession)
    const owner = { id: nonce(), name: '慢拍电台' }
    const { id } = store.team(
      'create',
      {
        role: 'owner',
        title: '给嘉宾写一封录音邀请',
        theme: 1,
        brief:
          '节目《街角的声音》想邀请唱片店主林老师，下周六下午三点到慢拍电台录制，预计 40 分钟。',
        criterion: '说明节目、时间、地点和时长。请嘉宾确认是否方便。仅提交草稿，不发邮件。',
        allowAgent: true,
        required: ['writing'],
        duration: 2,
        ceiling: 'draft',
        days: 2
      },
      owner
    )
    const { invite } = store.team('view', { id }, owner)
    const device = store.team(
      'pair',
      { label: '小墨 · 本机演练', skills: ['writing'], mode: 'draft', hours: 2 },
      person
    )
    const { request } = store.team(
      'forward',
      { id, invite, client: device.id, automatic: false },
      person
    )
    return { trialSession, request, token: device.token }
  } finally {
    store.close()
  }
}
async function assistant(base, token, request) {
  const card = await (
    await fetch(base + '/.well-known/agent-card.json', { redirect: 'error' })
  ).json()
  const endpoint = card.supportedInterfaces.find(
    (i) => i.protocolVersion === '1.0' && i.protocolBinding === 'JSONRPC'
  )
  if (!endpoint || endpoint.url !== base + '/a2a') throw Error('Unexpected demo endpoint')
  async function send(data) {
    const response = await fetch(endpoint.url, {
      method: 'POST',
      redirect: 'error',
      signal: AbortSignal.timeout(8000),
      headers: {
        'Content-Type': 'application/json',
        'A2A-Version': '1.0',
        Authorization: 'Bearer ' + token
      },
      body: JSON.stringify({
        jsonrpc: '2.0',
        method: 'SendMessage',
        id: randomUUID(),
        params: {
          message: {
            role: 'ROLE_USER',
            messageId: randomUUID(),
            parts: [{ mediaType: 'application/json', data }]
          }
        }
      })
    })
    const json = await response.json()
    if (!json.result) throw Error('Example connection closed or unavailable')
    return json.result.message.parts[0].data
  }
  const inbox = await send({ action: 'inbox' })
  const offer = inbox.requests.find((r) => r.request === request)
  if (
    !offer?.match.eligible ||
    offer.match.mode !== 'draft' ||
    !offer.terms.required.every((x) => inbox.profile.skills.includes(x))
  )
    throw Error('Mismatched exercise')
  await send({
    action: 'apply',
    request,
    plan: '我会按简报起草一封录音邀请，交给你复核。不会联系嘉宾。',
    mode: 'draft',
    hours: 2
  })
  return async () => {
    const status = await send({ action: 'status', request })
    if (status.state !== 'active') return status.state !== 'pending'
    const { terms, turn, mode } = await send({ action: 'view', request })
    if (mode !== 'draft') return true
    // A deterministic example for this single fictional brief.
    const match = terms.brief.match(
      /^节目(《.+?》)想邀请唱片店主(.+?)，(.+?)到(.+?)录制，预计 (.+?)。$/
    )
    if (!match) throw Error('Unrecognized exercise brief')
    const [, show, guest, time, place, duration] = match
    await send({
      action: 'draft',
      request,
      turn,
      text: `${guest}，您好！\n\n我们想邀请您来录一期${show}，聊聊唱片店里的故事。录音安排在${time}，地点是${place}，预计需要 ${duration}。\n\n这个时间您方便吗？如果有其他合适的时段，也请告诉我们。\n\n${place}节目组`
    })
    return true
  }
}
async function run() {
  const root = mkdtempSync(join(tmpdir(), 'baize-practice-'))
  let server,
    interval,
    expiry,
    closing = false
  async function stop() {
    if (closing) return
    closing = true
    process.stdin.pause()
    clearTimeout(interval)
    clearTimeout(expiry)
    if (server) await new Promise((resolve) => server.close(resolve))
    rmSync(root, { recursive: true, force: true, maxRetries: 3 })
  }
  try {
    const { trialSession, request, token } = await prepare(root)
    server = await listen({ root, port: 0, trialSession })
    const base = 'http://127.0.0.1:' + server.address().port
    const step = await assistant(base, token, request)
    const work = async () => {
      if (closing) return
      try {
        if (!(await step())) interval = setTimeout(work, 1250)
      } catch {
        if (!closing) console.log('Exercise assistant disconnected. Restart the demo to try again.')
      }
    }
    interval = setTimeout(work, 1000)
    expiry = setTimeout(stop, 30 * 60000)
    if (process.argv.includes('--no-open')) {
      process.stdin.resume()
      process.stdin.once('end', stop)
    }
    process.once('SIGINT', stop)
    process.once('SIGTERM', stop)
    const url = base + '/#assistants'
    console.log(url)
    console.log('Local exercise only. Expires after 30 minutes. Press Ctrl+C to finish.')
    if (process.platform === 'win32' && !process.argv.includes('--no-open'))
      execFile('explorer.exe', [url], { windowsHide: true })
  } catch (e) {
    await stop()
    throw e
  }
}
run().catch((e) => {
  console.error(e.message)
  process.exitCode = 1
})
