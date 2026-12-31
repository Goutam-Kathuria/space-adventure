// The mystery is optional. Every chapter can be finished in any order.
export function objective(s) {
  const progress = Object.values(s.samples).filter((o) => o.site).length
  const interior = Object.values(s.samples).some(
    (o) =>
      !o.site && /hydrogen|plasma|neutrino|acid ocean|density/i.test(o.name),
  )
  const list = [
    [
      !!Object.keys(s.sites).length,
      'Read a vault',
      'On Earth, approach the amber vault on foot and use F.',
    ],
    [
      progress >= 2,
      'Compare two traces',
      'Seal two environmental records on a surface.',
    ],
    [
      !!(s.victories.distress || s.victories.convoy),
      'Find the courier',
      'Respond to Kestrel or Pelican during a flight incident.',
    ],
    [
      interior,
      'Read the deep signal',
      'Seal a sample in a stellar convection layer or a giant’s inner mantle.',
    ],
  ]
  return {
    list,
    done: list.every((r) => r[0]),
    count: list.filter((r) => r[0]).length,
  }
}
export function missionHTML(s, btn) {
  const { list, done, count } = objective(s)
  const ending =
    s.ending === 'public'
      ? 'The charts are open. A distant observatory confirms the echo was a map of safe passages. Three settlements have begun sharing supply routes.'
      : s.ending === 'archive'
        ? 'The archive opens. A recording shows the first crossing of Thalassa and the explorers who never made it back. Their instruments are now yours.'
        : ''
  return (
    '<details class="mission"><summary>The lost survey  /  ' +
    (ending ? 'Complete' : count + ' of 4') +
    '</summary>' +
    (ending
      ? '<p>' + ending + '</p>'
      : '<p>“Skylark, we heard our own distress call from inside a star. Can you trace it?”  — Kestrel</p>' +
        list
          .map(
            ([ok, title, msg]) =>
              '<p><b>' +
              (ok ? '✓ ' : '○ ') +
              title +
              '</b>  ·  ' +
              msg +
              '</p>',
          )
          .join('') +
        (done
          ? '<p>The signal contains a lost route network. Who should keep the data?</p><div class="tools">' +
            btn('ending:public', 'Share charts · +10 standing') +
            btn('ending:archive', 'Restore archive · +3 alloy') +
            '</div>'
          : '')) +
    '</details>'
  )
}
