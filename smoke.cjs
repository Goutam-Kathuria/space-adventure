const { chromium } = require('playwright')
const assert = require('node:assert/strict')
const { pathToFileURL } = require('node:url')
;(async () => {
  const browser = await chromium.launch({
    executablePath: await (
      await import('@sparticuz/chromium')
    ).default.executablePath(),
    args: [
      '--no-sandbox',
      '--enable-unsafe-swiftshader',
      '--use-angle=swiftshader',
    ],
  })
  try {
    let page = await browser.newPage({
        viewport: { width: 900, height: 570 },
      }),
      errors = []
    page.setDefaultTimeout(90000)
    page.on('pageerror', (e) => errors.push(e.message.slice(0, 500)))
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text().slice(0, 500))
    })
    await page.context().setOffline(true)
    await page.addInitScript(() => {
      const play = HTMLMediaElement.prototype.play
      window.started = new Set()
      HTMLMediaElement.prototype.play = function () {
        this.addEventListener(
          'playing',
          () => {
            if (!this.loop) window.started.add(this)
          },
          { once: true },
        )
        return play.call(this)
      }
    })
    await page.goto(pathToFileURL(process.cwd() + '/Echoes-V11.html').href)
    await page.locator('#launch').click()
    await page.waitForFunction(
      () =>
        window.started.size === 2 &&
        Array.from(window.started).every((t) => t.currentTime > 0.12),
      null,
      { polling: 150, timeout: 25000 },
    )
    assert.ok(await page.locator('#radio').isVisible())
    console.log('Voice and music advancing offline, subtitles visible')
    await page.keyboard.press('Enter')
    await page.waitForFunction(() =>
      document.querySelector('#hint').textContent.includes('Face'),
    )
    await page.screenshot({ path: 'release.jpg' })
    await page.keyboard.press('r')
    await page.waitForFunction(
      () =>
        JSON.parse(localStorage.getItem('cosmos.v11.autosave'))?.chapter === 1,
    )
    await page.keyboard.press('j')
    console.log(
      await page.evaluate(() => ({
        panel: document.getElementById('panel').textContent.slice(0, 100),
        hasPhoto: !!document.querySelector('#panel .plate img'),
        cached: Object.values(
          JSON.parse(localStorage.getItem('cosmos.v11.autosave')).records,
        )[0]?.photo?.length,
      })),
    )
    await page.locator('#panel .plate img').waitFor({ timeout: 7000 })
    await page.keyboard.press('Escape')
    await page.keyboard.press('m')
    await page.locator('#panel [data-act="section:1"]').click()
    await page.locator('#panel .route').first().click()
    await page.keyboard.press('y')
    await page.keyboard.press('Equal')
    await page.keyboard.down('w')
    await page.waitForTimeout(1100)
    await page.keyboard.up('w')
    await page.keyboard.press('Escape')
    await page.locator('#panel [data-act="save"]').click()
    let state = await page.evaluate(() =>
      JSON.parse(localStorage.getItem('cosmos.v11.checkpoint')),
    )
    assert.equal(state.gear, 3)
    assert.ok(Math.hypot(...state.xyz) > 0)
    assert.equal(state.track.kind, 'system')
    await page.goto('about:blank')
    await page.addInitScript(() => {
      if (location.protocol === 'file:')
        localStorage.setItem('cosmos.v11.autosave', '{broken')
    })
    await page.goto(pathToFileURL(process.cwd() + '/Echoes-V11.html').href)
    await page.waitForFunction(() =>
      document
        .getElementById('locationLabel')
        .textContent.includes('Recovered checkpoint'),
    )
    console.log('Recovered checkpoint after invalid autosave')
    await page.locator('#launch').click()
    await page.keyboard.press('Enter')
    await page.waitForFunction(() =>
      document.querySelector('#hint').textContent.includes('Face'),
    )
    await page.keyboard.press('Escape')
    await page.locator('#panel [data-act="load"]').click()
    assert.deepEqual(errors, [])
    console.log(
      'Standalone HTML startup, chart pin, drive, movement, checkpoint and reload passed',
    )
  } finally {
    await browser.close()
  }
})().catch((e) => {
  console.error(e.stack.slice(0, 900))
  process.exitCode = 1
})
