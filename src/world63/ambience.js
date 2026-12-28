import { ambience } from './tuning.js'

// Crossfade the breeze at the seam in memory. Keep the original WAV intact
// and compensate for the overlap so a minute-long recording loops each minute.
export function startMeadowLoop(context,output,buffer) {
  const overlap = Math.min(Math.round(buffer.sampleRate*ambience.crossfade),Math.floor(buffer.length/4))
  let sum = 0, peak = 0
  for (let c=0;c<buffer.numberOfChannels;c++) {
    const data = buffer.getChannelData(c)
    for (let i=0;i<overlap;i++) {
      const j = data.length-overlap+i
      const angle = Math.PI*.5*i/(overlap-1)
      data[j] = data[j]*Math.cos(angle)+data[i]*Math.sin(angle)
    }
    for (let i=0;i<data.length;i++) {
      const value = data[i]
      sum += value*value
      peak = Math.max(peak,Math.abs(value))
    }
  }
  const rms = Math.sqrt(sum/(buffer.length*buffer.numberOfChannels))
  // The supplied meadow WAV peaks below -44 dBFS. Permit positive
  // gain for quiet recordings, but always limit the loudest bird call.
  const volume = peak ? Math.min(ambience.rms/rms,ambience.peak/peak) : 0
  const level = context.createGain()
  level.gain.setValueAtTime(0,context.currentTime)
  level.gain.linearRampToValueAtTime(volume,context.currentTime+1.2)
  level.connect(output)
  const source = context.createBufferSource()
  source.buffer = buffer
  source.loop = true
  source.loopStart = overlap/buffer.sampleRate
  source.playbackRate.value = 1-overlap/buffer.length
  source.connect(level)
  source.start(0,source.loopStart)
  return source
}

export async function startAmbience(context,output) {
  // Accept the Sound export directly, or the descriptive local filename.
  const clips = import.meta.glob('../../assets/audio/ambience/{meadow,music-60s-f4cddfec3807}.wav',
    {eager:true,query:'?url',import:'default'})
  const url = Object.values(clips)[0]
  if (!url) return
  const response = await fetch(url)
  if (!response.ok) throw Error('Meadow ambience unavailable')
  const buffer = await context.decodeAudioData(await response.arrayBuffer())
  startMeadowLoop(context,output,buffer)
}
