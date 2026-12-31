import * as T from 'three'
import { V, clamp, rng } from './universe'
export const up = V(0, 1, 0),
  axis = V(-0.315, 0.93, 0.183).normalize()
export const frameFor = (n) => new T.Quaternion().setFromUnitVectors(up, n)
export function patch(b, normal, known) {
  // Tangent tiles are anchored on the sphere, saved and reused on subsequent descents.
  let R = b.radius * 1000
  let a = known.find((x) => V().fromArray(x.n).distanceTo(normal) * R < 1700)
  if (!a) {
    a = {
      n: normal.toArray(),
      key:
        b.seed +
        '@' +
        normal
          .toArray()
          .map((v) => v.toFixed(8))
          .join(','),
    }
    known.push(a)
  }
  return a
}
export function environment(b, alt, v, time) {
  let star = !!b.star,
    r = b.radius,
    k = Math.max(0.0001, (r + alt) / r),
    g = (b.grav * 9.81) / k ** 2
  let air =
    b.atmo && !star && alt < b.atmo && ['world', 'moon'].includes(b.kind)
  let pressure = air
    ? (b.bar ?? 1) * Math.exp(clamp(-alt / (b.atmo * 0.088), -15, 12))
    : 0
  let temp = star
    ? b.hole
      ? -268
      : Math.min(4e6, (b.temp + 273) / Math.sqrt(2 * k) - 273)
    : b.temp -
      Math.min(85, Math.max(0, alt) * 3) +
      Math.max(0, -alt) * (b.type === 7 ? 0.44 : 0.95)
  let beam = ['Pulsar', 'Magnetar'].includes(b.star)
    ? Math.sin(time * 5 + b.phase) > 0.77
      ? 120
      : 8
    : 1
  let rad =
    star && !b.hole
      ? (beam *
          (1 + 7 * (b.flare || 0)) *
          Math.min(110, (b.temp / 5500) ** 2)) /
        k ** 2
      : 0
  let wind = air
    ? Math.min(1, pressure) *
      Math.sin(time * 0.7 + b.phase) *
      (b.gas ? (b.type === 7 ? 340 : 165) : 4)
    : 0
  return {
    pressure,
    temp,
    rad,
    wind,
    g,
    heat: pressure
      ? Math.sqrt(pressure) * v ** 3 * (b.gas ? 0.0018 : 0.012)
      : 0,
  }
}
export function sweep(start, end, c, r) {
  let step = end.clone().sub(start),
    off = start.clone().sub(c),
    l = step.lengthSq(),
    a = off.dot(step),
    b = off.lengthSq() - r * r
  if (a >= 0 || l === 0) return null
  if (b <= 0) return 0
  // Use the closest point to avoid cancellation on interstellar sweeps.
  let t = -a / l,
    miss = off.addScaledVector(step, t).lengthSq()
  if (miss > r * r) return null
  let hit = t - Math.sqrt((r * r - miss) / l)
  return hit > 1 ? null : Math.max(0, hit)
}
export function collide(pos, vel, from, obstacles, player, damage) {
  let width = player ? 0.38 : 2.25,
    top = player ? 0.08 : 1.05,
    bottom = player ? 1.72 : 1.5
  for (let c of obstacles) {
    if (pos.y - bottom > c.h || pos.y + top < c.low) continue
    let d = V(pos.x - c.x, 0, pos.z - c.z),
      r = c.r + width
    if (c.box) {
      d.x -= clamp(d.x, -c.box[0], c.box[0])
      d.z -= clamp(d.z, -c.box[1], c.box[1])
    }
    let len = d.length()
    if (len >= r) continue
    if (len < 0.0001) {
      // A restored craft can overlap a newly streamed wall. Allow vertical
      // lift from an existing overlap, without admitting horizontal travel.
      const lift =
        !player &&
        pos.y > from.y &&
        from.y + top >= c.low &&
        from.y - bottom <= c.h &&
        Math.abs(from.x - c.x) <= (c.box?.[0] || 0) + 0.0001 &&
        Math.abs(from.z - c.z) <= (c.box?.[1] || 0) + 0.0001
      pos.set(from.x, lift ? pos.y : from.y, from.z)
      vel.set(0, lift ? vel.y : 0, 0)
      continue
    }
    d.normalize()
    pos.addScaledVector(d, r - len + 0.0001)
    let impact = -vel.dot(d)
    if (impact > 0) {
      vel.addScaledVector(d, impact)
      if (impact > (player ? 12 : 9)) damage((impact - 7) * 4, 'Collision')
    }
  }
}
export function ringPoint(b) {
  return b.p.clone().add(
    V(1, 0, 0)
      .cross(axis)
      .normalize()
      .multiplyScalar(b.radius * 1.58),
  )
}
// Reconstruct sparse near-field ring chunks in the local co-orbiting frame.
export const ringOmega = (b, r) =>
  Math.sqrt((6.6743e-20 * b.mass) / ((b.radius * Math.round(r * 20)) / 20) ** 3)
export function debris(b, pos, t, harvest) {
  const belt = b.kind === 'belt'
  if (!belt && !b.rings) return []
  const rel = pos.clone().sub(b.p),
    h = rel.dot(axis),
    r = rel.length() / b.radius
  if (
    belt
      ? rel.length() > 110
      : Math.abs(h) > 9 ||
        r < 1.21 ||
        r > 2.16 ||
        (r > 1.797 && r < 1.855) ||
        (r > 2.02 && r < 2.04)
  )
    return []
  let Q = frameFor(axis),
    local = rel.applyQuaternion(Q.clone().invert()).multiplyScalar(1000)
  let rot = belt ? 0 : ringOmega(b, r) * t
  local.applyAxisAngle(up, -rot)
  let cell = belt ? 110 : 65,
    center = local.clone().divideScalar(cell).floor(),
    list = []
  for (let i = -3; i <= 3; i++)
    for (let j = belt ? -2 : 0; j <= (belt ? 2 : 0); j++)
      for (let k = -3; k <= 3; k++) {
        let ix = center.x + i,
          iz = center.z + k,
          iy = belt ? center.y + j : 0
        let id = b.seed + '~' + [ix, iy, iz].join(','),
          random = rng(id)
        for (let n = 0; n < (belt ? 2 : 7); n++) {
          let point = V(
            (ix + random()) * cell,
            belt ? (iy + random()) * cell : (random() - 0.5) * 43,
            (iz + random()) * cell,
          )
          let radius = 0.13 + random() ** 5 * (belt ? 17 : 5.5),
            node = id + '_' + n
          if (harvest[node]) continue
          let d = point.sub(local).applyAxisAngle(up, rot).applyQuaternion(Q)
          list.push({ id: node, pos: d, r: radius })
        }
      }
  if (!belt) {
    // Two co-rotating populations overlap the interactive ice fragments.
    if (Math.abs(h) > 0.68) list.length = 0
    for (const span of [310, 1920]) {
      const cx = Math.floor(local.x / span),
        cz = Math.floor(local.z / span)
      for (let i = cx - 4; i <= cx + 4; i++)
        for (let k = cz - 4; k <= cz + 4; k++) {
          const id = b.seed + '~ice' + span + '/' + i + '/' + k + '/'
          const rand = rng(id)
          for (let j = 0; j < 10; j++) {
            const pt = V(
              (i + rand()) * span,
              (rand() - 0.5) * (span === 310 ? 83 : 186),
              (k + rand()) * span,
            )
            const radius = span * (0.0018 + 0.011 * rand() ** 6)
            const point = pt
              .sub(local)
              .applyAxisAngle(up, rot)
              .applyQuaternion(Q)
            if (!harvest[id + j])
              list.push({ id: id + j, pos: point, r: radius })
          }
        }
    }
  }
  return list
}

// Kilometres, seconds, kilograms throughout the orbital frame.
export function source(sys, p) {
  let best = sys.primary,
    peak = 0
  for (const b of sys.bodies) {
    if (!b.star && !b.gas && !b.land) continue
    const strength =
      b.mass / Math.max(p.distanceToSquared(b.p), b.radius * b.radius)
    if (strength > peak) {
      peak = strength
      best = b
    }
  }
  return best
}
export function orbitalVelocity(b) {
  const v = V()
  for (; b; b = b.host)
    v.add(
      up
        .clone()
        .cross(b.p.clone().sub(b.host?.p || b.base.clone().sub(b.offset)))
        .multiplyScalar(b.omega),
    )
  return v
}
export function acceleration(p, b) {
  const d = b.p.clone().sub(p),
    r = Math.max(d.length(), b.radius)
  return d.multiplyScalar((6.6743e-20 * b.mass) / r ** 3)
}
export function integrate(p, v, b, dt) {
  // Velocity Verlet. The second kick is only applied on a free step.
  v.addScaledVector(acceleration(p, b), 0.5 * dt)
  const end = p.clone().addScaledVector(v, dt)
  v.addScaledVector(acceleration(end, b), 0.5 * dt)
  return end
}
export function motion(p, v, b) {
  let r = p.clone().sub(b.p),
    d = r.length(),
    mu = 6.6743e-20 * b.mass,
    radial = v.dot(r.normalize()),
    tangent = Math.sqrt(Math.max(0, v.lengthSq() - radial ** 2)),
    h = d * tangent,
    E = 0.5 * v.lengthSq() - mu / Math.max(1, d),
    peri =
      (h * h) /
      (mu * (1 + Math.sqrt(Math.max(0, 1 + (2 * E * h * h) / (mu * mu)))))
  return {
    radial,
    tangent,
    g: acceleration(p, b).length() * 1000,
    state:
      peri < b.radius && (radial < 0 || E < 0)
        ? 'IMPACT'
        : E < 0
          ? 'ORBIT'
          : 'ESCAPE',
  }
}
export function entryLimit(alt, fast) {
  const h = Math.max(0, alt)
  return Math.min(
    fast ? 22 : 4,
    0.09 + Math.sqrt(h) * (fast ? 2.5 : 0.73),
    0.16 + h * (fast ? 1.25 : 0.64),
  )
}
