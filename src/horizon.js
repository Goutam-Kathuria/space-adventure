import * as T from 'three'
import { rng, clamp } from './universe'
// Speculative, one-way visualisation of the last transmissions. A real
// event horizon does not permit a return signal.
export function horizon(renderer) {
  const stage = new T.Scene(),
    camera = new T.PerspectiveCamera(63, 1, 0.02, 800),
    rand = rng('Nacre/chronograph')
  const rings = new T.Group()
  stage.add(rings)
  const points = [],
    colors = []
  for (let i = 0; i < 24000; i++) {
    const a = rand() * Math.PI * 2,
      z = -240 * rand(),
      r = 4 + rand() ** 3 * 36 + Math.sin(z * 0.25 + a * 4) * 1.5
    points.push(r * Math.cos(a), r * Math.sin(a), z)
    const g = rand() ** 2
    colors.push(g * 0.51 + 0.07, g * 0.85 + 0.02, g + 0.15)
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  const material = new T.PointsMaterial({
    size: 0.19,
    vertexColors: true,
    transparent: true,
    blending: T.AdditiveBlending,
  })
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      'diffuseColor.a*=exp(-16.*dot(gl_PointCoord-.5,gl_PointCoord-.5));\n#include <opaque_fragment>',
    )
  }
  const dust = new T.Points(g, material)
  stage.add(dust)
  for (let i = 0; i < 70; i++) {
    const pts = []
    for (let j = 0; j <= 240; j++) {
      const a = (j * Math.PI) / 120,
        r = 5 + 1.7 * Math.cos(a * 3 + i * 0.19) + Math.sin(a * 5 + i * 0.16)
      pts.push(
        new T.Vector3(
          Math.sin(a) * r,
          Math.cos(a) * r,
          Math.cos(a * 2 + i * 0.27) * 3,
        ),
      )
    }
    const line = new T.Line(
      new T.BufferGeometry().setFromPoints(pts),
      new T.LineBasicMaterial({
        color: i % 5 === 0 ? 0xffb375 : 0x84dfe3,
        transparent: true,
        blending: T.AdditiveBlending,
      }),
    )
    rings.add(line)
  }
  return (t) => {
    camera.aspect = innerWidth / innerHeight
    camera.updateProjectionMatrix()
    camera.position.z = 1.8 - t * 10
    camera.position.x = Math.sin(t * 0.7)
    dust.rotation.z = t * 0.14
    rings.children.forEach((o, i) => {
      o.position.z = -6 - i * 3
      o.rotation.z = i * 0.076 + t * 0.32
      o.rotation.x = 0.48 * Math.sin(0.45 * t + i * 0.14)
      o.material.opacity =
        clamp((camera.position.z - o.position.z) / 12) *
        (0.16 + 0.61 * Math.pow(Math.cos(i * 0.22 - t * 3.14), 14)) *
        clamp(14 - t)
    })
    renderer.render(stage, camera)
  }
}
