import { maxGear } from './dispatch'
import { localGears } from './systems'
import { volumes } from './depth'
import * as T from 'three'
import { V, clamp, rng, tau } from './universe'
import { LY, range, gears } from './atlas'
import { glow, map } from './space'
import { catalogue } from './optics'
let field, drawCatalogue, cloud
export const fleet = {
  setup(group) {
    let debrisGeo = new T.DodecahedronGeometry(1, 0),
      p = debrisGeo.attributes.position
    for (let i = 0; i < p.count; i++) {
      let x = p.getX(i),
        y = p.getY(i),
        z = p.getZ(i),
        n =
          0.9 +
          0.14 * Math.sin(x * 8 + y * 3) * Math.cos(z * 6) +
          0.05 * Math.sin(x * 14 - z * 9)
      p.setXYZ(i, x * n, y * n, z * n)
    }
    debrisGeo.computeVertexNormals()
    field = new T.InstancedMesh(
      debrisGeo,
      new T.MeshStandardMaterial({ roughness: 0.7, flatShading: true }),
      2048,
    )
    field.frustumCulled = false
    group.add(field)
    drawCatalogue = catalogue(group, map)
    cloud = new T.Mesh(
      new T.SphereGeometry(1500, 36, 22),
      new T.ShaderMaterial({
        side: T.BackSide,
        depthWrite: false,
        transparent: true,
        uniforms: {
          tex: { value: map },
          t: { value: 0 },
          a: { value: 0 },
          hue: { value: V() },
          storm: { value: 0 },
          vertical: { value: V() },
          icy: { value: 0 },
          vision: { value: 0 },
          depth: { value: 0 },
          stellar: { value: 0 },
          acid: { value: 0 },
          bodyPoint: { value: V() },
          penetration: { value: 0 },
          phase: { value: 0 },
          detail: { value: 7 },
        },
        vertexShader: `varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
        fragmentShader: `uniform sampler2D tex;uniform float t,a,storm,vision,depth;uniform vec3 hue,vertical;uniform float icy;varying vec3 p;
 float hsh(vec3 p){p=fract(p*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
 float fogNoise(vec3 p){
   vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
   vec3 a=vec3(1.,0.,0.),b=a.yxy,c=a.yyx;
   return mix(mix(mix(hsh(i),hsh(i+a),f.x),mix(hsh(i+b),hsh(i+a+b),f.x),f.y),
      mix(mix(hsh(i+c),hsh(i+a+c),f.x),mix(hsh(i+b+c),hsh(i+a+b+c),f.x),f.y),f.z);
 }
 ${volumes}
 void main(){vec3 n=normalize(p);
 if(storm>0. || stellar>.5){
 vec3 raw=layerColor(n,vertical);
 if(vision>.5)raw=mix(raw,vec3(.02,.19,.24)+raw.bgr*vec3(.6,1.,1.22),.45);
 gl_FragColor=vec4(raw,a);return;
 }
 vec2 uv=vec2(atan(n.x,-n.z)*.159+0.5,asin(n.y)*.318+.5);
 float b=texture2D(tex,uv+vec2(t*.003,0)).g;float k=texture2D(tex,uv*vec2(2.,3.)+b*.083+vec2(-t*.01,t*.004)).r;
 float d=texture2D(tex,uv*4.+k*.05+t*.016).g;
 float c=.1+.59*b+.45*k+.28*d;
 float f=pow(max(0.,sin(t*3.+b*.3)),90.)*storm;
 vec3 col=hue*c+f*vec3(.24,.34,.46);
 if(vision>.5)col=mix(vec3(.045,.09,.19),vec3(.99,.68,.31),smoothstep(.27,1.24,c));
 gl_FragColor=vec4(col,a);}`,
      }),
    )
    cloud.renderOrder = 7
    group.add(cloud)
  },
  draw(nav, pos, items, selected, t, sys, vision, quality) {
    let temp = new T.Object3D(),
      j = 0,
      ice = new T.Color(0xc0daef),
      stone = new T.Color(0x907768)
    for (let o of items) {
      if (j >= 2048) break
      temp.position.copy(o.pos)
      temp.scale.set(o.r, o.r * 0.74, o.r * 0.91)
      temp.rotation.set(o.r, t * 0.033 + o.r, 2 * o.r)
      temp.updateMatrix()
      field.setColorAt(j, o.r % 1 < 0.29 ? stone : ice)
      field.setMatrixAt(j++, temp.matrix)
    }
    if (field.instanceColor) field.instanceColor.needsUpdate = true
    field.count = j
    field.instanceMatrix.needsUpdate = true
    drawCatalogue(nav, pos, sys)
    let b = sys.bodies.reduce((a, c) =>
        pos.distanceTo(a.p) - a.radius < pos.distanceTo(c.p) - c.radius ? a : c,
      ),
      h = pos.distanceTo(b.p) - b.radius
    let u = cloud.material.uniforms
    u.vertical.value.copy(pos).sub(b.p).normalize()
    u.icy.value = +[7, 10].includes(b.type)
    u.vision.value = vision ? 1 : 0
    u.depth.value = b.gas ? clamp(-h / (b.atmo * 0.76)) : 0
    u.t.value = t
    u.storm.value = b.gas ? 1 : 0
    u.stellar.value = +(!!b.star && !b.hole)
    u.acid.value = +!!b.acid
    u.bodyPoint.value.copy(pos).sub(b.p).divideScalar(b.radius)
    u.penetration.value = -h / b.radius
    u.phase.value = b.spin * 13 + t * 0.025
    u.detail.value = [4, 6, 8, 10][quality]
    if (!u.vertical.value.lengthSq()) u.vertical.value.set(0, 1, 0)
    u.a.value = b.gas
      ? clamp(1 - h / b.atmo)
      : b.star && !b.hole
        ? clamp(1 - (h / b.radius) * 15)
        : b.land && b.atmo
          ? clamp(1 - h / b.atmo) * (b.earth ? 0.32 : 0.155)
          : 0
    u.hue.value.set(
      ...(b.star
        ? [1.45, 0.48, 0.1]
        : b.type === 7 || b.type === 10
          ? [0.18, 0.54, 0.83]
          : b.gas
            ? [0.84, 0.62, 0.46]
            : b.earth
              ? [0.5, 0.72, 0.89]
              : b.type === 4
                ? [0.98, 0.38, 0.18]
                : b.type === 8
                  ? [0.9, 0.58, 0.29]
                  : b.type === 2
                    ? [0.62, 0.72, 0.76]
                    : [0.64, 0.59, 0.46]),
    )
    if (b.gas) {
      let depth = clamp(-h / (b.atmo * 0.36))
      u.hue.value.multiplyScalar(0.95 - 0.79 * depth)
      u.storm.value = 0.3 + 0.7 * Math.cos(h * 0.031) ** 2
    }
    cloud.renderOrder = -1
    // The atmospheric volume sits behind nearby objects (the hull and
    // deployed probe), ahead of the scaled astronomical background.
    cloud.material.depthTest = true
    cloud.material.depthWrite = u.a.value > 0.999
    cloud.scale.setScalar(b.gas || (b.star && !b.hole) ? 0.081 : 1)
    cloud.visible = u.a.value > 0.001
  },
}
export function effects(s, info, cam, t, pos, hidden, ground) {
  const { air, close: b, altitude: h, selected, extract, boardFX, speed } = info
  if (!b) return
  let W = innerWidth,
    H = innerHeight,
    c = document.querySelector('#hud'),
    x = c.getContext('2d'),
    p = s.surface,
    hot = Math.max(0, (s.heat - 25) / 75),
    foot = ['eva', 'foot'].includes(s.mode)
  x.save()
  x.setTransform(c.width / W, 0, 0, c.height / H, 0, 0)
  let water = ground && air.depth > 0 && b.type !== 4
  const view = document.querySelector('#view')
  const spectral = s.visor && s.spectrum
  view.style.filter =
    [
      spectral
        ? ground
          ? 'brightness(1.65) contrast(1.12) saturate(.74)'
          : b.star && h < b.radius
            ? 'brightness(.86) contrast(1.24)'
            : 'brightness(1.18) contrast(1.14)'
        : '',
    ]
      .join(' ')
      .trim() || 'none'
  if (water)
    document
      .getElementById('bend')
      .setAttribute('scale', String(3 + 2 * Math.sin(t * 2)))
  document.querySelector('#veil').style.backgroundColor = water
    ? 'rgba(0,62,89,' + clamp(0.055 + air.depth * 0.00047, 0, 0.19) + ')'
    : boardFX > 0
      ? 'rgba(196,173,143,' + boardFX * 0.3 + ')'
      : 'transparent'
  if (foot && s.suited && !hidden) {
    const G = x.createRadialGradient(
      W * 0.5,
      H * 0.49,
      H * 0.37,
      W * 0.5,
      H * 0.49,
      Math.hypot(W, H) * 0.51,
    )
    G.addColorStop(0, '#81d6ff00')
    G.addColorStop(0.73, '#70d6ff08')
    G.addColorStop(0.83, '#0c243365')
    G.addColorStop(0.93, '#0b192be8')
    G.addColorStop(1, '#010613')
    x.fillStyle = G
    x.fillRect(0, 0, W, H)
    x.save()
    x.scale(W / 1440, H / 900)
    for (const side of [0, 1]) {
      x.save()
      if (side) {
        x.translate(1440, 0)
        x.scale(-1, 1)
      }
      x.beginPath()
      x.moveTo(-4, 265)
      x.bezierCurveTo(8, 112, 36, 28, 209, -1)
      x.lineTo(-4, -1)
      x.closePath()
      x.moveTo(-4, 672)
      x.bezierCurveTo(19, 841, 55, 869, 178, 902)
      x.lineTo(-4, 902)
      x.closePath()
      x.fillStyle = '#081019'
      x.fill()
      x.strokeStyle = '#b9e6ff85'
      x.lineWidth = 2
      x.stroke()
      x.beginPath()
      x.moveTo(18, 130)
      x.quadraticCurveTo(83, 6, 354, 12)
      x.lineWidth = 6
      x.strokeStyle = '#c7edff1c'
      x.stroke()
      x.restore()
    }
    x.restore()
  }
  if (foot && s.suited && !hidden) {
    x.strokeStyle='#a9d9e678'; x.lineWidth=2.5
    x.beginPath(); x.ellipse(W*.5,H*.5,W*.475,H*.465,0,0,Math.PI*2);x.stroke()
    x.strokeStyle='#061019';x.lineWidth=11;x.beginPath();x.ellipse(W*.5,H*.5,W*.491,H*.487,0,0,Math.PI*2);x.stroke()
  }
  const hit=info.hit || 0, low=foot?clamp((40-s.suit)/40):clamp((30-s.hull)/30)
  if(hit||low){
    const g=x.createRadialGradient(W/2,H/2,H*.25,W/2,H/2,W*.58)
    g.addColorStop(0,'rgba(140,0,0,0)');g.addColorStop(1,'rgba(210,24,22,'+Math.min(.85,hit*.65+low*(.25+.14*Math.sin(t*5)))+')')
    x.fillStyle=g;x.fillRect(0,0,W,H)
  }
  if (hot > 0) {
    let g = x.createRadialGradient(
      W / 2,
      H / 2,
      H * 0.18,
      W / 2,
      H / 2,
      W * 0.58,
    )
    g.addColorStop(0, '#ff791000')
    g.addColorStop(
      1,
      'rgba(255,63,4,' +
        clamp(hot) * (foot ? 0.76 : spectral ? 0.19 : 0.37) +
        ')',
    )
    x.fillStyle = g
    x.fillRect(0, 0, W, H)
  }
  if (air.hazard?.includes('LAVA')) {
    x.save()
    x.globalCompositeOperation = 'lighter'
    for (let i = 0; i < 110; i++) {
      const a = (i * 0.618 + t * (0.53 + (i % 7) * 0.086)) % 1,
        xx = W * ((i * 0.347) % 1) + 14 * Math.sin(i + t * 6 + a * 4),
        yy = H * (1 - a * (0.13 + 0.32 * Math.sin(i) ** 2))
      const r = H * (0.014 + 0.047 * (1 - a)),
        g = x.createRadialGradient(xx, yy, 0, xx, yy, r)
      g.addColorStop(0, 'rgba(255,151,24,' + 0.77 * (1 - a) + ')')
      g.addColorStop(1, '#f32f0000')
      x.fillStyle = g
      x.fillRect(xx - r, yy - r, r * 2, r * 2)
      x.fillStyle = '#ffd591'
      x.fillRect(xx, yy - a * H * 0.35, 1.8, 3.3)
    }
    x.restore()
  }
  if (hidden || info.folding) {
    x.restore()
    return
  }
  x.shadowBlur = 6
  x.shadowColor = '#000'
  function text(a, y, c = '#c2f8f3', left = true) {
    x.font = Math.max(11, Math.min(14, W * 0.0095)) + 'px Mono'
    x.fillStyle = c
    x.shadowBlur = 4
    x.shadowColor = '#001322'
    x.textAlign = left ? 'left' : 'right'
    x.strokeStyle = '#04132677'
    x.lineWidth = 2.2
    x.strokeText(a, left ? W * 0.045 : W * 0.955, y)
    x.fillText(a, left ? W * 0.045 : W * 0.955, y)
  }
  const ranges = ground ? localGears : gears.slice(0,maxGear(s)+1)
  let y = H * 0.54,
    dy = 19,
    amber = '#ffc177',
    ice = '#a9ebe9'
  text(
    foot
      ? 'HP ' +
          Math.ceil(s.suit) +
          '%  /  ' +
          (s.freshAir
            ? 'AIR OK'
            : s.suited
              ? 'O₂ ' + Math.ceil(s.oxygen) + '%'
              : 'BREATH ' + Math.ceil(s.breath) + '%')
      : ranges[Math.min(s.gear, ranges.length - 1)][0].toUpperCase() +
          '  ·  ' +
          (s.hover
            ? 'HOLD'
            : info.pilot
              ? 'PILOT'
              : info.brakingNow
                ? 'BRAKE'
                : info.powered
                  ? 'THRUST'
                  : 'COAST') +
          '  /  ' +
          (s.assist ? 'ASSIST' : 'MANUAL'),
    y,
    amber,
  )
  if (!foot) {
    text('− / +   RANGE  ' + (s.gear + 1) + ' / ' + ranges.length, y + dy)
    for (let i = 0; i < ranges.length; i++) {
      x.fillStyle = i <= s.gear ? ice : '#41647e'
      x.fillRect(W * 0.045 + i * 12, y + dy + 10, 9, 3)
    }
  }
  if (!ground && info.motion) {
    let m = info.motion
    const val = (v) =>
      Math.abs(v) < 1
        ? Math.round(v * 1000) + ' m/s'
        : v.toPrecision(3) + ' km/s'
    text('R ' + val(m.radial) + '   T ' + val(m.tangent), y + dy * 2 + 10)
    text(
      (s.hover ? 'HOLD' : m.g < 1e-6 ? 'DEEP SPACE' : m.state) +
        '   ' +
        m.g.toPrecision(3) +
        ' m/s²',
      y + dy * 3 + 10,
    )
  }
  if (air.name && air.name !== 'Vacuum') {
    text(
      air.name.toUpperCase() + '  →  ' + air.forecast.toUpperCase(),
      y + dy * 4 + 10,
      air.storm > 0.7 ? amber : ice,
    )
    if (ground)
      text(
        (air.depth > 0 ? 'DEPTH ' + air.depth.toFixed(1) + ' m  ·  ' : '') +
          Math.round(air.wind) +
          ' m/s WIND',
        y + dy * 5 + 10,
      )
  }
  if (spectral) text('SPECTRAL  /  1', y - 49, ice, false)
  if (air.hazard) text(air.hazard, y - 22, '#ff9161')
  else if (air.swell)
    text('TSUNAMI • NEXT CREST IN ' + air.swell + ' s', y - 22, amber)
  if (info.probe && !info.probe.ready) {
    text(info.probe.name.toUpperCase(), y + dy * 4, ice, false)
    text(info.probe.hint, y + dy * 5, amber, false)
  }
  if (info.cue) text(info.cue, y - 23, amber)
  const closing = ground ? -info.vertical / 1000 : -info.motion.radial
  if (closing > 0.005 && h / closing < 10000 && h > 0 && b.land && h < 1e5) {
    text(
      'BRAKE ' +
        range(closing / 12) +
        '   ' +
        (h / closing).toFixed(1) +
        ' s TO SURFACE',
      y - 21,
      amber,
      false,
    )
  }
  if (ground || h < Math.max(250, b.radius * 1.1)) {
    text(
      (h < 0 ? 'DEPTH  ' : 'ALT  ') +
        range(Math.abs(h)) +
        '  ·  ' +
        (air.g / 9.81).toPrecision(2) +
        ' g',
      y,
      ice,
      false,
    )
    text(
      Math.round(air.temp) + ' °C   ' + air.pressure.toPrecision(2) + ' bar',
      y + dy,
      ice,
      false,
    )
    text(
      'HEAT ' + Math.round(s.heat) + '%   RAD ' + air.rad.toFixed(1),
      y + dy * 2,
      hot > 0.25 ? amber : ice,
      false,
    )
    if (ground) text(info.coords, y + dy * 4, ice, false)
    if (ground)
      text(
        'V/S  ' + (info.vertical || 0).toFixed(1) + ' m/s',
        y + dy * 3,
        ice,
        false,
      )
  }
  if (
    hot > 0.28 ||
    air.pressure > 22 ||
    air.rad > 2 ||
    (foot && !s.freshAir && (s.suited ? s.oxygen : s.breath) < 15)
  ) {
    x.textAlign = 'center'
    x.fillStyle = '#ff8957'
    x.fillText(
      foot && !s.freshAir && (s.suited ? s.oxygen : s.breath) < 15
        ? 'LOW OXYGEN'
        : air.pressure > 22
          ? 'PRESSURE WARNING'
          : air.rad > 2
            ? 'RADIATION WARNING'
            : hot > 0.28
              ? 'THERMAL WARNING'
              : 'THERMAL WARNING',
      W / 2,
      H * 0.23,
    )
  }
  if (ground && !foot && h < 0.022 && speed > 1) {
    x.fillStyle = 'rgba(237,210,172,.22)'
    for (let i = 0; i < 80; i++) {
      let phase = (i * 0.618 + t * 1.3) % 1
      x.fillRect(
        W * (0.5 + Math.cos(i * 3) * phase * 0.56),
        H * (0.92 - phase * (0.13 + Math.sin(i) * 0.045)),
        phase * 21,
        phase * 4,
      )
    }
  }
  if (extract) {
    let end = extract.dir.clone().add(cam.position).project(cam),
      a = (W * (1 + end.x)) / 2,
      b = (H * (1 - end.y)) / 2
    let tx = W * 0.71,
      ty = H * 0.81
    if (foot) {
      x.save()
      x.translate(tx, ty + Math.sin(t * 32) * 1.6)
      x.rotate(-0.61)
      for (let [u, v, w, h, c] of [
        [-36, -25, 84, 218, '#142234'],
        [-29, -60, 59, 92, '#526579'],
        [-20, -96, 41, 54, '#25364a'],
        [-18, -81, 37, 7, '#6befff'],
        [-22, -8, 45, 14, '#feb96e'],
      ]) {
        x.fillStyle = c
        x.fillRect(u, v, w, h)
      }
      if (s.suited) {
        const cloth = x.createLinearGradient(-76, 0, 15, 0)
        cloth.addColorStop(0, '#303c49')
        cloth.addColorStop(0.63, '#cad4cc')
        cloth.addColorStop(1, '#556269')
        x.fillStyle = cloth
        x.fillRect(-73, 80, 62, 162)
        x.fillStyle = '#313f4c'
        for (let i = 0; i < 7; i++) x.fillRect(-76, 91 + i * 9, 67, 4)
        x.fillStyle = '#fb9c43'
        x.fillRect(-75, 157, 65, 12)
        for (let i = 0; i < 4; i++) {
          x.fillStyle = i % 2 ? '#384757' : '#52616c'
          x.beginPath()
          x.roundRect(-71, 13 + i * 15, 71 - i * 5, 14, 5)
          x.fill()
        }
      }
      x.restore()
      tx -= 49
      ty -= 64
    }
    x.shadowColor = '#52fff9'
    x.shadowBlur = 14
    for (let [w, c] of [
      [6, '#3bf7fe80'],
      [2, 'white'],
    ]) {
      x.lineWidth = w
      x.strokeStyle = c
      x.beginPath()
      x.moveTo(tx, ty)
      x.lineTo(a, b)
      x.stroke()
    }
    x.fillStyle = '#ffce7c'
    for (let i = 0; i < 28; i++) {
      let r = (i * 0.618 + t * 2.4) % 1
      x.fillRect(
        a + Math.sin(i * 48) * r * 48,
        b + Math.cos(i * 48) * r * 40 + r * r * 17,
        3,
        2,
      )
    }
    x.strokeStyle = ice
    x.lineWidth = 3
    x.beginPath()
    x.arc(a, b, 29, -1.57, extract.p * tau - 1.57)
    x.stroke()
  }
  x.restore()
}
