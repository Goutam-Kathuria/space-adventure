import { finish } from './finish'
import * as T from 'three'
import { tau } from './universe'
export const paints = [0xe1e4e1, 0xe7662e, 0x379d97, 0x9282c9]
function material(color, lit = false) {
  return lit
    ? new T.MeshBasicMaterial({ color })
    : new T.MeshStandardMaterial({ color, metalness: 0.36, roughness: 0.53 })
}
function part(g, geom, m, x, y, z) {
  let o = new T.Mesh(geom, m)
  o.position.set(x, y, z)
  g.add(o)
  return o
}
export function box(g, m, x, y, z, a, b, c) {
  return part(g, new T.BoxGeometry(a, b, c), m, x, y, z)
}
export function station(radius) {
  let g = new T.Group(),
    hull = material(0x868f9a),
    light = material(0x81fffa, true),
    dark = material(0x283544)
  for (let j of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      let o = part(
        g,
        new T.TorusGeometry(0.79 + i * 0.048, i === 1 ? 0.016 : 0.045, 8, 64),
        i === 1 ? light : hull,
        0,
        j * 0.19,
        0,
      )
      o.rotation.x = 1.571
    }
    for (let i = 0; i < 24; i++) {
      let a = (tau * i) / 24
      box(
        g,
        i % 4 ? dark : hull,
        0.85 * Math.cos(a),
        j * 0.19,
        0.85 * Math.sin(a),
        0.166,
        0.148,
        0.157,
      ).rotation.y = -a
      if (i % 4 === 0)
        box(
          g,
          hull,
          0.41 * Math.cos(a),
          j * 0.19,
          0.41 * Math.sin(a),
          0.8,
          0.069,
          0.081,
        ).rotation.y = -a
    }
  }
  for (let i = -4; i <= 4; i++)
    part(
      g,
      new T.CylinderGeometry(0.22, 0.24, 0.11, 12),
      i % 2 ? hull : dark,
      0,
      i * 0.12,
      0,
    )
  part(g, new T.CylinderGeometry(0.03, 0.12, 1.85, 8), light, 0, 0, 0)
  g.scale.setScalar(radius)
  g.rotation.z = 0.22
  if (g.legs) for (let leg of g.legs) leg.userData.height = leg.position.y
  return g
}
export function vessel(paint = 0) {
  let g = new T.Group(),
    hull = material(paints[paint]),
    dark = material(0x253141),
    gap = material(0x101620),
    blue = material(0x6cf6ff, true),
    gold = material(0xf5803c),
    glass = material(0x20425a)
  hull.map = finish()
  hull.bumpMap = hull.map
  hull.bumpScale = 0.052
  hull.metalness = 0.48
  hull.roughness = 0.32
  for (const sign of [-1, 1]) {
    const nav = material(sign < 0 ? 0xff4b28 : 0x2affa4, true)
    box(g, nav, 4.72 * sign, 0.15, 1.48, 0.136, 0.17, 0.22)
    const frame = box(g, dark, sign * 1.4, -0.24, -1.77, 0.89, 0.47, 0.19)
    frame.rotation.x = -0.16
    box(g, blue, sign * 1.4, -0.14, -1.88, 0.51, 0.056, 0.06)
    for (let j = 0; j < 4; j++) {
      const slat = box(
        g,
        j === 0 ? gold : gap,
        sign * (2.98 + j * 0.29),
        0.177,
        0.94 + j * 0.197,
        0.188,
        0.041,
        0.07,
      )
      slat.rotation.y = -sign * 0.61
    }
    for (let j = 0; j < 3; j++) {
      const torus = part(
        g,
        new T.TorusGeometry(0.52 - j * 0.063, 0.046, 8, 36),
        j === 1 ? blue : dark,
        sign * 1.38,
        0.08,
        2.48 + j * 0.061,
      )
    }
    box(g, gold, sign * 0.34, 0.604, -2.83, 0.086, 0.03, 0.93).rotation.y =
      sign * 0.184
    box(g, hull, sign * 0.4, 0.76, 1.15, 0.29, 0.18, 1.32)
  }
  glass.metalness = 0.65
  glass.roughness = 0.13
  glass.emissive.set(0x09334b)
  for (let sign of [-1, 1]) {
    for (let j = 0; j < 3; j++)
      box(
        g,
        j === 1 ? gold : gap,
        sign * 1.39,
        0.623,
        1.62 + j * 0.12,
        0.73,
        0.035,
        0.069,
      )
    for (let j = 0; j < 4; j++)
      box(
        g,
        dark,
        sign * (2.08 + j * 0.37),
        0.32,
        0.86 + j * 0.16,
        0.22,
        0.055,
        0.31,
      ).rotation.y = sign * 0.22
    for (let j = 0; j < 10; j++) {
      let a = (j * Math.PI) / 5
      box(
        g,
        j % 3 ? dark : gold,
        sign * 1.38 + Math.cos(a) * 0.487,
        0.08 + Math.sin(a) * 0.487,
        2.27,
        0.11,
        0.118,
        0.4,
      ).rotation.z = a
    }
    box(g, gold, sign * 1.59, 1.43, 1.7, 0.15, 0.115, 0.81).rotation.x = 0.45
  }
  g.plumes = []
  g.legs = []
  function panel(coords, thick, m, y) {
    let s = new T.Shape()
    coords.forEach(([x, z], i) => (i ? s.lineTo(x, z) : s.moveTo(x, z)))
    s.closePath()
    let geo = new T.ExtrudeGeometry(s, {
      depth: thick,
      bevelThickness: 0.055,
      bevelSize: 0.052,
      bevelSegments: 2,
    })
    let o = part(g, geo, m, 0, y, 0)
    o.rotation.x = Math.PI / 2
    return o
  }
  panel(
    [
      [-0.33, -3.8],
      [0.33, -3.8],
      [1.24, 0.5],
      [0.86, 2.3],
      [-0.86, 2.3],
      [-1.24, 0.5],
    ],
    0.74,
    dark,
    0.34,
  )
  panel(
    [
      [-0.27, -3.9],
      [0.27, -3.9],
      [0.99, 0.46],
      [0.67, 2],
      [-0.67, 2],
      [-0.99, 0.46],
    ],
    0.31,
    hull,
    0.59,
  )
  let c = part(g, new T.SphereGeometry(1, 16, 10), glass, 0, 0.52, -1.23)
  c.scale.set(0.57, 0.49, 1.48)
  box(g, dark, 0, 0.89, -0.86, 0.09, 0.15, 2.05)
  g.plumes = []
  g.legs = []
  for (let i of [-1, 1]) {
    let pts = [
      [0.92, -1.55],
      [4.75, 1.43],
      [4.6, 1.92],
      [0.82, 1.3],
    ].map(([x, z]) => [i * x, z])
    panel(pts, 0.23, hull, 0.1)
    panel(
      [
        [1.6, -0.91],
        [4.67, 1.41],
        [4.61, 1.54],
        [1.52, -0.55],
      ].map(([x, z]) => [i * x, z]),
      0.05,
      dark,
      0.15,
    )
    panel(
      [
        [2.24, -0.14],
        [2.5, 0.09],
        [2.8, 1.53],
        [2.56, 1.49],
      ].map(([x, z]) => [i * x, z]),
      0.043,
      gold,
      0.15,
    )
    box(g, blue, 4.62 * i, 0.14, 1.67, 0.13, 0.14, 0.38)
    box(g, hull, i * 1.38, 0.1, 0.22, 0.86, 0.88, 3.95)
    box(g, dark, i * 1.38, 0.53, 0.72, 0.69, 0.21, 2.78)
    for (let j = 0; j < 7; j++)
      box(g, gap, i * 1.38, 0.66, -0.49 + j * 0.21, 0.57, 0.1, 0.102)
    box(g, hull, i * 1.57, 0.97, 1.44, 0.12, 1.45, 1.04).rotation.set(
      0.45,
      0,
      -i * 0.37,
    )
    for (let j = 0; j < 4; j++) {
      let a = part(
        g,
        new T.CylinderGeometry(0.54 - j * 0.064, 0.54 - j * 0.064, 0.26, 12),
        [dark, gap, hull, blue][j],
        i * 1.38,
        0.08,
        1.94 + j * 0.202,
      )
      a.rotation.x = Math.PI / 2
    }
    let p = part(
      g,
      new T.ConeGeometry(0.34, 1, 12),
      new T.MeshBasicMaterial({
        color: 0x66deff,
        transparent: true,
        opacity: 0.64,
        blending: T.AdditiveBlending,
      }),
      i * 1.38,
      0.08,
      3,
    )
    p.rotation.x = Math.PI / 2
    g.plumes.push(p)
    for (let j of [-1, 1]) {
      g.legs.push(box(g, dark, i * 0.81, -0.71, j * 1.29, 0.17, 0.97, 0.2))
      g.legs.push(box(g, gap, i * 0.81, -1.19, j * 1.29, 0.52, 0.14, 0.83))
    }
  }
  box(g, gap, 0, 0.04, 2.31, 1.54, 0.55, 0.17)
  for (let i = 0; i < 6; i++)
    box(g, blue, 0, 0.26 - i * 0.087, 2.409, 1.27, 0.043, 0.06)
  if (g.legs) for (let leg of g.legs) leg.userData.height = leg.position.y
  return g
}
