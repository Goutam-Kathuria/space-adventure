import { rng, clamp } from './universe'
export function terrain(seed, type) {
  let rand = rng(seed),
    table = Float32Array.from({ length: 65536 }, () => rand() * 2 - 1)
  function n(x, z) {
    let a = Math.floor(x),
      b = Math.floor(z),
      u = x - a,
      v = z - b
    u *= u * (3 - 2 * u)
    v *= v * (3 - 2 * v)
    let g = (i, j) => table[(Math.imul(i, 191) + Math.imul(j, 719)) & 65535]
    return (
      (g(a, b) * (1 - u) + g(a + 1, b) * u) * (1 - v) +
      (g(a, b + 1) * (1 - u) + g(a + 1, b + 1) * u) * v
    )
  }
  const roll = rng('terrain/' + seed)()
  const height =
    type === 8
      ? 0.17
      : type === 4
        ? 0.68
        : type === 0
          ? 0.45
          : type === 9
            ? 1.24
            : roll < 0.26
              ? 0.05
              : roll < 0.68
                ? 0.6
                : 1.32
  return (x, z) => {
    let d = Math.hypot(x, z + 12),
      a = clamp((d - 20) / 120)
    let h =
      18 * n(x / 80, z / 80) +
      8 * n(x / 32, z / 32) +
      2 * n(x / 9, z / 9) +
      0.55 * n(x / 3, z / 3) +
      0.18 * n(x, z)
    h *= 0.29 + height
    let mountains =
      clamp((d - 85) / 240) *
      (1 - Math.abs(n(x / 157, z / 157))) ** 4 *
      100 *
      height
    let feature = 0
    if ([1, 6, 13].includes(type)) {
      let crater =
        Math.hypot(
          x - Math.round(x / 293) * 293 - 47,
          z - Math.round(z / 293) * 293 + 64,
        ) /
        (23 + 26 * roll)
      feature =
        6 * Math.exp(-((crater - 1) ** 2) * 45) - 9 * clamp(1 - crater * crater)
    } else if (type === 8)
      feature = 5 * Math.sin(x * 0.14 + z * 0.055 + n(x / 75, z / 75) * 3)
    else if (type === 4)
      feature = Math.max(0, 1 - Math.abs(n(x / 78, z / 78)) * 14) * -17
    else if (type === 2) feature = 8 * Math.tanh(n(x / 57, z / 57) * 5)
    // Branching ravines away from approach zones. Shared by near tiles and the relief worker.
    if (type === 8 || type === 9 || type === 4) {
      const edge = Math.abs(
        n(x / 392, z / 421) +
          n(x / 191, z / 172) * 0.24 +
          n(x / 49, z / 65) * 0.037,
      )
      const ravine = clamp((0.102 - edge) * 13)
      feature -=
        clamp((d - 140) / 280) *
        (type === 9 ? 44 : 31) *
        ravine *
        ravine *
        (3 - 2 * ravine)
    }
    return (a * 0.89 + 0.11) * h + mountains + a * (type === 3 ? -14 : feature)
  }
}

// A common planet-fixed chart for terrain, deposits, sea ice and the relief worker.
export function landscape({
  seed,
  type,
  radius,
  normal,
  legacy,
  earth,
  swell = 0,
  continent = 0,
}) {
  const R = radius * 1000,
    [nx, ny, nz] = normal
  const k = ny < -0.9999999 ? 0 : 1 / (1 + ny)
  const field = terrain(seed, type),
    liquid = [0, 2, 3, 4].includes(type)
  const level = type === 4 ? -4 : type === 3 ? 1 : type === 2 ? 2 : -5
  function chart(x, z) {
    const a = nx * R + (1 - nx * nx * k) * x - nx * nz * k * z,
      b = ny * R - nx * x - nz * z,
      c = nz * R + (1 - nz * nz * k) * z - nx * nz * k * x
    // Unwrap longitude relative to the landing frame. Near the polar singularity,
    // use the stable local tangent chart rather than magnifying atan2 noise.
    const lon0 = Math.atan2(nx,nz), lat0 = Math.atan2(ny,Math.hypot(nx,nz))
    const cosLat = Math.hypot(nx,nz)
    if(cosLat < .025) return [R*lon0+x, R*lat0+z]
    let dl=Math.atan2(a,c)-lon0
    dl=Math.atan2(Math.sin(dl),Math.cos(dl))
    return [R*lon0 + R*dl*cosLat,R*Math.atan2(b,Math.hypot(a,c))]
  }
  const curve = (x, z) => (x * x + z * z) / (2 * R)
  const sea = (x, z) => (liquid ? level - curve(x, z) : -1e12)
  const local = rng(
    'range/' + seed + '/' + normal.map((a) => a.toFixed(4)).join(),
  )
  const phase = local() * 6.28,
    arid = type === 8,
    basalt = type === 4
  const volcano = basalt ? [100 + local() * 220, -320 - local() * 320] : [0, 0]
  const passage = (!liquid || earth || type === 2) && !legacy
  const caveSide = earth ? 1 : local() > 0.5 ? 1 : -1
  const entrance = earth ? 94 : 105 + local() * 135
  const tunnel = (x) =>
    -55 + 10 * Math.sin(x * 0.053 + phase) + 4 * Math.cos(x * 0.094)
  const caveFloor = (x) => 5 - 0.105 * x + Math.cos(x * 0.09) * 1.3
  const cave = (x, z) => {
    const a = x * caveSide - entrance
    return passage && a > 0 && a < 160 && Math.abs(z - tunnel(a)) < 5.6
  }
  function bed(x, z) {
    if (legacy) return field(x, z) - curve(x, z)
    const [u, v] = chart(x, z),
      h = field(u, v)
    const shelf =
      Math.sin(u / 380) * 0.58 +
      Math.sin(v / 255) * 0.39 +
      Math.sin((u + v) / 92) * 0.12
    let y = h
    if (liquid && type !== 4) {
      let ocean = clamp(
        0.44 +
          shelf * 0.66 -
          continent +
          (type === 3 ? 0.46 : type === 2 ? 0.33 : 0),
        0,
        1.5,
      )
      let trench = clamp(1 - Math.abs(Math.sin((u - v) * 0.003)) * 16)
      y =
        h * (type === 0 ? 0.54 : 0.29) +
        9 -
        22 * ocean -
        122 * Math.max(0, ocean - 0.78) ** 2 -
        83 * trench * clamp(ocean - 0.72)
      // A sheltered, level headland at the first approach to Earth.
      if (earth) {
        const f = clamp((Math.hypot(u, v) - 45) / 145)
        y = (3 + 0.09 * h) * (1 - f) + y * f
      }
    }
    if (type === 4) y += 5 * Math.sin(u / 96 + Math.sin(v / 61) * 2) - 4
    // Orographic bands, channels and ocean basins. The same field feeds collision and the render mesh.
    const D = Math.hypot(x, z)
    const fade = clamp((D - 33) / 155)
    const band =
      Math.sin(u * 0.0023 + v * 0.0031 + phase + Math.sin(v * 0.002) * 0.8) *
        0.49 +
      Math.cos(u * 0.0047 - v * 0.0014 + phase) * 0.31 +
      0.2 * Math.sin(v * 0.009 + phase)
    const ridged =
      (1 -
        Math.abs(
          Math.sin(
            v * 0.0035 + u * 0.0014 + phase + Math.sin(u * 0.005) * 0.84,
          ),
        )) **
      2
    const alpine = clamp(0.21 + band * 1.3)
    if (earth) {
      // Coasts vary by landing region. The starter patch opens onto a sheltered bay.
      const start = normal[2] > 0.995
      const smooth = (a) => { a = clamp(a); return a*a*(3-2*a) }
      // A broad continental shelf, not a knife-edge transition from 400 m peaks to deep water.
      const coast = -z - 115 - 42*Math.sin(x/120+phase) + 34*Math.sin(x/280)
      const regional = 470*(0.25-continent + 0.52*band + 0.23*Math.sin(u/560+phase))
      const dist = start ? coast : regional
      const inland = smooth((-dist+35)/310)
      const ridge = smooth((D-140)/370)
      const massif = 40 + 100*alpine + 110*ridged
      const hill = 5 + 0.19*h + 8*Math.sin(u/130+phase) + inland*ridge*massif
      const shelfDepth = smooth((dist+15)/170)
      const basin = smooth((dist-105)/420)
      const trench = Math.exp(-(((dist-390)/140)**2))
      const shelf = -5 - 30*shelfDepth - 115*basin - 100*trench*basin
      const shore = smooth((dist+85)/170)
      const yLand = hill*(1-shore)+shelf*shore
      y = 3 + (yLand-3)*smooth((D-19)/58)
    } else if (type === 3) {
      y -= clamp((D - 22) / 100) * (54 + 185 * clamp(0.6 + band) + 340 * ridged)
      y +=
        Math.pow(
          Math.max(0, Math.cos(x * 0.007 + phase) * Math.sin(z * 0.006)),
          8,
        ) * 250
    } else if (arid) {
      const mesa = clamp((band + 0.07) * 3)
      y =
        y * 0.54 +
        fade *
          (mesa * mesa * (3 - 2 * mesa) * (65 + ridged * 53) +
            ridged * 55 +
            30 * Math.sin(v * 0.004 + phase))
    } else if (basalt) {
      const r = Math.hypot(x - volcano[0], z - volcano[1])
      const peak = clamp(1 - r / 282)
      y =
        (y * 0.42 + fade * (48 * ridged + 60 * alpine)) *
          clamp((r - 40) / 125) +
        176 * peak ** 1.54 -
        164 * clamp((33 - r) / 19)
    } else if (type === 2)
      y += fade * (Math.round(alpine * 4) * 14 + ridged * 134)
    else y += fade * (36 * alpine + ridged * (type === 9 ? 206 : 61))
    if (passage) {
      const a = x * caveSide - entrance
      if (a > -55 && a < 213) {
        const d = Math.abs(z - tunnel(a))
        const valley = clamp((a + 55) / 52) * clamp((213 - a) / 51)
        if (d < 90) {
          const ridge = clamp((90 - d) / 65) * valley
          const wall = clamp((d - 4.6) / 4.8)
          const floor = caveFloor(a)
          const mountain =
            floor +
            wall *
              (14 +
                Math.max(0, h * 0.24) +
                19 * Math.sin(a * 0.021) ** 2 +
                Math.min(16, d * 0.66))
          y = y * (1 - ridge) + ridge * mountain
        }
      }
    }
    // Nacre's tide instruments sit above a drowned caldera. Preserve a
    // navigable water column around the recovery mooring.
    if (type === 3 && swell >= 50) {
      const bowl = -178 - 62 * ridged + 25 * band + 0.34 * h
      const blend = clamp((D - 330) / 590)
      y = bowl + (Math.min(y, -26) - bowl) * blend
    }
    return y - curve(x, z)
  }
  function frozen(x, z) {
    if (type !== 2) return false
    const [u, v] = chart(x, z)
    return Math.sin(u / 43) + Math.cos(v / 87) > 0.05 || Math.sin(v / 800) > 0.7
  }
  function water(x, z, t, wind = 0, floor = bed(x, z)) {
    if (!liquid || type === 4 || frozen(x, z)) return sea(x, z)
    const [u, v] = chart(x, z),
      depth = Math.max(0, sea(x, z) - floor)
    const a = (0.15 + 0.049 * Math.abs(wind)) * clamp(depth / 3)
    const tide =
      swell *
      Math.exp(-((Math.sin((u + v * 0.29 - t * 17) / 510) * 10) ** 2)) *
      clamp(depth / 14)
    return (
      sea(x, z) +
      tide +
      clamp(depth / 20) *
        (type === 3 ? 3.2 : 0.65) *
        (Math.sin(u * 0.041 + v * 0.047 - t * 0.78) +
          0.54 * Math.sin(v * 0.092 - u * 0.059 - t * 1.15)) +
      a *
        (Math.sin(u * 0.44 + v * 0.16 - t * 1.9) +
          0.44 * Math.cos(v * 0.96 - t * 2.3) +
          0.19 * Math.sin(u * 1.7 - t * 3)) +
      0.12 * Math.sin(t * 0.028 + u * 0.0008)
    )
  }
  function dry(x, z, r = 0) {
    for (const [dx, dz] of [
      [0, 0],
      [r, r],
      [-r, r],
      [r, -r],
      [-r, -r],
    ]) {
      if (bed(x + dx, z + dz) < sea(x + dx, z + dz) + 2.7 + swell) return false
      if (!r) break
    }
    return true
  }
  return {
    cave,
    caveSide,
    entrance,
    tunnel,
    caveFloor,
    passage,
    volcano,
    bed,
    chart,
    sea,
    water,
    frozen,
    dry,
    liquid,
  }
}
