import { market, transact, merchantName, rarePart, recipe, FIT_COST } from './economy'
import { skylark as vessel, loadout } from './hardware'
import { drawArms } from './limbs'
import {
  radio,
  maxGear,
  driveEligible,
  task,
  guidance,
  progress,
  chapters,
  horizonID,
} from './dispatch'
import { kind, reward, capture } from './archive'
import { horizon } from './horizon'
import { stress, depthStress, failure, localGears } from './systems'
import { objective } from './mission'
import { scout } from './drone'
let drone = null,
  sweepEnd = 0
import { titleScene } from './title'
import { incidentController } from './events'
import { traffic } from './traffic'
import { layer } from './depth'
import { sampler, hullContact } from './survey'

import { signals } from './atlas'
let fieldPrompt = '',
  transitPose = null,
  linkZone = -1,
  fallAge = 0
const rangeM = () => ship.distanceTo(pos) * (ground ? 1 : 1000)
function link() {
  if (!foot() || recall) {
    linkZone = -1
    return
  }
  const d = rangeM(),
    zone = d > 600 ? 2 : d >= 500 ? 1 : 0
  if (zone !== linkZone && (zone || linkZone > 0)) {
    toast(
      [
        'Skylark link restored',
        'Near recall limit • 600 m',
        'Out of recall range • return within 600 m',
      ][zone],
    )
    soundfx.tone(510, zone ? 155 : 910, 0.45)
  }
  linkZone = zone
}
function recoverLocal() {
  if (recall) return toast('Wait for Skylark to arrive')
  if (s.rescueDelay > 0)
    return toast('Recovery ready in ' + Math.ceil(s.rescueDelay) + ' s')
  ui.open('')
  keys.clear()
  disengage()
  placing = false
  extract = null
  if (s.cabin) Object.assign(s.cabin, inside(), { z: 0 })
  else if (ground) {
    let ok = false
    for (let i = 0; i < 192; i++) {
      const d = (foot() ? 1.4 : 6) + i * 0.13,
        a = 2.4 * i
      let x = pos.x + Math.cos(a) * d,
        z = pos.z + Math.sin(a) * d
      const y =
        Math.max(
          ground.height(x, z),
          ground.ice(x, z) ? ground.sea(x, z) : -Infinity,
        ) + (foot() ? 1.78 : 4)
      const p = V(x, y, z)
      if (foot() && Math.hypot(x - ship.x, z - ship.z) < 9) continue
      if (
        ground.obstacles(p).some((o) => {
          if (o.h < y - (foot() ? 1.72 : 2.4) || o.low > y + 2) return false
          const dx = Math.abs(x - o.x),
            dz = Math.abs(z - o.z),
            rad = foot() ? 0.55 : 7.4
          return o.box
            ? Math.hypot(
                Math.max(0, dx - o.box[0]),
                Math.max(0, dz - o.box[1]),
              ) < rad
            : Math.hypot(dx, dz) < o.r + rad
        })
      )
        continue
      if (Math.abs(y - pos.y) > 12) {
        if (pos.y > y + 12 && i === 0) {
          pos.y += 2
          ok = true
          break
        }
        continue
      }
      if (ground.water(x, z) > y && ground.water(pos.x, pos.z) < pos.y) continue
      pos.copy(p)
      ok = true
      break
    }
    if (!ok) return toast('No clear patch • try a different side')
    if (!foot()) {
      s.mode = 'ground'
      s.hover = true
    }
    s.pitch = 0
    rotate(0, 0, 0)
  } else if (foot()) {
    if (rangeM() < 10) pos.copy(ship).add(V(0, 0, 0.012).applyQuaternion(q))
  } else s.hover = true
  vel.copy(!ground && foot() ? shipVel : V())
  s.rescueDelay = 12
  toast('Recovered • controls released')
}
let recall = null,
  wellScale = 1
import { campable, nearestSample, probe, fieldReport } from './expedition'
import { course, protect, breathable, cruiseSpeed, standOff } from './flight'
import { inside, stationAt, walk } from './cabin'
import {
  LY,
  HOME,
  SOL,
  trace,
  centreOffset,
  boundary,
  range,
  gears,
  region,
  profile,
  contacts,
  containing,
  offset,
} from './atlas'
import {
  ringPoint,
  source,
  integrate,
  orbitalVelocity,
  motion,
  entryLimit,
  frameFor,
  patch,
  collide,
  sweep,
  up,
  environment,
  debris,
  axis,
  ringOmega,
} from './physics'
import { climate, tides } from './climate'
import { fleet, effects } from './effects'
import * as T from 'three'
import {
  V,
  initial,
  generate,
  orbit,
  clamp,
  society,
  pick,
  rng,
} from './universe'
import { space, clear } from './space'
import { surface } from './ground'
import { station } from './models'
import { menus, instruments, bodyName, radarOrder } from './ui'
import { sound } from './sound'
const $ = (id) => document.getElementById(id)
let renderer
try {
  renderer = new T.WebGLRenderer({
    canvas: $('view'),
    antialias: true,
    powerPreference: 'high-performance',
    alpha: false,
  })
} catch (e) {
  $('loading').textContent =
    'WebGL 2 required • Enable hardware acceleration or try Chrome / Firefox'
  throw e
}
const cam = new T.PerspectiveCamera(60, 1, 0.08, 180000),
  pos = V(),
  vel = V(),
  q = new T.Quaternion(),
  ship = V(),
  shipVel = V(),
  scene = new T.Scene()
const s = initial(),
  keys = new Set(),
  soundfx = sound(s),
  ui = menus($('panel'), s, act),
  hud = instruments(s)
Object.defineProperty(s, 'runtime', {
  value: { nav: [] },
  writable: true,
  enumerable: false,
})
let sys,
  world,
  ground,
  model,
  trip,
  toastTimer,
  hidden = false,
  clock = 0,
  scan = 0,
  ratio = 1,
  warp = 0,
  speed = 0,
  drag = false,
  jump = 0,
  loadTime = 0,
  saveTime = 0,
  lastIncome = 0
let target = () => sys.bodies[s.target],
  foot = () => s.mode === 'foot' || s.mode === 'eva'
const dst = (b) => pos.distanceTo(b.p) - b.radius
function toast(msg) {
  clearTimeout(toastTimer)
  $('notice').className = ui.page ? 'front' : ''
  $('notice').textContent = msg
  toastTimer = setTimeout(() => ($('notice').textContent = ''), 3300)
}
const comms = radio(s),
  programme = progress(s, comms, toast, soundfx, save)
let exposure = [],
  placing = false,
  cinema = 0,
  passage = null,
  afterimage = null
const survey = sampler(s, soundfx, toast, save)
const events = incidentController(s, soundfx, save, toast)
import { flightSampler } from './fieldkit'
let flightSensor,
  trafficStep,
  nearestPilot = null
function siteClear(x, z) {
  const h = ground.height(x, z)
  return (
    ground.dry(x, z, 4) &&
    Math.hypot(ship.x - x, ship.z - z) >= 9 &&
    [-1, 1].every((a) =>
      [-1, 1].every(
        (b) => Math.abs(ground.height(x + a * 3, z + b * 2.5) - h) < 0.52,
      ),
    ) &&
    !ground
      .obstacles(pos)
      .some((o) =>
        o.box
          ? Math.hypot(o.x - x, o.z - z) < 7
          : Math.abs(o.x - x) < 3.35 + o.r &&
            Math.abs(o.z - z) < 2.78 + o.r &&
            o.h > h + 0.51,
      )
  )
}
function localBase() {
  if (!ground || !foot()) return null
  return s.build
    .filter(
      (o) =>
        o.patch === s.anchor.key && Math.hypot(o.x - pos.x, o.z - pos.z) < 14,
    )
    .sort(
      (a, b) =>
        Math.hypot(a.x - pos.x, a.z - pos.z) -
        Math.hypot(b.x - pos.x, b.z - pos.z),
    )[0]
}
let resolution = 1,
  perfTime = 0,
  frames = 0,
  frameMean = 1 / 60
function size() {
  let w = innerWidth,
    h = innerHeight,
    d = Math.min(devicePixelRatio, 1.6)
  cam.aspect = w / h
  cam.fov = w / h < 1.35 ? 72 : 60
  cam.updateProjectionMatrix()
  renderer.setPixelRatio(
    Math.min([0.68, 1, 1.32, 1.65][s.settings.quality], d) * resolution,
  )
  renderer.setSize(w, h)
  for (let c of [$('deck'), $('hud')]) {
    c.width = w * d
    c.height = h * d
  }
  renderer.shadowMap.enabled = s.settings.quality > 0
  renderer.shadowMap.type = T.PCFSoftShadowMap
}
window.addEventListener('resize', size)

let descending = false,
  pilot = false,
  routeStatus = '',
  limiter = ''
function disengage(msg = '') {
  descending = false
  pilot = false
  routeStatus = ''
  aimed = null
  if (msg) toast(msg)
}
function snapshot() {
  return JSON.stringify({
    ...s,
    runtime: undefined,
    xyz: pos.toArray(),
    q: q.toArray(),
    velocity: vel.toArray(),
    ship: ship.toArray(),
    version: 11,
    shipVel: shipVel.toArray(),
    rescue: foot() ? preflight : null,
  })
}
let lastSafe = null,
  storageWarning = false
// Use the textual copy only if the browser cannot retain the image cache.
function storeVoyage(key, data) {
  try {
    localStorage.setItem(key, data)
  } catch (err) {
    const value = JSON.parse(data)
    function compact(obj) {
      for (const record of [
        ...Object.values(obj.records),
        ...Object.values(obj.finds || {}),
      ])
        delete record.photo
      if (obj.rescue) {
        const p = JSON.parse(obj.rescue)
        p.rescue = null
        obj.rescue = JSON.stringify(compact(p))
      }
      return obj
    }
    localStorage.setItem(key, JSON.stringify(compact(value)))
    if (!storageWarning)
      toast('Limited storage • this save omits archive photos')
    storageWarning = true
  }
}
function checkpoint() {
  if (loss || foot() || s.cabin || s.hull < 40 || s.heat > 50 || trip) return
  lastSafe = snapshot()
}
function save(manual = false) {
  if (loss || trip || opening || passage) return
  try {
    storeVoyage('cosmos.v11.' + (manual ? 'checkpoint' : 'autosave'), snapshot())
    if (manual) {
      lastSafe = snapshot()
      toast('Checkpoint saved')
    } else if (
      !pilot &&
      (s.mode === 'landed' ||
        (!ground &&
          !s.track &&
          s.hover &&
          close &&
          altitude > standOff(close) * 0.85 &&
          !close.hole))
    )
      checkpoint()
  } catch {
    if (manual || !storageWarning)
      toast('Browser storage full or unavailable • Export save in Esc')
    storageWarning = true
  }
}
function leaveGround() {
  placing = false
  drone = null
  if (ground) {
    recall = null
    ground.dispose()
    ground.group.remove(model)
    ground.sun.shadow.dispose()
    clear(ground.group)
    ground = null
  }
}
function setupGround() {
  leaveGround()
  target().swell = tides(target(), sys.bodies)
  ground = surface(target(), s)
  ground.group.add(model)
}
function stations() {
  for (let a of s.build)
    if (a.sys === s.sys && a.key === 'space' && !a.obj) {
      let o = station(11)
      scene.add(o)
      Object.defineProperty(a, 'obj', {
        value: o,
        configurable: true,
        writable: true,
      })
    }
}
function setupSystem() {
  leaveGround()
  if (world) {
    scene.remove(world.group)
    clear(world.group)
  }
  if (model) {
    model.removeFromParent()
    clear(model)
  }
  for (let o of [...scene.children]) {
    scene.remove(o)
    clear(o)
  }
  for (let a of s.build) delete a.obj
  sys = generate(s.sys)
  orbit(sys, s.time)
  world = space(sys)
  model = vessel(s.paint)
  scene.add(world.group, model)
  stations()
  if (s.surface) setupGround()
  refresh()
  fleet.setup(world.group)
  flightSensor = flightSampler(world.group)
  trafficStep = traffic(world.group, sys, s)
  nearestPilot = null
  nearby = []
}
const validID = (id) =>
  id === SOL ||
  (typeof id === 'string' &&
    /^-?\d{1,12},-?\d{1,12},-?\d{1,12}\/-?\d{1,7},-?\d{1,7},-?\d{1,7}$/.test(
      id,
    ))
function restore(data) {
  let v = JSON.parse(data, (k, value) => {
    if (['__proto__', 'constructor', 'prototype'].includes(k))
      throw Error('Unknown field')
    return value
  })
  if (
    !v ||
    ![2, 3, 4, 5, 6, 7, 8, 9, 10, 11].includes(v.version) ||
    !validID(v.sys) ||
    !v.galleries ||
    !v.visitedSites ||
    !gears[v.gear] ||
    !Number.isInteger(v.target) ||
    !generate(v.sys).bodies[v.target] ||
    !['flight', 'eva', 'foot', 'landed', 'ground'].includes(v.mode) ||
    ![v.xyz, v.q, v.ship, v.velocity].every(
      (a, i) =>
        Array.isArray(a) &&
        a.length === (i === 1 ? 4 : 3) &&
        a.every(Number.isFinite),
    ) ||
    ![0, 1, 2, 3].includes(v.settings?.quality) ||
    !Array.isArray(v.build) ||
    !v.cargo ||
    !v.up ||
    !v.records ||
    !Number.isFinite(v.time)
  )
    throw Error('Invalid voyage')
  if (v.version < 8) {
    for (const r of Object.values(v.records)) {
      r.category = kind(generate(r.sys).bodies[r.idx])
      r.paid = 0
    }
    if (v.surface) v.gear = Math.min(2, v.gear)
  } else {
    if (
      !Number.isInteger(v.chapter) ||
      v.chapter < 0 ||
      v.chapter > chapters.length ||
      !v.best ||
      !['depth', 'gravity', 'range'].every((k) => Number.isFinite(v.best[k])) ||
      !v.finds ||
      !v.contracts ||
      !Number.isFinite(v.hull) ||
      v.hull <= 0 ||
      !Number.isFinite(v.heat) ||
      !Number.isFinite(v.suit) ||
      v.suit <= 0
    )
      throw Error('Damaged flight record')
    for (const [key, r] of Object.entries(v.finds)) {
      if (
        !/^[0-9a-z.,_/-]+$/i.test(key) ||
        !r.field ||
        !validID(r.sys) ||
        !generate(r.sys).bodies[r.idx] ||
        !Number.isInteger(r.idx) ||
        typeof r.name !== 'string' ||
        typeof r.detail !== 'string'
      )
        throw Error('Field record')
    }
  }
  if (v.version === 2) {
    v.cargo = { alloy: 0, pearl: 0, ...v.cargo }
    v.galaxy = profile(v.sys).g
    for (let sites of Object.values(v.visitedSites))
      for (let site of sites) site.legacy = true
    if (v.anchor) v.anchor.legacy = true
    v.shipVel = [0, 0, 0]
  }
  if (v.version < 7) {
    delete v.encounters
    v.fast = false
  }
  if (v.version < 6) {
    v.cargo.timber = 0
    v.settings = { ...initial().settings, ...v.settings }
  }
  v.hull = clamp(v.hull ?? 100, 0, 100)
  if (
    v.version >= 6 &&
    (!Number.isFinite(v.reputation) ||
      !Number.isFinite(v.research) ||
      !Number.isFinite(v.deliveries))
  )
    throw Error('Invalid reputation')
  if (
    v.encounters?.live &&
    (![
      'shower',
      'flare',
      'distress',
      'convoy',
      'rift',
      'aurora',
      'fall',
      'tremor',
      'surge',
      'plasma',
      'nova',
      'eruption',
    ].includes(v.encounters.live.id) ||
      !Number.isFinite(v.encounters.live.end) ||
      !Number.isFinite(v.encounters.live.start))
  )
    throw Error('Invalid incident')
  if (
    v.version >= 6 &&
    (!Array.isArray(v.reports) ||
      !v.reports.every((x) => typeof x === 'string') ||
      !v.victories ||
      typeof v.victories !== 'object')
  )
    throw Error('Invalid log')
  let validSys = validID,
    check = (condition) => {
      if (!condition) throw Error('Invalid save data')
    }
  let base = initial(),
    isKey = (k) => validID(k.split('.')[0]) && /^\d+$/.test(k.split('.')[1])
  if (v.version < 4) {
    if (v.gear === 9) v.gear = gears.length - 1
    if (v.gear === 8) v.gear = gears.findIndex((g) => g[0] === 'Deep')
    v.suited = true
    v.cabin = null
  }
  if (v.samples !== undefined)
    check(
      v.samples &&
        typeof v.samples === 'object' &&
        !Array.isArray(v.samples) &&
        Object.values(v.samples).every(
          (f) => typeof f?.name === 'string' && typeof f.body === 'string',
        ),
    )
  if (v.version < 5) v.cargo = { iron: 0, stone: 0, ...v.cargo }
  if (v.version >= 4) {
    check(
      typeof v.suited === 'boolean' &&
        Number.isFinite(v.fuel) &&
        Number.isFinite(v.breath),
    )
    if (v.cabin)
      check(
        !['foot', 'eva'].includes(v.mode) &&
          ['x', 'z', 'yaw', 'pitch', 'walk'].every((k) =>
            Number.isFinite(v.cabin[k]),
          ),
      )
  }
  if (v.version >= 3) {
    check(
      Array.isArray(v.shipVel) &&
        v.shipVel.length === 3 &&
        v.shipVel.every(Number.isFinite),
    )
    check(Array.isArray(v.route) && v.returns && typeof v.returns === 'object')
    for (let a of Object.values(v.returns))
      check(Array.isArray(a) && a.length === 3 && a.every(Number.isFinite))
  }
  for (let field of ['cargo', 'up', 'settings']) {
    check(
      v[field] &&
        Object.keys(v[field]).length === Object.keys(base[field]).length,
    )
    for (let k in base[field])
      check(
        typeof v[field][k] === typeof base[field][k] &&
          (typeof base[field][k] !== 'number' || Number.isFinite(v[field][k])),
      )
  }
  for (let k of ['yaw', 'pitch', 'hull', 'paint']) check(Number.isFinite(v[k]))
  check(
    Array.isArray(v.notes) &&
      Array.isArray(v.visited) &&
      v.visited.every(validSys),
  )
  for (let k of ['sites', 'trust', 'names', 'harvest', 'records'])
    check(v[k] && typeof v[k] === 'object' && !Array.isArray(v[k]))
  for (let [k, r] of Object.entries(v.records))
    check(
      isKey(k) &&
        r.seed === k &&
        validSys(r.sys) &&
        Number.isInteger(r.idx) &&
        generate(r.sys).bodies[r.idx]?.seed === k &&
        typeof r.name === 'string',
    )
  for (let k of ['sites', 'names'])
    for (let text of Object.values(v[k])) check(typeof text === 'string')
  check(
    Object.values(v.trust).every(Number.isFinite) &&
      v.notes.every((a) => typeof a.text === 'string'),
  )
  check(
    v.build.every(
      (a) =>
        validSys(a.sys) &&
        (a.key === 'space'
          ? Array.isArray(a.p) && a.p.length === 3 && a.p.every(Number.isFinite)
          : isKey(a.key) && Number.isFinite(a.x) && Number.isFinite(a.z)),
    ),
  )
  check(
    ['landed', 'ground', 'foot'].includes(v.mode) ||
      (v.mode === 'eva' && v.surface)
      ? v.surface === v.sys + '.' + v.target
      : v.surface === null,
  )
  check(
    Object.entries(v.galleries).every(
      ([g, id]) =>
        validID(id) &&
        (v.visited.includes(id) || !!v.returns?.[g]) &&
        profile(id).g === g,
    ),
  )
  if (v.track?.kind === 'site')
    check(v.track.n?.length === 3 && v.track.n.every(Number.isFinite))
  else if (v.track && v.track.kind !== 'ring') check(validID(v.track.id))
  if (v.surface)
    check(v.anchor?.n?.length === 3 && v.anchor.n.every(Number.isFinite))
  if (v.anchor && v.surface) {
    let saved = v.visitedSites[v.surface]?.find((a) => a.key === v.anchor.key)
    if (saved) v.anchor = saved
  }
  disengage()
  limiter = ''
  loss = ''
  lastSafe = null
  passage = null
  exposure = []
  comms.stop(true)
  $('echo').hidden = true
  $('fatal').hidden = true
  extract = null
  ratio = 1
  boardFX = 0
  air = {}
  close = null
  speed = 0
  altitude = Infinity
  s.arrival = null
  recall = null

  sweepEnd = 0
  survey.reset()
  events.reset()
  delete s.encounters
  if (v.version < 9 && v.chapter > 5) v.chapter += chapters.length - 8
  // Imported voyages keep the range already earned, but new voyages must fit their own upgrades.
  if(v.version<10){
    v.training={reyes:v.chapter>=3,mined:v.chapter>=4,purchased:v.chapter>=4,sato:v.chapter>=7,marsAnalysis:v.chapter>=7}
    v.diveLight=v.chapter>=4
    v.up.drive=Math.max(v.up.drive,v.chapter>=9?3:v.chapter>=7?2:v.chapter>=4?1:0)
    // The old campaign may already be past these optional investigations.
  }
  Object.assign(s, base, { callCooldown: 0, rescueDelay: 0 }, v)
  hitFlash=0; lastDanger=''; lastTask=''; lastDamageTone=-100

  fieldPrompt = ''
  transitPose = null
  linkZone = -1
  fallAge = 0
  $('fatal').style.visibility = ''
  $('view').style.opacity = ''
  trip = null
  warp = jump = 0
  keys.clear()
  ui.open('')
  pos.fromArray(s.xyz)
  q.fromArray(s.q).normalize()
  vel.fromArray(s.velocity)
  ship.fromArray(s.ship)
  shipVel.fromArray(s.shipVel)
  anchorId = null
  aimed = null
  warnUntil = 0
  preflight = typeof v.rescue === 'string' ? v.rescue : null
  delete s.rescue
  s.parked = v.parked ?? s.mode === 'foot'
  lastIncome = Math.floor(s.time / 300)
  size()
  setupSystem()
  if (s.mode === 'landed' || (s.mode === 'flight' && s.hover)) checkpoint()
}
function observation(b, category, paid) {
  const coords = ground
    ? s.anchor.key + '  /  ' + pos.toArray().map(Math.round).join(' · ') + ' m'
    : s.sys +
      '  /  ' +
      pos
        .toArray()
        .map((v) => v.toFixed(1))
        .join(' · ') +
      ' km'
  const item = {
    name: b.name,
    seed: b.seed,
    sys: s.sys,
    idx: sys.bodies.indexOf(b),
    stellar: !!b.star,
    time: s.time,
    date: new Date().toISOString().slice(0, 10),
    coords,
    category,
    paid,
  }
  exposure.push(item)
  s.cargo.credits += paid
  s.cargo.data += b.kind === 'anomaly' ? 5 : 1
  s.research++
  return item
}
function record(b = target()) {
  const old = s.records[b.seed]
  if (old) {
    if (!old.photo) exposure.push(old)
    return false
  }
  const item = (s.records[b.seed] = observation(b, kind(b), reward(s, b)))
  toast('Recorded  /  ' + b.name + '  ·  +' + item.paid + ' CR')
  if (b.hole && s.sys === horizonID) s.readWell = true
  return true
}
function finding(b, code, name, detail, category, paid) {
  const key = b.seed + '_' + code
  if (s.finds[key]) return
  s.finds[key] = {
    ...observation(b, category, paid),
    name,
    detail,
    field: true,
    seed: key,
  }
  // Capture the record object that will actually be serialized.
  exposure[exposure.length - 1] = s.finds[key]
  toast(name + '  ·  +' + paid + ' CR')
  save()
}
function fieldScan() {
  const b = target(),
    l = ground.land
  if (ground.recorder && !s.recorder && pos.distanceTo(ground.recorder) < 80) {
    s.recorder = true
    finding(
      b,
      'recorder',
      'Last broadcast',
      'Embedded in the mast is a watch from the lost vessel. Its timing residuals describe a narrow, fictional passage through the horizon.',
      9,
      48,
    )
    soundfx.tone(95, 1280, 1)
    return true
  }
  if (
    l.cave(pos.x, pos.z) &&
    pos.x * l.caveSide - l.entrance > 55 &&
    pos.y < l.caveFloor(pos.x * l.caveSide - l.entrance) + 9
  ) {
    finding(
      b,
      'cave',
      'Fracture gallery',
      'The steep-sided corridor follows a fracture. The ceiling shields the floor from direct light.',
      4,
      18,
    )
    if (b.earth) programme.contract('gallery', 25, 'Gallery mapped')
    if (b.name === 'Mars') programme.contract('strata', 80, 'Under Argyre')
  }
  const animal = ground.wild.herd.find(
    (a) =>
      a.root.position.distanceTo(pos) < 30 &&
      a.root.position.clone().sub(pos).normalize().dot(fwd()) > 0.91,
  )
  if (animal) {
    finding(
      b,
      'grazer',
      b.earth ? 'Coastal grazer' : 'Crested runner',
      'A herd animal. Individuals feed at low speed and scatter as an observer closes in.',
      6,
      20,
    )
    programme.contract('life', 26, 'Animal documented')
  }
  const whale = ground.wild.whale
  if (
    air.depth > 1 &&
    whale?.visible &&
    whale.position.distanceTo(pos) < 38 &&
    whale.position.clone().sub(pos).normalize().dot(fwd()) > 0.85
  ) {
    programme.contract('song', 88, 'The deep choir')
    finding(
      b,
      'whale',
      'Pelagic filter feeder',
      'This large swimmer maintains clearance above the seabed and sweeps its fins in paired strokes.',
      7,
      27,
    )
  }
  return false
}
function pay(m = 0, c = 0, d = 0) {
  let a = s.cargo
  if (a.metal < m || a.crystal < c || a.data < d) {
    toast('Insufficient materials • Mine deposits or scan new contacts')
    return false
  }
  a.metal -= m
  a.crystal -= c
  a.data -= d
  return true
}
let nav = [],
  selected = null,
  nearby = [],
  extract = null,
  loss = '',
  air = {},
  close = null,
  altitude = Infinity,
  gearAnim = 0,
  boardFX = 0,
  contactAge = 0,
  safe = '',
  blast = 0,
  anchorId = null,
  aimed = null,
  warnUntil = 0,
  preflight = null,
  rollBlend = 0,
  brakingNow = false,
  lastCross = null
const fwd = () => V(0, 0, -1).applyQuaternion(q)
const look = (dir) =>
  new T.Quaternion().setFromRotationMatrix(
    new T.Matrix4().lookAt(
      V(),
      dir,
      Math.abs(dir.y) > 0.999 ? V(0, 0, 1) : V(0, 1, 0),
    ),
  )
const key = (k) => (s.cabin ? 0 : +keys.has(k))
function refresh() {
  nav = contacts(sys, pos)
  if (s.track?.kind === 'galaxy' && profile(s.track.id).g === s.galaxy)
    s.track = null
  if (s.track) {
    let tr = s.track
    if (tr.kind === 'site') {
      const b = target()
      selected = {
        ...tr,
        p: b.p.clone().addScaledVector(V().fromArray(tr.n), b.radius),
        radius: 0,
        name: 'Landing beacon',
        seed: b.seed + '~site',
      }
    } else if (tr.kind === 'ring') {
      let b = target()
      selected = {
        ...tr,
        p: ringPoint(b),
        radius: 0,
        name: 'Ring crossing',
        seed: b.seed + '~ring',
      }
    } else {
      let a = profile(tr.id),
        vol = tr.kind === 'galaxy' ? region(a.g) : null
      selected = {
        ...tr,
        g: a.g,
        p: vol ? centreOffset(sys, vol) : offset(sys, a),
        volume: vol,
        type: vol?.kind || a.type,
        radius: 0,
        name:
          tr.kind === 'galaxy'
            ? region(a.g).name
            : s.visited.includes(a.id)
              ? a.name
              : 'Signal ' + a.serial,
        seed: tr.id,
      }
      if (!nav.some((n) => n.id === tr.id && n.kind === tr.kind))
        nav.unshift(selected)
    }
  } else selected = null
  contactAge = 0
}
function changeFrame(id, local, discovered = true) {
  if (foot() && sys) ship.sub(offset(sys, profile(id)))
  s.sys = id
  anchorId = null
  aimed = null
  s.target = 0
  s.surface = null
  s.anchor = null
  pos.copy(local)
  if (discovered) {
    s.galaxy = profile(id).g
    if (!s.visited.includes(id)) s.visited.push(id)
    let g = profile(id).g
    if (!s.galleries[g]) {
      s.galleries[g] = id
      toast('New galaxy • ' + region(g).name + ' • return route unlocked')
    } else toast('Signal acquired • ' + profile(id).name)
  }
  let arriving = s.track?.id === id && s.track.kind !== 'galaxy'
  if (arriving || ['site', 'ring'].includes(s.track?.kind)) s.track = null
  setupSystem()
  if (arriving) {
    s.target = sys.bodies.indexOf(sys.primary)
    s.arrival = id
  } else s.arrival = null
  refresh()
}
function align() {
  if (ground) {
    rollBlend = 0
    s.pitch = 0
    rotate(0, 0, 0)
    return
  }
  let d = (selected || target()).p.clone().sub(pos).normalize()
  q.copy(look(d))
  aimed = selected || target()
}
function die(reason) {
  if (loss) return
  loss = reason
  comms.stop(true)
  passage = null
  disengage()
  keys.clear()
  extract = null
  blast = 1
  ui.open('')
  if (document.pointerLockElement) document.exitPointerLock()
  failure(reason, soundfx)
  transitPose = null
  fallAge = 0
  $('fatal').hidden = true
}
let hitFlash=0, lastDamageTone=-100, lastDanger="", lastTask=""
function damage(n, why) {
  if (loss || !(n > 0)) return
  const field = foot() ? 'suit' : 'hull'
  hitFlash=Math.min(1,hitFlash+n*.2+.015)
  if (s.time-lastDamageTone>1.35){
    lastDamageTone=s.time
    soundfx.burst(n>2?'impact':'crack')
    soundfx.tone(field==='suit'?160:220,85,.24)
  }
  s[field] = Math.max(0, s[field] - n)
  if (s[field] <= 0) die(why)
}
function escapeHole(b) {
  if (passage?.linked && passage.stable >= 1 && s.sys === horizonID) {
    passage.inside = true
    passage.age = 0
    keys.clear()
    $('echo').hidden = false
    soundfx.tone(820, 27, 2.8)
    return
  }
  passage = null
  die('Signal lost at the event horizon')
}
function environmentStep(b, alt, dt, velocity) {
  close = b
  altitude = alt
  air = environment(b, alt, velocity, s.time)
  let { temp, pressure, rad, heat } = air
  const waterBody = ground && [0, 2, 3].includes(b.type)
  const wet = !!waterBody && pos.y - 0.1 < ground.water(pos.x, pos.z)
  const oceanAir = waterBody && b.type === 3 && b.air === 'O₂ / H₂O'
  if (oceanAir) {
    pressure = air.pressure = 1
    temp = air.temp = clamp(temp, 2, 42)
  }
  s.freshAir = breathable(b, air, wet)
  if (!foot()) {
    s.oxygen = Math.min(100, s.oxygen + dt * 6)
    s.breath = 100
    s.fuel = Math.min(100, s.fuel + dt * 25)
  }
  const weather = ground
    ? ground.climate(pos.x, pos.z, s.time)
    : climate(b, pos.x - b.p.x, pos.z - b.p.z, s.time)
  if (ground || pressure) {
    Object.assign(air, weather)
    if (!oceanAir && foot() && weather.extreme > 0.3 && ground && !wet && !localBase()?.power) {
      air.hazard = 'EXTREME WIND • SEEK SHELTER'
      damage(
        dt * weather.extreme * (s.suited ? .28 / (1 + s.up.suit * 0.35) : 1.0),
        'Extreme storm',
      )
    }
    if (!wet && !oceanAir && foot() && !s.freshAir && weather.storm > 0.76)
      damage(dt * (weather.name === 'Hail' ? .45 : .05), 'Storm exposure')
  }
  ratio = b.hole ? Math.sqrt(clamp(alt / (alt + b.radius), 0.001, 1)) : 1
  if (foot() && b.hole && alt <= 0) {
    die('Event horizon crossed • telemetry lost')
    return
  }
  if (foot() && b.star && !b.hole && alt <= 0) {
    damage(dt * (s.suited ? 55 : 180), 'Stellar plasma')
    return
  }
  if (!foot()) {
    stress(s, b, alt, pos, air, dt, damage)
    if (b.gas && alt < 0 && !air.hazard)
      air.hazard = 'Dense fluid • reverse with S'
    return
  }
  let rate = heat + Math.max(0, temp - (foot() ? 110 : 820)) * 0.013 + rad * 1.5
  s.heat = clamp(s.heat + dt * (rate - (foot() ? 3 : 7)), 0, 150)
  if (foot()) {
    if (s.freshAir) {
      s.breath = 100
      s.oxygen = Math.min(100, s.oxygen + dt * 2)
      if(weather.extreme<.3 && s.suit>35)s.suit = Math.min(100, s.suit + dt * 0.16)
    } else if (s.suited) {
      s.oxygen = clamp(
        s.oxygen -
          (dt * (0.23 + (key('KeyL') ? 0.48 : 0))) / (1 + s.up.suit * 0.25),
        0,
        100,
      )
      if (!s.oxygen) damage(dt * 16, 'Suit oxygen exhausted')
    } else {
      s.breath = clamp(
        s.breath - dt * (wet ? 2 : pressure < 0.1 ? 14 : 7),
        0,
        100,
      )
      if (!s.breath)
        damage(
          dt * (wet ? 12 : 30),
          wet ? 'Drowning' : 'No breathable atmosphere',
        )
    }
    if (!s.suited && temp < -35)
      damage(dt * Math.min(12, (-35 - temp) * 0.08), 'Extreme cold')
    if (!s.suited && temp > 52)
      damage(dt * Math.min(45, (temp - 52) * 0.5), 'Extreme heat')
    if (!ground && pressure > 0.000001 && velocity > 2.5)
      damage(
        dt * Math.min(50, (velocity - 2.5) * Math.sqrt(pressure) * 6),
        'Atmospheric entry',
      )
  }
  let harm =
    Math.max(0, s.heat - 80) * 0.72 +
    Math.max(0, pressure - (foot() ? 4 : 40)) * 1.7 +
    Math.max(0, rad - 0.35) * 2

  if (foot() && temp < -200) harm += (-200 - temp) * 0.16
  if (foot() && b.hole)
    harm += Math.max(
      0,
      (4 * air.g) / (1000 * Math.max(0.01, b.radius + alt)) - 3,
    )
  if (harm > 0)
    damage(
      dt *
        Math.min(
          s.suited ? 65 : 200,
          harm / (s.suited ? 1 + s.up.suit * 0.4 : 1),
        ),
      b.hole
        ? 'Tidal stress'
        : pressure > 40
          ? 'Crushed by atmospheric pressure'
          : rad > 0.35
            ? 'Radiation exposure'
            : 'Thermal failure',
    )
}
function enterTerrain(b) {
  if (!ground && altitude < 10 && altitude > 0.5 && world) {
    const preview = $('entry')
    preview.width = renderer.domElement.width
    preview.height = renderer.domElement.height
    world.frame(pos, s.time)
    cam.quaternion.copy(q)
    cam.position.set(0, 0, 0)
    renderer.render(scene, cam)
    preview.getContext('2d').drawImage(renderer.domElement, 0, 0)
    preview.getAnimations().forEach((a) => a.cancel())
    preview.animate(
      [{ opacity: 1 }, { opacity: 0.9, offset: 0.18 }, { opacity: 0 }],
      { duration: 750, easing: 'ease-out' },
    )
  }
  const n = pos.clone().sub(b.p).normalize(),
    sites = (s.visitedSites[b.seed] ??= [])
  s.anchor = patch(b, n, sites)
  s.anchor.sunAngle ??= Math.asin(
    clamp(n.dot(sys.sun.clone().sub(b.p).normalize()), -1, 1),
  )
  let normal = V().fromArray(s.anchor.n),
    inv = frameFor(normal).invert()
  const local = (p) =>
    p
      .sub(b.p)
      .addScaledVector(normal, -b.radius)
      .applyQuaternion(inv)
      .multiplyScalar(1000)
  local(pos)
  if (foot()) {
    local(ship)
    shipVel.applyQuaternion(inv).multiplyScalar(1000)
  }
  vel.applyQuaternion(inv).multiplyScalar(1000)
  q.premultiply(inv)
  let d = fwd()
  s.yaw = Math.abs(d.y) > 0.99999 ? 0 : Math.atan2(-d.x, -d.z)
  s.pitch = Math.asin(clamp(d.y, -1, 1))
  s.target = sys.bodies.indexOf(b)
  s.track = selected = null
  if (!foot()) s.gear = Math.min(2, s.gear)
  s.surface = b.seed
  if (!foot()) s.mode = 'ground'
  s.arrival = null
  setupGround()
  ground.stream(pos)
  anchorId = null
  aimed = null
  rollBlend = 1
  speed = vel.length()
  altitude = pos.y * 0.001
  record()
  boardFX = 0
  toast(
    foot()
      ? 'Free fall • L fires suit thrusters'
      : 'Local flight • Y level • Ctrl descend • Space lift',
  )
}
function exitTerrain() {
  const b = target(),
    n = V().fromArray(s.anchor.n),
    mat = frameFor(n)
  const global = (p) =>
    p
      .multiplyScalar(0.001)
      .applyQuaternion(mat)
      .addScaledVector(n, b.radius)
      .add(b.p)
  global(pos)
  if (foot()) {
    global(ship)
    shipVel.applyQuaternion(mat).multiplyScalar(0.001)
  }
  vel.multiplyScalar(0.001).applyQuaternion(mat)
  q.premultiply(mat)
  leaveGround()
  speed = vel.length()
  scene.add(model)
  s.surface = null
  s.anchor = null
  if (!foot()) s.mode = 'flight'
  refresh()
  boardFX = 0.46
}
function walkIn(returning = false) {
  disengage()
  keys.clear()
  if (!returning) transitPose = { kind: 'rise', t: 0, duration: 1.6 }
  soundfx.tone(196, 73, 0.39)
  s.cabin = inside(returning)
  warnUntil = 0
  if (s.mode === 'ground') s.hover = true
  if (!ground && (vel.length() < 0.001 || vel.length() > 1e5)) s.hover = true
  s.breath = 100
  hidden = false
  drag = false
  $('notice').textContent = ''
}
function leaveCabin(now = false) {
  if (!s.cabin || transitPose) return
  if (!now) {
    soundfx.burst('hatch')
    transitPose = {
      kind: 'sit',
      t: 0,
      duration: 1.48 + Math.max(0, 2 - s.cabin.z) * 0.38,
    }
    return
  }
  s.cabin = null
  keys.clear()
  warnUntil = 0
  drag = false
  boardFX = 0.15
}
function hatch() {
  if (!ground && vel.length() > 1e5)
    return toast('Warp interlock • return to helm and brake with X')
  if (
    (!s.freshAir ||
      air.depth > 0 ||
      air.storm > 0.7 ||
      (!ground && vel.length() > 0.05) ||
      (ground && s.mode !== 'landed' && altitude > 0.008)) &&
    clock >= warnUntil
  ) {
    warnUntil = clock + 4
    return toast(
      (!s.suited && !s.freshAir
        ? 'Lethal exposure • no suit'
        : air.extreme>.3 ? air.name+' • extreme winds, wait in shelter or wear suit' : air.depth>0 ? 'Submerged exit • wear suit' : 'Hazardous exit') + ' • press F again within 4 s',
    )
  }
  const c = s.cabin
  leaveCabin(true)
  s.heat = 0
  release()
  if (!foot()) s.cabin = c
  else {
    transitPose = { kind: 'exit', t: 0, duration: 2.25, from: c }
    save()
  }
}
function use() {
  if (foot()) return release()
  if (!s.cabin) return walkIn()
  const site = stationAt(s.cabin)
  if (site === 'Helm') return leaveCabin()
  if (site === 'Airlock') return hatch()
  if (site === 'Locker') {
    transitPose={kind:'suit',t:0,duration:1.8,equip:!s.suited}
    soundfx.burst('hatch')
    $('hatchFX').animate(
      [
        { transform: 'scaleY(0)' },
        { transform: 'scaleY(.96)', offset: 0.48 },
        { transform: 'scaleY(0)' },
      ],
      { duration: 860, easing: 'ease-in-out' },
    )
    warnUntil = 0
    return toast(
      transitPose.equip ? 'Sealing pressure suit' : 'Removing pressure suit',
    )
  }
  if (site === 'Refill') {
    s.fuel = s.suit = s.oxygen = s.breath = 100
    return toast('Oxygen filled • thrusters charged • health restored')
  }
  toast('Move closer to a station')
}
function release() {
  let b = target()
  if (!foot()) {
    preflight = snapshot()
    s.hover = false
    warnUntil = 0
    s.parked = s.mode === 'landed'
    shipVel.copy(vel)
  }
  if (s.mode === 'landed') {
    soundfx.burst('hatch')
    ship.copy(pos)
    s.parkYaw = s.yaw
    s.mode = 'foot'
    let ok = false
    for (let i = 0; i < 12; i++) {
      let a = s.yaw + (i * Math.PI) / 6
      pos.copy(ship).add(V(Math.sin(a) * 9, 0, Math.cos(a) * 9))
      pos.y =
        Math.max(
          ground.height(pos.x, pos.z),
          ground.ice(pos.x, pos.z) ? ground.sea(pos.x, pos.z) : -Infinity,
        ) + 1.77
      if (
        !ground
          .obstacles(pos)
          .some(
            (c) =>
              Math.hypot(pos.x - c.x, pos.z - c.z) < (c.box ? 5 : c.r + 0.45),
          )
      ) {
        ok = true
        break
      }
    }
    if (!ok) {
      pos.copy(ship)
      s.mode = 'landed'
      return toast('Exit obstructed')
    }
    s.pitch = 0
    rotate(0, 0, 0)
    boardFX = 0.6
    toast('R  pulse terrain  •  H  extract rock or timber')
  } else if (s.mode === 'ground') {
    s.parkYaw = s.yaw
    s.parkQuat = q.toArray()
    ship.copy(pos)
    s.mode = 'eva'
    pos.addScaledVector(fwd(), -9)
    pos.y = Math.max(pos.y, ground.height(pos.x, pos.z) + 1.77)
    toast('EVA • K recalls Skylark • F boards')
  } else if (
    ground &&
    foot() &&
    ground.site.distanceTo(pos) < 6 &&
    !s.sites[b.seed]
  ) {
    s.sites[b.seed] = b.earth
      ? 'The recorder is answering us through a mineral resonance. A sample from this coast will separate the carrier from the voices.'
      : pick(rng(b.seed), [
          'The archive remembers an ocean that evaporated before the first chart.',
          'A greeting loops from the opposite end of a fold.',
          'The third moon is missing from the sky. Its orbit survives in this inscription.',
        ])
    s.cargo.data += 4
    s.cargo.crystal += 1
    s.cargo.credits += 3
    record()
    save()
    toast('Decoded • +4 data • +1 crystal • +3 cr')
  } else if (foot()) {
    if (recall) return toast('Wait for touchdown')
    if (ship.distanceTo(pos) > (ground ? 12 : 0.012))
      return toast('Move within 12 m of Skylark')
    const rel = pos
      .clone()
      .sub(ship)
      .multiplyScalar(ground ? 1 : 1000)
    const rot = ground
      ? new T.Quaternion().setFromAxisAngle(V(0, 1, 0), s.parkYaw || 0)
      : new T.Quaternion().fromArray(s.parkQuat || q.toArray())
    rel.applyQuaternion(rot.invert())
    if (ground && s.parked && (rel.z < 4.5 || Math.abs(rel.x) > 4.5))
      return toast('Walk to the rear ramp • between engines')
    transitPose = { kind: 'board', t: 0, duration: 2.1, start: rel }
    pos.copy(ship)
    s.mode = ground ? (s.parked ? 'landed' : 'ground') : 'flight'
    vel.copy(shipVel)
    s.hover = false
    preflight = null
    s.parked = false
    boardFX = 0.55
    if (ground) {
      s.yaw = s.parkYaw || 0
      s.pitch = 0
      rotate(0, 0, 0)
    } else if (s.parkQuat) q.fromArray(s.parkQuat)
    soundfx.burst('hatch')
    walkIn(true)
  } else {
    if (vel.length() > 1e5)
      return toast('Disengage warp • brake below 100,000 km/s')
    s.mode = 'eva'
    ship.copy(pos)
    s.parkQuat = q.toArray()
    pos.addScaledVector(fwd(), -0.008)
    boardFX = 0
    toast(
      s.suited
        ? 'EVA • Space for thrust • F to board'
        : 'No suit • F to reboard',
    )
  }
}
function findOre() {
  if (s.cabin || (ground && !foot())) return null
  let forward = fwd(),
    best = null,
    score = Infinity
  const items = ground ? ground.resources : nearby
  for (let n of items) {
    if (n.loose || s.harvest[n.id]) continue
    let d = ground
      ? n.pos
          .clone()
          .add(V(0, n.size ? 0 : 0.8, 0))
          .sub(pos)
      : n.pos.clone()
    let r = d.length(),
      dot = forward.dot(d.clone().normalize())
    if (
      r > (ground ? 9 : 135) ||
      dot < 0.78 ||
      r * Math.sqrt(Math.max(0, 1 - dot * dot)) >
        (ground ? (n.size ? Math.max(0.36, n.size) : 1.12) : n.r + 1.5)
    )
      continue
    const rank = r * (1 - dot) * 16 + r * 0.08
    if (rank < score) {
      score = rank
      best = {
        id: n.id,
        dir: d,
        material:
          n.material ||
          (rng(n.id)() < 0.14
            ? 'alloy'
            : rng(n.id)() < 0.52
              ? 'metal'
              : 'crystal'),
      }
    }
  }
  return best
}
function mining(dt) {
  if (!key('KeyH')) {
    extract = null
    return
  }
  let node = findOre()
  if (!node) {
    if (extract) toast('Extraction interrupted')
    extract = null
    return
  }
  if (extract?.id !== node.id) {
    extract = { ...node, p: 0 }
    soundfx.tone(145, 680, 0.46)
  }
  extract.dir = node.dir
  extract.p +=
    (dt * (1 + s.up.laser * 0.25)) /
    (node.material === 'iron' ? 3.1 : node.material === 'stone' ? 1.25 : 2.4)
  if (extract.p >= 1) {
    s.harvest[node.id] = true
    if (ground) ground.stream(pos, true)
    const amount = ['pearl', 'alloy', 'iron', 'stone'].includes(node.material)
      ? 1
      : 2 + Math.floor(s.up.laser / 2)
    s.cargo[node.material] += amount
    if(ground&&target().earth) s.training.mined=true
    if (node.id?.toString().startsWith('seam/')) {
      const k = node.id.slice(5)
      if (s.samples[k] && !s.victories['seam-report/'+k]) {
        s.victories['seam-report/'+k]=1
        s.cargo.data += 1
        s.cargo.credits += 8
      }
      if (target().name === 'Mars' && node.material === 'alloy')
        programme.contract('foundry', 72, 'Argyre metallurgy')
    }
    const timber = node.material === 'timber'
    if (ground || close)
      finding(
        ground ? target() : close,
        node.material,
        node.material[0].toUpperCase() + node.material.slice(1),
        timber
          ? 'A fibrous trunk. Harvested timber can brace the solar array.'
          : 'Physical extraction confirmed. Local yield and trade value vary by region.',
        timber ? 5 : 8,
        ['alloy', 'pearl'].includes(node.material) ? 16 : 0,
      )
    soundfx.burst('chip')
    soundfx.tone(432, 900)
    toast(
      'Recovered • +' +
        amount +
        ' ' +
        node.material +
        (node.id?.toString().startsWith('seam/')
          ? s.samples[node.id.slice(5)]
            ? '  /  sample-linked deposit'
            : ''
          : ''),
    )
    extract = null
    save()
  }
}
function loose() {
  return (
    ground &&
    foot() &&
    ground.resources.find(
      (n) => n.loose && !s.harvest[n.id] && pos.distanceTo(n.pos) < 3.4,
    )
  )
}
function actPinRelease() {
  s.beacon = null
  save()
  if (ui.page) ui.open(ui.page, true)
  toast('Pin released • tracking nearest trace')
}
function marketContact(){
 const b=target()
 if(ground&&foot()&&ground.resident(pos)==='Quartermaster')return merchantName(b)
 if(!ground&&!foot()&&b.kind==='station'&&pos.distanceTo(b.p)<=b.radius+Math.max(.12,standOff(b)*1.5)&&vel.length()<.15)return merchantName(b)
 return null
}
function workshopAccess(){
 return !!(s.cabin || (!foot()&&!ground) || s.mode==='landed' || localBase()?.power || marketContact())
}
function act(cmd, val, which, idx) {
  let b = target(),
    a = s.cargo
  if (loss || passage || (trip && cmd !== 'settings')) return
  if (transitPose) return
  s.runtime.market=marketContact()
  s.runtime.workshop=workshopAccess()
  if(cmd==='vendorTrack'){s.vendorTrack=true;ui.open('');return toast(ground?.contact('Quartermaster')?'Supply depot tracked • follow beacon':'No local depot • visit an inhabited world or station')}
  if (cmd === 'unstuck') return recoverLocal()
  if (cmd === 'unpin') return actPinRelease()
  if (cmd === 'scan' && ui.page) ui.open('')
  if (cmd === 'preview') {
    if (!ground || s.mode !== 'foot')
      return toast('Disembark to survey the site')
    placing = true
    ui.open('')
    keys.clear()
    return toast('Walk or turn to position • F build  /  Esc cancel')
  }
  if (placing && cmd === 'use') return act('build')
  if (cmd === 'persist') return save()
  if (cmd === 'module') {
    const base = localBase()
    if (!base) return toast('Stand within 14 m of a field habitat')
    if (val === 'power') {
      if (base.power) return toast('Solar array installed')
      if (a.timber >= 2 && a.metal >= 1) {
        a.timber -= 2
        a.metal--
      } else if (!pay(2)) return
      base.power = true
    } else if (val === 'lab') {
      if (!base.power || base.lab)
        return toast('Install solar first • one lab per habitat')
      if (!pay(2, 1, 1)) return
      base.lab = true
    } else if (val === 'service') {
      if (!base.power) return toast('Install the solar array')
      s.oxygen = s.fuel = s.suit = s.breath = 100
      s.heat = 0
      soundfx.tone()
      ui.open('')
      save()
      return toast('Habitat connected • reserves restored')
    } else if (val === 'process') {
      if (!base.lab || s.cargo.data < 2)
        return toast('A lab and 2 data required')
      s.cargo.data -= 2
      s.cargo.crystal++
      s.cargo.credits += 3
      if(b.name==='Mars'&&s.chapter===6&&s.contracts.Marspost&&!s.training.marsAnalysis){
        s.training.marsAnalysis=true
        a.credits+=65; a.data+=2; a.alloy++
        comms.say('Sato','The clocks agree. This signal points to Aurelia. Fit the next drive and take the readings there.')
      }
      ui.open('')
      save()
      return toast('Lab analysis • +1 crystal  +3 CR')
    } else return
    setupGround()
    save()
    ui.open('')
    return toast('Habitat upgraded')
  }
  if (cmd === 'tech') {
    if(!workshopAccess())return toast('A workshop is required')
    const flag = val === 'scanner' ? 'surveyBoost' : 'stabilizerMesh'
    if (s[flag]) return toast('Already installed')
    if(a.credits<FIT_COST[flag])return toast('Insufficient credits')
    if (!pay(0, 0, flag === 'surveyBoost' ? 3 : 5)) return
    a.credits-=FIT_COST[flag]
    s[flag] = true
    save()
    ui.open('cargo', true)
    return toast('Research installed')
  }
  if (cmd === 'brief') {
    s.briefing = !s.briefing
    save()
    ui.open('settings', true)
    return
  }
  if (cmd === 'mouse') {
    ui.open('')
    $('view')
      .requestPointerLock?.()
      ?.catch(() => toast('Mouse lock unavailable • drag to steer'))
    return
  }
  if (cmd === 'ending') {
    if (!objective(s).done || s.ending || !['public', 'archive'].includes(val))
      return
    s.ending = val
    if (val === 'public') s.reputation += 10
    else a.alloy += 3
    a.credits += 25
    soundfx.tone(183, 1100, 0.7)
    save()
    ui.open('journal', true)
    return toast('The lost survey • +25 CR')
  }
  if (cmd === 'answer') {
    if (!s.runtime.resident || !foot() || ground?.resident(pos)!==s.runtime.resident || s.runtime.resident==='Quartermaster') return
    if (s.runtime.resident === 'Reyes') {
      if (val !== 'bell' || s.contracts.bellReturn || !s.contracts.Earthpost)
        return
      a.alloy++
      programme.contract('bellReturn', 95, 'Blackwater • recording delivered')
      ui.open('')
      return
    }
    const key = 'contact' + s.anchor.key
    if (s.victories[key])
      return toast('Thank you, Skylark. Your relay is still online.')
    if (val === 'share') {
      if (a.data < 1) return toast('Seal a sample first • 1 data required')
      a.data--
      s.trust[b.seed] = (s.trust[b.seed] || 0) + 4
      s.reputation += 2
      a.metal += 2
    } else if (val === 'supply') {
      if (a.timber < 2) return toast('Hold H on a trunk to recover timber')
      a.timber -= 2
      a.crystal++
      s.reputation++
    } else return
    s.victories[key] = 1
    save()
    ui.open('')
    return toast(
      val === 'share'
        ? 'Survey shared • received 2 metal'
        : 'Supply accepted • received 1 crystal',
    )
  }
  if (drone && cmd !== 'scout' && cmd !== 'scan') return
  if (cmd === 'scout') {
    if (drone) {
      drone = null
      hidden = false
      keys.clear()
      $('scout').hidden = true
      ground.stream(pos)
      return
    }
    if (!ground || !foot() || s.cabin)
      return toast('Deploy the survey drone on foot')
    drone = scout(s, pos)
    keys.clear()
    soundfx.tone(155, 760, 0.3)
    return
  }
  if (drone && cmd === 'scan') {
    const site = nearestSample(ground, drone.pos, s, false, false)
    if (!site) return toast('Move within scanner range of a trace')
    if (site.key === s.beacon?.key) return actPinRelease()
    s.beacon = { key: site.key, patch: s.anchor.key }
    save()
    return toast('Site pinned • 5 to return')
  }
  if (cmd === 'erase') {
    if (
      !confirm(
        'Delete this browser’s V11 autosave, previous voyage and checkpoint?',
      )
    )
      return
    try {
      for (const k of ['autosave', 'previous', 'checkpoint'])
        localStorage.removeItem('cosmos.v11.' + k)
      restore(safe)
      save()
      toast('V11 reset • fresh flight at Earth')
    } catch {
      toast('Storage unavailable')
    }
    return
  }
  if (cmd === 'signal' || cmd === 'return') {
    const id = cmd === 'signal' ? val : s.galleries[val]
    if (ground || s.mode !== 'flight' || s.cabin)
      return toast('Launch into space to plot a course')
    if (!id || id === s.sys) return toast('Already here')
    if (
      cmd === 'signal' &&
      !(id === horizonID && s.chapter >= 11) &&
      !signals(sys.g).some((o) => o.id === id)
    )
      return
    disengage()
    s.track = { id, kind: 'system' }
    s.arrival = null
    aimed = null
    refresh()
    ui.open('')
    return toast('Course plotted  ·  Y face  /  W thrust  /  U autopilot')
  }
  if (cmd === 'refine' || cmd === 'sift') {
    if(!workshopAccess())return toast('Refining requires a workshop')
    const [from, n, to] = cmd==='sift'?['stone',12,'crystal']:['iron',3,'metal']
    if (a[from] < n) return toast('Mine ' + n + ' ' + from + ' first')
    a[from] -= n
    a[to]++
    save()
    ui.open('cargo', true)
    return toast('+1 ' + to)
  }
  if (cmd === 'optics' || cmd === 'dampers') {
    if(!marketContact())return toast('Find a supply depot or commercial station')
    const k = cmd === 'optics' ? 'visor' : 'stabilizer',
      price = FIT_COST[k]
    if (s[k]) return toast('Already installed')
    if (a.credits < price)
      return toast('Earn credits with 2 • collect a survey sample')
    a.credits -= price
    s[k] = true
    if (k === 'visor') s.spectrum = true
    save()
    if (ui.page) ui.open(ui.page, true)
    return toast(
      k === 'visor'
        ? 'Spectral optics on • 1 to toggle'
        : 'Gust stabilizers active',
    )
  }
  if (cmd === 'vision') {
    if (!s.visor) return toast('Spectral optics available in the Equipment shop')
    s.spectrum = !s.spectrum
    save()
    if (ui.page) ui.open(ui.page, true)
    return toast(s.spectrum ? 'Spectral optics on' : 'Natural light')
  }
  if (cmd === 'use' && survey.seal()) return
  if (cmd === 'scan' && ground) {
    if (fieldScan()) return
    sweepEnd = s.time + 18
    scan = 1
    if (!foot()) {
      soundfx.tone(156, 810, 0.56)
      return toast('Terrain survey · local landmarks tagged')
    }

    scan = 1
    survey.sweep(ground, pos, fwd())
    return
  }
  if (cmd === 'sample') {
    const body = ground ? b : close
    if (!body || s.cabin) return
    if (ground) {
      if (!foot()) return toast('Disembark to collect samples')
      const trinket = !survey.rig && loose()
      if (trinket) {
        s.harvest[trinket.id] = true
        s.cargo[trinket.material]++
        ground.stream(pos, true)
        save()
        return toast('Recovered lost cache • +1 ' + trinket.material)
      }
      if (!nearestSample(ground, pos, s))
        return survey.sweep(ground, pos, fwd())
    }
    if (!ground && !probe(body, altitude, s)?.ready)
      return toast('Enter a survey band first')
    if (!keys.has('Digit2')) toast('Hold 2 to collect • F seals the sample')
    return
  }
  if (cmd === 'liftInfo') return toast('Hold Space to climb or Ctrl to descend')
  if (s.cabin && cmd === 'helm') return leaveCabin()
  if (
    s.cabin &&
    [
      'hover',
      'orbit',
      'pin',
      'pilot',
      'cycle',
      'camera',
      'recall',
      'bearing',
      'point',
      'return',
      'fast',
    ].includes(cmd)
  )
    return toast('Return to the helm first')
  if (cmd === 'pilot') {
    if (!ground && !pilot && close && (close.gas || close.star) && altitude < 0)
      return toast('Steer manually through the interior · S for reverse')
    if (pilot) {
      disengage('Autopilot off • holding')
      s.hover = true
      return
    }
    if (foot() || s.mode === 'landed') return toast('Autopilot requires flight')
    if (ground) {
      if (air.depth > 0) return toast('Surface before auto landing')
      pilot = descending = true
      s.hover = true
      keys.clear()
      s.gear = 2
      return toast('Auto landing • X to abort')
    }
    const o = selected || target()
    if (dst(o) / gears[maxGear(s)][1] > 450 && maxGear(s) < 13)
      return toast(
        'Insufficient installed drive range • fit an upgrade at Workshop (I)',
      )
    if (o.kind === 'galaxy' && s.galaxy === o.g)
      return toast('Inside galaxy • select a star')
    descending = !!(s.hover && o.land && dst(o) <= standOff(o) + 18)
    pilot = true
    keys.clear()
    s.hover = false
    s.arrival = null
    aimed = null
    return toast('Autopilot • ' + o.name + ' • X to stop')
  }
  if (
    pilot &&
    ['pin', 'cycle', 'hover', 'orbit', 'bearing', 'return'].includes(cmd)
  )
    disengage()
  if (cmd === 'jumpInfo')
    return toast('Space jumps • hold L for suit jets • Space swims up')
  if (cmd === 'thrustInfo')
    return toast('Hold W to accelerate • X to brake • wheel to shift')
  if (cmd === 'zoomIn' || cmd === 'zoomOut' || cmd === 'autoRange') {
    s.zoom =
      cmd === 'autoRange'
        ? 0
        : clamp(s.zoom + (cmd === 'zoomIn' ? -1 : 1), -10, 10)
    return toast(
      s.zoom
        ? 'Radar range × ' + (4 ** s.zoom).toPrecision(2)
        : 'Radar • automatic range',
    )
  }
  if (cmd === 'hover' && !foot()) {
    if (!ground && close?.hole && dst(close) < close.radius * 14) {
      s.hover = false
      return toast('Gravity exceeds station keeping · steer outward')
    }
    s.hover = !s.hover
    if (s.hover) vel.setScalar(0)
    return toast(s.hover ? 'Station keeping engaged' : 'Free coast')
  }

  if (cmd === 'recall' && foot()) {
    if (recall) return toast('Skylark inbound')
    if (rangeM() > 600)
      return toast('No link • ' + Math.ceil(rangeM()) + ' m / 600 m')
    if (s.callCooldown > 0)
      return toast('Recall charging • ' + Math.ceil(s.callCooldown) + ' s')
    const start = ship.clone()
    ship.copy(pos).addScaledVector(fwd(), ground ? 7 : 0.007)
    if (ground) {
      let blocked = true
      for (let j = 0; j < 24 && blocked; j++) {
        const a = s.yaw + Math.PI + j * 2.4
        ship.copy(pos).add(V(Math.sin(a) * 9, 0, Math.cos(a) * 9))
        ship.y = Math.max(ship.y, ground.height(ship.x, ship.z) + 2.4)
        blocked = ground
          .obstacles(ship)
          .some(
            (o) =>
              ship.y < o.h + 2 &&
              Math.hypot(ship.x - o.x, ship.z - o.z) < (o.box ? 7 : o.r + 2.8),
          )
      }
      if (blocked) {
        ship.copy(start)
        return toast('No clear landing site nearby')
      }
      s.parkYaw = Math.atan2(pos.x - ship.x, pos.z - ship.z)
      s.parkQuat = new T.Quaternion()
        .setFromAxisAngle(V(0, 1, 0), s.parkYaw)
        .toArray()
    }
    shipVel.copy(vel)
    s.parked = false
    const end = ship.clone(),
      distance = start.distanceTo(end) * (ground ? 1 : 1000)
    ship.copy(start)
    s.callCooldown = 90
    recall = {
      start,
      end,
      arc: ground ? Math.min(140, 9 + distance * 0.29) : 0.007,
      p: 0,
      duration: clamp(2.1 + Math.log1p(distance) * 0.52, 2.5, 8),
    }
    soundfx.tone(88, 334, 1.6)
    return toast('Skylark inbound • ' + Math.ceil(recall.duration) + ' s')
  }
  if (cmd === 'orbit' && (ground || foot()))
    return toast('Climb to space in Skylark first')
  if (cmd === 'orbit' && !ground && !foot()) {
    const b = source(sys, pos),
      r = pos.clone().sub(b.p),
      d = r.length()
    if (d <= b.radius + (b.atmo || 0) || (b.hole && d < 3 * b.radius))
      return toast('Climb clear of atmosphere or horizon')
    const n = r.normalize()
    let t = vel.clone().addScaledVector(n, -vel.dot(n))
    if (t.lengthSq() < 0.000001) t = fwd().addScaledVector(n, -fwd().dot(n))
    if (d > Math.max(1e6, b.radius * 150) && b !== sys.primary)
      return toast('Move closer to the body before orbit insertion')
    if (d > LY * 0.01) return toast('Approach a local body first')
    s.arrival = null
    keys.clear()
    aimed = null
    s.track = selected = null
    s.target = sys.bodies.indexOf(b)
    anchorId = b.seed
    if (t.length() < 0.01)
      t.crossVectors(n, Math.abs(n.y) > 0.99 ? V(1, 0, 0) : up)
    vel.copy(t).setLength(Math.sqrt((6.6743e-20 * b.mass) / d))
    s.hover = false
    return toast('Circular insertion • ' + b.name)
  }
  if (cmd === 'bearing' && !ground?.wellDirection) {
    if (ground || foot()) return toast('Available in spaceflight')
    let best = reticle(fwd())
    if (!best) return toast('No contact under reticle')
    if (best.id) act('pin', best.id)
    else act('pin', 'local', null, sys.bodies.indexOf(best))
    return
  }
  if (cmd === 'bearing' && ground?.wellDirection) {
    const dir = ground.wellDirection()
    s.yaw = Math.atan2(-dir.x, -dir.z)
    s.pitch = Math.asin(clamp(dir.y, -0.998, 0.998))
    rotate(0, 0, 0)
    return toast('Central mass bearing   ·   Y to level')
  }
  if (cmd === 'point') {
    align()
    return
  }
  if (cmd === 'assist') {
    s.assist = !s.assist
    toast('Flight assist ' + (s.assist ? 'on' : 'off'))
    return
  }
  if (cmd === 'pin') {
    aimed = null
    if (ground) return toast('Exit the atmosphere first')
    if (val === 'site') {
      const site = s.visitedSites[b.seed]
        ?.filter((p) => p.landed)
        .sort((a, b) => b.landingTime - a.landingTime)[0]
      if (!site) return toast('No landing beacon')
      s.track = { kind: 'site', n: site.n }
    } else if (val === 'ring' && b.rings) s.track = { kind: 'ring' }
    else if (val === 'local') {
      if (!sys.bodies[idx]) return
      s.target = idx
      s.track = null
    } else if (validID(val)) {
      let item = nav.find((a) => a.id === val && !a.inside)
      if (!item && !s.visited.includes(val)) return
      s.track = { kind: item?.kind || 'system', id: val }
    } else return
    s.arrival = null
    refresh()
    ui.open('')
    toast('Bearing marked • Y to face • W to fly')
    return
  }
  if (cmd === 'close') {
    ui.open('')
    return
  }
  if (['map', 'settings', 'journal', 'cargo', 'trade', 'shop', 'scan'].includes(cmd)) {
    if (document.pointerLockElement) document.exitPointerLock()
    if (cmd === 'scan') {
      if (selected?.kind === 'system') selected.name = profile(selected.id).name
      if (selected)
        return toast(
          'Deep signal • ' +
            selected.name +
            ' • ' +
            selected.type +
            ' • approach to survey',
        )
      const distance = pos.distanceTo(b.p)
      if (distance > Math.max(b.radius * 3.6, standOff(b) * 1.7 + b.radius))
        return toast('Signal too weak  ·  U to approach before scanning')
      if (b.p.clone().sub(pos).normalize().dot(fwd()) < 0.93)
        return toast('Face the target with Y, then scan')
      if (b.hole && s.sys === horizonID) s.readWell = true
      record()
      programme.tick()
      scan = 1
      soundfx.tone(180, 1340, 0.63)
      save()
    }
    keys.clear()
    if (cmd === 'scan') return
    $('notice').textContent = ''
    // A scanner key and a menu key can arrive between animation frames.
    // Finish the pending photograph before the menu pauses rendering.
    if (exposure.length && !ui.page) render()
    ui.open(ui.page === cmd ? '' : cmd)
    return
  }
  if(cmd==='use'&&foot()&&ground?.resident(pos)){
    const who=ground.resident(pos)
    s.runtime.resident=who
    if(who==='Quartermaster')s.vendorTrack=false
    comms.say(who,who==='Reyes'?'Welcome, Skylark. The coastal vault is transmitting again.':who==='Sato'?'Welcome to Argyre. The relay needs a field engineer.':who==='Quartermaster'?'Welcome to the supply depot. Need equipment or raw materials?':'Welcome, explorer.')
    keys.clear()
    ui.open('dialogue')
    return
  }
  if(cmd==='talkAccept'){
    const who=ground?.resident(pos)
    if(!foot()||who!==s.runtime.resident)return toast('Move closer to the crew member')
    if(who==='Reyes'&&!s.training.reyes){s.training.reyes=true;toast('Reyes • investigate the vault beside us.')}
    if(who==='Sato'&&!s.training.sato){s.training.sato=true;a.credits+=18;toast('Sato • field commission +18 CR')}
    save();ui.open('');programme.tick();return
  }
  if (cmd === 'use' && localBase() && ship.distanceTo(pos) > 12)
    return ui.open('cargo')
  if (cmd === 'use') return use()
  if (cmd === 'mine') return toast('Aim at a rock or trunk • hold H')
  if (cmd === 'camera') {
    if (!foot()) s.third = !s.third
    return
  }
  if (cmd === 'cycle') {
    aimed = null
    if (!ground) {
      if (pos.length() > LY * 0.01) {
        const near = nav.filter((o) => !o.inside).slice(0, 14)
        if (near.length) {
          const i = near.findIndex(
            (o) => o.id === selected?.id && o.kind === selected?.kind,
          )
          const n = near[(i + 1) % near.length]
          s.track = { kind: n.kind, id: n.id }
          refresh()
          toast(selected.name)
          return
        }
      }
      s.arrival = null
      s.track = selected = null
      const sorted = radarOrder(sys, pos)
      const i = sorted.indexOf(target())
      s.target = sys.bodies.indexOf(sorted[(i + 1) % sorted.length])
      toast(bodyName(s, target()))
    }
    return
  }
  if (cmd === 'fresh' || cmd === 'swap') {
    try {
      const previous = snapshot()
      const data =
        cmd === 'fresh' ? safe : localStorage.getItem('cosmos.v11.previous')
      if (!data) return toast('No previous voyage')
      storeVoyage('cosmos.v11.previous', previous)
      restore(data)
      save()
      toast(
        cmd === 'fresh' ? 'Sol • previous voyage retained' : 'Voyages swapped',
      )
    } catch {
      toast('Could not switch voyages • check storage')
    }
    return
  }
  if (cmd === 'save') {
    save(true)
    return
  }
  if (cmd === 'load') {
    try {
      restore(localStorage.getItem('cosmos.v11.checkpoint'))
      toast('Checkpoint restored')
    } catch {
      toast('No valid checkpoint yet')
    }
    return
  }
  if (cmd === 'export') {
    let url = URL.createObjectURL(
        new Blob([snapshot()], { type: 'application/json' }),
      ),
      a = document.createElement('a')
    a.href = url
    a.download = 'Echoes-voyage.json'
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 5000)
    return
  }
  if (cmd === 'read') {
    val.text().then((data) => {
      try {
        restore(data)
        toast('Voyage loaded')
      } catch {
        toast('Invalid save file')
      }
    })
    return
  }
  if (cmd === 'full') {
    ;(document.fullscreenElement
      ? document.exitFullscreen()
      : document.documentElement.requestFullscreen()
    ).catch(() => toast('Fullscreen unavailable'))
    return
  }
  if (cmd === 'audio') {
    s.settings.audio = !s.settings.audio
    soundfx.start()
  }
  if (cmd === 'invert') s.settings.invert = !s.settings.invert
  if (cmd === 'preferences') {
    if (val === 'mix' || val === 'fx') {
      save()
      return
    }
    resolution = 1
    size()
    if (ground) setupGround()
  }
  if (cmd === 'craft') {
    if(!workshopAccess())return toast('Board Skylark, approach Quartermaster or use a powered habitat')
    if(val==='drive'&&s.up.drive>=driveEligible(s))return toast('Engineer has not released the next drive blueprint. Continue the active investigation.')
    const rare=rarePart(s,val)
    if(rare&&!a[rare])return toast('Final tier requires '+rare+' • '+(rare==='pearl'?'explore deep seabeds':'survey Mars, moons or meteorites'))
    if (s.up[val] >= 3) return toast('Fully upgraded')
    const need=recipe(s,val)
    if(Object.entries(need).some(([k,v])=>a[k]<v))return toast('Missing recipe materials or credits')
    for(const [k,v] of Object.entries(need))a[k]-=v
    s.up[val]++
    toast(
      {
        drive: 'Drive installed • '+(maxGear(s)+1)+' travel ranges available',
        laser: 'Extraction speed +25%',
        suit: 'Walk speed +13% • stronger shielding',
      }[val],
    )
    soundfx.tone()
  }
  if (cmd === 'repair') {
    if (foot() && !localBase()?.power)
      return toast('Board Skylark or connect to a powered habitat')
    s.suit = 100
    if (s.hull < 100) {
      if (a.metal > 0) a.metal--
      else if (a.credits >= 8) a.credits -= 8
      else return toast('Hull repair needs 1 metal or 8 CR')
      s.hull = 100
    }
    soundfx.burst('hatch')
    save()
    ui.open('cargo', true)
    return toast('Hull and suit serviced')
  }
  if (cmd === 'fit' && ['bulkhead', 'radiators','light'].includes(val)) {
    if(!workshopAccess())return toast('Install at Skylark, a powered habitat or supply depot')
    let cost = FIT_COST[val]
    if(val==='light')val='diveLight'
    if (s[val]) return toast('Already installed')
    if (a.credits < cost)
      return toast('Earn credits through fieldwork and close scans')
    a.credits -= cost
    s[val] = true
    soundfx.burst('hatch')
    save()
    return ui.open('cargo', true)
  }
  if (cmd === 'paint') {
    s.paint = (s.paint + 1) % 4
    model.removeFromParent()
    clear(model)
    model = vessel(s.paint)
    ;(ground?.group || scene).add(model)
  }
  if (cmd === 'build') {
    if (ground && !campable(b))
      return toast('Extreme surface • use 2 to collect samples instead')
    if (
      !ground &&
      close &&
      (close.star || close.gas) &&
      altitude < standOff(close) * 1.6
    )
      return toast('Unsafe construction zone • 2 deploys the probe')
    if (ground) {
      if (s.mode !== 'foot') return toast('Disembark to place a habitat')
      let x = pos.x - Math.sin(s.yaw) * 9,
        z = pos.z - Math.cos(s.yaw) * 9
      if (
        s.build.some(
          (a) =>
            a.key === b.seed &&
            a.patch === s.anchor.key &&
            Math.hypot(a.x - x, a.z - z) < 8,
        )
      )
        return toast('Site occupied')
      if (!ground.dry(x, z, 4))
        return toast('Choose land above the high-water line')
      if (
        ground
          .obstacles(pos)
          .some((o) => o.box && Math.hypot(o.x - x, o.z - z) < 7) ||
        Math.hypot(ship.x - x, ship.z - z) < 9
      )
        return toast('Clear the construction area')
      if (!siteClear(x, z)) return toast('Uneven or obstructed footprint')
      if (!pay(4, 1)) return
      placing = false
      soundfx.burst('hatch')
      s.build.push({
        power: false,
        lab: false,
        key: b.seed,
        patch: s.anchor.key,
        x,
        z,
        sys: s.sys,
        born: s.time,
      })
      ground.build(x, z, true, false, s.build.at(-1))
    } else {
      if (s.mode !== 'flight')
        return toast('Board the ship to deploy a station')
      if (!pay(8, 3)) return
      let p = pos.clone().add(V(0, 0, -0.054).applyQuaternion(q))
      s.build.push({ key: 'space', sys: s.sys, p: p.toArray(), born: s.time })
      stations()
    }
    ui.open('')
    toast('Construction complete • +1 credit per 5 min')
  }
  if (['buy','buyC','buyAlloy','buyPearl','buyTimber','buyStone','buyIron','sell','sellC','sellIron','sellStone','sellTimber','sellPearl','sellAlloy','research'].includes(cmd)) {
    if(!marketContact())return toast('Trade requires a physical merchant • follow the depot beacon')
    const result=transact(s,b,cmd)
    if(result)return toast(result)
    if(cmd==='buy'&&b.earth)s.training.purchased=true
    soundfx.tone(640,840,.09)
    toast('Transaction complete • cargo and stock updated')
  }
  save()
  if (ui.page) ui.open(ui.page, true)
}
const hot = {
  Escape: 'settings',
  Tab: 'cycle',
  KeyR: 'scan',
  KeyU: 'pilot',
  Digit1: 'vision',
  Digit2: 'sample',

  Digit5: 'scout',
  KeyP: 'hover',
  KeyO: 'orbit',
  KeyK: 'recall',

  Comma: 'zoomIn',
  Period: 'zoomOut',
  Slash: 'autoRange',
  KeyG: 'bearing',
  KeyY: 'point',
  KeyB: 'assist',
  KeyF: 'use',
  KeyC: 'camera',

  KeyM: 'map',
  KeyT: 'trade',
  KeyI: 'cargo',
  KeyJ: 'journal',
}
window.addEventListener('keydown', (e) => {
  if (opening) {
    if (e.code === 'Escape') $('backTitle').click()
    if (e.code === 'Enter' && !e.target.matches('button')) launch(false)
    return
  }
  if (cinema) {
    finishIntro()
    if (['Enter', 'Escape', 'Space'].includes(e.code)) return
  }
  if (placing && e.code === 'Escape') {
    placing = false
    return
  }
  if (e.target.matches('input,select') && e.code !== 'Escape') return
  if (
    e.metaKey ||
    e.altKey ||
    (e.ctrlKey &&
      e.code !== 'ControlLeft' &&
      e.code !== 'ControlRight' &&
      !keys.has('ControlLeft'))
  )
    return
  if (
    [
      'Tab',
      'Space',
      'ArrowUp',
      'ArrowDown',
      'ArrowLeft',
      'ArrowRight',
    ].includes(e.code)
  )
    e.preventDefault()
  if (e.repeat || transitPose || (loss && fallAge < 2.55)) return
  if (drone) {
    if (e.code === 'Escape' || e.code === 'Digit5') act('scout')
    else if (e.code === 'KeyR') act('scan')
    else if (e.code === 'KeyV') hidden = !hidden
    else keys.add(e.code)
    return
  }
  if (!ui.page && !loss && s.cabin && e.code !== 'Escape') {
    if (e.code === 'KeyF') use()
    else if (e.code === 'KeyH') leaveCabin()
    else keys.add(e.code)
    return
  }
  if (
    pilot &&
    !ui.page &&
    /^(Key[WASDQZEX]|Arrow.*|Space|Control.*|Shift.*|Equal|Minus|Bracket.*)$/.test(
      e.code,
    )
  )
    disengage('Manual control')

  soundfx.start()
  if (loss) {
    if (e.code === 'Enter') revive()
    return
  }
  if (
    !ui.page &&
    ['BracketRight', 'BracketLeft', 'Equal', 'Minus'].includes(e.code)
  ) {
    throttle(['Equal', 'BracketRight'].includes(e.code) ? 1 : -1)
    return
  }
  if (!ui.page && e.code === 'KeyH' && !findOre())
    toast('Aim at mineral outcrops or a nearby space rock')
  if (e.code === 'Escape' && ui.page) {
    ui.open('')
    return
  }

  if (e.code === 'Digit2' && !ui.page) keys.add('Digit2')
  if (e.code === 'KeyV') {
    hidden = !hidden
    return
  }
  if (
    hot[e.code] &&
    (!ui.page ||
      ['map', 'settings', 'scan', 'cargo', 'trade', 'journal', 'go'].includes(
        hot[e.code],
      ))
  )
    return act(hot[e.code])
  if (!ui.page) {
    keys.add(e.code)
    if (e.code === 'Space' && ground && foot()) {
      let floor = Math.max(
        ground.height(pos.x, pos.z),
        ground.ice(pos.x, pos.z) ? ground.sea(pos.x, pos.z) : -Infinity,
      )
      if (
        pos.y - floor <= 1.86 &&
        vel.y <= 0.1 &&
        pos.y > ground.water(pos.x, pos.z)
      )
        vel.y = 3.65
    }
  }
})
window.addEventListener('keyup', (e) => keys.delete(e.code))
window.addEventListener('blur', () => {
  keys.clear()
  drag = false
  save()
})
window.addEventListener('pagehide', () => save())
window.addEventListener('pointerdown', (e) => {
  soundfx.start()
  if (!opening && e.target === $('view')) drag = [e.clientX, e.clientY]
})
document.addEventListener('pointerlockchange', () => {
  drag = false
})
window.addEventListener('pointerup', () => (drag = false))
window.addEventListener('pointermove', (e) => {
  if (document.pointerLockElement === $('view') && !ui.page && !loss) {
    drag = [e.clientX - e.movementX, e.clientY - e.movementY]
  }
  if (!drag || loss || ui.page) return
  let k = 0.003 * s.settings.sensitivity
  if (drone) drone.turn((drag[0] - e.clientX) * k, (drag[1] - e.clientY) * k)
  else if (s.cabin) {
    s.cabin.yaw += (drag[0] - e.clientX) * k
    s.cabin.pitch = clamp(s.cabin.pitch + (drag[1] - e.clientY) * k, -1.2, 1.2)
  } else {
    if (pilot) disengage('Manual steering')
    rotate((drag[0] - e.clientX) * k, (drag[1] - e.clientY) * k, 0)
  }
  drag = [e.clientX, e.clientY]
})
for (let el of [$('hint'), $('top'),$('order')])
  el.addEventListener('click', (e) => {
    let c = e.target.closest('button')?.dataset.act
    if (c) act(c)
  })
function rotate(yaw, pitch, roll) {
  if (s.settings.invert) pitch = -pitch
  if (ground) {
    s.yaw += yaw
    s.pitch = clamp(s.pitch + pitch, -1.48, 1.48)
    let level = new T.Quaternion().setFromEuler(
      new T.Euler(s.pitch, s.yaw, 0, 'YXZ'),
    )
    if (rollBlend > 0) q.slerp(level, 1 - rollBlend)
    else q.copy(level)
  } else
    q.multiply(
      new T.Quaternion().setFromEuler(new T.Euler(pitch, yaw, roll, 'YXZ')),
    ).normalize()
}
function groundMotion(dt, dir, boost) {
  let b = target(),
    walking = foot()
  const weather = ground.climate(pos.x, pos.z, s.time)
  if (s.mode === 'landed') {
    if (!key('Space')) {
      environmentStep(b, pos.y * 0.001, dt, 0)
      altitude = 0.0024
      speed = 0
      return
    }
    s.mode = 'ground'
    s.hover = false
    vel.y = 3
  }
  ground.stream(pos, false, vel)
  const ice = ground.ice(pos.x, pos.z),
    surfaceY = ground.sea(pos.x, pos.z)
  const floor = Math.max(
      ground.height(pos.x, pos.z),
      ice && pos.y > surfaceY - 1 ? surfaceY : -Infinity,
    ),
    alt = pos.y - floor
  const water = ground.water(pos.x, pos.z),
    submerged = pos.y < water
  let drive = walking
    ? (boost ? 8 : 4.6) * (1 + 0.13 * s.up.suit)
    : Math.min(
        localGears[Math.min(s.gear, 2)][1] * (boost ? 1.45 : 1),
        (s.settings.quality === 0 ? 130 : 200) + Math.max(0, alt - 40) * 0.28,
      )
  if (submerged && !walking) drive = Math.min(drive, boost ? 46 : 16)
  let v = dir.clone()
  v.y = 0
  if (!walking) v.z *= Math.cos(s.pitch)
  v.applyAxisAngle(up, s.yaw).multiplyScalar(drive)
  let lift = key('Space') - Math.max(key('ControlLeft'), key('ControlRight'))
  if (!walking) {
    v.y =
      lift *
      (lift < 0 && !boost
        ? Math.min(drive, Math.max(2, (alt - 2) * 0.94))
        : drive)
    if (key('KeyX')) v.setScalar(0)
  }
  let g = b.grav * 9.81
  if (walking) {
    v.y = vel.y - g * dt
    if (
      (!submerged || b.type === 4) &&
      s.suited &&
      s.fuel > 0 &&
      s.oxygen > 0
    ) {
      if (key('KeyL') && s.fuel > 24) {
        v.y = Math.min(8, v.y + dt * (g + 17))
        s.fuel = Math.max(0, s.fuel - dt * 17)
      } else if (
        v.y < -8 &&
        v.y > -65 &&
        alt < Math.max(6, (v.y * v.y) / 40 + 3)
      ) {
        v.y = Math.min(-4, v.y + dt * (g + 30))
        s.fuel = Math.max(0, s.fuel - dt * 15)
      }
    }
    if (alt < 1.86 && vel.y <= 0.1 && !key('KeyL'))
      s.fuel = Math.min(100, s.fuel + dt * 12)
    if (b.atmo && v.y < -55) v.y += (-55 - v.y) * Math.min(1, dt * 1.4)
    if (
      (submerged || (!ice && pos.y < water + 0.52 && floor < water - 1.35)) &&
      b.type !== 4
    ) {
      v.multiplyScalar(0.64)
      v.y =
        vel.y +
        (lift * 6 +
          (s.suited && water - pos.y > 1.2
            ? 0
            : clamp((water + 0.29 - pos.y) * 5, -1.4, 3.4)) -
          vel.y) *
          Math.min(1, dt * 3)
    }
    vel.y = v.y
  } else if (!s.hover && !lift && !submerged && !dir.z && !key('KeyX')) {
    v.y = vel.y - g * dt
    vel.y = v.y
    if (s.assist && vel.y < 0)
      v.y = Math.max(vel.y, -Math.min(drive, Math.max(2, (alt - 2) * 0.81)))
  }
  if (!submerged) {
    if(walking&&weather.extreme>.3){v.x*=1-.36*weather.extreme;v.z*=1-.36*weather.extreme}
    const exposure =
      weather.name === 'Thunderstorm'
        ? clamp((weather.wind - 27) / 10)
        : weather.extreme
    if (!s.hover && !key('KeyX'))
      v.x += weather.wind * (walking ? 0.019 * exposure : 0.022)
  } else {
    const wave = ground.water(pos.x + 1, pos.z) - water
    v.x -= wave * 3
    if (!walking && !lift && !s.hover) v.y += clamp((water - pos.y) * 0.6, 0, 4)
  }
  const gale = weather.extreme * (s.stabilizer ? 0.32 : 1) * (walking&&localBase()?.power ? .1 : 1)
  if (!submerged && gale && !s.hover) {
    v.x += gale * (walking ? 1.8 : 14) * Math.sin(s.time * 1.5)
    v.z += gale * (walking ? 1.2 : 9) * Math.cos(s.time * 1.1)
    if (!walking) v.y += gale * 8 * Math.sin(s.time * 1.9)
  }
  if (descending && !walking && weather.extreme > 0.55 && !b.surge) {
    disengage('Severe winds • holding until you retry with U')
    s.hover = true
    v.setScalar(0)
    vel.setScalar(0)
  }
  if (descending && !walking) {
    s.pitch = 0
    rollBlend = 0
    rotate(0, 0, 0)
    s.hover = true
    const gap = pos.y - Math.max(floor, water)
    const slope =
      Math.abs(
        ground.height(pos.x + 2, pos.z) - ground.height(pos.x - 2, pos.z),
      ) +
      Math.abs(
        ground.height(pos.x, pos.z + 2) - ground.height(pos.x, pos.z - 2),
      )
    const blocked =
      gap < 65 &&
      ground
        .obstacles(pos)
        .some(
          (o) => Math.hypot(pos.x - o.x, pos.z - o.z) < (o.box ? 6 : o.r + 2.8),
        )
    if (gap < 55 && ((water > floor && !ice) || slope >= 1.9 || blocked)) {
      disengage(
        b.surge
          ? 'Ocean hold · Y level · W toward the recorder · R within 80 m'
          : 'Landing paused • move above a clear level site and press U',
      )
      v.setScalar(0)
      vel.setScalar(0)
    } else {
      routeStatus = 'Auto landing  /  ' + b.name
      v.set(0, -Math.min(310, Math.max(1.4, (gap - 2) * 0.76)), 0)
      vel.y = Math.max(vel.y, -Math.max(2, gap * 1.1))
    }
  }
  if (!walking && !descending) {
    if (key('KeyX')) {
      v.setScalar(0)
      vel.setScalar(0)
    } else if (s.hover && !dir.lengthSq()) v.setScalar(0)
    else if (dir.lengthSq()) s.hover = false
    else if (!s.hover && !submerged) {
      v.x = vel.x * Math.exp(-dt * 0.25)
      v.z = vel.z * Math.exp(-dt * 0.25)
    }
  }

  vel.lerp(v, 1 - Math.exp(-dt * (walking ? 14 : 6)))
  if (!walking && !key('KeyX') && dir.z) {
    vel.y -= dir.z * Math.sin(s.pitch) * drive * (1 - Math.exp(-dt * 6))
    if (!descending) vel.clampLength(0, drive)
  }
  let steps = clamp(
      Math.ceil((vel.length() * dt) / (alt > 160 ? 4 : 0.28)),
      1,
      256,
    ),
    colliders = ground
      .obstacles(pos)
      .filter((c) => Math.abs(pos.x - c.x) < 16 && Math.abs(pos.z - c.z) < 16)
  const hullRot = walking
    ? new T.Quaternion().setFromAxisAngle(up, s.parked ? s.parkYaw || 0 : 0)
    : null
  for (let j = 0; j < steps; j++) {
    let old = pos.clone()
    pos.addScaledVector(vel, dt / steps)
    collide(pos, vel, old, colliders, walking, damage)
    if (walking) hullContact(pos, old, vel, ship, hullRot, true, s.parked)
    let h = ground.height(pos.x, pos.z) + (walking ? 1.77 : 2.4)
    if (ground.land.cave(pos.x, pos.z)) {
      const a = pos.x * ground.land.caveSide - ground.land.entrance
      const roof = ground.land.caveFloor(a) + 6.9 + Math.cos(a * 0.11) * 1.57
      if (old.y < roof && pos.y > roof - 0.55) {
        pos.y = roof - 0.55
        vel.y = Math.min(0, vel.y)
      }
    }
    if (ground.ice(pos.x, pos.z)) {
      let roof = ground.sea(pos.x, pos.z)
      if (old.y >= roof - 1) h = Math.max(h, roof + (walking ? 1.77 : 2.4))
      else if (pos.y > roof - 1.2) {
        pos.y = roof - 1.2
        vel.y = Math.min(0, vel.y)
      }
    }
    if (pos.y < h) {
      let impact = -vel.y
      if (walking) {
        const safeFall = s.suited ? 16 : 10
        if (impact > safeFall && !submerged)
          damage((impact - safeFall) * (s.suited ? 4 : 6), 'Hard impact')
        if (h - old.y > 0.63) {
          pos.copy(old)
          vel.x = vel.z = 0
          break
        }
      } else {
        let slope =
          Math.abs(
            ground.height(pos.x + 2, pos.z) - ground.height(pos.x - 2, pos.z),
          ) +
          Math.abs(
            ground.height(pos.x, pos.z + 2) - ground.height(pos.x, pos.z - 2),
          )
        if (impact > 9 || Math.hypot(vel.x, vel.z) > 19)
          damage(
            Math.max(impact - 8, vel.length() - 18) * 1.45,
            'High-speed ground impact',
          )
        if (
          impact > 0 &&
          impact < 6 &&
          Math.hypot(vel.x, vel.z) < 5 &&
          Math.abs(s.pitch) < 0.38 &&
          slope < 2 &&
          !submerged
        ) {
          disengage()
          s.mode = 'landed'
          s.hover = false
          pos.y = h
          ship.copy(pos)
          vel.setScalar(0)
          gearAnim = 1
          s.anchor.landed = true
          s.anchor.landingTime = s.time
          soundfx.burst('impact')
          checkpoint()
          toast('Touchdown • F enters cabin')
          save()
          break
        }
      }
      pos.y = h
      vel.y = Math.max(0, vel.y)
    }
  }
  speed = vel.length()
  environmentStep(b, pos.y * 0.001, dt, speed * 0.001)
  altitude = (pos.y - ground.height(pos.x, pos.z)) * 0.001
  air.depth = Math.max(0, water - pos.y)
  if (b.swell > 0) {
    let [u, v] = ground.chart(pos.x, pos.z)
    let period = Math.PI * 510
    air.swell = Math.ceil(
      ((((u + 0.29 * v - 17 * s.time) % period) + period) % period) / 17,
    )
  }
  const feet = pos.y - (walking ? 1.74 : 1.4)
  if (b.type === 4 && feet < water + 0.045 && floor < water + 0.045) {
    air.hazard = 'LAVA CONTACT • CLIMB'
    s.heat = Math.min(150, s.heat + dt * 95)
    damage(dt * (s.suited ? 48 / (1 + s.up.suit * 0.23) : 150), 'Lava contact')
  }
  if (b.swell > 0 && feet < water) {
    const surge = water - ground.sea(pos.x, pos.z)
    if (surge > 7) {
      air.hazard = 'TSUNAMI • MOVE TO HIGH GROUND'
      const force = clamp((surge - 7) / 9)
      if (!s.hover) {
        vel.x += dt * force * (walking ? 56 : 92) * (s.stabilizer ? 0.4 : 1)
        vel.y += dt * force * (walking ? 12 : 26)
      }
      damage(dt * force * (s.suited ? 22 : 48), 'Tsunami impact')
    }
  }
  if (submerged) {
    air.pressure += Math.abs(water - pos.y) * 0.1
    if (b.type !== 4) depthStress(s, air, dt, walking, damage)
  }
  if (
    !loss &&
    (Math.hypot(pos.x, pos.z) > 3600 ||
      pos.y + (pos.x ** 2 + pos.z ** 2) / (2000 * b.radius) > 1550)
  ) {
    let again = pos.y + (pos.x ** 2 + pos.z ** 2) / (2000 * b.radius) < 1150
    exitTerrain()
    if (again) enterTerrain(b)
  }
}
function reticle(dir, strict = false) {
  let score = Infinity,
    hit = null
  const check = (o) => {
    if (o.inside || (pos.length() > 0.01 * LY && !o.id && o !== sys.primary))
      return
    let d = o.p.clone().sub(pos),
      len = d.length()
    if (!len) return
    let cosine = dir.dot(d) / len
    if (cosine <= 0) return
    const miss = Math.sqrt(Math.max(0, 1 - cosine * cosine))
    let tolerance = strict ? 0.002 : 0.012
    if (o.kind === 'galaxy') {
      if (!Number.isFinite(boundary(sys, pos, dir, o.volume))) return
      tolerance = 1
    } else if (o.radius) tolerance = Math.max(tolerance, o.radius / len)
    if (miss > tolerance) return
    const cost = miss + (o.kind === 'galaxy' ? 0.0001 : 0)
    if (cost < score) {
      score = cost
      hit = o
    }
  }
  for (const o of sys.bodies) check(o)
  for (const o of nav) check(o)
  return hit
}
function registerTravel(start) {
  if (Math.max(start.length(), pos.length()) < 0.01 * LY) return
  let path = trace(sys, start, pos)
  // A high warp step can cross a whole unloaded system. Intercept only
  // very close passes, so a long flight through a galaxy remains practical.
  if (!foot() && path.crossed.length && vel.length() > LY * 0.05) {
    for (const e of path.crossed) {
      const o = profile(e.id),
        center = offset(sys, o)
      const t = sweep(start, pos, center, LY * 0.003)
      if (t === null) continue
      pos.lerpVectors(start, pos, t)
      vel.clampLength(0, LY * 0.003)
      limiter = 'Stellar approach'
      brakingNow = true
      path = trace(sys, start, pos)
      break
    }
  }
  for (const event of path.entries) {
    const g = event.g
    if (s.galaxy === g) continue
    s.route.push({ g, time: s.time })
    if (!s.galleries[g]) {
      // Save an interior point of the actual crossing chord, in a separate reference frame.
      const id = g + '/0,0,0',
        ref = profile(id)
      const point = start.clone().lerp(pos, event.t),
        dir = pos.clone().sub(start).normalize()
      const inward = point.clone().addScaledVector(dir, 0.00001 * LY)
      const remaining = boundary(sys, inward, dir, region(g))
      point.addScaledVector(
        dir,
        Math.min(
          0.5 * LY,
          Number.isFinite(remaining) ? remaining * 0.25 : 0.01 * LY,
        ),
      )
      s.returns[g] = point.sub(offset(sys, ref)).toArray()
      s.galleries[g] = id
      toast('Galaxy entered • ' + region(g).name + ' • return saved')
    } else toast('Re-entering ' + region(g).name)
  }
  if (s.galaxy && !path.inside && !path.entries.length)
    toast('Intergalactic space')
  let changed = s.galaxy !== path.inside
  s.galaxy = path.inside
  if (s.track?.kind === 'galaxy' && selected?.g === s.galaxy) {
    s.track = selected = aimed = null
    if (pilot) {
      disengage()
      vel.setScalar(0)
      s.hover = true
      s.gear = 7
    }
    toast('Galaxy entered • M → Stars for nearby systems')
  }
  if (path.crossed.length) lastCross = path.crossed[0].id
  if (path.inside) {
    const c = containing(sys, pos)
    if (c && c.next.id !== s.sys && c.d < 1.25 && vel.length() >= 5 * LY) {
      const to = offset(sys, c.next).sub(pos)
      const direction = vel.clone().normalize()
      if (
        to.dot(direction) > 0 &&
        to.clone().cross(direction).length() < 0.003 * LY
      )
        vel.clampLength(0, 1.5 * to.length())
    }
    if (c && c.next.id !== s.sys && c.d < 1.25 && vel.length() < 5 * LY) {
      const name = c.next.id,
        local = pos.clone().sub(offset(sys, c.next))
      const approaching = aimed?.id === name || s.track?.id === name
      changeFrame(name, local)
      if (approaching) {
        s.target = sys.bodies.indexOf(sys.primary)
        aimed = sys.primary
        s.arrival = pilot ? null : name
      }
      return
    }
    // Rebase a fly-through without claiming a visit to a particular star.
    if (sys.g !== path.inside) {
      const ref = profile(path.inside + '/0,0,0')
      changeFrame(ref.id, pos.clone().sub(offset(sys, ref)), false)
      return
    }
  }
  if (changed || contactAge > Math.max(0.08, Math.min(0.6, LY / vel.length())))
    refresh()
}
function companion(dt) {
  if (recall && foot()) {
    const a = recall
    a.p = clamp(a.p + dt / a.duration)
    const t = a.p * a.p * (3 - 2 * a.p)
    ship.lerpVectors(a.start, a.end, t)
    ship.y += Math.sin(Math.PI * a.p) * a.arc
    if (ground) ship.y = Math.max(ship.y, ground.height(ship.x, ship.z) + 2.4)
    shipVel.setScalar(0)
    if (a.p === 1) {
      recall = null
      s.parked = !!ground && ship.y <= ground.height(ship.x, ship.z) + 2.5
      if (!ground) shipVel.copy(vel)
      toast('Skylark arrived • F to board')
    }
    return
  }
  if (!foot() || s.parked) return
  if (ground) {
    let h = ground.height(ship.x, ship.z) + 2.4,
      w = ground.water(ship.x, ship.z)
    shipVel.y -= target().grav * 9.81 * dt
    if (w > ship.y && target().type !== 4) {
      shipVel.multiplyScalar(Math.exp(-dt * 2))
      shipVel.y += (target().grav * 9.81 + Math.min(6, 2 * (w - ship.y))) * dt
    }
    ship.addScaledVector(shipVel, dt)
    if (ship.y <= h) {
      ship.y = h
      shipVel.setScalar(0)
      s.parked = true
    }
  } else {
    const b = source(sys, ship),
      alt = ship.distanceTo(b.p) - b.radius
    const pressure = environment(b, alt, shipVel.length(), s.time).pressure
    if (pressure)
      shipVel.multiplyScalar(Math.exp(-dt * Math.min(1.8, pressure * 0.1)))
    ship.copy(integrate(ship, shipVel, b, dt))
    if (b.land && ship.distanceTo(b.p) < b.radius + 0.0024) {
      ship
        .sub(b.p)
        .setLength(b.radius + 0.0024)
        .add(b.p)
      shipVel.setScalar(0)
      s.parked = true
    }
  }
}

function advance(dt) {
  limiter = ''
  companion(dt)
  if (loss) return
  let az = s.settings.layout,
    boost = key('ShiftLeft') || key('ShiftRight')
  rotate(
    (key('ArrowLeft') - key('ArrowRight')) * dt * 1.15,
    (key('ArrowUp') - key('ArrowDown')) * dt * 1.15,
    (key(az ? 'KeyA' : 'KeyQ') - key('KeyE')) * dt * 1.36,
  )
  let dir = V(
    key('KeyD') - key(az ? 'KeyQ' : 'KeyA'),
    key('Space') - Math.max(key('ControlLeft'), key('ControlRight')),
    key('KeyS') - key(az ? 'KeyZ' : 'KeyW'),
  ).normalize()
  if (ground) {
    if (pilot && !descending) disengage()
    groundMotion(dt, dir, boost)
    if (!loss) mining(dt)
    return
  }
  let b = sys.bodies.reduce((a, c) => (dst(a) < dst(c) ? a : c)),
    alt = dst(b)
  wellScale = 1
  if (b.hole && alt < b.radius * 14 && !foot() && !pilot) s.hover = false
  const permeable = b.gas || (b.star && !b.hole)
  nearby = debris(b, pos, s.time, s.harvest)
  if (b.kind === 'comet' && alt < 0.135)
    nearby.push({
      id: b.seed + '@ore',
      pos: b.p
        .clone()
        .sub(pos)
        .setLength(alt * 1000),
      r: 1,
    })
  nearby = nearby.filter((n) => !s.harvest[n.id])
  let route, autoSpeed
  if (pilot) {
    const o = selected || target()
    route = course(sys, pos, o)
    if (
      (o.gas || (o.star && !o.hole)) &&
      route.left < -Math.max(2, standOff(o) * 0.01)
    ) {
      route.dir.copy(pos).sub(o.p).normalize()
      route.left = route.max = -route.left
      route.phase = 'Climbing out'
    }
    if (descending) {
      route.left = route.max = dst(o)
      route.phase = 'Descending'
      route.dir.copy(o.p).sub(pos).normalize()
    }
    if (
      !descending &&
      route.left <=
        Math.max(
          0.0005,
          Math.min(15, Math.max(o.star ? 1 : 0, o.radius * 0.0001)),
        ) &&
      o.kind !== 'system'
    ) {
      disengage()
      vel.setScalar(0)
      s.hover = true
      s.gear = o.land ? 2 : o.hole ? 4 : o.star ? 5 : o.gas ? 4 : 3
      if (!o.hole && !o.star && !o.gas) checkpoint()
      if (o.hole) {
        s.hover = false
        keys.clear()
        toast('Gravity well • coasting inward • O for orbit')
        return
      }
      toast(
        'Holding near ' +
          o.name +
          (o.land
            ? ' • O orbit · U auto land'
            : o.gas || (o.star && !o.hole)
              ? ' • W dive · S reverse · Space strafe up'
              : ''),
      )
    } else {
      q.rotateTowards(look(route.dir), dt * 2.25)
      const aligned = fwd().dot(route.dir) > 0.9997
      autoSpeed = aligned
        ? Math.min(gears[maxGear(s)][1], cruiseSpeed(route.max, o))
        : 0
      routeStatus =
        (!aligned
          ? 'Turning'
          : route.phase === 'Cruise' && route.left < Math.max(1e4, o.radius * 3)
            ? 'Approach'
            : route.phase) +
        '  /  ' +
        o.name
      s.gear = Math.max(
        0,
        gears.findIndex((g) => g[1] >= autoSpeed),
      )
      dir.set(0, 0, aligned ? -1 : 0)
    }
  }
  const top = foot()
    ? s.suited
      ? 0.024
      : 0
    : gears[s.gear][1] * (boost ? 2.6 : 1) * (1 + 0.22 * s.up.drive)
  const direct = dir.applyQuaternion(q),
    transit = s.gear >= 5 && !foot()
  const grav =
    sys.primary.hole && b.surge && anchorId === b.seed ? b : source(sys, pos)
  environmentStep(b, alt, dt, vel.length())
  if (loss) return
  if (b.hole && alt <= 0) return escapeHole(b)
  const steering = !pilot && s.assist && !boost && !foot(),
    forward = key(az ? 'KeyZ' : 'KeyW') && direct.dot(fwd()) > 0.999
  let limit = top,
    goal = selected || target(),
    braking = key('KeyX')
  if (foot() && !s.suited) {
    direct.setScalar(0)
    braking = false
  }
  brakingNow = !!braking
  if (steering && forward) {
    // Keep guidance only while actively thrusting along the chosen bearing.
    const dot = (o) => o.p.clone().sub(pos).normalize().dot(direct)
    if (!aimed || dot(aimed) < 0.997 || aimed.inside) {
      aimed = dot(goal) > 0.99997 ? goal : reticle(direct, true)
      if (
        vel.length() > 5 * LY &&
        aimed?.kind !== 'galaxy' &&
        aimed !== selected
      )
        aimed = null
    }
    if (aimed) {
      const ray = aimed.p.clone().sub(pos),
        dist = ray.length(),
        h = dist - aimed.radius
      if (aimed.kind === 'galaxy') {
        const edge = boundary(sys, pos, direct, aimed.volume)
        if (Number.isFinite(edge) && s.galaxy !== aimed.g)
          limit = Math.min(limit, edge * 1.55 + LY * 450)
      } else if (h > 0) {
        if (
          dot(aimed) > 0.997 &&
          !key('ArrowLeft') &&
          !key('ArrowRight') &&
          !key('ArrowUp') &&
          !key('ArrowDown')
        )
          direct.copy(ray.normalize())
        if (aimed.kind === 'system') limit = Math.min(limit, dist * 1.45)
        if (aimed.kind === 'site' || aimed.kind === 'ring')
          limit = Math.min(limit, 0.025 + dist * 1.1)
      }
    }
  } else aimed = null
  if (!ground && !foot()) {
    for (const o of sys.bodies) {
      const ray = o.p.clone().sub(pos),
        dist = ray.length(),
        h = dist - o.radius
      const toward = ray.normalize().dot(direct)
      if (o.land && h > 0) {
        const cap = entryLimit(h, false)
        const envelope = cap + Math.max(0, h - Math.max(45, o.atmo)) * 1.15
        if (
          (toward > 0.05 && h < Math.max(1000, o.radius * 2)) ||
          (steering && toward > 0.985 && aimed === o)
        )
          limit = Math.min(limit, envelope)
        // Trim only incoming travel-speed motion. A coasting orbit keeps its tangent.
        const closing = vel.dot(ray)
        if (closing > envelope && h < Math.max(1000, o.radius * 2)) {
          vel.addScaledVector(
            ray,
            -(closing - envelope) * (1 - Math.exp(-dt * 12)),
          )
          brakingNow = true
        }
      } else if (
        steering &&
        toward > 0.96 &&
        (aimed === o || h < o.radius * 1.2) &&
        h > 0
      ) {
        const base = o.star
          ? Math.max(10, o.radius * 0.09)
          : o.gas
            ? Math.max(22, o.radius * 0.014)
            : o.kind === 'station'
              ? 0.012
              : 1
        limit = Math.min(limit, base + h * 1.12)
      }
      if (o.gas && h <= 0 && steering) limit = Math.min(limit, o.radius * 0.025)
      if (o.star && h <= 0 && steering)
        limit = Math.min(limit, Math.max(50, o.radius * 0.12))
    }
    if (steering && nearby.some((o) => o.pos.lengthSq() < 360 ** 2))
      limit = Math.min(limit, 0.13)
    if (
      s.arrival === s.sys &&
      steering &&
      pos.distanceTo(sys.primary.p) < Math.max(2e8, sys.primary.radius * 25)
    ) {
      s.gear = 4
      s.arrival = null
      keys.delete('KeyW')
      keys.delete('KeyZ')
      limit = 0
      braking = true
      s.hover = true
      toast('System approach • Solar drive • P releases hold')
    }
  }
  const falling = b.hole && alt < 14 * b.radius
  if (
    falling &&
    s.chapter === chapters.length - 1 &&
    s.sys === horizonID &&
    !pilot &&
    alt < 7 * b.radius &&
    !foot() &&
    !s.cabin
  ) {
    if (
      !passage &&
      key('Digit4') &&
      fwd().dot(b.p.clone().sub(pos).normalize()) > 0.935
    )
      passage = { charge: 0, stable: 0 }
    if (passage && !passage.linked) {
      passage.charge += key('Digit4') ? dt : -2 * dt
      if (passage.charge <= 0) passage = null
      else if (passage.charge >= 1.5) {
        passage.linked = true
        passage.resume = snapshot()
        soundfx.tone(130, 860, 0.8)
      }
    }
  } else if (!passage?.linked) passage = null
  if (braking || (!foot() && s.hover && !direct.lengthSq())) {
    if (falling) vel.multiplyScalar(Math.exp(-dt * 0.68))
    else vel.setScalar(0)
  } else if (direct.lengthSq()) {
    if (!foot()) s.hover = false
    if (
      !s.assist &&
      !transit &&
      !foot() &&
      (!permeable || alt > Math.max(b.atmo, b.radius * 0.18))
    ) {
      if (vel.dot(direct) < limit)
        vel.addScaledVector(direct, Math.min(top * dt, limit - vel.dot(direct)))
    } else {
      brakingNow = vel.length() > limit * 1.15
      vel.lerp(
        direct.clone().multiplyScalar(limit),
        1 - Math.exp(-dt * (brakingNow ? 12 : transit ? 7 : 4.8)),
      )
    }
  }
  if (pilot) {
    vel.copy(route.dir).multiplyScalar(autoSpeed)
    brakingNow = autoSpeed === 0 || autoSpeed < speed * 0.998
  }
  if (!foot()) {
    if (vel.length() > 0.01 * LY) {
      const c = containing(sys, pos)
      if (c && c.next.id !== s.sys && c.d <= 1.26) {
        const to = offset(sys, c.next).sub(pos),
          direction = vel.clone().normalize()
        if (
          to.dot(direction) > 0 &&
          to.clone().cross(direction).length() < LY * 0.003
        )
          vel.clampLength(0, 1.5 * to.length())
      }
    }
    const body = protect(sys.bodies, pos, vel, false)
    if (body) {
      limiter = body.name
      brakingNow = true
    }
  }
  const inside = permeable && alt < (b.gas ? b.atmo : b.radius * 0.18)
  if (!pilot && !foot() && inside) {
    if (braking || s.hover) vel.setScalar(0)
    else if (direct.lengthSq()) {
      const depth = clamp(-alt / b.radius)
      const rate = Math.min(
        limit,
        b.radius * (boost ? 0.062 : 0.013) * (1 - 0.25 * depth),
      )
      vel.copy(direct).normalize().multiplyScalar(rate)
    } else if (b.gas)
      vel.multiplyScalar(Math.exp(-dt * (alt < 0 ? 0.88 : 0.22)))
  } else if (air.pressure && !pilot && !s.hover && !braking) {
    vel.multiplyScalar(Math.exp(-dt * Math.min(1.8, air.pressure * 0.1)))
  }
  if (!pilot && !foot() && inside && b.gas && !s.hover && !braking && alt < 0) {
    const eddy =
      (s.stabilizer ? 0.18 : 1) *
      Math.min(4, (-alt / b.radius) * 30) *
      (0.1 + air.storm)
    vel.x += Math.sin(pos.z * 0.005 + s.time * 2.1) * eddy * dt
    vel.y += Math.sin(pos.x * 0.011 - s.time * 1.6) * eddy * dt
  }
  if (
    !pilot &&
    !foot() &&
    !falling &&
    ((s.assist && direct.lengthSq()) || braking)
  )
    vel.clampLength(0, braking ? 0 : top)
  if (passage?.linked) {
    const inward = b.p.clone().sub(pos).normalize(),
      frac = clamp(1 - alt / (b.radius * 5))
    q.rotateTowards(look(inward), dt * (0.42 + frac * 1.9))
    q.multiply(
      new T.Quaternion().setFromAxisAngle(
        V(0, 0, 1),
        dt * Math.sin(s.time * 2.8) * (0.08 + frac * 0.36),
      ),
    )
    if (key('KeyX') && alt < b.radius * 2.5)
      passage.stable = clamp(passage.stable + dt * 0.35)
    vel.lerp(
      inward.multiplyScalar(b.radius * (0.093 + 0.16 * frac)),
      1 - Math.exp(-dt * 2),
    )
    s.hover = false
  }
  // Compress physical time around compact objects, preserving velocity and curvature.
  if (!pilot && grav.hole) {
    let r = Math.max(grav.radius, pos.distanceTo(grav.p))
    wellScale = Math.min(1, Math.sqrt(r ** 3 / (6.6743e-20 * grav.mass)) / 14)
    if (wellScale < 1) dt *= wellScale
  }
  let end =
      !foot() &&
      (pilot || (!falling && (s.hover || braking || (inside && alt < 0))))
        ? pos.clone().addScaledVector(vel, dt)
        : integrate(pos, vel, grav, dt),
    closest = 1,
    hit = null
  for (let o of sys.bodies) {
    let radius = o.radius + (o.land ? 1.15 : o.kind === 'station' ? 0.005 : 0)
    if (o.gas || (o.star && !o.hole)) continue
    if (o.kind === 'belt' || o.kind === 'anomaly') continue
    let t = sweep(pos, end, o.p, radius)
    if (t !== null && t < closest) {
      closest = t
      hit = o
    }
  }
  for (let a of s.build)
    if (a.obj) {
      let p = V().fromArray(a.p),
        t = sweep(pos, end, p, 0.015)
      if (t !== null && t < closest) {
        closest = t
        hit = { kind: 'station', p }
      }
    }
  for (let n of nearby) {
    let t = sweep(
      V(),
      vel.clone().multiplyScalar(dt * 1000),
      n.pos,
      n.r + (foot() ? 0.36 : 2.6),
    )
    if (t !== null && t < closest) {
      closest = t
      hit = { kind: 'chunk', p: pos.clone().addScaledVector(n.pos, 0.001) }
    }
  }
  const start = pos.clone()
  pos.lerp(end, closest)
  if (foot()) {
    const rot = s.parkQuat
      ? new T.Quaternion().fromArray(s.parkQuat)
      : new T.Quaternion()
    const n = Math.min(
      128,
      Math.max(1, Math.ceil((pos.distanceTo(start) * 1000) / 0.22)),
    )
    if (pos.distanceTo(ship) < 0.015 || start.distanceTo(ship) < 0.015) {
      const travel = pos.clone().sub(start).divideScalar(n)
      pos.copy(start)
      for (let j = 0; j < n; j++) {
        const old = pos.clone()
        pos.add(travel)
        hullContact(pos, old, vel, ship, rot, false, false)
      }
    }
  }
  if (hit) {
    if (hit.land) {
      // A warp-speed crossing may begin above the whole braking envelope.
      // Resolve only the incoming component at the physical terrain boundary.
      const n = pos.clone().sub(hit.p).normalize(),
        v = -vel.dot(n)
      if (!foot() && v > 25) {
        vel.addScaledVector(n, v - entryLimit(1.15, false))
        vel.clampLength(0, 22)
        toast('Emergency atmospheric braking')
      }
      if (foot() && vel.length() > 2.5) {
        damage(s.suited ? 50 : 90, 'Uncontrolled atmospheric entry')
        if (loss) return
        vel.clampLength(0, 0.18)
      }
      if (!descending) disengage()
      enterTerrain(hit)
      return
    }
    if (hit.hole) {
      escapeHole(hit)
      return
    }
    {
      let out = pos.clone().sub(hit.p).normalize(),
        v = -vel.dot(out)
      if (v > 0.012) damage(v * 3200, 'Collision • ' + hit.kind)
      vel.addScaledVector(out, v * 1.15)
      pos.addScaledVector(out, 0.0002)
    }
  }
  if (b.land && dst(b) < 1.14) {
    enterTerrain(b)
    return
  }
  if (b.hole && dst(b) <= 0) return escapeHole(b)
  speed = vel.length()
  warp = transit ? clamp(Math.log10(1 + speed / 150000) / 6, 0, 0.78) : 0
  registerTravel(start)
  mining(dt)
}
function tick(dt) {
  if (loss) return
  s.rescueDelay = Math.max(0, (s.rescueDelay || 0) - dt)
  s.callCooldown = Math.max(0, (s.callCooldown || 0) - dt)
  link()
  hitFlash=Math.max(0,hitFlash-dt*.62)
  s.gear = Math.min(s.gear, maxGear(s))
  if (transitPose) {
    const a = transitPose
    a.t = Math.min(1, a.t + dt / a.duration)
    if (a.t >= 1) {
      transitPose = null
      if (a.kind === 'sit') leaveCabin(true)
      if(a.kind==='suit'){s.suited=a.equip;soundfx.burst('hatch');save();toast(s.suited?'Suit sealed • L thrusters':'Suit stored • ambient air only')}
      keys.clear()
    }
    return
  }
  if (passage?.inside) {
    passage.age += dt
    if (passage.age > 14) {
      const resume = passage.resume
      restore(resume)
      // Resume the recorded outward timeline in orbit, away from an
      // uncontrolled second plunge when the final transmission finishes.
      if (target().hole && pos.distanceTo(target().p) >= 3 * target().radius)
        act('orbit')
      s.transmitted = true
      programme.tick()
      checkpoint()
      save()
      toast('Manifest received  /  restored pre-crossing telemetry')
    }
    return
  }
  if (drone) {
    drone.fly(dt, ground, key)
    clock += dt
    return
  }
  if (s.cabin) walk(s.cabin, (k) => +keys.has(k), s.settings.layout, dt)
  clock += dt
  rollBlend = Math.max(0, rollBlend - dt * 1.4)
  contactAge += dt
  scan = Math.max(0, scan - dt * 0.9)
  boardFX = Math.max(0, boardFX - dt * 1.4)
  // Velocity is relative to one gravitational anchor. Convert it once on SOI changes.
  let anchor = ground ? null : source(sys, pos)
  if (anchor && pos.distanceTo(anchor.p) > Math.max(1e6, anchor.radius * 150))
    anchor = sys.primary
  // Match the moving orbital frame when rendezvousing with a fast companion.
  // In that frame the primary's acceleration is common to both participants.
  if (!ground && sys.primary.hole) {
    const moon = sys.bodies.find(
      (o) => o.surge && pos.distanceTo(o.p) < o.radius * 36,
    )
    if (
      moon &&
      (anchorId === moon.seed ||
        s.hover ||
        (pilot && target() === moon) ||
        pos.distanceTo(moon.p) < 1.3 * moon.radius)
    )
      anchor = moon
  }
  const prev = anchorId && sys.bodies.find((o) => o.seed === anchorId)
  if (anchor && prev && prev !== anchor) {
    const dv = orbitalVelocity(prev).sub(orbitalVelocity(anchor))
    if (!s.hover && !key('KeyX')) vel.add(dv)
    if (foot()) shipVel.add(dv)
  }
  anchorId = anchor?.seed
  let prior = anchor?.p.clone()
  s.time += dt
  orbit(sys, s.time)
  if (anchor) {
    let diff = anchor.p.clone().sub(prior)
    pos.add(diff)
    if (foot()) ship.add(diff)
    if (recall) {
      recall.start.add(diff)
      recall.end.add(diff)
    }
  }
  if (
    !ground &&
    !foot() &&
    s.hover &&
    anchor?.rings &&
    nearby.length &&
    s.assist
  ) {
    const w = ringOmega(anchor, pos.distanceTo(anchor.p) / anchor.radius)
    pos
      .sub(anchor.p)
      .applyAxisAngle(axis, w * dt)
      .add(anchor.p)
  }
  if (selected?.kind === 'site')
    selected.p
      .copy(target().p)
      .addScaledVector(V().fromArray(selected.n), target().radius)
  if (selected?.kind === 'ring') {
    if (!nearby.some((n) => n.pos.lengthSq() < 135 ** 2))
      selected.p.copy(ringPoint(target()))
    else {
      s.track = selected = null
      s.hover = s.assist
      keys.delete('KeyW')
      keys.delete('KeyZ')
      toast('Matching ring • aim and hold H to mine')
    }
  }
  let step = Math.floor(s.time / 300)
  if (step > lastIncome) {
    s.cargo.credits += s.build.length
    lastIncome = step
  }
  advance(dt)
  if (loss || passage?.inside) return
  if (!ground)
    s.best.range = Math.max(
      s.best.range,
      offset(profile(SOL), sys).add(pos).length() / LY,
    )
  s.best.gravity = Math.max(s.best.gravity, (air.g || 0) / 9.81)
  if (air.depth > 0 && target().type !== 4) {
    s.best.depth = Math.max(s.best.depth, air.depth)
    if (
      foot() &&
      ground?.wild.stingers.some((a) => a.distanceToSquared(pos) < 2.45)
    ) {
      air.hazard = 'STINGING REEF • SWIM CLEAR'
      damage(dt * (s.suited ? 3 : 13), 'Reef toxin')
    }
    if (air.depth > 105) programme.contract('depth', 38, 'Deep dive')
  }
  fieldPrompt =
    ground?.post?.step(
      pos,
      fwd(),
      dt,
      foot() && key('KeyE'),
      programme.contract,
    ) || ''
  programme.tick()
  const shelter = localBase()
  if (!loss && !trip)
    events.tick(
      dt,
      sys,
      ground ? target() : close,
      ground,
      pos,
      vel,
      foot(),
      key('Digit4'),
      damage,
      shelter,
      fwd(),
    )
  if (shelter?.power) {
    if (
      Math.abs(shelter.x - pos.x) < 2.9 &&
      Math.abs(shelter.z - pos.z) < 2.35
    ) {
      s.suit = Math.min(100, s.suit + dt * 3)
      s.breath = s.oxygen = 100
    }
    s.oxygen = Math.min(100, s.oxygen + dt * 4)
    s.heat = Math.max(0, s.heat - dt * 5)
  }
  if (!loss)
    survey.guide(
      ground,
      pos,
      ground ? target() : close,
      altitude,
      foot(),
      vel,
      fwd().y,
      key('Digit2'),
      dt,
      air,
    )
}
function navigationCue() {
  if (ground) return ''
  let min = Infinity,
    kind = ''
  const dir = fwd()
  for (const o of nav)
    if (o.volume) {
      const dist = boundary(sys, pos, dir, o.volume)
      if (dist < min) {
        min = dist
        kind = s.galaxy === o.g ? 'EXIT' : 'ENTRY'
      }
    }
  if (min === Infinity || (!selected && vel.length() < 0.1 * LY && s.gear < 8))
    return ''
  return (
    kind + ' ' + range(min) + (vel.length() * 0.25 > min ? ' • OVERSHOOT' : '')
  )
}
function render() {
  comms.update()
  if (passage?.inside) {
    const t = passage.age
    afterimage ??= horizon(renderer)
    afterimage(t)
    $('echo').lastElementChild.textContent =
      t < 4
        ? 'A second, stretched into a corridor.'
        : t < 9
          ? 'Each pulse carries a name.'
          : 'Manifest complete. Signal ends here.'
    return
  }
  const order = $('order'), stepTask=task(s)
  order.hidden=hidden||!!drone||!s.briefing||!stepTask||!!loss
  if(!order.hidden){
    let help=guidance(s,target(),ground,foot(),pilot)
    let action=stepTask[1]
    if(pilot)action='WAIT'
    else if(s.cabin)action=help.startsWith('H')?'H':help.startsWith('Walk')?'F':'W · F'
    else if(foot()&&help.startsWith('Return to ship'))action='F · H'
    else if(ground&&!foot()&&help.startsWith('Hold Space'))action='SPACE'
    else if(ground&&!foot()&&s.mode==='landed')action='F'
    else if(ground&&!foot()&&help.startsWith('U auto'))action='U'
    const title=stepTask[2], body=target(), sample=/sample/i.test(title)
    if(!pilot&&!s.cabin){
      if(s.chapter===4&&!ground&&body.name==='Mars'){action=pos.distanceTo(body.p)>body.radius+standOff(body)*1.5?'U':'R';help=action==='U'?'Mars selected. Press U to fly to the approach point.':'Face Mars with Y, then take the orbital reading with R.'}
      if(sample&&foot()&&survey.line){
        if(survey.ready){action='F';help='Seal the collected sample with F.'}
        else if(/Hold 2/.test(survey.line)){action='HOLD 2';help='Keep the sampler aimed and hold 2 until the progress completes.'}
        else if(/calibrate|redeploy/.test(survey.line)){action='R';help='Calibrate the sampler with R while near the trace.'}
        else if(/Weak trace|ahead|behind|Approach/.test(survey.line)){action='WASD';help=survey.line+' • Walk toward the signal; pulse R again if needed.'}
      }
      if(foot()&&['Reyes','Sato','Quartermaster'].includes(stepTask[5])){
        const person=ground?.contact(stepTask[5])
        if(person&&ground.resident(pos)!==stepTask[5]){action='WASD';help='Follow the '+(stepTask[5]==='Quartermaster'?'SUPPLY DEPOT':stepTask[5])+' beacon. Walk within 3.8 m to speak.'}
        else if(person){action='F';help='Press F (or click this key) to open the conversation.'}
      }
      if(foot()&&title==='Extract a real resource'){action='HOLD H';help='Aim at a visible rock or tree. Keep H held until extraction completes.'}
      if(foot()&&title==='Recover the submerged recorder'){action=s.suited?'HOLD E':'F';if(!s.suited)help='Return to the ship, enter the cabin and equip the suit at the left locker first.'}
      if(foot()&&title==='Restore the broken antenna')action='HOLD E'
      if(placing){action='F';help='Move the habitat preview to level ground, then press F to place it.'}
      if(action==='I'&&foot()&&!workshopAccess()&&!/habitat|solar|research lab|clocks/i.test(title)){action='F';help='Return to Skylark or the supply depot to access a workshop.'}
    }
    if(s.cabin&&!s.suited&&(body.name!=='Earth'||title.includes('recorder'))){action='W · F';help='Walk to the left suit locker. Press F to equip the pressure suit before the airlock.'}
    const button=order.querySelector('#guideAction')
    const commands={I:'cargo',T:'trade',M:'map',R:'scan',U:'pilot',F:'use',H:'helm'}
    button.dataset.act=commands[action]||''
    button.disabled=!commands[action]
    button.setAttribute('aria-label',help)
    for(const [key,id] of [['I','quickWorkshop'],['T','quickTrade'],['M','map']]){
      const el=key==='M'?document.querySelector('#top [data-act="map"]'):$(id)
      el?.classList.toggle('guidePulse',action===key)
    }
    order.querySelector('small').textContent=stepTask[0]
    order.querySelector('b').textContent=stepTask[2]
    order.querySelector('kbd').textContent=action
    order.querySelector('span').textContent=help
    if(lastTask!==stepTask[2]){
      lastTask=stepTask[2]
      if(s.chapter>=2 && s.chapter<=8) {
        soundfx.tone(470,760,.18)
        // Instructions are brief radio calls, not a second narration during the opening.
        if(s.chapter===3||s.chapter===6||s.chapter===8)comms.say(s.chapter===6?'Sato':s.chapter===3?'Reyes':'Survey Control',stepTask[3])
      }
    }
  }
  const alert=$('hazardAlert')
  const danger = air.extreme>.3 && ground && !air.depth ? air.name+' • '+Math.round(air.wind)+' m/s • '+(s.cabin?'Stay inside or equip suit':foot()?'Seek shelter':'Avoid exposed terrain') :
    foot()&&s.suit<35?'CRITICAL HEALTH • return to ship or powered habitat':foot()&&!s.suited&&!s.freshAir?'NO PRESSURE SUIT • return to airlock':air.depth>0&&air.pressure>air.limit?'PRESSURE LIMIT • ascend':''
  alert.hidden=!danger||!!loss||hidden
  alert.textContent=danger
  if(danger&&danger.split(' • ')[0]!==lastDanger){soundfx.tone(700,230,.38)}
  lastDanger=danger.split(' • ')[0]
  let ext = s.third && !foot() && !s.cabin,
    b = target()
  $('balance').textContent =
    (!foot() ? 'HULL ' + Math.ceil(s.hull) + '%   /   ' : '') +
    s.cargo.credits +
    ' CR'
  $('balance').style.color = s.hull < 40 ? '#ff8850' : ''
  $('scout').hidden = true
  if (drone) events.draw(true, true)
  if (drone) {
    for (let id of ['deck', 'hud', 'field', 'flightStatus']) $(id).hidden = true
    $('hint').style.display = $('top').style.display = 'none'
    $('view').style.filter = 'none'
    $('veil').style.backgroundColor = 'transparent'
    ground.frame(drone.pos, s.time)
    cam.position.copy(drone.pos)
    cam.quaternion.copy(drone.q)
    cam.far = 17600
    cam.near = 0.05
    cam.updateProjectionMatrix()
    renderer.render(ground.group, cam)
    drone.paint(ground, cam, hidden)
    return
  }
  $('field').hidden = hidden || !!s.cabin || !!trip || !!loss || !survey.line
  $('fieldText').textContent = survey.line
  $('fieldBar').style.width = survey.progress * 100 + '%'
  const zoom = 0.52
  cam.fov = cam.aspect < 1.35 ? 69 : ground ? 59 : 52
  cam.far = ground ? 17600 : 180000
  cam.near = ground ? 0.055 : 0.08
  cam.updateProjectionMatrix()
  if (ground) {
    ratio = 1
    ground.frame(pos, s.time, fwd())
    ground.ghost.visible = placing && foot()
    if (ground.ghost.visible) {
      const x = pos.x - 9 * Math.sin(s.yaw),
        z = pos.z - 9 * Math.cos(s.yaw)
      ground.ghost.position.set(x, ground.height(x, z), z)
      ground.guide.color.set(siteClear(x, z) ? 0x80ffe5 : 0xff5a32)
    }
    ground.kit(pos, q, survey.rig, s.time, scan, ground)
    cam.position.copy(pos)
  } else {
    sys.primary.outburst =
      s.encounters?.live?.id === 'flare' && !s.encounters.live.done
    world.frame(pos, s.time)
    flightSensor(q, s.time, s.cabin ? 0 : survey.progress)
    nearestPilot = trafficStep(pos, s.time, q, !!layer(close, altitude))
    fleet.draw(
      nav,
      pos,
      nearby,
      selected,
      s.time,
      sys,
      s.visor && s.spectrum,
      s.settings.quality,
    )
    cam.position.set(0, 0, 0)
    for (let a of s.build)
      if (a.obj) a.obj.position.fromArray(a.p).sub(pos).multiplyScalar(1000)
  }
  cam.quaternion.copy(q)
  model.visible = foot() || ext
  if (foot()) {
    model.position.copy(ship)
    if (!ground) model.position.sub(pos).multiplyScalar(1000)
    else if (s.parked) model.position.y = ship.y
    if (s.mode === 'eva' && s.parkQuat) model.quaternion.fromArray(s.parkQuat)
    else model.quaternion.identity()
    if (ground && s.parked) model.rotation.y = s.parkYaw || 0
  } else if (ext) {
    model.position.copy(ground ? pos : V())
    model.quaternion.copy(q)
    if (ground) {
      model.position.y -= 0
      model.rotation.set(0, s.yaw, 0)
    }
    cam.position.add(V(0, 4.5 + zoom * 2, 20.8 + zoom * 13).applyQuaternion(q))
    cam.rotateX(-0.115)
    if (ground)
      cam.position.y = Math.max(
        cam.position.y,
        ground.height(cam.position.x, cam.position.z) + 1.6,
      )
  }
  if (model.visible || s.cabin) loadout(model, s)
  const pose = transitPose,
    c = s.cabin || pose?.from
  let hands = 0
  model.ramp.rotation.x = foot() && !recall ? 0.307 : -Math.PI / 2
  if (c) {
    model.visible = true
    if (!foot()) {
      model.position.copy(ground ? pos : V())
      if (ground) model.rotation.set(0, s.yaw, 0)
      else model.quaternion.copy(q)
    }
    const local = V(
      -c.x * 0.58,
      0.28 + 0.028 * Math.sin(c.walk),
      -c.z * (c.z > 0 ? 0.82 : 1.42),
    )
    let yaw = c.yaw + Math.PI,
      pitch = c.pitch - 0.1
    const smooth = (x) => {
      x = clamp(x)
      return x * x * (3 - 2 * x)
    }
    if (pose) {
      let t = pose.t
      if (pose.kind === 'sit' || pose.kind === 'rise') {
        if (pose.kind === 'rise') t = 1 - t
        yaw = Math.atan2(Math.sin(yaw), Math.cos(yaw)) * (1 - smooth(t * 1.5))
        local.lerp(V(0, 0.34, -2.16), smooth(t * 1.8))
        local.lerp(V(0, 0.025, -3.1), smooth((t - 0.5) * 2))
        pitch = -0.12 - 0.42 * Math.sin(Math.PI * t)
        hands = smooth((t - 0.43) * 2)
      } else if(pose.kind==='suit'){pitch=-.24-.18*Math.sin(Math.PI*t);hands=1} else {
        const entering = pose.kind === 'board'
        if (entering) t = 1 - t
        const end =
          pose.start ||
          cam.position
            .clone()
            .sub(model.position)
            .applyQuaternion(model.quaternion.clone().invert())
        const f = smooth((t - 0.15) / 0.85)
        local.lerp(V(0, 0.3, 5), Math.min(1, f * 2.7))
        local.lerp(end, smooth((f - 0.37) / 0.63))
        local.y += 0.045 * Math.sin(t * 24)
        pitch = -0.13 - 0.35 * Math.sin(Math.PI * t)
        yaw = entering ? 0 : Math.PI * (1 - smooth((t - 0.72) / 0.28))
        model.ramp.rotation.x = -1.57 + 1.88 * smooth(t * 4)
      }
    }
    cam.position
      .copy(local)
      .applyQuaternion(model.quaternion)
      .add(model.position)
    cam.quaternion
      .copy(model.quaternion)
      .multiply(
        new T.Quaternion().setFromEuler(new T.Euler(pitch, yaw, 0, 'YXZ')),
      )
    cam.fov = 78
    cam.near = 0.028
    cam.updateProjectionMatrix()
  }
  if (foot() && !loss && ground && !air.depth) {
    const pace = clamp(Math.hypot(vel.x, vel.z) / 5)
    cam.position.y += Math.sin(s.time * 9) * 0.026 * pace
    cam.rotateZ(0.006 * Math.sin(s.time * 4.5) * pace)
  }
  if (loss) {
    const a = clamp(fallAge / 2.5)
    const cause = $('fatal').dataset.cause
    if (cause === 'water') {
      cam.rotateX(a * 0.82)
      cam.rotateZ(a * 0.7)
    } else if (cause === 'gravity') {
      cam.rotateZ(a * a * 3)
      cam.fov += a * 40
      cam.updateProjectionMatrix()
    } else {
      cam.rotateZ(a * a * 1.34)
      cam.rotateX(-Math.sin(Math.PI * a) * 0.54)
    }
    if (cause === 'heat') cam.rotateY(Math.sin(fallAge * 27) * 0.05 * (1 - a))
    if (foot() && ground)
      cam.position.y += a * a * (cause === 'water' ? 0.5 : -1.4)
    $('view').style.opacity = String(1 - a ** 4)
  }
  for (let p of model.plumes) {
    p.visible = !!recall || (!foot() && s.mode !== 'landed')
    p.scale.y = recall
      ? 1.4 + Math.sin(clock * 27) * 0.3
      : 0.25 + Math.min(speed * 0.022, 6)
    p.position.z = 5.43 + p.scale.y * 0.5
  }
  gearAnim += ((ground && altitude < 0.036 ? 1 : 0) - gearAnim) * 0.15
  for (let leg of model.legs) {
    leg.scale.y = 0.04 + 0.96 * gearAnim
    leg.position.y = leg.userData.height * leg.scale.y
  }
  events.draw(!!(s.cabin || loss), hidden, cam, ground, pos)
  if (ground) warp = 0
  renderer.render(ground ? ground.group : scene, cam)
  const beaconEl=$('missionMarker')
  beaconEl.hidden=true
  if(ground&&!s.cabin&&!hidden&&!loss&&(s.vendorTrack||(stepTask&&s.briefing&&stepTask[4]===b.name))&&(foot()||altitude<.3)){
    const what=s.vendorTrack?'Quartermaster':stepTask?.[5]
    let mark=null
    if(what==='Reyes'||what==='Sato')mark=ground.contact(what)
    if(what==='vault')mark=ground.site.clone().add(V(0,3,0))
    if(what==='bell'||what==='relay')mark=ground.post?.focus
    if(what==='cave')mark=ground.caveMouth
    if(what==='base'){
      const base=s.build.find(a=>a.patch===s.anchor.key)
      if(base)mark=V(base.x,ground.height(base.x,base.z)+3,base.z)
    }
    if(mark){
      const delta=mark.clone().sub(cam.position).applyQuaternion(cam.quaternion.clone().invert()), distance=mark.distanceTo(pos)
      let xy=mark.clone().project(cam),back=delta.z>=0
      const off=back||Math.abs(xy.x)>.94||Math.abs(xy.y)>.85
      if(back){xy.x=delta.x>=0?1:-1;xy.y=.15}
      beaconEl.style.left=(50+clamp(xy.x,-.86,.86)*50)+'%'
      beaconEl.style.top=(50-clamp(xy.y,-.76,.76)*50)+'%'
      beaconEl.textContent=(off?'› ':'◇ ')+(what==='Quartermaster'?'SUPPLY DEPOT':what.toUpperCase())+' · '+Math.round(distance)+' m'
      beaconEl.hidden=false
    }
  }

  if (
    hands ||
    loss ||
    (!hidden && foot() && (air.depth > 0 || extract || survey.rig || key('KeyW')))
  )
    drawArms(
      renderer,
      cam.aspect,
      hands,
      clock,
      s.suited,
      loss ? fallAge : 0,
      air.depth > 0,
      pose?.kind==='suit'?pose:null,
    )
  if (exposure.length) {
    for (const item of exposure) capture(s, item, renderer.domElement)
    exposure = []
    save()
  }
  let coords = null
  if (ground) {
    let n = V().fromArray(s.anchor.n)
    n = pos
      .clone()
      .applyQuaternion(frameFor(n))
      .addScaledVector(n, target().radius * 1000)
      .normalize()
    coords = [Math.asin(clamp(n.y, -1, 1)), Math.atan2(n.x, n.z)]
      .map((c) => ((c * 180) / Math.PI).toFixed(4) + '°')
      .join('   ')
  }
  let info = {
    coords,
    velocity: vel.clone(),
    motion: ground ? null : motion(pos, vel, source(sys, pos)),
    brakingNow,
    cue: navigationCue(),
    vertical: vel.y,
    pos: pos.clone(),
    local: sys.bodies.map((b) => b.p),
    speed,
    air,
    close,
    altitude,
    selected,
    loss,
    boardFX,
    hit:hitFlash,
    extract,
    gearAnim,
    nav,
  }
  if (info.motion && layer(close, altitude)) info.motion.state = 'TRANSIT'
  info.folding = !!trip
  info.probe = ground || foot() || trip ? null : probe(close, altitude, s)

  info.resident =
    ground && foot() ? ground.resident(pos) : null
  info.base = localBase()
  info.market=marketContact()
  info.workshop=workshopAccess()
  info.collecting = survey.progress > 0 && survey.progress < 1
  info.walking =
    !!s.cabin &&
    ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyZ', 'KeyQ'].some((k) => keys.has(k))
  info.freight = nearestPilot
  info.traces = ground?.samples
  info.seal = survey.ready
  info.survey = survey.line
  info.giant =
    !ground &&
    ((close?.gas && altitude < close.atmo) ||
      (close?.star && !close.hole && altitude < close.radius * 0.08))
  s.runtime = info
  info.canLand =
    ground ||
    !!(
      s.hover &&
      target()?.land &&
      !selected &&
      dst(target()) <= standOff(target()) + 18
    )
  info.orbitBody = ground ? target() : source(sys, pos)
  info.link = events.progress
  info.scouting = !!ground && s.time < (sweepEnd || 0)
  info.pilot = pilot
  info.powered = [
    'KeyW',
    'KeyZ',
    'KeyQ',
    'KeyS',
    'KeyA',
    'KeyD',
    'Space',
    'ControlLeft',
    'ControlRight',
  ].some((k) => key(k))
  const strip = $('flightStatus')
  strip.hidden = hidden || !!trip || !!s.cabin || !!loss
  strip.textContent = pilot
    ? 'AUTO  •  ' + routeStatus
    : foot()
      ? (s.suited ? 'SUITED   /   JET ' + Math.ceil(s.fuel) + '%' : 'NO SUIT') +
        '   •   ' +
        (s.freshAir
          ? 'BREATHABLE'
          : s.suited
            ? 'TANK ' + Math.ceil(s.oxygen) + '%'
            : 'NO AIR  ' + Math.ceil(s.breath) + '%')
      : s.hover
        ? 'HOLD  •  P to release'
        : limiter
          ? 'SPEED LIMIT  /  ' + limiter
          : ''
  if (
    s.briefing &&
    !strip.textContent &&
    !selected &&
    !ground &&
    s.time < 80 &&
    !pilot
  )
    strip.textContent =
      'U  approach ' + b.name + '   ·   M  star chart   ·   drag to look'
  if (s.briefing && s.chapter === 0 && !pilot && !ground && b.earth)
    strip.textContent = 'R  scan Earth   ·   U  approach   ·   J  mission'
  if (
    s.briefing &&
    s.chapter === 1 &&
    b.earth &&
    !s.track &&
    !pilot &&
    !ground &&
    !info.canLand
  )
    strip.textContent = 'U   approach Earth   ·   J   next objective'
  if (s.briefing && s.mode === 'landed')
    strip.textContent = 'F  walk cabin  ·  forward to airlock  ·  F  exit'
  if (s.briefing && info.canLand && !ground && !pilot)
    strip.textContent = 'Approach complete  ·  U  land on ' + b.name
  if (recall)
    strip.textContent =
      'SKYLARK INBOUND  /  ' +
      Math.round((1 - recall.p) * recall.duration) +
      ' s'
  const ore = foot() && ground && findOre()
  if (ground && foot() && ground.land.cave(pos.x, pos.z))
    strip.textContent = 'CAVERN   /   headlamp online'
  if (ore) strip.textContent = 'H   MINE   /   ' + ore.material.toUpperCase()
  if (loose())
    strip.textContent = '2   RECOVER   /   ' + loose().material.toUpperCase()
  const insideLayer = !ground && layer(close, altitude)
  if (insideLayer && !foot())
    strip.textContent =
      insideLayer.toUpperCase() +
      '   /   ' +
      (s.hover ? 'HOLD  ·  W dive' : 'S reverse  ·  steer freely') +
      '   ·   ' +
      Math.round(clamp(-altitude / close.radius) * 100) +
      '% depth'
  if (!ground && !pilot && close?.hole && altitude < close.radius * 14)
    strip.textContent =
      'GRAVITY WELL  /  ' +
      (1 + altitude / close.radius).toFixed(2) +
      ' Rs  ·  ' +
      (vel.dot(pos.clone().sub(close.p)) < 0 ? 'INBOUND' : 'OUTBOUND') +
      (wellScale < 0.999 ? '  ·  time ×' + wellScale.toPrecision(2) : '')
  if (limiter && pilot) strip.textContent += '   •   BRAKING'
  if (info.base)
    strip.textContent =
      'FIELD HABITAT   /   I  manage  ·  ' +
      (info.base.power ? 'Online' : 'Solar offline')
  if (info.resident && !survey.ready)
    strip.textContent = 'F  talk to ' + info.resident + '  ·  Field crew'
  if (
    air.hazard &&
    (air.depth > 0 ||
      s.heat > 65 ||
      air.hazard.includes('compression') ||
      air.hazard.includes('Acid'))
  )
    strip.textContent =
      air.hazard.toUpperCase() +
      '   /   ' +
      Math.round(air.pressure) +
      ' bar   /   ' +
      Math.round(s.heat) +
      '% heat'
  if (
    s.chapter === chapters.length - 1 &&
    s.sys === horizonID &&
    close?.hole &&
    altitude < 7 * close.radius &&
    !pilot
  ) {
    strip.textContent = passage?.linked
      ? passage.stable >= 1
        ? 'MANIFEST LOCKED  /  TELEMETRY FADING'
        : altitude < close.radius * 2.5
          ? 'HOLD X   /   STABILIZE   ' + Math.round(100 * passage.stable) + '%'
          : 'CONTROL LOSS  /  STAND BY FOR X'
      : 'FACE WELL   /   HOLD 4 FOR ONE-WAY DIVE  ' +
        Math.round((passage?.charge || 0) * 67) +
        '%'
  }
  if (
    s.briefing &&
    s.chapter === 2 &&
    ground &&
    b.earth &&
    foot() &&
    !recall &&
    !air.hazard
  )
    strip.textContent =
      ground.site.distanceTo(pos) < 6
        ? 'F  decode Earth vault'
        : 'Find the amber Echo vault   ·   F within 6 m'
  if (placing) strip.textContent = 'HABITAT   /   F place   ·   Esc cancel'
  if (ground?.recorder && !s.recorder && !pilot)
    strip.textContent =
      'NACRE   /   R scan mast within 80 m   ·   G look at central mass'
  if (fieldPrompt && foot() && !air.hazard) strip.textContent = fieldPrompt
  const receiver = $('receiver')
  receiver.hidden = hidden || !foot() || !!loss
  if (!receiver.hidden) {
    receiver.className = rangeM() > 600 ? 'weak' : ''
    receiver.textContent =
      'K   /   ' +
      (recall
        ? 'INBOUND'
        : rangeM() > 600
          ? 'OUT OF RANGE'
          : s.callCooldown
            ? 'RECHARGE ' + Math.ceil(s.callCooldown) + 's'
            : 'CALL SKYLARK') +
      '   ·   ' +
      Math.ceil(rangeM()) +
      ' / 600 m'
  }
  const cabinUI = $('cabinUI')
  cabinUI.hidden = !s.cabin
  $('hud').hidden = !!s.cabin
  if (s.cabin) {
    $('hud').hidden = $('deck').hidden = true
    $('hint').style.display = $('top').style.display = 'none'
    $('view').style.filter = 'none'
    $('veil').style.backgroundColor = 'transparent'

    const st = stationAt(s.cabin)
    $('cabinAction').textContent =
      {
        Airlock:
          clock < warnUntil ? 'F   Confirm hazardous exit' : air.extreme>.3 ? 'WARNING • '+air.name+' • F inspect exit' : !s.suited&&!s.freshAir?'SUIT REQUIRED • left locker':'F   Open airlock',
        Helm: 'W   Walk to rear ramp    /    F   Sit at helm',
        Locker: s.suited ? 'F   Store suit' : 'F   Equip suit',
        Refill: 'F   Refill & recover',
      }[st] ||
      'Aft  •  Exit      /      Left  •  Suit      /      Right  •  Refill'
    $('cabinInfo').textContent =
      (s.suited ? 'SUIT ON' : 'SUIT OFF') +
      '   /   O₂ ' +
      Math.ceil(s.oxygen) +
      '%   /   HP ' +
      Math.ceil(s.suit) +
      '%'
    $('cabinAir').textContent =
      'OUTSIDE   /   ' +
      (air.extreme>.3 ? air.name+' • EXTREME WIND' : s.freshAir
        ? 'Breathable'
        : air.depth > 0
          ? 'Submerged'
          : air.temp > 110
            ? 'Extreme heat'
            : air.pressure > 4
              ? 'High pressure'
              : air.pressure
                ? 'Unsafe atmosphere'
                : 'Vacuum') +
      '   •   ' +
      Math.round(air.temp || 0) +
      ' °C'
    soundfx.frame(0, 0)
    return
  }
  hud({
    sys,
    b,
    cam,
    pos,
    ship,
    ground,
    speed,
    clock,
    trip,
    hidden,
    scan,
    near:
      ground && foot() && ground.site.distanceTo(pos) < 6 && !s.sites[b.seed],
    warp,
    ratio,
  })
  effects(s, info, cam, clock, pos, hidden, ground)
  if (!loss) soundfx.frame(speed, warp)
}
function throttle(delta) {
  if (s.cabin || passage) return
  if (pilot) disengage()
  if (ground) {
    s.gear = clamp(s.gear + delta, 0, 2)
    const [label, rate] = localGears[s.gear]
    return toast(label + '  /  ' + rate + ' m/s nominal  ·  Shift boost')
  }
  if (delta > 0 && s.gear >= maxGear(s) && maxGear(s) < 13)
    return toast('Maximum installed range • upgrade the drive in Workshop (I)')
  s.gear = clamp(s.gear + delta, 0, maxGear(s))
  toast(gears[s.gear][0] + '  •  ' + (s.gear >= 5 ? 'FTL range' : 'Sublight'))
}
window.addEventListener(
  'wheel',
  (e) => {
    if (!ui.page && !loss && !foot() && !opening) {
      e.preventDefault()
      throttle(e.deltaY < 0 ? 1 : -1)
    }
  },
  { passive: false },
)
function revive() {
  if (preflight) {
    try {
      restore(preflight)
      s.hover = true
      toast('Restored before EVA • station keeping on')
      return
    } catch {
      preflight = null
    }
  }
  try {
    restore(lastSafe || localStorage.getItem('cosmos.v11.checkpoint') || safe)
  } catch {
    restore(safe)
  }
  keys.clear()
  toast('Checkpoint restored')
}
$('revive').onclick = revive
let last = 0,
  opening = false,
  intro,
  existing = false
function launch(fresh = false) {
  if (!opening) return
  if (
    fresh &&
    existing &&
    !confirm('Start over at Earth and keep this voyage in the previous slot?')
  )
    return
  opening = false
  $('titleScreen').hidden = true
  if (fresh || !existing) {
    cinema = performance.now()
    $('openingBars').hidden = false
  } else finishIntro()
  if (fresh) act('fresh')
  keys.clear()
  last = 0
  soundfx.start()
  soundfx.tone(114, 558, 0.56)
  if (cinema) comms.play(0)
  if (!existing || fresh) checkpoint()
  $('view').animate([{ opacity: 0.25 }, { opacity: 1 }], { duration: 650 })
}
function finishIntro() {
  if (cinema) comms.stop(true)
  cinema = 0
  last = 0
  intro?.dispose()
  intro = null
  $('openingBars').hidden = true
}
$('skip').onclick = finishIntro
$('launch').onclick = () => launch()
$('freshTrip').onclick = () => launch(true)
$('guideOpen').onclick = () => {
  $('guideModal').hidden = false
  document.querySelector('.titleCopy').hidden = true
}
$('backTitle').onclick = () => {
  $('guideModal').hidden = true
  document.querySelector('.titleCopy').hidden = false
}
function frame(ms) {
  if (opening) {
    intro.render(ms)
    requestAnimationFrame(frame)
    return
  }
  if (cinema) {
    const f = clamp((ms - cinema) / 25000)
    intro.render(ms, Math.max(0.0001, f * f * (3 - 2 * f)))
    comms.update()
    if (f >= 1) finishIntro()
    requestAnimationFrame(frame)
    return
  }
  let dt = clamp((ms - (last || ms)) / 1000, 0, 0.2)
  last = ms
  if (loss && fallAge < 2.55) {
    fallAge += dt
    render()
    if (fallAge >= 2.55) $('fatal').hidden = false
  }
  if (!ui.page && !document.hidden && !loss) {
    let n = Math.max(1, Math.ceil(dt / 0.025))
    for (let j = 0; j < n; j++) tick(dt / n)
    render()
    if (dt > 0 && s.settings.autoScale) {
      perfTime += dt
      frames++
      if (perfTime >= 3) {
        frameMean = perfTime / frames
        const previous = resolution
        resolution = clamp(
          resolution +
            (frameMean > 0.039 ? -0.08 : frameMean < 0.019 ? 0.04 : 0),
          s.settings.quality === 0 ? 0.8 : 0.72,
          1,
        )
        if (Math.abs(previous - resolution) > 0.001)
          renderer.setPixelRatio(
            Math.min(
              [0.68, 1, 1.32, 1.65][s.settings.quality],
              devicePixelRatio,
            ) * resolution,
          )
        perfTime = frames = 0
      }
    }
    if (clock - saveTime > 12) {
      save()
      saveTime = clock
    }
  }
  requestAnimationFrame(frame)
}
pos.fromArray(s.xyz)
safe = snapshot()
let recovery = ''
try {
  for (const slot of ['autosave', 'checkpoint', 'previous']) {
    const data = localStorage.getItem('cosmos.v11.' + slot)
    if (!data) continue
    try {
      restore(data)
      existing = true
      if (slot !== 'autosave') recovery = 'Recovered ' + slot
      break
    } catch {
      /* An unreadable slot must not hide the remaining copies. */
    }
  }
} catch {
  /* Browser storage may be disabled for local files. */
}
if (!existing) {
  size()
  setupSystem()
}
Promise.all([
  document.fonts.load('14px Mono'),
  document.fonts.load('16px Space'),
]).finally(() => {
  requestAnimationFrame((ms) => {
    opening = true
    intro = titleScene(renderer)
    $('titleScreen').hidden = false
    $('launch').textContent = existing ? 'Continue voyage' : 'Begin voyage'
    $('freshTrip').hidden = !existing
    $('locationLabel').textContent = existing
      ? (recovery || 'Last transmission') +
        '  /  ' +
        sys.name +
        '  ·  ' +
        target().name
      : 'Skylark   /   Earth orbit'
    $('loading').remove()
    frame(ms)
  })
})
