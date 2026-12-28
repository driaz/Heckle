import test from 'node:test'
import assert from 'node:assert/strict'
import { tail } from '../src/world63/tuning.js'
import { feedbackPlayer } from '../src/world63/game-sounds.js'
import { dumplingSquish, sample } from '../src/world63/effects.js'

for (const sampleRate of [44100,48000]) {
  test('every stomp squishes, Tiny gets a bigger one, and the star shimmers at '+sampleRate,()=>{
    const context = {sampleRate,currentTime:2,createBuffer(_,length) {
      const data = new Float32Array(length)
      return {data,getChannelData:()=>data}
    }}
    const played = []
    const squish = dumplingSquish(context)
    const sounds = new Map()
    const cue = feedbackPlayer(context,(...args)=>played.push(args),squish,sample,sounds)
    for (const kind of ['tiny','puffball','angry_dumpling_sa','grumpy_cube']) cue('stomp',kind)
    for (const [buffer] of played) assert.equal(buffer,squish)
    assert(played[0][1]>played[1][1] && played[0][2]<played[1][2])
    assert.deepEqual(played[1],played[2])
    assert.deepEqual(played[2],played[3])
    cue('star-collected')
    assert(played[4][0].data.length>sampleRate*1.5)
    for(const name of ['enemy-beaten','rusty-hurt','out-of-hearts','heart-restored']) cue(name)
    assert.equal(played.length,9)
    cue('swish')
    cue('tail','tiny')
    cue('tail','grumpy_cube')
    cue('tail-ready')
    cue('enemy-beaten','tail')
    const [swish,tiny,cube,ready,pop] = played.slice(9)
    assert.notEqual(swish[0],tiny[0])
    // Count upward crossings in three windows to catch hiss or a flat tone.
    const wave = swish[0].data
    function pitch(start) {
      const first = Math.round(start*sampleRate)
      let cycles = 0
      for (let i=first;i<first+.05*sampleRate;i++) {
        if (wave[i]<=0 && wave[i+1]>0) cycles++
      }
      return cycles/.05
    }
    const peak = pitch(.1)
    assert(peak>=620 && peak<=740)
    for (const edge of [pitch(.01),pitch(.19)]) {
      assert(edge>=480 && peak-edge>=20 && peak-edge<=180)
    }
    assert(tiny[2]>cube[2] && ready[1]<swish[1] && swish[1]<cube[1])
    assert.equal(pop[3],context.currentTime+tail.popTime)
    cue('gate-open')
    const gate = played.at(-1)[0].data
    assert(gate.length>=.5*sampleRate)
    for (const t of [0,.14,.27,.31]) {
      assert(gate.subarray(t*sampleRate,(t+.03)*sampleRate).some(v=>Math.abs(v)>.1))
    }
    for(const [{data}] of played) {
      assert(data.every(value=>Number.isFinite(value) && Math.abs(value)<=1))
      assert(data.some(value=>Math.abs(value)>.6))
      assert(data[0]===0 && data.at(-1)===0)
    }
    const recording = {}
    sounds.set('stomp',recording)
    cue('stomp','tiny')
    assert.equal(played.at(-2)[0],squish)
    assert.equal(played.at(-1)[0],recording)
  })
}
