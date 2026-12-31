import { V, rng, clamp } from './universe'
export function rotateChart(el, points, s, section) {
  const canvas = el.querySelector('canvas'),
    x = canvas.getContext('2d')
  let yaw = 0.45,
    pitch = 0.44,
    zoom = 1,
    drag = null
  const center = s.runtime.pos || V(),
    r = rng('dust' + s.sys)
  const loc = points.map((o) => o.p.clone().sub(center))
  const radius = Math.max(...loc.map((v) => v.length()), 1)
  const pins = points.map((o, i) => {
    const pin = document.createElement('button')
    pin.className = s.visited.includes(o.id) ? 'visited' : ''
    pin.dataset.act = (section === 5 ? 'signal:' : 'pin:') + o.id
    pin.title =
      section === 1 && !s.visited.includes(o.id) ? 'Signal ' + o.serial : o.name
    pin.setAttribute('aria-label', pin.title)
    el.append(pin)
    const v = loc[i].clone()
    v.setLength(258 * Math.pow(v.length() / radius, 0.43))
    return { pin, v }
  })
  const dust = Array.from({ length: 2100 }, (_, i) => {
    const d = r() ** 0.86 * 300,
      a = d * 0.017 + i * 2.094 + r() * 0.92
    return V(Math.sin(a) * d, (r() - 0.5) * 38, Math.cos(a) * d)
  })
  function project(v) {
    const a = v.x * Math.cos(yaw) - v.z * Math.sin(yaw),
      b = v.z * Math.cos(yaw) + v.x * Math.sin(yaw)
    const depth = v.y * Math.sin(pitch) + b * Math.cos(pitch),
      scale = (zoom * 820) / (1000 + depth)
    return [
      500 + a * scale * 1.4,
      310 + (v.y * Math.cos(pitch) - b * Math.sin(pitch)) * scale,
      scale,
    ]
  }
  function draw() {
    x.fillStyle = '#03101e'
    x.fillRect(0, 0, 1000, 620)
    for (const d of dust) {
      const [a, b, k] = project(d)
      x.fillStyle = '#87c3fa5d'
      x.fillRect(a, b, k * 2, k * 2)
    }
    for (let i = 1; i <= 4; i++) {
      x.beginPath()
      x.strokeStyle = '#70dfeb33'
      x.lineWidth = 1.4
      for (let j = 0; j <= 100; j++) {
        const h = j * 0.062832,
          [a, b] = project(V(62 * i * Math.cos(h), 0, 62 * i * Math.sin(h)))
        x.lineTo(a, b)
      }
      x.stroke()
    }
    for (const { pin, v } of pins) {
      const [a, b, z] = project(v),
        [ax, by] = project(V(v.x, 0, v.z))
      pin.style.left = a / 10 + '%'
      pin.style.top = b / 6.2 + '%'
      pin.hidden = a < 14 || b < 14 || a > 986 || b > 558
      if (pin.hidden) continue
      pin.style.opacity = clamp(z + 0.27, 0.53, 1)
      x.strokeStyle = '#6ed7e877'
      x.beginPath()
      x.moveTo(ax, by)
      x.lineTo(a, b)
      x.stroke()
    }
    x.fillStyle = '#ffc278'
    x.fillRect(495, 305, 10, 10)
    x.font = '20px Mono'
    x.fillStyle = '#c0dfed'
    x.fillText('Drag to rotate   ·   Wheel to zoom', 25, 596)
  }
  canvas.style.touchAction = 'none'
  canvas.style.cursor = 'grab'
  canvas.style.pointerEvents = 'auto'
  canvas.onpointerdown = (e) => {
    canvas.setPointerCapture(e.pointerId)
    drag = [e.clientX, e.clientY]
  }
  canvas.onpointerup = canvas.onpointercancel = () => (drag = null)
  canvas.onpointermove = (e) => {
    if (!drag) return
    yaw += (e.clientX - drag[0]) * 0.012
    pitch = clamp(pitch + (e.clientY - drag[1]) * 0.012, -1.56, 1.56)
    drag = [e.clientX, e.clientY]
    draw()
  }
  canvas.onwheel = (e) => {
    e.preventDefault()
    zoom = clamp(zoom * Math.exp(-e.deltaY * 0.0015), 0.5, 3.1)
    draw()
  }
  draw()
}
