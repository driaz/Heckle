import { feedback, tail } from './tuning.js'
import { randomStream, tau } from './model.js'

// A glassy impact with an airy tail and scattered, inharmonic specks.
// Render once on load. No timer, extra audio context or per-spark source.
function shimmer(context,sample) {
  const random = randomStream(63109)
  const flecks = Array.from({length:38},()=>({
    start:random(0,.79), hz:random(1420,6170), decay:random(10,32),
  }))
  let soft = 0, wind = 0, phase = 0
  return sample(context,1.64,(t,dt)=>{
    const noise = random(-1,1)
    soft += (noise-soft)*(1-Math.exp(-4100*dt))
    wind += (soft-wind)*(1-Math.exp(-560*dt))
    phase += tau*dt*(530+360*(1-Math.exp(-12*t)))
    const glass = Math.sin(phase)+.52*Math.sin(phase*2.71)+.21*Math.sin(phase*4.34)
    let shine = 0
    for (const f of flecks) {
      const age = t-f.start
      if (age>=0 && age<.64) shine += Math.sin(tau*f.hz*age)*Math.exp(-f.decay*age)*(1-Math.exp(-550*age))
    }
    return .42*glass*Math.exp(-4.7*t)+.15*shine+
      1.25*(soft-wind)*(1-Math.exp(-13*t))*Math.exp(-3.7*t)
  })
}

// A wooden latch, two short overlapping hinge creaks and the offset
// thuds of the leaves meeting their stops. One buffer per audio context.
function gateSound(context,sample) {
  const random = randomStream(63086)
  let grain = 0, left = 0, right = 0
  function knock(t,hz) {
    if (t<0) return 0
    return (.7*Math.sin(tau*hz*t)+.32*Math.sin(tau*hz*2.71*t))*Math.exp(-32*t)
      +grain*1.8*Math.exp(-120*t)
  }
  return sample(context,.52,(t,dt)=>{
    grain += (random(-1,1)-grain)*(1-Math.exp(-9600*dt))
    const u = Math.min(1,t/.315)
    const sweep = Math.sin(Math.PI*u)
    left += tau*dt*(178+69*sweep+6*Math.sin(119*t))
    right += tau*dt*(152+57*sweep+8*Math.sin(146*t))
    const wood = Math.sin(left)+.6*Math.sin(2.01*left)+Math.sin(right)+.4*Math.sin(3*right)
    return .62*knock(t,335)+sweep*(.12*wood*(.75+.25*Math.sin(99*t))+.29*grain)
      +.74*knock(t-.264,108)+.62*knock(t-.303,133)
  })
}

export function feedbackPlayer(context,play,squish,sample,sounds) {
  const star = shimmer(context,sample)
  // Brief dry cues keep health and defeat audible before optional WAVs arrive.
  const random = randomStream(63112)
  function pop(duration,hz,sweep,air) {
    let phase = 0, noise = 0
    return sample(context,duration,(t,dt)=>{
      const u = t/duration
      noise += (random(-1,1)-noise)*(1-Math.exp(-6300*dt))
      phase += tau*dt*(hz+sweep*(1-u)**3)
      return (Math.sin(phase)+.25*Math.sin(2.15*phase)+air*noise)*(1-u)**2
    })
  }
  // Let the volume carry the spin. Two softly filtered air components
  // widen the tone around its centre without adding a hiss or vibrato.
  const breeze = randomStream(63122)
  const smoothing = 1-Math.exp(-tau*95/context.sampleRate)
  let x = 0, y = 0, softX = 0, softY = 0, whir = 0, phase = 0
  const swish = sample(context,tail.sweep,(t,dt)=>{
    const arc = Math.sin(Math.PI*t/tail.sweep)
    whir += tau*dt*(535+145*arc)
    x += (breeze(-1,1)-x)*smoothing
    y += (breeze(-1,1)-y)*smoothing
    softX += (x-softX)*smoothing
    softY += (y-softY)*smoothing
    const air = softX*Math.sin(whir)+softY*Math.cos(whir)
    return arc**2*(.68*Math.sin(whir)+.32*Math.sin(whir*.5)+12*air)
  })
  // Keep the percussive thwack distinct from the swing.
  const smack = sample(context,.18,(t,dt)=>{
    phase += tau*dt*(92+263*Math.exp(-59*t))
    const crack = random(-1,1)*Math.exp(-98*t)
    return 1.36*crack+(Math.sin(phase)+.42*Math.sin(2.63*phase))*Math.exp(-24*t)
  })
  const ready = pop(.058,940,680,.16)
  const fallback = new Map([
    ['gate-open',gateSound(context,sample)],
    ['rusty-hurt',pop(.32,83,266,1.2)], ['enemy-beaten',pop(.22,165,490,.85)],
    ['heart-restored',pop(.41,1120,-620,.04)], ['out-of-hearts',pop(1.03,58,362,.16)],
  ])
  return (name,kind)=>{
    const clip = sounds.get(name)
    if (name==='swish') play(swish,tail.swishGain,1)
    else if (name==='tail') play(smack,tail.smackGain,1/Math.sqrt(tail.mass[kind] ?? 1))
    else if (name==='tail-ready') play(ready,tail.readyGain,1)
    else if (name==='stomp') {
      const tiny = kind==='tiny'
      play(squish,tiny ? feedback.tinyStompLevel : feedback.stompLevel,
        tiny ? feedback.tinyStompRate : 1)
      if (clip) play(clip,feedback.soundLevel*.55,1)
    } else if (name==='star-collected') {
      play(star,feedback.starLevel,1)
      if (clip) play(clip,feedback.soundLevel*.68,1)
    } else {
      const buffer = clip ?? fallback.get(name)
      if (buffer) play(buffer,clip ? feedback.soundLevel : .19,1,
        name==='enemy-beaten' ? context.currentTime+(kind==='tail' ? tail.popTime : feedback.popTime) : 0)
    }
  }
}

export function gameSounds(context,play,squish,sample) {
  const urls = import.meta.glob('../../assets/audio/sfx/{rusty-hurt,stomp,enemy-beaten,heart-restored,out-of-hearts,star-collected}.wav',
    {eager:true,query:'?url',import:'default'})
  const sounds = new Map()
  for (const [path,url] of Object.entries(urls)) {
    const name = path.split('/').pop().slice(0,-4)
    fetch(url).then(response=>response.arrayBuffer()).then(bytes=>context.decodeAudioData(bytes))
      .then(buffer=>sounds.set(name,buffer)).catch(()=>console.warn('Could not decode '+name))
  }
  return feedbackPlayer(context,play,squish,sample,sounds)
}
