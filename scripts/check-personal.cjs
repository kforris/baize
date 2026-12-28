const assert = require('node:assert/strict')
const { chromium } = require('playwright')
const { mkdtempSync, rmSync } = require('node:fs')
const { tmpdir } = require('node:os')
const { join } = require('node:path')
async function run() {
  const { startPersonal } = await import('../src/personal/server.js')
  const home = mkdtempSync(join(tmpdir(), 'baize-ui-'))
  const server = await startPersonal({ port: 0, home, quiet: true })
  const base = 'http://127.0.0.1:' + server.address().port
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
  try {
    assert.equal((await fetch(base + '/state', { method: 'POST', body: '{}' })).status, 403)
    const page = await browser.newPage({ viewport: { width: 1350, height: 1040 } })
    page.setDefaultTimeout(5000)
    page.on('pageerror', (e) => console.log(e.message))
    const shot = async (name) => {
      await page.waitForFunction(() => document.querySelector('#notice').textContent === '')
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
      if (process.env.SHOTS)
        await page.screenshot({ path: join(process.env.SHOTS, name + '.png'), fullPage: true })
    }
    await page.goto(base)
    await page.waitForSelector('[data-rule=edit]')
    await page.fill('#text', '可以改代码和跑测试，公开发布前先问我')
    await page.click('#parse')
    await page.waitForSelector('#r2')
    await shot('personal-review')
    await page.click('#ok')
    await page.waitForSelector('[data-rule=edit].allow')
    await page.reload()
    await page.waitForSelector('[data-rule=publish].ask')
    await page.click('#check')
    await page.waitForSelector('#result:not(:empty)')
    assert.match(await page.innerText('#result'), /先问我/)
    await shot('personal-desktop')
    await page.setViewportSize({ width: 390, height: 844 })
    await page.click('#project')
    await page.click('#source')
    await page.selectOption('#kind', 'agents')
    await page.setInputFiles('#files', {
      name: 'AGENTS.md',
      mimeType: 'text/plain',
      buffer: Buffer.from('baize: publish deny\nSECRET')
    })
    await page.click('#ok')
    await page.waitForSelector('#r0')
    assert.doesNotMatch(await page.innerText('#body'), /SECRET/)
    await page.click('#ok')
    await page.waitForSelector('[data-rule=publish].deny')
    await page.click('#check')
    await page.waitForFunction(() => document.querySelector('#result').textContent.includes('禁止'))
    await shot('personal-mobile')
    console.log('PASS Personal desktop, mobile, import, reload, project denial, origin')
  } finally {
    await browser.close()
    await new Promise((r) => server.close(r))
    rmSync(home, { force: true, recursive: true })
  }
}
run().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
