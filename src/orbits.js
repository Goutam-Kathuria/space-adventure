import { V, tau, clamp } from './universe'
import { range } from './atlas'
const gold = '#ffc074',
  aqua = '#75f1e6',
  white = '#ecf5ff',
  muted = '#90aaba'
function painter(el) {
  const x = el.querySelector('canvas').getContext('2d')
  x.font = '22px Mono, monospace'
  function label(text, u, v, color = white) {
    x.fillStyle = color
    x.fillText(text, u, v)
  }
  function dot(u, v, r, c) {
    x.beginPath()
    x.arc(u, v, r, 0, tau)
    x.fillStyle = c
    x.fill()
  }
  function ring(u, v, r, c) {
    x.strokeStyle = c
    x.lineWidth = 2
    x.beginPath()
    x.arc(u, v, r, 0, tau)
    x.stroke()
  }
  function line(a, b, c) {
    x.strokeStyle = c
    x.beginPath()
    x.moveTo(...a)
    x.lineTo(...b)
    x.stroke()
  }
  x.fillStyle = '#051421'
  x.fillRect(0, 0, 1000, 620)
  for (let i = 0; i < 410; i++)
    dot(
      1000 * ((i * 0.754878) % 1),
      620 * ((i * 0.56984) % 1),
      i % 3 ? 1 : 1.8,
      '#69c1ef48',
    )
  return { x, label, dot, ring, line }
}
export function systemChart(el, sys, s) {
  const { x, label, dot, ring, line } = painter(el)
  const sky = s.runtime.local || sys.bodies.map((b) => b.p)
  const selected = sys.bodies[s.target]
  const center = selected?.host
  const starIndex = sys.bodies.indexOf(sys.primary)
  const home = sky[starIndex],
    coords = []
  label('SYSTEM   /   TOP VIEW', 22, 36, aqua)
  label('Compressed radii', 22, 600, muted)
  const planets = sys.bodies
    .filter((b) => b.kind === 'world')
    .sort((a, b) => a.offset.length() - b.offset.length())
  const band = (i) => 50 + (i * 215) / Math.max(1, planets.length - 1)
  const add = (o, u, v, draw = true) => {
    const i = sys.bodies.indexOf(o)
    coords[i] = [u, v]
    if (!draw) return
    const button = document.createElement('button')
    button.className = 'planetPin ' + (i === s.target ? 'selected' : '')
    button.dataset.act = 'local:' + i
    button.title = o.name
    button.setAttribute('aria-label', o.name)
    button.style.left = u / 10 + '%'
    button.style.top = v / 6.2 + '%'
    el.append(button)
  }
  const cx = 352,
    cy = 307
  for (let i = 0; i < planets.length; i++) ring(cx, cy, band(i), '#22445a')
  dot(
    cx,
    cy,
    clamp(13 * Math.pow(sys.primary.radius / 695700, 0.16), 6, 25),
    gold,
  )
  add(sys.primary, cx, cy)
  for (const [i, b] of planets.entries()) {
    let rel = sky[sys.bodies.indexOf(b)].clone().sub(home),
      angle = Math.atan2(rel.z, rel.x)
    let u = cx + band(i) * Math.cos(angle),
      v = cy + band(i) * Math.sin(angle)
    add(b, u, v)
    dot(
      u,
      v,
      clamp(5 * Math.pow(b.radius / 6371, 0.47), 2, 16),
      b === selected || b === center ? gold : aqua,
    )
    label(
      b.name,
      u + 12,
      v + (i % 2 ? -13 : 26),
      b === selected || b === center ? gold : white,
    )
  }
  let host = center || (selected?.kind === 'world' ? selected : planets[0])
  if (host) {
    const i = sys.bodies.indexOf(host),
      moons = sys.bodies.filter((o) => o.host === host && o.kind === 'moon')
    const origin = sky[i]
    label(
      host.name +
        '  /  ' +
        moons.length +
        (moons.length === 1 ? ' moon' : ' moons'),
      685,
      114,
      white,
    )
    dot(820, 290, 20, aqua)
    moons.forEach((m, j) => {
      const rel = sky[sys.bodies.indexOf(m)].clone().sub(origin),
        a = Math.atan2(rel.z, rel.x),
        r = 53 + (83 * j) / Math.max(1, moons.length - 1)
      ring(820, 290, r, '#31566a')
      const u = 820 + r * Math.cos(a),
        v = 290 + r * Math.sin(a)
      add(m, u, v)
      label(
        m.name,
        Math.min(871, u + 13),
        v - 16,
        m === selected ? gold : white,
      )
    })
  }
  const p = s.surface ? sky[s.target] : s.runtime.pos
  if (p) {
    const v = p.clone().sub(home),
      angle = Math.atan2(v.z, v.x),
      d = Math.hypot(v.x, v.z)
    let i = planets.findIndex((b) => Math.hypot(b.offset.x, b.offset.z) >= d)
    const radius = (b) => Math.hypot(b.offset.x, b.offset.z)
    let r =
      i === -1
        ? 290
        : i === 0
          ? (50 * d) / radius(planets[0])
          : band(i - 1) +
            ((band(i) - band(i - 1)) * (d - radius(planets[i - 1]))) /
              (radius(planets[i]) - radius(planets[i - 1]))
    const u = cx + r * Math.cos(angle),
      w = cy + r * Math.sin(angle)
    if (coords[s.target] && !center) {
      x.setLineDash([6, 6])
      line([u, w], coords[s.target], gold)
      x.setLineDash([])
    }
    ring(u, w, 17, gold)
    label('YOU', u - 43, w - 20, gold)
  }
  if (selected && selected.radius) {
    const f = selected.radius / 6371,
      rad = 42 / Math.max(f, 1)
    dot(743, 495, rad, '#669fcb')
    dot(890, 495, rad * f, selected.star ? gold : aqua)
    label('Earth', 704, 567, muted)
    label(f.toPrecision(3) + ' ×', 834, 567, aqua)
  }
}
export function orbitChart(el, s) {
  const { x, label, dot, ring, line } = painter(el)
  const { orbitBody: b, pos, velocity: v } = s.runtime
  if (!b || s.surface) {
    label('Climb above terrain to plot an orbit.', 70, 300, aqua)
    return
  }
  const vec = pos.clone().sub(b.p),
    d = vec.length(),
    mu = 6.6743e-20 * b.mass
  const radial = v.dot(vec.clone().normalize()),
    h = vec.clone().cross(v)
  const evec = v.clone().cross(h).divideScalar(mu).sub(vec.clone().normalize())
  const e = evec.length(),
    p = h.lengthSq() / mu,
    rp = p / (1 + e),
    ra = e < 1 ? p / (1 - e) : Infinity
  const cx = 312,
    cy = 309,
    scale = 249 / Math.max(d, b.radius * 1.45, Math.min(ra, d * 2.8))
  const n = vec.clone().normalize()
  let rot = Math.atan2(
    h.clone().normalize().dot(n.clone().cross(evec)),
    n.dot(evec),
  )
  const at = (r, a) => [
    cx + r * scale * Math.cos(a),
    cy - r * scale * Math.sin(a),
  ]
  label(b.name.toUpperCase() + '   /   ORBIT PLANE', 22, 38, aqua)
  x.save()
  x.beginPath()
  x.rect(0, 56, 615, 531)
  x.clip()
  dot(cx, cy, b.radius * scale, '#184665')
  ring(cx, cy, Math.max(3, b.radius * scale), '#80d4ec')
  if (b.atmo) ring(cx, cy, (b.radius + b.atmo) * scale, '#5199cb')
  x.setLineDash([7, 6])
  ring(cx, cy, d * scale, '#568599')
  x.setLineDash([])
  if (p > 1e-8) {
    let old = null
    for (let i = 0; i <= 600; i++) {
      let a = -Math.PI + (tau * i) / 600,
        den = 1 + e * Math.cos(a)
      if (den <= 0 || (p / den) * scale > 1500) {
        old = null
        continue
      }
      let xy = at(p / den, a + rot)
      if (old)
        line(old, xy, p / den < b.radius + (b.atmo || 0) ? '#ff775e' : aqua)
      old = xy
    }
    if (e > 0.0001) {
      for (const [name, r, a] of [
        ['Pe', rp, rot],
        ['Ap', ra, rot + Math.PI],
      ])
        if (Number.isFinite(r)) {
          let [u, w] = at(r, a)
          dot(u, w, 5, gold)
          label(name, u + 9, w + 19, gold)
        }
    }
  } else line([cx, cy], at(d, 0), gold)
  let [u, w] = at(d, 0)
  dot(u, w, 8, white)
  label('YOU', u - 21, w - 17, white)
  if (v.length() > 0.00001)
    line(
      [u, w],
      [
        u + (32 * radial) / v.length(),
        w - 32 * Math.sqrt(Math.max(0, 1 - (radial / v.length()) ** 2)),
      ],
      white,
    )
  x.restore()
  const alt = (r) =>
    !Number.isFinite(r)
      ? 'Open'
      : r < b.radius
        ? 'Intersects surface'
        : range(r - b.radius)
  let state = s.hover
    ? 'HOLD'
    : rp < b.radius + (b.atmo || 0) && (radial < 0 || e < 1)
      ? 'ENTRY RISK'
      : e >= 1
        ? 'ESCAPE'
        : 'BOUND ORBIT'
  label(state, 636, 93, state === 'BOUND ORBIT' ? aqua : gold)
  let values = [
    ['Altitude', alt(d)],
    ['Periapsis', alt(rp)],
    ['Apoapsis', alt(ra)],
    ['Circular speed', Math.sqrt(mu / d).toFixed(3) + ' km/s'],
    [
      'Period',
      e < 1 && rp > b.radius
        ? Math.round((tau * Math.sqrt(((rp + ra) / 2) ** 3 / mu)) / 60) + ' min'
        : '—',
    ],
  ]
  values.forEach(([k, value], i) => {
    label(k, 636, 149 + i * 83, muted)
    label(value, 636, 180 + i * 83, white)
  })
  label('Ideal coast   /   dashed = circular target', 20, 599, muted)
}
