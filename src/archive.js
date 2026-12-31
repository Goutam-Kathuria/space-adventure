import { SOL, offset, profile, LY } from './atlas'
import { generate, describe } from './universe'
import { strata } from './expedition'
export const classes = [
  'Stellar objects',
  'Compact objects',
  'Planetary classes',
  'Deep space',
  'Geology',
  'Flora',
  'Fauna',
  'Aquatic life',
  'Materials',
  'Anomalies',
]
export function kind(b) {
  if (b.star)
    return b.hole || /Pulsar|Magnetar|Neutron|White dwarf/.test(b.star) ? 1 : 0
  if (b.land || b.gas) return 2
  return b.kind === 'anomaly' ? 9 : 3
}
export function reward(s, b) {
  return s.sys === SOL
    ? b.star || b.gas
      ? 10
      : 4
    : b.hole
      ? 75
      : kind(b) === 1 || kind(b) === 9
        ? 52
        : b.star
          ? 27
          : 18
}
export function capture(s, item, view) {
  if (!item || !view.width) return
  const c = document.createElement('canvas'),
    ctx = c.getContext('2d')
  c.width = 560
  c.height = 315
  const w = Math.min(view.width, (view.height * 16) / 9),
    h = (w * 9) / 16
  ctx.drawImage(
    view,
    (view.width - w) / 2,
    (view.height - h) / 2,
    w,
    h,
    0,
    0,
    c.width,
    c.height,
  )
  item.photo = c.toDataURL('image/webp', 0.78)
  // Reserve storage for the save, previous voyage, recovery and manual slots.
  let bytes = 0
  for (const x of [...Object.values(s.records), ...Object.values(s.finds)].sort(
    (a, b) => b.time - a.time,
  )) {
    if (!x.photo) continue
    if (bytes + x.photo.length > 450000) delete x.photo
    else bytes += x.photo.length
  }
}
const pic = (item, esc) =>
  /^data:image\/webp;base64,[0-9A-Za-z+/=]+$/.test(item?.photo || '')
    ? '<img src="' + esc(item.photo) + '" alt="On-site exposure">'
    : '<div class="unseen">◇</div>'
export function archive(
  s,
  entry,
  filter,
  { btn, esc, explain, pair, bodyName, sysName },
) {
  const all = { ...s.records, ...s.finds }
  let keys = Object.keys(all).sort((a, b) => all[b].time - all[a].time)
  const foreign = keys.filter((k) => all[k].sys !== SOL)
  const families = new Set(foreign.map((k) => all[k].category))
  const view = keys.filter((k) =>
    filter === 'sol'
      ? all[k].sys === SOL
      : filter === 'far'
        ? all[k].sys !== SOL
        : filter === 'all' || Number(filter) === all[k].category,
  )
  const current = view.includes(entry) ? entry : view[0]
  const r = all[current],
    w = r && generate(r.sys),
    b = w?.bodies[r.idx]
  let hero =
    '<article class="plate empty"><small>RECEIVER ONLINE</small><h2>Awaiting first light</h2><p>Face a nearby target and scan with R. The archive keeps a photograph from your instrument, the local conditions and your observations.</p></article>'
  const category = (r) => classes[r.category] || 'Observation'
  if (b) {
    const local = r.field,
      n = Object.keys(s.samples).filter((k) =>
        k.startsWith(b.seed + ':'),
      ).length,
      total = strata(b).length
    const hazard = b.hole
      ? 'Tidal strain · accretion radiation'
      : b.star
        ? 'Radiation · thermal load'
        : b.gas
          ? 'Pressure · shear' + (b.acid ? ' · acid' : '')
          : b.surge
            ? 'Extreme tidal waves'
            : b.air === 'Vacuum'
              ? 'Vacuum'
              : b.temp > 70
                ? 'Extreme heat'
                : b.temp < -30
                  ? 'Extreme cold'
                  : 'Variable weather'
    const notes = s.notes
      .filter((a) => a.key === current)
      .map((a) => '<p class="observation">' + esc(a.text) + '</p>')
      .join('')
    hero =
      '<article class="plate"><div class="exposure">' +
      pic(r, esc) +
      '<div><small>' +
      esc(category(r)) +
      ' &nbsp; / &nbsp; ' +
      esc(sysName(s, r.sys)) +
      '</small><h2>' +
      esc(local ? r.name : bodyName(s, b)) +
      '</h2></div></div>' +
      '<div class="plateText"><p>' +
      (local ? esc(r.detail) : explain(b, s)) +
      '</p>' +
      '<div class="facts">' +
      pair('Classification', esc(local ? r.name : describe(b))) +
      pair('Discovery', esc(r.date || 'Legacy survey')) +
      pair(
        'Signal',
        r.sys === SOL
          ? 'Solar reference'
          : r.paid >= 50
            ? 'Exceptional'
            : r.paid >= 24
              ? 'Rare'
              : 'Survey',
      ) +
      pair('Reward', '+' + (Number(r.paid) || 0) + ' CR') +
      pair(
        'Host radius',
        b.radius.toLocaleString('en-US', { maximumFractionDigits: 1 }) + ' km',
      ) +
      pair('Host mass', b.mass.toExponential(3) + ' kg') +
      pair(
        b.hole ? 'Newtonian g at Rs' : 'Surface gravity',
        b.grav.toPrecision(3) + ' g',
      ) +
      pair('Temperature', b.hole ? 'Unresolved' : Math.round(b.temp) + ' °C') +
      pair(
        'Research',
        local
          ? 'Documented'
          : total
            ? n + ' / ' + total + ' samples'
            : 'Scanned',
      ) +
      pair(
        'Range from Sol',
        (offset(profile(SOL), w).length() / LY).toFixed(2) + ' ly',
      ) +
      '</div>' +
      '<p>' +
      esc(hazard) +
      '</p><small>' +
      esc(r.coords || b.seed) +
      '</small><div class="tools">' +
      btn('revisit', 'Pin host') +
      (!local && r.sys !== SOL
        ? '<input id="newname" maxlength="22" placeholder="Discovery name">' +
          btn('rename', 'Name body') +
          btn('renameSys', 'Name system')
        : '') +
      '</div>' +
      '<div class="tools"><input id="memo" maxlength="170" placeholder="Field observation">' +
      btn('write', 'Add note') +
      '</div>' +
      notes +
      '</div></article>'
  }
  const group = (id, label) =>
    btn('filter:' + id, label, filter === id ? 'on' : '')
  return {
    current,
    html:
      '<div class="shelf">' +
      group('all', 'All · ' + keys.length) +
      group('sol', 'Solar reference') +
      group('far', 'Beyond Sol · ' + foreign.length) +
      '</div>' +
      '<div class="archiveGrid"><aside><small>BEYOND SOL &nbsp; / &nbsp; ' +
      families.size +
      ' OF 10 CLASSES</small><div class="classgrid">' +
      classes
        .map((name, i) =>
          families.has(i)
            ? group(String(i), name)
            : '<span>◇ &nbsp; Unknown</span>',
        )
        .join('') +
      '</div>' +
      '<div class="archiveList">' +
      (view
        .map((k) =>
          btn(
            'entry:' + esc(k),
            pic(all[k], esc) +
              '<span>' +
              esc(all[k].field ? all[k].name : bodyName(s, all[k])) +
              '<small>' +
              esc(category(all[k])) +
              '</small></span>',
            k === current ? 'on' : '',
          ),
        )
        .join('') || '<p>No records in this collection.</p>') +
      '</div></aside>' +
      hero +
      '</div>',
  }
}
