import {skylark as vessel} from './hardware'
import * as T from 'three'
import { generate, V, rng } from './universe'
import { SOL } from './atlas'
import { space, clear, glow } from './space'

export function titleScene(renderer) {
  const sys = generate(SOL)
  const earth = sys.bodies.find((o) => o.earth)
  sys.bodies = [earth]
  sys.sun.copy(V(-0.84, 0.51, -0.08).normalize().multiplyScalar(149597870))
  const world = space(sys),
    scene = new T.Scene(),
    cam = new T.PerspectiveCamera(49, 1, 0.04, 180000)
  scene.add(world.group)
  const craft = vessel(),
    seed = rng('Skylark / opening')
  scene.add(craft)
  const points = [],
    colors = []
  for (let i = 0; i < 4200; i++) {
    points.push((seed() - 0.5) * 201600, (seed() - 0.5) * 100800, -89600)
    let a = 0.16 + seed() ** 7 * 0.79
    colors.push(a * 0.78, a * 0.92, a)
  }
  const stars = new T.BufferGeometry()
  stars.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  stars.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  scene.add(
    new T.Points(
      stars,
      new T.PointsMaterial({
        size: 1.25,
        vertexColors: true,
        sizeAttenuation: false,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
      }),
    ),
  )
  const fill = new T.DirectionalLight(0x84b9fb, 2.1)
  fill.position.set(-1, 1, 1)
  scene.add(fill)
  for (const i of [-1, 1]) {
    const light = glow(0x389cff, 2.8, 0.88)
    light.position.set(2.56 * i, -.17, 5.46)
    craft.add(light)
  }
  let previous = 0
  return {
    render(ms, cinematic = 0) {
      if (ms - previous < 33) return
      previous = ms
      let t = ms * 0.001
      cam.aspect = innerWidth / innerHeight
      cam.fov = cam.aspect < 1.18 ? 62 : 49
      cam.updateProjectionMatrix()
      const narrow = cam.aspect < 1.18
      const r = earth.radius
      const d = (narrow ? 2.18 : 1.98) * r
      const width = d * Math.tan((cam.fov * Math.PI) / 360) * cam.aspect
      const origin = V(
        -width * (narrow ? 0.92 : 0.78),
        r * (narrow ? -0.28 : 0.12),
        d,
      )
      world.frame(origin, t)
      earth.obj.planet.rotation.y = -0.36 + 0.012 * t
      earth.obj.planet.rotation.z = 0.21
      craft.position.set(
        (narrow ? 0.28 : 0.11) * cam.aspect * 10 + 0.27 * Math.sin(t * 0.13),
        -3.68 + 0.23 * Math.cos(t * 0.43),
        -30,
      )
      craft.rotation.set(
        0.24 + 0.04 * Math.sin(t * 0.22),
        -0.89 + 0.035 * Math.cos(t * 0.14),
        -0.27 + 0.055 * Math.cos(t * 0.4),
        'YXZ',
      )
      for (const p of craft.plumes) {
        p.scale.y = 2.15 + 0.18 * Math.sin(t * 16)
        p.position.z = 5.43 + p.scale.y * 0.5
      }
      if (cinematic) {
        const u = cinematic
        cam.fov = 49 - u * 9
        cam.updateProjectionMatrix()
        craft.position.x = -11 + u * 17
        craft.position.z = -12 - u * 22
        craft.position.y = -1.6 - 1.25 * Math.sin(u * Math.PI)
        craft.rotation.y = -0.97 + 0.81 * u
        craft.rotation.z = -0.35 + u * 0.49
        const focus = V(
          -width * (0.65 - 0.51 * u),
          r * (0.67 - 0.42 * u),
          r * (1.31 + u * 0.22),
        )
        world.frame(focus, t)
      }
      renderer.render(scene, cam)
    },
    dispose() {
      clear(scene)
    },
  }
}
