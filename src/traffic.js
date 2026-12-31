import { crewModel, depotModel } from './crew'
import * as T from 'three'
import { V, clamp, rng, tau } from './universe'
import { box } from './models'
import { glow } from './space'
const mat = (c) =>
  new T.MeshStandardMaterial({ color: c, metalness: 0.4, roughness: 0.52 })
function ferry(i) {
  const g = new T.Group(),
    white = mat(i % 2 ? 0xb1bfce : 0xceb278),
    trim = mat(0x303845)
  const lamp = new T.MeshBasicMaterial({ color: 0x91ebff })
  box(g, trim, 0, 0, 0, 2.4, 1.6, 10)
  box(g, white, 0, 0.3, -3.7, 2.9, 2.1, 3.5)
  box(g, lamp, 0, 0.57, -5.5, 2.3, 0.4, 0.14)
  for (const a of [-1, 1]) {
    box(g, trim, a * 2, 0, 2, 3.1, 0.54, 3.4)
    for (let j = 0; j < 3; j++)
      box(g, white, a * 1.45, 0.1, -0.9 + 1.45 * j, 1.3, 2, 1.28)
    box(g, white, a * 3.08, 0, 2.75, 1.3, 1.3, 4.4)
    box(g, lamp, a * 3.08, 0, 5, 1.1, 1.1, 0.14)
    const trail = glow(0x3dc7ff, 5, 0.9)
    trail.position.set(a * 3.08, 0, 5.35)
    g.add(trail)
  }
  return g
}
export function traffic(group, sys, s) {
  const nodes = sys.bodies.filter(
    (b) => b.civ || b.kind === 'station' || b.land,
  )
  const pilots = Array.from(
    { length: Math.min(nodes.length * 2, 9) },
    (_, i) => {
      const g = ferry(i)
      group.add(g)
      const a = nodes[i % nodes.length],
        b = nodes[(i + 1) % nodes.length]
      return {
        g,
        a,
        b,
        i,
        phase: rng(sys.id + 'courier' + i)(),
        name: [
          'Osprey',
          'Lark',
          'Sable',
          'Argosy',
          'Kestrel',
          'Pelican',
          'Prism',
          'Otter',
          'Cinder',
        ][i],
      }
    },
  )
  const visitor = ferry(5)
  group.add(visitor)
  const stream = new T.InstancedMesh(
    new T.ConeGeometry(1, 1, 5),
    new T.MeshBasicMaterial({
      color: 0xffcc94,
      transparent: true,
      opacity: 0.79,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
    100,
  )
  stream.frustumCulled = false
  group.add(stream)
  const fragment = new T.Object3D()
  fragment.quaternion.setFromUnitVectors(
    V(0, 1, 0),
    V(1, -0.5, -0.12).normalize(),
  )
  const line = new T.Line(
    new T.BufferGeometry().setFromPoints([V(), V()]),
    new T.LineBasicMaterial({
      color: 0x72f4ec,
      transparent: true,
      opacity: 0.83,
    }),
  )
  line.frustumCulled = false
  group.add(line)
  return (p, t, q, inside) => {
    let nearest = null
    for (let o of pilots) {
      const { a, b, i, g } = o
      const f = (t / (110 + i * 14) + o.phase) % 1,
        u = 0.5 - 0.5 * Math.cos(tau * f)
      const at = a.p.clone().lerp(b.p, u)
      at.y +=
        a.radius * (1 - u) * 1.45 +
        b.radius * u * 1.45 +
        500 * Math.sin(f * tau)
      const d = at.distanceTo(p)
      g.visible = d < 120 && !inside
      if (g.visible) {
        g.position.copy(at.sub(p)).multiplyScalar(1000)
        g.lookAt(
          g.position
            .clone()
            .add((f < 0.5 ? a : b).p.clone().sub((f < 0.5 ? b : a).p)),
        )
      }
      if (!nearest || d < nearest.d)
        nearest = {
          d,
          name: o.name,
          from: (f < 0.5 ? a : b).name,
          to: (f < 0.5 ? b : a).name,
        }
    }
    const e = s.encounters?.live
    stream.visible = !!(e?.id === 'shower' && e.origin && !inside)
    line.visible = false
    if (stream.visible) {
      const r = rng(e.seed)
      stream.position.fromArray(e.origin).sub(p).multiplyScalar(1000)
      stream.visible = stream.position.length() < 24000
      for (let i = 0; i < 100; i++) {
        const x = (((t - e.start) * (0.074 + r() * 0.044) + r()) % 1) - 0.5
        fragment.position.set(
          5100 * x,
          3550 * (r() - 0.5) - 2550 * x,
          2990 * (r() - 0.5) - 612 * x,
        )
        fragment.scale.set(1.4, 60 + r() ** 3 * 510, 1.4)
        fragment.updateMatrix()
        stream.setMatrixAt(i, fragment.matrix)
      }
      stream.instanceMatrix.needsUpdate = true
    }
    visitor.visible = !!(
      !inside &&
      e?.origin &&
      ['distress', 'convoy'].includes(e.id)
    )
    if (visitor.visible) {
      visitor.position.fromArray(e.origin).sub(p).multiplyScalar(1000)
      visitor.visible = visitor.position.length() < 9000
      visitor.rotation.y = Math.sin(t * 0.18) * 0.15
      visitor.rotation.z = 0.05 * Math.sin(t * 0.31)
      visitor.position.y += Math.sin(t * 0.55) * 0.75
      line.visible = s.runtime?.link > 0
      if (line.visible) {
        const p = line.geometry.attributes.position
        const from = V(1.5, -0.8, -1.6).applyQuaternion(q)
        p.setXYZ(0, ...from.toArray())
        p.setXYZ(1, ...visitor.position.toArray())
        p.needsUpdate = true
      }
    }
    return nearest
  }
}
export function groundLife(group, b, s, land, structures, vault) {
  const homes = structures.filter((o) => o.box && o.box[0] === 3.24)
  if (vault) homes.unshift({ x: vault.x, z: vault.z + 5, reyes: true })
  if(b.name==='Mars'){
    let x=32,z=-24
    for(let i=0;i<24&&!land.dry(x,z,3);i++){x=24*Math.cos(i);z=24*Math.sin(i)}
    homes.unshift({x,z,sato:true})
  }
  if(b.earth||b.name==='Mars'||b.civ){
    const origin=homes[0]||{x:0,z:0}
    let choice=null
    for(let i=0;i<36;i++){
      const a=i*2.39996,d=26+i*.9,x=origin.x+Math.cos(a)*d,z=origin.z+Math.sin(a)*d
      if(land.dry(x,z,4)&&Math.abs(land.bed(x+3,z)-land.bed(x-3,z))<2&&Math.abs(land.bed(x,z+3)-land.bed(x,z-3))<2){choice={x,z,merchant:true};break}
    }
    if(!choice)choice={x:origin.x+19,z:origin.z+10,merchant:true}
    homes.unshift(choice)
    const stall=depotModel();stall.position.set(choice.x,land.bed(choice.x,choice.z),choice.z)
    group.add(stall)
  }
  const people=homes.slice(0,7).map((o,j)=>{
    const name=o.merchant?'Quartermaster':o.reyes?'Reyes':o.sato?'Sato':['Mira','Tavi','Ren','Idris','Nila','Sol','Ivo'][j]
    const g=crewModel(name);g.userData.name=name;group.add(g);return {g,o,j}
  })
  const bolide = new T.Group(),
    stone = new T.Mesh(
      new T.DodecahedronGeometry(0.8, 1),
      new T.MeshStandardMaterial({
        color: 0x443233,
        emissive: 0x932b06,
        flatShading: true,
      }),
    )
  const geom = stone.geometry.attributes.position
  for (let j = 0; j < geom.count; j++) {
    const q = V().fromBufferAttribute(geom, j)
    q.multiplyScalar(1 + Math.sin(q.x * 35 + q.z * 13 + q.y * 64) * 0.19)
    geom.setXYZ(j, q.x, q.y * 0.84, q.z)
  }
  stone.geometry.computeVertexNormals()
  const light = glow(0xff7520, 4, 0.9)
  bolide.add(stone, light)
  const crater = new T.Mesh(
    new T.CircleGeometry(3.3, 32),
    new T.MeshBasicMaterial({
      color: 0x251b19,
      transparent: true,
      opacity: 0.66,
    }),
  )
  crater.rotation.x = -Math.PI / 2
  group.add(crater)
  const fragments = new T.InstancedMesh(
    new T.IcosahedronGeometry(0.12, 0),
    new T.MeshBasicMaterial({ color: 0xff9c31 }),
    60,
  )
  fragments.frustumCulled = false
  group.add(fragments)
  group.add(bolide)
  const step = (t, p) => {
    for (const { g, o, j } of people) {
      const a = t * 0.21 + j,
        x = o.x + (o.merchant?0:Math.sin(a)*((o.reyes||o.sato)?1.1:2.5)),
        z = o.z + (o.merchant?2.4:5+Math.cos(a)*.85)
      g.position.set(x, land.bed(x, z), z)
      g.visible=g.position.distanceToSquared(p)<220*220
      g.rotation.y = Math.atan2(Math.cos(a), -0.17 * Math.sin(a))
      const close = g.position.distanceTo(p) < 3.8
      const idle=o.merchant||o.reyes||o.sato
      if (close) g.rotation.y = Math.atan2(p.x - x, p.z - z)
      g.userData.legs[0].rotation.x = (close || idle ? 0 : 0.25) * Math.sin(5 * t)
      g.userData.legs[1].rotation.x = -g.userData.legs[0].rotation.x
      g.userData.arms[0].rotation.x = close
        ? -0.14 + 0.06 * Math.sin(t * 2)
        : -g.userData.legs[0].rotation.x * 0.81
      g.userData.arms[1].rotation.x = close
        ? -0.22 + 0.06 * Math.sin(t * 3)
        : g.userData.legs[0].rotation.x * 0.81
      g.userData.arms[1].rotation.z = close ? 0.14 : 0.07
    }
    const e = s.encounters?.live
    bolide.visible = !!(e?.id === 'fall' && e.point && !e.done)
    fragments.visible = crater.visible = false
    if (bolide.visible) {
      const d = Math.max(0, e.start + 5 - t)
      bolide.position.fromArray(e.point).add(V(-d * 55, d * 65, 0))
      stone.rotation.z += d * 0.03
      const age = t - e.start - 5,
        heat = clamp(1 - age / 13)
      light.material.opacity = 0.88 * heat
      stone.material.emissiveIntensity = heat * 2
      crater.visible = age >= 0
      crater.position.fromArray(e.point)
      crater.position.y -= 0.61
      fragments.visible = age < 2
      if (fragments.visible) {
        const o = new T.Object3D()
        for (let j = 0; j < 60; j++) {
          let f = (j * 0.618) % 1
          o.position
            .copy(bolide.position)
            .add(
              age < 0
                ? V(-f * 51, f * 60, Math.sin(j) * 0.31)
                : V(
                    Math.sin(j * 26) * age * 8,
                    age * (f * 11 - 5 * age),
                    Math.cos(j * 26) * age * 8,
                  ),
            )
          o.scale.setScalar(age < 0 ? 1.9 - f : 1 - age * 0.49)
          o.updateMatrix()
          fragments.setMatrixAt(j, o.matrix)
        }
        fragments.instanceMatrix.needsUpdate = true
      }
    }
  }
  step.resident = (p) =>
    people.find(({ g }) => g.position.distanceTo(p) < 3.8)?.g.userData.name
  step.contact = (name) => people.find(({g})=>g.userData.name===name)?.g.position.clone().add(V(0,1.4,0))
  return step
}
