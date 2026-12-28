// Optional end-to-end test. Supply Playwright and its Chromium via the QA environment.
const { chromium } = require('playwright')
const assert = require('node:assert/strict')
const { mkdtempSync, rmSync } = require('node:fs')
const { join } = require('node:path')
const { tmpdir } = require('node:os')

async function main() {
  const { listen } = await import('../src/workspace/server.js')
  const root = mkdtempSync(join(tmpdir(), 'baize-ui-'))
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined })
  const server = await listen({ root, port: 0 })
  const base = 'http://127.0.0.1:' + server.address().port + '/'
  const errors = []
  async function open(width) {
    const ctx = await browser.newContext({
      viewport: { width, height: 900 },
      permissions: ['clipboard-read', 'clipboard-write']
    })
    const page = await ctx.newPage()
    page.setDefaultTimeout(6000)
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('console', (e) => {
      if (e.type() === 'error') errors.push(e.text())
    })
    await page.goto(base + 'legacy')
    return page
  }
  const click = (p, a) => p.locator('[data-do="' + a + '"]').click()
  const wait = (p, t) => p.getByText(t, { exact: false }).first().waitFor()
  const form = (p, id) => p.locator('#' + id + ' button:not([type=button])').click()
  const check = async (p, file) => {
    assert(
      await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      file + ' overflow'
    )
    if (process.env.SHOTS)
      await p.screenshot({ path: join(process.env.SHOTS, file + '.png'), fullPage: true })
  }
  try {
    const p = await open(1430)
    await wait(p, '带上你的')
    await check(p, 'home')
    await click(p, 'demo')
    await click(p, 'fill')
    await form(p, 'submit')
    await wait(p, '等待 示例团队 验收')
    await click(p, 'switch')
    await click(p, 'accept')
    await click(p, 'approve')
    await wait(p, '保存交付记录')
    console.log('PASS practice')
    for (const role of ['worker', 'owner']) {
      const a = await open(1360)
      const b = await open(390)
      await a.locator('[href="#new/' + role + '"]').click()
      await a.fill('#name', 'Lin')
      await a.fill('#brief', '<img src=x onerror=alert(1)> A & B')
      await check(a, 'create')
      await form(a, 'create')
      await a.locator('[data-do=print]').waitFor()
      await a.emulateMedia({ media: 'print' })
      assert.equal(await a.locator('.printable').isVisible(), true)
      assert.equal(await a.locator('[data-do=copyInvite]').isVisible(), false)
      if (process.env.SHOTS)
        await a.pdf({
          path: join(process.env.SHOTS, 'brief.pdf'),
          printBackground: true,
          preferCSSPageSize: true
        })
      await a.emulateMedia({ media: 'screen' })
      await click(a, 'copyInvite')
      const link = await a.evaluate(() => navigator.clipboard.readText())
      assert(link.startsWith(base + '#join/'))
      await b.goto(link)
      await b.fill('#name', 'Sam')
      await check(b, 'invite-mobile')
      await b.check('#join input[type=checkbox]')
      await form(b, 'join')
      await wait(b, '刷新进度')
      assert(!b.url().includes('#join/'))
      await click(a, 'refresh')
      const w = role === 'worker' ? a : b
      const o = role === 'worker' ? b : a
      await w.fill('#text', '第一版')
      await w.reload()
      await w.locator('#text').waitFor()
      assert.equal(await w.inputValue('#text'), '第一版')
      assert.equal(await w.locator('main img').count(), 0)
      await check(w, 'work-' + role)
      await form(w, 'submit')
      await wait(w, '已提交')
      await click(o, 'refresh')
      await click(o, 'change')
      await o.fill('#feedback', '请补上收件人')
      await form(o, 'revise')
      await wait(o, '等待对方提交新版')
      await click(w, 'refresh')
      await wait(w, '提交第 2 版')
      assert.equal(await w.inputValue('#text'), '第一版')
      await w.fill('#text', '第二版，给 Sam')
      await form(w, 'submit')
      await wait(w, '已提交')
      await click(o, 'refresh')
      await wait(o, '验收第 2 版')
      await check(o, 'review-' + role)
      await click(o, 'accept')
      await click(o, 'approve')
      await wait(o, '保存交付记录')
      await w.reload()
      await wait(w, '保存交付记录')
      await check(w, 'accepted-' + role)
      assert.equal(await w.locator('details').count(), 1)
      console.log('PASS invite, revise, accept, reload / ' + role)
      await a.context().close()
      await b.context().close()
    }
    assert.deepEqual(errors, [])
  } finally {
    await browser.close()
    await new Promise((resolve) => server.close(resolve))
    rmSync(root, { recursive: true, force: true, maxRetries: 3 })
  }
}
main().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
