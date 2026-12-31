import { recipe, rarePart, FIT_COST } from './economy'
import { menuGuide } from './tutorial'
import { driveEligible, task } from './dispatch'
import * as T from 'three'
import { hardware } from './hardware'
const catalog = [
  [
    'Pulse drive',
    'craft:drive',
    0,
    '4 metal + 2 data',
    'Installed travel ranges and manual thrust',
    'drive',
    22,
  ],
  [
    'Field extractor',
    'craft:laser',
    1,
    '3 metal + 2 crystal',
    'Extraction rate',
    'laser',
    25,
  ],
  [
    'Exosuit actuator',
    'craft:suit',
    2,
    '2 crystal + 1 data',
    'Walking speed',
    'suit',
    13,
  ],
  [
    'Survey antenna',
    'tech:scanner',
    4,
    '3 data',
    'R • resolves faint traces at 330 m',
    'surveyBoost',
  ],
  [
    'Storm mesh',
    'tech:mesh',
    3,
    '5 data',
    'Dampens violent weather exposure',
    'stabilizerMesh',
  ],
  [
    'Pressure hull',
    'fit:bulkhead',
    2,
    '110 CR',
    'Dive tolerance 36 → 95 bar • acid resistance',
    'bulkhead',
  ],
  [
    'Radiator bank',
    'fit:radiators',
    3,
    '140 CR',
    'Cuts heat intake by 66%',
    'radiators',
  ],
  [
    'Spectral optics',
    'optics',
    4,
    '90 CR',
    '1 • isolate signals in dense plasma',
    'visor',
  ],
  [
    'Gust stabilizers',
    'dampers',
    1,
    '120 CR',
    'Reduce lateral drift in extreme winds',
    'stabilizer',
  ],
  ['Abyss lamp','fit:light',4,'44 CR','High-output dive and cave illumination • extended underwater visibility','diveLight'],
]
let stage,
  eye,
  studio,
  selected = [0, 7],
  cache = [],
  posters = []
function renderUnit(i, spin) {
  if (!studio) {
    studio = new T.WebGLRenderer({
      alpha: true,
      antialias: true,
      preserveDrawingBuffer: true,
    })
    studio.setSize(560, 360)
    stage = new T.Scene()
    eye = new T.PerspectiveCamera(32, 560 / 360, 0.01, 100)
    eye.position.set(0, 0.35, 3.9)
    eye.lookAt(0, 0, 0)
    const a = new T.DirectionalLight(0xffedde, 3),
      b = new T.DirectionalLight(0x67d4ff, 5)
    a.position.set(4, 5, 2)
    b.position.set(-1, 2, -3)
    stage.add(a, b, new T.HemisphereLight(0xc9e8ff, 0x6b7796, 1.5))
  }
  if (!cache[i]) {
    const [, , , price] = catalog[i],
      g = new T.Group()
    for (let k = 0; k < ([5, 6, 8].includes(i) ? 2 : 1); k++) {
      const m = hardware('Kit' + catalog[i][2], i % 4)
      if (i === 5 || i === 8) m.position.x = k ? 0.28 : -0.28
      if (i === 6) {
        m.position.y = k ? 0.42 : -0.42
        m.rotation.z = k * Math.PI
      }
      if (i === 7) m.rotation.x = Math.PI / 2
      g.add(m)
    }
    const box = new T.Box3().setFromObject(g)
    g.position.sub(box.getCenter(new T.Vector3()))
    const root = (cache[i] = new T.Group())
    root.add(g)
    root.scale.setScalar(1.84 / box.getSize(new T.Vector3()).length())
  }
  const unit = cache[i]
  unit.rotation.set(0.27, spin, -0.72)
  stage.add(unit)
  studio.render(stage, eye)
  stage.remove(unit)
  return studio.domElement
}
export function outfitter(el, s, trade) {
  const mode = +trade,
    first = trade ? 7 : 0,
    last = trade ? 9 : 10
  const wrap = document.createElement('section')
  wrap.className = 'hangar'
  const grid = document.createElement('div'),
    preview = document.createElement('div'),
    panel = document.createElement('div')
  preview.className = 'turntable'
  grid.className = 'catalogue'
  panel.className = 'specs'
  wrap.append(grid, preview, panel)
  el.querySelector('.money').after(wrap)
  function select(i) {
    selected[mode] = i
    const [name, cmd, , price, info, field, increment] = catalog[i]
    const tier = increment ? s.up[field] : +!!s[field],
      cap = increment ? 3 : 1
    const locked=field==='drive' && tier>=driveEligible(s) && tier<3
    const requirements=increment?recipe(s,field):field==='surveyBoost'?{data:3,credits:FIT_COST[field]}:field==='stabilizerMesh'?{data:5,credits:FIT_COST[field]}:{credits:FIT_COST[field==='diveLight'?'light':field]||0}
    const online=(i===7||i===8)?!!s.runtime.market:!!s.runtime.workshop
    const enough=Object.entries(requirements).every(([k,v])=>s.cargo[k]>=v)
    let spin = -0.52
    preview.replaceChildren(renderUnit(i, spin))
    for(const item of grid.children)item.classList.toggle('chosen',+item.dataset.unit===i)
    panel.innerHTML =
      '<small>SKYLARK   /   UNIT 0' +
      (i + 1) +
      '</small><h2>' +
      name +
      '</h2><p>' +
      info +
      (increment
        ? '  ·  ' +
          (100 + increment * tier) +
          '%' +
          (tier < 3 ? ' → ' + (100 + increment * (tier + 1)) + '%' : '')
        : '') +
      '</p><div class="tier">' +
      Array.from(
        { length: cap },
        (_, k) => '<i class="' + (k < tier ? 'fitted' : '') + '"></i>',
      ).join('') +
      '</div><p>' +
      (tier === cap
        ? 'Fully equipped'
        : Object.entries(requirements).map(([k,v])=>'<span class="requirement '+(s.cargo[k]>=v?'ready':'missing')+'">'+holdIcon(k)+k+' '+s.cargo[k]+' / '+v+'</span>').join('')) +
      '</p><button class="primary" data-act="' +
      cmd +
      '" ' +
      (tier === cap || locked || !online || !enough ? 'disabled' : '') +
      '>' +
      (tier === cap
        ? 'Installed'
        : locked ? 'Research not yet available' : !online?'Workshop offline':!enough?'Missing materials':increment
          ? 'Fit tier ' + (tier + 1)
          : 'Install module') +
      '</button>'
    preview.onpointerdown = (e) => preview.setPointerCapture(e.pointerId)
    preview.onpointermove = (e) => {
      if (preview.hasPointerCapture(e.pointerId))
        renderUnit(i, (spin += e.movementX * 0.016))
    }
  }
  for (let i = first; i < last; i++) {
    if(!trade&&(i===7||i===8))continue
    const item = document.createElement('button')
    const [name, , , price, , key, up] = catalog[i]
    if (!posters[i]) posters[i] = renderUnit(i, -0.6).toDataURL()
    item.innerHTML =
      '<img src="' +
      posters[i] +
      '" alt=""><span>' +
      name +
      '<small>' +
      (up ? 'TIER  ' + s.up[key] + ' / 3' : s[key] ? 'INSTALLED' : FIT_COST[key==='diveLight'?'light':key]+' CR') +
      '</small></span>'
    item.dataset.unit=String(i)
    item.onclick = () => {select(i);menuGuide(el,s,trade?'shop':'cargo',0)}
    grid.append(item)
  }
  const wanted=task(s)?.[2]
  const suggested= wanted?.includes('lamp')?9:wanted?.includes('pressure hull')?5:wanted?.includes('radiator')?6:wanted?.includes('engine')||wanted?.includes('drive')?0:-1
  select(selected[mode]>=first&&selected[mode]<last?selected[mode]:first)
}
// Inline vector illustrations keep the material strip readable at 1x and 2x.
export function holdIcon(key) {
  const paths = {
    alloy:
      '<path fill="#627989" d="M2 17l6-10h17l6 10-6 8H7z"/><path fill="#d9f1ff" d="M2 17L8 7h17l-6 10z"/><path fill="#90b1be" d="M2 17h17l5 8H7z"/><path stroke="#ffbf74" d="M14 8l-5 9 4 7"/>',
    pearl:
      '<circle cx="16" cy="16" r="11" fill="#7296b6"/><circle cx="15" cy="14" r="9" fill="#b7f4f0"/><circle cx="12" cy="11" r="4" fill="#fff"/>',
    timber:
      '<path stroke="#c58b58" stroke-width="6" d="M6 20L20 6M13 26l14-14"/><path stroke="#f8cb8b" stroke-width="6" stroke-linecap="round" d="M6 20h.1M13 26h.1"/>',
    metal:
      '<path fill="#647c90" d="M2 15L23 4l7 11-20 13-8-2z"/><path fill="#becbd4" d="M2 15L23 4l6 2L9 19z"/><path fill="#a0b2c2" d="M12 24L29 13v4L11 28z"/>',
    crystal:
      '<path fill="#2d94a9" d="M5 17L10 7l13-4 5 15-14 12z"/><path fill="#78fff6" d="M5 17L23 3l-7 14z"/><path fill="#3ad8dc" d="M16 17l7-14 5 15z"/>',
    data: '<path fill="#2b7278" stroke="#59dfcb" d="M5 5h17l5 5v17H5z"/><path stroke="#cffefa" stroke-width="2" d="M10 11h8m-8 5h12m-12 5h8"/>',
    credits:
      '<circle cx="16" cy="16" r="11" fill="#815625" stroke="#f7b463" stroke-width="2"/><path stroke="#ffd888" fill="none" stroke-width="2" d="M20 12a6 6 0 1 0 0 8M8 16h9"/>',
  }
  return (
    '<svg viewBox="0 0 32 32" width="24" height="24" aria-hidden="true">' +
    (paths[key] ||
      '<path fill="' +
        (key === 'iron' ? '#b35837' : '#728998') +
        '" d="M2 18L10 7l13-2 8 15-13 8-13-2z"/><path fill="#ffffff50" d="M2 18L10 7l13-2-9 14z"/><path fill="#0003" d="M14 19l17 1-13 8-13-2z"/>') +
    '</svg>'
  )
}
