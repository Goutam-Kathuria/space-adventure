const { chromium } = require('playwright')
module.exports = async function suite(fn) {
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
    const p = await browser.newPage({ viewport: { width: 1280, height: 800 } })
    const errors = []
    p.on('console', (msg) => {
      if (msg.type() === 'error') {
        console.log(msg.text().slice(-1700))
        errors.push(msg.text())
      } else if (msg.type() === 'log') console.log(msg.text().slice(0, 500))
    })
    p.on('pageerror', (e) => {
      errors.push(e)
      console.error(e.stack.slice(0, 500))
    })
    await p.addInitScript(() => (window.requestAnimationFrame = () => 1))
    await p.goto('file://' + process.cwd() + '/QA.html')
    const run = (f, v) => p.evaluate(f, v)
    await run(() => {
      document.getElementById('loading')?.remove()
      let l = lab
      l.s.settings.audio = false
      l.run()
      window.orig = l.snapshot()
      window.ck = (x, m) => {
        if (!x) throw Error(m)
        console.log('OK ' + m)
      }
      window.go = (name, k = 2.6) => {
        l.restore(orig)
        if (name === 'Thalassa' || name === 'Vaeln')
          l.changeFrame(l.HOME, l.V())
        if (name.includes('hole'))
          l.changeFrame(
            l.signals(l.world.g).find((o) => o.label === name).id,
            l.V(),
          )
        l.s.target = l.world.bodies.findIndex(
          (b) => b.name === name || b.star === name,
        )
        const b = l.b
        l.pos.copy(b.p).add(l.V(0, 0, b.radius * k))
        l.vel.setScalar(0)
        l.s.hover = true
        l.q.identity()
        l.refresh()
        l.run()
      }
      window.visit = (name) => {
        go(name, 1.00001)
        if (!l.ground) l.enterTerrain(l.b)
        l.s.mode = 'foot'
        l.s.parked = true
        l.s.yaw = 0
        l.s.pitch = -0.15
        l.pos.set(0, l.ground.height(0, 0) + 1.78, 0)
        l.ship.set(0, l.pos.y, 12)
        l.vel.setScalar(0)
        l.run(42)
      }
      window.hold = (keys, n) => {
        for (const k of keys.split(' ')) l.keys.add(k)
        l.run(n)
        l.keys.clear()
      }
    })
    async function shot(name, delay = 150) {
      if (process.env.FAST === '1') return
      await run(() => {
        lab.render()
        document.getElementById('notice').textContent = ''
      })
      await p.waitForTimeout(delay)
      await run(() => lab.render())
      const dir = process.env.SHOTS || 'frames'
      require('fs').mkdirSync(dir, { recursive: true })
      await p.screenshot({
        path: dir + '/' + name + '.jpg',
        quality: 94,
        timeout: 140000,
      })
      console.log('rendered', name)
      if (errors.length) throw Error('render errors')
    }
    await fn(run, shot, p)
    if (errors.length) throw Error('runtime errors')
  } finally {
    await browser.close()
  }
}
