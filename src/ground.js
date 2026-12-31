import { fieldPost } from './fieldpost'
import { mesh, plants, scan as surfaceMap } from './hardware'
import { grid } from './grid'
import { settled, hasVault, samples } from './expedition'
import { habitats } from './biomes'
import { fieldkit } from './fieldkit'
import { shoal } from './shoal'
import { climate } from './climate'
import { landscape } from './terrain'
import { groundLife } from './traffic'
import * as T from 'three'
import { rng, V, clamp, tau } from './universe'
import { continentAt, map, sky, glow, skyWell } from './space'
import { box } from './models'
const color = (c) => new T.Color(c)
const mat = (c, emissive = false) =>
  emissive
    ? new T.MeshBasicMaterial({ color: c })
    : new T.MeshStandardMaterial({ color: c, roughness: 0.85 })
function grassGeometry(q) {
  let points = [],
    colors = [],
    r = rng('rushes')
  for (let j = 0; j < (q ? 11 : 6); j++) {
    let a = r() * tau,
      h = 0.33 + r() * 0.76,
      d = r() * 0.8,
      w = 0.028 + r() * 0.049,
      c = Math.cos(a),
      t = Math.sin(a)
    let x = d * c,
      z = d * t
    let base = [x - t * w, -0.47, z + c * w],
      base2 = [x + t * w, -0.47, z - c * w],
      end = [x + c * h * 0.59, h - 0.47, z + t * h * 0.59]
    points.push(...base, ...base2, ...end)
    colors.push(0.16, 0.2, 0.17, 0.39, 0.29, 0.18, 1.77, 1.54, 0.81)
  }
  let g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  g.computeVertexNormals()
  return g
}
function canopy(q) {
  let points = [],
    colors = [],
    r = rng('leaves')
  for (let j = 0; j < [31, 68, 91, 117][q]; j++) {
    let a = j * 2.39996,
      h = r() * 1.05,
      w = 0.043 + r() * 0.097,
      c = Math.cos(a),
      t = Math.sin(a)
    let d = 0.38 + r() * 0.72 - h * 0.12
    points.push(
      0,
      h,
      0,
      c * d * 0.61 - t * w,
      h + 0.075,
      t * d * 0.61 + c * w,
      c * d,
      h - 0.3 - r() * 0.36,
      t * d,
      c * d * 0.61 + t * w,
      h + 0.075,
      t * d * 0.61 - c * w,
      0,
      h,
      0,
      c * d,
      h - 0.35,
      t * d,
    )
    let k = 0.46 + r() * 0.94
    for (let i of [0.37, 0.86, 1.32, 0.86, 0.37, 1.32])
      colors.push(i * k, i * k * 1.13, i * k)
  }
  let g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  g.computeVertexNormals()
  return g
}
function weathered(material) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.mask = { value: map }
    shader.vertexShader =
      'varying vec3 localPoint;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nlocalPoint=position;',
      )
    shader.fragmentShader =
      'uniform sampler2D mask;varying vec3 localPoint;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `#include <color_fragment>
 vec2 u=(localPoint.xy+localPoint.z*vec2(.46,.77))*.09;
 float a=texture2D(mask,u).b*.9+texture2D(mask,u*.14).r*.46;
 float flecks=texture2D(mask,u*6.2).b;
 float vein=texture2D(mask,u*1.7+flecks*.044).g;
 float seams=smoothstep(.035,.18,abs(vein-.48));
 diffuseColor.rgb*=(.22+1.07*a)*(.52+flecks*.61+seams*.22);`,
      )
  }
  return material
}
function skyDome(type, air, q, well) {
  let tint = [
    '#297ba6',
    '#2a2538',
    '#37749a',
    '#1d7396',
    '#81311f',
    '#716043',
    '#100f20',
    '#185571',
    '#bf6a32',
    '#206c8d',
    '#2368a6',
    '#ad5326',
    '#904134',
    '#110f22',
  ][type]
  let geo = new T.SphereGeometry(15300, 40, 24)
  let m = new T.ShaderMaterial({
    side: T.BackSide,
    depthWrite: false,
    uniforms: {
      deckHeight: { value: 0 },
      originXZ: { value: new T.Vector2() },
      vacuum: { value: air ? 0 : 1 },
      sky: { value: sky },
      clouds: { value: map },
      sun: { value: V() },
      tint: { value: color(tint) },
      day: { value: 1 },
      time: { value: 0 },
      aurora: { value: 0 },
      mist: { value: color('#fcb790') },
    },
    vertexShader: `varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec3 v;uniform vec2 originXZ;uniform float deckHeight;uniform sampler2D sky,clouds;uniform vec3 sun,tint,mist;uniform float day,time,aurora,vacuum;
 void main(){
 vec3 d=normalize(v);float y=max(d.y,0.);float s=max(0.,dot(d,sun));
 vec2 uv=vec2(atan(d.x,-d.z)*.159155+.5,asin(d.y)*.31831+.5);
 vec3 stars=textureLod(sky,uv,5.).rgb*.45;
 vec3 base=mix(stars*.86,sqrt(tint)*(.44+.4*day)+stars*.32,day);
 vec3 c=mix(base,sqrt(mist),exp(-y*5.));
 vec2 u=vec2(.12*d.x,.078*d.z)/(y+.09)+time*.00071+originXZ*.000046;
 float f=texture2D(clouds,u).g;
 float g=texture2D(clouds,u*1.91+.035).g;
 float a=smoothstep(.38,.89,f*.82+g*.32)*smoothstep(.02,.22,y);
 c=mix(c,vec3(1.,.86,.73)*(.14+.8*day)*(.64+g*.59),a*.78);
 vec2 drift=vec2(time*.0003,.0);
 float roll=texture2D(clouds,u*.77+drift).b;
 float billow=texture2D(clouds,u*2.32+vec2(roll*.083,f*.041)).g;
 float fringe=texture2D(clouds,u*6.+billow*.042-drift).g;
 float cloudMask=smoothstep(.44,.76,.47*f+.33*billow+.2*fringe)*smoothstep(.01,.23,y);
 vec3 baseCloud=mix(vec3(.24,.33,.45),vec3(.98,.98,.97),smoothstep(.2,.78,billow*.62+.38*roll));
 c=mix(c,baseCloud*(.19+.84*day)+vec3(1.,.76,.45)*pow(s,8.)*.48,cloudMask*.83);
 c+=vec3(1.,.63,.35)*(.33*pow(s,6.)+.4*pow(s,42.))*(1.-cloudMask*.74);
 if(vacuum<.5 && d.y>.025){
   float trans=1.;
   vec3 glow=vec3(0.);
   const int layers=${[0, 5, 8, 12][q]};
   for(int i=0;i<layers;i++){
     float height=(float(i)+.5)/float(max(1,layers));
     vec2 w=originXZ*.000155+d.xz*(850.+310.*height-deckHeight)*.000155/max(.052,d.y)+vec2(.0008,.00022)*time;
     float p=textureLod(clouds,w,2.).g;
     float detail=textureLod(clouds,w*3.7+p*.27,1.).b;
     float shape=p*.74+detail*.26-.24*abs(height*2.-1.);
     float density=smoothstep(.44,.69,shape)*smoothstep(.03,.19,y);
     float scatter=textureLod(clouds,w+sun.xz*.019,2.).g;
     float light=clamp(.77+height*.37+.91*(p-scatter),.37,1.22);
     float alpha=1.-exp(-density*6./float(max(1,layers)));
     glow+=trans*alpha*((.085+day)*mix(vec3(.31,.41,.57),vec3(.95,.95,.92),light)+vec3(1.,.68,.36)*pow(s,14.)*.48);
     trans*=1.-alpha;
   }
   c=mix(c,c*trans+glow,1.-smoothstep(815.,1120.,deckHeight));
 }
 float curtain=.32+.095*sin(uv.x*31.+time*.09)+.06*sin(uv.x*16.);
 float veil=exp(-abs(y-curtain)*9.)*(.5+.5*sin(uv.x*134.+time*.44+f*1.7));
 c+=vec3(.04,.7,.5)*veil*aurora*smoothstep(.4,.91,-normalize(v).z);
 if(vacuum>.5)c=stars*.72;
 else c+=vec3(.18,.36,.42)*pow(1.-y,7.)*day*.23;
 c+=vec3(1.,.64,.33)*(pow(s,18.)*.36+pow(s,260.)*.67+smoothstep(.9991,.99935,s)*1.7)*${well ? '0.0' : '1.0'};
 gl_FragColor=vec4(c,1.);}`,
  })
  let obj = new T.Mesh(geo, m)
  obj.renderOrder = -9
  return obj
}
export function surface(b, s) {
  let group = new T.Scene(),
    options = {
      seed: s.anchor.legacy ? s.anchor.key : b.seed,
      type: b.type,
      normal: s.anchor.n,
      radius: b.radius,
      legacy: s.anchor.legacy,
      earth: b.earth,
      continent: b.type === 0 ? continentAt(s.anchor.n, b.spin, b.earth) : 0,
      swell: b.swell || 0,
    },
    land = landscape(options),
    h = land.bed,
    weather = climate(b, ...land.chart(0, 0), s.time),
    chunks = new Map(),
    dome = skyDome(b.type, b.atmo, s.settings.quality, b.surge),
    u = dome.material.uniforms,
    life = [0, 3, 9].includes(b.type),
    rand = rng('land' + b.seed),
    q = s.settings.quality
  group.add(dome)
  // The parent keeps its real angular diameter as seen from this landing patch.
  const localAxes = new T.Quaternion()
    .setFromUnitVectors(V(0, 1, 0), V().fromArray(s.anchor.n))
    .invert()
  const well = b.surge ? skyWell(group, b, localAxes) : null
  const parent = b.host?.obj?.planet?.clone()
  if (parent) {
    parent.material = parent.material.clone()
    parent.material.uniforms.tex.value = map
    parent.material.uniforms.coast.value =
      b.host.obj.planet.material.uniforms.coast.value
    parent.quaternion.copy(localAxes)
    group.add(parent)
  }
  const fountain =
    b.type === 4
      ? new T.InstancedMesh(
          new T.DodecahedronGeometry(0.32, 0),
          new T.MeshBasicMaterial({ color: 0xff6726 }),
          125,
        )
      : null
  if (fountain) {
    group.add(fountain)
    fountain.frustumCulled = false
  }
  const swimmers = life ? shoal(group, b, q) : null
  group.fog = new T.FogExp2(0xd3bda6, 0.0041)
  let sun = new T.DirectionalLight(0xffd5a3, 3),
    ambient = new T.HemisphereLight(0xb6daff, 0xae746d, 1.6)
  const headlight = new T.SpotLight(0xd5f5ff,0,110,Math.PI/4,0.7,1.25)
  group.add(sun, ambient, sun.target,headlight,headlight.target)
  sun.castShadow = true
  Object.assign(sun.shadow.camera, {
    left: -48,
    right: 48,
    top: 48,
    bottom: -48,
    near: 1,
    far: 220,
  })
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.mapSize.set(q >= 2 ? 2048 : 1024, q >= 2 ? 2048 : 1024)
  sun.shadow.normalBias = 0.035
  sun.shadow.bias = -0.00035
  const rock = new T.DodecahedronGeometry(1, q ? 1 : 0),
    stem = new T.CylinderGeometry(0.1, 0.37, 1, 7),
    crown = canopy(q),
    shard = new T.OctahedronGeometry(1),
    blade = grassGeometry(q),
    petal = new T.IcosahedronGeometry(1, 0),
    treasure = new T.TorusGeometry(0.23, 0.058, 6, 16)
  let stone = rock.attributes.position
  for (let i = 0; i < stone.count; i++) {
    let a = V().fromBufferAttribute(stone, i)
    a.multiplyScalar(0.91 + 0.13 * Math.sin(a.x * 7 + a.y * 5 + a.z * 8))
    stone.setXYZ(i, ...a.toArray())
  }
  rock.computeVertexNormals()
  const rockN = rock.attributes.normal
  for (let i = 0; i < rockN.count; i++) {
    const unit = V().fromBufferAttribute(stone, i).normalize()
    const normal = V()
      .fromBufferAttribute(rockN, i)
      .lerp(unit, 0.62)
      .normalize()
    rockN.setXYZ(i, normal.x, normal.y, normal.z)
  }
  let materials = [
    weathered(mat(0xffffff)),
    weathered(mat(0x58393c)),
    new T.MeshLambertMaterial({
      vertexColors: true,
      side: T.DoubleSide,
      emissive: 0x060901,
    }),
    new T.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0x095467,
      roughness: 0.15,
      flatShading: true,
    }),
    new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }),
    new T.MeshLambertMaterial({ emissive: 0x3c2314 }),
    new T.MeshStandardMaterial({
      emissive: 0xb76123,
      emissiveIntensity: 0.64,
      metalness: 0.52,
      roughness: 0.27,
    }),
  ]
  for (const j of [2, 4]) {
    materials[j].onBeforeCompile = (shader) => {
      shader.uniforms.breeze = u.time
      shader.vertexShader =
        'uniform float breeze;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
       float offsetWind=instanceMatrix[3].x*.15+instanceMatrix[3].z*.06;
       transformed.x+=.06*sin(offsetWind+breeze*1.84+position.x)*max(.0,position.y+.32);
       transformed.z+=.032*cos(offsetWind+breeze*2.51+position.y);
      `,
        )
    }
  }
  const stoneKey = 'namaqualand_boulder_03'
  const stoneGeo = mesh(stoneKey + '_far')
  const stoneMat = new T.MeshStandardMaterial({
    map: surfaceMap(stoneKey),
    normalMap: surfaceMap(stoneKey, true),
    roughness: 0.96,
  })
  const horizon = { value: new T.Vector2() },
    edgeRange = { value: 0 }
  let terrainMat = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.91,
  })
  terrainMat.onBeforeCompile = (shader) => {
    const substrate =
      b.type === 0 || b.type === 9
        ? 'leafy_grass'
        : b.type === 8 || b.name === 'Mars'
          ? 'cracked_red_ground'
          : b.type === 3
            ? 'coast_sand_rocks_02'
            : 'rock_face_03'
    for (const [k, name] of Object.entries({
      soil: substrate,
      cliff: 'rock_face_03',
      shore: 'coast_sand_rocks_02',
      reef: 'coral_ground_02',
    }))
      shader.uniforms[k] = { value: surfaceMap(name) }
    shader.uniforms.detailN = { value: surfaceMap(substrate, true) }
    shader.uniforms.centerXZ = horizon
    shader.uniforms.cutoff = edgeRange
    shader.uniforms.dust = { value: map }
    shader.uniforms.seaLevel = { value: b.type === 4 ? -1e8 : land.sea(0, 0) }
    shader.uniforms.clock = u.time
    shader.vertexShader =
      'uniform vec2 centerXZ;uniform float cutoff;varying vec3 groundUV;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\ngroundUV=position;',
      )
    shader.fragmentShader =
      'uniform float seaLevel,clock;uniform sampler2D dust,soil,cliff,shore,reef,detailN; varying vec3 groundUV;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `#include <color_fragment>
 float v=texture2D(dust,groundUV.xz*.0017).b+.6*texture2D(dust,groundUV.xz*.013).b;
 float grit=texture2D(dust,groundUV.xz*.18+groundUV.y*.03).r;
 float strata=texture2D(dust,vec2(groundUV.x*.027+groundUV.z*.019,groundUV.y*.06)).g;
 diffuseColor.rgb*=.34+.75*v+.43*(grit-.46)+.29*(strata-.5);
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.25,.2,.155)*(.55+strata),.55*smoothstep(.14,.55,1.-abs(normalize(cross(dFdx(groundUV),dFdy(groundUV))).y)));
 float r1=texture2D(dust,groundUV.xz*.036+vec2(strata*.041)).g;
 float r2=texture2D(dust,groundUV.xz*.22+groundUV.y*.04).g;
 diffuseColor.rgb*=.52+.73*r1+.3*r2;
 float depth=seaLevel-groundUV.y;
 vec3 slope=abs(normalize(cross(dFdx(groundUV),dFdy(groundUV))));
 vec2 texPos=groundUV.xz+groundUV.y*vec2(.21,.07);
 vec2 rockPos=vec2(slope.x>slope.z?groundUV.z:groundUV.x,groundUV.y);
 vec3 baseAt=texture2D(soil,texPos*.21).rgb;
 baseAt=mix(baseAt,texture2D(soil,texPos*.041).rgb,.28);
 baseAt=mix(baseAt,texture2D(shore,texPos*.15).rgb,smoothstep(-4.,-.4,depth));
 baseAt=mix(baseAt,texture2D(reef,texPos*.19).rgb,smoothstep(.5,4.,depth));
 baseAt=mix(baseAt,texture2D(cliff,rockPos*.09).rgb,1.-smoothstep(.42,.9,slope.y));
 vec3 relief=texture2D(detailN,texPos*.21).rgb*2.-1.;
 vec3 litSoil=baseAt*(.84+.67*v+.48*relief.g-.31*relief.r);
 float closeUp=1.-smoothstep(130.,990.,length(cameraPosition-groundUV));
 diffuseColor.rgb=mix(diffuseColor.rgb,litSoil*(.62+1.26*sqrt(max(diffuseColor.rgb,vec3(0.)))),closeUp*.80);
 if(depth>0.){
  vec2 p=groundUV.xz;
  float a=texture2D(dust,p*.053+vec2(.014,-.023)*clock).g;
  float b=texture2D(dust,p.yx*.079+clock*.018).b;
  float net=1.-smoothstep(.012,.087,abs(a+b-1.));
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.045,.19,.23),.38)+vec3(.12,.45,.5)*net*exp(-depth*.055);
 }`,
      )
  }
  let palette = [
    [0x17352e, 0x849447],
    [0x433e42, 0xc78b65],
    [0x4c7ea3, 0xe8f9ff],
    [0x245353, 0xe0ca8a],
    [0x251f2d, 0x874337],
    [0x754933, 0xe4bd81],
    [0x302f4d, 0x668299],
    [0x1e5b75, 0x57d8ca],
    [0x784627, 0xf6c578],
    [0x173f35, 0x82b552],
    [0x215881, 0x97d9e7],
    [0xb96223, 0xff8533],
    [0x362d44, 0xb35535],
    [0x423c4a, 0xc5bbb0],
  ][b.type]
  let lo = color(palette[0]),
    hi = color(palette[1]),
    leaf = color().setHSL(
      b.earth
        ? 0.29
        : b.seed === '0,0,0/0,0,0.0'
          ? 0.07 + rand() * 0.035
          : rand(),
      0.46,
      0.32,
    )
  if (b.name === 'Moon' || b.name === 'Mercury') {
    lo.set(0x46424a)
    hi.set(0xb1a89d)
  }
  if (b.name === 'Mars') {
    lo.set(0x762f1e)
    hi.set(0xde915f)
  }
  if (!b.earth && b.type === 0) lo.offsetHSL((b.spin - 0.5) * 0.36, 0, 0)
  let structures = [],
    resources = []

  let worker,
    busy = false,
    ready = false,
    gridCenter = V(1e8, 0, 1e8)
  const nGrid = [168, 232, 312, 400][q]
  const distant = new T.Mesh(new T.BufferGeometry(), terrainMat)
  distant.receiveShadow = true
  distant.frustumCulled = false
  group.add(distant)
  const stats = {
    requests: 0,
    ready: 0,
    applyMs: 0,
    workerMs: 0,
    maxWorkerMs: 0,
    maxFillMs: 0,
    tiles: 0,
    firstMs: 0,
  }
  let requestStart = 0
  function placeGrid({ vertices, rgb, normals, n }) {
    const start = performance.now()
    if (distant.geometry.attributes.position?.count !== (n + 1) ** 2) {
      distant.geometry.dispose()
      distant.geometry = new T.PlaneGeometry(1, 1, n, n)
      distant.geometry.setAttribute('color', new T.BufferAttribute(rgb, 3))
    }
    for (const [name, array] of [
      ['position', vertices],
      ['normal', normals],
      ['color', rgb],
    ]) {
      const attr = distant.geometry.attributes[name]
      attr.array = array
      attr.needsUpdate = true
    }
    ready = true
    stats.applyMs = performance.now() - start
  }
  try {
    const url = URL.createObjectURL(
      new Blob([RELIEF_WORKER], { type: 'text/javascript' }),
    )
    worker = new Worker(url)
    URL.revokeObjectURL(url)
    worker.onmessage = ({ data }) => {
      stats.ready++
      stats.workerMs = performance.now() - requestStart
      stats.maxWorkerMs = Math.max(stats.maxWorkerMs, stats.workerMs)
      placeGrid(data)
      busy = false
    }
    worker.onerror = () => {
      worker?.terminate()
      worker = null
      busy = false
      gridCenter.x = Infinity
    }
  } catch {
    worker = null
  }
  function refreshGrid(pos, vel) {
    if (busy) return
    const x = pos.x + clamp((vel?.x || 0) * 1.75, -140, 140),
      z = pos.z + clamp((vel?.z || 0) * 1.75, -140, 140)
    if (
      Math.max(Math.abs(gridCenter.x - x), Math.abs(gridCenter.z - z)) <
      (pos.y > 110 ? 78 : 32)
    )
      return
    const cx = Math.round(x / 16) * 16,
      cz = Math.round(z / 16) * 16
    gridCenter.set(cx, 0, cz)
    const data = {
      ...options,
      n: nGrid,
      cx,
      cz,
      fine: q ? 1 : 1.55,
      lo: lo.toArray(),
      hi: hi.toArray(),
    }
    if (!worker || !ready) {
      const start = performance.now()
      placeGrid(
        grid(land, {
          ...data,
          n: worker ? 60 : 116,
          fine: worker ? 1.7 : 1.48,
        }),
      )
      stats.firstMs = performance.now() - start
      if (!worker) return
    }
    busy = true
    requestStart = performance.now()
    stats.requests++
    worker.postMessage(data)
  }
  function tile(i, j, n) {
    stats.tiles++
    let g = new T.Group()
    let r = rng(s.anchor.key + '/' + i + '/' + j),
      lists = [[], [], [], [], [], [], []],
      o = new T.Object3D()
    function place(t, x, y, z, w, l, d, rot, col) {
      if (
        (t === 1 || t === 2) &&
        roofs.some((o) => Math.abs(x - o.x) < 12 && Math.abs(z - o.z) < 7)
      )
        return
      if ((t === 0 && w > 0.31) || t === 1 || t === 3)
        g.userData.colliders.push({
          x,
          z,
          r: t === 1 ? 0.31 : w * 0.96,
          low: y - l * 0.68,
          h: y + l * (t === 1 ? 0.55 : 1),
        })
      o.position.set(x, y, z)
      o.scale.set(w, l, d)
      o.rotation.set(rot * 0.3, rot * 6, rot * 0.21)
      o.updateMatrix()
      lists[t].push([o.matrix.clone(), col])
    }
    g.userData.nodes = []
    g.userData.colliders = []
    if (n >= 16) {
      for (let k = 0; k < 86; k++) {
        let x = i * 64 + r() * 64 - 32,
          z = j * 64 + r() * 64 - 32,
          y = h(x, z),
          a = r(),
          w = 0.1 + r() ** 4 * 2.3
        if (
          land.cave(x, z) ||
          (Math.abs(x) < 6 && z < 8 && z > -32) ||
          (y < -2 && b.type === 3)
        )
          continue
        const rid = s.anchor.key + '@' + i + '/' + j + '/' + k,
          tint = lo.clone().lerp(hi, r() * 0.64)
        if (!s.harvest[rid]) {
          const iron = rng(rid)() < 0.28
          g.userData.nodes.push({
            id: rid,
            material: iron ? 'iron' : 'stone',
            pos: V(x, y + 0.32 * w, z),
            size: w,
          })
          if (iron) tint.lerp(color(0x863b22), 0.62)
          place(
            0,
            x,
            y - 0.13 * w,
            z,
            w,
            w * (0.6 + a * 0.53),
            w * 0.85,
            a,
            tint,
          )
        }
        if (
          life &&
          land.dry(x, z, 1) &&
          y < 210 &&
          Math.hypot(h(x+3,z)-h(x-3,z),h(x,z+3)-h(x,z-3)) < 4.5 &&
          !land.cave(x, z) &&
          k <
            (b.type === 9
              ? 33
              : Math.hypot(x, z) < 36
                ? 8
                : 3 +
                  24 *
                    clamp(
                      0.44 +
                        0.39 * Math.sin(x * 0.033) +
                        0.47 * Math.cos(z * 0.029 + x * 0.012),
                    )) &&
          Math.hypot(x, z) > 11
        ) {
          let ht = 3.4 + r() * 8.9
          const tree = rid + '#trunk',
            cut = s.harvest[tree]
          if (!cut)
            g.userData.nodes.push({
              id: tree,
              material: 'timber',
              size: 0.58,
              pos: V(x, y + 1.48, z),
            })
          if (!cut) place(1, x, y + ht * 0.45, z, 1.1, ht, 1.1, 0.09)
          const conifer =
            b.earth && (y > 29 || Math.sin(x * 0.028 + z * 0.02) > 0.1)
          for (let j = 0; j < 4; j++) {
            let w = ht * (0.16 + r() * 0.22),
              angle = j * 1.97
            const twist = 0.4 - r(),
              tint = leaf.clone().multiplyScalar(0.45 + r() * 0.78)
            if (!cut)
              place(
                2,
                x + Math.cos(angle) * ht * (conifer ? 0.02 : 0.148),
                y + ht * (conifer ? 0.36 + j * 0.21 : 0.71 + j * 0.087),
                z + Math.sin(angle) * ht * (conifer ? 0.02 : 0.148),
                conifer ? ht * (0.28 - 0.055 * j) : w,
                conifer ? ht * 0.31 : w * 0.72,
                conifer ? ht * (0.28 - 0.055 * j) : w,
                twist,
                conifer ? tint.lerp(color(0x123e39), 0.72) : tint,
              )
          }
        }
      }
    }
    if (n >= 24 && life) {
      const herbs = rng('tufts' + b.seed + i + '/' + j)
      for (let l = 0; l < (q ? 380 : 86); l++) {
        const x = i * 64 + herbs() * 64 - 32,
          z = j * 64 + herbs() * 64 - 32
        if (land.cave(x, z) || !land.dry(x, z, 0.35)) continue
        const y = h(x, z),
          size = 0.14 + herbs() * 0.73
        if (Math.sin(x * 0.2) + Math.sin(z * 0.29) < -0.6) continue
        place(
          4,
          x,
          y - 0.014,
          z,
          size,
          size * 1.28,
          size,
          herbs(),
          color(0x659345).multiplyScalar(0.64 + herbs() * 0.71),
        )
      }
    }
    if (n >= 16) {
      // Snap the same body-relative grid into each tangent patch.
      const [u, v] = land.chart(i * 64, j * 64)
      const step = 42,
        cosLat = Math.max(0.002, Math.cos(v / (b.radius * 1000)))
      for (let a = -2; a <= 2; a++)
        for (let d = -2; d <= 2; d++) {
          const row = Math.round(v / step) + d
          const scale = Math.max(
            0.002,
            Math.cos((row * step) / (b.radius * 1000)),
          )
          const col = Math.round((u * scale) / step) + a
          const id = b.seed + '#' + row + ',' + col,
            gen = rng(id)
          if (s.harvest[id] || gen() > 0.62) continue
          const U = ((col + (gen() - 0.5) * 0.72) * step) / scale,
            V0 = (row + (gen() - 0.5) * 0.72) * step
          let x = i * 64 + (U - u) * cosLat,
            z = j * 64 - (V0 - v)
          for (let k = 0; k < 3; k++) {
            const [m, n] = land.chart(x, z),
              [p, q] = land.chart(x + 1, z),
              [r, t] = land.chart(x, z + 1)
            const det = (p - m) * (t - n) - (q - n) * (r - m)
            if (Math.abs(det) < 1e-8) break
            x += ((U - m) * (t - n) - (V0 - n) * (r - m)) / det
            z += ((V0 - n) * (p - m) - (U - m) * (q - n)) / det
          }
          if (Math.round(x / 64) !== i || Math.round(z / 64) !== j) continue
          let y = h(x, z),
            depth = land.sea(x, z) - y
          if (!land.dry(x, z) && (depth < 4 || b.type === 4)) continue
          const material =
            depth > 4
              ? depth>60 && gen() < 0.13
                ? 'pearl'
                : 'crystal'
              : b.kind === 'moon' && gen() < 0.23
                ? 'alloy'
                : gen() < (b.type === 4 || b.type === 2 ? 0.45 : 0.17)
                  ? 'crystal'
                  : 'metal'
          g.userData.nodes.push({ id, material, pos: V(x, y, z) })
          for (let a = -1; a <= 1; a++)
            place(
              3,
              x + a * 0.42,
              y + 0.66,
              z,
              0.34,
              1.12 - 0.34 * Math.abs(a),
              0.35,
              -a,
              color(
                {
                  metal: 0xffb062,
                  crystal: 0x55fbff,
                  pearl: 0xff9ee8,
                  alloy: 0xe0efaf,
                }[material],
              ),
            )
        }
      const roll = rng('cache/' + s.anchor.key + '/' + i + '/' + j)
      if (roll() < 0.065) {
        const id = s.anchor.key + '!' + i + ',' + j
        let x = i * 64 + roll() * 50 - 25,
          z = j * 64 + roll() * 50 - 25,
          y = h(x, z)
        if (!s.harvest[id] && (b.type !== 4 || y > land.sea(x, z))) {
          if (land.frozen(x, z)) y = Math.max(y, land.sea(x, z))
          const deep=land.sea(x,z)-y>60
          const material=deep?'pearl':(b.name==='Mars'||b.kind==='moon')?'alloy':null
          if(!material){} else {
          g.userData.nodes.push({
            id,
            material,
            pos: V(x, y + 0.38, z),
            loose: true,
          })
          place(
            6,
            x,
            y + 0.38,
            z,
            1,
            1,
            1,
            0.15,
            color(material === 'pearl' ? 0xffdd94 : 0xff9345),
          )
          }
        }
      }
      if (life && n >= 24)
        for (let k = 0; k < (q ? 940 : 330); k++) {
          let x = i * 64 + r() * 64 - 32,
            z = j * 64 + r() * 64 - 32,
            y = h(x, z)
          if (land.cave(x, z) || !land.dry(x, z)) continue
          if (
            Math.sin(x * 0.14) + Math.cos(z * 0.17) > 1.86 ||
            finds.some(
              (a) =>
                a.name.includes('meadow') &&
                Math.hypot(x - a.p.x, z - a.p.z) < 16,
            )
          ) {
            const c = color(
              [0xffb522, 0xfdebd1, 0xda678a, 0xab86ff][Math.floor(r() * 4)],
            )
            const ht = 0.4 + 0.36 * r()
            place(
              5,
              x,
              y + ht * 0.46,
              z,
              0.019,
              ht * 0.59,
              0.019,
              0,
              color(0x527b23),
            )
            for (let l = 0; l < 5; l++)
              place(
                5,
                x + 0.077 * Math.cos(l * 1.257),
                y + ht,
                z + 0.077 * Math.sin(l * 1.257),
                0.071,
                0.05,
                0.071,
                l * 0.08,
                c,
              )
            place(
              5,
              x,
              y + ht + 0.04,
              z,
              0.055,
              0.048,
              0.055,
              0,
              color(0xffbb1f),
            )
          }
          place(
            4,
            x,
            y + 0.155,
            z,
            0.44,
            0.23 + r() * 0.56,
            0.44,
            r() * 0.65,
            lo.clone().lerp(hi, 0.27 + r() * 0.73),
          )
        }
    }
    g.userData.wetVegetation = lists[1]
      .concat(lists[4])
      .some(
        ([m]) =>
          h(m.elements[12], m.elements[14]) <=
          land.sea(m.elements[12], m.elements[14]) + 2.7,
      )
    g.userData.plantCount = lists[1].length + lists[4].length
    lists.forEach((L, t) => {
      if (!L.length) return
      let a = new T.InstancedMesh(
        t === 0 && n >= 32
          ? stoneGeo
          : [rock, stem, crown, shard, blade, petal, treasure][t],
        t === 0 && n >= 32 ? stoneMat : materials[t],
        L.length,
      )
      L.forEach(([m, c], k) => {
        a.setMatrixAt(k, m)
        if (c)
          a.setColorAt(
            k,
            t === 0 && n >= 32
              ? c.clone().multiplyScalar(1.5).addScalar(0.57)
              : c,
          )
      })
      a.castShadow = n >= 32 && t !== 4
      a.receiveShadow = true
      g.add(a)
    })
    if (n >= 16) {
      for (const f of finds) {
        const x = f.p.x + 5,
          z = f.p.z + 3,
          id = 'seam/' + f.key
        if (
          Math.round(x / 64) !== i ||
          Math.round(z / 64) !== j ||
          s.harvest[id]
        )
          continue
        const y = h(x, z),
          material = f.water && land.sea(x,z)-y>60
            ? 'pearl'
            : b.name === 'Mars' || b.kind === 'moon'
              ? 'alloy'
              : 'crystal'
        const seam = new T.Mesh(
          stoneGeo,
          new T.MeshStandardMaterial({
            color:
              material === 'pearl'
                ? 0x79d6dc
                : material === 'alloy'
                  ? 0xbd6842
                  : 0x46b095,
            roughness: 0.4,
            metalness: 0.23,
            map: surfaceMap(stoneKey),
            emissive: material === 'alloy' ? 0x481906 : 0x083439,
          }),
        )
        seam.position.set(x, y, z)
        seam.scale.set(1.6, 1.4, 1.6)
        g.add(seam)
        g.userData.nodes.push({ id, material, pos: V(x, y + 0.48, z), size: 1 })
      }
    }
    if (life && n >= 32) plants(g, land, r, i, j, n)
    g.userData.n = n
    const old = chunks.get(i + ',' + j)
    if (old) {
      group.remove(old)

      old.children.forEach((o) => {
        if (o.isInstancedMesh) o.dispose()
        else if (o.material) o.material.dispose()
      })
    }
    chunks.set(i + ',' + j, g)
    group.add(g)
  }
  let last = '',
    queue = [], lastFill = -Infinity
  function stream(pos, force = false, vel = null) {
    refreshGrid(pos, vel)
    let x = Math.round(pos.x / 64),
      z = Math.round(pos.z / 64),
      R = [4, 5, 6, 7][q]
    if (!force && last === x + ',' + z) {
      if (queue.length || !resources.length) fill()
      return
    }
    last = x + ',' + z
    let pending = new Map()
    for (let i = x - R; i <= x + R; i++)
      for (let j = z - R; j <= z + R; j++) {
        let d = Math.max(Math.abs(i - x), Math.abs(j - z)),
          k = i + ',' + j,
          n = d <= 1 ? (q ? 48 : 24) : d <= 2 ? (q ? 16 : 8) : 8
        if (
          (force &&
            chunks.get(k)?.userData.nodes.some((node) => s.harvest[node.id])) ||
          chunks.get(k)?.userData.n !== n
        )
          pending.set(k, [i, j, n])
      }
    resources = []
    for (let [k, g] of chunks) {
      let [a, c] = k.split(',').map(Number)
      if (Math.abs(a - x) > R + 2 || Math.abs(c - z) > R + 2) {
        group.remove(g)

        g.children.forEach((o) => {
          if (o.isInstancedMesh) o.dispose()
          else if (o.material) o.material.dispose()
        })
        chunks.delete(k)
      }
    }
    const vx = clamp((vel?.x || 0) / 54, -2, 2),
      vz = clamp((vel?.z || 0) / 54, -2, 2)
    const distance = ([a, b]) => (a - x) ** 2 + (b - z) ** 2
    const priority = (task) =>
      distance(task) <= 1
        ? distance(task)
        : 2 + (task[0] - x - vx) ** 2 + (task[1] - z - vz) ** 2
    queue = [...pending.values()].sort((a, b) => priority(a) - priority(b))
    horizon.value.set(x * 64, z * 64)
    edgeRange.value = (R - 0.4) * 64
    while (queue.length && distance(queue[0]) === 0)
      tile(...queue.shift())
    fill()
  }
  function fill() {
    if(!queue.length && resources.length)return
    const start = performance.now(),
      deadline = start + 2.5
    if (start-lastFill < 13) return
    lastFill=start
    do {
      const task = queue.shift()
      if (task) tile(...task)
    } while (queue.length && performance.now() < deadline)
    stats.maxFillMs = Math.max(stats.maxFillMs, performance.now() - start)
    resources = []
    for (let g of chunks.values())
      for (let node of g.userData.nodes)
        if (!s.harvest[node.id]) resources.push(node)
  }
  let water
  const waterAt = (x, z) => land.water(x, z, s.time, weather.wind)
  if (land.liquid) {
    const n = [48, 80, 110, 148][q],
      geo = new T.PlaneGeometry(1, 1, n, n)
    geo.rotateX(-Math.PI / 2)
    geo.setAttribute(
      'color',
      new T.BufferAttribute(new Float32Array((n + 1) ** 2 * 3), 3),
    )
    water = new T.Mesh(
      geo,
      new T.MeshPhongMaterial({
        vertexColors: true,
        emissive: b.type === 4 ? 0x9c1603 : 0x01131b,
        shininess: 125,
        transparent: true,
        opacity: b.type === 2 ? 0.96 : 0.94,
        side: T.DoubleSide,
        depthWrite: false,
      }),
    )
    water.frustumCulled = false
    water.renderOrder = 3
    const deep = color(b.type === 4 ? 0xef4807 : 0x035776),
      shore = color(0x37beae),
      foam = color(0xc6f8f8)
    const coord = (i) => {
      let a = (i / n - 0.5) * 2
      return a * 21 + a ** 3 * 137 + a ** 11 * 13000
    }
    const axis = Array.from({ length: n + 1 }, (_, i) => coord(i)),
      col = deep.clone()
    let last = '', lastWater = -1e9,
      floor = [],
      solid = []
    water.update = (pos, t) => {
      if(t-lastWater < 0.075 && last) return
      lastWater=t
      const p = geo.attributes.position,
        c = geo.attributes.color
      const stride = pos.y > 60 ? 18 : 4,
        ox = stride * Math.round(pos.x / stride),
        oz = stride * Math.round(pos.z / stride),
        stamp = ox + ',' + oz
      for (let i = 0, j = 0; i <= n; i++)
        for (let k = 0; k <= n; k++, j++) {
          const x = ox + axis[k],
            z = oz + axis[i]
          if (last !== stamp) {
            floor[j] = h(x, z)
            solid[j] = land.frozen(x, z)
          }
          const y = land.water(x, z, t, weather.wind, floor[j]),
            depth = y - floor[j]
          p.setXYZ(j, x, y, z)
          col.copy(deep)
          if (solid[j]) col.copy(foam)
          else if (b.type !== 4)
            col
              .lerp(shore, clamp(1 - depth / 9))
              .lerp(
                foam,
                clamp(1 - Math.abs(depth - 0.08) * 2) +
                  0.26 * clamp(y - land.sea(x, z) - 0.5),
              )
          c.setXYZ(j, col.r, col.g, col.b)
        }
      last = stamp
      p.needsUpdate = c.needsUpdate = true
      geo.computeVertexNormals()
    }
    water.material.onBeforeCompile = (shader) => {
      shader.uniforms.sunDir = u.sun
      shader.uniforms.localDay = u.day
      shader.uniforms.localMist = u.mist
      shader.uniforms.ripple = { value: map }
      shader.uniforms.seaLevelLocal = { value: land.sea(0, 0) }
      shader.uniforms.clock = u.time
      shader.vertexShader =
        'varying vec3 shore;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\nshore=position;',
        )
      shader.fragmentShader =
        'uniform vec3 sunDir,localMist;uniform float localDay;varying vec3 shore;uniform float seaLevelLocal,clock;uniform sampler2D ripple;\n' +
        shader.fragmentShader.replace(
          '#include <normal_fragment_maps>',
          `#include <normal_fragment_maps>
      vec2 a=texture2D(ripple,shore.xz*.082+clock*.024).gb;
      vec2 b=texture2D(ripple,shore.zx*.134-clock*.009).gb;
      normal=normalize(normal+vec3(a+b-1.,0.)*.41);
      float sparkle=pow(max(0.,dot(normalize(vec3(-.24,.55,.78)),normal)),18.);
      diffuseColor.rgb+=vec3(.38,.47,.56)*sparkle;
      vec3 nw=normalize(vec3(a.x+b.y-.92,.95,a.y+b.x-1.));
      float refl=dot(reflect(normalize(shore-cameraPosition),nw),normalize(vec3(-.32,.62,-.8)));
      diffuseColor.rgb+=vec3(.95,.88,.7)*pow(max(0.,refl),55.)*.73;
      float breaker=smoothstep(.54,1.6,shore.y-seaLevelLocal);
      diffuseColor.rgb+=vec3(.37,.54,.63)*breaker*smoothstep(.36,.71,a.x*.66+b.x*.34);
      float edge=pow(1.-abs(normalize(cameraPosition-shore).y),3.);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.4,.58,.76),edge*.58);
      diffuseColor.rgb+=vec3(.42,.62,.68)*smoothstep(.58,.82,.5*(a.x+b.y)+.07*sin(shore.y*5.));
      diffuseColor.rgb+=(a.x+b.x-.96)*.056;
      vec3 dirW=normalize(shore-cameraPosition);
      vec2 cW=texture2D(ripple,shore.xz*.019+clock*.004).gb;
      vec3 normalW=normalize(vec3((cW.x-.5)*.32+(a.x+b.y-1.)*.16,1.,(cW.y-.5)*.32+(a.y+b.x-1.)*.17));
      vec3 reflection=reflect(dirW,normalW);
      float fresnel=.024+.876*pow(1.-abs(dot(dirW,normalW)),4.);
      vec3 env=mix(localMist,vec3(.12,.32,.54)*localDay,smoothstep(.05,.76,reflection.y));
      float path=pow(max(0.,dot(reflection,sunDir)),134.);
      if(cameraPosition.y>shore.y){
        diffuseColor.rgb=mix(diffuseColor.rgb*.77,env,fresnel*.73)+path*vec3(1.4,1.17,.73);
        diffuseColor.rgb+=vec3(.65,.85,.84)*smoothstep(.54,.76,cW.g*.6+a.r*.4)*breaker;
      }`,
        )
    }
    group.add(water)
  }
  let site = V(-70, h(-70, 18), 18),
    ruin = new T.Group()
  for (let i = 0; i < 96 && !land.dry(site.x, site.z, 5); i++) {
    site.x = 70 * Math.sin(i * 2.4) * (1 + i / 12)
    site.z = 70 * Math.cos(i * 2.4) * (1 + i / 12)
    site.y = h(site.x, site.z)
  }
  const hasSite = hasVault(b) && land.dry(site.x, site.z, 5)
  if (!hasSite) site.y = -1e7
  ruin.position.copy(site)
  ruin.visible = hasSite
  group.add(ruin)
  let black = weathered(mat(0x384056)),
    metal = weathered(mat(0x93969d)),
    lamp = mat(0x8dfbee, true)
  for (let i of hasSite ? [-1, 1] : []) {
    structures.push({
      x: site.x + i * 3.7,
      z: site.z,
      r: 1.34,
      low: site.y - 1,
      h: site.y + 10,
    })
    let tower = box(ruin, black, 3.7 * i, 4, 0, 1.7, 10, 2.4)
    tower.rotation.z = -i * 0.14
    tower.castShadow = true
    let strip = box(ruin, lamp, 3.7 * i, 4, 1.21, 0.105, 8.5, 0.1)
    strip.rotation.z = -i * 0.14
    for (let j = 0; j < 12; j++) {
      let y = 0.48 + j * 0.732,
        x = i * (3.16 + y * 0.14)
      box(ruin, metal, x + i * 0.51, y, 1.24, 0.32, 0.52, 0.12).rotation.z =
        -i * 0.14
      box(ruin, lamp, x - i * 0.47, y, 1.212, 0.18, 0.042, 0.035)
    }
    for (let j = 0; j < 5; j++)
      box(
        ruin,
        metal,
        i * (3.1 + j * 0.28),
        j * 2.06,
        0.02,
        2,
        0.21,
        2.67,
      ).castShadow = true
  }
  for (let j = 0; j < 3; j++)
    box(
      ruin,
      metal,
      0,
      -0.39 + j * 0.38,
      0,
      10 - j * 1.5,
      0.42,
      7 - j * 1.4,
    ).receiveShadow = true
  let relic = new T.Mesh(
    new T.TorusKnotGeometry(0.89, 0.12, 96, 10, 2, 3),
    new T.MeshStandardMaterial({
      color: 0xffb951,
      emissive: 0xd2590b,
      roughness: 0.22,
      flatShading: true,
    }),
  )
  relic.scale.y = 1.12
  relic.add(glow(0xff9149, 7, 0.78))
  ruin.add(relic)
  for (let j = 0; j < 3; j++) {
    let o = new T.Mesh(
      new T.TorusGeometry(2.52 + j * 0.11, 0.032, 6, 80),
      j === 2 ? metal : black,
    )
    o.position.y = 3.84
    ruin.add(o)
  }
  let hoop = new T.Mesh(new T.TorusGeometry(2.4, 0.086, 8, 64), lamp)
  hoop.position.y = 3.84
  ruin.add(hoop)
  function build(x, z, advanced = true, saved = false, base = null) {
    if (!saved && !land.dry(x, z, 4)) return
    if (base) {
      const wall = (dx, dz, rx, rz) =>
        structures.push({
          x: x + dx,
          z: z + dz,
          r: 0.045,
          box: [rx, rz],
          h: h(x, z) + 3.28,
          low: h(x, z) - 1,
        })
      wall(0, -2.5, 3.2, 0.11)
      for (const side of [-1, 1]) {
        wall(side * 3.1, 0, 0.11, 2.5)
        wall(side * 2.04, 2.5, 1.1, 0.11)
      }
      wall(0, -1.97, 2.7, 0.44)
      structures.push({
        x,
        z,
        r: 0.04,
        box: [3.24, 2.65],
        low: h(x, z) + 2.72,
        h: h(x, z) + 3.36,
      })
    } else
      structures.push({
        x,
        z,
        r: 0.04,
        box: [3.24, 2.65],
        low: h(x, z) - 1,
        h: h(x, z) + 3.3,
      })
    let g = new T.Group()
    group.add(g)
    g.position.set(x, h(x, z), z)
    g.userData.raised = saved ? s.time - 2 : s.time
    const stripe = mat(0xd87637)
    for (const side of [-1, 1]) {
      box(g, stripe, side * 2.84, 1.1, 2.53, 0.18, 2.4, 0.13)
      box(g, black, side * 2.92, 0.22, 0, 0.6, 0.45, 5.7)
    }
    if (base?.power) {
      const cells = mat(0x143660)
      for (let j = 0; j < 2; j++) {
        const a = box(g, cells, -1.53, 3.64, j * 1.94 - 1.1, 3.12, 0.11, 1.81)
        a.rotation.x = -0.22
        for (let k = -2; k <= 2; k++)
          box(
            g,
            metal,
            -1.53 + k * 0.57,
            3.72,
            j * 1.94 - 1.1,
            0.045,
            0.04,
            1.8,
          ).rotation.x = -0.22
      }
      box(g, lamp, -1.4, 2.5, 2.57, 1.42, 0.13, 0.12)
    }
    if (base?.lab) {
      const radome = new T.Mesh(new T.SphereGeometry(1.01, 24, 14), lamp)
      radome.position.set(1.6, 3.42, -0.91)
      g.add(radome)
      box(g, black, 1.53, 3.28, -0.91, 2.4, 0.45, 2.4)
    }
    if (base) {
      const lit = base.power ? lamp : stripe
      for (const side of [-1, 1]) {
        box(g, metal, side * 3.1, 1.27, 0, 0.22, 2.86, 5.04).castShadow = true
        box(g, metal, side * 2.04, 1.27, 2.5, 2.19, 2.86, 0.18).castShadow =
          true
        box(g, lit, side * 0.99, 1.18, 2.61, 0.062, 2.49, 0.05)
        box(g, black, side * 1.84, 1.23, 2.61, 1.1, 0.96, 0.05)
        for (let i = 0; i < 6; i++)
          box(g, metal, side * 1.84, 0.91 + i * 0.13, 2.65, 1.03, 0.045, 0.08)
        box(g, lit, side * 2.51, 2.62, 0, 0.14, 0.09, 4.12)
      }
      box(g, metal, 0, 1.27, -2.5, 6.4, 2.86, 0.2)
      box(g, black, 0, 0.48, -1.97, 5.4, 1, 0.94)
      box(g, metal, 0, 1, -1.97, 5.55, 0.08, 1.03)
      box(g, black, 0, 2.51, 2.49, 2, 0.36, 0.22)
      box(g, black, 0, 0.01, 0, 6.13, 0.09, 5.28)
      if (base.lab) {
        for (let j = -4; j <= 4; j++)
          box(
            g,
            lit,
            2 + j * 0.145,
            1.29,
            -1.8,
            0.088,
            0.32 + 0.13 * Math.sin(j),
            0.08,
          )
        box(g, metal, -1.76, 1.37, -1.77, 1.05, 0.7, 0.62)
      }
      for (let i = -1; i <= 1; i++) {
        box(g, black, i * 1.46, 1.84, -2.34, 1.37, 0.85, 0.11)
        for (let j = 0; j < 5; j++)
          box(
            g,
            lit,
            i * 1.46 - 0.24,
            1.59 + 0.12 * j,
            -2.27,
            0.51 + 0.28 * Math.cos(i + j * 6.8),
            0.039,
            0.016,
          )
      }
      box(g, metal, 0, 2.91, 0, 6.6, 0.49, 5.25).castShadow = true
      return
    }
    box(g, metal, 0, 0.66, 0, 6.4, 2.2, 5).castShadow = true
    box(g, black, 0, 2.12, 0, 6, 0.87, 4.8)
    box(g, advanced ? lamp : metal, 0, 2.12, 2.42, 5.4, 0.46, 0.04)
    box(g, metal, 0, 2.9, 0, 6.6, 0.6, 5.2)
    box(g, black, -1.4, 1, 2.54, 1.4, 2.45, 0.2)
    if (advanced) {
      box(g, metal, 1, 4.55, 0, 0.17, 3, 0.17)
      box(g, lamp, 1, 6.2, 0, 0.24, 0.3, 0.24)
    }
  }
  for (let a of s.build)
    if (a.key === b.seed && a.patch === s.anchor.key)
      build(a.x, a.z, true, true, a)
  for (let i = 0; i < (settled(b) ? (b.earth ? 5 : 2) : 0); i++)
    build(27 + rand() * 44, -46 + rand() * 30, !!b.civ && b.civ.tech > 2)
  let buoy = null,
    recorder = null
  if (b.surge) {
    buoy = new T.Group()
    group.add(buoy)
    recorder = buoy.position
    recorder.set(26, waterAt(26, -160) + 1.4, -160)
    const casing = mat(0xf3a445)
    for (let k = 0; k < 3; k++)
      box(
        buoy,
        k === 1 ? metal : casing,
        0,
        k * 0.46,
        0,
        3.4 - k * 0.7,
        0.45,
        2.5 - k * 0.5,
      )
    box(buoy, black, 0, 2, 0, 0.18, 5, 0.18)
    box(buoy, lamp, 0, 4.6, 0, 0.46, 0.6, 0.46)
    const beam = glow(0xffbb66, 12, 0.96)
    beam.position.y = 4.6
    buoy.add(beam)
  }
  const ghost = new T.Group()
  const guide = new T.MeshBasicMaterial({
    transparent: true,
    color: 0x8bffe3,
    opacity: 0.37,
    depthWrite: false,
  })
  for (const side of [-1, 1]) {
    box(ghost, guide, 3.2 * side, 0.17, 0, 0.09, 0.24, 5.3)
    box(ghost, guide, 0, 0.17, 2.6 * side, 6.4, 0.24, 0.09)
    for (const back of [-1, 1])
      box(ghost, guide, 3.2 * side, 1.6, 2.6 * back, 0.07, 3.2, 0.07)
  }
  box(ghost, guide, 0, 3.1, 0, 6.45, 0.24, 5.25)
  ghost.visible = false
  group.add(ghost)
  const wild = habitats(group, b, land, s, rock, structures)
  const kit = fieldkit(group)
  const lifeFrame = groundLife(
    group,
    b,
    s,
    land,
    structures,
    hasSite && b.earth ? site : null,
  )
  lifeFrame(s.time,V(0,0,0))
  const finds = samples(group, b, s, land, structures)
  const post = fieldPost(group, b, land, finds, s)
  if (post)
    structures.push({
      x: post.focus.x,
      z: post.focus.z,
      h: post.focus.y + 1.2,
      low: post.focus.y - 4,
      r: 1.35,
    })
  const roofs = structures.filter((o) => o.box && o.box[0] > 5)
  let flock = []
  if (life)
    for (let j = 0; j < 9; j++) {
      let g = new T.Group()
      group.add(g)
      flock.push(g)
      let body = new T.Mesh(rock, black)
      body.scale.set(0.28, 0.18, 1.15)
      g.add(body)
      for (let i of [-1, 1]) {
        let wing = new T.Mesh(shard, black)
        wing.scale.set(1.41, 0.093, 0.68)
        wing.position.x = i
        g.add(wing)
      }
    }
  let dust = new T.BufferGeometry()
  dust.setAttribute(
    'position',
    new T.Float32BufferAttribute(
      Array.from({ length: 1800 }, () => rand() * 48 - 24),
      3,
    ),
  )
  let motes = new T.Points(
    dust,
    new T.PointsMaterial({
      size: 0.045,
      color: 0xffe3b8,
      transparent: true,
      opacity: 0.73,
    }),
  )
  group.add(motes)
  function frame(pos, t, aim = null) {
    for (let o of group.children)
      if (o.userData.raised != null)
        o.scale.y = clamp((t - o.userData.raised) * 1.6, 0.04, 1)
    stream(pos)
    if (buoy) {
      recorder.y =
        Math.max(h(recorder.x, recorder.z), waterAt(recorder.x, recorder.z)) +
        0.21
      buoy.rotation.z = 0.14 * Math.sin(t)
      buoy.rotation.x = 0.13 * Math.cos(0.7 * t)
    }
    lifeFrame(t, pos)
    let angle =
        (b.period ? (t * tau) / b.period : 0) + (s.anchor.sunAngle ?? 0.33),
      day = clamp(Math.sin(angle) * 1.38 + 0.23, 0.035, 1),
      dir = V(-0.55, Math.sin(angle), -Math.cos(angle)).normalize()
    if (well) {
      dir = well(pos, t)
      day = 0.12 + 0.3 * clamp(dir.y + 0.1)
    }
    u.deckHeight.value = pos.y
    u.originXZ.value.set(pos.x, pos.z)
    u.time.value = t
    let front = Math.pow(Math.max(0, Math.sin(t * 0.047 + b.phase)), 3)
    u.aurora.value = s.encounters?.live?.id === 'aurora' ? 1.42 : 0

    if (!b.atmo) {
      day = 0.006
      dome.visible = true
      motes.visible = false
    }
    u.day.value = day
    u.sun.value.copy(dir)
    if (parent) {
      const rel = b.host.p
        .clone()
        .sub(b.p)
        .applyQuaternion(localAxes)
        .addScaledVector(V(0, 1, 0), -b.radius)
        .addScaledVector(pos, -0.001)
      const distance = rel.length()
      parent.position.copy(pos).addScaledVector(rel, 3500 / distance)
      parent.scale.setScalar((3500 * b.host.radius) / distance)
      parent.material.uniforms.t.value = t
      parent.material.uniforms.sun.value.copy(dir)
      parent.visible = rel.y > -b.host.radius
    }
    if (fountain) {
      const e = s.encounters?.live
      fountain.visible = e?.id === 'eruption' && !!e.point
      if (fountain.visible) {
        const d = new T.Object3D()
        for (let j = 0; j < fountain.count; j++) {
          const age = (t * 0.51 + j * 0.618) % 1,
            r = (18 + 25 * Math.sin(j * 821)) * age
          d.position
            .fromArray(e.point)
            .add(
              V(
                Math.sin(j * 71) * r,
                4 * age * (1 - age) * (16 + 35 * Math.abs(Math.sin(j))),
                Math.cos(j * 71) * r,
              ),
            )
          d.scale.setScalar(1.53 - age)
          d.updateMatrix()
          fountain.setMatrixAt(j, d.matrix)
        }
        fountain.instanceMatrix.needsUpdate = true
      }
    }
    u.mist.value
      .copy(color(0x172035))
      .lerp(color(b.type === 4 ? 0xf58b69 : 0xf6b18a), clamp(day * 1.8))
      .lerp(color(0xb0d4e9), clamp(day - 0.5) * 1.87)
    if (!b.earth) {
      u.mist.value
        .copy(hi)
        .lerp(u.tint.value, 0.44)
        .multiplyScalar(0.24 + 0.68 * day)
      if (b.type === 4) u.mist.value.lerp(color(0xee7138), 0.28)
    }
    if (well) u.mist.value.set(0x976d5d).multiplyScalar(0.48)
    group.fog.color.copy(u.mist.value)
    group.fog.density =
      (q ? 0.00023 : 0.00032) + 0.00007 * clamp(Math.sin(t * 0.017 + b.phase))
    if (b.atmo && b.type === 8) {
      group.fog.color.lerp(color(0xc1946d), front * 0.7)
      group.fog.density += 0.00024 * front
      u.mist.value.copy(group.fog.color)
    }
    if (!b.atmo) {
      group.fog.density = 0.0004
      group.fog.color.set(0x211d23)
    }
    if (b.atmo) {
      const blend = clamp(Math.max(0, pos.y - 10) / 230)
      group.fog.density = group.fog.density * (1 - blend) + blend * 0.00017
    }
    sun.intensity = b.atmo ? day * 4.25 : 3.12
    ambient.intensity = 1.04 + day * 0.86
    if (!b.atmo) dir.y = Math.max(0.38, dir.y)
    sun.position.copy(pos).addScaledVector(dir, 90)
    sun.target.position.copy(pos)
    dome.position.copy(pos)
    weather = climate(b, ...land.chart(pos.x, pos.z), t)
    water?.update(pos, t)
    swimmers?.(pos, t, land)
    let wet = clamp((waterAt(pos.x, pos.z) - pos.y + 0.27) * 2)
    if (b.type === 4) wet = 0
    const depth = Math.max(0, waterAt(pos.x, pos.z) - pos.y)
    group.fog.density += weather.storm * 0.00055 + weather.extreme * (b.type===8 ? 0.013 : 0.005)
    group.fog.color.lerp(
      color(b.type === 8 ? (weather.extreme>.3 ? 0xb45e33 : 0xbb9677) : 0x586578),
      Math.min(0.94,weather.storm * 0.55 + weather.extreme*.5),
    )
    sun.intensity *= 1 - weather.storm * 0.7
    ambient.intensity += weather.flash * 3
    u.day.value *= 1 - weather.storm * 0.55
    u.mist.value.lerp(group.fog.color, weather.storm * 0.7)
    if (wet) {
      group.fog.color.lerp(
        color(0x086e83).multiplyScalar(0.04 + 0.96 * Math.exp(-depth * 0.018)),
        wet,
      )
      group.fog.density = (1-wet)*group.fog.density + wet*(s.diveLight ? 0.0036+Math.min(.005,depth*.000035) : 0.0045+Math.min(.024,Math.max(0,depth-22)*.00029))
      ambient.intensity *= 1 - wet * (0.78 - 0.66 * Math.exp(-depth * 0.014))
      if(s.diveLight) ambient.intensity=Math.max(ambient.intensity,.86)
      sun.intensity *= 1 - wet * (1 - 0.45 * Math.exp(-depth * 0.09))
    }
    headlight.position.copy(pos)
    headlight.target.position.copy(pos).addScaledVector(aim || V(0,-0.2,-1),30)
    headlight.intensity = (wet>.5 || land.cave(pos.x,pos.z)) ? (s.diveLight ? 850 : 95) : 0
    headlight.distance=s.diveLight ? 115 : 25
    if(water) water.material.opacity = wet>.5 ? .23 : b.type===2 ? .96 : .88
    dome.visible = wet < 0.5
    group.background = wet >= 0.5 ? group.fog.color : null
    if (parent && wet >= 0.5) parent.visible = false
    wild.step(pos, t)
    relic.position.y = 3.84 + Math.sin(t * 1.7) * 0.25
    relic.rotation.y = t
    relic.visible = !s.sites[b.seed]
    hoop.rotation.z = t
    flock.forEach((g, j) => {
      let a = t * 0.19 + j * 0.36
      g.visible = wet < 0.5
      g.position.set(
        Math.sin(a) * 31 - j * 2,
        14 + Math.sin(a * 3) * 4 + j,
        -33 + Math.cos(a) * 23,
      )
      g.rotation.y = a - 1.57
      for (let i of [1, 2])
        g.children[i].rotation.z =
          (i === 1 ? -1 : 1) * 0.42 * Math.sin(t * 4 + j)
    })
    motes.position.copy(pos)
    motes.rotation.y = t * 0.036
    motes.visible = !!(wet || b.atmo)
    motes.material.opacity = wet ? 0.20 : 0.03 + weather.storm * 0.56 + weather.extreme*.34
    motes.material.size = wet ? .035 : .035 + weather.extreme*.115
    if (weather.storm > 0.04 || wet) {
      let rain = !wet && weather.rain > 0.15,
        p = dust.attributes.position
      motes.material.color.set(rain ? 0xc0f3ff : 0x66ecfb)
      motes.material.size = wet
        ? 0.025
        : weather.name === 'Hail'
          ? 0.135
          : 0.046
      for (let i = 0; i < p.count; i++) {
        const v = ((i * 311.27 + t * (rain ? 12 : 7)) % 48) - 24
        p.setY(i, rain ? -v : ((i * 53.28 + t * (wet ? 0.21 : 0.3)) % 48) - 24)
        p.setX(
          i,
          ((i * 141.18 + t * (wet ? 0.33 : weather.wind * 0.43)) % 48) - 24,
        )
      }
      p.needsUpdate = true
    }
  }
  return {
    group,
    stats,
    wild,
    recorder,
    ghost,
    guide,
    wellDirection: well
      ? () => b.p.clone().normalize().negate().applyQuaternion(localAxes)
      : null,
    get backlog() {
      return queue.length
    },
    dispose() {
      worker?.terminate()
    },
    frame,
    site,
    hasSite,
    samples: finds,
    post,
    resident: lifeFrame.resident,
    contact: lifeFrame.contact,
    build,
    stream,
    sun,
    height: h,
    land,
    kit,
    vent: wild.vent,
    caveMouth: wild.caveMouth,
    deepSpot: wild.deepSpot,
    water: waterAt,
    chart: land.chart,
    dry: land.dry,
    ice: land.frozen,
    sea: land.sea,
    climate: (x, z, t) => (weather = climate(b, ...land.chart(x, z), t)),
    obstacles(pos) {
      let out = structures.slice(),
        x = Math.round(pos.x / 64),
        z = Math.round(pos.z / 64)
      for (let i = x - 1; i <= x + 1; i++)
        for (let j = z - 1; j <= z + 1; j++) {
          let c = chunks.get(i + ',' + j)
          if (c) out.push(...c.userData.colliders)
        }
      return out
    },
    get wetVegetation() {
      return [...chunks.values()].some((g) => g.userData.wetVegetation)
    },
    get plantCount() {
      return [...chunks.values()].reduce((v, g) => v + g.userData.plantCount, 0)
    },
    get resources() {
      return resources
    },
  }
}
