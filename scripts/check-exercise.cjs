const { chromium } = require('playwright')
const { spawn } = require('node:child_process')
const { join } = require('node:path')
const assert = require('node:assert/strict')
;(async () => {
  const app = spawn(
    process.env.APP_NODE || process.execPath,
    [process.env.APP_JS || 'bin/try-agent.js', '--no-open'],
    { stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true }
  )
  app.stderr.on('data', (d) => process.stderr.write(d))
  let b
  try {
    const address = await new Promise((resolve, reject) => {
      app.stdout.once('data', (data) => resolve(data.toString().split(/\r?\n/)[0].trim()))
      app.on('exit', () => reject(Error('exercise stopped early')))
    })
    assert.match(address, /^http:\/\/127\.0\.0\.1:\d+\/#assistants$/)
    b = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
    const p = await b.newPage({ viewport: { width: 1330, height: 880 } })
    const screenshot = (name) =>
      p.screenshot({ path: join(process.env.SHOTS, name + '.png'), fullPage: true })
    p.setDefaultTimeout(12000)
    p.on('pageerror', (err) => console.error(err.message))
    await p.goto(address)
    await p.waitForSelector('[data-action^="request:"]')
    await screenshot('17-exercise')
    await p.locator('[data-action^="request:"]').click()
    await p.click('[data-action="readBrief"]')
    await p.click('#approvalForm [type=submit]')
    await p.getByText('Agent 私人草稿').waitFor()
    await screenshot('18-private-board')
    await p.locator('[data-action="submit"]').first().click()
    assert.match(await p.inputValue('#message textarea'), /林老师，您好/)
    await screenshot('19-draft')
    await p.click('#message [type=submit]')
    await p.getByText('第 1 版交付').waitFor()
    console.log('PASS integrated A2A exercise with private draft and manual delivery')
  } finally {
    if (b) await b.close()
    app.stdin.end()
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
