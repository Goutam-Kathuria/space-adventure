import * as T from 'three'
import { rng, clamp, V, tau } from './universe'
import { scan } from './hardware'
import { glow } from './space'
const material = (color, emissive = 0) =>
  new T.MeshStandardMaterial({
    color,
    emissive,
    roughness: 0.87,
    side: T.DoubleSide,
  })
export function habitats(group, b, land, s, rock, structures) {
  const random = rng('wild/' + s.anchor.key),
    obj = new T.Object3D()
  const { bed, sea, caveSide: side, entrance, tunnel, caveFloor } = land
  const lava = b.type === 4,
    life = [0, 3, 9].includes(b.type)
  const add = (geo, mat, x, y, z) => {
    let o = new T.Mesh(geo, mat)
    o.position.set(x, y, z)
    group.add(o)
    return o
  }
  const inst = (geo, mat, n) => {
    let g = new T.InstancedMesh(geo, mat, n)
    group.add(g)
    g.frustumCulled = false
    return g
  }
  const lamp = new T.PointLight(0xb4eaff, 0, 40, 1.55)
  group.add(lamp)
  let caveMouth, deepSpot
  if (land.passage) {
    const cols = 14,
      N = 85,
      geo = new T.PlaneGeometry(1, 1, cols, N),
      p = geo.attributes.position
    const outcrop = inst(rock, material(0xffffff), N * 6)
    outcrop.castShadow = true
    outcrop.receiveShadow = true
    const mineral = rng('karst' + s.anchor.key)
    const teeth = inst(
      new T.ConeGeometry(1, 1, 7),
      material(b.type === 2 ? 0x97d5dc : 0x61554d),
      N * 2,
    )
    const moss = inst(rock, material(0x2cbeb0, 0x12605d), N * 2)
    caveMouth = V(side * entrance, caveFloor(0) + 2, tunnel(0))
    for (let j = 0; j <= N; j++) {
      const a = (j * 160) / N,
        x = side * (entrance + a),
        z = tunnel(a),
        floor = caveFloor(a)
      const ceiling = 6.9 + Math.cos(a * 0.11) * 1.57
      const crest = 19 + Math.sin(a * 0.056) * 6 + random() * 4
      for (let k = 0; k <= cols; k++) {
        let d = (k / cols) * 2 - 1
        p.setXYZ(
          j * (cols + 1) + k,
          x,
          floor + crest * (1 - d * d) + 5 + random() * 1.5,
          z + d * 14,
        )
      }
      structures.push({
        x,
        z,
        r: 0.15,
        box: [1.1, 6.3],
        low: floor + ceiling,
        h: floor + crest + 4,
      })
      if (j === N) break
      for (let k = 0; k < 2; k++) {
        const sign = k === 0 ? -1 : 1,
          idx = j * 2 + k
        for (let k = 0; k < 3; k++) {
          let size = 0.5 + mineral() ** 2 * 1.7
          let offset = k === 0 ? 4.55 : k === 1 ? 5.3 : 5.6
          obj.position.set(
            x + mineral() - 0.5,
            floor + (k === 0 ? 0.11 : k === 1 ? 1.75 : 4.64) + mineral() * 0.46,
            z + sign * offset,
          )
          obj.scale.set(
            size * 1.66,
            k === 0 ? size * 0.54 : 1.22 + mineral() * 2.24,
            k === 0 ? size * 0.7 : 1.48 + mineral() * 0.85,
          )
          obj.rotation.set(
            mineral() * 0.47 - 0.24,
            mineral() * 0.53,
            0.54 * mineral() - 0.28,
          )
          obj.updateMatrix()
          outcrop.setMatrixAt(idx * 3 + k, obj.matrix)
          outcrop.setColorAt(
            idx * 3 + k,
            new T.Color(b.type === 2 ? 0x80b5bc : 0x604f45).lerp(
              new T.Color(0x273237),
              mineral() * 0.95,
            ),
          )
        }
        obj.position.set(
          x,
          floor + ceiling - 0.25,
          z + sign * (2 + random() * 3),
        )
        obj.scale.set(
          0.55 + random(),
          0.71 + random() * 3,
          0.58 + random() * 0.72,
        )
        obj.rotation.set(0, 0, Math.PI)
        obj.updateMatrix()
        teeth.setMatrixAt(idx, obj.matrix)
        obj.position.set(x, floor + 0.09, z + sign * (2.7 + random() * 1.46))
        obj.scale
          .set(0.27, 0.16 + random() * 0.28, 0.31)
          .multiplyScalar(random())
        obj.updateMatrix()
        moss.setMatrixAt(idx, obj.matrix)
      }
    }
    geo.computeVertexNormals()
    const skin = add(geo, material(b.type === 2 ? 0xb0eaff : 0x665849), 0, 0, 0)
    skin.castShadow = skin.receiveShadow = true
    const roof = geo.clone(),
      r = roof.attributes.position
    for (let j = 0; j <= N; j++)
      for (let k = 0; k <= cols; k++) {
        const a = (j * 160) / N,
          d = (k / cols) * 2 - 1
        r.setXYZ(
          j * (cols + 1) + k,
          side * (entrance + a),
          caveFloor(a) +
            6.9 +
            Math.cos(a * 0.11) * 1.57 -
            d * d * 3 +
            random() * 0.5,
          tunnel(a) + d * 8.6,
        )
      }
    roof.computeVertexNormals()
    add(roof, material(0x433f39), 0, 0, 0)
  }
  const vent = V(land.volcano[0], bed(...land.volcano) + 2, land.volcano[1])
  let ash, jet, pool
  if (lava) {
    const [x, z] = land.volcano
    vent.y = 127
    pool = add(
      new T.CircleGeometry(21, 60),
      material(0xff8429, 0xff4a02),
      x,
      vent.y - 2,
      z,
    )
    pool.rotation.x = -Math.PI * 0.5
    jet = inst(rock, material(0xff6b23, 0xff4805), 170)
    ash = inst(
      new T.IcosahedronGeometry(1, 1),
      new T.MeshLambertMaterial({
        color: 0x362c32,
        transparent: true,
        opacity: 0.28,
        depthWrite: false,
      }),
      100,
    )
  }
  // Distant vegetation uses low-polygon instancing instead of thousands of separate draw calls.
  const pine = new T.BufferGeometry(),
    foliage = []
  for (let j = 0; j < 3; j++) {
    for (let k = 0; k < 6; k++) {
      const v = ((k + j * 0.3) * Math.PI) / 3,
        w = v + Math.PI / 3,
        r = 0.95 - j * 0.21,
        h = -0.5 + j * 0.23
      foliage.push(
        r * Math.cos(v),
        h + 0.08 * Math.sin(k * 13),
        r * Math.sin(v),
        0,
        h + 0.58,
        0,
        r * Math.cos(w),
        h + 0.08 * Math.cos(k * 14),
        r * Math.sin(w),
      )
    }
  }
  pine.setAttribute('position', new T.Float32BufferAttribute(foliage, 3))
  pine.computeVertexNormals()
  const needles = life ? inst(pine, material(0xffffff), 15500) : null
  const groves = life
    ? inst(new T.IcosahedronGeometry(1, 0), material(0xffffff), 8800)
    : null
  let forestX = Infinity,
    forestZ = Infinity
  function forest(p) {
    if (!needles || b.surge || Math.hypot(p.x - forestX, p.z - forestZ) < 80)
      return
    forestX = p.x
    forestZ = p.z
    let m = 0,
      k = 0
    const startX = Math.round(p.x / 96),
      startZ = Math.round(p.z / 96)
    for (let i = startX - 9; i <= startX + 9; i++)
      for (let j = startZ - 9; j <= startZ + 9; j++) {
        const r = rng(b.seed + 'forest' + i + '/' + j)
        const size = 11 + Math.floor(33 * r())
        for (let a = 0; a < size; a++) {
          const x = (i + r() - 0.5) * 96,
            z = (j + r() - 0.5) * 96
          const h = bed(x, z)
          const d = Math.hypot(x - p.x, z - p.z)
          if (
            h < sea(x, z) + 3 ||
            h > 209 ||
            Math.hypot(bed(x+5,z)-bed(x-5,z),bed(x,z+5)-bed(x,z-5)) > 7 ||
            d < 135 ||
            d > 1050 ||
            land.cave(x, z) ||
            Math.sin(x * 0.033) + Math.cos(z * 0.02) < -0.82
          )
            continue
          const ht = (7 + r() * 12) * clamp((d - 135) / 48)
          obj.position.set(x, h + ht * 0.25, z)
          obj.rotation.set(0.025, r() * 2, 0.035)
          const tint = new T.Color(0x143e32).lerp(
            new T.Color(0x506133),
            r() * 0.82,
          )
          if (h < 40 && a % 2 === 0 && k < 8800) {
            obj.scale.set(ht * 0.34, ht * 0.52, ht * 0.33)
            obj.updateMatrix()
            groves.setColorAt(k, tint)
            groves.setMatrixAt(k++, obj.matrix)
          } else if (m < 15500) {
            obj.scale.set(ht * 0.28, ht * 1.3, ht * 0.28)
            obj.updateMatrix()
            needles.setColorAt(m, tint)
            needles.setMatrixAt(m++, obj.matrix)
          }
        }
      }
    needles.count = m
    groves.count = k
    for (const o of [groves, needles]) {
      o.instanceMatrix.needsUpdate = true
      if (o.instanceColor) o.instanceColor.needsUpdate = true
    }
  }
  const herd = []
  if (life && b.type !== 3) {
    const fur = material(b.earth ? 0x885134 : 0x427268),
      hoof = material(0x282421)
    const ball = new T.SphereGeometry(1, 20, 12)
    const ivory = material(0xc1ac83),
      mantle = material(b.earth ? 0x633d27 : 0x286468)
    fur.bumpMap = mantle.bumpMap = scan('rock_face_03', true)
    fur.bumpScale = mantle.bumpScale = 0.015
    for (let j = 0; j < 11; j++) {
      let root = new T.Group()
      group.add(root)
      const part = (x, y, z, w, h, d, m = fur) => {
        let o = new T.Mesh(ball, m)
        root.add(o)
        o.position.set(x, y, z)
        o.scale.set(w, h, d)
        o.castShadow = true
        return o
      }
      part(0, 1, 0, 0.31, 0.34, 0.81)
      part(0, 0.85, -0.12, 0.25, 0.23, 0.54, ivory)
      part(0, 1.21, -0.06, 0.26, 0.19, 0.67, mantle)
      for (const k of [-1, 1]) {
        part(0.17 * k, 0.99, -0.48, 0.17, 0.35, 0.31)
        part(0.18 * k, 0.94, 0.45, 0.145, 0.34, 0.235)
      }
      const neck = part(0, 1.39, 0.59, 0.195, 0.53, 0.218)
      neck.rotation.x = 0.37
      part(0, 1, -0.63, 0.29, 0.35, 0.33)
      part(0, 1.18, -0.86, 0.064, 0.19, 0.06, hoof).rotation.x = -0.82
      const head = root.children.length
      part(0, 1.82, 0.84, 0.195, 0.19, 0.377)
      part(0, 1.77, 1.18, 0.093, 0.089, 0.063, hoof)
      const legs = []
      if (j % 3 === 1)
        for (const k of [-1, 1]) {
          for (let a = 0; a < 4; a++)
            part(
              k * (0.13 + 0.036 * a),
              1.97 + a * 0.12,
              0.76 - 0.077 * a,
              0.033,
              0.113,
              0.035,
              ivory,
            ).rotation.x = -0.51
          for (let a = 1; a < 4; a++)
            part(
              k * (0.13 + 0.036 * a),
              2.05 + a * 0.12,
              0.85 - 0.077 * a,
              0.02,
              0.14,
              0.02,
              ivory,
            ).rotation.x = 0.29
        }
      for (const k of [-1, 1]) {
        part(0.18 * k, 2, 0.68, 0.058, 0.19, 0.085).rotation.z = -k * 0.63
        part(0.18 * k, 1.87, 0.89, 0.03, 0.033, 0.03, hoof)
        for (const l of [-1, 1]) {
          const limb = new T.Group()
          root.add(limb)
          limb.position.set(0.19 * k, 0.87, 0.49 * l)
          for (const [y, z, w, h, d, m] of [
            [-0.16, 0.03 * l, 0.086, 0.26, 0.104, mantle],
            [-0.48, 0.066 * l, 0.057, 0.185, 0.058, fur],
            [-0.692, 0.036 * l, 0.039, 0.133, 0.046, hoof],
            [-0.812, 0.03, 0.057, 0.059, 0.089, hoof],
          ]) {
            const o = part(0, y, z, w, h, d, m)
            limb.add(o)
          }
          legs.push(limb)
        }
      }
      const pivot = new T.Group()
      root.add(pivot)
      pivot.position.set(0, 1.12, 0.37)
      for (const o of root.children.slice(head))
        if (!legs.includes(o) && o !== pivot) {
          pivot.add(o)
          o.position.sub(pivot.position)
        }
      neck.removeFromParent()
      pivot.add(neck)
      neck.position.sub(pivot.position)
      root.scale.setScalar(0.73 + random() * 0.4)
      herd.push({
        x: -16 - random() * 60,
        z: random() * 42 - 26,
        root,
        pivot,
        state: 'rest',
        legs,
        j,
      })
    }
  }
  let corals,
    kelp,
    fins,
    whale,
    cx = Infinity,
    cz = Infinity
  if (life && land.liquid) {
    const coralM = material(0xfc946a, 0x8c2419)
    const fan = new T.BufferGeometry(),
      pts = [],
      triangles = []
    for (let branch = 0; branch < 11; branch++) {
      const off = branch * 18
      for (let j = 0; j <= 8; j++) {
        const v = j / 8,
          base = (branch - 5) * 0.135,
          dx = 0.042 * (1.1 - v)
        const x = base * Math.pow(v, 0.64) + Math.sin(j * 2 + branch) * 0.04,
          y = v * (1.25 - Math.abs(base)) - 0.13,
          z = 0.14 * Math.cos(v * 2 + branch * 5)
        pts.push(x - dx, y, z, x + dx, y, z + 0.03)
        const a = off + 2 * j
        if (j < 8) triangles.push(a, a + 1, a + 2, a + 2, a + 1, a + 3)
      }
    }
    fan.setAttribute('position', new T.Float32BufferAttribute(pts, 3))
    fan.setIndex(triangles)
    fan.computeVertexNormals()
    corals = inst(fan, coralM, 820)
    const blade = new T.PlaneGeometry(1, 1, 2, 14)
    const pv = blade.attributes.position
    for (let j = 0; j < pv.count; j++) {
      const t = pv.getY(j) + 0.5
      pv.setXYZ(
        j,
        pv.getX(j) * (0.31 - 0.25 * t) + 0.24 * Math.sin(8 * t),
        1.36 * t - 0.12,
        0.13 * Math.cos(13 * t),
      )
    }
    blade.computeVertexNormals()
    kelp = inst(blade, material(0x18847f, 0x063b37), 540)
    whale = new T.Group()
    group.add(whale)
    const skin = material(0x17495b, 0x06252e)
    const oval = (x, y, z, w, h, d, m = skin) => {
      let o = new T.Mesh(new T.SphereGeometry(1, 24, 12), m)
      whale.add(o)
      o.position.set(x, y, z)
      o.scale.set(w, h, d)
      return o
    }
    oval(0, 0, 0, 1.86, 1.04, 5.4)
    oval(0, 0, -4.2, 0.84, 0.56, 3.8)
    fins = []
    for (let side of [-1, 1]) {
      const wing = oval(side * 2.51, 0, 0.4, 3.1, 0.16, 1.3)
      wing.rotation.y = 0.41 * side
      fins.push(wing)
      oval(side * 1.16, 0.13, -7.54, 1.55, 0.16, 0.65).rotation.y = side * 0.5
      for (let j = 0; j < 13; j++)
        oval(
          side * (1.81 - 0.022 * (j - 6) ** 2),
          0.06,
          j * 0.63 - 3.8,
          0.094,
          0.096,
          0.17,
          material(0x8bffff, 0x28c2c9),
        )
    }
    let best = 0
    for (let x = -530; x <= 530; x += 67)
      for (let z = -620; z <= 620; z += 71) {
        const d = sea(x, z) - bed(x, z)
        if (d > best) {
          best = d
          deepSpot = V(x, sea(x, z), z)
        }
      }
  }
  const stingers = []
  let seaOrigin = V(0, 0, 0)
  function step(pos, t) {
    forest(pos)
    let inside =
      land.cave(pos.x, pos.z) && pos.y < caveFloor(side * pos.x - entrance) + 9
    let depth = sea(pos.x, pos.z) - pos.y
    lamp.position.copy(pos)
    lamp.position.y += 0.5
    lamp.intensity = inside ? 57 : depth > 1 && !lava ? 79 : 0
    if (inside) {
      group.fog.color.set(0x10181b)
      group.fog.density = 0.038
    }
    for (let a of herd) {
      const { root, j, legs } = a,
        d = Math.hypot(a.x - pos.x, a.z - pos.z)
      const alarm = d < (s.runtime?.extract ? 26 : 10)
      if (alarm) a.alarmed = t + 2.7
      const flee =
        alarm ||
        a.alarmed > t ||
        herd.some(
          (h) =>
            h !== a && h.alarmed > t && Math.hypot(h.x - a.x, h.z - a.z) < 14,
        )
      const grazing = Math.sin(t * 0.33 + j * 2.45) < 0.12
      a.state = flee ? 'flight' : grazing ? 'feeding' : 'walking'
      const leader = herd[0]
      const angle = flee
        ? Math.atan2(a.x - pos.x, a.z - pos.z)
        : j > 0 && Math.hypot(a.x - leader.x, a.z - leader.z) > 21
          ? Math.atan2(leader.x - a.x, leader.z - a.z)
          : Math.sin(t * 0.12 + j * 0.5) * 2
      const v = flee ? 4.7 : grazing ? 0 : 0.78
      a.pivot.rotation.x +=
        ((v ? 0 : 1.79 + Math.sin(t * 2 + j) * 0.08) - a.pivot.rotation.x) *
        0.18
      let dt = Math.min(0.12, t - (a.last ?? t))
      a.last = t
      const x = a.x + v * dt * Math.sin(angle),
        z = a.z + v * dt * Math.cos(angle)
      if (land.dry(x, z) && Math.abs(bed(x, z) - bed(a.x, a.z)) < 0.26) {
        a.x = x
        a.z = z
      }
      root.position.set(a.x, bed(a.x, a.z), a.z)
      root.rotation.y +=
        Math.atan2(
          Math.sin(angle - root.rotation.y),
          Math.cos(angle - root.rotation.y),
        ) * Math.min(1, dt * (flee ? 9 : 3))
      legs.forEach(
        (o, k) =>
          (o.rotation.x =
            Math.sin(8 * t + j) * v * 0.12 * ([1, 2].includes(k) ? 1 : -1)),
      )
    }
    if (lava) {
      for (let i = 0; i < 170; i++) {
        const f = (i * 0.618 + t * 0.23) % 1,
          r = (17 + 39 * Math.sin(i * 97)) * f
        obj.position
          .copy(vent)
          .add(
            V(
              Math.sin(i * 46) * r,
              4 * f * (1 - f) * (55 + 46 * Math.sin(i * 15)),
              Math.cos(i * 46) * r,
            ),
          )
        obj.scale.setScalar((1 - f) * 1.63)
        obj.updateMatrix()
        jet.setMatrixAt(i, obj.matrix)
        if (i < 100) {
          const a = (i * 0.43 + t * 0.073) % 1
          obj.position
            .copy(vent)
            .add(
              V(
                a * 86 + Math.sin(i * 93) * a * 54,
                a * 262,
                Math.cos(i * 38) * a * 65,
              ),
            )
          obj.scale.setScalar(8 + a * 43)
          obj.updateMatrix()
          ash.setMatrixAt(i, obj.matrix)
        }
      }
      jet.instanceMatrix.needsUpdate = ash.instanceMatrix.needsUpdate = true
    }
    if (!whale) return
    whale.visible = depth > 6 && depth < 245
    if (Math.hypot(pos.x - cx, pos.z - cz) > 34) {
      cx = pos.x
      cz = pos.z
      stingers.length = 0
      seaOrigin.copy(pos)
      let k = 0,
        j = 0
      for (let i = -6; i <= 6; i++)
        for (let m = -6; m <= 6; m++) {
          const ix = Math.round(cx / 11) + i,
            iz = Math.round(cz / 11) + m
          const rand = rng(b.seed + 'reef' + ix + '/' + iz),
            x = (ix + rand()) * 11,
            z = (iz + rand()) * 11,
            y = bed(x, z)
          if (sea(x, z) - y < 3) continue
          for (let u = 0; u < 8; u++) {
            const xx = x + rand() * 5,
              zz = z + rand() * 4
            obj.position.set(xx, bed(xx, zz), zz)
            obj.rotation.set(0.3 - rand(), rand() * 4, 0.44 - rand())
            obj.scale.set(1, 1 + rand() * 3, 1)
            obj.updateMatrix()
            if (u < 4) {
              corals.setMatrixAt(k++, obj.matrix)
              if (u === 0) stingers.push(obj.position.clone().add(V(0, 1.1, 0)))
            } else if (j < 540) {
              obj.scale.y *= 1.7
              obj.updateMatrix()
              kelp.setMatrixAt(j++, obj.matrix)
            }
          }
        }
      corals.count = k
      kelp.count = j
      kelp.instanceMatrix.needsUpdate = corals.instanceMatrix.needsUpdate = true
    }
    if (whale.visible) {
      const a = t * 0.084
      let x = cx + Math.sin(a) * 18,
        z = cz - Math.cos(a) * 18
      const floor = bed(x, z) + 3
      whale.visible = floor < sea(x, z) - 4
      whale.position.set(
        x,
        clamp(seaOrigin.y + Math.sin(a * 3) * 2, floor, sea(x, z) - 4),
        z,
      )
      whale.rotation.y = Math.PI * 0.5 - a
      fins.forEach(
        (o, j) => (o.rotation.z = Math.sin(t * 1.53) * 0.38 * (j ? -1 : 1)),
      )
    }
  }
  return { step, stingers, caveMouth, deepSpot, vent, herd, whale }
}
