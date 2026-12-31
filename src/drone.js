import * as T from 'three'
import { V, clamp } from './universe'
import { nearestSample } from './expedition'
export function scout(s, origin) {
  const pos = origin.clone(),
    q = new T.Quaternion()
  let yaw = s.yaw,
    pitch = -0.34
  pos.y += 5
  function turn(a, b) {
    yaw += a
    pitch = clamp(pitch + b, -1.55, 1.55)
  }
  function fly(dt, ground, key) {
    const az = s.settings.layout
    turn(
      (key('ArrowLeft') - key('ArrowRight')) * dt * 1.6,
      (key('ArrowUp') - key('ArrowDown')) * dt * 1.5,
    )
    q.setFromEuler(new T.Euler(pitch, yaw, 0, 'YXZ'))
    const step = V(
      key('KeyD') - key(az ? 'KeyQ' : 'KeyA'),
      0,
      key('KeyS') - key(az ? 'KeyZ' : 'KeyW'),
    ).applyQuaternion(q)
    step.y += key('Space') - Math.max(key('ControlLeft'), key('ControlRight'))
    const speed = key('ShiftLeft') ? 90 : 26
    pos.addScaledVector(step.clampLength(0, 1), dt * speed)
    const offset = pos.clone().sub(origin).clampLength(0, 1650)
    pos.copy(origin).add(offset)
    const floor = Math.max(
      ground.height(pos.x, pos.z),
      ground.water(pos.x, pos.z),
    )
    pos.y = clamp(pos.y, floor + 3.2, floor + 350)
    for (const c of ground.obstacles(pos))
      if (
        Math.hypot(c.x - pos.x, c.z - pos.z) <
        (c.box ? Math.hypot(...c.box) : c.r) + 0.5
      )
        pos.y = Math.max(pos.y, c.h + 0.55)
  }
  function paint(ground, cam, hidden) {
    const info = document.getElementById('scout')
    info.hidden = hidden
    if (hidden) return
    const here = nearestSample(ground, pos, s, false, false)
    const msg = here
      ? (here.p.distanceTo(pos) < 12 ? here.name : 'Unresolved trace') +
        '   ·   ' +
        Math.max(10, Math.round(here.p.distanceTo(pos) / 20) * 20) +
        ' m  /  ' +
        (here.key === s.beacon?.key ? 'R unpin' : 'R mark')
      : 'No nearby signal'
    info.textContent =
      'SURVEY DRONE   /   ' +
      Math.round(pos.distanceTo(origin)) +
      ' m   ·   ' +
      msg +
      '   /   5 return   ·   V photo'
  }
  return { pos, q, fly, paint, turn }
}
