const { Vector3: V, Quaternion } = require('three')
const assert = require('node:assert/strict')
const esm = require('esbuild').buildSync({
  entryPoints: ['src/survey.js'],
  bundle: true,
  format: 'cjs',
  platform: 'node',
  write: false,
}).outputFiles[0].text
const mod = { exports: {} }
new Function('module', 'exports', esm)(mod, mod.exports)
const { hullContact } = mod.exports
let count = 0
for (const land of [true, false])
  for (const angle of [0, 1.2, -2.1]) {
    const rot = new Quaternion().setFromAxisAngle(new V(0, 1, 0), angle)
    const ship = new V(13, 7, -39)
    const mid = ship.clone()
    if (land) mid.y -= 1.15
    const scale = land ? 1 : 1000
    for (const [x, z, step, bound] of [
      [0, 7, -0.12, 2.7],
      [0, -7, 0.12, -4],
      [3.5, 7, -0.12, 1.6],
      [-3.5, 7, -0.12, 1.6],
      [1.5, 7, -0.12, 2],
    ]) {
      const p = new V(x, 0, z).applyQuaternion(rot).divideScalar(scale).add(mid)
      const move = new V(0, 0, step).applyQuaternion(rot).divideScalar(scale)
      for (let j = 0; j < 90; j++) {
        const old = p.clone()
        p.add(move)
        hullContact(p, old, move.clone(), ship, rot, land, land)
      }
      const rel = p
        .clone()
        .sub(mid)
        .multiplyScalar(scale)
        .applyQuaternion(rot.clone().invert())
      assert.ok(
        step > 0 ? rel.z < bound : rel.z > bound,
        JSON.stringify({ land, x, z, rel }),
      )
      count++
    }
  }
console.log(count + ' hull approaches passed on foot and in EVA')
