import * as T from 'three'
import { V, rng, tau, clamp } from './universe'
import skyURL from '../assets/sky.webp'
import planetURL from '../assets/world.webp'
import { diskShader } from './accretion'
import { station } from './models'
import { continents } from './optics'
const earthMask = continents()
export function continentAt(n, spin, earth) {
  const [x, y, z] = n
  if (earth) {
    const img = earthMask.image
    const u = (((Math.atan2(x, z) / (Math.PI * 2) + 0.55) % 1) + 1) % 1
    const v = 0.5 - Math.asin(clamp(y, -1, 1)) / Math.PI
    return img
      .getContext('2d')
      .getImageData(
        Math.floor(u * 2048),
        Math.min(1023, Math.floor(v * 1024)),
        1,
        1,
      ).data[0] > 0.5
      ? 0.67
      : -1.18
  }
  return Math.tanh(
    3 *
      (Math.sin(x * 8 + spin * 12 + Math.sin(z * 7)) +
        Math.cos(y * 11 + z * 4) +
        0.4 * Math.sin(x * 19 + y * 13) -
        0.32),
  )
}
const loader = new T.TextureLoader()
export const sky = loader.load(skyURL),
  map = loader.load(planetURL)
map.wrapT = T.MirroredRepeatWrapping
for (let tex of [sky, map]) tex.wrapS = T.RepeatWrapping
const uniforms = (o) =>
  Object.fromEntries(Object.entries(o).map(([k, value]) => [k, { value }]))
const vertexShader = `varying vec3 P; varying vec3 N;
void main(){N=position;P=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`
const common = `uniform mat4 modelMatrix; varying vec3 P;varying vec3 N;
vec2 uvSphere(vec3 p){return vec2(atan(p.x,-p.z)*.15915494+.5,asin(clamp(p.y,-1.,1.))*.31830989+.5);}
// Remove whole longitude wraps before mip selection at the date line.
vec4 globeTex(sampler2D atlas,vec2 uv){
 vec2 dx=dFdx(uv),dy=dFdy(uv);
 dx.x-=round(dx.x);dy.x-=round(dy.x);
 return textureGrad(atlas,uv,dx,dy);
}
float sat(float a){return clamp(a,0.,1.);}
float rnd(vec2 p){return fract(sin(dot(p,vec2(125.13,81.17)))*41314.2);}
`
function shader(options, fs, params = {}) {
  return new T.ShaderMaterial({
    uniforms: uniforms(options),
    vertexShader,
    fragmentShader: common + fs,
    ...params,
  })
}
function sphere(mat, r, seg = 64) {
  return mesh(ball(seg), mat, r)
}
function mesh(g, m, r = 1) {
  let a = new T.Mesh(g, m)
  a.scale.setScalar(r)
  return a
}
let geos = {}
function ball(seg) {
  return (geos[seg] ??= new T.SphereGeometry(1, seg, seg / 2))
}
// Reuse the same 3D ray integrator in the local sky frame. Its solid angle
// depends on the current host distance and horizon radius.
export function skyWell(scene, body, localAxes) {
  const extent = 11
  const m = shader(
    { tex: map, t: 0, eye: V(), extent, rate: 0.23 },
    diskShader,
    {
      side: T.BackSide,
      transparent: true,
      depthWrite: false,
      premultipliedAlpha: true,
    },
  )
  const disk = sphere(m, 1, 64)
  disk.quaternion.copy(localAxes)
  disk.renderOrder = -4
  scene.add(disk)
  return (pos, t) => {
    const eye = m.uniforms.eye.value.copy(body.p).divideScalar(body.wellRadius)
    const toward = eye.clone().negate().normalize().applyQuaternion(localAxes)
    disk.position.copy(pos).addScaledVector(toward, 6800)
    disk.scale.setScalar((6800 * extent) / eye.length())
    m.uniforms.t.value = t
    return toward
  }
}
export function clear(group) {
  let gs = new Set(),
    ms = new Set()
  group.traverse((o) => {
    if (o.isInstancedMesh) o.dispose()
    if (o.geometry && !Object.values(geos).includes(o.geometry))
      gs.add(o.geometry)
    if (o.material) ms.add(o.material)
  })
  for (let g of gs) g.dispose()
  for (let m of ms) for (let v of [m].flat()) v.dispose()
  group.clear()
}
const planetFS = `
uniform sampler2D tex;
uniform float jovian,acid,approach,rockGray,kind,seed,t,shade,rings,vacuum,terra;uniform sampler2D coast;
uniform vec3 sun,axis,hue;
void main(){
 vec3 n=normalize(N),v=normalize(cameraPosition-P),L=normalize(sun);
 vec3 wn=normalize(mat3(modelMatrix)*n);
 float D=dot(wn,L),eye=sat(dot(v,wn)),rim=1.-eye;
 vec2 uv=uvSphere(vec3(-n.x,n.y,-n.z));uv.x+=seed+.72;
 vec3 m=globeTex(tex,uv).rgb;
 vec3 detail=globeTex(tex,uv*vec2(5.,4.)+seed).rgb;
 float h=m.r+detail.b*.065-.032;
 float lat=abs(n.y),land=smoothstep(.591,.615,h),ice=smoothstep(.77,1.02,lat+.14*m.b);
 if(kind==0.)land=smoothstep(-.14,.14,sin(n.x*8.+seed*12.+sin(n.z*7.))+cos(n.y*11.+n.z*4.)+.4*sin(n.x*19.+n.y*13.)-.32);
 if(terra>.5){
 vec2 geo=vec2(atan(n.x,n.z)*.15915494+.55,asin(clamp(n.y,-1.,1.))*.31830989+.5);
 land=smoothstep(.32,.67,globeTex(coast,geo).r);
 h=land>.5?.58+.23*m.b:.31+.072*m.b;ice=smoothstep(.87,.98,lat+.08*m.r);
 }
 vec3 earth=mix(vec3(.021,.168,.37),vec3(.06,.58,.65),pow(sat((h-.29)*3.2),4.));
 vec3 rock=mix(vec3(.065,.17,.112),vec3(.66,.47,.284),sat(1.42*m.b-.22+.19*detail.r));
 rock=mix(rock,vec3(.87,.86,.8),smoothstep(.71,.96,h));
 vec3 base=mix(earth,rock,land);vec3 atm=vec3(.17,.58,1.);
 if(terra>.5){
 float belt=exp(-abs(abs(n.y)-.43)*8.);
 float desert=smoothstep(.4,.79,.29*m.b+.22*detail.r+.47*belt+.17*abs(n.y));
 vec3 forest=mix(vec3(.052,.14,.095),vec3(.29,.36,.19),m.b*.72+detail.g*.2);
 vec3 biome=mix(forest,vec3(.72,.53,.34)*(.88+detail.b*.27),desert);
 float relief=globeTex(tex,uv*vec2(7.,12.)+m.g*.035).b;
 biome+=vec3(.2,.19,.17)*smoothstep(.7,.91,relief*.6+m.b*.4);
 base=mix(vec3(.009,.069,.159)+detail.b*vec3(.008,.058,.108),biome,land);
 }
 float water=1.-land;
 vec3 cloudUV=vec3(uv+vec2(t*.00013,0.),0.);
 float cloud=globeTex(tex,cloudUV.xy).g;
 float C=smoothstep(.349,.865,cloud+.25*(detail.b-.5));
 if(terra>.5){
   vec2 p=uv*vec2(3.,5.)+vec2(t*.00013,0.);
   float storm=globeTex(tex,p+detail.gb*.08).g;
   float lace=globeTex(tex,p*4.+storm*.08).b;
   C=smoothstep(.444,.787,cloud*.58+storm*.31+lace*.11+.046*abs(n.y));
 }
 float emit=0.;
 if(kind==1.||kind==6.||kind==13.){
 base=mix(vec3(.117,.092,.095),vec3(.9,.81,.72)*hue,m.b*.56+h*.74)*(.58+.58*detail.r);C=.0;water=0.;ice=0.;atm=vec3(.22,.2,.19);
 }else if(kind==2.){
 base=mix(vec3(.055,.16,.29),vec3(.91,.985,1.),sat(h+.31*m.b));water=.1;C*=.23;atm=vec3(.33,.75,1.);
 }else if(kind==3.){
 base=mix(earth*.9,vec3(.35,.7,.66),smoothstep(.72,.77,h));water=1.;C*=.87;
 }else if(kind==4.){
 base=vec3(.26,.18,.145)*m.b;ice=0.;emit=pow(1.-sat(abs(h-.5)*18.),2.)*1.6;water=0.;C*=.23;atm=vec3(1.,.24,.052);
 }else if(kind==5.||kind==7.||kind==10.||kind==11.){
 float stormLon=atan(n.x,n.z)+.34;
 vec2 eyeXY=vec2(stormLon*3.6,(n.y+.34)*8.);
 float cyclone=length(eyeXY);
 float spinFlow=exp(-cyclone*cyclone*1.3)*jovian;
 vec2 turbulence=texture2D(tex,uv*vec2(2.,6.)+vec2(.00036*t,0.)).gb;
 float filaments=texture2D(tex,uv*vec2(3.,22.)+turbulence*.29+spinFlow*.32).g;
 float band=.38+.18*filaments+.22*sin(n.y*65.+m.b*2.)+.14*sin(n.y*214.+m.r*7.)+.3*h;
 base=mix(vec3(.34,.14,.085),vec3(1.,.905,.745),sat(band))*hue;ice=0.;water=0.;C*=.18;atm=vec3(.91,.61,.41);
 base=mix(base,vec3(.73,.23,.105)*(.6+filaments)+.14*sin(38.*cyclone+filaments*4.-t*.09),jovian*(1.-smoothstep(.59,1.04,cyclone)));
 base=mix(base,vec3(.26,.27,.03)+vec3(.69,.65,.18)*band,acid);
 }
 if(kind==7.||kind==10.){base=mix(vec3(.025,.15,.46),vec3(.25,.94,.98),base.r);atm=vec3(.2,.68,1.);}
 if(kind==8.){water=0.;base=mix(vec3(.41,.16,.06),vec3(1.,.71,.38),m.b);C*=.15;}
 if(kind==11.){base*=vec3(1.35,.65,.36);emit=cloud*.4;}
 if(kind==12.){base=mix(vec3(.26,.41,.62),vec3(.9,.26,.06),smoothstep(-.12,.44,D));ice=max(ice,1.-smoothstep(-.38,.05,D));}
 if(kind==9.){base*=vec3(.7,1.26,.82);C*=.82;}
 if(vacuum>.5)C=0.;
 if(rockGray>.5)base=vec3(.97,.94,.92)*dot(base,vec3(.33));
 if(kind==9.)base=mix(vec3(.06,.135,.108),vec3(.54,.68,.27),h);
 if(kind==8.)atm=vec3(.86,.45,.21);
 if(kind==9.||kind==3.)atm=vec3(.31,.64,.51);
 if(kind==12.)atm=vec3(.61,.28,.22);
 if(approach>0.){
   vec2 tc=(n.xy+n.z*vec2(.51,.77))*215.;
   float rockiness=texture2D(tex,tc*.17).b*.51+texture2D(tex,tc).g*.31+texture2D(tex,tc*7.2).r*.18;
   base*=mix(1.,.56+rockiness,approach);
   if(kind==4.){base+=vec3(.18,.065,.037)*approach;emit+=.73*approach*(1.-smoothstep(.0,.02,abs(rockiness-.5)));}
   C*=1.-smoothstep(.29,.92,approach);
 }
 
 base=mix(base,vec3(.85,.96,1.),ice);
 vec2 shift=vec2(.0017,-.0008);
 float slope=(h-globeTex(tex,uv+shift).r)*1.22;
 base*=clamp(.81+slope*(1.-water)*mix(1.,.29,terra)+.38*detail.b,.38,1.7);
 base*=1.-.58*smoothstep(.49,.93,globeTex(tex,cloudUV.xy+shift*2.).g)*sat(C*7.);
 base=mix(base,vec3(1.,.989,.97)*(.83+.27*detail.r),C);
 float lum=pow(sat((D+.095)/1.095),.65)*shade;
 if(terra>.5){
   vec2 swirl=vec2(.003*detail.b,-.002*m.g);
   float cirrus=texture2D(tex,cloudUV.xy*3.+swirl+vec2(t*.00008,0.)).g;
   base=mix(base,vec3(.94,.96,1.),.33*smoothstep(.58,.86,cirrus));
   base*=mix(vec3(.86,.94,1.),vec3(1.),C);
 }
 if(rings>.5){
 float x=-dot(axis,wn)/dot(axis,L);float rr=length(wn+L*x);
 if(x>0.&&rr>1.26&&rr<2.13)lum*=.65;
 }
 vec3 color=base*(.20+.27*approach+lum*(1.04-.22*approach))*vec3(1.,.986,.98);
 color+=vec3(.007,.013,.032)*(1.-lum);
 if(vacuum<.5)color+=vec3(.6,.15,.034)*exp(-abs(D+.02)*14.)*(.38+.62*rim);
 color*=.65+.35*smoothstep(-.25,.12,D);
 color+=vec3(1.,.29,.043)*emit;
 if(kind==0.)color+=vec3(1.,.52,.14)*smoothstep(.93,.995,detail.b)*smoothstep(.4,.73,m.b)*land*(1.-C)*(1.-lum)*1.9;
 float spec=pow(sat(dot(reflect(-L,wn),v)),38.);
 color+=vec3(1.,.81,.61)*spec*water*(1.-C)*.97;
 float haze=pow(rim,2.4)*(.055+.75*lum)+pow(rim,13.)*(.19+lum*.68);
 if(vacuum<.5)color+=atm*haze+atm*.18*lum*rim;
 if(terra>.5){
   float airMass=1.-exp(-.19/max(.06,eye));
   vec3 scatter=vec3(.16,.34,.63)*(.19+.84*lum);
   color=mix(color,scatter,airMass*.45);
   color+=vec3(.13,.21,.31)*lum*pow(1.-eye,2.2);
 }
 color+=vec3(1.,.78,.52)*pow(rim,14.)*lum;
 gl_FragColor=vec4(color,1.);
}`
function atmosphere(r, kind) {
  return sphere(
    shader(
      {
        sun: V(),
        tint: new T.Color(
          [
            0x459bff, 0x877765, 0x98c4d6, 0x5bc7bc, 0xff5410, 0xffba7e,
            0x6b596d, 0x54aaaa, 0xf0ac6a, 0x96cbac, 0x4897b6, 0xff713a,
            0xc46e54, 0x847786,
          ][kind] ?? 0xb6aea1,
        ),
      },
      `
 uniform vec3 sun,tint;
 void main(){vec3 n=normalize(N),v=normalize(cameraPosition-P);float d=dot(-v,n);float b=max(0.,1.-d*d);float a=sat((sqrt(b)*1.115-1.)/.115);float k=exp(-a*5.)*(1.-a);
 gl_FragColor=vec4(sqrt(tint)*k*(.085+.78*sat(dot(n,sun)+.35)),1.);
 }`,
      {
        side: T.BackSide,
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
      },
    ),
    r * 1.115,
    96,
  )
}
function ring(r, hot = false) {
  let mat = shader(
    { tex: map, sun: V(), hot: +hot, t: 0 },
    `
 uniform sampler2D tex; uniform vec3 sun;uniform float hot,t;
 void main(){
 float d=length(N.xy),angle=atan(N.x,N.y);
 float p=(d-1.2);
 float m=texture2D(tex,vec2(d*.84,.45)).b*.45+texture2D(tex,vec2(d*.18,.45)).g*.6;
 float f=.70+.13*sin(233.*p)+.09*sin(506.*p)/max(1.,fwidth(p)*330.);
 float gap=(1.-smoothstep(1.796,1.804,d)*.94*(1.-smoothstep(1.854,1.86,d)))*(1.-smoothstep(2.02,2.024,d)*.82*(1.-smoothstep(2.04,2.043,d)));
 vec3 v=mat3(modelMatrix)*N/length(modelMatrix[0].xyz);
 float vis=dot(v,sun)<0.?smoothstep(.96,1.12,length(cross(v,sun))):1.;
 vec3 col=mix(vec3(.36,.43,.57),vec3(1.,.843,.653),sat(m*1.45))*mix(.14,1.17,vis);
 float a=(m+.28)*f*gap*smoothstep(1.21,1.45,d)*(1.-smoothstep(1.97,2.16,d));
 if(hot>.5){float u=texture2D(tex,vec2(d*.39,angle*.151+t*.06)).r;f=.56+.08*sin(d*51.+t+u*9.)+.06*sin(d*88.+u*7.);
 col=mix(vec3(1.,.18,.015),vec3(1.,.88,.55),u*f*1.58)*1.5;a=(1.-smoothstep(1.04,3.8,d))*(.46+u)*f*1.7;}
 float grain=texture2D(tex,vec2(d*65.,angle*16.)).g;
 col*=.68+grain*.76+.14*cos(d*1580.)/(1.+fwidth(d)*1900.);
 gl_FragColor=vec4(col,a);
 }`,
    {
      side: T.DoubleSide,
      transparent: true,
      depthWrite: false,
      blending: hot ? T.AdditiveBlending : T.NormalBlending,
    },
  )
  let a = mesh(
    new T.RingGeometry(hot ? 1.02 : 1.21, hot ? 3.8 : 2.16, 256, 1),
    mat,
    r,
  )
  a.quaternion.setFromUnitVectors(
    V(0, 0, 1),
    V(-0.315, 0.93, 0.183).normalize(),
  )
  return a
}
const glowMap = (() => {
  let c = document.createElement('canvas')
  c.width = c.height = 256
  let ctx = c.getContext('2d'),
    g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128)
  for (let [i, a] of [
    [0, 1],
    [0.045, 0.96],
    [0.12, 0.51],
    [0.27, 0.2],
    [0.51, 0.061],
    [1, 0],
  ])
    g.addColorStop(i, 'rgba(255,255,255,' + a + ')')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 256, 256)
  return new T.CanvasTexture(c)
})()
export function glow(color, size, alpha = 1) {
  let o = new T.Sprite(
    new T.SpriteMaterial({
      color,
      map: glowMap,
      opacity: alpha,
      blending: T.AdditiveBlending,
      transparent: true,
      depthWrite: false,
    }),
  )
  o.scale.setScalar(size)
  return o
}
function star(b) {
  let g = new T.Group(),
    r = b.radius,
    hole = b.hole,
    jet = ['Pulsar', 'Quasar', 'Blazar', 'Magnetar', 'Neutron star'].includes(
      b.star,
    )
  let tint =
    jet || ['Blue supergiant', 'White dwarf'].includes(b.star)
      ? 0x78beff
      : b.star === 'Red dwarf'
        ? 0xff4426
        : 0xffad68
  let core = sphere(
    shader(
      { hole: +hole, tex: map, t: 0, tint: new T.Color(tint) },
      `
 uniform float hole,t;uniform sampler2D tex;uniform vec3 tint;
 void main(){vec3 n=normalize(N);float d=abs(dot(normalize(cameraPosition-P),n));vec2 u=uvSphere(n);float m=globeTex(tex,u+vec2(t*.003,0)).b;
 vec3 p=mat3(.8,.6,0.,-.6,.8,0.,0.,0.,1.)*n*4.3+vec3(t*.007,0.,0.)+.23*sin(n.yzx*7.+t*.041);
 p+=.26*sin(p.zxy*2.5+.36*sin(p*4.)+t*.05);
 float cells=texture2D(tex,p.xy+vec2(m*.12,t*.006)).g*.52+texture2D(tex,p.zy*1.8-m*.09).b*.48;
 float gran=texture2D(tex,p.xz*4.+cells*.33+t*.002).g;
 vec3 col=mix(tint*vec3(.92,.36,.24),sqrt(tint)*1.48,smoothstep(.2,.8,cells+.31*(gran-.5)))*(.68+.49*d);
 col+=vec3(1.,.7,.32)*smoothstep(.67,.8,gran)*.37;
 float bubble=texture2D(tex,p.xy*3.+p.z*.86+t*.003).g;
 float network=1.-smoothstep(.007,.056,abs(gran+bubble*.44-.72));
 float sunspot=smoothstep(.64,.81,cells+.21*(bubble-.5));
 col=mix(vec3(1.,.26,.035),vec3(1.,.97,.76),sat(cells*.86+gran*.53+network*.22));
 col*=mix(.59,1.13,pow(d,.46))*(1.-.73*sunspot);
 col+=vec3(.29,.16,.06)*network;
 gl_FragColor=vec4(hole>.5?vec3(1.,.56,.25)*pow(1.-d,7.)*2.:col,1.);}
 `,
    ),
    r,
    96,
  )
  g.add(core)
  g.core = core
  if (hole && !b.disk) return g
  if (hole) {
    const extent = r > 10000 ? 11 : 7
    g.disk = sphere(
      shader(
        { tex: map, t: 0, eye: V(), extent, rate: r > 10000 ? 0.23 : 1 },
        diskShader,
        {
          side: T.BackSide,
          transparent: true,
          depthWrite: false,
          depthTest: false,
          premultipliedAlpha: true,
        },
      ),
      r * extent,
      72,
    )
    g.disk.renderOrder = -2
    g.add(g.disk)
  } else {
    for (let [size, alpha, color, h] of [
      [22, 0.48, tint, 1],
      [8, 0.94, tint, 1],
      [4, 1, 0xffebc1, 1],
      [33, 0.58, tint, 0.019],
      [13, 0.37, 0xfff5eb, 0.027],
      [6, 0.47, 0xffffff, 0.064],
    ]) {
      let o = glow(color, r * size, alpha)
      o.scale.y *= h
      g.add(o)
    }
  }
  if (!hole && !jet) {
    let loops = (g.loops = new T.Group())
    let rand = rng(b.seed + 'filaments')
    for (let i = 0; i < 56; i++) {
      let a = rand() * tau,
        lines = []
      const size = 0.012 + 0.078 * rand() ** 3,
        z = rand() * 0.6 - 0.3
      for (let j = 0; j <= 36; j++) {
        let p = j / 36,
          theta = a + p * size * 1.32
        lines.push(
          V(Math.cos(theta), Math.sin(theta), z + 0.03 * Math.sin(tau * p))
            .normalize()
            .multiplyScalar(r * (0.989 + size * Math.sin(p * Math.PI))),
        )
      }
      let loop = new T.Mesh(
        new T.TubeGeometry(
          new T.CatmullRomCurve3(lines),
          36,
          r * 0.00063,
          6,
          false,
        ),
        new T.MeshBasicMaterial({
          color: 0xff7929,
          transparent: true,
          opacity: 0.31,
          blending: T.AdditiveBlending,
          depthWrite: false,
        }),
      )
      loops.add(loop)
    }
    g.add(loops)
  }
  if (jet) {
    g.beam = new T.Group()
    g.add(g.beam)
    for (const side of [-1, 1]) {
      for (let j = 1; j <= 3; j++) {
        const h = r * (b.hole ? 46 : 15)
        const tube = new T.Mesh(
          new T.CylinderGeometry(r * j * 0.56, r * 0.14, h, 28, 1, true),
          new T.MeshBasicMaterial({
            color: j === 1 ? 0x99eeff : 0x5267fa,
            transparent: true,
            opacity: 0.55 / j,
            side: T.DoubleSide,
            blending: T.AdditiveBlending,
            depthWrite: false,
          }),
        )
        tube.position.y = h * 0.5 * side
        tube.rotation.z = side === 1 ? 0 : Math.PI
        g.beam.add(tube)
      }
    }
    if (b.star === 'Blazar') g.beam.rotation.x = 1.37
    else g.beam.rotation.z = 0.28

    for (let i of [-1, 1]) {
      let o = glow(0x66aaff, r * 1.9)
      o.scale.y = r * 24
      o.position.y = r * i * 4
      g.add(o)
    }
  }
  if (b.star === 'Supernova' || (b.mass > 2.38e31 && !b.hole)) {
    g.shell = sphere(
      new T.MeshBasicMaterial({
        color: 0xff733d,
        transparent: true,
        opacity: 0.14,
        wireframe: true,
        blending: T.AdditiveBlending,
      }),
      r * 2,
      48,
    )
    g.add(g.shell)
  }
  return g
}
export function backdrop(id, count = 33000) {
  let group = new T.Group()
  let dome = sphere(
    shader(
      {
        sky,
        hole: V(0, 0, 0),
        size: 0,
        halo: V(),
        field: 0,
        angle: id ? (1.23 * id) % 1 : 0,
        tint: id ? (id % 4) * 0.13 : 0,
      },
      `
 uniform sampler2D sky;uniform float size,angle,tint,field;uniform vec3 hole,halo;
 void main(){
 vec3 ray=normalize(P-cameraPosition),orig=ray;
 float d=length(ray-hole);
 if(size>0.){float k=size/max(.0001,d);ray=normalize(ray+(hole-ray)*k*k*2.3);}
 ray=normalize(ray+halo*pow(max(0.,dot(ray,normalize(halo+vec3(1e-8)))),8.));
 vec2 uv=uvSphere(ray);uv.x+=angle;
 vec3 c=textureLod(sky,uv,5.).rgb*.45;c=mix(c,c.brg,tint);
 if(field==1.||field==4.){
 float dust=globeTex(sky,uv*2.).g;
 float lane=abs(ray.y+.22*sin(ray.x*5.)+.24*sin(ray.z*5.+dust*6.));
 float lace=globeTex(sky,uv*3.+dust*.2).r;
 c+=mix(vec3(.14,.15,.42),vec3(.97,.22,.16),smoothstep(.1,.4,dust+lace))*exp(-lane*4.)*(.26+dust+lace);
 }
 if(field==2.)c*=vec3(.78,1.02,1.48);
 if(field==3.)c*=.24+.76*smoothstep(.12,.55,abs(ray.z+.22*sin(ray.y*7.)));
 if(field==4.)c+=vec3(.1,.51,.45)*exp(-pow(abs(ray.z-.73)*29.,2.));
 if(field==5.)c+=vec3(.41,.19,.08)*exp(-abs(ray.y)*19.);
 
 gl_FragColor=vec4(c,1.);
 }`,
      { side: T.BackSide, depthWrite: false },
    ),
    110000,
    48,
  )
  dome.renderOrder = -10
  group.dome = dome
  group.add(dome)
  return group
}
export function space(sys) {
  const group = new T.Group(),
    bg = backdrop(sys.id === '0,0,0/0,0,0' ? 0 : sys.serial)
  group.add(bg)
  if (/cluster|nucleus/.test(sys.field)) {
    const r = rng(sys.id + 'stars'),
      N = sys.field === 'Open cluster' ? 1300 : 9800,
      points = [],
      rgb = []
    for (let i = 0; i < N; i++) {
      let a = r() * tau,
        v = r() * 2 - 1,
        k = Math.sqrt(1 - v * v),
        d = 13000 + 57000 * r()
      let p = V(k * Math.cos(a), v, k * Math.sin(a)).multiplyScalar(
        d * (0.025 + 0.65 * r() ** 2),
      )
      if (sys.field === 'Galactic nucleus') {
        p.y *= 0.47
        const a = i * 2.4
        p.x += Math.cos(a) * 11100
        p.y += Math.sin(a) * 10000
      }
      points.push(p.x, p.y, p.z * 0.24 - 81000)
      const tint = new T.Color(r() < 0.55 ? 0xffdca1 : 0xa3caff).multiplyScalar(
        0.26 + 1.75 * r() ** 4,
      )
      rgb.push(...tint.toArray())
    }
    let g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(points, 3))
    g.setAttribute('color', new T.Float32BufferAttribute(rgb, 3))
    bg.cluster = new T.Points(
      g,
      new T.PointsMaterial({
        size: 1.32,
        sizeAttenuation: false,
        vertexColors: true,
        transparent: true,
        opacity: 0.84,
        depthWrite: false,
        blending: T.AdditiveBlending,
      }),
    )
    bg.add(bg.cluster)
  }
  bg.dome.material.uniforms.halo.value
    .copy(sys.halo.direction)
    .multiplyScalar(2 * Math.PI * (sys.halo.speed / 299792) ** 2)
  if (sys.id !== '0,0,0/0,0,0')
    bg.dome.material.uniforms.field.value = [
      '',
      'Emission nebula',
      'Reflection nebula',
      'Dark nebula',
      'Planetary nebula',
      'Protoplanetary disk',
    ].indexOf(sys.field)
  const light = new T.DirectionalLight(0xffe5d8, 2.6)
  group.add(light, new T.HemisphereLight(0xb4ceff, 0x676083, 1.5))
  let hole
  for (let b of sys.bodies) {
    let g = (b.obj = new T.Group()),
      r = b.radius
    group.add(g)
    if (b.kind === 'star') {
      g.star = star(b)
      g.add(g.star)
      if (b.hole) hole = b
    } else if (b.kind === 'station') g.add(station(r))
    else if (b.kind === 'belt') {
      let rand = rng(b.seed),
        geo = new T.DodecahedronGeometry(1, 1),
        p = geo.attributes.position
      for (let i = 0; i < p.count; i++) {
        let v = V().fromBufferAttribute(p, i)
        v.multiplyScalar(0.92 + Math.sin(v.x * 5 + v.z * 6) * 0.16)
        p.setXYZ(i, ...v.toArray())
      }
      geo.computeVertexNormals()
      let o = new T.InstancedMesh(
        geo,
        new T.MeshStandardMaterial({ color: 0x948981, flatShading: true }),
        620,
      )
      for (let j = 0; j < o.count; j++) {
        let a = rand() * tau,
          d = rand() * 90,
          k = rand() ** 3 * 1.2 + 0.05
        let m = new T.Object3D()
        m.position.set(Math.cos(a) * d, rand() * 69 - 35, Math.sin(a) * d)
        m.rotation.set(a, rand() * 5, 0)
        m.scale.set(k, k * 0.68, k * 0.91)
        m.updateMatrix()
        o.setMatrixAt(j, m.matrix)
      }
      g.add(o)
    } else if (b.kind === 'gate' || b.kind === 'anomaly') {
      for (let j = 0; j < 9; j++) {
        let o = mesh(
          new T.TorusGeometry(r * (1 + j * 0.039), r * 0.014, 8, 100),
          new T.MeshBasicMaterial({
            color: j % 2 ? 0x3e89dd : 0xb689fc,
            blending: T.AdditiveBlending,
            transparent: true,
            opacity: 0.67 - j * 0.056,
          }),
        )
        o.rotation.x = j * 0.112
        g.add(o)
      }
      g.add(
        glow(0x8350ff, r * 6),
        sphere(new T.MeshBasicMaterial({ color: 0x08051c }), r * 0.91),
      )
    } else {
      let axis = V(-0.315, 0.93, 0.183).normalize(),
        rand = rng(b.seed)
      let mat = shader(
        {
          approach: 0,
          jovian: +(b.name === 'Jupiter'),
          acid: +!!b.acid,
          rockGray: +['Moon', 'Mercury'].includes(b.name),
          kind: b.type,
          coast: earthMask,
          terra: +!!b.earth,
          tex: map,
          seed: b.spin,
          sun: V(),
          t: 0,
          shade: 1,
          rings: +!!b.rings,
          vacuum: b.atmo ? 0 : 1,
          axis,
          hue: V(
            0.74 + rand() * 0.45,
            0.74 + rand() * 0.45,
            0.74 + rand() * 0.45,
          ),
        },
        planetFS,
      )
      g.planet = sphere(mat, r, 96)
      g.add(g.planet)
      if (b.rings) {
        g.ring = ring(r)
        g.add(g.ring)
      }
      if (b.atmo && b.kind !== 'comet') {
        g.atm = atmosphere(r, b.type)
        g.add(g.atm)
      }
      if (b.kind === 'comet') {
        let tail = glow(0xa4e9ff, r * 24)
        tail.scale.y = r * 2
        tail.position.x = r * 4
        g.add(tail)
      }
    }
  }
  function frame(origin, t) {
    if (bg.cluster)
      bg.cluster.quaternion.setFromUnitVectors(
        V(0, 0, -1),
        sys.sun.clone().sub(origin).normalize(),
      )
    light.position.copy(sys.sun).sub(origin).normalize()
    if (hole) {
      let u = bg.dome.material.uniforms
      u.hole.value.copy(hole.p).sub(origin).normalize()
      u.size.value = hole.radius / hole.p.distanceTo(origin)
    }
    for (let b of sys.bodies) {
      let g = b.obj
      g.position.copy(b.p).sub(origin)
      let real = g.position.length(),
        scale = (b.hole ? 11000 : 60000) / (60 + real)
      g.scale.setScalar(scale)
      g.position.multiplyScalar(scale)
      g.visible =
        b.kind === 'belt'
          ? real > 110 && real < 1e6
          : real < Math.max(3e6, b.radius * 9000) || b.kind === 'star'
      if ((b.gas || (b.star && !b.hole)) && real < b.radius * 1.003)
        g.visible = false
      if (g.ring)
        g.ring.visible =
          real > b.radius * 2.18 ||
          Math.abs(
            b.p
              .clone()
              .sub(origin)
              .dot(V(-0.315, 0.93, 0.183).normalize()),
          ) > 0.32
      if (g.planet) {
        let dir = sys.sun.clone().sub(b.p).normalize(),
          dist = real / b.radius
        g.planet.geometry = ball(
          dist < 1.08 ? 320 : dist < 7 ? 128 : dist < 25 ? 64 : 24,
        )
        g.planet.rotation.y = b.gas && b.period ? (t * tau) / b.period : 0
        let u = g.planet.material.uniforms
        u.approach.value = b.land
          ? clamp(1 - (real - b.radius) / Math.max(85, b.atmo || 0))
          : 0
        u.sun.value.copy(dir)
        u.t.value = t
        u.shade.value = 1
        for (let o of sys.bodies)
          if (o !== b && o.kind !== 'star' && o.radius > 30) {
            let path = o.p.clone().sub(b.p),
              along = path.dot(dir)
            if (along > 0 && along < sys.sun.distanceTo(b.p)) {
              let d = path.addScaledVector(dir, -along).length()
              u.shade.value = Math.min(
                u.shade.value,
                clamp(d / (o.radius + 0.21 * b.radius), 0.15, 1),
              )
            }
          }
        if (g.atm) g.atm.visible = dist > 1.115
        if (g.atm) g.atm.material.uniforms.sun.value.copy(dir)
        if (g.ring) g.ring.material.uniforms.sun.value.copy(dir)
      } else if (g.star) {
        if (g.star.beam && !b.hole)
          g.star.beam.rotation.y = t * (b.star === 'Pulsar' ? 3.2 : 1.1)
        g.star.core.material.uniforms.t.value = t
        if (g.star.loops) {
          g.star.loops.visible = real < b.radius * 88
          g.star.loops.rotation.y = t * 0.024
          g.star.loops.scale.setScalar(1 + Math.sin(t * 1.1) * 0.009)
        }
        if (!g.star.disk && !g.star.shell && b.star !== 'Pulsar') {
          // The visible flare follows a stellar incident.
          b.flare = b.outburst ? 1 : 0
          g.star.scale.setScalar(1)
          for (let sprite of g.star.children)
            if (sprite.isSprite) {
              sprite.userData.base ??= sprite.material.opacity
              sprite.material.opacity =
                sprite.userData.base *
                (1 + b.flare * 1.8) *
                clamp((real / b.radius - 1) * 0.26, 0.03, 1)
            }
        }
        if (g.star.disk) {
          g.star.disk.material.uniforms.t.value = t
          g.star.disk.material.uniforms.eye.value
            .copy(origin)
            .sub(b.p)
            .divideScalar(b.radius)
          g.star.disk.visible = real < 3000 * b.radius
        }
        if (g.star.shell) {
          let age = t - sys.nova
          g.star.shell.visible = age >= 0
          if (age >= 0) {
            g.star.shell.scale.setScalar(
              b.radius * (1 + Math.min(27, age * 0.6)),
            )
            g.star.shell.material.opacity = Math.max(0.035, 0.48 - age * 0.01)
            g.star.core.scale.setScalar(
              b.radius * Math.max(0.003, 1 - age * 0.25),
            )
          }
        }
        if (b.star === 'Variable star')
          g.star.scale.setScalar(1 + 0.17 * Math.sin(0.22 * t))
        if (b.star === 'Pulsar' || b.star === 'Magnetar')
          g.star.scale.setScalar(1 + 0.2 * Math.sin(t * 7))
        if (!b.hole && real < b.radius * 1.5)
          g.star.scale.setScalar(
            Math.min(
              g.star.scale.x,
              1 + Math.max(0, real / b.radius - 1) * 0.6,
            ),
          )
      } else g.rotation.y = t * (b.kind === 'gate' ? 0.28 : 0.04)
    }
  }
  return { group, frame }
}
