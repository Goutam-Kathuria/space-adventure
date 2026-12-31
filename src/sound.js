import score from '../assets/void.mp3'
import meadow from '../assets/meadow.mp3'
import storm from '../assets/storm.mp3'
import { clamp } from './universe'
export function sound(s) {
  let ctx,
    engine,
    engineGain,
    wind,
    master,
    noise,
    lastStep = 0,
    lastChip = 0,
    lastRoll = 0,
    lastAir = -5,
    lastAlert = -3,
    started = false
  const decks = [score, meadow, storm].map((src) => {
    const el = new Audio(src)
    el.loop = true
    el.volume = 0
    return el
  })
  function start() {
    if (!s.settings.audio) {
      for (const d of decks) d.pause()
      ctx?.suspend()
      return
    }
    if (!ctx) {
      ctx = new AudioContext()
      master = ctx.createGain()
      master.gain.value = s.settings.fx
      master.connect(ctx.destination)
      engine = ctx.createOscillator()
      engine.type = 'triangle'
      engineGain = ctx.createGain()
      engineGain.gain.value = 0
      engine.connect(engineGain).connect(master)
      engine.start()
      noise = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate)
      const pcm = noise.getChannelData(0)
      for (let i = 0; i < pcm.length; i++) pcm[i] = 2 * Math.random() - 1
      const fan = ctx.createBufferSource(),
        filter = ctx.createBiquadFilter()
      fan.buffer = noise
      fan.loop = true
      filter.frequency.value = 520
      wind = ctx.createGain()
      wind.gain.value = 0
      fan.connect(filter).connect(wind).connect(master)
      fan.start()
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {})
    for (const d of decks) if (d.paused) d.play().catch(() => {})
    started = true
  }
  function tone(f = 540, end = 1100, d = 0.21) {
    if (!ctx || !s.settings.audio) return
    let o = ctx.createOscillator(),
      g = ctx.createGain(),
      t = ctx.currentTime
    o.frequency.value = f
    o.frequency.exponentialRampToValueAtTime(end, t + d)
    g.gain.setValueAtTime(0, t)
    g.gain.linearRampToValueAtTime(0.044, t + 0.012)
    g.gain.exponentialRampToValueAtTime(0.0001, t + d)
    o.connect(g).connect(master)
    o.start(t)
    o.stop(t + d)
  }
  function burst(type, pan = 0) {
    if (!ctx || !s.settings.audio) return
    const [hz, end, d, vol] = {
      inhale: [1170, 340, 1.4, 0.019],
      hatch: [3400, 180, 0.75, 0.16],
      impact: [195, 41, 1.65, 0.72],
      chip: [3800, 430, 0.17, 0.15],
      dirt: [920, 180, 0.17, 0.13],
      dust: [1700, 460, 0.23, 0.14],
      swim: [425, 210, 0.42, 0.18],
      deck: [410, 88, 0.146, 0.27],
      crack: [660, 64, 1.23, 0.21],
    }[type]
    const a = ctx.createBufferSource(),
      f = ctx.createBiquadFilter(),
      g = ctx.createGain(),
      st = ctx.createStereoPanner(),
      t = ctx.currentTime
    st.pan.value = pan
    a.buffer = noise
    f.frequency.value = hz
    f.frequency.exponentialRampToValueAtTime(end, t + d)
    f.Q.value = 2.7
    g.gain.value = 0
    g.gain.linearRampToValueAtTime(vol, t + 0.015)
    g.gain.exponentialRampToValueAtTime(0.0001, t + d)
    a.connect(f).connect(g).connect(st).connect(master)
    a.start(t, Math.random())
    a.stop(t + d)
  }
  function frame(speed, warp) {
    if (!started) return
    if (!s.settings.audio) {
      if (!decks[0].paused) start()
      return
    }
    const t = ctx.currentTime,
      r = s.runtime,
      b = r.close,
      a = r.air || {},
      foot = s.mode === 'foot' || s.mode === 'eva'
    const wet = a.depth > 0.05,
      land = !!s.surface,
      life = land && [0, 3, 9].includes(b?.type)
    const event = s.encounters?.live
    const tough =
      r.giant ||
      (event &&
        !event.done &&
        ['nova', 'flare', 'tremor', 'surge', 'plasma'].includes(event.id))
    const strength = clamp(Math.max(a.storm || 0, tough ? 0.95 : wet ? 0.4 : 0))
    master.gain.setTargetAtTime(s.settings.fx, t, 0.04)
    if (foot && s.suited && t - lastAir > (s.oxygen < 20 ? 1.42 : 3.85)) {
      burst('inhale')
      lastAir = t
    }
    if (
      (s.hull < 28 || s.heat > 84 || (foot && s.oxygen < 18)) &&
      t - lastAlert > 2.6
    ) {
      tone(474, 331, 0.35)
      lastAlert = t
    }
    const targets = [
      s.time % 165 < 78 ? (land ? 0.1 : 0.29) : 0,
      life && !wet ? (foot ? 0.73 : 0.24) : 0,
      strength * 0.73,
    ]
    for (let i = 0; i < 3; i++) {
      const el = decks[i]
      el.volume = clamp(el.volume * 0.91 + targets[i] * s.settings.mix * 0.09)
    }
    const v = clamp(Math.log(1 + speed) / 8)
    engineGain.gain.setTargetAtTime(
      foot ? 0 : s.cabin ? 0.027 : 0.012 + 0.053 * v,
      t,
      0.18,
    )
    engine.frequency.setTargetAtTime(34 + v * 53 + warp * 66, t, 0.24)
    wind.gain.setTargetAtTime(
      wet ? 0.022 : (a.pressure ? 0.009 + strength * 0.09 : 0) + warp * 0.16,
      t,
      0.28,
    )
    if (
      t - lastStep > (wet ? 0.56 : speed > 5 ? 0.285 : 0.455) &&
      ((s.mode === 'foot' && speed > 1.2 && Math.abs(r.vertical) < 2.3) ||
        (s.cabin && r.walking))
    ) {
      burst(
        s.cabin ? 'deck' : wet ? 'swim' : life ? 'dirt' : 'dust',
        Math.sin(t * 6) * 0.22,
      )
      lastStep = t
    }
    if ((r.extract || r.collecting) && t - lastChip > 0.185) {
      burst('chip')
      lastChip = t
    }
    if (strength > 0.65 && t - lastRoll > 5.3) {
      burst('crack', Math.sin(t) * 0.8)
      lastRoll = t
    }
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      for (const a of decks) a.pause()
      ctx?.suspend()
    } else if (started) start()
  })
  function failure(type) {
    if (!ctx || !s.settings.audio) return
    const t = ctx.currentTime
    for (const d of decks) d.volume = 0
    engineGain.gain.setTargetAtTime(0, t, 0.06)
    wind.gain.setTargetAtTime(0, t, 0.3)
    burst(
      {
        gravity: 'crack',
        water: 'swim',
        heat: 'hatch',
        ice: 'chip',
        air: 'inhale',
        radiation: 'dust',
      }[type] || 'impact',
    )
    tone(type === 'gravity' ? 690 : 140, 24, 1.75)
    for (const off of [0, 0.17, 0.83, 1.06]) {
      const osc = ctx.createOscillator(),
        g = ctx.createGain()
      osc.frequency.setValueAtTime(82, t + off)
      osc.frequency.exponentialRampToValueAtTime(34, t + off + 0.17)
      g.gain.setValueAtTime(0.22, t + off)
      g.gain.exponentialRampToValueAtTime(0.0001, t + off + 0.21)
      osc.connect(g).connect(master)
      osc.start(t + off)
      osc.stop(t + off + 0.22)
    }
  }
  return { start, tone, burst, frame, failure }
}
