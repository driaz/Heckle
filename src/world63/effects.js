import { randomStream, tau } from './model.js'
import { effects, movement } from './tuning.js'

// Render short mono samples once. Playing a step only needs a source and gain.
function sample(context, seconds, render) {
  const rate = context.sampleRate
  const buffer = context.createBuffer(1, Math.ceil(rate*seconds), rate)
  const data = buffer.getChannelData(0)
  let peak = 0
  for (let i = 0; i < data.length; i++) {
    const t = i/rate
    const fade = Math.min(1, t/.001, (data.length-1-i)/(.009*rate))
    data[i] = render(t, 1/rate) * fade
    peak = Math.max(peak, Math.abs(data[i]))
  }
  for (let i = 0; i < data.length; i++) data[i] /= peak
  return buffer
}

function bounce(context) {
  // A quick compression into one curved upward squeak. The brighter
  // harmonics fall away early, leaving a soft, rounded tip to the glide.
  let phase = 0
  return sample(context, .225, (t, dt) => {
    const rise = 1 - Math.exp(-t*15)
    const hz = 220 + 105*Math.exp(-t*145) + 690*rise*rise
    phase += tau*hz*dt
    const edge = .28*Math.sin(phase*2) + .13*Math.sin(phase*3)
    return (Math.sin(phase) + edge*Math.exp(-t*22)) * Math.exp(-t*8 - (t/.18)**6)
  })
}

function foot(context, surface, random) {
  const grass = surface === 'grass', wood = surface === 'wood'
  const base = random(115, 145)
  const ring = wood ? random(330,420) : random(900,1170)
  const toe = random(.018,.034)
  let soft = 0, bright = 0, rustle = 0
  return sample(context, .17, (t, dt) => {
    // Two filtered noise bands from the same impact. A delayed toe tap
    // breaks up the initial heel strike, with a longer brush through turf.
    const noise = random(-1,1)
    soft += (noise-soft) * Math.min(1, dt*2600)
    bright += (noise-bright) * Math.min(1, dt*19000)
    const body = Math.sin(tau*base*t + 1.7*(1-Math.exp(-t*135)))
    const thud = (.49*body + 1.25*soft)*Math.exp(-t*42)
    const tap = Math.exp(-t*160) + (t >= toe ? .52*Math.exp((toe-t)*115) : 0)
    const grit = bright-soft
    if (grass) {
      if (random() < dt*155) rustle = random(.3, 1)
      rustle *= Math.exp(-dt*190)
      return thud + grit*(.32 + rustle)*Math.exp(-t*19) + .22*grit*tap
    }
    const knock = Math.sin(tau*ring*t) + .47*Math.sin(tau*ring*1.57*t)
    return thud + knock*(wood ? .46 : .24)*Math.exp(-t*(wood ? 47 : 86))
      + grit*tap*(wood ? .8 : 1.55)
  })
}

export function movementEffects(context, output) {
  const jumpSound = bounce(context)
  const random = randomStream(6317)
  const banks = {}
  for (const surface of ['grass', 'stone', 'wood']) {
    banks[surface] = {
      clips: Array.from({length: 5}, () => foot(context, surface, random)),
      last: -1,
    }
  }

  function play(buffer, volume, rate) {
    // Never queue stale moves behind the browser's autoplay gate.
    if (context.state !== 'running' || document.hidden) return
    const source = context.createBufferSource()
    const level = context.createGain()
    source.buffer = buffer
    source.playbackRate.value = rate
    level.gain.value = volume
    source.connect(level)
    level.connect(output)
    source.start()
  }

  function jump(double) {
    play(jumpSound, effects.jump, double ? 1.17 : 1)
  }

  let lastStep = -Infinity
  function step(surface, speed) {
    // Walk and run contacts can fall close together during a blend.
    if (context.currentTime - lastStep < .13) return
    lastStep = context.currentTime
    const bank = banks[surface]
    const count = bank.clips.length
    const next = bank.last < 0 ? Math.floor(Math.random()*count)
      : (bank.last + 1 + Math.floor(Math.random()*(count-1))) % count
    bank.last = next
    const weight = .48 + .52*Math.min(1, speed/movement.runSpeed)
    play(bank.clips[next], effects.step*weight*(.9 + .1*Math.random()), .96 + .08*Math.random())
  }
  return { jump, step }
}
