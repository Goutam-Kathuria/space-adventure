import { localGears } from './systems'
import { velocity, gears, range } from './atlas'
const tau = Math.PI * 2,
  ice = '#8ff8f5',
  white = '#e4faff',
  amber = '#ffb663'
export function cockpit(c) {
  const ctx = c.getContext('2d')
  let art = document.createElement('canvas')
  art.width = 2400
  art.height = 1350
  let x = art.getContext('2d')
  x.scale(1.5, 1.5)
  function line(p, color, w = 1, fill = false) {
    x.beginPath()
    for (let i = 0; i < p.length; i += 2) x.lineTo(p[i], p[i + 1])
    if (fill) {
      x.fillStyle = color
      x.fill()
    } else {
      x.strokeStyle = color
      x.lineWidth = w
      x.stroke()
    }
  }
  const poly = (p, col) => line(p, col, 1, true)
  function rect(a, b, w, h, col) {
    x.fillStyle = col
    x.fillRect(a, b, w, h)
  }
  function text(t, a, b, sz, col = white, align = 'left', font = 'Mono') {
    x.font = sz + 'px ' + font
    x.textAlign = align
    x.fillStyle = col
    x.fillText(t, a, b)
  }
  function grad(a, b, d, e, ...stops) {
    let g = x.createLinearGradient(a, b, d, e)
    stops.forEach((v, i) => g.addColorStop(i / (stops.length - 1), v))
    return g
  }
  function circle(a, b, r, col, w = 1, fill = false, s = 0, e = tau) {
    x.beginPath()
    x.arc(a, b, r, s, e)
    if (fill) {
      x.fillStyle = col
      x.fill()
    } else {
      x.lineWidth = w
      x.strokeStyle = col
      x.stroke()
    }
  }
  function bolt(a, b) {
    circle(a, b, 6, '#4e5961', 0, true)
    circle(a, b - 1, 5.8, '#080c14', 0, true)
    circle(a, b, 3.8, '#27303b', 0, true)
    line([a - 2, b - 2, a + 2, b + 2], '#050911', 1.8)
  }
  function led(a, b, w, h, col) {
    x.shadowColor = col
    x.shadowBlur = 12
    rect(a, b, w, h, col)
    x.shadowBlur = 0
  }
  function side(i) {
    x.save()
    if (i) {
      x.translate(1600, 0)
      x.scale(-1, 1)
    }
    let edge = i ? '#8ba6c9' : '#ecb58a'
    // Armoured canopy rails
    poly(
      [0, 0, 269, 0, 216, 21, 155, 34, 98, 76, 17, 249, 0, 405],
      grad(0, 0, 93, 102, '#050810', '#171d2a', '#060b14', '#020611'),
    )
    line([249, 0, 177, 19, 121, 35, 87, 62, 5, 231], '#3b4659', 6)
    line([225, 0, 165, 18, 117, 32, 83, 58, 0, 229], '#050813', 8)
    line([267, 0, 214, 20, 155, 33, 98, 75, 17, 248], edge, 2)
    poly(
      [0, 367, 21, 491, 139, 663, 239, 742, 0, 842],
      grad(
        0,
        605,
        125,
        546,
        '#03060b',
        '#161b28',
        '#39404b',
        '#171c2b',
        '#0a101d',
      ),
    )
    line([0, 425, 16, 501, 137, 672, 228, 742], '#030614', 19)
    line([0, 406, 20, 494, 139, 664, 226, 731], edge, 2)
    for (let j = 0; j < 6; j++) {
      x.save()
      x.translate(19 + j * 14.2, 542 + j * 20)
      x.rotate(-0.6)
      rect(-3, -7, 10, 16, '#02040a')
      rect(-9, -7, 4, 16, '#414854')
      x.restore()
    }
    // Broad stepped dashboard
    poly(
      [
        -10, 664, 84, 690, 125, 712, 296, 724, 360, 736, 613, 749, 728, 776,
        822, 780, 822, 925, -10, 925,
      ],
      grad(
        0,
        704,
        0,
        798,
        '#495668',
        '#171e2d',
        '#040710',
        '#090e18',
        '#020307',
      ),
    )
    line(
      [0, 667, 83, 691, 124, 713, 296, 725, 360, 737, 613, 750, 728, 777],
      edge,
      2.4,
    )
    line(
      [0, 685, 83, 704, 122, 725, 302, 738, 364, 749, 606, 762, 722, 791],
      '#02050a',
      8,
    )
    for (let j = 0; j < 17; j++) {
      x.save()
      x.translate(133 + j * 10, 721 + 0.77 * j)
      x.rotate(0.08)
      rect(0, 0, 6, 4, '#070d17')
      x.restore()
    }
    poly(
      [0, 729, 222, 754, 277, 900, 0, 900],
      grad(0, 736, 0, 900, '#040811', '#222937', '#050710', '#111923'),
    )
    x.save()
    x.translate(0, 738)
    x.rotate(0.104)
    for (let j = 0; j < 5; j++) {
      let a = 16 + j * 37
      rect(a, -2, 29, 24, '#293443')
      rect(a, 0, 29, 23, '#030509')
      rect(a + 4, 3, 21, 12, '#18222f')
      led(a + 6, 6, 16, 3, j < 2 ? amber : '#95c6cf')
    }
    for (let j = 0; j < 3; j++)
      for (let k = 0; k < 4; k++) {
        let a = j * 52,
          b = 36 + 28 * k
        rect(a, b, 46, 23, '#07090d')
        rect(a + 2, b + 1, 40, 16, '#222c3a')
        rect(a + 2, b, 40, 2, '#455166')
        if (j === 2 || k === 1) led(a + 7, b + 6, 22, 3, k === 1 ? amber : ice)
      }
    x.restore()
    for (let k = 0; k < 2; k++) {
      let a = 176 + k * 39,
        b = 808 + k * 7
      circle(a, b, 19, '#455363', 0, true)
      circle(a, b + 2, 18, '#030812', 0, true)
      circle(a, b, 14, '#1a2632', 0, true)
      line([a, b - 14, a + 1, b - 6], white, 2)
    }
    // Recessed glass multi-function display
    let panel = [219, 752, 245, 734, 545, 750, 583, 792, 558, 910, 257, 910]
    poly(
      panel,
      grad(
        300,
        733,
        290,
        867,
        '#536174',
        '#1d2734',
        '#060a12',
        '#101927',
        '#02050a',
      ),
    )
    line(panel, '#060b12', 4)
    line(
      [223, 752, 245, 734, 545, 750, 583, 792],
      i ? '#8ab4c8' : '#9b9290',
      1.8,
    )
    poly(
      [241, 753, 258, 746, 538, 762, 565, 795, 543, 898, 273, 898],
      grad(300, 730, 300, 888, '#060a11', '#050912', '#192838'),
    )
    poly(
      [254, 759, 533, 773, 551, 797, 534, 894, 282, 894],
      grad(260, 758, 555, 902, '#132535', '#04141e', '#091a23', '#030b14'),
    )
    line([255, 759, 532, 773, 550, 797], '#365968', 1.5)
    bolt(237, 752)
    bolt(550, 771)
    bolt(263, 887)
    bolt(553, 883)
    poly(
      [573, 781, 666, 782, 690, 900, 552, 900],
      grad(570, 781, 667, 865, '#27323d', '#080d13', '#27323c', '#070a11'),
    )
    for (let j = 0; j < 4; j++) {
      let a = 586 - j * 4,
        b = 798 + j * 26
      rect(a - 3, b - 3, 41, 23, '#03060c')
      rect(a, b, 35, 13, '#1c2936')
      rect(a, b, 36, 2, '#4e5b66')
      led(a + 4, b + 5, 24, 2, j === 1 || (i && j === 3) ? amber : '#5ab4c2')
    }
    x.restore()
  }
  side(0)
  side(1)
  poly(
    [612, 900, 642, 770, 694, 730, 906, 730, 958, 770, 988, 900],
    grad(0, 730, 0, 900, '#526373', '#121a27', '#02060e', '#14202a', '#050912'),
  )
  poly(
    [625, 900, 654, 777, 697, 742, 903, 742, 946, 777, 975, 900],
    grad(0, 740, 0, 900, '#040710', '#070e17', '#0b1b23', '#03060d'),
  )
  line(
    [619, 899, 648, 774, 696, 736, 904, 736, 952, 774, 981, 899],
    '#080c16',
    5,
  )
  line([642, 767, 694, 729, 906, 729, 958, 767], '#7394a7', 2)
  for (let i = 0; i < 2; i++) {
    let a = i ? 924 : 676
    bolt(a, 762)
    bolt(i ? 960 : 640, 888)
    for (let j = 0; j < 10; j++) {
      let p = a + (i ? 1 : -1) * (4 + j * 2.5),
        b = 787 + j * 9
      rect(p - 8, b, 16, 4, j < 7 ? '#40757d' : '#16232d')
    }
  }
  // Fine machined surface grain
  let rand = 117
  for (let i = 0; i < 63000; i++) {
    rand = (rand * 16807) % 2147483647
    let a = rand % 1600
    rand = (rand * 16807) % 2147483647
    let b = rand % 900
    if (b > 788 || ((a < 56 || a > 1544) && b < 120))
      rect(a, b, 1.2, 0.8, 'rgba(201,227,255,.068)')
  }
  return function render(s, name, dist, speed, objects, clock) {
    let w = c.width,
      h = c.height
    x = ctx
    x.setTransform(w / 1600, 0, 0, h / 900, 0, 0)
    x.clearRect(0, 0, 1600, 900)
    x.drawImage(art, 0, 0, 1600, 900)
    x.save()
    x.transform(1, 0.048, 0.14, 1, 271, 769)
    text(
      'FLIGHT  /  ' +
        (s.mode === 'landed'
          ? 'DOCKED'
          : s.mode === 'ground'
            ? 'ATMOS'
            : s.gear >= 5
              ? 'FTL'
              : 'CRUISE'),
      6,
      11,
      11,
      ice,
    )
    text(
      String(velocity(s.surface ? speed / 1000 : speed)[0]).padStart(3, '0'),
      4,
      56,
      String(velocity(s.surface ? speed / 1000 : speed)[0]).length > 4
        ? 24
        : 38,
      white,
      'left',
      'Space',
    )
    text(velocity(s.surface ? speed / 1000 : speed)[1], 105, 55, 12, ice)
    text('HULL', 174, 23, 10, ice)
    text(Math.ceil(s.hull) + '%', 174, 49, 20, s.hull < 40 ? amber : white)
    for (let j = 0; j < 37; j++)
      rect(
        4 + 6.35 * j,
        68,
        4,
        10,
        j / 37 <
          (s.surface
            ? speed / localGears[Math.min(2, s.gear)][1]
            : speed / gears[s.gear][1])
          ? amber
          : '#21414b',
      )
    text('THRUST', 4, 97, 10, ice)
    text('MK ' + (s.up.drive + 1), 230, 97, 10, ice, 'right')
    x.restore()
    x.save()
    x.transform(1, -0.048, -0.14, 1, 1084, 782)
    text(
      'TARGET  /  ' +
        (s.records[s.sys + '.' + s.target] ? 'SURVEYED' : 'UNSCANNED'),
      0,
      10,
      11,
      ice,
    )
    text(name.slice(0, 17).toUpperCase(), 2, 40, 22, white, 'left', 'Space')
    text(dist, 237, 39, 13, amber, 'right')
    for (let j = 0; j < 77; j++) {
      let v =
        3 +
        Math.abs(
          Math.cos(j * 0.13 + clock) * Math.sin(j * 0.35 - clock * 2) +
            0.55 * Math.sin(j * 0.6 + 1),
        ) *
          16
      rect(1 + j * 3.08, 68 - v * 0.5, 1.7, v, j % 7 === 0 ? white : '#59bfcb')
    }
    text('SPECTRUM', 1, 99, 10, ice)
    text('CH  07', 236, 99, 10, ice, 'right')
    x.restore()
    text('▲  FWD', 800, 769, 12, ice, 'center')
    if (s.runtime.band) {
      text(range(s.runtime.band), 931, 816, 13, ice, 'center')
      text(range(s.runtime.band / 4), 670, 855, 13, ice, 'center')
    }
    x.save()
    x.translate(800, 837)
    x.scale(1, 0.51)
    for (let j = 1; j <= 4; j++)
      circle(0, 0, j * 26, j === 4 ? '#66a7b5' : '#315062', 1.4)
    for (let j = 0; j < 48; j++) {
      x.rotate(tau / 48)
      line([0, 105, 0, j % 4 ? 110 : 116], '#558998', 1.6)
      if (!(j % 6)) line([0, 4, 0, 104], '#214652', 1.2)
    }
    x.save()
    x.rotate(clock * 0.5)
    circle(0, 0, 102, 'rgba(68,240,236,.075)', 1, true, -0.84, 0)
    line([0, 0, 102, 0], '#60b2bb', 1.6)
    x.restore()
    for (let [a, b, d, k, type, edge] of objects) {
      let col = k ? amber : ice
      line([a, b, a, b - d], col, 1.35)
      if (edge || type === 'hazard' || type === 'star')
        poly(
          [a - 6, b - d + 6, a + 6, b - d + 6, a, b - d - 8],
          type === 'hazard' ? '#ff7155' : col,
        )
      else if (type === 'station' || type === 'gate')
        rect(a - 4, b - d - 5, 8, 10, col)
      else
        circle(
          a,
          b - d,
          k ? 6 : type === 'moon' ? 3 : 4.5,
          col,
          1.7,
          k || type !== 'moon',
        )
    }
    poly([0, -14, 7, 10, 0, 5, -7, 10], white)
    x.restore()
  }
}
