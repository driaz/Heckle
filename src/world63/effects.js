import { tau } from './model.js'
import { effects, movement } from './tuning.js'

// Render the jump once at the playback sample rate.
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

async function loadSteps(context) {
  const url = new URL('../../assets/audio/sfx/generic-run.wav', import.meta.url)
  const response = await fetch(url)
  if (!response.ok) throw new Error('Running sound unavailable')
  const run = await context.decodeAudioData(await response.arrayBuffer())
  const rate = run.sampleRate
  // The recording runs slower than Rusty. Keep its alternating steps in
  // order, but let each boot contact set the timing. Offsets are in ms.
  const starts = [72, 391, 720, 1041, 1369, 1682, 2010, 2331, 2660, 2976]
  const length = Math.round(.165 * rate)
  return starts.map(ms => {
    const start = Math.round(ms * rate / 1000)
    const clip = context.createBuffer(run.numberOfChannels, length, rate)
    let peak = 0
    for (let c = 0; c < run.numberOfChannels; c++) {
      const data = clip.getChannelData(c)
      run.copyFromChannel(data, c, start)
      for (let i = 0; i < length; i++) {
        data[i] *= Math.min(1, i/(.002*rate), (length-1-i)/(.015*rate))
        peak = Math.max(peak, Math.abs(data[i]))
      }
    }
    // Match the existing peak-level control without changing stereo balance.
    return { clip, peak: Math.max(peak, .01) }
  })
}

export function movementEffects(context, output) {
  const jumpSound = bounce(context)
  let steps = [], next = 0
  loadSteps(context).then(clips => { steps = clips }).catch(error => {
    console.warn('World 63 footsteps could not load', error)
  })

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
    if (!steps.length || context.currentTime - lastStep < .13) return
    lastStep = context.currentTime
    const { clip, peak } = steps[next]
    next = (next + 1) % steps.length
    const weight = .48 + .52*Math.min(1, speed/movement.runSpeed)
    play(clip, effects.step*weight/peak, 1)
  }
  return { jump, step }
}
