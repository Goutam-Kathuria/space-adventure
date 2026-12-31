import { clamp, rng } from './universe'

const types = {
  Clear: [0, 1, 0],
  Clouds: [0.28, 5, 0],
  Rain: [0.56, 9, 1],
  Windstorm: [0.82, 31, 0],
  Thunderstorm: [1, 37, 1],
  Hail: [0.92, 22, 1],
  'Local dust': [0.54, 19, 0],
  'Regional dust': [0.98, 43, 0],
  Hyperstorm: [1, 92, 1],
  Sandblast: [1, 105, 0],
  Vacuum: [0, 0, 0],
  'Cloud deck': [0.5, 120, 0],
  Vortex: [1, 315, 1],
}
const mild = [
  'Clear',
  'Clouds',
  'Rain',
  'Windstorm',
  'Thunderstorm',
  'Hail',
  'Clouds',
  'Clear',
]
const dry = ['Clear', 'Local dust', 'Clear', 'Regional dust', 'Local dust']
export function climate(b, x, z, t) {
  const violent =
    !b.earth &&
    b.atmo &&
    !b.gas &&
    (b.type === 3 ||
      b.type === 4 ||
      b.type === 8 ||
      b.type === 12 ||
      rng('squall' + b.seed)() < 0.3)
  const cycle = !b.atmo
    ? ['Vacuum']
    : b.gas
      ? ['Cloud deck', 'Vortex']
      : b.type === 0 || b.type === 3
        ? violent
          ? [...mild, 'Clear', 'Clouds', 'Clear', 'Hyperstorm', 'Clear']
          : mild
        : violent
          ? [...dry, 'Clear', 'Clear', 'Local dust', 'Sandblast', 'Clear']
          : dry
  const shift = b.earth ? 0 : rng('front' + b.seed)() * cycle.length
  const a =
    t / 155 + shift + Math.sin(x / 2400) * 0.66 + Math.sin(z / 1300) * 0.4
  const step = Math.floor(a),
    p = clamp((a - step - 0.5) * 2),
    w = p * p * (3 - 2 * p)
  const at = (i) => cycle[((i % cycle.length) + cycle.length) % cycle.length]
  const from = at(step),
    next = at(step + 1),
    name = w > 0.5 ? next : from
  const [storm, wind, rain] = types[from].map(
    (v, i) => v + (types[next][i] - v) * w,
  )
  return {
    name,
    extreme: clamp((wind - 50) / 42),
    storm,
    wind: wind * (0.84 + 0.16 * Math.sin(t * 0.51 + x * 0.002)),
    rain,
    forecast: w > 0.5 ? at(step + 2) : next,
    flash:
      name === 'Thunderstorm'
        ? Math.pow(Math.max(0, Math.sin(t * 2.3)), 100)
        : 0,
  }
}
export function tides(b, bodies) {
  if (b.surge) return 52
  let gradient = 0
  for (const other of bodies)
    if (other !== b && other.mass > 1e20) {
      const d = b.p.distanceTo(other.p)
      gradient = Math.max(
        gradient,
        (2 * 6.6743e-20 * other.mass * b.radius * 1000) / d ** 3,
      )
    }
  if (b.type !== 3) return 0
  if (
    gradient > 0.002 ||
    bodies.some((o) => o.hole && b.p.distanceTo(o.p) < 1e8)
  )
    return Math.min(38, 15 + gradient * 90)
  return rng('swell' + b.seed)() < 0.35 ? 12 : 0
}
