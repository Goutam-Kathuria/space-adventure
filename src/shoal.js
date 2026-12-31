import * as T from 'three'
import { rng, V, clamp, tau } from './universe'
// M1 Shoal.Body. Each species is a single instanced draw. Its fin phase and
// the lateral line follow the spine rather than rotating a rigid body.
function swimmer(ray, count, clock) {
  const p = [],
    c = [],
    uv = [],
    idx = [],
    geo = new T.BufferGeometry()
  for (let i = 0; i <= 40; i++) {
    const t = i / 40,
      w = Math.sin(t * Math.PI) ** 0.62 * (1.42 - t)
    for (let j = 0; j <= 32; j++) {
      const a = (tau * j) / 32,
        up = Math.sin(a)
      const x =
        Math.cos(a) *
        (ray
          ? 1.68 * Math.sin(Math.min(1, t * 1.54) * Math.PI) ** 1.9 + 0.19 * w
          : 0.15 * w)
      const y =
        up *
        (ray
          ? 0.165 * w * (Math.exp(-Math.abs(x) * 1.62) + 0.14)
          : 0.24 * w + 0.24 * Math.max(0, (t - 0.76) / 0.24) ** 2)
      const z =
        1 -
        2.18 * t -
        (ray ? Math.abs(x) * 0.34 + Math.max(t - 0.62, 0) * 3.2 : 0)
      p.push(x, y, z)
      uv.push(t, j / 32)
      const v = new T.Color(ray ? 0x102e51 : 0x16415a).lerp(
        new T.Color(0x449aab),
        clamp(0.32 - up),
      )
      if (ray && up > 0.1)
        v.lerp(new T.Color(0x148fb2), 0.3 + 0.26 * Math.sin(21 * t + x * x * 6))
      if ((!ray && Math.abs(up - 0.19) < 0.12) || (ray && Math.abs(x) > 1.5))
        v.set(0x5dfeee)
      if (!ray && (t > 0.83 || Math.abs(t - 0.34) < 0.032)) v.set(0xf5a448)
      if (t > 0.1 && t < 0.2 && up > 0.1 && up < 0.48)
        v.set(t === 0.15 ? 0x02081a : 0xae8d47)
      if (ray && up > 0.25 && Math.sin(i * 45 + j * 26) > 0.95) v.set(0xbaffff)
      c.push(...v.toArray())
      if (i && j) {
        const k = i * 33 + j
        idx.push(k - 34, k - 1, k, k - 34, k, k - 33)
      }
    }
  }
  for (const [name, data, n] of [
    ['position', p, 3],
    ['color', c, 3],
    ['uv', uv, 2],
  ])
    geo.setAttribute(name, new T.Float32BufferAttribute(data, n))
  geo.setIndex(idx)
  geo.computeVertexNormals()
  const mat = new T.MeshPhongMaterial({
    vertexColors: true,
    side: T.DoubleSide,
    shininess: 39,
    specular: 0x658fa4,
  })
  mat.customProgramCacheKey = () => (ray ? 'sail' : 'smelt')
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.diveTime = clock
    sh.vertexShader =
      'uniform float diveTime;\n' +
      sh.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
   float a=float(gl_InstanceID)*2.49;
   ${ray ? 'transformed.y+=pow(abs(position.x),1.6)*.32*sin(2.6*diveTime-abs(position.x)*1.8+a);transformed.x+=uv.x*uv.x*.24*sin(2.*diveTime-9.*uv.x+a);' : 'transformed.x+=uv.x*uv.x*.36*sin(diveTime*10.-6.*uv.x+a);'}`,
      )
    sh.fragmentShader = sh.fragmentShader.replace(
      '#include <color_fragment>',
      `#include <color_fragment>
   totalEmissiveRadiance += diffuseColor.rgb*smoothstep(.35,.9,diffuseColor.g)*.21;`,
    )
  }
  const model = new T.InstancedMesh(geo, mat, count)
  model.frustumCulled = false
  return model
}
export function shoal(group, b, quality) {
  const clock = { value: 0 },
    r = rng('shoal' + b.seed),
    temp = new T.Object3D()
  const schools = [false, true].map((ray) => {
    const n = ray ? 3 : quality ? 36 : 18,
      o = swimmer(ray, n, clock)
    group.add(o)
    return {
      o,
      ray,
      fish: Array.from({ length: n }, (_, j) => ({
        p: V(),
        v: V(1, r() * 0.26 - 0.13, r() * 0.68 - 0.34),
        k: ray ? 1.12 + r() * 0.57 : 0.24 + r() * 0.19,
        a: j * 2.4,
        offset: V(
          (r() - 0.5) * (ray ? 28 : 11),
          (r() - 0.5) * 4,
          (r() - 0.5) * 7,
        ),
      })),
    }
  })
  let center = null,
    last = 0
  const d = V(),
    steer = V(),
    flow = V()
  return (pos, t, land) => {
    let deep = land.sea(pos.x, pos.z) - pos.y > 1
    for (const { o } of schools) o.visible = deep
    if (!deep) return
    const dt = clamp(t - last, 0, 0.14)
    clock.value = last = t
    let reset = !center || center.distanceTo(pos) > 38
    if (reset) center = pos.clone()
    for (const { o, fish, ray } of schools) {
      let n = 0
      if (reset)
        for (const f of fish)
          f.p
            .copy(center)
            .add(f.offset)
            .add(V(2, ray ? 1 : 0, ray ? -12 : -7))
      for (const { v, p, a, k, offset } of fish) {
        const phi = t * (ray ? 0.16 : 0.21)
        steer
          .copy(center)
          .add(offset)
          .add(V(10 * Math.sin(phi), Math.sin(phi + a), -9 * Math.cos(phi)))
          .sub(p)
          .multiplyScalar(0.31)
        flow.setScalar(0)
        for (const other of fish) {
          if (other.p === p) continue
          d.copy(p).sub(other.p)
          const r = d.lengthSq()
          if (r < 36) {
            flow.add(other.v)
            if (r < (ray ? 25 : 2))
              steer.addScaledVector(d, (ray ? 6 : 0.76) / Math.max(0.04, r))
          }
        }
        steer.addScaledVector(flow.normalize(), 0.91)
        d.copy(p).sub(pos)
        if (d.lengthSq() < (ray ? 16 : 5)) steer.addScaledVector(d, 1.8)
        v.lerp(steer.normalize(), clamp(dt * 2.6)).normalize()
        p.addScaledVector(v, dt * (ray ? 2.6 : 2))
        let h = land.sea(p.x, p.z) - 1.25,
          l = land.bed(p.x, p.z) + 1.25
        if (l > h) continue
        p.y = clamp(p.y, l, h)
        temp.position.copy(p)
        temp.lookAt(d.copy(p).add(v))
        temp.scale.setScalar(k)
        temp.updateMatrix()
        o.setMatrixAt(n++, temp.matrix)
      }
      o.count = n
      o.instanceMatrix.needsUpdate = true
    }
  }
}
