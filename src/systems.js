import { clamp } from './universe'
import { axis } from './physics'

// A fictional field absorbs short transients. Persistent exposure transfers heat
// to the radiators and stress to the pressure hull. Times are ship seconds.
export function stress(s, b, h, p, air, dt, damage) {
  const depth = clamp(-h / b.radius),
    cooling = s.radiators ? 0.34 : 1
  let heat = 0,
    load = 0,
    cause = '',
    warning = ''
  if (b.hole) {
    const r = 1 + h / b.radius,
      z = Math.abs(p.clone().sub(b.p).dot(axis)) / b.radius
    const disk =
      r > 1.58 && r < 11 ? Math.exp(-z / (0.068 * r)) * clamp((11 - r) / 4) : 0
    air.rad = disk * 9 + 1.1 / Math.max(1, r * r)
    heat = disk * 12
    load = disk * (s.radiators ? 0.55 : 2.4)
    if (disk > 0.1) warning = cause = 'Accretion radiation'
  } else if (b.gas && h < b.atmo) {
    const stress = clamp(
      (Math.log10(1 + air.pressure) - (s.bulkhead ? 4.65 : 2.65)) / 1.9,
    )
    heat = depth * 13
    load = stress * (s.bulkhead ? 1.4 : 4.2)
    if (stress > 0.12) warning = cause = 'Atmospheric compression'
    if (b.acid && depth > 0.016) {
      load += s.bulkhead ? 0.45 : 2.4
      warning = cause = 'Acid corrosion'
    }
  } else if (b.star) {
    const flux = clamp(air.rad / 1.15, 0, 5)
    heat = flux * 4.8 + depth * 11
    if (flux > 0.7) warning = 'Stellar flux'
    if (flux > 2) {
      load = (flux - 2) * (s.radiators ? 1 : 4)
      cause = 'Radiation overload'
    }
  } else if (b.land && air.pressure > 35) {
    load = clamp((air.pressure - (s.bulkhead ? 125 : 42)) / 35) * 3.2
    if (load) warning = cause = 'Atmospheric compression'
  }
  s.heat = clamp(s.heat + dt * (heat * cooling - 1.65), 0, 120)
  if (s.heat > 80) {
    load += (s.heat - 80) * 0.106
    warning = cause = 'Thermal overload'
  }
  air.hazard = warning
  if (load) damage(load * dt, cause)
}
export function depthStress(s, air, dt, walking, damage) {
  const rating = walking
    ? s.suited
      ? 14 + s.up.suit * 14
      : 4
    : s.bulkhead
      ? 95
      : 36
  air.limit = rating
  const over = air.pressure - rating
  if (over > 0) {
    air.hazard = 'Depth limit • ascend'
    damage(
      dt * Math.min(21, over * (walking ? 0.38 : 0.24)),
      'Hydrostatic pressure',
    )
  }
}
export function failure(reason, sound) {
  const type = /horizon|tidal/i.test(reason)
    ? 'gravity'
    : /drown|hydrostatic/i.test(reason)
      ? 'water'
      : /thermal|heat|lava|plasma/i.test(reason)
        ? 'heat'
        : /cold/i.test(reason)
          ? 'ice'
          : /oxygen|air|breath/i.test(reason)
            ? 'air'
            : /radiation/i.test(reason)
              ? 'radiation'
              : 'impact'
  const pane = document.getElementById('fatal')
  pane.dataset.cause = type
  pane.hidden = false
  document.getElementById('reason').textContent = reason
  document.getElementById('fallout').textContent = {
    gravity: 'Telemetry redshifted beyond receiver limits',
    heat: 'Cooling circuit exhausted',
    water: 'Life support offline',
    ice: 'Environmental seal lost',
    air: 'Oxygen saturation critical',
    radiation: 'Electronics offline',
    impact: 'Emergency locator deployed',
  }[type]
  sound.failure(type)
}
export const localGears = [
  ['Dock', 12],
  ['Survey', 30],
  ['Cruise', 68],
]
