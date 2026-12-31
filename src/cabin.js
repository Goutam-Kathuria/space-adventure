import { V, clamp } from './universe'
export const inside = (returning = false) => ({
  x: 0,
  z: returning ? -2.45 : 2.38,
  yaw: returning ? Math.PI : 0,
  pitch: -0.05,
  walk: 0,
})
export function stationAt(c) {
  if (c.z < -1.9 && Math.abs(c.x) < 1.35) return 'Airlock'
  if (c.z > 1.86 && Math.abs(c.x) < 1.3) return 'Helm'
  if (Math.abs(c.x) > 1.1 && Math.abs(c.z) < 1.8)
    return c.x < 0 ? 'Locker' : 'Refill'
  return ''
}
export function walk(c, key, az, dt) {
  c.yaw += dt * 1.9 * (key('ArrowLeft') - key('ArrowRight'))
  c.pitch = clamp(
    c.pitch + dt * 1.5 * (key('ArrowUp') - key('ArrowDown')),
    -1.2,
    1.2,
  )
  const v = V(
    key('KeyD') - key(az ? 'KeyQ' : 'KeyA'),
    0,
    key('KeyS') - key(az ? 'KeyZ' : 'KeyW'),
  )
    .normalize()
    .applyAxisAngle(V(0, 1, 0), c.yaw)
  const step = dt * (key('ShiftLeft') ? 4 : 2.55)
  c.z = clamp(c.z + v.z * step, -3.05, 2.82)
  c.x = clamp(c.x + v.x * step, -1.91, 1.91)
  c.walk += v.length() * step * 4.5
}
