import { nearestSample, probe, fieldReport, strata } from './expedition'
import { V, clamp } from './universe'

// No global waypoint queue. The receiver only knows the closest local trace.
export function sampler(s, sound, toast, save) {
  let active = null,
    signal = '',
    sweepUntil = 0,
    line = '',
    progress = 0,
    ignore = false
  function reset() {
    active = null
    signal = ''
    line = ''
    progress = 0
    ignore = false
    sweepUntil = 0
  }
  function sweep(g, p, forward) {
    const site = nearestSample(g, p, s, true)
    sweepUntil = s.time + 9
    sound.tone(185, 850, 0.39)
    if (!site) return toast('All five field records sealed')
    if (site.p.distanceTo(p) > 8)
      return toast(
        'Survey pulse • follow the bearing until a local signal resolves',
      )
    let contact = p
      .clone()
      .addScaledVector(V(forward.x, 0, forward.z).normalize(), 1.34)
    contact.y = site.water
      ? g.water(contact.x, contact.z) - 0.24
      : g.height(contact.x, contact.z)
    if (site.tool.startsWith('Trap')) contact.y = Math.max(contact.y, p.y - 0.8)
    active = {
      key: site.key,
      phase: 0,
      p: 0,
      contact: contact.toArray(),
      tool: site.tool,
    }
    toast('Instrument calibrated • ' + site.tool + ' • hold 2')
  }
  function seal() {
    if (active?.phase !== 1) return false
    active.seal = true
    return true
  }
  function guide(g, p, b, h, foot, v, down, held, dt, air) {
    line = ''
    progress = 0
    if (!held) ignore = false
    if (!b || s.cabin || (g ? !foot : foot)) {
      active = null
      return
    }
    const n = g ? nearestSample(g, p, s) : probe(b, h, s)
    if (!n || active?.key !== n.key) active = null
    if (g && n && n.key !== signal) {
      sound.tone(820, 1350, 0.18)
      signal = n.key
    }
    if (!n) {
      signal = ''
      if (g) {
        const far = nearestSample(g, p, s, true)
        if (!far) line = 'Survey complete  /  5 of 5'
        else if (s.time < sweepUntil) {
          const d = far.p.clone().sub(p)
          const turn = Math.atan2(-d.x, -d.z) - s.yaw
          const i = Math.round(
            (Math.atan2(Math.sin(turn), Math.cos(turn)) * 4) / Math.PI,
          )
          line =
            'Weak trace  ·  ' +
            [
              'ahead',
              'ahead left',
              'left',
              'behind left',
              'behind',
              'behind right',
              'right',
              'ahead right',
            ][(i + 8) % 8] +
            '  ·  ~' +
            Math.round(d.length() / 100) * 100 +
            ' m'
        } else line = 'R   Pulse for field traces'
      }
      return
    }
    let count = strata(b).filter((_, i) => s.samples[b.seed + ':' + i]).length
    let d = g ? n.p.distanceTo(p) : 0
    const prefix =
      count + 1 + ' / ' + strata(b).length + '   ' + n.name + '   ·   '
    if (g && d > 8) {
      const delta = n.p.clone().sub(p),
        turn = Math.atan2(-delta.x, -delta.z) - s.yaw
      const bearing = [
        'ahead',
        'ahead left',
        'left',
        'behind left',
        'behind',
        'behind right',
        'right',
        'ahead right',
      ][
        (Math.round(
          (Math.atan2(Math.sin(turn), Math.cos(turn)) * 4) / Math.PI,
        ) +
          8) %
          8
      ]
      const category = n.water
        ? 'Aquatic'
        : /pollen|air/i.test(n.name)
          ? 'Airborne'
          : 'Geological'
      line =
        (s.beacon?.key === n.key ? 'PIN   ·   ' : '') +
        (d < 12
          ? prefix + 'Approach within 8 m'
          : category +
            '   /   ' +
            bearing +
            '   ·   ~' +
            Math.round(d / 20) * 20 +
            ' m   ·   ' +
            Math.round(100 / (1 + d / 65)) +
            '% signal')
      active = null
      return
    }
    if (!g && !n.ready) {
      active = null
      return
    }
    if (g && !active) {
      line = prefix + 'R   calibrate sensor'
      return
    }
    if (!active) active = { key: n.key, phase: 0, p: 0 }
    if (
      g &&
      active.contact &&
      Math.hypot(p.x - active.contact[0], p.z - active.contact[2]) > 3.4
    ) {
      active = null
      line = prefix + 'R   redeploy sampler'
      return
    }
    if (active.phase === 1) {
      line = prefix + 'F   seal & archive'
      progress = 1
      if (active.seal) {
        const reading = g
          ? n.place +
            ' · ' +
            n.name +
            ' · ' +
            Math.round(air?.temp ?? b.temp) +
            ' °C · ' +
            Math.round(p.y) +
            ' m'
          : n.name + ' · ' + Math.round(h).toLocaleString('en-US') + ' km'
        if (s.beacon?.key === n.key) s.beacon = null
        toast(fieldReport(s, b, n.key, reading))
        s.samples[n.key].site = g ? s.anchor.key : null
        if (g && s.sys !== '0,0,0/sol' && !s.contracts.surface) {
          s.contracts.surface = true
          s.cargo.credits += 56
          s.reputation += 2
          toast('First extrasolar sample · +56 CR')
        }
        sound.tone(466, 1480, 0.48)
        active = null
        ignore = true
        save()
      }
      return
    }
    const cause = g
      ? d > 5
        ? 'Move within 5 m'
        : n.ground && down > -0.32
          ? 'Look down at the ground'
          : Math.hypot(v.x, v.z) > (n.water ? 5 : 1.8)
            ? 'Stand still'
            : ''
      : !b.hole && v.length() > 1
        ? 'P   hold position'
        : ''
    line = prefix + (cause || 'Hold 2   ' + n.tool)
    if (!cause && held && !ignore) {
      if (!active.p) sound.tone(190, 440, 0.26)
      active.p = clamp(
        active.p + dt / (n.tool.startsWith('Drill') ? 3.6 : 2.25),
      )
      if (active.p === 1) {
        active.phase = 1
        sound.tone(971, 690, 0.23)
      }
    } else active.p = Math.max(0, active.p - dt * 1.35)
    progress = active.p
  }
  return {
    guide,
    reset,
    sweep,
    seal,
    get rig() {
      return active?.contact ? active : null
    },
    get line() {
      return line
    },
    get progress() {
      return progress
    },
    get ready() {
      return active?.phase === 1
    },
  }
}

// A series of local boxes follows the hull, swept wings, nacelles and fins.
const boxes = [
  [0, -0.35, 0, 2.08, 1.9, 5.11],
  [0, -0.85, -6, 1.42, 0.72, 1.37],
]
for (const side of [-1, 1])
  boxes.push(
    [side * 2.55, -0.15, 0.2, 1.14, 1.2, 5.25],
    [side * 4.73, 0.27, 2.22, 1.81, 0.54, 2.36],
  )
export function hullContact(p, old, v, ship, rot, ground, parked) {
  const scale = ground ? 1 : 1000
  if (
    p.distanceToSquared(ship) * scale * scale > 144 &&
    old.distanceToSquared(ship) * scale * scale > 144
  )
    return
  const inv = rot.clone().invert(),
    center = ship.clone()

  const a = old.clone().sub(center).multiplyScalar(scale).applyQuaternion(inv)
  const b = p.clone().sub(center).multiplyScalar(scale).applyQuaternion(inv)
  const vel = v.clone().applyQuaternion(inv)
  const ext = ground ? [0.36, 0.1, 0.36] : [0.45, 0.45, 0.45]
  const up = ground ? 1.74 : 0.45
  for (let rep = 0; rep < 3; rep++)
    for (let box of boxes) {
      const lo = [
        box[0] - box[3] - ext[0],
        box[1] - box[4] - ext[1],
        box[2] - box[5] - ext[2],
      ]
      const hi = [
        box[0] + box[3] + ext[0],
        box[1] + box[4] + up,
        box[2] + box[5] + ext[2],
      ]
      if (
        b.x <= lo[0] ||
        b.y <= lo[1] ||
        b.z <= lo[2] ||
        b.x >= hi[0] ||
        b.y >= hi[1] ||
        b.z >= hi[2]
      )
        continue
      let k = 0,
        score = Infinity,
        out = 0
      for (let j = 0; j < 3; j++) {
        for (const edge of [lo[j], hi[j]]) {
          const sign = edge === lo[j] ? -1 : 1
          const cost =
            Math.abs(b.getComponent(j) - edge) +
            (sign * (a.getComponent(j) - edge) >= 0 ? 0 : 8)
          if (cost < score) {
            score = cost
            k = j
            out = edge + sign * 0.002
          }
        }
      }
      b.setComponent(k, out)
      vel.setComponent(k, 0)
    }
  p.copy(b)
    .applyQuaternion(rot)
    .multiplyScalar(1 / scale)
    .add(center)
  v.copy(vel).applyQuaternion(rot)
}
