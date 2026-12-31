import * as T from 'three'
import { V, clamp } from './universe'
import { LY } from './atlas'
// Angular projection into a common depth shell, with a ray integral through
// exactly the same oriented ellipsoid as the nav volume.
export function catalogue(group, tex) {
  const geo = new T.BufferGeometry()
  geo.setAttribute(
    'position',
    new T.BufferAttribute(new Float32Array(512 * 3), 3),
  )
  geo.setAttribute('tint', new T.BufferAttribute(new Float32Array(512 * 3), 3))
  geo.setAttribute('mag', new T.BufferAttribute(new Float32Array(512), 1))
  const points = new T.Points(
    geo,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      vertexShader: `attribute float mag;attribute vec3 tint;varying vec3 c;
 void main(){c=tint;gl_PointSize=mag;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec3 c;void main(){float r=length(gl_PointCoord-.5)*2.;
 gl_FragColor=vec4(c,exp(-5.*r*r)*.55+exp(-40.*r*r));}`,
    }),
  )
  points.frustumCulled = false
  group.add(points)
  const shell = new T.SphereGeometry(1, 32, 20)
  const volumes = Array.from({ length: 28 }, () => {
    const mesh = new T.Mesh(
      shell,
      new T.ShaderMaterial({
        uniforms: {
          eye: { value: V() },
          spiral: { value: 1 },
          tex: { value: tex },
        },
        side: T.BackSide,
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
        vertexShader: `varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
        fragmentShader: `varying vec3 p;uniform vec3 eye;uniform float spiral;uniform sampler2D tex;
 void main(){
 vec3 d=normalize(p-eye);float mid=-dot(eye,d);
 vec3 off=eye+d*mid;
 float h=sqrt(max(0.,1.-dot(off,off)));
 float lo=max(0.,mid-h),width=mid+h-lo;
 vec3 light=vec3(0.);float stride=length(eye)<1.?3.:1.;
 for(float i=0.;i<14.;i+=stride){
 vec3 v=eye+d*(lo+width*(float(i)+.5)/14.);
 float r=length(v.xz),l=length(v);
 float n=textureLod(tex,v.xz*.76+.5,2.).g;
 float arm=sin(atan(v.x,v.z)*2.-10.*r+2.5*n);
 float lane=mix(.65,.12+.88*smoothstep(-.65,.95,arm),spiral);
 float dust=.4+.9*n;
 float disk=exp(-abs(v.y)*4.-r*2.)*lane*dust;
 light+=vec3(.27,.48,.95)*disk+vec3(1.,.59,.36)*exp(-l*8.)*1.7;
 light*=1.-.08*smoothstep(.5,.8,n)*exp(-abs(v.y)*7.);
 }
 float impact=length(off);
 float core=exp(-impact*23.)*smoothstep(0.,.2,mid);
 float exposure=mix(.08,1.,smoothstep(.65,1.06,length(eye)));
 vec3 glow=(light*width*.22*stride+vec3(1.,.81,.66)*core)*exposure;
 gl_FragColor=vec4(glow/(1.+glow*.55),1.);
 }`,
      }),
    )
    group.add(mesh)
    return mesh
  })
  return (nav, pos, sys) => {
    let n = 0,
      j = 0
    for (let o of nav) {
      const d = o.p.clone().sub(pos),
        len = d.length()
      if (o.kind === 'galaxy' && o.volume && j < volumes.length) {
        const m = volumes[j++],
          r = o.volume,
          u = m.material.uniforms
        const radius = r.radius * LY,
          k = 92000 / (len + radius)
        m.visible = true
        m.position.copy(d).multiplyScalar(k)
        m.scale.set(1, 1 / r.flat, 1).multiplyScalar(radius * k)
        m.rotation.x = r.tilt
        u.eye.value
          .copy(d)
          .multiplyScalar(-1 / radius)
          .applyAxisAngle(V(1, 0, 0), -r.tilt)
        u.eye.value.y *= r.flat
        u.spiral.value = +(r.kind === 'Spiral')
      } else if (o.kind === 'system' && n < 512 && len > 1) {
        const a = geo.attributes,
          mag = clamp(5 * Math.sqrt((8 * LY) / len), 2.2, 13)
        const c = o.serial % 4,
          fade = 1 - 0.8 * clamp((len / LY - 16) / 12)
        a.position.setXYZ(n, ...d.setLength(73000).toArray())
        a.mag.setX(n, mag)
        a.tint.setXYZ(
          n,
          fade * (c === 1 ? 0.62 : 1),
          fade * 0.88,
          fade * (c === 0 ? 0.64 : 1),
        )
        n++
      }
    }
    // Local bodies below disk resolution remain visible as catalogue lights.
    for (const b of sys.bodies) {
      const d = b.p.clone().sub(pos),
        len = d.length()
      if (
        n >= 512 ||
        len < b.radius * 700 ||
        b.kind === 'belt' ||
        (len > LY * 0.01 && b !== sys.primary)
      )
        continue
      const a = geo.attributes
      a.position.setXYZ(n, ...d.setLength(59000).toArray())
      a.mag.setX(n, b.star ? 7 : 3.2)
      a.tint.setXYZ(n, 0.91, 0.79, 0.62)
      n++
    }
    geo.setDrawRange(0, n)
    for (const a of Object.values(geo.attributes)) a.needsUpdate = true
    for (; j < volumes.length; j++) volumes[j].visible = false
  }
}

// Hand-drawn continental outlines for the orbital albedo mask.
export function continents() {
  const canvas = document.createElement('canvas')
  canvas.width = 2048
  canvas.height = 1024
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  ctx.fillStyle = 'black'
  ctx.fillRect(0, 0, 2048, 1024)
  ctx.fillStyle = 'white'
  for (const loop of [
    '-17,15 -16,29 -8,36 9,37 12,32 22,32 32,31 43,11 51,12 45,2 40,-5 39,-15 34,-20 32,-28 23,-35 17,-34 12,-18 13,-11 8,4 -3,5 -12,8',
    '-10,36 -9,44 -1,44 -5,49 9,54 13,58 5,59 11,65 26,71 34,68 42,65 60,69 72,72 104,77 118,72 140,72 170,69 179,64 161,59 155,51 148,59 137,54 132,43 126,36 120,39 122,31 110,20 106,21 108,12 104,9 99,16 102,2 96,8 93,21 87,22 81,15 77,7 72,19 66,25 58,25 54,28 49,29 56,22 51,17 43,12 35,27 33,34 26,36 21,40 22,37 17,41 16,38 12,42 8,44 3,42 0,38',
    '-81,9 -76,11 -68,11 -60,8 -51,3 -49,-1 -36,-6 -39,-15 -42,-22 -49,-26 -54,-34 -62,-40 -66,-49 -65,-55 -73,-52 -76,-43 -71,-28 -75,-15 -81,-6',
    '-168,65 -158,71 -130,70 -115,68 -95,74 -80,69 -88,58 -80,53 -65,60 -54,50 -66,46 -73,41 -76,35 -81,30 -81,25 -86,30 -96,28 -97,21 -91,18 -87,21 -83,12 -77,8 -81,7 -94,15 -106,21 -115,31 -124,39 -124,50 -130,54 -141,59 -154,58',
    '-52,59 -60,64 -55,72 -72,78 -44,84 -16,81 -20,73 -36,65',
    '112,-22 121,-18 132,-12 139,-17 143,-10 153,-26 149,-36 140,-39 130,-32 115,-35',
    '43,-22 49,-12 50,-18 45,-26',
    '-6,50 -6,58 0,56 2,51',
    '130,31 142,44 141,35',
    '96,6 106,-6 118,-8 105,-9',
    '109,7 119,6 116,-4 108,-3',
    '130,-2 143,-3 151,-11 139,-8',
    '166,-46 178,-36 173,-43',
  ]) {
    ctx.beginPath()
    for (const v of loop.split(' ')) {
      const [x, y] = v.split(',').map(Number)
      ctx.lineTo(((x + 180) * 2048) / 360, ((90 - y) * 1024) / 180)
    }
    ctx.closePath()
    ctx.fill()
  }
  const src = ctx.getImageData(0, 0, 2048, 1024),
    dst = ctx.createImageData(2048, 1024)
  for (let y = 0; y < 1024; y++)
    for (let x = 0; x < 2048; x++) {
      const dx =
        5 * Math.sin(y * 0.078 + x * 0.044) +
        2 * Math.sin(y * 0.36) +
        Math.sin(y * 0.98 + x)
      const dy =
        4 * Math.sin(x * 0.091 - y * 0.045) +
        2 * Math.cos(x * 0.28) +
        1.4 * Math.sin(x * 0.94 + y)
      const k = (y * 2048 + x) * 4
      dst.data[k] =
        src.data[
          4 *
            (Math.round(clamp(y + dy, 0, 1023)) * 2048 +
              Math.round(clamp(x + dx, 0, 2047)))
        ]
      dst.data[k + 3] = 255
    }
  ctx.putImageData(dst, 0, 0)
  const texture = new T.CanvasTexture(canvas)
  texture.wrapS = T.RepeatWrapping
  return texture
}
