import { gameSounds } from './game-sounds.js'
import { randomStream, tau } from './model.js'
import { effects, movement, troublemakers } from './tuning.js'

// Render each synthesized effect once at the playback sample rate.
export function sample(context, seconds, render) {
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

function boing(context) {
  // One continuous twang. Each upward pitch sweep swells in volume, then
  // dips before the next, slightly quicker and softer, rebound.
  let phase = 0
  return sample(context, .59, (t, dt) => {
    const cycle = Math.min(3, 5*t + 1.6*t*t)
    const swell = Math.sin(Math.PI*cycle)**2
    const hz = 310 - 32*t - 196*Math.cos(tau*cycle)*Math.exp(-2.3*t)
    phase += tau*hz*dt
    const ring = .29*Math.sin(2.02*phase) + .12*Math.sin(3.09*phase)
    const envelope = (.24 + .76*swell)*Math.exp(-2.9*t - (t/.53)**14)
    return (Math.sin(phase) + ring*Math.exp(-5*t)) * envelope
  })
}

// Tiny sounds bigger than he looks. A brief snarl settles into a low
// chest rumble, with enough midrange to carry on small speakers.
function growl(context) {
  const random = randomStream(6309)
  function resonance(width) {
    const r = Math.exp(-Math.PI*width/context.sampleRate)
    let prev = 0, older = 0
    return (input, hz) => {
      const angle = tau*hz/context.sampleRate
      const y = 2*r*Math.cos(angle)*prev - r*r*older + (1-r)*Math.sin(angle)*input
      older = prev
      prev = y
      return y
    }
  }
  const chest = resonance(150), mouth = resonance(240), rasp = resonance(470)
  let phase = 0, flutter = 0, rumble = 0
  return sample(context, .43, (t, dt) => {
    const air = random(-1,1)
    const bite = Math.exp(-7*t)
    flutter += (air-flutter)*(1-Math.exp(-620*dt))
    rumble += tau*(21 + 4*Math.sin(tau*5*t) + 27*flutter)*dt
    const grit = Math.sin(rumble)
    phase += tau*(96 + 42*bite + 11*grit + 140*flutter)*dt
    const pulse = Math.exp(8*(Math.cos(phase)-1)) - .143
    const source = pulse*(.9 + .36*Math.sin(.5*phase)) + air*(.26 + .32*bite)
    const sound = chest(source,320+125*bite+37*grit) + .76*mouth(source,790+230*bite+80*grit)
      + (.24+.28*bite)*rasp(source,1730+210*grit)
    const envelope = (1-Math.exp(-84*t))*Math.exp(-1.65*t - (t/.345)**7)
    return Math.tanh(4.5*sound)*(.76 + .24*grit)*envelope
  })
}

// A tiny padded thump and a short brush of grass. Use different contacts
// for each foot so the rapid patter doesn't sound like a ticking clock.
function paw(context, seed, hz) {
  const random = randomStream(seed)
  let brush = 0
  return sample(context, .084, (t, dt) => {
    brush += (random(-1,1)-brush)*(1-Math.exp(-tau*1350*dt))
    const tap = Math.sin(tau*hz*t + 4*(1-Math.exp(-110*t)))
    const pad = tap + .21*Math.sin(tau*hz*1.67*t)
    return (.62*pad*Math.exp(-64*t) + brush*Math.exp(-42*t)) * (1-Math.exp(-335*t))
  })
}

// Soft belly contact, then tufts of grass brushing past at decreasing speed.
export function tinySlide(context) {
  const { land, slide } = troublemakers.dive
  const duration = slide-land
  const random = randomStream(6348)
  let soft = 0, bright = 0, rustle = 0, pulse = 0
  return sample(context,duration,(t,dt) => {
    const speed = Math.max(0,1-t/duration)
    const noise = random(-1,1)
    soft += (noise-soft)*(1-Math.exp(-tau*320*dt))
    bright += (noise-bright)*(1-Math.exp(-tau*(720+1820*speed)*dt))
    if (random() < dt*125*speed) rustle = random(.2,.8)
    rustle *= Math.exp(-100*dt)
    pulse += tau*(105+110*Math.exp(-55*t))*dt
    const pat = (.44*Math.sin(pulse)+.64*soft)*Math.exp(-43*t)
    const swish = (.77+rustle)*(bright-soft)+.4*soft
    return (pat+swish*speed**.76)*(1-Math.exp(-275*t))
  })
}

// A padded impact, air squeezed out of the dough, then a little release
// as the body recovers. Render once and vary the speed on each landing.
export function dumplingSquish(context) {
  const random = randomStream(6317)
  let thump = 0, squeak = 0, soft = 0, air = 0, wobble = 0
  return sample(context,.19,(t,dt) => {
    const noise = random(-1,1)
    soft += (noise-soft)*(1-Math.exp(-tau*390*dt))
    air += (noise-air)*(1-Math.exp(-tau*1450*dt))
    wobble += (noise-wobble)*(1-Math.exp(-tau*67*dt))
    thump += tau*(91+156*Math.exp(-61*t))*dt
    const squeeze = Math.exp(-(((t-.052)/.038)**2))
    const release = Math.exp(-(((t-.112)/.025)**2))
    squeak += tau*(365-197*squeeze+153*release+140*wobble)*dt
    const body = (.82*Math.sin(thump)+.55*soft)*Math.exp(-36*t)
    const rubber = Math.sin(squeak)+.22*Math.sin(2*squeak)
    const puff = (.32*rubber + .95*(air-soft))*(.86*squeeze+.42*release)
    return (body+puff)*(1-Math.exp(-360*t))
  })
}

// A soft burst of air under a short rising squeak as the feet lift.
function puffHop(context) {
  const random = randomStream(6368)
  let low = 0, air = 0, phase = 0
  return sample(context,.19,(t,dt) => {
    const noise = random(-1,1)
    low += (noise-low)*(1-Math.exp(-tau*380*dt))
    air += (noise-air)*(1-Math.exp(-tau*1870*dt))
    const lift = 1-Math.exp(-16*t)
    phase += tau*(224+414*lift*lift+42*Math.exp(-90*t))*dt
    const puff = (air-.55*low)*Math.exp(-20*t)
    const spring = Math.sin(phase)+.13*Math.sin(2*phase)
    return (1-Math.exp(-190*t))*(.85*puff+.48*spring*Math.exp(-12*t-(t/.145)**5))
  })
}

// Five soft sweeps per second at normal speed. The moving band of air
// passes the listener once per turn, with a quieter flutter on the far side.
export function puffWhirl(context) {
  const random = randomStream(6357)
  let low = 0, high = 0, flutter = 0
  return sample(context,1,(t,dt) => {
    const angle = tau*5*t
    const pass = (.5-.5*Math.cos(angle))**2
    const air = random(-1,1)
    low += (air-low)*(1-Math.exp(-tau*310*dt))
    high += (air-high)*(1-Math.exp(-tau*(900+1820*pass)*dt))
    flutter += (air-flutter)*(1-Math.exp(-tau*55*dt))
    const phase = tau*265*t-12*Math.sin(angle)+6*Math.cos(angle)+1.2*flutter
    const hum = Math.sin(phase)+.17*Math.sin(phase*2)
    return (.40+.60*pass)*((high-low)*1.32+.62*low+.23*hum)
  })
}

// One continuous source through takeoff and touchdown. The attack owns
// the stop, so neither a short collision nor a long miss needs a timer.
export function puffEffects(context, output, play) {
  const hop = puffHop(context)
  const pitch = randomStream(6378)
  function hopPuff(turn,distance) {
    if (distance >= 6) return
    const near = (1-(distance/6)**2)**2
    play(hop,effects.puffHop*near*(turn ? .6 : 1),pitch(.95,1.05)*(turn ? 1.1 : 1))
  }
  const buffer = puffWhirl(context)
  let source, level
  function stopWhirl() {
    if (!source) return
    const now = context.currentTime
    level.gain.cancelScheduledValues(now)
    level.gain.setValueAtTime(level.gain.value,now)
    level.gain.linearRampToValueAtTime(0,now+.012)
    source.stop(now+.012)
    source = level = null
  }
  function whirl(distance,turnsPerSecond) {
    if (context.state !== 'running' || globalThis.document?.hidden || distance >= 9) {
      stopWhirl()
      return
    }
    const now = context.currentTime
    // Compress the upper octave so the faster roll still climbs in pitch.
    const speed = turnsPerSecond>7 ? 1.4+.06*(turnsPerSecond-7) : Math.max(.5,turnsPerSecond/5)
    if (!source) {
      source = context.createBufferSource()
      source.buffer = buffer
      source.loop = true
      source.playbackRate.value = speed
      level = context.createGain()
      level.gain.value = 0
      source.connect(level).connect(output)
      source.start()
    }
    source.playbackRate.setTargetAtTime(speed,now,.025)
    level.gain.setTargetAtTime(effects.whirl*(1-(distance/9)**2)**2,now,.015)
  }
  return { whirl, stopWhirl, puffHop: hopPuff }
}

// A padded block hitting turf. A fast pitch fall supplies the weight,
// with a short wooden knock above it for smaller speakers.
export function cubeSlam(context) {
  const random = randomStream(6373)
  let bass = 0, knock = 0, low = 0, grit = 0
  return sample(context,.29,(t,dt) => {
    const noise = random(-1,1)
    low += (noise-low)*(1-Math.exp(-tau*240*dt))
    grit += (noise-grit)*(1-Math.exp(-tau*1850*dt))
    bass += tau*(66+115*Math.exp(-74*t))*dt
    knock += tau*(174+78*Math.exp(-95*t))*dt
    const hit = (.82*Math.sin(bass)+.62*low)*Math.exp(-18*t)
    const block = (.48*Math.sin(knock)+.22*Math.sin(knock*1.62))*Math.exp(-34*t)
    const turf = (grit-low)*(.78*Math.exp(-68*t)+.26*Math.exp(-19*t))
    return Math.tanh(1.4*(hit+block+turf))*(1-Math.exp(-880*t))
  })
}

// A little rubbery pitch bend under a soft brush of felt. Mirror the
// bend on alternate leans so the pair sounds like one rocking motion.
function cubeWobble(context, side) {
  const random = randomStream(6380+side)
  let phase = 0, soft = 0, brush = 0
  return sample(context,.178,(t,dt) => {
    const noise = random(-1,1)
    soft += (noise-soft)*(1-Math.exp(-tau*420*dt))
    brush += (noise-brush)*(1-Math.exp(-tau*1330*dt))
    const bend = Math.sin(tau*(t/.188-.13))
    phase += tau*(305+side*13+side*48*bend+32*Math.exp(-42*t))*dt
    const rubber = Math.sin(phase)+.14*Math.sin(2*phase)
    const envelope = (1-Math.exp(-68*t))*Math.exp(-((t-.052)**2)/.0038)
    return envelope*(.62*rubber+.68*soft+.31*(brush-soft))
  })
}

// Share the balance and the buffers with the isolated plaza preview.
export function cubeEffects(context, play) {
  const slamSound = cubeSlam(context)
  const left = cubeWobble(context,1), right = cubeWobble(context,-1)
  function wobble(isLeft, distance) {
    if (distance >= 4.5) return
    play(isLeft ? left : right, effects.wobble*(1-(distance/4.5)**2)**2, 1)
  }
  function slam(distance) {
    if (distance >= 8) return
    play(slamSound, effects.slam*(1-(distance/8)**2)**2, 1)
  }
  return { wobble, slam }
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

// Recreate the six contacts in the approved soft-grass audition. Render
// at its original 48 kHz so the seeded rustle is the same on every device.
// Each row sets noise seed, boot frequency, toe delay, playback rate and trim.
const contacts = [
  [2980637140, 144.106, .029104, 1.026239, 1.671],
  [2355041119, 129.675, .026773,  .962502, 1.684],
  [2980637140, 144.106, .029104, 1.018521, 1.605],
  [ 384016707, 128.529, .019431, 1.026004, 1.430],
  [ 522655130, 135.527, .019947, 1.036806, 1.577],
  [2355041119, 129.675, .026773,  .985412, 1.701],
]

function grassStep(context, [seed, hz, toe, speed, trim]) {
  const rate = 48000
  const random = randomStream(seed)
  const raw = new Float32Array(.17*rate)
  let soft = 0, bright = 0, rustle = 0
  for (let i = 0; i < raw.length; i++) {
    const t = i/rate
    const noise = random(-1,1)
    soft += (noise-soft)*2600/rate
    bright += (noise-bright)*19000/rate
    if (random() < 155/rate) rustle = random(.3, 1)
    rustle *= Math.exp(-190/rate)
    const body = Math.sin(tau*hz*t + 1.7*(1-Math.exp(-135*t)))
    const thud = (.49*body + 1.25*soft)*Math.exp(-42*t)
    const tap = Math.exp(-160*t) + (t >= toe ? .52*Math.exp((toe-t)*115) : 0)
    const brush = (bright-soft)*((.32+rustle)*Math.exp(-19*t) + .22*tap)
    raw[i] = (thud+brush)*Math.min(1, t/.001, (raw.length-1-i)/(.009*rate))
  }

  // Pitch first, then apply both softening passes. Keep the reduced
  // peaks instead of normalizing away the gentler attack.
  const clip = context.createBuffer(1, Math.ceil((raw.length-1)/speed), rate)
  const data = clip.getChannelData(0)
  for (let i = 0; i < data.length; i++) {
    const x = i*speed, j = Math.floor(x)
    data[i] = trim*(raw[j] + (raw[j+1]-raw[j])*(x-j))
  }
  soften(data, rate, 2200, .74, .015, .28)
  soften(data, rate, 1600, .39, .022, .63)
  return clip
}

function soften(data, rate, cutoff, mix, attack, initial) {
  const alpha = 1-Math.exp(-tau*cutoff/rate)
  let low = 0, low2 = 0
  for (let i = 0; i < data.length; i++) {
    low += alpha*(data[i]-low)
    low2 += alpha*(low-low2)
    const u = Math.min(1, i/(rate*attack))
    const gain = initial + (1-initial)*u*u*(3-2*u)
    data[i] = (data[i] + mix*(low2-data[i]))*gain
  }
}

async function loadCoin(context) {
  const response = await fetch('/audio/coin.wav')
  if (!response.ok) throw new Error('Coin sound unavailable')
  const sound = await context.decodeAudioData(await response.arrayBuffer())
  const rate = sound.sampleRate
  const clip = context.createBuffer(sound.numberOfChannels, Math.round(rate*.32), rate)
  // The two strikes in the recording are about 785 and 1400 Hz. Retune
  // them to an octave, changing speed in the dip just before strike two.
  const body = 980
  const first = body/785, second = 2*body/1400
  const split = .105*rate/first
  for (let c = 0; c < sound.numberOfChannels; c++) {
    const source = sound.getChannelData(c)
    function read(x) {
      if (x < 0 || x >= source.length-1) return 0
      const j = Math.floor(x)
      return source[j] + (source[j+1]-source[j])*(x-j)
    }
    const data = clip.getChannelData(c)
    let soft = 0
    const smoothing = 1-Math.exp(-tau*4500/rate)
    for (let i = 0; i < data.length; i++) {
      const t = i/rate
      const ring = read(Math.min(i, split)*first + Math.max(0, i-split)*second)
      soft += smoothing*(ring-soft)
      // A quiet resonance blooms under the second strike and dies away
      // with the sparkles. Keep the first contact short and rounded.
      const age = Math.max(0, (i-split)/rate)
      const phase = tau*body*age
      const bloom = (1-Math.exp(-age*95))*Math.exp(-age*12)
      const shimmer = bloom*(.15*Math.sin(phase) + .075*Math.sin(3.01*phase))
      const fade = Math.min(1, t/.003, (data.length-1-i)/(.08*rate))
      data[i] = (.92*soft + shimmer)*fade
    }
  }
  return clip
}

export function gameEffects(context, output) {
  const jumpSound = bounce(context)
  const springSound = boing(context)
  const squishSound = dumplingSquish(context)
  const squishRate = randomStream(6391)
  const alertSound = growl(context)
  const skid = tinySlide(context)
  const left = paw(context, 6361, 223)
  const right = paw(context, 6316, 195)
  const steps = contacts.map(contact => grassStep(context, contact))
  let next = 0
  let coinSound, nextCoin = 0
  loadCoin(context).then(clip => { coinSound = clip }).catch(error => {
    console.warn('World 63 coin sound could not load', error)
  })

  function play(buffer, volume, rate, when = 0) {
    // Never queue stale moves behind the browser's autoplay gate.
    if (context.state !== 'running' || document.hidden) return
    const source = context.createBufferSource()
    const level = context.createGain()
    source.buffer = buffer
    source.playbackRate.value = rate
    level.gain.value = volume
    source.connect(level)
    level.connect(output)
    source.start(when)
    return true
  }

  function coin() {
    if (!coinSound) return
    // Overlapping pickups can register in a single simulation tick.
    const when = Math.max(context.currentTime, nextCoin)
    if (play(coinSound, effects.coin, 1, when)) nextCoin = when + .055
  }

  function jump(double) {
    play(jumpSound, effects.jump, double ? 1.17 : 1)
  }

  let lastStep = -Infinity
  function step(speed) {
    // Walk and run contacts can fall close together during a blend.
    if (context.currentTime - lastStep < .13) return
    lastStep = context.currentTime
    const clip = steps[next]
    next = (next + 1) % steps.length
    const weight = .48 + .52*Math.min(1, speed/movement.runSpeed)
    play(clip, effects.step*weight, 1)
  }
  function spring() {
    play(springSound, effects.spring, 1)
  }
  function alert() {
    play(alertSound, effects.alert, 1)
  }
  function patter(isLeft, distance) {
    const near = 1/(1+.11*distance*distance)
    play(isLeft ? left : right, effects.patter*near, 1)
  }
  function slide(distance) {
    if (distance < 5) play(skid, effects.slide*(1-(distance/5)**2)**2, 1)
  }
  function squish(turn, distance) {
    if (distance >= 7) return
    const near = (1-(distance/7)**2)**2
    play(squishSound, effects.squish*near*(turn ? .58 : 1), squishRate(.94,1.05)*(turn ? 1.1 : 1))
  }
  return { cue:gameSounds(context,play,squishSound,sample), jump, step, coin, spring, alert, patter, slide, squish, ...puffEffects(context,output,play), ...cubeEffects(context,play) }
}
