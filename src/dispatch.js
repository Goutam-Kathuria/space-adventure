import { contractRows } from './fieldpost'
import reyes from '../assets/music-43s-f8cfe43a155a.mp3'
import sen from '../assets/music-43s-b1bbfebaffe9.mp3'
const dialogue = [
  [
    'Skylark, this is Reyes. The vault is live. Bring me a sealed sample from outside the blast zone.',
    "I've seen these flecks before. We found them in a lava tube on Mars. I'll send you the coordinates.",
    "You're clear to land. Take a core on foot. The orbital data can't tell us how old it is.",
    "We found a second clock inside the rock. It's counting backwards. Get back to your ship.",
    'Drive online. Plot the crossing. We only get one shot at this.',
  ],
  [
    "I'm Doctor Sen. I was there when they launched. My sister was their navigator.",
    'The crew left a trail. Follow it beyond our galaxy, and we might hear her voice again.',
    "Look at the second signal. That's a tide table. They were trying to predict the next wave.",
    'The recorder is somewhere under that sky. Watch the water. When the horizon rises, climb.',
    "It's her watch. If you can hold the link open, I can bring the names through.",
  ],
]
import music from '../assets/tide.mp3'
import voice from '../assets/vale.mp3'
import { SOL } from './atlas'
export const horizonID = '0,0,0/2,0,1'
const lines = [
  [0, 5, 'Skylark, this is Dr Vale. Welcome to the Survey.'],
  [5, 11.3, 'Three years ago, we lost an expedition beyond the outer arm.'],
  [
    11.3,
    18.6,
    'This morning we picked up their distress call. It came from our own coastline.',
  ],
  [
    18.6,
    25,
    'Take a reading from orbit, then bring her down. I’ll guide you in.',
  ],
  [
    26,
    31.8,
    'Good landing. Look for the amber beacon.',
  ],
  [
    32.4,
    38.8,
    'These pulses match the second hand of a wristwatch. It’s still running.',
  ],
  [
    39.1,
    45.8,
    'We’ve got their names, Skylark. Every single one. I’m bringing them home.',
  ],
]
export function radio(s) {
  const track = new Audio(music),
    speakers = [voice, reyes, sen].map((url) => new Audio(url)),
    caption = document.querySelector('#radio')
  let speech = speakers[0],
    clip = lines,
    line = -1,
    end = 0,
    since = 0
  let spokenUntil=0
  function say(who,msg){
    stop()
    caption.firstElementChild.textContent='FIELD LINK / '+who.toUpperCase()
    caption.lastElementChild.textContent=msg
    caption.hidden=false
    spokenUntil=performance.now()+Math.max(5000,msg.length*65)
    if(s.settings.audio&&globalThis.speechSynthesis){
      speechSynthesis.cancel()
      const u=new SpeechSynthesisUtterance(msg);u.lang='en-US';u.rate=.93;u.pitch=who==='Sato'?.83:1.08;u.volume=s.settings.voice??.92
      speechSynthesis.speak(u)
    }
  }
  function stop(all = false) {
    spokenUntil=0
    if(all&&globalThis.speechSynthesis) speechSynthesis.cancel()
    line = -1
    speech.pause()
    caption.hidden = true
    if (all) track.pause()
  }
  function play(i) {
    stop()
    const who = i < 7 ? 0 : i < 12 ? 1 : 2
    if (who) i = (i - 7) % 5
    speech = speakers[who]
    clip = who
      ? dialogue[who - 1].map((msg, j) => [8.5 * j, 8.5 * j + 8.35, msg])
      : lines
    caption.firstElementChild.textContent =
      '●   ' +
      [
        'SURVEY CONTROL   /   DR VALE',
        'FIELD TEAM   /   REYES',
        'NAVIGATION   /   DR SEN',
      ][who]
    line = i
    const opening = !who && i === 0
    end = clip[opening ? 3 : i][1]
    since = performance.now() - clip[i][0] * 1000
    if (!s.settings.audio) return
    speech.currentTime = clip[i][0]
    speech.volume = s.settings.voice ?? 0.92
    speech.play().catch(() => {})
    if (opening || i === 6) {
      track.currentTime = 0
      track.volume = 0.38 * s.settings.mix
      track.play().catch(() => {})
    }
  }
  function update() {
    if (!s.settings.audio || document.hidden) {
      speech.pause()
      track.pause()
    }
    if(spokenUntil){if(performance.now()>spokenUntil){spokenUntil=0;caption.hidden=true}return}
    if (line < 0) return
    const t = speech.paused
      ? (performance.now() - since) / 1000
      : speech.currentTime
    if (t >= end) return stop()
    const msg = clip.find(([a, b]) => t >= a && t < b)
    caption.hidden = !msg
    if (msg) caption.lastElementChild.textContent = msg[2]
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stop(true)
  })
  for (const a of speakers) a.addEventListener('timeupdate', update)
  return { play, update, stop, say }
}
// Each discovery can predate its briefing. Stages pay exactly once.
export const chapters = [
  [
    'First light',
    'Take an orbital reading of Earth with R. U flies the approach, then U again descends.',
    8,
  ],
  [
    'Landfall',
    'Touch down on Earth. Press F to walk the cabin, W to the aft airlock, then F to exit.',
    12,
  ],
  [
    'The return address',
    'Meet Reyes at the coastal station and investigate the vault together.',
    18,
  ],
  [
    'Blackwater expedition',
    'Investigate the coastal recorder, prepare equipment, return the evidence to Reyes and fit the first drive upgrade.',
    24,
  ],
  [
    'Red shift',
    'Board with F, take the helm with H and hold Space to climb. Pin Mars in M. Use U, then R at approach hold.',
    35,
  ],
  [
    'Buried time',
    'Land on Mars with U. Take the ramp down in your suit. The lava tube wall preserves a second clock.',
    42,
  ],
  [
    'Argyre relay',
    'Meet Sato, survey the lava tube, restore the relay and establish a powered research outpost to compare both clocks.',
    66,
  ],
  [
    'Two clocks',
    'Return to the helm. Fly to Aurelia via M → Rare signals. Y face the star, R read its spectrum.',
    85,
  ],
  [
    'The missing navigator',
    'Fit the pressure hull and sample Thalassa. Prepare cooling and the final drive for the next galaxy.',
    105,
  ],
  [
    'The crossing',
    'The two clocks disagree by a galaxy. After launch, select another galaxy in M → Galaxies. Fly across its boundary with U.',
    160,
  ],
  [
    'Listen back',
    'Read the local star, then land on a rocky body in the new galaxy and recover a physical field sample to triangulate the lost vessel.',
    180,
  ],
  [
    'Beyond the Horizon',
    'M → Plot Cygnus beacon. Fly there with U. Scan with R and press O for a safe orbit.',
    65,
  ],
  [
    'The last tide',
    'Target Nacre under Local. Use U to approach, then U to descend. Follow the recorder signal and use R within 80 m. Watch for breakers.',
    82,
  ],
  [
    'The watch',
    'Ascend, target the central black hole and approach with U. Face it within 8 Rs, hold 4 to link, then hold X during the fall. A fictional one-way crossing.',
    140,
  ],
]
export function journal(s, esc) {
  const i = s.chapter,
    active = chapters[i]
  return (
    '<div class="assignment"><small>SKYLARK  /  ' +
    (active
      ? String(i + 1).padStart(2, '0') + ' OF ' + chapters.length
      : 'TRANSMISSION COMPLETE') +
    '</small><h2>' +
    (active ? active[0] : 'The names came through') +
    '</h2><p>' +
    (active
      ? (task(s)?.[3] || active[1])
      : 'A clock on the seabed carried the crew manifest. Only the record survived the crossing. Your flight resumes from the last outbound telemetry.') +
    '</p>' +
    (active ? '<strong>+' + active[2] + ' CR</strong>' : '') +
    '</div>' +
    '<details><summary>Flight history & field contracts</summary>' +
    chapters
      .slice(0, i)
      .map(([name, , n]) => '<p>✓ ' + name + ' · ' + n + ' CR</p>')
      .join('') +
    [
      [
        'gallery',
        'Map the Earth cavern. Walk 55 m past its mouth and pulse R.',
        25,
      ],
      ...contractRows(s),
      [
        'foundry',
        'Mars • Extract an alloy seam beside a survey site. Aim at the oxidised boulder and hold H.',
        72,
      ],
      [
        'strata',
        'Mars • Cross 55 m into a lava tube and scan its inner wall with R.',
        80,
      ],
      [
        'song',
        'Pelagic survey • Face a deep filter feeder within 38 m and scan with R.',
        88,
      ],
      ['depth', 'Log a depth of 105 m underwater in a ship or suit.', 38],
      [
        'life',
        'Point the field scanner at a grazing animal within 30 m and press R.',
        26,
      ],
      ['surface', 'Seal a sample on a world beyond Sol.', 56],
    ]
      .map(
        ([key, text, n]) =>
          '<p>' +
          (s.contracts[key] ? '✓ ' : '○ ') +
          text +
          '  ·  ' +
          n +
          ' CR</p>',
      )
      .join('') +
    Object.values(s.sites)
      .map((x) => '<p>“' + esc(x) + '”</p>')
      .join('') +
    '</details>'
  )
}
export function progress(s, radio, toast, sound, save) {
  const earth = SOL + '.2',
    mars = SOL + '.3'
  const milestones = [
    () => s.records[earth],
    () => s.visitedSites[earth]?.some((p) => p.landed),
    () => s.sites[earth] && s.training.reyes,
    () => hasSample(s,'Earth') && s.training.mined && s.training.purchased && s.diveLight && s.contracts.bellReturn && s.up.drive>=1,
    () => s.records[mars],
    () => s.visitedSites[mars]?.some((p) => p.landed),
    () => hasSample(s,'Mars') && s.training.sato && s.contracts.strata && s.contracts.Marspost && s.training.marsAnalysis && s.up.drive>=2,
    () =>
      Object.values(s.records).some(
        (r) => r.sys === '0,0,0/0,0,0' && r.stellar,
      ),
    () => hasSample(s,'Thalassa') && s.bulkhead && s.radiators && s.up.drive>=3,
    () => Object.keys(s.galleries).some((g) => g !== '0,0,0'),
    () =>
      Object.values(s.records).some(
        (r) => r.sys && !r.sys.startsWith('0,0,0/') && r.stellar,
      ) && Object.entries(s.samples).some(([key,x])=>!key.startsWith('0,0,0/')&&x.site),
    () => s.readWell,
    () => s.recorder,
    () => s.transmitted,
  ]
  function pay(n, title) {
    s.cargo.credits += n
    s.reputation += 2
    sound.tone(360, 1080, 0.49)
    toast(title + '  /  +' + n + ' CR   ·   +2 standing')
    save()
  }
  function contract(k, n, title) {
    if (s.contracts[k]) return
    s.contracts[k] = true
    pay(n, title)
  }
  function tick() {
    const i = s.chapter
    if (milestones[i]?.()) {
      s.chapter++
      if (i === 1) radio.play(4)
      if (i === 2) {
        s.cargo.metal += 3
        s.cargo.crystal++
      }

      if (i === 4) s.cargo.alloy++
      const speech = {
        2: 7,
        3: 8,
        4: 9,
        6: 10,
        7: 12,
        8: 13,
        9: 11,
        10: 14,
        11: 15,
        12: 16,
        13: 6,
      }[i]
      if (speech != null) radio.play(speech)
      if (i === 6) s.cargo.alloy += 2


      pay(
        chapters[i][2],
        chapters[i][0] +
          ([
            '',
            '',
            '  ·  +3 metal  +1 crystal',
            '  ·  Earth field report accepted',
            '  ·  +1 alloy',
            '',
            '  ·  +2 alloy  /  Argyre relay restored',
            '  ·  Thalassa route resolved',
            '  ·  Intergalactic expedition approved',
          ][i] || ''),
      )
    }
  }
  return { tick, contract }
}

export const maxGear = (s) => [3,6,9,13][Math.min(3,Math.max(0,s.up.drive))]
export const driveEligible = (s) => s.chapter>=8?3:s.chapter>=6?2:s.chapter>=3?1:0
const hasSample=(s,name)=>Object.values(s.samples).some(x=>x.body===name)
export function task(s){
  const t=s.training||{}, i=s.chapter, mars=s.build.filter(x=>x.key===SOL+'.3')
  if(i===0)return ['First contact','R','Read Earth from orbit','The distress call came from this coast. Face Earth with Y, then scan with R.','Earth']
  if(i===1)return ['Earth / arrival','U','Land at the survey coast','Approach with U. Wait for the ship to hold, then press U again to descend.','Earth']
  if(i===2){
    if(!t.reyes)return ['Earth / field contact','F','Meet Reyes','Our field engineer is waiting at the vault. Follow the crew beacon and talk to Reyes.','Earth','Reyes']
    return ['Earth / vault','F','Investigate the echo vault','The vault reacts to the lost crew’s signal. Approach the amber installation and interact.','Earth','vault']
  }
  if(i===3){
    if(!hasSample(s,'Earth'))return ['Earth / comparison','R','Collect a local environmental sample','Walk away from the station and pulse R; follow the weak bearing. At the site R calibrates, hold 2, F seals.','Earth']
    if(!t.mined)return ['Earth / expedition kit','H','Extract a real resource','The expedition needs materials. Approach a rock or tree, aim at it and hold H until extraction completes.','Earth']
    if(!t.purchased)return ['Earth / expedition kit','F','Trade for missing supplies','Follow the Supply Depot beacon to the Quartermaster. Approach within 3.8 m and press F. Select Browse commodities, then the highlighted Buy metal (7 CR) button.','Earth','Quartermaster']
    if(!s.diveLight)return ['Earth / Blackwater','I','Install the abyss lamp','Reyes needs the lost coastal recorder. Return to Skylark or the depot, open Workshop (I), select Abyss lamp and install it before diving.','Earth']
    if(!s.contracts.Earthpost)return ['Earth / Blackwater','E','Recover the submerged recorder','Wear your suit. Swim toward the coastal beacon; Ctrl dives, Space rises. Face the orange bell and hold E.','Earth','bell']
    if(!s.contracts.bellReturn)return ['Earth / Blackwater','F','Return the recording to Reyes','The bell has a voice that should not exist. Return it to Reyes at the field station.','Earth','Reyes']
    if(s.up.drive<1)return ['Earth / departure','I','Fit a longer-range engine','The recording points to Mars. Install Pulse drive tier 1 in Workshop. Mine or trade for 4 metal, 2 data and 45 CR if needed. Fit aboard Skylark or at the depot.','Earth']
  }
  if(i===4)return ['Mars / transit','M','Chart a course to Mars','Open Star chart, select Mars in Local, then U to fly. Face the planet with Y and scan with R at approach.','Mars']
  if(i===5)return ['Mars / arrival','U','Land on Mars','At approach hold use U to descend. Check the forecast and wear your suit before leaving.','Mars']
  if(i===6){
    if(!t.sato)return ['Mars / outpost','F','Meet engineer Sato','The local crew has lost contact with a lava tube relay. Find Sato at the landing region.','Mars','Sato']
    if(!hasSample(s,'Mars'))return ['Mars / geology','R','Collect a Martian field sample','Find a weak survey signal using R, reach it on foot, calibrate, collect and seal.','Mars']
    if(!s.contracts.strata)return ['Mars / buried time','R','Explore the lava tube','Follow the cave entrance, walk at least 55 m into the gallery and scan the rock wall with R.','Mars','cave']
    if(!s.contracts.Marspost)return ['Mars / silent array','E','Restore the broken antenna','Extract one alloy from a Martian survey seam, then aim at the relay and hold E to align it.','Mars','relay']
    if(!mars.length)return ['Mars / field lab','I','Build a field habitat','The clock data needs local analysis. Mine mineral veins or visit Sato’s supply depot for 4 metal + 1 crystal. I → Construction → Build, choose flat land and F.','Mars']
    if(!mars.some(x=>x.power))return ['Mars / field lab','I','Connect solar power','Walk within 14 m of your habitat. Open I and install solar (2 metal or metal + timber).','Mars','base']
    if(!mars.some(x=>x.lab))return ['Mars / field lab','I','Install the research lab','Open I near the powered base. Install the lab (2 metal, 1 crystal, 1 data) to decode the relay.','Mars','base']
    if(!t.marsAnalysis)return ['Mars / field lab','I','Analyse the two clocks','Use the powered lab to analyse 2 data. The results will reveal the Aurelia route.','Mars','base']
    if(s.up.drive<2)return ['Mars / departure','I','Upgrade the interstellar drive','Use Workshop to fit Pulse drive tier 2. The relay’s data and credits fund your expedition.','Mars']
  }
  if(i===7)return ['Aurelia / two clocks','M','Find the stellar source','Lift off. M → Rare signals → Aurelia, then U. Face its star and take the spectrum with R.']
  if(i===8){
    if(!s.bulkhead)return ['Aurelia / protection','I','Fit a pressure hull','The second signal came through Thalassa’s atmosphere. Install Pressure hull in Workshop for 110 CR.']
    if(!hasSample(s,'Thalassa'))return ['Aurelia / atmospheric dive','M','Sample Thalassa','Select Thalassa in Local. Approach, fly into high haze, hold 2 to collect and F to seal.']
    if(!s.radiators)return ['Aurelia / protection','I','Install radiator bank','The recovered signal points across the galactic boundary. Fit radiators for extreme stellar flux.']
    if(s.up.drive<3)return ['Aurelia / departure','I','Install cosmic drive','Fit the final Pulse drive tier using metal, data and alloy. Then cross the galactic boundary.']
  }
  if(i===10){
    const star=Object.values(s.records).some(r=>r.sys&&!r.sys.startsWith('0,0,0/')&&r.stellar)
    if(!star)return ['New galaxy / listen back','M','Read a star in the new galaxy','Choose a nearby star system from M → Stars. Approach, face with Y, scan with R.']
    return ['New galaxy / ground truth','R','Recover an extra-galactic surface sample','Choose a solid world or moon here, land, leave the ship and collect an environmental sample. Compare the new material with the two clocks.']
  }
  if(i<chapters.length)return ['Expedition / '+chapters[i][0], i===12?'R':i===13?'4':'M',chapters[i][0],chapters[i][1]]
  return null
}
export function guidance(s,b,ground,foot,pilot){
  const g=task(s)
  if(!g)return ''
  const galacticGround=s.chapter===10&&g[2]==='Recover an extra-galactic surface sample'
  const departing=[4,7,9,11,13].includes(s.chapter)||(s.chapter===10&&!galacticGround)
  const localTask=g[4]===b.name||galacticGround
  if(pilot)return 'Autopilot active • wait for approach hold. X aborts.'
  if(s.cabin){
    if(s.mode==='landed' && localTask)return !s.suited&&b.name!=='Earth'?'Walk to left locker • F equip suit • then rear ramp.':'W to the rear ramp • F exit. Suit locker is on the left.'
    return 'H • return to helm'
  }
  if(ground && !foot){
    if(s.mode==='landed' && localTask)return 'F stand up • walk down aisle • F at rear ramp'
    if(g[4] && g[4]!==b.name || departing)return 'Hold Space to launch and clear the atmosphere'
    if(s.mode!=='landed')return 'U auto-land or Y level and Ctrl descend'
  }
  if(foot && ((g[4] && b.name!==g[4])||departing))return 'Return to ship • F board, H helm • '+(g[4]?'travel to '+g[4]:'launch for the next signal')
  return g[3]
}
