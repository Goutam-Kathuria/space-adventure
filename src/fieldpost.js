import * as T from 'three'
import { V, clamp } from './universe'
import { hardware } from './hardware'
import { box } from './models'

// A persistent piece of field equipment at the first landing region.
// Returning to its landing beacon recreates the same installation.
const posts = {
  Earth: [
    'Blackwater bell',
    'Dive below the coastal shelf to find the orange recovery bell. Face it and hold E to drain the recorder.',
    110,
  ],
  Mars: [
    'The silent array',
    'The broken dish is on the ridge near the second field trace. Bring 1 alloy. Hold E to align the antenna.',
    145,
  ],
  Moon: [
    'Night side',
    'Find the lunar reflector beyond the crater rim near the high sampling site. Point at its base and hold E to unfold it.',
    120,
  ],
  Europa: [
    'Blue ice',
    'Find the seismometer near the first ice survey site. Hold E to lower the probe.',
    160,
  ],
}
export function contractRows(s) {
  return Object.entries(posts)
    .filter(
      ([name]) =>
        Object.values(s.records).some((r) => r.name === name) ||
        Object.values(s.samples).some((r) => r.body === name),
    )
    .map(([name, [title, help, price]]) => [
      name + 'post',
      name + ' • ' + title + '. ' + help,
      price,
    ])
}
export function fieldPost(group, b, land, points, s) {
  const name = b.name,
    c = posts[name],
    id = name + 'post'
  if (!c || s.visitedSites[b.seed]?.[0]?.key !== s.anchor.key) return null
  const ocean = name === 'Earth',
    mars = name === 'Mars',
    moon = name === 'Moon'
  const anchor = points[ocean ? 3 : mars ? 1 : moon ? 2 : 0]?.p
  if (!anchor) return null
  let x = anchor.x + 19,
    z = anchor.z - 13,
    y = land.bed(x, z)
  if (ocean) {
    let best = Infinity
    for (let a = -400; a <= 400; a += 12)
      for (let d = -430; d <= 430; d += 12) {
        const depth = land.sea(a, d) - land.bed(a, d)
        if (depth < 9 || depth > 86 || land.frozen(a, d)) continue
        const score = Math.abs(depth - 38) + 0.035 * Math.hypot(a, d + 215)
        if (score < best) {
          x = a
          z = d
          y = land.bed(x, z)
          best = score
        }
      }
  }
  if (!ocean) y = Math.max(y, land.sea(x, z))
  const root = new T.Group(),
    rotor = new T.Group()
  group.add(root)
  root.position.set(x, y, z)
  root.add(rotor)
  const mat = (color) =>
    new T.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0.32 })
  const shell = mat(0xf1934c),
    dark = mat(0x182730),
    foil = mat(0xdbe2e6)
  const light = new T.MeshBasicMaterial({ color: 0xff9229 })
  const lamp = new T.PointLight(0xffac61, 37, 13)
  lamp.position.set(0, 3.8, 0)
  root.add(lamp)
  const cylinder = (r, h, m, cy) => {
    const piece = new T.Mesh(new T.CylinderGeometry(r, r, h, 32), m)
    root.add(piece)
    piece.position.y = cy
  }
  cylinder(1.68, 0.35, dark, 0.2)
  cylinder(1.33, 0.55, shell, 0.58)
  for (let i of [-1, 1])
    for (let j of [-1, 1])
      box(root, foil, 1.1 * i, -0.4, 1.1 * j, 0.22, 3, 0.22)
  if (ocean) {
    cylinder(1.1, 1.55, shell, 1.51)
    cylinder(1.14, 0.39, dark, 1.8)
    cylinder(1.18, 0.1, light, 2.1)
    const dome = new T.Mesh(new T.SphereGeometry(1.1, 32, 16), foil)
    root.add(dome)
    dome.position.y = 2
    rotor.position.y = 2.4
    for (let i of [-1, 1]) box(rotor, light, i * 1.27, 0, 0, 0.12, 2, 0.12)
  } else if (mars || moon) {
    cylinder(0.26, 3, foil, 2)
    rotor.position.y = 3.5
    if (mars) {
      const bowl = new T.Mesh(
        new T.SphereGeometry(4, 42, 16, 0, Math.PI * 2, Math.PI - 0.86, 0.86),
        foil,
      )
      foil.side = T.DoubleSide
      rotor.add(bowl)
      bowl.position.y = 4
      box(rotor, dark, 0, 1, 0, 0.09, 2, 0.09)
      box(rotor, light, 0, 2, 0, 0.34, 0.39, 0.34)
    } else {
      for (let i = -2; i <= 2; i++)
        for (let j = -1; j <= 1; j++)
          box(
            rotor,
            (i + j) % 2 ? foil : light,
            i * 0.75,
            0,
            j * 0.75,
            0.7,
            0.12,
            0.7,
          )
    }
  } else rotor.position.y = 1
  const module = hardware(
    ocean ? 'Kit2' : mars ? 'Kit0' : moon ? 'Kit1' : 'Kit4',
  )
  module.position.set(0, 0.6, 0)
  module.scale.setScalar(1.5)
  rotor.add(module)
  const focus = V(x, y + 1.5, z)
  let amount = s.contracts[id] ? 1 : 0
  return {
    focus,
    step(pos, dir, dt, working, grant) {
      const d = focus.clone().sub(pos),
        r = d.length(),
        look = d.normalize().dot(dir)
      const done = !!s.contracts[id],
        need = mars && !s.cargo.alloy
      if (!done) {
        amount = clamp(
          amount +
            (working && r < 7 && look > 0.85 && !need ? dt / 4 : -dt * 0.45),
        )
        if (amount >= 1) {
          if (mars) s.cargo.alloy--
          s.cargo[ocean ? 'pearl' : mars ? 'crystal' : 'alloy'] += 2
          grant(id, c[2], c[0])
        }
      }
      if (ocean) rotor.position.y = 2.4 + amount * 2
      else if (mars) rotor.rotation.z = 1.65 - 1.25 * amount
      else if (moon) rotor.rotation.x = 1.5 - amount
      else rotor.position.y = 1.8 - amount * 1.54
      light.color.set(amount >= 1 ? 0x64ffcf : 0xffa134)
      lamp.color.copy(light.color)
      if (done || r > 64) return ''
      return (
        c[0] +
        '   /   ' +
        (r > 7
          ? Math.ceil(r) +
            ' m • ' +
            (look < 0 ? 'behind you' : 'look for amber lights')
          : look < 0.85
            ? 'Face the instrument'
            : need
              ? 'Needs 1 alloy • mine a sample seam'
              : 'Hold E  •  ' + Math.floor(amount * 100) + '%')
      )
    },
  }
}
