import * as T from 'three'
import { V, clamp } from './universe'
// A survey head lives at the measured point. Tubes telescope back to the wrist.
export function fieldkit(scene) {
  const group = new T.Group()
  scene.add(group)
  const dark = new T.MeshStandardMaterial({ color: 0x273038, roughness: 0.65 })
  const metal = new T.MeshStandardMaterial({ color: 0xc6cfd0, metalness: 0.4 })
  const orange = new T.MeshStandardMaterial({
    color: 0xfc7118,
    roughness: 0.52,
  })
  const led = new T.MeshBasicMaterial({ color: 0x70faff })
  function piece(parent, geo, m, x, y, z) {
    const o = new T.Mesh(geo, m)
    parent.add(o)
    o.position.set(x, y, z)
    return o
  }
  const link = new T.Group(),
    head = new T.Group()
  group.add(link, head)
  const pipe = (parent, r1, r2, h, m, y) =>
    piece(parent, new T.CylinderGeometry(r1, r2, h, 24), m, 0, y, 0)
  const shell = pipe(link, 0.037, 0.037, 1, metal, 0.5)
  const cuff = pipe(link, 0.092, 0.12, 0.27, dark, 0)
  const glove = pipe(link, 0.09, 0.08, 0.21, metal, 0.2)
  for (let i = 0; i < 4; i++)
    pipe(link, 0.092, 0.092, 0.021, dark, 0.13 + 0.04 * i)
  pipe(link, 0.125, 0.117, 0.04, orange, -0.11)
  pipe(link, 0.11, 0.107, 0.013, led, -0.074)
  pipe(head, 0.122, 0.141, 0.26, dark, 0.46)
  pipe(head, 0.141, 0.145, 0.033, orange, 0.38)
  pipe(head, 0.148, 0.148, 0.02, led, 0.56)
  pipe(head, 0.126, 0.118, 0.13, metal, 0.646)
  const drill = new T.Group()
  head.add(drill)
  pipe(drill, 0.051, 0.044, 0.45, metal, 0.135)
  const helix = new T.CatmullRomCurve3(
    Array.from({ length: 97 }, (_, i) =>
      V(
        0.056 * Math.cos(i * 0.54),
        i * 0.004 - 0.04,
        0.056 * Math.sin(i * 0.54),
      ),
    ),
  )
  piece(drill, new T.TubeGeometry(helix, 96, 0.012, 6, false), dark, 0, 0, 0)
  const scoop = piece(
    head,
    new T.SphereGeometry(0.19, 20, 8, 0, Math.PI * 2, 0, Math.PI * 0.51),
    metal,
    0,
    0.09,
    0,
  )
  const sensor = pipe(head, 0.062, 0.043, 0.33, dark, 0.19)
  const filter = pipe(head, 0.119, 0.1, 0.26, led, 0.176)
  const jar = pipe(
    head,
    0.084,
    0.084,
    0.21,
    new T.MeshPhongMaterial({
      transparent: true,
      opacity: 0.3,
      color: 0xbcecf7,
      depthWrite: false,
    }),
    0.819,
  )
  const contents = pipe(
    head,
    0.078,
    0.078,
    1,
    new T.MeshLambertMaterial({ color: 0x99523c }),
    0.715,
  )
  const seal = pipe(head, 0.099, 0.096, 0.046, orange, 1)
  const feet = []
  for (let i = 0; i < 3; i++) {
    const leg = pipe(head, 0.025, 0.017, 0.46, metal, 0.21),
      angle = i * 2.094
    leg.position.set(0.17 * Math.sin(angle), 0.21, 0.17 * Math.cos(angle))
    leg.quaternion.setFromUnitVectors(
      V(0, 1, 0),
      V(-0.32 * Math.sin(angle), 1, -0.32 * Math.cos(angle)).normalize(),
    )
    feet.push(leg)
  }
  const flecks = new T.InstancedMesh(
    new T.IcosahedronGeometry(0.013, 0),
    new T.MeshLambertMaterial({ color: 0xc79261 }),
    42,
  )
  head.add(flecks)
  const o = new T.Object3D()
  const light = new T.PointLight(0xa0e7ff, 0.21, 2.5)
  head.add(light)
  light.position.y = 0.74
  let site = '',
    start = 0,
    finish = -100
  group.visible = false
  const pulse = piece(
    scene,
    new T.RingGeometry(0.965, 1, 92),
    new T.MeshBasicMaterial({
      color: 0x77fff2,
      transparent: true,
      side: T.DoubleSide,
      depthWrite: false,
    }),
    0,
    0,
    0,
  )
  pulse.rotation.x = -Math.PI * 0.5
  pulse.visible = false
  return (p, q, rig, t, scan, g) => {
    pulse.visible = scan > 0
    if (scan) {
      pulse.position.copy(p)
      pulse.position.y = Math.max(g.height(p.x, p.z), g.water(p.x, p.z)) + 0.22
      pulse.scale.setScalar(0.25 + (1 - scan) * 8)
      pulse.material.opacity = scan * 0.8
    }
    if (!rig && site) {
      finish = t
      site = ''
    }
    group.visible = !!rig || t - finish < 0.94
    if (!group.visible) return
    if (rig && site !== rig.key) {
      start = t
      site = rig.key
      head.position.fromArray(rig.contact)
    }
    const a = rig ? clamp((t - start) * 3) : clamp(1 - (t - finish) * 1.1)
    head.scale.setScalar(0.24 + 0.76 * a)
    light.intensity = a * 0.21
    const progress = rig?.p ?? 1,
      kind = rig?.tool || ''
    if (rig) {
      drill.visible = kind.startsWith('Drill')
      scoop.visible = kind.startsWith('Scoop')
      filter.visible = kind.startsWith('Filter') || kind.startsWith('Trap')
      sensor.visible = !drill.visible && !scoop.visible && !filter.visible
      flecks.visible =
        (drill.visible || scoop.visible) && progress > 0 && progress < 1
      contents.material.color.set(
        filter.visible ? 0x56cacb : drill.visible ? 0x936845 : 0xb7823e,
      )
      for (const f of feet) f.visible = !filter.visible
    }
    head.rotation.y = Math.atan2(p.x - head.position.x, p.z - head.position.z)
    drill.rotation.y = t * (progress < 1 ? 19 : 0)
    drill.position.y = 0.08 - 0.12 * Math.sin(progress * Math.PI)
    scoop.rotation.x = progress * 3.14
    contents.scale.y = 0.001 + progress * 0.201
    contents.position.y = 0.716 + contents.scale.y * 0.5
    seal.position.y = 0.947 + (rig ? 0.25 * (1 - progress * 0.4) : 0)
    const from = V(0.26, -0.28, -0.38).applyQuaternion(q).add(p)
    const to = head.position
      .clone()
      .add(V(0, 0.57 * a, 0))
      .sub(from)
    link.position.copy(from)
    link.quaternion.setFromUnitVectors(V(0, 1, 0), to.clone().normalize())
    link.scale.setScalar(Math.max(0.01, a))
    shell.position.y = (shell.scale.y = to.length() / Math.max(0.05, a)) * 0.5
    if (flecks.visible)
      for (let j = 0; j < 42; j++) {
        const f = (t * 2.4 + j * 0.618) % 1
        o.position.set(
          Math.sin(j * 77) * f * 0.43,
          1.2 * f * (1 - f),
          Math.cos(j * 77) * f * 0.43,
        )
        o.updateMatrix()
        flecks.setMatrixAt(j, o.matrix)
      }
    flecks.instanceMatrix.needsUpdate = true
  }
}

// A tethered spectrometer moves out from the port equipment bay while integrating a reading.
export function flightSampler(scene) {
  const arm = new T.Group(),
    sensor = new T.Group()
  scene.add(arm)
  arm.add(sensor)
  const link = new T.Line(
    new T.BufferGeometry().setFromPoints([V(), V()]),
    new T.LineBasicMaterial({ color: 0x88ebe3 }),
  )
  link.frustumCulled = false
  arm.add(link)
  const outer = new T.MeshBasicMaterial({ color: 0x36404c }),
    brass = new T.MeshBasicMaterial({ color: 0xdd8c42 }),
    led = new T.MeshBasicMaterial({ color: 0x94fbff })
  function element(geo, m, z = 0) {
    const part = new T.Mesh(geo, m)
    part.position.z = z
    sensor.add(part)
    return part
  }
  element(new T.IcosahedronGeometry(0.28, 1), outer)
  const lens = element(new T.SphereGeometry(0.13, 18, 9), led, 0.22)
  const spin = element(new T.TorusGeometry(0.38, 0.036, 6, 32), brass)
  const scan = element(new T.TorusGeometry(0.35, 0.011, 4, 40), led, -0.36)
  const panes = []
  for (let i = 0; i < 6; i++) {
    const p = element(
      new T.BoxGeometry(0.14, 0.31, 0.061),
      i % 2 ? outer : brass,
    )
    const a = (i * Math.PI) / 3
    p.rotation.z = -a
    p.position.set(0.47 * Math.sin(a), 0.47 * Math.cos(a), 0)
    panes.push(p)
  }
  let extension = 0,
    last = 0
  return (q, t, progress) => {
    const dt = clamp(t - last, 0, 0.1)
    last = t
    extension = clamp(extension + dt * (progress > 0 ? 2.3 : -2.2))
    arm.visible = extension > 0.002
    if (!arm.visible) return
    arm.quaternion.copy(q)
    const a = extension * extension * (3 - 2 * extension)
    sensor.position.set(-2.5 - a, 0.13 + Math.sin(t * 1.6) * 0.14, -2 - 7 * a)
    sensor.rotation.z = t * 0.72
    const p = link.geometry.attributes.position
    p.setXYZ(0, -1.9, -0.48, -1.7)
    p.setXYZ(1, ...sensor.position.toArray())
    p.needsUpdate = true
    for (const pane of panes) pane.scale.y = 0.32 + 0.68 * a
    lens.scale.setScalar(0.5 + progress * 0.66)
    spin.rotation.y = 0.54 * Math.sin(t * 3.1)
    scan.position.z = -0.36 - ((t * 1.3) % 1) * 2.8
    scan.scale.setScalar(1 + 1.2 * ((t * 1.3) % 1))
    scan.visible = progress > 0 && progress < 1
  }
}
