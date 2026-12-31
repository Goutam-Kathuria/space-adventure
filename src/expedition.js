import { overlook, vista } from './vistas'
import * as T from 'three'
import { V, rng } from './universe'
import { standOff } from './flight'
export const campable = (b) =>
  b.land && b.type !== 4 && b.temp < 95 && b.temp > -245 && (b.bar ?? 0) < 4
export const settled = (b) =>
  campable(b) && !!b.civ && (b.earth || rng('settlement' + b.seed)() < 0.42)
export const hasVault = (b) =>
  campable(b) && (b.earth || rng('vault' + b.seed)() < 0.18)
export function strata(b) {
  if (b.hole) return ['Lensing arc', 'Accretion flux', 'Tidal field']
  if (b.star)
    return [
      'Stellar wind',
      'Coronal ions',
      'Photospheric spectrum',
      'Plasma convection',
      'Core neutrinos',
    ]
  if (b.gas)
    return [
      'High haze',
      'Cloud droplets',
      b.acid ? 'Sulfuric acid spray' : 'Deep fluid',
      b.acid
        ? 'Acid ocean'
        : b.type === 7 || b.type === 10
          ? 'Ionic mantle'
          : 'Metallic hydrogen',
      'Core density',
    ]
  if (!b.land) return []
  if (b.type === 4)
    return [
      'Basalt powder',
      'Sulfur crust',
      'Volcanic glass',
      'Ash sediment',
      'Thermal gradient',
    ]
  if (b.type === 2)
    return [
      'Frost deposit',
      'Ice core',
      'Surface salts',
      'Brine residue',
      'Ice temperature',
    ]
  if (b.type === 8)
    return [
      'Windblown dust',
      'Sandstone',
      'Oxide grains',
      'Dune sediment',
      'Ground temperature',
    ]
  if ([0, 3, 9].includes(b.type))
    return [
      'Topsoil',
      'Bedrock core',
      'Pollen trap',
      'Sediment',
      'Air composition',
    ]
  return [
    'Regolith',
    'Bedrock core',
    'Impact dust',
    'Mineral grains',
    'Surface temperature',
  ]
}
export function samples(group, b, s, land, structures) {
  const rand = rng('field' + s.anchor.key),
    sites = []
  for (const [i, kind] of strata(b).entries()) {
    const key = b.seed + ':' + i
    const site = overlook(b, land, structures, rand, i, sites)
    if (!site) continue
    const place = vista(group, b, land, structures, site, i, key)
    const water = site.wet,
      ice = site.frozen
    const medium = water
      ? [
          'Water column',
          'Dissolved salts',
          'Plankton filtrate',
          'Suspended silt',
          'Water temperature',
        ][i]
      : ice
        ? [
            'Ice shavings',
            'Ice core',
            'Trapped dust',
            'Salt residue',
            'Ice temperature',
          ][i]
        : kind
    const tool = water
      ? 'Filter water'
      : /air|pollen/i.test(medium)
        ? 'Trap particles'
        : /temperature|thermal/i.test(medium)
          ? 'Read thermistor'
          : /core|basalt|glass|crust|rock/i.test(medium)
            ? 'Drill core'
            : 'Scoop sediment'
    sites.push({
      key,
      name: medium,
      place,
      tool,
      water,
      p: V(site.x, site.y + 0.14, site.z),
      index: i,
      ground: !water && !/Trap/.test(tool),
    })
  }
  return sites
}
export function nearestSample(g, pos, s, unlimited = false, follow = true) {
  if (!g) return null
  const pin = follow && s.anchor?.key === s.beacon?.patch && s.beacon?.key
  if (pin && !s.samples[pin]) {
    const pinned = g.samples.find((n) => n.key === pin)
    if (pinned) return pinned
  }
  let best = null,
    r = unlimited ? Infinity : s.surveyBoost ? 330 : 215
  for (const n of g.samples) {
    const d = pos.distanceTo(n.p)
    if (!s.samples[n.key] && d < r) {
      r = d
      best = n
    }
  }
  return best
}
export function probe(b, h, s) {
  if (!b || !(b.star || b.gas)) return null
  let span = standOff(b)
  const bounds = b.hole
    ? [span * 1.22, span * 0.55, span * 0.11, 0]
    : b.gas
      ? [
          span * 1.3,
          b.atmo * 0.42,
          -b.atmo * 0.18,
          -b.radius * 0.16,
          -b.radius * 0.75,
          -b.radius * 1.01,
        ]
      : [
          span * 1.3,
          span * 0.38,
          0,
          -b.radius * 0.12,
          -b.radius * 0.72,
          -b.radius * 1.01,
        ]
  if (h > span * 1.6) return null
  const rows = strata(b)
    .map((name, i) => ({
      key: b.seed + ':' + i,
      name,
      min: bounds[i + 1],
      max: bounds[i],
      tool: 'Integrate spectrum',
    }))
    .filter((r) => !s.samples[r.key])
  rows.sort(
    (a, b) =>
      Math.max(0, a.min - h, h - a.max) - Math.max(0, b.min - h, h - b.max),
  )
  const x = rows[0]
  if (!x) return null
  x.ready = h >= x.min && h <= x.max
  const k = h > x.max ? x.max : x.min
  x.hint = x.ready
    ? 'Hold 2  /  Record'
    : (h > x.max ? 'Descend to ' : 'Rise to ') +
      Math.abs(k).toLocaleString('en-US', { maximumFractionDigits: 1 }) +
      ' km ' +
      (k < 0 ? 'depth' : 'alt.')
  return x
}
export function fieldReport(s, body, key, name) {
  if (s.samples[key]) return
  s.samples[key] = { body: body.name, name, time: s.time, site: s.anchor?.key }
  const complete = strata(body).every((a, i) => s.samples[body.seed + ':' + i])
  const pay =
    (complete ? 38 : 0) + (body.star ? 28 : body.gas ? 19 : body.earth ? 9 : 14)
  s.cargo.credits += pay
  s.cargo.data++
  s.research++
  if (complete) {
    s.reputation += 2
    s.cargo.crystal++
  }
  return (
    name +
    ' • +1 data  +' +
    pay +
    ' CR' +
    (complete ? ' • Survey complete' : '')
  )
}
