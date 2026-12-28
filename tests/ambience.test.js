import test from 'node:test'
import assert from 'node:assert/strict'
import { startMeadowLoop } from '../src/world63/ambience.js'
import { ambience } from '../src/world63/tuning.js'

test('ambient audio joins both channels smoothly, keeps its duration and uses the shared master',()=>{
  const sampleRate = 1000, length = 60*sampleRate
  const channels = [.8,-.55].map(level=>Float32Array.from({length},(_,i)=>level*(i/length-.5)))
  const buffer = {sampleRate,length,numberOfChannels:2,getChannelData:i=>channels[i]}
  const master = {}
  let gain, starts = 0
  const context = {
    currentTime:4,
    createGain() {
      return {connect(output){ assert.equal(output,master) },gain:{
        linearRampToValueAtTime(volume,time){ gain=volume; assert(time>4) },
      }}
    },
    createBufferSource() {
      return {playbackRate:{},connect(node){ assert.equal(node.gain.value,0) },
        start(when,offset){ starts++; assert.equal(offset,ambience.crossfade) }}
    },
  }
  const source = startMeadowLoop(context,master,buffer)
  assert(source.loop && starts===1)
  assert.equal((length/sampleRate-source.loopStart)/source.playbackRate.value,60)
  assert(gain>0 && gain<.1)
  for (const data of channels) {
    assert(Math.abs(data.at(-1)-data[source.loopStart*sampleRate])<.0001)
    assert(data.every(x=>Math.abs(x*gain)<=ambience.peak))
  }
})
