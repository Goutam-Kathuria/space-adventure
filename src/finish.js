import * as T from 'three'
import { rng } from './universe'
let sheets = {}
export function finish(fabric = false) {
  if (sheets[fabric]) return sheets[fabric]
  const c = document.createElement('canvas'),
    ctx = c.getContext('2d'),
    r = rng('Skylark finish')
  c.width = c.height = 512
  ctx.fillStyle = '#dedfde'
  ctx.fillRect(0, 0, 512, 512)
  if (fabric) {
    for (let y = 0; y < 512; y += 4)
      for (let x = 0; x < 512; x += 4) {
        ctx.fillStyle = (x + y) % 8 ? '#adadae' : '#f2f2ef'
        ctx.fillRect(x, y, 3, 2)
      }
    for (let i = 0; i < 512; i += 128) {
      ctx.fillStyle = '#686d70'
      ctx.fillRect(i, 0, 4, 512)
      ctx.fillStyle = '#fff'
      for (let j = 0; j < 512; j += 9) ctx.fillRect(i + 5, j, 2, 5)
    }
  } else {
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 4; j++) {
        const x = i * 128,
          y = j * 128
        ctx.fillStyle = 'hsl(210,9%,' + (75 + r() * 21) + '%)'
        ctx.fillRect(x, y, 128, 128)
        ctx.strokeStyle = '#515a64'
        ctx.lineWidth = 2
        ctx.strokeRect(x, y, 128, 128)
        ctx.strokeStyle = '#fff'
        ctx.lineWidth = 1
        ctx.strokeRect(x + 2, y + 2, 124, 124)
        ctx.fillStyle = '#4e5459'
        for (let a of [7, 121])
          for (let b of [7, 121]) ctx.fillRect(x + a, y + b, 3, 3)
        if (r() < 0.31)
          for (let k = 0; k < 5; k++)
            ctx.fillRect(x + 17, y + 15 + k * 6, 32, 3)
      }
  }
  for (let i = 0; i < 24000; i++) {
    ctx.fillStyle = r() < 0.5 ? '#152b401c' : '#ffffff27'
    ctx.fillRect(r() * 512, r() * 512, 1 + r() * 4, 0.8)
  }
  const tex = new T.CanvasTexture(c)
  tex.wrapS = tex.wrapT = T.RepeatWrapping
  tex.anisotropy = 4
  return (sheets[fabric] = tex)
}
