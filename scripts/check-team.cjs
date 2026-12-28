// Optional integration test. Uses an isolated, disposable workspace.
const { chromium } = require('playwright')
const assert = require('node:assert/strict')
const { mkdtempSync, rmSync, readFileSync } = require('node:fs')
const { tmpdir } = require('node:os')
const { join } = require('node:path')
async function main() {
  const { listen } = await import('../src/workspace/server.js')
  const { Client } = await import('@modelcontextprotocol/sdk/client/index.js')
  const { StdioClientTransport } = await import('@modelcontextprotocol/sdk/client/stdio.js')
  const root = mkdtempSync(join(tmpdir(), 'baize5-check-'))
  const tls = process.env.TEST_CERT
    ? { cert: readFileSync(process.env.TEST_CERT), key: readFileSync(process.env.TEST_KEY) }
    : undefined
  const origin = tls ? 'https://127.0.0.1:14484' : undefined
  const createCode = 'test-workspace-create-only'
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined })
  const server = await listen({ root, port: tls ? 14484 : 0, origin, tls, createCode })
  const base = (origin || 'http://127.0.0.1:' + server.address().port) + '/'
  let client
  const errors = []
  const page = async (width, url = base) => {
    const context = await browser.newContext({
      viewport: { width, height: 900 },
      ignoreHTTPSErrors: !!tls
    })
    const p = await context.newPage()
    p.setDefaultTimeout(11500)
    p.on('pageerror', (e) => {
      errors.push(e.message)
      console.error(e.message)
    })
    p.on('response', (r) => {
      if (r.status() >= 400) console.error(r.status(), new URL(r.url()).pathname)
    })
    await p.goto(url)
    return p
  }
  const click = (p, id) => p.locator(`[data-action="${id}"]`).first().click()
  const form = (p, id) => p.locator(`#${id} [type=submit]`).click()
  const check = async (p, file) => {
    console.log(file)
    if (process.env.SHOTS)
      await p.screenshot({ path: join(process.env.SHOTS, file + '.png'), fullPage: true })
    assert(
      await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      file + ' horizontal overflow'
    )
  }
  const fill = async (p, name, signup = true) => {
    if (signup) await p.fill('#name', { office: '慢拍电台', writer: '小秋', reader: '林一' }[name])
    await p.fill('#login', name)
    await p.fill('#password', 'local-example-4192')
    if (await p.locator('#code').count()) await p.fill('#code', createCode)
    await form(p, 'entry')
  }
  const wait = (p, txt) => p.getByText(txt, { exact: false }).first().waitFor()
  try {
    const owner = await page(1440)
    await owner.waitForSelector('#entry')
    await check(owner, '01-entry')
    await click(owner, 'kind:company')
    await fill(owner, 'office')
    await wait(owner, '从模板开始')
    await check(owner, '02-first')
    await click(owner, 'template:1')
    await owner.waitForSelector('#inviteForm')
    await check(owner, '03-invitation')
    await owner.check('#listed')
    if (tls) await owner.fill('#code', createCode)
    await form(owner, 'inviteForm')
    const link = await owner.inputValue('#url')
    const start = Date.now()
    const worker = await page(390, link)
    await worker.waitForSelector('#entry')
    await check(worker, '04-join')
    await fill(worker, 'writer')
    await click(worker, 'join')
    await worker.waitForSelector('.boardhead')
    console.log('Automated invite to board in ms', Date.now() - start)
    await check(worker, '05-board-mobile')
    await click(worker, 'brief')
    const context = await worker.inputValue('#briefText')
    assert(
      context.includes('唱片店') &&
        !context.includes('http') &&
        !context.includes('BAIZE_AGENT_TOKEN')
    )
    await click(worker, 'close')
    await click(worker, 'go:lock')
    await worker.waitForSelector('#agentForm')
    await check(worker, '06-agent')
    await worker.check('[name=once][value=writing]')
    await worker.click('[form=agentForm]')
    const config = JSON.parse(await worker.inputValue('#config')).mcpServers.baize
    await click(worker, 'close')
    if (!tls) {
      client = new Client({ name: 'baize-qa', version: '1' })
      await client.connect(new StdioClientTransport({ ...config, stderr: 'ignore' }))
      const tool = (name, args = {}) => client.callTool({ name: 'baize_' + name, arguments: args })
      assert.deepEqual((await client.listTools()).tools.map((t) => t.name).sort(), [
        'baize_draft',
        'baize_view'
      ])
      const { turn } = JSON.parse((await tool('view')).content[0].text)
      assert(!(await tool('draft', { turn, text: '助手私人草稿' })).isError)
    }
    await wait(owner, '邀请同事参与讨论')
    await click(owner, 'people')
    await click(owner, 'inviteReader')
    const reader = await page(360, await owner.inputValue('#url'))
    await click(owner, 'close')
    await fill(reader, 'reader')
    await click(reader, 'join')
    await click(reader, 'newNote')
    await reader.fill('#message textarea', '请留两秒环境音。')
    await form(reader, 'message')
    await wait(owner, '请留两秒环境音。')
    await check(owner, '07-shared')
    const laptop = await page(1366)
    await click(laptop, 'login')
    await fill(laptop, 'writer', false)
    await click(laptop, 'go:board')
    if (!tls) await wait(laptop, 'Agent 私人草稿')
    await click(laptop, 'submit')
    if (!tls) assert.equal(await laptop.inputValue('#message textarea'), '助手私人草稿')
    await laptop.fill('#message textarea', '第一版开场白')
    await form(laptop, 'message')
    await wait(owner, '第一版开场白')
    await click(owner, 'review')
    await click(owner, 'revise')
    await owner.fill('#message textarea', '请再写一个版本')
    await form(owner, 'message')
    await click(worker, 'go:board')
    await wait(worker, '请再写一个版本')
    await click(worker, 'submit')
    await worker.fill(
      '#message textarea',
      'A 门铃响了，街角的灯还亮着。\nB 唱针落下，谁推开了店门？'
    )
    await form(worker, 'message')
    await wait(owner, '唱针落下')
    await click(owner, 'review')
    await click(owner, 'accept')
    await wait(laptop, '授权已结束')
    await click(laptop, 'go:work')
    await wait(laptop, '已验收的工作')
    await check(laptop, '08-contribution')
    await click(laptop, 'public')
    assert(!(await laptop.locator('dialog').innerText()).includes('播客开场白'))
    await click(laptop, 'close')
    await click(owner, 'go:home')
    await wait(owner, '我的项目')
    await check(owner, '09-home')
    await click(owner, 'go:invite')
    await owner.fill('#title', '整理一份路线指南')
    await owner.check('[name=required][value=research]')
    await owner.fill('#brief', '请把这段行程整理成表格。')
    await owner.fill('#criterion', '分三行写清往返里程。')
    await owner.check('#listed')
    if (tls) await owner.fill('#code', createCode)
    await form(owner, 'inviteForm')
    await owner.waitForSelector('#url')
    await click(laptop, 'go:find')
    await wait(laptop, '找个项目')
    await wait(laptop, '整理一份路线指南')
    await check(laptop, '10-find')
    await laptop.locator('[data-action^="offer:"]').first().click()
    await wait(laptop, '确认加入')
    await click(laptop, 'pick')
    await laptop.waitForSelector('#pairForm')
    await laptop.fill('#nickname', '小墨')
    await laptop.selectOption('#personalMode', 'deliver')
    await laptop.selectOption('#personalHours', '24')
    await laptop.check('[name=strength][value=research]')
    await check(laptop, '11-pair')
    await form(laptop, 'pairForm')
    const device = JSON.parse(await laptop.inputValue('#config')).mcpServers.baize
    await laptop.locator('dialog [data-action=pick]').click()
    await laptop.waitForSelector('#fit')
    await check(laptop, '12-match')
    if (!tls) await laptop.uncheck('#automatic')
    const timer = Date.now()
    await form(laptop, 'forwardForm')
    let rpc
    let request
    if (!tls) {
      await wait(laptop, '等待助手申请')
      await client.close()
      client = new Client({ name: 'connected-assistant', version: '1' })
      await client.connect(new StdioClientTransport({ ...device, stderr: 'ignore' }))
      rpc = async (name, args = {}) => {
        const r = await client.callTool({ name: 'baize_' + name, arguments: args })
        assert(!r.isError, r.content[0].text)
        return JSON.parse(r.content[0].text)
      }
      const inbox = await rpc('inbox')
      assert.equal(inbox.requests.length, 1)
      request = inbox.requests[0].request
      assert.equal(inbox.requests[0].match.mode, 'draft')
      const denied = await client.callTool({ name: 'baize_view', arguments: { request } })
      assert.equal(denied.isError, true)
      await rpc('apply', {
        request,
        mode: 'draft',
        hours: 8,
        plan: '分三段整理里程，先交给你核对。'
      })
      await laptop.locator('[data-action^="request:"]').first().click()
    }
    await click(laptop, 'readBrief')
    await laptop.waitForSelector('#approvalForm')
    await laptop.selectOption('#reviewHours', '2')
    await check(laptop, '13-review')
    await click(worker, 'go:home')
    await click(worker, 'go:assistants')
    await wait(worker, '待你确认')
    await check(worker, '14-inbox-mobile')
    await worker.locator('[data-action^="request:"]').first().click()
    await worker.selectOption('#reviewHours', '2')
    await check(worker, '15-approve-mobile')
    await form(worker, 'approvalForm')
    await worker.waitForSelector('.boardhead')
    await click(laptop, 'close')
    console.log('Automated forward to authorized work in ms', Date.now() - timer)
    if (!tls) {
      const status = await rpc('status', { request })
      assert.equal(status.state, 'active')
      const { turn } = await rpc('view', { request })
      await rpc('draft', { request, turn, text: '分段路线草稿，只给本人看。' })
      await wait(worker, 'Agent 私人草稿')
      await check(worker, '16-private')
    }
    await click(worker, 'go:lock')
    await click(worker, 'revoke')
    await click(worker, 'confirm:revoke')
    await worker.waitForSelector('#agentForm')
    if (!tls) assert.equal((await rpc('status', { request })).state, 'finished')
    assert.deepEqual(errors, [])
    console.log('PASS', tls ? 'HTTPS' : 'HTTP with real stdio MCP')
  } finally {
    await client?.close()
    await browser.close()
    await new Promise((r) => server.close(r))
    rmSync(root, { recursive: true, force: true })
  }
}
main().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
