import { music } from './tuning.js'
import { startAmbience } from './ambience.js'
import { gameEffects } from './effects.js'

// Overlap the quiet lead-in with the tail in memory. The first pass plays
// the original introduction, subsequent passes jump past the overlap.
async function loopTrack(context, gain, track) {
  const url = track === 'cloud'
    ? new URL('../../ref/audio/Cloud-Hopping.wav', import.meta.url)
    : new URL('../../ref/audio/Sly-Sneaky-March.wav', import.meta.url)
  const response = await fetch(url)
  if (!response.ok) throw new Error('Music unavailable')
  const buffer = await context.decodeAudioData(await response.arrayBuffer())
  const fade = Math.round(buffer.sampleRate * .08)
  for (let c = 0; c < buffer.numberOfChannels; c++) {
    const samples = buffer.getChannelData(c)
    for (let i = 0; i < fade; i++) {
      const end = samples.length - fade + i
      const t = i / (fade - 1)
      samples[end] += (samples[i] - samples[end]) * t
    }
  }
  const source = context.createBufferSource()
  source.buffer = buffer
  source.loop = true
  source.loopStart = fade / buffer.sampleRate
  source.connect(gain)
  source.start()
}

export function startAudio(track) {
  const context = new AudioContext()
  const master = context.createGain()
  const gain = context.createGain()
  gain.gain.value = music.volume
  gain.connect(master)
  master.connect(context.destination)
  const effects = gameEffects(context, master)
  let muted = false, triedPad = false
  function volume() {
    master.gain.setTargetAtTime(muted || document.hidden ? 0 : 1, context.currentTime, .01)
  }
  master.gain.value = 0
  volume()
  document.addEventListener('visibilitychange', volume)

  const prompt = document.createElement('div')
  prompt.className = 'music-prompt'
  prompt.textContent = 'press any key or click to start'
  function unlock() {
    if (context.state !== 'running') context.resume().catch(() => document.body.append(prompt))
  }
  context.onstatechange = () => {
    if (context.state === 'running') prompt.remove()
  }
  // An origin with autoplay permission can play immediately. A blocked
  // resume may stay pending until a trusted gesture, even on a visible tab.
  unlock()
  const pending = setTimeout(() => {
    if (context.state !== 'running') document.body.append(prompt)
  }, 300)
  startAmbience(context,master).catch(error => {
    console.warn('World 63 ambience could not load',error)
  })
  loopTrack(context, gain, track).catch(error => {
    clearTimeout(pending)
    prompt.remove()
    console.warn('World 63 music could not load', error)
  })

  window.addEventListener('keydown', event => {
    if (event.repeat || event.ctrlKey || event.metaKey || event.altKey ||
        event.target?.matches?.('input, textarea, button')) return
    if (event.code === 'KeyM') {
      muted = !muted
      volume()
    }
    unlock()
  })
  window.addEventListener('pointerdown', unlock)
  window.addEventListener('click', unlock)

  function gamepadInput() {
    if (triedPad) return
    triedPad = true
    unlock()
  }
  function setMusicScale(scale) {
    gain.gain.setTargetAtTime(music.volume * scale, context.currentTime, scale < 1 ? .05 : .22)
  }
  return { gamepadInput, setMusicScale, ...effects }
}
