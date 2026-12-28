import test from 'node:test'
import assert from 'node:assert/strict'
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
