// Galaxy grid in light-years. A system frame holds a separate kilometre offset.
import { V, rng, pick, word } from './universe'
export const LY = 9460730472580.8,
  AU = 149597870.7,
  GAP = 2000000,
  HOME = '0,0,0/0,0,0',
  SOL = '0,0,0/sol'
const vector = (k) => V(...k.split(',').map(Number))
const key = (v) => v.toArray().join(',')
export function region(g) {
  let r = rng('gal' + g),
    a = vector(g),
    origin = a.multiplyScalar(GAP)
  if (g !== '0,0,0')
    origin.add(V(r() - 0.5, r() - 0.5, r() - 0.5).multiplyScalar(GAP * 0.62))
  let kind =
    g === '0,0,0'
      ? 'Spiral'
      : pick(r, ['Spiral', 'Irregular', 'Elliptical', 'Dwarf', 'Spiral'])
  const name =
      g === '0,0,0'
        ? 'Cygnus Reach'
        : word(r) + ' ' + Math.floor(r() * 9000 + 1000),
    radius = kind === 'Dwarf' ? 4500 : 18000 + r() * 38000
  return {
    g,
    origin,
    name,
    kind,
    radius,
    center: origin.clone().add(V(Math.round(radius * 0.065) * 6, 0, 0)),
    flat: kind === 'Spiral' ? 7 : kind === 'Elliptical' ? 1.6 : 1,
    tilt: g === '0,0,0' ? 0 : rng('tilt' + g)() * Math.PI,
  }
}
const classes = [
  'Red dwarf',
  'Orange dwarf',
  'Yellow dwarf',
  'White dwarf',
  'Blue star',
  'Red giant',
  'Blue giant',
  'Brown dwarf',
  'Neutron star',
  'Pulsar',
  'Magnetar',
  'Black hole',
  'Red supergiant',
  'Blue supergiant',
  'Variable star',
  'Hypergiant',
]
export function profile(id) {
  if (id === SOL)
    return {
      id,
      g: '0,0,0',
      local: V(0, 0, -3.1),
      name: 'Sol',
      type: 'Yellow dwarf',
      serial: 31415,
      core: Math.round(region('0,0,0').radius * 0.065),
    }
  const [g, index] = id.split('/'),
    a = vector(index),
    r = rng('sys' + id),
    local = a.clone().multiplyScalar(6)
  if (a.lengthSq())
    local.add(V(r() - 0.5, r() - 0.5, r() - 0.5).multiplyScalar(2.8))
  let reg = region(g),
    core = Math.round(reg.radius * 0.065),
    n = r(),
    type =
      classes[
        n < 0.54
          ? 0
          : n < 0.71
            ? 1
            : n < 0.81
              ? 2
              : n < 0.87
                ? 3
                : n < 0.92
                  ? 7
                  : n < 0.95
                    ? 4
                    : n < 0.975
                      ? 5
                      : Math.floor(r() * 12) + 4
      ]
  const special = {
    '1,0,0': 'Black hole',
    '0,0,-1': 'Pulsar',
    '1,1,0': 'Magnetar',
    '-1,0,1': 'Neutron star',
    '2,0,-1': 'Quasar',
    '-2,0,1': 'Blazar',
    '2,0,1': 'Supermassive black hole',
    '1,0,2': 'Hypergiant',
    '-1,1,0': 'Red supergiant',
  }
  if (special[index]) type = special[index]
  if (index === core + ',0,0') local.copy(V(core * 6, 0, 0))
  if (index === core + ',0,0')
    type = r() < 0.22 ? 'Quasar' : 'Supermassive black hole'
  if (id === HOME) type = 'Yellow dwarf'
  if (id === '0,0,0/1,0,0') type = 'Black hole'
  if (id === '0,0,0/0,0,-1') type = 'Pulsar'
  return {
    id,
    g,
    local,
    name: id === HOME ? 'Aurelia' : word(r) + ' ' + Math.floor(r() * 800 + 10),
    type,
    serial: Math.floor(r() * 99999),
    core,
  }
}
export function offset(a, b) {
  return region(b.g)
    .origin.sub(region(a.g).origin)
    .add(b.local)
    .sub(a.local)
    .multiplyScalar(LY)
}
function around(center, fn) {
  for (let i = -1; i <= 1; i++)
    for (let j = -1; j <= 1; j++)
      for (let k = -1; k <= 1; k++) fn(center.clone().add(V(i, j, k)))
}
const cache = new Map()
function cached(id) {
  if (!cache.has(id)) {
    if (cache.size >= 8192) cache.delete(cache.keys().next().value)
    cache.set(id, profile(id))
  }
  return cache.get(id)
}
const universeAt = (sys, p) =>
  region(sys.g)
    .origin.add(sys.local)
    .addScaledVector(p, 1 / LY)
export const centreOffset = (sys, r) =>
  r.center.clone().sub(region(sys.g).origin).sub(sys.local).multiplyScalar(LY)
function unit(r, v) {
  v.applyAxisAngle(V(1, 0, 0), -r.tilt).divideScalar(r.radius)
  v.y *= r.flat
  return v
}
function interval(a, d, r) {
  const l = d.lengthSq()
  if (!l) return a.lengthSq() < r * r ? [-Infinity, Infinity] : null
  const t = -a.dot(d) / l,
    h = r * r - a.clone().addScaledVector(d, t).lengthSq()
  if (h <= 0) return null
  const w = Math.sqrt(h / l)
  return [t - w, t + w]
}
export function boundary(sys, p, dir, r) {
  let a = unit(r, p.clone().sub(centreOffset(sys, r)).divideScalar(LY)),
    d = unit(r, dir.clone())
  const span = interval(a, d, 1)
  if (!span || span[1] < 0) return Infinity
  return (span[0] >= 0 ? span[0] : span[1]) * LY
}
export function containing(sys, pos) {
  const world = universeAt(sys, pos),
    g = key(world.clone().divideScalar(GAP).round()),
    r = region(g)
  if (unit(r, world.clone().sub(r.center)).lengthSq() > 1) return null
  const delta = pos
    .clone()
    .divideScalar(LY)
    .add(sys.local)
    .add(region(sys.g).origin.sub(r.origin))
  let d = Infinity,
    next
  function consider(o) {
    let l = o.local.distanceTo(delta)
    if (l < d) {
      d = l
      next = o
    }
  }
  around(delta.clone().divideScalar(6).round(), (v) =>
    consider(cached(g + '/' + key(v))),
  )
  if (g === '0,0,0') consider(cached(SOL))
  return { next, d, delta, g, r }
}
// Traversal in galaxy-local light years. Each jittered star and its
// 1.25 ly approach sphere fit in its own six-light-year voxel.
export function trace(sys, start, end) {
  const a = universeAt(sys, start),
    d = end.clone().sub(start).divideScalar(LY)
  const entries = [],
    crossed = []
  let inside = null
  const centre = a.clone().addScaledVector(d, 0.5).divideScalar(GAP).round()
  function visit(r) {
    const span = interval(
      unit(r, a.clone().sub(r.center)),
      unit(r, d.clone()),
      1,
    )
    if (!span || span[1] <= 0 || span[0] > 1) return
    const lo = Math.max(0, span[0]),
      hi = Math.min(1, span[1])
    if (span[0] >= 0) entries.push({ g: r.g, t: lo })
    if (span[1] > 1) inside = r.g
    let local = start
      .clone()
      .divideScalar(LY)
      .add(sys.local)
      .add(region(sys.g).origin.sub(r.origin))
    function test(o) {
      if (o.id === sys.id) return
      const hit = interval(local.clone().sub(o.local), d, 1.25)
      if (hit && hit[0] >= lo && hit[0] <= hi)
        crossed.push({ id: o.id, t: hit[0] })
    }
    if (r.g === '0,0,0') test(cached(SOL))
    let cell = local.clone().addScaledVector(d, lo).divideScalar(6).round()
    const axes = ['x', 'y', 'z']
    for (let i = 0; i < 6000; i++) {
      test(cached(r.g + '/' + key(cell)))
      let t = Infinity,
        k
      for (const j of axes) {
        if (!d[j]) continue
        const n = ((cell[j] + 0.5 * Math.sign(d[j])) * 6 - local[j]) / d[j]
        if (n < t) {
          t = n
          k = j
        }
      }
      if (t > hi) break
      cell[k] += Math.sign(d[k])
    }
  }
  // Normal flight is far shorter than one galaxy cell per tick.
  if (d.length() < GAP * 0.25) visit(region(key(centre)))
  else around(centre, (v) => visit(region(key(v))))
  return {
    inside,
    entries: entries.sort((a, b) => a.t - b.t),
    crossed: crossed.sort((a, b) => a.t - b.t),
  }
}
export function contacts(sys, pos) {
  const list = [],
    c = containing(sys, pos),
    near = universeAt(sys, pos).divideScalar(GAP).round()
  if (c) {
    const center = c.delta.clone().divideScalar(6).round(),
      seen = new Set([sys.id])
    function star(a) {
      if (
        seen.has(a.id) ||
        unit(c.r, a.local.clone().add(c.r.origin).sub(c.r.center)).lengthSq() >
          1
      )
        return
      seen.add(a.id)
      list.push({
        ...a,
        p: offset(sys, a),
        kind: 'system',
        radius: 0,
        seed: a.id,
      })
    }
    // Distance ordered local point cloud. Stable cells provide real parallax.
    const loc = c.delta
      .clone()
      .sub(V(c.next.core * 6, 0, 0))
      .applyAxisAngle(V(1, 0, 0), -c.r.tilt)
    const arm = Math.sin(
      2 * Math.atan2(loc.x, loc.z) -
        (10 * Math.hypot(loc.x, loc.z)) / c.r.radius,
    )
    const reach =
      c.r.kind === 'Dwarf' ||
      Math.abs(loc.y) > (c.r.radius / c.r.flat) * 0.7 ||
      (c.r.kind === 'Spiral' && arm < -0.2)
        ? 3
        : 4
    for (let i = -reach; i <= reach; i++)
      for (let j = -reach; j <= reach; j++)
        for (let k = -reach; k <= reach; k++) {
          let v = center.clone().add(V(i, j, k))
          if (i * i + j * j + k * k <= reach * reach + 3)
            star(cached(c.g + '/' + key(v)))
        }
    star(cached(c.g + '/' + c.next.core + ',0,0'))
    if (c.g === '0,0,0' && c.delta.length() < 40) {
      star(cached(SOL))
      star(cached(HOME))
    }
  }
  around(near, (v) => {
    const r = region(key(v))
    list.push({
      g: r.g,
      id: r.g + '/0,0,0',
      name: r.name,
      p: centreOffset(sys, r),
      kind: 'galaxy',
      type: r.kind,
      radius: 0,
      volume: r,
      inside: r.g === c?.g,
      seed: 'gal' + r.g,
    })
  })
  return list.sort(
    (a, b) => a.p.distanceToSquared(pos) - b.p.distanceToSquared(pos),
  )
}
export function range(km) {
  let d = Math.abs(km)
  return d >= LY * 1e5
    ? (km / LY / 1e6).toFixed(3) + ' Mly'
    : d >= LY * 0.01
      ? (km / LY).toFixed(3) + ' ly'
      : d >= AU * 0.02
        ? (km / AU).toFixed(3) + ' AU'
        : d >= 10000
          ? (km / 1000).toFixed(1) + 'k km'
          : d >= 1
            ? km.toFixed(1) + ' km'
            : Math.round(km * 1000) + ' m'
}
export const gears = [
  ['Dock', 0.03],
  ['Air', 0.35],
  ['Orbit', 15],
  ['Pulse', 600],
  ['Solar', 45000],
  ['FTL', 3e6],
  ['Helios', 1.2e8],
  ['Stellar', LY],
  ['Cluster', LY * 5],
  ['Driftway', LY * 25],
  ['Reach', LY * 100],
  ['Deep', LY * 700],
  ['Void', LY * 5000],
  ['Cosmic', LY * 52000],
]
export function velocity(v) {
  return v < 1
    ? [Math.round(v * 1000), 'M/S']
    : v < 1e3
      ? [Math.round(v), 'KM/S']
      : v < 1e6
        ? [Math.round(v / 1000), 'K KM/S']
        : v < LY * 0.001
          ? [(v / 1e6).toPrecision(2), 'M KM/S']
          : v < LY * 1e3
            ? [+(v / LY).toPrecision(2), 'LY/S']
            : [+(v / LY / 1000).toFixed(1), 'KLY/S']
}
// Curated readings in each procedural galaxy. Their IDs also work in free flight.
export function signals(g) {
  const c = Math.round(region(g).radius * 0.065)
  return [
    [c + ',0,0', 'Galactic nucleus'],
    ['1,0,0', 'Black hole'],
    ['0,0,-1', 'Pulsar'],
    ['1,1,0', 'Magnetar'],
    ['-1,0,1', 'Neutron star'],
    ['2,0,-1', 'Quasar'],
    ['-2,0,1', 'Blazar'],
    ['2,0,1', 'Supermassive black hole'],
    ['1,0,2', 'Hypergiant'],
    ['-1,1,0', 'Red supergiant'],
    ['2,-1,0', 'Emission nebula'],
    ['-1,0,-2', 'Planetary nebula'],
    ['0,1,-2', 'Globular cluster'],
    ['0,-1,2', 'Open cluster'],
    ['0,0,0', g === '0,0,0' ? 'Aurelia' : 'Local anchor'],
    ...(g === '0,0,0' ? [['sol', 'Sol']] : []),
  ].map(([cell, label]) => ({ id: g + '/' + cell, label }))
}
