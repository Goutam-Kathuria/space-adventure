import { market, merchantName, MATERIALS } from './economy'
import { menuGuide, clearGuide } from './tutorial'
import { outfitter, holdIcon } from './outfitter'
import { journal, task } from './dispatch'
import { archive } from './archive'
import { missionHTML } from './mission'
import { rotateChart } from './atlasView'
import { hasVault, nearestSample, campable } from './expedition'
import { systemChart, orbitChart } from './orbits'
import { signals, offset, range as fmt, gears, velocity, LY } from './atlas'
import {
  V,
  profile,
  region,
  generate,
  society,
  describe,
  rng,
  tau,
  clamp,
} from './universe'
import { cockpit } from './cockpit'
const esc = (x) =>
  String(x).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';')
const btn = (cmd, title, cl = '') =>
  '<button class="' + cl + '" data-act="' + cmd + '">' + title + '</button>'
const pair = (name, value) =>
  '<div class="pairs"><span>' + name + '</span><b>' + value + '</b></div>'
const opts = (name, list, value) =>
  '<select data-set="' +
  name +
  '">' +
  list
    .map(
      (a, i) =>
        '<option value="' +
        i +
        '" ' +
        (i === value ? 'selected' : '') +
        '>' +
        a +
        '</option>',
    )
    .join('') +
  '</select>'
export const distance = (n) =>
  n >= 1000 ? (n / 1000).toFixed(2) + ' km' : Math.max(0, Math.round(n)) + ' m'
export const bodyName = (s, b) => s.names[b.seed] || b.name
export const sysName = (s, id) => s.names['s' + id] || profile(id).name
const tabs = {
  map: 'Star chart',
  scan: 'Scanner',
  cargo: 'Workshop',
  trade: 'Trade',
  shop: 'Equipment shop',
  journal: 'Cosmic Archive',
  settings: 'Flight menu',
}
export function menus(el, s, act) {
  let section = 0,
    points = []
  let page = '',
    which = s.sys,
    idx = s.target,
    filter = 'all',
    jEntry
  let open = (tab, keep = false) => {
    if (!keep) {
      which = s.sys
      section = 0
      idx = s.target
      jEntry = null
      filter = 'all'
    }
    page = tab
    clearGuide()
    el.hidden = !tab
    if (!tab) {
      el.innerHTML = ''
      return
    }
    let sys = generate(which),
      b = sys.bodies[idx],
      name = esc(bodyName(s, b)),
      reg = region(sys.g),
      p = '',
      credit = s.cargo
    let head =
      '<div class="tabs">' +
      Object.entries(tabs)
        .map(([t, n]) => btn(t, n, t === tab ? 'on' : ''))
        .join('') +
      btn('close', 'Resume ×') +
      '</div>'
    let money =
      '<div class="money">' +
      Object.entries(credit)
        .map(
          ([k, v]) =>
            '<div>' + holdIcon(k) + v + ' <span>' + k + '</span></div>',
        )
        .join('') +
      '</div>'
    let facts = (o) =>
      pair('Classification', describe(o)) +
      (o.star
        ? pair('Inferred halo speed', sys.halo.speed.toFixed(1) + ' km/s')
        : '') +
      pair(
        'Diameter',
        Math.round(o.radius * 2).toLocaleString('en-US') + ' km',
      ) +
      pair('Earth diameters', (o.radius / 6371).toPrecision(3) + ' ×') +
      pair('Mass', o.mass.toExponential(3) + ' kg') +
      (o.kind === 'world' || o.kind === 'moon'
        ? pair('Gravity', o.grav.toFixed(2) + ' g') +
          pair('Atmosphere', o.air) +
          pair('Mean temperature', o.temp + ' °C') +
          pair(
            'Conditions',
            s.runtime.close?.seed === o.seed && s.runtime.air?.name
              ? s.runtime.air.name + ' → ' + s.runtime.air.forecast
              : o.atmo
                ? 'Variable'
                : 'Vacuum',
          ) +
          pair(
            'Survey',
            o.gas
              ? 'Search rings for alloy'
              : o.kind === 'moon'
                ? 'Metal • possible alloy'
                : [0, 2, 3].includes(o.type)
                  ? 'Metal on land • rare pearls below 60 m'
                  : 'Metal • crystal',
          ) +
          pair('Settlement', o.civ ? o.civ.name : 'No active network')
        : pair('Radius', Math.round(o.radius) + ' km'))
    let row = (a, b) =>
        '<div class="split"><div>' + a + '</div><div>' + b + '</div></div>',
      tools = (a) => '<div class="tools">' + a + '</div>'
    if (tab === 'map') {
      let filters = [
        'Local',
        'Stars',
        'Galaxies',
        'Visited',
        'Orbit',
        'Rare signals',
      ]
      let list = (s.runtime.nav || []).filter((o) => !o.inside)
      let cards =
        section === 4
          ? []
          : section === 0
            ? sys.bodies.map((o, j) => ({
                ...o,
                index: j,
                kind: 'local',
                what: describe(o),
              }))
            : section === 3
              ? Object.entries(s.galleries).map(([g, id]) => ({
                  g,
                  id,
                  name: region(g).name,
                  kind: 'return',
                  what: g === s.galaxy ? 'Here' : 'Return',
                }))
              : list
                  .filter(
                    (o) => o.kind === (section === 1 ? 'system' : 'galaxy'),
                  )
                  .slice(0, 32)
      let left =
        '<h3>' +
        reg.kind +
        ' galaxy · ' +
        esc(reg.name) +
        '</h3><h1>' +
        esc(sysName(s, s.sys)) +
        '</h1><div class="chart"><canvas id="stars" width="1000" height="620"></canvas></div><p>' +
        s.visited.length +
        ' systems visited · ' +
        Object.keys(s.galleries).length +
        ' galaxies explored</p>'
      left +=
        '<p>' +
        esc(sys.field) +
        ' · ' +
        esc(sys.id) +
        '</p><p>Rare signals locates nebulae, compact stars and galactic nuclei. For ordinary targets, press U for autopilot. X brakes. O inserts a circular orbit around the dominant body.</p>'
      let right =
        tools(
          filters
            .map((f, i) => btn('section:' + i, f, i === section ? 'on' : ''))
            .join(''),
        ) +
        '<div class="scroll">' +
        cards
          .map((o, i) => {
            let local = section === 0,
              known = local
                ? s.records[o.seed]
                : section === 1
                  ? s.visited.includes(o.id)
                  : s.galleries[o.g]
            let title = local
              ? bodyName(s, o)
              : !known && o.kind === 'system'
                ? 'Signal ' + o.serial
                : o.name
            let note =
              o.what ||
              (known
                ? o.type || 'Visited'
                : o.kind === 'system'
                  ? 'Unresolved'
                  : 'Signal') +
                ' · ' +
                fmt(o.p.distanceTo(s.runtime.pos || V()))
            let cmd = local
              ? 'local:' + i
              : section === 3
                ? 'return:' + o.g
                : 'pin:' + o.id
            return btn(
              cmd,
              '<i class="dot" style="color:' +
                (known ? '#89fff1' : '#eab778') +
                '"></i>' +
                esc(title) +
                '<span>' +
                esc(note) +
                '</span>',
              local && idx === i ? 'route on' : 'route',
            )
          })
          .join('') +
        '</div>'
      if (section === 5) {
        const rows = signals(sys.g)
        right =
          tools(
            filters
              .map((f, i) => btn('section:' + i, f, i === section ? 'on' : ''))
              .join(''),
          ) +
          '<p>Mark a course. Face it with Y and fly, or engage U to steer along the route.</p><div class="scroll">' +
          rows
            .map(({ id, label }) => {
              let p = profile(id)
              return btn(
                'signal:' + id,
                esc(label) +
                  (label.toLowerCase().includes('black hole')
                    ? ' · Rs ' +
                      Math.round(generate(id).primary.radius).toLocaleString(
                        'en-US',
                      ) +
                      ' km'
                    : '') +
                  '<span>' +
                  esc(
                    id === s.sys
                      ? 'Here'
                      : p.type +
                          ' · ' +
                          fmt(
                            offset(sys, p)
                              .sub(s.runtime.pos || V())
                              .length(),
                          ),
                  ) +
                  '</span>',
                'route',
              )
            })
            .join('') +
          '</div>'
      }
      if (section === 4)
        right =
          tools(
            filters
              .map((f, i) => btn('section:' + i, f, i === section ? 'on' : ''))
              .join(''),
          ) +
          '<h2>Orbital guidance</h2><p>Prediction at menu open. The curve assumes unpowered flight around the dominant body. Atmospheric drag, other bodies and thrust can change it.</p>' +
          (s.mode === 'flight'
            ? tools(
                btn('orbit', 'Insert circular orbit · O', 'primary') +
                  btn('close', 'Resume'),
              )
            : '<p>Return to open flight to insert an orbit.</p>')
      if (section === 0)
        right += tools(
          (b.rings ? btn('pin:ring', 'Mark a ring crossing') : '') +
            (s.visitedSites[b.seed]?.some((p) => p.landed)
              ? btn('pin:site', 'Last landing beacon')
              : ''),
        )

      if (section === 3)
        right +=
          '<p>Select a previously explored galaxy to plot a return bearing.</p>'
      else if (section !== 4 && section !== 5)
        right +=
          '<p>Amber marks unresolved signals. Teal marks surveyed or visited objects. Pinning a signal never moves the ship.</p>'
      p = row(left, right)
      points =
        section === 5
          ? signals(sys.g).map((o) => ({
              ...o,
              name: o.label,
              p: offset(sys, profile(o.id)),
              kind: 'reading',
            }))
          : cards
    } else if (tab === 'scan') {
      const logged = !!s.records[b.seed]
      const sites = s.runtime.traces
      const list = sites
        ?.map((t) =>
          pair(
            s.samples[t.key]
              ? esc(t.name)
              : t.water
                ? 'Aquatic trace'
                : /Trap/.test(t.tool)
                  ? 'Airborne trace'
                  : 'Geological trace',
            s.samples[t.key] ? 'Sealed' : esc(t.tool),
          ),
        )
        .join('')
      p = row(
        '<h3>Receiver &nbsp; / &nbsp; ' +
          esc(sys.field) +
          '</h3><h1>' +
          name +
          '</h1>' +
          (logged
            ? facts(b)
            : '<p>Unconfirmed target. Fly into range and face the source with Y. Take a reading with R.</p>'),
        (sites
          ? '<h3>Field survey</h3>' +
            list +
            '<p>Pulse with R. Move within 5 m, calibrate with R, hold 2 and seal with F. Look down for ground samples. Use 5 to scout.</p>'
          : '<h3>Analysis</h3>' +
            (logged
              ? '<p>' + explain(b, s) + '</p>'
              : '<p>Awaiting a local reading.</p>')) +
          tools(
            (s.beacon ? btn('unpin', 'Release trace pin') : '') +
              btn('pulse', 'Pulse R', 'primary') +
              btn('journal', 'Archive') +
              btn('close', 'Resume'),
          ),
      )
    } else if (tab === 'cargo') {
      p =
         '<h1>Ship workshop</h1>' +
        '<p class="shopStatus">'+(s.runtime.workshop?'Workshop online · fabricate and install locally':'Read-only catalog · board Skylark, reach a depot or powered base to install')+'</p>'+
        money + '<div class="tools">'+btn('refine','Smelt 3 iron → 1 metal')+btn('sift','Sift 12 stone → 1 crystal')+btn('materials','Material guide')+'</div>'  +
        row(
          '<h3>Hangar services</h3>' +
            tools(
              btn('repair', 'Repair · 1 metal or 8 CR') +
                btn('paint', 'Change livery'),
            ),
          '<h3>Construction</h3><h2>' +
            (s.surface
              ? campable(b)
                ? 'Field habitat'
                : 'Extreme surface'
              : 'Orbital station') +
            '</h2><p>' +
            (s.surface
              ? campable(b)
                ? 'Place 9 m ahead on dry land. Within 14 m open I to add solar power or a research lab.'
                : 'No habitat construction. Use R on foot to deploy the sampler.'
              : 'Place an orbital platform near your ship. It appears on the local radar and generates credits.') +
            '</p>' +
            (s.surface && !campable(b)
              ? ''
              : tools(
                  btn(
                    s.surface ? 'preview' : 'build',
                    s.surface
                      ? 'Build · 4 metal + 1 crystal'
                      : 'Build · 8 metal + 3 crystal',
                    'primary',
                  ),
                )) +
            pair('Structures', s.build.length) +
            (s.runtime.base
              ? '<h3>Local habitat</h3>' +
                tools(
                  (!s.runtime.base.power
                    ? btn(
                        'module:power',
                        'Solar · 1 metal + 2 timber or 2 metal',
                      )
                    : btn('module:service', 'Refill & heal')) +
                    (!s.runtime.base.lab && s.runtime.base.power
                      ? btn('module:lab', 'Lab · 2 metal + 1 crystal + 1 data')
                      : '') +
                    (s.runtime.base.lab
                      ? btn(
                          'module:process',
                          'Analyse 2 data · +1 crystal, 3 CR',
                        )
                      : ''),
                )
              : '') +
            pair(
              'Livery',
              ['Porcelain', 'Solar flare', 'Lagoon', 'Iris'][s.paint],
            ) +
            pair('Skylark', Math.ceil(s.hull) + '% hull') +
            tools(btn('trade', 'Trade terminal')),
        )
    } else if(tab==='dialogue'){
      const who=s.runtime.resident
      const q=who==='Quartermaster',reyes=who==='Reyes',sato=who==='Sato'
      const role=q?'Supply officer':reyes?'Survey commander':sato?'Chief engineer':'Field researcher'
      p='<div class="dialogueCard"><small>'+role+'</small><h1>'+esc(who||'Crew')+'</h1><p>'+
        (q?'Welcome to the depot. I can supply equipment and trade local commodities.':reyes?(!s.training.reyes?'The coastal vault is transmitting. Investigate the vault beside us, then take a comparison sample.':s.contracts.Earthpost&&!s.contracts.bellReturn?'You recovered the recorder? Let me hear the transmission.':'The bell is below the coastal waters. Fit the Abyss lamp, wear your suit and recover the recording.'):sato?'The array is offline. Survey the lava tube, repair the antenna and build a powered research lab.':'I can exchange supplies for your research.')+'</p><div class="tools">'+
        (q?btn('trade','Browse commodities','primary')+btn('shop','Browse equipment')+btn('cargo','Use depot workshop'):
        reyes&&!s.training.reyes?btn('talkAccept','Accept survey assignment','primary'):
        sato&&!s.training.sato?btn('talkAccept','Accept engineering assignment','primary'):
        reyes&&s.contracts.Earthpost&&!s.contracts.bellReturn?btn('answer:bell','Deliver recording · +95 CR + alloy','primary'):
        !reyes&&!sato?btn('answer:share','Share 1 data → 2 metal')+btn('answer:supply','Give 2 timber → 1 crystal'):'')+
        btn('close','Leave conversation')+'</div></div>'
    } else if(tab==='shop'){
      p='<h1>Equipment shop</h1><p class="shopStatus">'+(s.runtime.market?'Local vendor online · purchase specialized modules':'Offline catalog · visit a Quartermaster or commercial station')+'</p>'+money+
        (!s.runtime.market?tools(btn('vendorTrack','Track supply depot','primary')):'')+tools(btn('trade','Commodities')+btn('cargo','Ship workshop'))
    } else if (tab === 'trade') {
      const connected=!!s.runtime.market
      const resident=s.runtime.resident
      p='<h1>'+ (connected?esc(s.runtime.market):'Merchant network')+'</h1>'+
        (resident==='Reyes'?'<div class="report"><h3>Reyes · Survey commander</h3><p>Recover the recording from the submerged bell. Bring it to me here.</p>'+
          (s.contracts.Earthpost&&!s.contracts.bellReturn?tools(btn('answer:bell','Hand over recording · 95 CR + alloy','primary')):'')+'</div>':
          resident==='Sato'?'<div class="report"><h3>Sato · Chief engineer</h3><p>Repair the array, power a field laboratory and compare the two clocks.</p></div>':'')+
        '<div class="shopStatus '+(connected?'online':'offline')+'">'+(connected?'LOCAL TERMINAL · authenticated · finite stock':'OFFLINE · trading requires a physical quartermaster or a nearby station')+'</div>'+
        money+
        (connected?'<h2>Commodities</h2><p>Supply and demand are limited at this depot. Rare supplies depend on the merchant and are limited.</p><div class="marketGrid">'+market(s,b).map(q=>
          '<article class="stockCard">'+holdIcon(q.item)+'<div><h3>'+q.item.toUpperCase()+'</h3><small>'+ (q.buy?'Supply':'Demand')+' · '+q.remaining+' lots left · '+q.qty+' per lot</small><p>'+MATERIALS[q.item][0]+' · '+MATERIALS[q.item][2]+'</p><small>In cargo: '+credit[q.item]+'</small></div><button data-act="'+q.cmd+'" '+(!q.remaining||(q.buy?credit.credits<q.price:credit[q.item]<q.qty)?'disabled':'')+' class="'+(q.buy?'primary':'')+'">'+(q.buy?'Buy ':'Sell ')+q.qty+' '+q.item+' · '+(q.buy?'−':'+')+q.price+' CR</button></article>'
        ).join('')+'</div>':
          '<div class="report"><h3>Find a trading partner</h3><p>'+ (s.surface?'Land and walk to the supply depot. Speak to the Quartermaster with F.':'Approach a commercial station or land on an inhabited world.')+'</p>'+
          tools(btn('vendorTrack','Track local supply depot','primary')+btn('map','Find a station on chart'))+'</div>')+
        tools(btn('materials','Material guide')+btn('cargo','Workshop'))+
        '<section class="materials"><h2>Resource field guide</h2><div class="materialGrid">'+Object.entries(MATERIALS).map(([key,a])=>'<article>'+holdIcon(key)+'<div><b>'+key.toUpperCase()+' · '+a[0]+'</b><small>'+a[1]+'</small><p>'+a[2]+'</p></div></article>').join('')+'</div></section>'
    } else if (tab === 'journal') {
      const view = archive(s, jEntry, filter, {
        btn,
        esc,
        explain,
        pair,
        bodyName,
        sysName,
      })
      jEntry = view.current
      const stars = Object.values(s.records)
        .map((r) => generate(r.sys).bodies[r.idx])
        .filter((b) => b.star && !b.hole)
        .sort((a, b) => b.radius - a.radius)
      const best = Object.values({ ...s.records, ...s.finds }).sort(
        (a, b) => b.paid - a.paid,
      )[0]
      p =
        '<h1>Cosmic Archive</h1>' +
        journal(s, esc) +
        view.html +
        '<details><summary>Personal records  /  standing ' +
        s.reputation +
        '</summary>' +
        pair('Greatest distance', s.best.range.toFixed(3) + ' ly') +
        pair('Deepest dive', Math.round(s.best.depth) + ' m') +
        pair('Highest acceleration', s.best.gravity.toPrecision(3) + ' g') +
        pair('Largest star', esc(stars[0]?.name || 'Unrecorded')) +
        pair(
          'Highest payout',
          best ? esc(best.name) + ' · ' + best.paid + ' CR' : 'Unrecorded',
        ) +
        '</details>' +
        '<details><summary>Samples & field reports  /  ' +
        Object.keys(s.samples).length +
        '</summary>' +
        Object.values(s.samples)
          .reverse()
          .map((f) => pair(esc(f.body), esc(f.name)))
          .join('') +
        s.reports
          .slice(0, 18)
          .map((r) => '<p>' + esc(r) + '</p>')
          .join('') +
        '</details>' +
        missionHTML(s, btn)
    } else {
      let a = s.settings
      p =
        '<h1>Flight menu</h1>' +
        row(
          '<h3>Flight controls</h3>' +
            [
              ['Field pulse / hold sample / seal', 'R · 2 · F'],
              ['Manual dive / reverse', 'W · S'],
              ['Respond to event', 'Hold 4'],
              ['Drone · pin trace · hide HUD', '5 · R · V'],
              ['Spectral optics', '1 after purchase'],
              ['Nacre • face central mass', 'G'],
              ['Habitat preview • build • cancel', 'I · F · Esc'],

              ['Mine rock / recover loose find', 'Hold H · 2'],
              ['Autopilot / stop', 'U · X'],
              ['Auto land at approach hold', 'U again'],
              ['Operate field equipment', 'Hold E'],
              ['Walk cabin / use station', 'WASD · F'],
              ['Return to helm', 'H in cabin'],
              ['Jump / suit jets', 'Space · L'],
              ['Steer / look', 'Drag or arrow keys'],
              ['Thrust / strafe', a.layout ? 'Z S · Q D' : 'W S · A D'],
              ['Lift / descend', 'Space · Ctrl'],
              ['Roll left / right', a.layout ? 'A · E' : 'Q · E'],
              ['Boost / brake', 'Shift · X'],
              ['Cycle / face bearing', 'Tab · Y'],
              ['Reticle contact', 'G'],
              ['Range in / out / auto', ', . /'],
              ['Hover / circular orbit', 'P · O'],
              ['Recall ship • 600 m • 90 s', 'K'],
              ['Drive range', 'Wheel or − / +'],
              ['Flight assist', 'B'],
              ['Level near terrain', 'Y'],
              ['Aim and hold to mine', 'H'],
              ['Exit / interact / board', 'F'],

              ['Scan / chart', 'R · M'],
              ['Craft / journal / trade', 'I · J · T'],
              ['Camera / hide HUD', 'C · V'],
              ['Flight menu', 'Esc'],
            ]
              .map((r) => pair(...r))
              .join(''),
          '<h3>Preferences</h3>' +
            pair(
              'Graphics',
              opts('quality', ['Low', 'Medium', 'High', 'Ultra'], a.quality),
            ) +
            pair('Layout', opts('layout', ['QWERTY', 'AZERTY'], a.layout)) +
            pair(
              'Look sensitivity',
              '<input data-set="sensitivity" type="range" min=".25" max="2.5" step=".05" value="' +
                a.sensitivity +
                '">',
            ) +
            pair('Invert pitch', btn('invert', a.invert ? 'Yes' : 'No')) +
            pair('Sound', btn('audio', a.audio ? 'On' : 'Off')) +
            pair(
              'Dialogue',
              '<input data-set="voice" type="range" min="0" max="1" step=".05" value="' +
                (a.voice ?? 0.92) +
                '">',
            ) +
            pair(
              'Ambience',
              '<input data-set="mix" type="range" min="0" max="1" step=".05" value="' +
                a.mix +
                '">',
            ) +
            pair(
              'Effects',
              '<input data-set="fx" type="range" min="0" max="1" step=".05" value="' +
                a.fx +
                '">',
            ) +
            pair(
              'Adaptive resolution',
              opts('autoScale', ['Off', 'On'], a.autoScale),
            ) +
            tools(
              btn('mouse', 'Lock mouse · Esc releases') +
                btn(
                  'brief',
                  s.briefing ? 'Hide pilot guide' : 'Show pilot guide',
                ),
            ) +
            '<h3>Voyage</h3>' +
            tools(
              btn('unstuck', 'Unstuck') +
                btn('save', 'Save') +
                btn('load', 'Load'),
            ) +
            tools(
              btn('erase', 'Erase V11 saves') +
                btn('fresh', 'New Sol voyage') +
                btn('swap', 'Swap previous voyage'),
            ) +
            tools(
              btn('export', 'Export save') +
                btn('import', 'Import save') +
                '<input hidden type="file" accept=".json" id="importer">',
            ) +
            '<p>Auto-resume uses this browser. Save keeps a separate checkpoint. Export a copy before moving the game.</p>' +
            tools(
              btn('full', 'Fullscreen') + btn('close', 'Resume', 'primary'),
            ),
        )
    }
    if(tab==='map' && section===0 && task(s)?.[4]){
      const name=task(s)[4], i=sys.bodies.findIndex(x=>x.name===name)
      if(i>=0)p='<div class="routeMission"><b>ACTIVE DESTINATION · '+name+'</b>'+btn('local:'+i,'Plot '+name+' • then U','primary')+'</div>'+p
    }
    if (tab === 'map' && s.chapter === 11)
      p = tools(btn('signal:0,0,0/2,0,1', 'Plot Cygnus beacon', 'primary')) + p
    el.innerHTML = '<div>' + head + p + '</div>'
    if (tab === 'cargo' || tab === 'shop') outfitter(el, s, tab === 'shop')
    if (tab === 'map') {
      const list = el.querySelector('.scroll')
      if (list && list.querySelector('.route')) {
        const filter = document.createElement('input')
        filter.placeholder = 'Search destinations'
        filter.type = 'search'
        filter.className = 'searchAtlas'
        filter.setAttribute('aria-label', 'Search destinations')
        filter.oninput = () => {
          for (const item of list.querySelectorAll('.route'))
            item.style.display = item.textContent
              .toLowerCase()
              .includes(filter.value.trim().toLowerCase())
              ? ''
              : 'none'
        }
        list.before(filter)
      }
    }
    if (tab === 'map')
      chart(el.querySelector('.chart'), sys, s, points, section)
    menuGuide(el,s,tab,section)
  }
  el.onchange = (e) => {
    let a = e.target
    if (a.dataset.set) {
      s.settings[a.dataset.set] = +a.value
      act('preferences', a.dataset.set)
    }
    if (a.id === 'importer' && a.files[0]) act('read', a.files[0])
  }
  el.onclick = (e) => {
    let a = e.target.closest('button')?.dataset.act
    if (!a) return
    let [cmd, val] = a.split(':')
    if(cmd==='materials'){if(page!=='trade')open('trade');el.querySelector('.materials')?.scrollIntoView({block:'start'});return}
    if (cmd === 'scan') return open('scan')
    if (cmd === 'pulse') return act('scan')
    if (cmd === 'section') {
      section = +val
      return open('map', true)
    }
    if (cmd === 'orbit') {
      open('')
      return act('orbit')
    }
    if (cmd === 'local' && e.target.closest('.chart')) {
      idx = +val
      act('pin', 'local', s.sys, idx)
      return open('map', true)
    }
    if (cmd === 'local') return act('pin', 'local', s.sys, +val)
    if (cmd === 'filter') {
      filter = val
      jEntry = null
    } else if (cmd === 'entry') jEntry = val
    else if (cmd === 'revisit') {
      const rec = s.records[jEntry] || s.finds[jEntry]
      if (rec.sys === s.sys) return act('pin', 'local', s.sys, rec.idx)
      return act('pin', rec.sys)
    } else if (cmd === 'rename' || cmd === 'renameSys') {
      let v = el.querySelector('#newname').value.trim()
      if (v)
        s.names[cmd === 'rename' ? jEntry : 's' + s.records[jEntry].sys] = v
    } else if (cmd === 'write') {
      let v = el.querySelector('#memo').value.trim()
      if (v) s.notes.push({ key: jEntry, text: v })
    } else if (cmd === 'import') return el.querySelector('#importer').click()
    else return act(cmd, val, which, idx)
    if (['write', 'rename', 'renameSys'].includes(cmd)) act('persist')
    const scrolled = el.querySelector('.archiveList')?.scrollTop
    let top = el.querySelector('.scroll')?.scrollTop
    open(page, true)
    if (scrolled && el.querySelector('.archiveList'))
      el.querySelector('.archiveList').scrollTop = scrolled
    if (top) el.querySelector('.scroll').scrollTop = top
  }
  return {
    open,
    get page() {
      return page
    },
  }
}
function explain(b, s) {
  if (b.hole)
    return 'The dark boundary marks the Schwarzschild radius. Shear heats the surrounding gas. The bright side of the rotating disk is approaching the observer.'
  if (b.surge)
    return 'An ocean under periodic tidal forcing. The recorder is attached to a floating mast. Dive beneath the crest or wait for a trough before closing in.'
  if (b.earth)
    return 'Liquid oceans exchange heat with a nitrogen-rich atmosphere. A narrow-band pulse has been traced to a vault on the survey coast.'
  if (b.star)
    return 'Radiation rises toward the photosphere. The probe resolves changing plasma spectra as it descends. Deep readings require active cooling.'
  if (b.land && !b.atmo)
    return 'Airless terrain. Use low thrust and avoid steep slopes.'
  if (s.sites[b.seed]) return 'Decoded echo • ' + esc(s.sites[b.seed])
  if (b.land && !hasVault(b))
    return 'No vault signal. Press R on foot to locate local survey sites. Calibrate, collect and seal each reading.'
  if (b.land)
    return 'A repeating narrow-band signal rises from an artificial structure. Descend manually, level with Y, then hold Ctrl to settle on suitable ground.'
  return (
    {
      gate: 'Decommissioned relay.',
      belt: 'Fly into the field and hold H to extract metal and crystals.',
      station: 'A commercial relay. Press T to open a trade link.',
      star: 'Skylark can enter the star. Face it with Y, then use W and Shift. Reverse with S or turn to leave. EVA is lethal.',
      comet: 'A volatile ice nucleus. Approach to harvest crystals.',
      anomaly: 'A harmonic inversion. Survey data is valuable for upgrades.',
    }[b.kind] ||
    'Descend through cloud decks to sample the atmosphere. Watch pressure closely.'
  )
}
function chart(el, sys, s, points, section) {
  if (section === 0) return systemChart(el, sys, s)
  if (section === 4) return orbitChart(el, s)
  if ([1, 2, 5].includes(section)) return rotateChart(el, points, s, section)
  let x = el.querySelector('canvas').getContext('2d'),
    r = rng(sys.g),
    center = s.runtime.pos || V()
  x.translate(500, 310)
  x.lineWidth = 1.4
  for (let i = 0; i < 4200; i++) {
    let d = r() ** 0.8 * 310,
      a = d * 0.017 + i * 2.094 + r() * 0.69
    x.fillStyle = 'rgba(127,199,246,' + r() * 0.54 + ')'
    x.fillRect(
      Math.cos(a) * d * 1.39 + (r() - 0.5) * 90,
      Math.sin(a) * d * 0.74 + (r() - 0.5) * 85,
      2,
      2,
    )
  }
  for (let i = 1; i <= 4; i++) {
    x.strokeStyle = '#85e9ff31'
    x.beginPath()
    x.ellipse(0, 0, i * 104, i * 65, 0, 0, 6.283)
    x.stroke()
  }
  x.fillStyle = '#fef1d3'
  x.fillRect(-5, -5, 10, 10)
  let used = []
  points.forEach((o, i) => {
    let p = section === 0 ? s.runtime.local?.[i] : o.p,
      d = p ? p.clone().sub(center) : V(Math.sin(i * 2.4), 0, Math.cos(i * 2.4))
    let a = Math.atan2(d.z, d.x),
      k = 0,
      u,
      v
    do {
      let rad = 0.15 + 0.26 * ((i * 0.618 + k * 0.23) % 1)
      u = 0.5 + rad * Math.cos(a)
      v = 0.5 + rad * Math.sin(a)
      a += 0.32
      k++
    } while (
      k < 80 &&
      used.some(([x, y]) => Math.hypot((x - u) * 1.65, y - v) < 0.117)
    )
    used.push([u, v])
    let e = document.createElement('button')
    e.title =
      o.kind === 'system' && !s.visited.includes(o.id)
        ? 'Signal ' + o.serial
        : o.name
    e.style.left = u * 100 + '%'
    e.style.top = v * 100 + '%'
    e.dataset.act =
      section === 5
        ? 'signal:' + o.id
        : section === 0
          ? 'local:' + i
          : section === 3
            ? 'return:' + o.g
            : 'pin:' + o.id
    e.className =
      section === 0 && s.target === i
        ? 'selected'
        : s.records[o.seed] || s.visited.includes(o.id)
          ? 'visited'
          : ''
    el.append(e)
  })
}
export function radarOrder(sys, pos) {
  const rank = (o) =>
    o.p.distanceTo(pos) *
    (o.kind === 'world' || o.kind === 'moon' ? 1 : o.star ? 1.7 : 4)
  return sys.bodies
    .slice()
    .sort((a, b) => rank(a) - rank(b) || a.seed.localeCompare(b.seed))
}
export function instruments(s) {
  let hud = document.querySelector('#hud'),
    deck = document.querySelector('#deck'),
    hint = document.querySelector('#hint'),
    top = document.querySelector('#top')
  let draw = cockpit(deck),
    x = hud.getContext('2d'),
    last = '',
    was = 0,
    amber = '#ffc37d',
    ice = '#b9f8f9'
  return function ({
    sys,
    b,
    cam,
    pos,
    ship,
    ground,
    speed,
    clock,
    trip,
    hidden,
    scan,
    near,
    warp,
    ratio,
  }) {
    let W = innerWidth,
      H = innerHeight,
      k = clamp(W / 1450, 0.79, 1.32),
      surface = !!ground,
      foot = s.mode === 'foot',
      eva = s.mode === 'eva',
      pilot = !foot && !eva
    let cockpit = pilot && !s.third && !hidden
    deck.hidden = !cockpit
    top.hidden = hidden
    top.style.display = hidden || ((foot || eva) && !s.suited) ? 'none' : 'flex'
    hint.style.display = hidden || trip ? 'none' : 'flex'
    x.setTransform(hud.width / W, 0, 0, hud.height / H, 0, 0)
    x.clearRect(0, 0, W, H)
    if (warp > 0) {
      let r = rng(454)
      x.lineWidth = 1
      for (let i = 0; i < 210; i++) {
        let a = r() * tau,
          d = (r() + clock * 1.6) % 1,
          l = 1 + warp * 0.47
        x.strokeStyle = 'rgba(130,217,255,' + d * warp * 0.89 + ')'
        x.beginPath()
        x.moveTo(W * 0.5 + Math.sin(a) * d * W, H * 0.5 + Math.cos(a) * d * H)
        x.lineTo(
          W * 0.5 + Math.sin(a) * d * W * l,
          H * 0.5 + Math.cos(a) * d * H * l,
        )
        x.stroke()
      }
    }
    if (hidden) return
    if (!surface && s.runtime.selected) b = s.runtime.selected
    let rel = surface
        ? ground.site
            .clone()
            .add(V(0, 3.7, 0))
            .sub(pos)
        : b.p.clone().sub(pos),
      dist = Math.max(0, rel.length() - (surface ? 0 : b.radius)),
      name = bodyName(s, b)
    let range = surface
      ? ground.recorder
        ? distance(pos.distanceTo(ground.recorder))
        : ground.hasSite && !s.sites[b.seed]
          ? distance(dist)
          : distance(s.runtime.altitude * 1000) + ' AGL'
      : b.gas && b.p.distanceTo(pos) < b.radius
        ? '↓' + fmt(b.radius - b.p.distanceTo(pos))
        : fmt(dist)
    let inv = cam.quaternion.clone().invert()
    if (cockpit && !surface) {
      const far = pos.length() > LY * 0.01
      const list = far
        ? s.runtime.nav
            .filter((o) => !o.inside && !(o.kind === b.kind && o.id === b.id))
            .sort(
              (a, c) => a.p.distanceToSquared(pos) - c.p.distanceToSquared(pos),
            )
        : radarOrder(sys, pos)
      const short = (
        far ? list : list.filter((o) => o.kind === 'world' || o.kind === 'moon')
      ).slice(0, 3)
      if (!short.includes(b) && (!far || b.id)) {
        if (far && !s.runtime.selected) short.unshift(b)
        else short[2] = b
        short.length = Math.min(short.length, 3)
      }
      const dist = (o) => o.p.distanceTo(pos) - o.radius
      const reach = Math.max(
        1,
        dist(short[1] || b),
        far && !b.id
          ? dist(short[2] || short[1] || b)
          : Math.min(dist(b), dist(short[1] || b) * 32),
      )
      const band = 4 ** (Math.ceil(Math.log(reach) / Math.log(4)) + s.zoom)
      s.runtime.band = band
      const objects = list.slice()
      for (const a of s.build)
        if (a.obj)
          objects.push({ kind: 'station', p: V().fromArray(a.p), radius: 0 })
      if (b.id && !objects.includes(b)) objects.push(b)
      const radar = []
      for (const o of objects) {
        const v = o.p.clone().sub(pos).applyQuaternion(inv),
          d = v.length()
        if (d > band * 1.2 && o !== b) continue
        v.setLength(98 * Math.sqrt(clamp(Math.max(0.01, d - o.radius) / band)))
        radar.push([
          v.x,
          v.z,
          v.y * 0.66,
          o === b,
          o.hole ? 'hazard' : o.kind,
          d > band,
        ])
      }
      draw(s, name, range, speed, radar, clock)
      const x0 = 0.045 * W,
        y0 = H * 0.156
      x.save()
      x.shadowColor = '#010714'
      x.shadowBlur = 6
      const shade = x.createLinearGradient(x0 - 12, 0, x0 + 330 * k, 0)
      shade.addColorStop(0, '#020e1e99')
      shade.addColorStop(1, '#020e1e00')
      x.fillStyle = shade
      x.fillRect(x0 - 11, y0 - 16, 346 * k, 84)
      label(
        'LOCAL RADAR   /   ' + (s.zoom ? 'MANUAL' : 'AUTO') + '   ' + fmt(band),
        x0,
        y0,
        13,
        ice,
        'left',
      )
      short.forEach((o, i) => {
        let d = Math.max(0.001, dist(o)),
          v = o.p.clone().sub(pos).normalize(),
          rate = s.runtime.velocity.dot(v)
        const eta = rate > 0.001 ? d / rate : Infinity
        const etaText =
          eta < 3600
            ? Math.ceil(eta) + 's'
            : eta < 86400
              ? Math.round(eta / 3600) + 'h'
              : '—'
        const mark = o === b ? '▸ ' : '  '
        let row =
          mark +
          (o.kind === 'system' && !s.visited.includes(o.id)
            ? 'Signal ' + o.serial
            : o.name
          )
            .slice(0, 11)
            .padEnd(12) +
          (o.gas && dist(o) < 0 ? '↓' + fmt(-dist(o)) : fmt(d)).padEnd(12) +
          (rate > 0.001
            ? '+' + velocity(rate).join(' ') + '  ' + etaText
            : rate < -0.001
              ? '−' + velocity(-rate).join(' ')
              : '·')
        label(
          row,
          x0,
          y0 + 19 * (i + 1),
          13,
          o === b ? amber : '#d1ebf7',
          'left',
        )
      })
      if (s.runtime.brakingNow) label('BRAKING', W * 0.5, H * 0.61, 13, amber)
      x.restore()
    } else if (cockpit)
      draw(s, name, range, speed, [[rel.x, rel.z, 0, true]], clock)
    let options = foot
      ? [
          [
            'F',
            s.runtime.seal
              ? 'Seal'
              : s.runtime.resident
                ? 'Talk'
                : near
                  ? 'Decode'
                  : 'Board',
            'use',
          ],
          ['R', 'Pulse', 'scan'],
          ['5', 'Drone', 'scout'],
          ['Space', 'Jump', 'jumpInfo'],
          ['K', 'Recall', 'recall'],
          ...(s.suited ? [['L', 'Jet', 'jumpInfo']] : []),
          ['H', 'Mine', 'mine'],
          ['I', 'Build', 'cargo'],
        ]
      : eva
        ? [
            ['F', 'Board', 'use'],
            ...(surface && s.suited ? [['L', 'Jet', 'jumpInfo']] : []),
            ['K', 'Recall', 'recall'],
            ['H', 'Hold to mine', 'mine'],
          ]
        : s.mode === 'landed'
          ? [
              ['F', 'Cabin', 'use'],
              ['Space', 'Lift', 'liftInfo'],
              ['I', 'Workshop', 'cargo'],
            ]
          : surface
            ? [
                ['Y', 'Level', 'point'],
                ['U', s.runtime.pilot ? 'Stop' : 'Land', 'pilot'],
                ['F', 'Cabin', 'use'],
                ['Ctrl', 'Descend', 'liftInfo'],
                ['Space', 'Climb', 'liftInfo'],
                ['R', 'Landmarks', 'scan'],
              ]
            : [
                ['Y', 'Face', 'point'],
                [
                  'U',
                  s.runtime.pilot
                    ? 'Stop'
                    : s.runtime.canLand
                      ? 'Land'
                      : 'Auto',
                  'pilot',
                ],
                ['F', 'Cabin', 'use'],
                ['R', 'Scan', 'scan'],
                ['G', 'Signal', 'bearing'],

                ['Esc', 'Controls', 'settings'],
              ]
    if (
      (foot && ground && ground.samples.some((a) => !s.samples[a.key])) ||
      s.runtime.probe
    )
      options.splice(2, 0, ['2', 'Hold sample', 'sample'])
    if (s.runtime.seal)
      options = options.map((o) => (o[0] === 'F' ? ['F', 'Seal', 'use'] : o))
    if (s.runtime.giant)
      options = options.filter((o) => !['N', 'G', 'Esc', 'R'].includes(o[0]))
    let html = options
      .map(([key, title, action]) =>
        btn(action, '<kbd>' + key + '</kbd>' + title),
      )
      .join('')
    if (html !== last) {
      hint.innerHTML = html
      last = html
    }
    hint.style.bottom = cockpit ? '22%' : '4%'
    function line(ax, ay, bx, by, c, w = 1) {
      x.beginPath()
      x.strokeStyle = c
      x.lineWidth = w
      x.moveTo(ax, ay)
      x.lineTo(bx, by)
      x.stroke()
    }
    function label(
      str,
      a,
      y,
      size,
      col = '#edfcff',
      align = 'center',
      font = 'Mono',
    ) {
      x.fillStyle = col
      x.textAlign = align
      x.font = size * k + 'px ' + font
      x.fillText(str, a, y)
    }
    function arc(a, b, r, c, w = 1, start = 0, end = tau) {
      x.beginPath()
      x.strokeStyle = c
      x.lineWidth = w
      x.arc(a, b, r, start, end)
      x.stroke()
    }
    x.shadowColor = '#02070f'
    x.shadowBlur = 5
    let d = cam.getWorldDirection(V()),
      heading = (360 + (Math.atan2(d.x, -d.z) * 360) / tau) % 360
    if (W > 1430) {
      let Y = H * 0.055
      for (let i = -19; i <= 19; i++) {
        let a = i + Math.floor(heading / 2),
          u = W / 2 + (a - heading / 2) * 8 * k
        x.globalAlpha = 1 - Math.abs(i) * 0.045
        line(u, Y, u, Y + (a % 5 ? 4 : 9), ice)
        if (a % 10 === 0 && Math.abs(i) > 4)
          label(String((360 + a * 2) % 360).padStart(3, '0'), u, Y - 6, 10, ice)
      }
      x.globalAlpha = 1
      label(
        String(Math.round(heading) % 360).padStart(3, '0') + '°',
        W / 2,
        Y - 5,
        13,
      )
      label('▴', W / 2, Y + 19, 12, amber)
    }
    let cx = W / 2,
      cy = H / 2
    for (let j = 0; j < 4; j++) {
      let a = (j * tau) / 4
      arc(cx, cy, 13 * k, '#d2ffffbd', 1.25, a + 0.35, a + 1.22)
      line(
        cx + Math.sin(a) * 17 * k,
        cy + Math.cos(a) * 17 * k,
        cx + Math.sin(a) * 24 * k,
        cy + Math.cos(a) * 24 * k,
        ice,
      )
    }
    arc(cx, cy, 1.25, ice, 2)
    if (scan > 0)
      arc(cx, cy, (1 - scan) * W * 0.65, 'rgba(137,255,255,' + scan + ')', 2)
    if (!cockpit) {
      label(
        (foot ? 'ON FOOT' : eva ? 'EVA' : s.mode.toUpperCase()) +
          '  /  ' +
          name,
        32,
        H - 83,
        13,
        ice,
        'left',
      )
      label(
        velocity(speed * (surface ? 0.001 : 1)).join(' ') +
          '   ' +
          (pilot ? 'SHIELDED' : 'HP ' + Math.ceil(s.suit) + '%'),
        32,
        H - 59,
        12,
        'white',
        'left',
      )
    }
    const occupied = []
    function mark(v, title, sub, c) {
      let loc = v.clone().applyQuaternion(inv),
        u = v.clone().add(cam.position).project(cam)
      let a = cx * (1 + u.x),
        y = cy * (1 - u.y)
      if (
        loc.z >= 0 ||
        a < W * 0.076 ||
        a > W * 0.93 ||
        y < H * 0.14 ||
        y > H * (cockpit ? 0.72 : 0.85)
      ) {
        let angle = Math.atan2(-loc.y, loc.x || 0.01)
        a = cx + Math.cos(angle) * W * 0.38
        y = cy + Math.sin(angle) * H * 0.235
        x.save()
        x.translate(a, y)
        x.rotate(angle)
        line(-7, -8, 3, 0, c, 2)
        line(-7, 8, 3, 0, c, 2)
        x.restore()
        label((title === 'Skylark' ? 'SHIP  ' : '') + sub, a, y + 23, 11, c)
        return
      }
      if (Math.hypot(a - cx, y - cy) < 35) {
        a += 36 * k
        y -= 24 * k
      }
      let sy = y
      for (
        let step = 0;
        step < 4 &&
        occupied.some(
          (m) => Math.abs(m[0] - a) < 150 * k && Math.abs(m[1] - y) < 52 * k,
        );
        step++
      )
        y += sy > H * 0.55 ? -54 * k : 54 * k
      if (y !== sy) line(a, sy, a, y, c + '88', 1)
      occupied.push([a, y])
      let side = a > W - 254 * k ? -1 : 1,
        w = 15 * k,
        align = side < 0 ? 'right' : 'left'
      x.save()
      x.translate(a, y)
      x.rotate(Math.PI * 0.25)
      x.strokeStyle = c
      x.lineWidth = 1.55
      x.strokeRect(-w * 0.61, -w * 0.61, w * 1.22, w * 1.22)
      x.restore()
      arc(a, y, 2.3, c, 2)
      arc(a, y, w * (1.14 + 0.31 * Math.sin(clock * 2)), c + '80', 1)
      line(a + side * w, y, a + side * 2.1 * w, y - 1.21 * w, c)
      line(
        a + side * 2.1 * w,
        y - 1.21 * w,
        a + side * 2.9 * w,
        y - 1.21 * w,
        c,
      )
      let tx = a + side * 3.28 * w
      x.shadowBlur = 7
      label(title, tx, y - 1.18 * w, 17, '#fff', align, 'Space')
      label(sub, tx, y + 3 * k, 11.5, c, align)
    }
    if (
      !trip &&
      (surface || pos.length() < LY * 0.01 || b.id) &&
      (!surface || (ground.hasSite && !s.sites[b.seed])) &&
      (!surface || dist < 2000)
    )
      mark(
        rel,
        surface ? 'Echo vault' : name,
        (hasVault(b) && !s.sites[b.seed] ? '◈ SIGNAL  ·  ' : '') + range,
        amber,
      )
    const incident = s.encounters?.live
    if (!surface && incident?.origin && !incident.done) {
      const d = V().fromArray(incident.origin).sub(pos)
      mark(
        d,
        incident.id === 'shower'
          ? 'Meteor radiant'
          : incident.id === 'convoy'
            ? 'Pelican'
            : 'Kestrel',
        distance(d.length() * 1000),
        amber,
      )
    }
    if (surface) {
      if (scan > 0 || s.runtime.scouting) {
        for (const [p, name] of [
          [ground.caveMouth, 'Cave mouth'],
          [ground.deepSpot, 'Deep trench'],
          [b.type === 4 ? ground.vent : null, 'Crater'],
        ]) {
          if (p)
            mark(
              p.clone().sub(pos),
              name,
              distance(p.distanceTo(pos)),
              '#c6e5ff',
            )
        }
      }
      const e = s.encounters?.live
      if (e?.point && !e.done) {
        const offset = V().fromArray(e.point).sub(pos)
        mark(
          offset,
          e.id === 'eruption' ? 'Active vent' : 'Meteorite',
          distance(offset.length()),
          '#ffad6c',
        )
      }
      for (const home of s.build)
        if (home.patch === s.anchor.key) {
          const delta = V(
            home.x,
            ground.height(home.x, home.z) + 4,
            home.z,
          ).sub(pos)
          if (delta.length() < 1700)
            mark(
              delta,
              home.lab ? 'Research lab' : 'Habitat',
              distance(delta.length()),
              '#ffdfa1',
            )
        }
      const site = nearestSample(ground, pos, s)
      if (site) {
        const delta = site.p.clone().sub(pos),
          d = delta.length()
        if (d < 12) mark(delta, site.name, 'TRACE  ' + distance(d), '#7fffc8')
      }
      if (ground.recorder && !s.recorder)
        mark(
          ground.recorder.clone().sub(pos),
          'Flight recorder',
          distance(ground.recorder.distanceTo(pos)) + '   ·   R within 80 m',
          amber,
        )
    }
    if (!surface)
      for (let a of s.build)
        if (a.obj && a.obj.position.length() < 2100)
          mark(
            a.obj.position,
            'Outpost',
            fmt(a.obj.position.length() / 1000),
            ice,
          )
    if (foot || eva)
      mark(
        ship.clone().sub(pos),
        'Skylark',
        distance(ship.distanceTo(pos) * (ground ? 1 : 1000)),
        ice,
      )
    if (trip) {
      label(trip.label.toUpperCase(), cx, H * 0.643, 15, ice)
      line(cx - 97, H * 0.662, cx + 97, H * 0.662, '#557179', 2)
      line(cx - 97, H * 0.662, cx - 97 + trip.p * 194, H * 0.662, ice, 2)
    }
    if (!trip && W > 760) {
      let msg = near
        ? 'F  /  Decode transmission'
        : s.mode === 'landed'
          ? 'LANDING COMPLETE'
          : ratio < 0.95
            ? 'TIME RATE   × ' + ratio.toFixed(2)
            : ''
      if (msg) label(msg, cx, H * 0.685, 13, amber)
    }
    x.shadowBlur = 0
  }
}
