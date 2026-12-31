import { V, clamp } from './universe'
import { LY, gears, boundary } from './atlas'
import { entryLimit } from './physics'

const solid = (o) =>
  o.star ||
  o.gas ||
  o.land ||
  o.kind === 'station' ||
  o.kind === 'comet' ||
  o.kind === 'gate'
export function standOff(o) {
  if (o.kind === 'system') return 0
  if (o.kind === 'station') return 0.08
  if (o.kind === 'ring') return 0.05
  if (o.kind === 'site') return 4
  if (o.hole) return Math.max(300, o.radius * 3.6)
  if (o.star) return Math.max(100, Math.sqrt(o.radius * 12500))
  if (o.gas) return Math.max(o.atmo + 55, Math.sqrt(o.radius * 900))
  if (o.land)
    return Math.max(
      50,
      (o.atmo || 0) + 50,
      Math.min(650, Math.sqrt(o.radius * 55)),
    )
  return o.kind === 'belt' ? 0.2 : Math.max(1, o.radius * 0.6)
}
// Move on a tangent around intervening bodies, including when departing a low orbit.
export function course(sys, p, goal) {
  let dir = goal.p.clone().sub(p),
    distance = dir.length()
  dir.normalize()
  let left = distance - goal.radius - standOff(goal)
  if (goal.kind === 'galaxy') {
    const edge = boundary(sys, p, dir, goal.volume)
    left = Number.isFinite(edge) ? edge + LY * 0.04 : distance
  }
  let avoid = null,
    first = distance
  for (const o of sys.bodies) {
    if (
      !solid(o) ||
      o === goal ||
      o.seed === goal.seed ||
      (goal.kind === 'site' && o.seed === goal.seed.split('~')[0])
    )
      continue
    let to = o.p.clone().sub(p),
      d = to.length(),
      a = to.dot(dir)
    const r =
      o.radius + Math.max(0.03, Math.min(standOff(o) * 0.65, o.radius * 0.4))
    if (a <= 0 || a >= first || to.clone().cross(dir).length() >= r) continue
    first = a
    avoid = { o, to, d, r }
  }
  if (avoid) {
    const { o, to, d, r } = avoid
    const out = to.normalize().negate(),
      side = dir.clone().addScaledVector(out, -dir.dot(out))
    if (side.lengthSq() < 1e-9)
      side.crossVectors(out, Math.abs(out.y) < 0.9 ? V(0, 1, 0) : V(1, 0, 0))
    const sin = clamp((r / Math.max(0.001, d)) * 1.12)
    dir
      .copy(side.normalize())
      .multiplyScalar(sin)
      .addScaledVector(out, d < r * 1.12 ? 0.42 : -Math.sqrt(1 - sin * sin))
      .normalize()
    return {
      dir,
      left,
      phase: 'Routing around ' + o.name,
      max: Math.min(left, Math.max(0.1, d * 0.44)),
    }
  }
  return { dir, left, phase: 'Cruise', max: left }
}
export function cruiseSpeed(left, goal) {
  const cap =
    goal.kind === 'galaxy'
      ? gears.at(-1)[1]
      : goal.kind === 'system'
        ? left > LY * 3000
          ? gears.at(-1)[1]
          : LY * 100
        : goal.star
          ? LY * 2
          : 1.2e8
  return Math.min(cap, Math.max(0.002, left * 1.4))
}
// Cap the actual velocity as well as requested thrust. Outbound flight recovers speed
// with altitude. Far from a body only an intersecting approach is restricted.
export function protect(bodies, p, v, fast) {
  const speed = v.length()
  if (!speed) return null
  const dir = v.clone().normalize()
  let cap = speed,
    body = null
  for (const o of bodies) {
    if (!solid(o)) continue
    const r = o.radius,
      to = o.p.clone().sub(p),
      d = to.length(),
      h = d - r,
      near = Math.max(r * 0.35, o.atmo || 0, o.kind === 'station' ? 2 : 50),
      closing = to.dot(dir),
      hit = closing > 0 && to.cross(dir).length() <= r + near
    if (!hit && h > near * 8) continue
    const orbital = Math.sqrt((6.6743e-20 * o.mass) / Math.max(d, r, 0.001))
    let base = o.star
      ? Math.max(15, r * 0.006, orbital * 1.3)
      : o.gas
        ? Math.max(22, r * 0.018, orbital * 1.2)
        : o.land
          ? Math.max(5, orbital * 1.35)
          : o.kind === 'station'
            ? 0.025
            : o.kind === 'gate'
              ? 12
              : 0.8
    let limit = base + Math.max(0, h) * (hit ? 1.35 : 3.2)
    if (o.gas && h < 0) limit = Math.max(200, r * 0.055)
    if (o.star && !o.hole && h < r * 0.3) limit = Math.max(15, r * 0.07)
    if (o.land && closing > d * 0.25 && h < Math.max(70, o.atmo || 0) + 100)
      limit = Math.min(
        limit,
        entryLimit(h, fast) + Math.max(0, h - Math.max(45, o.atmo || 0)) * 1.15,
      )
    if (limit < cap) {
      cap = limit
      body = o
    }
  }
  if (body) v.setLength(cap)
  return body
}
export function breathable(b, a, wet) {
  return !!(
    b &&
    (b.earth || b.air === 'N₂ / O₂' || b.air === 'O₂ / H₂O') &&
    !wet &&
    a.pressure >= 0.55 &&
    a.pressure <= 1.55 &&
    a.temp >= -35 &&
    a.temp <= 52 &&
    a.rad < 0.35
  )
}
