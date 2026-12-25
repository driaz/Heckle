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
  const pitch = 2 ** (effects.jumpSemitones / 12)
  let phase = 0
  return sample(context, .225, (t, dt) => {
    const rise = 1 - Math.exp(-t*15)
    const hz = 220 + 105*Math.exp(-t*145) + 690*rise*rise
    phase += tau*hz*pitch*dt
    const edge = .28*Math.sin(phase*2) + .13*Math.sin(phase*3)
    return (Math.sin(phase) + edge*Math.exp(-t*22)) * Math.exp(-t*8 - (t/.18)**6)
  })
}

function foot(context) {
  const random = randomStream(6317)
  let soft = 0, bright = 0
  return sample(context, .15, (t, dt) => {
    // A soft, close boot impact and a short sole scuff on every surface.
    const noise = random(-1,1)
    soft += (noise-soft) * Math.min(1, dt*2600)
    bright += (noise-bright) * Math.min(1, dt*15500)
    const body = Math.sin(tau*138*t + 1.7*(1-Math.exp(-t*135)))
    const thud = (.42*body + 1.25*soft)*Math.exp(-t*46)
    const scuff = Math.exp(-t*88) + .38*Math.exp(-(((t-.026)/.012)**2))
    return thud + (bright-soft)*scuff
  })
}

export function movementEffects(context, output) {
  const jumpSound = bounce(context)
  const footstep = foot(context)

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
  function step(speed) {
    // Walk and run contacts can fall close together during a blend.
    if (context.currentTime - lastStep < .13) return
    lastStep = context.currentTime
    const weight = .48 + .52*Math.min(1, speed/movement.runSpeed)
    play(footstep, effects.step*weight*(.9 + .1*Math.random()), .96 + .08*Math.random())
  }
  return { jump, step }
}
