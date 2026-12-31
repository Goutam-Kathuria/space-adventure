import { landscape } from './terrain'
import { grid } from './grid'
let land
self.onmessage = ({ data }) => {
  land ??= landscape(data)
  const out = grid(land, data)
  self.postMessage(out, [
    out.vertices.buffer,
    out.rgb.buffer,
    out.normals.buffer,
  ])
}
