// Shared by the first low-density mesh, background worker and no-worker path.
// The allocation-heavy smoothing, altitude tint and central-difference normals
// are computed on the same lattice as the collision field.
import { clamp } from './universe'
export function grid(land, { n, cx, cz, fine, lo, hi, earth }) {
  const m = n + 1,
    L = m * m * 3,
    vertices = new Float32Array(L),
    rgb = new Float32Array(L),
    normals = new Float32Array(L)
  const axis = Float64Array.from({ length: m }, (_, i) => {
    const a = (2 * i) / n - 1,
      f = Math.abs(a)
    return (
      a * n * 0.5 * fine +
      Math.sign(a) * (650 * f ** 3.9 + 1800 * f ** 7 + 13100 * f ** 17)
    )
  })
  for (let z = 0, j = 0; z < m; z++)
    for (let x = 0; x < m; x++, j += 3) {
      vertices[j] = cx + axis[x]
      vertices[j + 2] = cz + axis[z]
      vertices[j + 1] = land.bed(vertices[j], vertices[j + 2])
    }
  const row = m * 3
  for (let pass = 0; pass < 2; pass++) {
    const raw = vertices.slice()
    for (let z = 1; z < n; z++)
      for (let x = 1; x < n; x++) {
        const j = z * row + x * 3 + 1,
          w = Math.max(axis[x + 1] - axis[x - 1], axis[z + 1] - axis[z - 1]),
          a = 0.68 * clamp((w - 4) / 13)
        if (a)
          vertices[j] =
            raw[j] * (1 - a) +
            a * 0.25 * (raw[j - 3] + raw[j + 3] + raw[j - row] + raw[j + row])
      }
  }
  const sand = [0.638, 0.479, 0.254],
    stone = [0.119, 0.112, 0.095],
    snow = [0.783, 0.847, 0.871]
  for (let z = 0, j = 0; z < m; z++)
    for (let x = 0; x < m; x++, j += 3) {
      const X = vertices[j],
        Y = vertices[j + 1],
        Z = vertices[j + 2]
      const a = clamp(
        0.44 +
          0.17 * Math.sin(X * 0.048 + Z * 0.03) +
          0.12 * Math.cos(Z * 0.066 + Y * 0.18) +
          0.001 * Y,
      )
      const west = x ? j - 3 : j,
        east = x < n ? j + 3 : j,
        north = z ? j - row : j,
        south = z < n ? j + row : j
      const dx =
        (vertices[west + 1] - vertices[east + 1]) /
        (vertices[east] - vertices[west])
      const dz =
        (vertices[north + 1] - vertices[south + 1]) /
        (vertices[south + 2] - vertices[north + 2])
      const inv = 1 / Math.sqrt(dx * dx + 1 + dz * dz)
      normals[j] = dx * inv
      normals[j + 1] = inv
      normals[j + 2] = dz * inv
      const cavity = clamp(
        (vertices[west + 1] +
          vertices[east + 1] +
          vertices[north + 1] +
          vertices[south + 1] -
          4 * Y) /
          Math.max(1, vertices[east] - vertices[west]),
      )
      for (let k = 0; k < 3; k++) {
        let c = lo[k] + (hi[k] - lo[k]) * a
        if (earth) {
          if (Y < 1) c += (sand[k] - c) * clamp((1 - Y) * 0.25)
          if (Y > 80) c += (stone[k] - c) * clamp((Y - 80) * 0.012)
          if (Y > 240)
            c +=
              (snow[k] - c) * clamp((Y - 240 + 21 * Math.sin(X * 0.019)) / 75)
        }
        rgb[j + k] = c * (1 - 0.29 * cavity)
      }
    }
  return { vertices, rgb, normals, cx, cz, n }
}
