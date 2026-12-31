import * as T from 'three'
import { V, rng } from './universe'

// Each view is chosen from the terrain, not from a fixed compass bearing.
export function overlook(b, land, structures, rand, i, others = []) {
  let best,
    score = -Infinity
  const phase = rand() * 6.28
  for (let j = 0; j < 120; j++) {
    const a = phase + j * 2.39996,
      r = i === 0 ? 135 + rand() * 65 : 410 + rand() * 940
    let x = Math.sin(a) * r,
      z = Math.cos(a) * r
    if (others.some((p) => Math.hypot(p.p.x - x, p.p.z - z) < 380)) continue
    if (structures.some((o) => Math.hypot(x - o.x, z - o.z) < 12)) continue
    const sea = land.sea(x, z),
      h = land.bed(x, z),
      frozen = land.frozen(x, z)
    const y = frozen ? Math.max(h, sea) : h
    const heights = [
      [-4, 0],
      [4, 0],
      [0, -4],
      [0, 4],
    ].map(([a, c]) => land.bed(x + a, z + c))
    let slope = Math.max(...heights) - Math.min(...heights)
    let drop = 0
    for (let k = 0; k < 6; k++)
      drop = Math.max(
        drop,
        y - land.bed(x + 40 * Math.sin(k), z + 40 * Math.cos(k)),
      )
    const value =
      (i === 3 && [0, 3].includes(b.type)
        ? y < sea - 0.5
          ? 500
          : -Math.abs(y - sea)
        : y < sea + 0.2 && !frozen
          ? -500
          : 0) +
      Math.min(y, 165) * [0.06, 0.15, 0.65, -0.08, 0.38][i] +
      drop * [0.08, 0.25, 0.55, 0.05, 0.12][i] -
      slope * [4, 3, 1, 4, 2][i] +
      rand() * 6
    if (value > score) {
      score = value
      best = {
        x,
        z,
        y: Math.max(y, sea - (b.type === 4 ? 0 : 0.35)),
        wet: !frozen && y < sea && b.type !== 4,
        frozen,
        deep: h < sea - 3,
      }
    }
  }
  return best
}
export function vista(group, b, land, structures, site, i, key) {
  const { x, z, y, deep } = site
  const r = rng('vista' + key),
    life = b.type === 0 || b.type === 9,
    lava = b.type === 4,
    ice = b.type === 2,
    sand = b.type === 8
  const cave =
    !deep && i === 1 && (life || sand || b.type === 1 || b.type === 13 || ice)
  const color = ice
    ? 0x8db5c7
    : lava
      ? 0x39262a
      : sand
        ? 0xb56738
        : life
          ? 0x717365
          : 0x786568
  const rock = new T.DodecahedronGeometry(1, 1),
    hex = new T.CylinderGeometry(0.87, 1, 1, 6)
  const points = rock.attributes.position
  for (let k = 0; k < points.count; k++) {
    let v = V().fromBufferAttribute(points, k)
    v.multiplyScalar(1 + 0.16 * Math.sin(v.x * 5 + v.y * 3) * Math.cos(v.z * 6))
    points.setXYZ(k, v.x, v.y, v.z)
  }
  rock.computeVertexNormals()
  const work = []
  function add(px, py, pz, w, h, d, c, angle = 0) {
    const obj = new T.Object3D()
    obj.position.set(px, py, pz)
    obj.scale.set(w, h, d)
    obj.rotation.set(0, r() * 0.45, angle)
    obj.updateMatrix()
    work.push([obj.matrix, new T.Color(c).multiplyScalar(0.72 + r() * 0.46)])
  }
  if (cave) {
    // An eroded gallery, open at both ends.
    for (let j = -5; j <= 5; j++) {
      const pz = z + j * 2.15,
        base = land.bed(x, pz),
        cap = base + 6 + Math.cos(j * 0.73)
      for (let k of [-1, 1]) {
        let px = x + k * (5.5 + r()),
          floor = Math.min(base, land.bed(px, pz))
        add(
          px,
          floor + (cap - floor) * 0.43,
          pz,
          3.15,
          (cap - floor) * 0.84,
          3.1,
          color,
          k * 0.15,
        )
        structures.push({ x: px, z: pz, r: 2.98, low: floor - 2, h: cap + 2 })
      }
      add(x, cap + 1.5, pz, 6.9, 2.3 + r(), 3.6, color, 0.07 * Math.sin(j))
      structures.push({
        x,
        z: pz,
        box: [5.9, 1.25],
        low: cap - 1,
        h: cap + 3.8,
        r: 0.1,
      })
    }
    const light = new T.PointLight(ice ? 0x4ddeff : 0xffae5b, 36, 15)
    light.position.set(x, y + 2, z)
    group.add(light)
  } else if (deep && !lava) {
    for (let j = 0; j < 40; j++) {
      let a = j * 2.4,
        d = 6 + 12 * r(),
        px = x + Math.cos(a) * d,
        pz = z + Math.sin(a) * d
      let floor = land.bed(px, pz),
        ht = 1.2 + r() * 3.1
      add(px, floor, pz, 1.1 + r(), ht, 1.6, j % 3 ? 0x328482 : 0xd58371)
    }
  } else if (!(life && i === 0)) {
    const n = lava
      ? 57
      : sand
        ? 15
        : ice
          ? 26
          : life
            ? 11
            : 8 + Math.floor(r() * 22)
    for (let j = 0; j < n; j++) {
      let a = r() * 4.4 + 1.15,
        d = 10 + r() * 27,
        px = x + Math.sin(a) * d,
        pz = z + Math.cos(a) * d
      let floor = land.bed(px, pz),
        w = 1 + r() * (sand ? 6 : 3),
        ht =
          2 +
          (lava ? 17 : ice ? 25 : sand ? 12 : life ? 4 : 8) *
            Math.pow(r(), 1.45)
      add(
        px,
        floor,
        pz,
        w,
        ht * (lava || ice ? 2 : 1),
        w * 0.86,
        color,
        ice ? (r() - 0.5) * 0.6 : 0,
      )
      structures.push({
        x: px,
        z: pz,
        r: w * 0.85,
        low: floor - 1,
        h: floor + ht,
      })
    }
  }
  if (work.length) {
    let mesh = new T.InstancedMesh(
      (lava || ice) && !cave ? hex : rock,
      new T.MeshStandardMaterial({
        roughness: 0.86,
        flatShading: true,
        metalness: ice ? 0.25 : 0.03,
      }),
      work.length,
    )
    work.forEach(([m, c], k) => {
      mesh.setMatrixAt(k, m)
      mesh.setColorAt(k, c)
    })
    mesh.castShadow = mesh.receiveShadow = true
    group.add(mesh)
  }
  return cave
    ? ice
      ? 'Glacier tunnel'
      : 'Stone gallery'
    : deep && !lava
      ? 'Tidal reef'
      : life
        ? i === 0
          ? 'Wildflower meadow'
          : 'High pasture'
        : lava
          ? 'Basalt organ'
          : sand
            ? 'Red mesas'
            : ice
              ? 'Frost spires'
              : 'Rim lookout'
}
