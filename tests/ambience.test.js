import test from 'node:test'
import { readFile } from 'node:fs/promises'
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
        setValueAtTime(value){this.value=value},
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

test('the shipped meadow WAV stays near −62 dBFS RMS and below the peak limit',async()=>{
  const wav = await readFile(new URL('../assets/audio/ambience/meadow.wav',import.meta.url))
  assert.equal(wav.toString('ascii',0,4),'RIFF')
  assert.equal(wav.toString('ascii',36,40),'data')
  assert.equal(wav.readUInt16LE(20),1)
  assert.equal(wav.readUInt16LE(22),2)
  assert.equal(wav.readUInt16LE(34),16)
  const sampleRate = wav.readUInt32LE(24)
  const length = (wav.length-44)/4
  assert.equal(length/sampleRate,60)
  const channels = [new Float32Array(length),new Float32Array(length)]
  for (let i=0;i<length;i++) {
    channels[0][i] = wav.readInt16LE(44+i*4)/32768
    channels[1][i] = wav.readInt16LE(46+i*4)/32768
  }
  let gain
  const context = {
    currentTime:0,
    createGain:()=>({connect(){},gain:{setValueAtTime(){},linearRampToValueAtTime(v){gain=v}}}),
    createBufferSource:()=>({connect(){},playbackRate:{},start(){}}),
  }
  const source = startMeadowLoop(context,{},{
    length,sampleRate,numberOfChannels:2,getChannelData:i=>channels[i],
  })
  const start = Math.round(source.loopStart*sampleRate)
  assert.equal((length-start)/sampleRate/source.playbackRate.value,60)
  let energy = 0, peak = 0
  for (const data of channels) {
    // The wrap must reproduce the recording's own adjacent samples.
    assert.equal(data.at(-1),data[start-1])
    for (let i=start;i<length;i++) {
      const value = data[i]*gain
      energy += value*value
      peak = Math.max(peak,Math.abs(value))
    }
  }
  const rms = Math.sqrt(energy/(2*(length-start)))
  assert(Math.abs(20*Math.log10(rms) - (-62)) < 1)
  assert(peak<=ambience.peak+1e-7)
})
