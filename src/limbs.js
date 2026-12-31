// First-person shoulder, elbow, glove and finger rig, adapted from M1 Diver.Pose.
import * as T from 'three'
const scene = new T.Scene(),
  cam = new T.PerspectiveCamera(75, 1, 0.01, 4)
const fabric = new T.MeshStandardMaterial({ color: 0xd5dad4 }),
  rubber = new T.MeshStandardMaterial({ color: 0x172434 }),
  trim = new T.MeshStandardMaterial({ color: 0xbd5825 }),
  led = new T.MeshBasicMaterial({ color: 0x6eeaff })
const sky = new T.HemisphereLight(0xe2faff, 0x52637a, 2.2),
  key = new T.DirectionalLight(0xffedd9, 1.8)
key.position.set(2, 4, 2)
scene.add(sky, key)
const arms = []
for (let side of [-1, 1]) {
  function part(g, x, y, z, material, w, h, d) {
    const p = new T.Mesh(new T.CapsuleGeometry(0.5, 0.6, 5, 12), material)
    p.scale.set(w, d * 0.625, h)
    p.position.set(x, y, z)
    p.rotation.x = Math.PI / 2
    g.add(p)
    return p
  }
  const shoulder = new T.Group(),
    elbow = new T.Group(),
    hand = new T.Group()
  scene.add(shoulder)
  shoulder.add(elbow)
  elbow.add(hand)
  elbow.position.z = -0.34
  hand.position.z = -0.32
  part(shoulder, 0, 0, -0.16, fabric, 0.155, 0.15, 0.42)
  part(elbow, 0, 0, -0.14, fabric, 0.135, 0.13, 0.36)
  for (let j = 0; j < 4; j++)
    part(
      elbow,
      0,
      0,
      -0.217 - j * 0.021,
      j === 1 ? trim : rubber,
      0.13,
      0.129,
      0.047,
    )
  part(elbow, 0, 0.064, -0.24, led, 0.067, 0.009, 0.035)
  part(hand, 0, 0, -0.05, rubber, 0.106, 0.052, 0.135)
  part(
    hand,
    -side * 0.05,
    0.008,
    -0.072,
    rubber,
    0.035,
    0.036,
    0.086,
  ).rotation.y = side * 0.45
  const fingers = []
  for (let j = 0; j < 4; j++) {
    const f = new T.Group()
    hand.add(f)
    f.position.set((j - 1.5) * 0.0235, 0, -0.095)
    part(f, 0, 0, -0.023, rubber, 0.024, 0.029, 0.058)
    part(f, 0, -0.012, -0.058, rubber, 0.022, 0.026, 0.05).rotation.x += 0.62
    fingers.push(f)
  }
  arms.push({ shoulder, elbow, hand, side, fingers })
}
const helmet = new T.Group()
const shell = new T.Mesh(new T.SphereGeometry(.245,32,20),new T.MeshStandardMaterial({color:0xe2d9c7,roughness:.37,metalness:.35}))
const visor=new T.Mesh(new T.SphereGeometry(.23,32,20,0,Math.PI*2,0,Math.PI*.57),new T.MeshStandardMaterial({color:0x243c55,metalness:.93,roughness:.13}))
visor.rotation.x=-Math.PI/2
const ring=new T.Mesh(new T.TorusGeometry(.18,.021,10,40),rubber);ring.rotation.x=Math.PI/2;ring.position.y=-.18
helmet.add(shell,visor,ring);scene.add(helmet)
export function drawArms(renderer, aspect, seat, t, suited, death, swim, helmetPose=null) {
  cam.aspect = aspect
  cam.updateProjectionMatrix()
  fabric.color.set(suited ? 0xbfc2b8 : 0x345868)
  rubber.color.set(suited?0x172434:0xad8061)
  helmet.visible=!!helmetPose
  if(helmetPose){
    const p=helmetPose.equip?helmetPose.t:1-helmetPose.t
    helmet.position.set(0,-.34+.36*p,-.8+.58*p)
    helmet.rotation.set(.28-.3*p,Math.PI,0)
  }
  for (const { shoulder, elbow, hand, side, fingers } of arms) {
    const swing = side * Math.sin(t * 3.4),
      reach = swim || seat || death ? 0 : side > 0 ? 1 : 0.46
    shoulder.position.set(0.23 * side, -0.23, -0.015)
    shoulder.rotation.set(
      0.49 -
        0.37 * seat -
        0.35 * reach +
        (swim ? -0.42 + 0.25 * swing : 0) +
        (death ? -0.68 + death * 0.68 : 0),
      -side * (0.15 + (swim ? 0.5 + 0.34 * swing : 0)),
      0.16 * side,
    )
    elbow.rotation.set(
      -0.51 - 0.22 * reach,
      side * (swim ? 0.39 : 0.24),
      0.19 * side,
    )
    hand.rotation.set(0.17 - reach * 0.25, 0, -0.4 * side)
    if(helmetPose){
      const p=helmetPose.equip?helmetPose.t:1-helmetPose.t
      shoulder.rotation.set(-.19-p*.83,-side*.4,side*.3)
      elbow.rotation.set(-.8+p*.32,side*.52,side*.15)
    }
    for (const f of fingers) f.rotation.x = 0.14 + 0.52 * reach + 0.36 * seat
  }
  const clear = renderer.autoClear
  renderer.autoClear = false
  renderer.clearDepth()
  renderer.render(scene, cam)
  renderer.autoClear = clear
}
