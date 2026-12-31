import * as T from 'three'
import assets from './scans'
const geo = {},
  maps = {}
export function scan(key, normal = false) {
  const name = key + (normal ? '_nor_gl' : '_Diffuse')
  if (!maps[name]) {
    const t = (maps[name] = new T.TextureLoader().load(assets[name]))
    t.wrapS = t.wrapT = T.RepeatWrapping
    t.anisotropy = 4
    if (!normal) t.colorSpace = T.SRGBColorSpace
  }
  return maps[name]
}
export function mesh(name) {
  if (geo[name]) return geo[name]
  const bytes = assets[name],
    d = new DataView(bytes.buffer, bytes.byteOffset),
    read = (i) => d.getUint32(i * 4, true),
    n = read(0),
    m = read(1)
  const g = (geo[name] = new T.BufferGeometry())
  const array = new Float32Array(n * 8)
  for (let i = 0; i < n; i++)
    for (let k = 0; k < 8; k++) {
      const sign = k === 2 || k === 5 ? -1 : 1
      array[i * 8 + k] =
        (sign * d.getInt16(40 + i * 16 + k * 2, true)) /
        (k < 3 ? 3200 : k < 6 ? 32767 : 2048)
    }
  const b = new T.InterleavedBuffer(array, 8)
  for (let [key, l, o] of [
    ['position', 3, 0],
    ['normal', 3, 3],
    ['uv', 2, 6],
  ])
    g.setAttribute(key, new T.InterleavedBufferAttribute(b, l, o))
  const idx = new Uint32Array(m)
  for (let i = 0; i < m; i++) idx[i] = read(10 + n * 4 + i)
  g.setIndex(new T.BufferAttribute(idx, 1))
  for (let j = 0, k = 0; j < 8; j++) {
    let count = read(2 + j)
    if (count) g.addGroup(k, count, j)
    k += count
  }
  return g
}
export function hardware(name, paint = 0) {
  let mats = [
    [0xe4e4da, 0xe95926, 0x259c99, 0x9477ce][paint],
    0x202b39,
    0xbecbd1,
    0xf37030,
    0x6dffff,
    0xff9226,
    0x151a1f,
    0x10435b,
  ].map(
    (color, i) =>
      new T.MeshStandardMaterial({
        color,
        side: T.DoubleSide,
        roughness: i === 7 ? 0.15 : 0.45,
        metalness: i === 1 ? 0.47 : 0.23,
        ...(i < 4
          ? {
              normalMap: scan('metal_plate_02', true),
              normalScale: new T.Vector2(0.23, 0.23),
            }
          : {}),
        ...(i === 4 || i === 5
          ? { emissive: color, emissiveIntensity: 1.8 }
          : {}),
      }),
  )
  let o = new T.Mesh(mesh(name), mats)
  o.castShadow = o.receiveShadow = true
  return o
}
export function skylark(paint = 0) {
  const g = new T.Group(),
    craft = hardware('Skylark', paint)
  g.add(craft)
  craft.position.y = -2.4
  const ramp = hardware('Ramp')
  craft.add(ramp)
  ramp.position.set(0, 1.02, 5.01)
  g.ramp = ramp
  ramp.rotation.x = -Math.PI / 2
  const lamp = new T.PointLight(0xe3faff, 9, 6)
  lamp.position.set(0, 3.16, 0)
  craft.add(lamp)
  const glow = new T.PointLight(0xffbc74, 5, 4.6)
  glow.position.set(0, 3.2, 4.1)
  craft.add(glow)
  g.legs = []
  g.plumes = []
  for (let side of [-1, 1]) {
    let p = new T.Mesh(
      new T.CylinderGeometry(0.03, 0.255, 1, 24),
      new T.MeshBasicMaterial({
        color: 0x83ffff,
        transparent: true,
        opacity: 0.55,
        blending: T.AdditiveBlending,
        depthWrite: false,
      }),
    )
    p.rotation.x = Math.PI / 2
    p.position.set(side * 2.56, -0.17, 5.55)
    g.add(p)
    g.plumes.push(p)
  }
  return g
}
export function plants(g, land, r, i, j, n) {
  const o = new T.Object3D()
  for (const [name, h, count] of [
    ['fern_02', 0.84, 23],
    ['shrub_01', 1.3, 15],
    ['grass_medium_01', 0.54, 26],
  ]) {
    const a = new T.InstancedMesh(
      mesh(name + '_far'),
      new T.MeshLambertMaterial({
        side: T.DoubleSide,
        map: scan(name),
        alphaTest: 0.48,
      }),
      count,
    )
    let k = 0
    for (let t = 0; t < count; t++) {
      const x = i * 64 + r() * 64 - 32,
        z = j * 64 + r() * 64 - 32,
        y = land.bed(x, z)
      if (y < land.sea(x, z) + 0.45 || land.cave(x, z) || Math.hypot(x, z) < 10)
        continue
      o.position.set(x, y - 0.05, z)
      o.rotation.y = 6.28 * r()
      o.scale.setScalar(h * (0.7 + r()))
      o.updateMatrix()
      a.setMatrixAt(k++, o.matrix)
    }
    a.count = k
    a.receiveShadow = true
    g.add(a)
  }
}
// Cabin racks match the workshop hardware as the player installs modules.
export function loadout(g, s) {
  const keys = [
    s.up.drive,
    s.up.laser,
    s.up.suit,
    s.stabilizerMesh,
    s.surveyBoost,
  ]
  if (g.rack === keys.join('-')) return
  g.rack = keys.join('-')
  for (let i = 0; i < 5; i++) {
    let unit = g.getObjectByName('module' + i)
    if (!unit && keys[i]) {
      unit = hardware('Kit' + i)
      unit.name = 'module' + i
      g.add(unit)
      unit.position.set(
        i % 2 ? 1.18 : -1.18,
        -0.31,
        Math.floor(i / 2) * 0.58 - 0.48,
      )
    }
    if (unit) {
      unit.visible = !!keys[i]
      unit.scale.setScalar(0.41 + 0.04 * Number(keys[i]))
    }
  }
}
