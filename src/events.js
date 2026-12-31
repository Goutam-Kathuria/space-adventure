import { V, rng, clamp } from './universe'

// Local incidents are scheduled in simulation time. The current incident, recovered
// material and faction standing survive a checkpoint, even in the middle of a job.
const catalogue = {
  eruption: ['Volcanic burst', 'Hold 4 to measure the plume', 'Plume mapped'],
  shower: [
    'Meteor stream',
    'Hold 4 to map the trajectories',
    'Meteor orbits catalogued',
  ],
  flare: [
    'Stellar flare',
    'Hold 4 to image the active star',
    'Flare spectrum logged',
  ],
  distress: [
    'Mayday  /  Kestrel',
    'Hold 4 to relay the crew coordinates',
    'Crew retrieved',
  ],
  convoy: [
    'Freighter  /  Pelican',
    'Hold 4 to send 1 metal for 9 CR',
    'Supply run complete',
  ],
  rift: [
    'Gravitational echo',
    'Cross the echo boundary',
    'Recovered an archive fragment',
  ],
  aurora: [
    'Auroral storm',
    'Hold 4 to record the spectrum',
    'Spectrum recorded',
  ],
  fall: [
    'Meteorite strike',
    'Approach the impact and hold 4',
    'Recovered meteoritic alloy',
  ],
  tremor: [
    'Seismic swarm',
    'Stand still and hold 4 to calibrate',
    'Fault mapped',
  ],
  surge: ['Pressure surge', 'Leave the pressure front', 'Pressure stabilised'],
  plasma: [
    'Magnetic filament',
    'Cross the magnetic filament',
    'Plasma field sampled',
  ],
  nova: [
    'Supernova front',
    'Hold 4 to record the shock wave',
    'Shock wave archived',
  ],
}
function log(s, msg) {
  s.reports.unshift(Math.floor(s.time / 60) + 'm  ·  ' + msg)
  s.reports.length = Math.min(35, s.reports.length)
}
export function incidentController(s, sound, save, toast) {
  let starPoint = null,
    stage = '',
    p = 0,
    msg = '',
    toneTime = -10
  const panel = document.getElementById('incident')

  function tick(dt, sys, b, g, pos, v, foot, held, damage, base, facing) {
    const interior =
      !g && (b?.gas || (b?.star && !b.hole)) && pos.distanceTo(b.p) < b.radius
    const patch = g ? s.anchor.key : ''
    const zone = interior ? 'inside' + b.seed : g ? 'ground' + patch : sys.id
    const state = (s.encounters ??= {
      serial: 0,
      zone,
      salt: Math.random(),
      time: s.time + 190 + Math.random() * 280,
    })
    if (state.zone !== zone) {
      if (state.live && !state.live.done)
        log(s, 'Left range  /  ' + catalogue[state.live.id][0])
      if (state.live) state.time = s.time + 230 + Math.random() * 380
      state.zone = zone
      state.live = null
      p = 0
    }
    const rand = rng(state.salt + '#' + zone + state.serial)
    let e = state.live
    if (e && s.time >= e.end) {
      if (!e.done)
        log(s, 'Expired  /  ' + catalogue[e.id][0] + '  ·  ' + e.place)
      state.live = e = null
      p = 0
      state.time = s.time + 230 + rand() * 470
    }
    const nova =
      !g &&
      !interior &&
      s.time >= sys.nova &&
      s.time < sys.nova + 30 &&
      !s.victories['nova' + sys.id]
    if (!e && (nova || s.time >= state.time) && !s.cabin && !s.runtime?.pilot) {
      if (!nova && !interior && !g && v.length() > 0.12) {
        state.time = s.time + 35
        return
      }
      const smallShip = !foot && v.length() < 0.06
      let pool = interior
        ? b.gas
          ? ['surge', 'rift']
          : ['plasma', 'rift']
        : g
          ? b.type === 4
            ? ['tremor', 'eruption', 'fall']
            : ['fall', 'tremor', ...(b.atmo && b.bar > 0.1 ? ['aurora'] : [])]
          : [
              ...(!sys.primary.hole &&
              sys.primary.p.distanceTo(pos) < sys.primary.radius * 60
                ? ['flare']
                : []),
              ...(smallShip ? ['distress', 'convoy'] : []),
              'shower',
            ]
      pool = pool.filter((id) => id !== state.previous)
      if (!nova && !pool.length) {
        state.time = s.time + 90
        return
      }
      const id = nova ? 'nova' : pool[Math.floor(rand() * pool.length)]
      if (nova) s.victories['nova' + sys.id] = 1
      state.previous = id
      const seed = zone + state.salt + '!' + ++state.serial
      e = state.live = {
        id,
        seed,
        start: s.time,
        end: s.time + (id === 'fall' ? 165 : id === 'nova' ? 42 : 100),
        place: g || interior ? b.name : sys.name,
        done: false,
      }
      if (id === 'eruption') e.point = g.vent.toArray()
      if (id === 'shower' || id === 'distress' || id === 'convoy') {
        const ray = V(rand() - 0.5, rand() - 0.5, rand() - 0.5).normalize()
        e.origin = pos
          .clone()
          .addScaledVector(ray, id === 'shower' ? 4 : 0.151)
          .toArray()
      }
      if (id === 'surge' || id === 'rift' || id === 'plasma')
        e.depth = 1 - pos.distanceTo(b.p) / b.radius
      if (id === 'fall') {
        const r = rng(seed)
        for (let i = 0; i < 48; i++) {
          const a = r() * 6.283,
            d = 110 + r() * 145
          const x = pos.x - Math.sin(a) * d,
            z = pos.z - Math.cos(a) * d
          const y = g.height(x, z)
          if (!g.dry(x, z, 1) && i < 47) continue
          if (
            g
              .obstacles(pos)
              .some((o) => Math.hypot(o.x - x, o.z - z) < o.r + 2.1) &&
            i < 47
          )
            continue
          e.point = [x, Math.max(y, g.sea(x, z)) + 0.69, z]
          break
        }
      }
      log(s, 'Detected  /  ' + catalogue[id][0] + '  ·  ' + e.place)
      p = 0
      sound.tone(370, 910, 0.55)
    }
    msg = ''
    stage = ''
    if (!e) return
    const [title, task, win] = catalogue[e.id],
      age = s.time - e.start
    let block = ''
    const fire = e.id === 'flare' || e.id === 'nova'
    starPoint = fire ? sys.primary.p : null
    const job = ['distress', 'convoy'].includes(e.id)
    const shift = interior ? 1 - pos.distanceTo(b.p) / b.radius - e.depth : 0
    if (e.id === 'fall') {
      const d = pos.distanceTo(V().fromArray(e.point))
      if (age < 5) block = 'Incoming  ·  ' + Math.ceil(5 - age) + ' s'
      else if (!foot) block = 'Disembark to recover the fragment'
      else if (d > 6) block = 'Move to the fragment  ·  ' + Math.round(d) + ' m'
      if (age >= 5 && !e.landed) {
        e.landed = true
        sound.burst('impact')
        if (d < 9 && foot) damage(12, 'Meteorite impact')
      }
    }
    if (e.id === 'eruption') {
      const d = pos.distanceTo(V().fromArray(e.point))
      if (d < 30) {
        block = 'Move back beyond 30 m'
        if (foot && !e.done) damage(dt * 6, 'Eruption heat')
      } else if (d > 220) block = 'Approach within 220 m of the vent'
    }
    let delta = e.point
      ? V().fromArray(e.point).sub(pos)
      : e.origin
        ? V().fromArray(e.origin).sub(pos)
        : fire
          ? sys.primary.p.clone().sub(pos)
          : null
    if (e.id === 'aurora') delta = V(0, 0.42, -1)
    if (e.origin && delta.length() > (job ? 9 : 24)) {
      e.end = s.time
      stage = ''
      return
    }
    if (job && delta.length() > 0.085) block = 'Approach within 85 m'
    if (job && v.length() > 0.018) block = 'Match speed below 18 m/s'
    if (e.id === 'convoy' && s.cargo.metal < 1)
      block = 'Cargo requested · 1 metal'
    if (
      e.id === 'tremor' &&
      (!foot ||
        Math.hypot(v.x, v.z) > 0.6 ||
        Math.abs(pos.y - g.height(pos.x, pos.z) - 1.77) > 0.3)
    )
      block = 'Plant boots on solid ground'
    if (
      !block &&
      delta &&
      facing &&
      delta.normalize().dot(facing) <
        (e.id === 'aurora' ? 0.82 : e.id === 'fall' ? 0.7 : 0.925)
    )
      block = job
        ? 'Aim at the vessel'
        : fire
          ? 'Face the active star'
          : e.id === 'shower'
            ? 'Face the meteor radiant'
            : e.id === 'aurora'
              ? 'Look north above horizon'
              : 'Aim at the site'
    if (interior && Math.abs(shift) < 0.012)
      block =
        'Cross 1.2% of radius · ' + (Math.abs(shift) * 100).toFixed(1) + '%'
    if (e.id === 'surge' && shift > -0.012 && e.depth > 0.012)
      block = 'Rise above the pressure front'
    if (e.id === 'plasma' && v.length() > 500)
      block = 'Reduce speed below 500 km/s'
    if (s.cabin) block = 'Return to helm'
    if (!e.done && age > 7 && age < 25) {
      const shelter = base?.power
      const f = s.stabilizerMesh ? 0.33 : 1
      if (e.id === 'flare' || e.id === 'nova') {
        s.heat = clamp(s.heat + dt * (e.id === 'nova' ? 24 : 12) * f, 0, 150)
        if (foot && !shelter) damage(dt * 1.15 * f, 'Radiation storm')
      }
      if (e.id === 'surge' && !s.hover) v.x += Math.sin(age * 1.4) * dt * 29 * f
      if (e.id === 'tremor' && foot && !shelter)
        v.x += Math.sin(age * 13) * dt * 12 * f
    }
    if (!e.done) {
      if ((!held && !interior) || block) p = Math.max(0, p - dt)
      else p = clamp(p + dt / (e.id === 'distress' ? 4 : 2.8))
      if (p >= 1) {
        e.done = true
        p = 0
        s.reputation++
        s.research++
        s.victories[e.id] = (s.victories[e.id] || 0) + 1
        const money = e.id === 'convoy' ? 9 : 5
        if (e.id === 'convoy') {
          s.cargo.metal--
          s.deliveries++
        }
        if (e.id === 'fall') s.cargo.alloy++
        if (e.id === 'distress' || e.id === 'convoy') {
          const partner = sys.bodies.find((o) => o.civ)
          if (partner) s.trust[partner.seed] = (s.trust[partner.seed] || 0) + 3
        }
        if (e.id === 'flare' || e.id === 'nova') s.heat = Math.min(s.heat, 32)
        s.cargo.credits += money
        s.cargo.data += 2
        e.end = Math.min(e.end, s.time + 6)
        log(s, win + '  ·  ' + e.place)
        toast(win + '  •  +' + money + ' CR  /  +2 data')
        sound.tone(392, 1280, 0.44)
        save()
      }
    }
    msg = e.done ? win : block || task
    stage = title
  }
  function draw(suppress, hideHUD, cam, ground, pos) {
    const e = s.encounters?.live
    panel.hidden = !!(suppress || hideHUD || !e || !stage)
    if (!panel.hidden && !e.done && cam) {
      const delta = e.point
        ? V().fromArray(e.point).sub(pos)
        : e.origin
          ? V().fromArray(e.origin).sub(pos)
          : e.id === 'aurora'
            ? V(0, 0.42, -1)
            : ['flare', 'nova'].includes(e.id)
              ? starPoint?.clone().sub(pos)
              : null
      if (delta && delta.normalize().dot(cam.getWorldDirection(V())) < 0.48)
        panel.hidden = true
    }
    if (!panel.hidden) {
      panel.querySelector('b').textContent = stage
      panel.querySelector('small').textContent = e.done
        ? 'LOGGED'
        : Math.ceil(e.end - s.time) + ' s'
      panel.querySelector('span').textContent = msg
      panel.querySelector('i').style.width = 100 * (e.done ? 1 : p) + '%'
    }
  }
  return {
    tick,
    draw,
    reset() {
      p = 0
      stage = ''
      msg = ''
    },
    get progress() {
      return p
    },
  }
}
