import * as T from 'three'
export const V = (...a) => new T.Vector3(...a),
  clamp = (x, l = 0, h = 1) => Math.max(l, Math.min(h, x)),
  tau = Math.PI * 2
export function rng(seed) {
  let a = 2166136261
  for (let c of String(seed)) a = Math.imul(a ^ c.charCodeAt(0), 16777619)
  return () => {
    let t = (a += 0x6d2b79f5)
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
export const pick = (r, a) => a[Math.floor(r() * a.length)]
export function word(r) {
  return (
    pick(
      r,
      'Ae Vel Kir Se Ny Val Cel Hal Tor Ly Era Ith Tal Or Zyr Iom Vael Kael Hel Eos Ura Na'.split(
        ' ',
      ),
    ) +
    pick(
      r,
      'ri n na lus th lya dor mer ra vis tha is nia nara ea vyn lis os'.split(
        ' ',
      ),
    )
  )
}
import { profile, region, AU, HOME, SOL } from './atlas'
export { profile, region }
const stellar = {
  'Red dwarf': [0.28, 0.32, 3400],
  'Orange dwarf': [0.72, 0.78, 4600],
  'Yellow dwarf': [1, 1, 5770],
  'Blue star': [7, 3.8, 21500],
  'Red giant': [2, 52, 3870],
  'Blue giant': [15, 15, 24000],
  'Blue supergiant': [29, 50, 27000],
  'Red supergiant': [18, 670, 3600],
  Hypergiant: [64, 1110, 8400],
  'Variable star': [6, 29, 6100],
  'Brown dwarf': [0.044, 0.095, 1120],
  'White dwarf': [0.64, 0.011, 14200],
  'Neutron star': [1.64, 0.000017, 650000],
  Pulsar: [1.39, 0.000017, 510000],
  Magnetar: [1.6, 0.000018, 780000],
  'Black hole': [12, 0, 0],
  'Supermassive black hole': [4e6, 0, 0],
  Blazar: [1.4e8, 0, 0],
  Quasar: [8e7, 0, 0],
}
const families = [
  'Temperate',
  'Rocky',
  'Frozen',
  'Ocean',
  'Volcanic',
  'Gas giant',
  'Rogue',
  'Ice giant',
  'Desert',
  'Super-Earth',
  'Mini-Neptune',
  'Hot Jupiter',
  'Tidally locked',
  'Dwarf planet',
]
export function generate(id) {
  let sys = profile(id),
    r = rng('orbit' + id),
    bodies = [],
    home = id === HOME,
    solar = id === SOL
  let [mass, rad, temp] = stellar[sys.type],
    scale = home || solar ? 1 : 0.8 + r() * 0.4
  mass *= scale
  let radius = rad ? rad * 695700 * scale : mass * 2.953
  let sun = solar
    ? V(0.68, 0, Math.sqrt(1 - 0.68 ** 2)).multiplyScalar(AU)
    : home
      ? V(-0.91, 0.34, 0.235).normalize().multiplyScalar(AU)
      : V()
  function add(kind, name, p, R, type, kg, host = null) {
    let seed = id + '.' + bodies.length,
      q = rng(seed),
      gas = [5, 7, 10, 11].includes(type),
      land = ['world', 'moon'].includes(kind) && !gas,
      civil =
        kind === 'station' || (land && ([0, 3].includes(type) || q() < 0.075))
    let b = {
      seed,
      kind,
      name,
      p: p.clone(),
      base: p,
      host,
      radius: R,
      mass: kg,
      type,
      land,
      gas,
      spin: q(),
      phase: q() * tau,
      offset: p.clone().sub(host ? host.base : sun),
      grav: (((6.6743e-20 * kg) / R ** 2) * 1000) / 9.81,
      weather: pick(q, ['Ion wind', 'Crystal rain', 'Aurora', 'Dust squall']),
      ore: pick(q, ['Cobalt', 'Titanium', 'Iridium', 'Vanadium']),
      civ: civil
        ? {
            name: word(q) + ' ' + pick(q, ['Guild', 'Kin', 'Collective']),
            tech: kind === 'station' ? 5 : 1 + Math.floor(q() * 5),
            pop: 200 + Math.floor(q() * 79000),
            culture: pick(q, ['Nomadic', 'Agrarian', 'Archivist', 'Orbital']),
          }
        : null,
    }
    b.air = gas
      ? type === 7
        ? 'H₂ / He / CH₄'
        : 'H₂ / He'
      : [1, 6, 13].includes(type) || kind === 'moon'
        ? 'Vacuum'
        : type === 4
          ? 'SO₂ / CO₂'
          : type === 0
            ? 'N₂ / O₂'
            : type === 3
              ? 'O₂ / H₂O'
              : 'CO₂ / N₂'
    b.atmo =
      b.air === 'Vacuum'
        ? 0
        : gas
          ? Math.min(R * 0.15, 1800)
          : Math.min(R * 0.12, 58 + q() * 85)
    if (!b.atmo) b.weather = 'Vacuum'
    b.temp =
      [19, -30, -130, 32, 490, -120, -214, -196, 62, 24, -90, 1200, 117, -228][
        type
      ] + Math.round(q() * 30 - 15)
    if (!land || type === 4 || b.temp > 95 || b.temp < -245)
      if (kind !== 'station') b.civ = null
    b.label = families[type]
    b.period = type === 12 ? 0 : 24000 + q() * 115000
    b.omega = b.offset.length()
      ? Math.sqrt(
          (6.6743e-20 * (host?.mass || mass * 1.98847e30)) /
            b.offset.length() ** 3,
        )
      : 0
    if (type === 6) b.omega = 0
    bodies.push(b)
    return b
  }
  if (solar) {
    const worlds = [
      // name, AU, km, family, kg, phase, temperature, atmosphere, surface pressure, day
      ['Mercury', 0.387, 2440, 1, 3.301e23, 2.3, 167, 0, 0, 5067000],
      ['Venus', 0.723, 6052, 8, 4.867e24, -0.8, 464, 240, 92, -20997000],
      ['Earth', 1, 6371, 0, 5.9722e24, 0, 15, 110, 1, 86164],
      ['Mars', 1.524, 3390, 8, 6.417e23, 1.7, -63, 85, 0.006, 88643],
      ['Jupiter', 5.203, 69911, 5, 1.898e27, 3.8, -110, 1800, 1, 35730],
      ['Saturn', 9.537, 58232, 5, 5.683e26, 4.9, -140, 1600, 1, 38362],
      ['Uranus', 19.19, 25362, 7, 8.681e25, 0.6, -195, 1200, 1, -62064],
      ['Neptune', 30.07, 24622, 7, 1.024e26, 2.8, -200, 1300, 1, 57996],
    ]
    for (const [name, au, R, t, kg, a, temp, atmo, bar, period] of worlds) {
      const p = sun.clone().sub(
        sun
          .clone()
          .applyAxisAngle(V(0, 1, 0), a)
          .multiplyScalar(au),
      )
      const b = add('world', name, p, R, t, kg)
      Object.assign(b, {
        temp,
        atmo,
        bar,
        period,
        rings: name === 'Saturn' || name === 'Uranus',
        earth: name === 'Earth',
        civ: t === 0 ? b.civ : null,
      })
      if (name === 'Mars' || name === 'Venus') b.air = 'CO₂ / N₂'
      if (!atmo) b.air = 'Vacuum'
    }
    for (const [host, name, d, R, kg, t, a, temp] of [
      [2, 'Moon', 384400, 1737.4, 7.342e22, 1, 1.78, -20],
      [3, 'Phobos', 9376, 11.3, 1.07e16, 1, 2, -40],
      [4, 'Io', 421700, 1821, 8.93e22, 4, 1, -130],
      [4, 'Europa', 671100, 1561, 4.8e22, 2, 3, -160],
      [4, 'Ganymede', 1070400, 2634, 1.48e23, 2, 5, -160],
      [5, 'Titan', 1221870, 2575, 1.345e23, 2, 4, -179],
      [5, 'Enceladus', 238020, 252, 1.08e20, 2, 1, -200],
      [6, 'Titania', 436000, 789, 3.53e21, 2, 1, -203],
      [7, 'Triton', 354800, 1353, 2.14e22, 2, 2, -235],
    ]) {
      const h = bodies[host],
        b = add(
          'moon',
          name,
          h.p.clone().add(V(Math.sin(a), 0.055, Math.cos(a)).setLength(d)),
          R,
          t,
          kg,
          h,
        )
      b.temp = temp
      b.civ = null
      b.period = tau / b.omega
      if (name === 'Titan') {
        b.atmo = 300
        b.air = 'N₂ / CH₄'
        b.bar = 1.47
      }
      if (name === 'Triton') b.omega *= -1
    }
    for (let j = 0; j < 8; j++)
      add(
        'belt',
        'Main belt ' + (j + 1),
        sun
          .clone()
          .add(
            V(
              Math.sin(j * 0.7854),
              0.02 * Math.cos(j),
              Math.cos(j * 0.7854),
            ).multiplyScalar((2.2 + j * 0.12) * AU),
          ),
        90,
        1,
        1e14,
      )
    add(
      'station',
      'Kepler Relay',
      V(46100, 12500, 26000),
      0.19,
      1,
      4e10,
      bodies[2],
    )
    add('anomaly', 'Orion Echo', V(-82000, 52000, 40000), 63, 1, 0, bodies[2])
    const primary = add('star', 'Sun', sun, 695700, 1, 1.98847e30)
    Object.assign(primary, { star: 'Yellow dwarf', temp: 5497, hole: false })
    return {
      ...sys,
      bodies,
      sun,
      primary,
      field: 'Local arm',
      halo: { direction: V(1, 0, 0), speed: 213 },
      nova: Infinity,
    }
  }
  let first
  const planet = (name, p, R, t, density) =>
    add('world', name, p, R, t, ((4 * Math.PI) / 3) * (R * 1000) ** 3 * density)
  const moon = (h, p, R, t) =>
    add(
      'moon',
      word(r),
      p,
      R,
      t,
      ((4 * Math.PI) / 3) * (R * 1000) ** 3 * 2900,
      h,
    )
  if (home) {
    first = planet(
      'Vespera',
      V(275, 94, -1140).multiplyScalar(6371 / 314),
      6371,
      0,
      5514,
    )
    first.rings = true
    moon(first, V(-205, 224, -910).multiplyScalar(6371 / 314), 780, 1).name =
      'Ione'
    moon(first, V(698, -93, -1030).multiplyScalar(6371 / 314), 377, 2).name =
      'Cael'
  }
  let d = Math.max(radius * 7, AU * (0.022 + r() * 0.19)),
    count = home ? 7 : 1 + Math.floor(r() * 10)
  for (let i = 0; i < count; i++) {
    let a = r() * tau,
      t = home
        ? [5, 4, 3, 7, 8, 13, 9][i]
        : pick(r, [0, 1, 1, 2, 2, 3, 4, 5, 5, 7, 8, 9, 10, 12, 13])
    d = home
      ? [5.2, 0.38, 1.81, 22, 0.67, 39, 3.1][i] * AU
      : d * (1.38 + r() * 0.92)
    if (t === 5 && d < 0.25 * AU) t = 11
    let R =
      home && i === 0
        ? 69911
        : [5, 11].includes(t)
          ? 39500 + r() * 48000
          : [7, 10].includes(t)
            ? 16000 + r() * 14500
            : t === 13
              ? 350 + r() * 1050
              : t === 9
                ? 8900 + r() * 5700
                : 2100 + r() * 5750
    let b = planet(
      word(r),
      sun.clone().add(
        V(Math.cos(a), 0.11 * r() - 0.055, Math.sin(a))
          .normalize()
          .multiplyScalar(d),
      ),
      R,
      t,
      R > 15000 ? 650 + r() * 1200 : 3000 + r() * 3500,
    )
    if (
      b.gas &&
      ((home && i === 0) || (!home && rng('acid' + b.seed)() < 0.19))
    ) {
      b.acid = true
      b.air = 'Sulfur aerosols / H₂'
      b.label = 'Acid giant'
      if (home) b.name = 'Thalassa'
    }
    first ??= b
    b.rings = (home && !i) || r() < (b.gas ? 0.56 : 0.07)
    let hill = d * Math.cbrt(b.mass / (3 * mass * 1.98847e30))
    for (let j = 0; j < (b.gas ? 4 : 2); j++) {
      let m = R * (4 + 6 * j + 2 * r())
      if (m > hill * 0.32 || r() < 0.36) continue
      let w = r() * tau
      moon(
        b,
        b.base.clone().add(V(Math.cos(w) * m, r() * 0.09 * m, Math.sin(w) * m)),
        Math.min(R * (0.04 + r() * 0.15), 2870),
        pick(r, [1, 2, 4]),
      )
    }
  }
  let belt = add(
    'belt',
    word(r) + ' Belt',
    first.p.clone().add(V(-35000, -12000, -14500)),
    90,
    1,
    1e14,
  )
  if (home || r() < 0.42)
    add(
      'station',
      word(r) + ' Relay',
      first.p.clone().add(V(3560, 2100, first.radius * 4)),
      0.19,
      1,
      4e10,
    )
  if (home || r() < 0.099)
    add(
      'anomaly',
      word(r) + ' Echo',
      first.p.clone().add(V(-51000, 22000, 31000)),
      63,
      1,
      0,
    )
  if (r() < 0.7)
    add(
      'comet',
      word(r) + ' Drift',
      sun.clone().add(V(0, AU * 2, AU * 8)),
      13,
      2,
      1e15,
    )
  if (r() < 0.19)
    planet(word(r), V(AU * 3000, -AU * 700, AU * 100), 4800, 6, 3800)
  if (r() < 0.12)
    add('anomaly', 'Glass echo', V(AU * 45, -AU * 3, AU * 2), 720, 1, 0)
  let primary = add('star', sys.name, sun, radius, 1, mass * 1.98847e30)
  primary.star = sys.type
  primary.hole = !rad
  primary.temp = temp - 273
  primary.disk =
    ['Quasar', 'Blazar', 'Supermassive black hole'].includes(sys.type) ||
    home ||
    r() < 0.74 ||
    id === '0,0,0/1,0,0'
  if (primary.hole) primary.disk = true
  if (rad && (home || r() < 0.24)) {
    let B = add(
      'star',
      sys.name + ' B',
      sun
        .clone()
        .add(
          (home ? V(-0.47, 0.08, -0.88) : V(1, 0.04, 0.5))
            .normalize()
            .multiplyScalar(Math.max(d * 9, AU * 75)),
        ),
      486900,
      1,
      1.4e30,
    )
    B.star = 'Orange dwarf'
    B.temp = 4500
  }
  sys.field = pick(r, [
    'Emission nebula',
    'Reflection nebula',
    'Dark nebula',
    'Planetary nebula',
    'Open cluster',
    'Globular cluster',
    'Protoplanetary disk',
    'Supernova remnant',
    'Dust lanes',
  ])
  const cell = id.split('/')[1]
  sys.field =
    {
      '2,-1,0': 'Emission nebula',
      '-1,0,-2': 'Planetary nebula',
      '0,1,-2': 'Globular cluster',
      '0,-1,2': 'Open cluster',
    }[cell] || sys.field
  if (cell === sys.core + ',0,0') {
    sys.field = 'Galactic nucleus'
    primary.name = region(sys.g).name + ' nucleus'
  }
  if (id === '0,0,0/2,0,1') {
    const nacre = planet(
      'Nacre',
      V(-0.86, 0.18, 0.48)
        .normalize()
        .multiplyScalar(radius * 18.5),
      7140,
      3,
      5340,
    )
    Object.assign(nacre, {
      surge: true,
      wellRadius: radius,
      civ: null,
      atmo: 98,
      bar: 1.1,
      temp: 11,
      period: 0,
    })
  }
  // Approximate a soft-core galactic halo with a flat outer rotation curve.
  let center = V(sys.core * 6, 0, 0).sub(sys.local),
    dist = center.length()
  const coreRadius = region(sys.g).radius * 0.08,
    flat = region(sys.g).kind === 'Dwarf' ? 72 : 213
  sys.halo = {
    direction: center.normalize(),
    speed: (flat * dist) / Math.hypot(dist, coreRadius),
  }
  sys.nova = mass > 12 && rad > 0 && r() < 0.28 ? 80 + r() * 640 : Infinity
  return { ...sys, bodies, sun, primary }
}
export function orbit(sys, t) {
  for (let b of sys.bodies) {
    let host = b.host?.p || sys.sun
    b.p
      .copy(b.offset)
      .applyAxisAngle(V(0, 1, 0), b.omega * t)
      .add(host)
  }
}
export function describe(b) {
  return (
    b.star ||
    {
      world: b.label + ' planet',
      moon: b.label + ' moon',
      station: 'Trading station',
      gate: 'Wormhole',
      belt: 'Asteroid field',
      comet: 'Ice comet',
      anomaly: 'Resonant anomaly',
    }[b.kind]
  )
}
export function society(b, s) {
  let c = b.civ || (b.name === 'Mars' && s.training?.sato ? {name:'Argyre Survey Exchange',pop:24,culture:'Research crew',tech:3} : null)
  if (!c) return null
  const cycle = Math.floor(s.time / 140 + b.spin * 17) + s.deliveries,
    demand = pick(rng(b.seed + cycle), ['metal', 'stone', 'crystal', 'iron'])
  let age = s.time / 600,
    relation = s.trust[b.seed] || 0
  return {
    ...c,
    demand,
    premium: 1 + Math.min(2, Math.floor(s.reputation / 5)),
    pop: Math.floor(
      c.pop * (1 + Math.log1p(age) * 0.035) +
        relation * 12 +
        s.deliveries * 7 +
        s.build
          .filter((a) => a.key === b.seed)
          .reduce(
            (n, a) => n + 4 + Math.min(80, Math.floor((s.time - a.born) / 24)),
            0,
          ),
    ),
    tech: Math.min(9, c.tech + Math.floor(age / 3 + relation / 8)),
    price:
      1 +
      (Math.sin(b.phase + age) > 0.55 ? 1 : 0) +
      Math.min(1, Math.floor(relation / 5)),
    relation,
  }
}
export function initial() {
  return {
    sys: SOL,
    hover: false,
    fast: false,
    zoom: 0,
    galaxy: '0,0,0',
    route: [],
    returns: {},
    shipVel: [0, 0, 0],
    gear: 3,
    suited: true,
    breath: 100,
    fuel: 100,
    cabin: null,
    assist: true,
    oxygen: 100,
    heat: 0,
    suit: 100,
    galleries: { '0,0,0': SOL },
    visitedSites: {},
    anchor: null,
    track: null,
    target: 2,
    time: 0,
    mode: 'flight',
    xyz: [0, 0, 18400],
    q: [0, 0, 0, 1],
    velocity: [0, 0, 0],
    chapter: 0,
    training: {},
    marketLedger: {},
    diveLight: false,
    readWell: false,
    recorder: false,
    transmitted: false,
    finds: {},
    contracts: {},
    best: { depth: 0, gravity: 0, range: 0 },
    records: {},
    names: {},
    visited: [SOL],
    build: [],
    trust: {},
    sites: {},
    samples: {},
    reports: [],
    victories: {},
    reputation: 0,
    research: 0,
    deliveries: 0,
    surveyBoost: false,
    stabilizerMesh: false,
    briefing: true,
    beacon: null,
    ending: '',
    visor: false,
    spectrum: false,
    stabilizer: false,
    cargo: {
      alloy: 0,
      pearl: 0,
      timber: 0,
      stone: 0,
      iron: 0,
      metal: 1,
      crystal: 0,
      data: 0,
      credits: 2,
    },
    up: { drive: 0, laser: 0, suit: 0 },
    paint: 0,
    bulkhead: false,
    radiators: false,
    hull: 100,
    settings: {
      quality: 1,
      sensitivity: 1,
      invert: false,
      audio: true,
      mix: 0.7,
      fx: 0.8,
      autoScale: 1,
      layout: 0,
    },
    third: false,
    notes: [],
    surface: null,
    ship: [0, 0, 0],
    yaw: 0,
    pitch: 0,
    harvest: {},
  }
}
