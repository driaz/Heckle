import assert from 'node:assert/strict'
import test from 'node:test'
import { Vector3 } from 'three'
import { createWorld } from '../src/world63/world.js'
import { createPlayer } from '../src/world63/controller.js'
import { finishPoint, touchesStar } from '../src/world63/finish.js'
import { start } from '../src/world63/route.js'

import { goal } from '../src/world63/tuning.js'
import { gameClock } from '../src/world63/game-clock.js'
import { createRun } from '../src/world63/run.js'
import { coinCounter } from '../src/world63/coins.js'
const surfaces = []
const { coins, scene } = createWorld(null,surfaces)
const star = finishPoint(surfaces,goal)

test('a fly-by from outside the fort cannot win, a landing behind the wall can',()=>{
  const events = []
  const p = createPlayer(surfaces,start,name=>events.push(name))
  p.position.copy(star)
  assert(!touchesStar(p,star,goal))
  for(let i=0;i<60;i++) p.step({})
  assert.equal(p.island,59)
  assert(touchesStar(p,star,goal))
  assert.deepEqual(events,['reached-the-fort'])
  p.position.copy(star).add(new Vector3(0,1.5,0))
  assert(!touchesStar(p,star,goal))
  p.reset()
  assert(!p.reachedFort)
  assert(!touchesStar(p,star,goal))
})

test('star freezes patrols, awards once, and replay restores the full run',()=>{
  const events = []
  const player = createPlayer(surfaces,start,()=>{})
  const counter = coinCounter(coins)
  let updates = 0
  const patrols = {walkers:[],hoppers:[],update() { updates++ }}
  const run = createRun({player,patrols,surfaces,counter,star,emit:(...e)=>events.push(e)})
  counter.collect(coins[0].placements[0][0])
  run.hearts = 2
  run.beaten = 3
  player.position.copy(star)
  for(let i=0;i<60;i++) run.step({})
  assert.equal(run.phase,'won')
  const stopped = updates
  for(let i=0;i<300;i++) run.step({})
  assert.equal(updates,stopped)
  assert.equal(run.phase,'results')
  assert.deepEqual(events,[['star',{time:run.time,coins:1,hearts:2}]])
  run.step({replay:true})
  assert.equal(run.phase,'playing')
  assert.equal(run.time+run.beaten+counter.count,0)
  assert.equal(run.hearts,5)
  assert.equal(player.island,0)
  assert(!player.reachedFort)
})

for (const fps of [15,30,60,120]) {
  test('the double gate opens once, lets Rusty walk to the star and rests ajar on replay at '+fps+' fps',()=>{
    const gate = surfaces.find(s=>s.gate).gate
    const player = createPlayer(surfaces,start,()=>{})
    const sounds = []
    const run = createRun({player,surfaces,star,emit(){},
      patrols:{walkers:[],hoppers:[],update(){}},
      audio:{cue(name){sounds.push(name)},stopWhirl(){}},
      counter:{count:0,collect(){},reset(){}}})
    const advance = gameClock(run)
    run.reset()
    player.position.copy(gate.origin).add(new Vector3(0,.12,1.58))
    player.velocity.y = -1
    for(let i=0;i<fps && run.phase==='playing';i++) advance(1/fps,{z:-1})
    assert.equal(run.phase,'won')
    assert(gate.passable && player.reachedFort && player.grounded)
    assert.deepEqual(sounds,['gate-open'])
    assert(!scene.getObjectByName('Light through the gate').visible)
    for (const name of ['West gate leaf','East gate leaf']) {
      const leaf = scene.getObjectByName(name)
      const tip = new Vector3(-leaf.position.x,0,0).applyQuaternion(leaf.quaternion)
      assert(tip.z<-.64 && Math.abs(tip.x)<.01)
    }
    for(let i=0;i<fps*2;i++) advance(1/fps,{})
    advance(1/fps,{replay:true})
    assert(!gate.passable && run.phase==='playing')
    const west = scene.getObjectByName('West gate leaf').rotation.y
    const east = scene.getObjectByName('East gate leaf').rotation.y
    assert(west>0 && west<Math.PI/4 && east===-west)
    assert(scene.getObjectByName('Light through the gate').visible)
  })
}

test('the jambs stay solid and the lintel stops a jump inside the passage',()=>{
  const gate = surfaces.find(s=>s.gate).gate
  const player = createPlayer(surfaces,start,()=>{})
  for (const side of [-1,1]) {
    player.reset()
    player.position.copy(gate.origin).add(new Vector3(.74*side,.13,1.4))
    for (let i=0;i<80;i++) player.step({z:-1})
    assert(!gate.passable && player.position.z>gate.origin.z)
  }
  player.reset()
  player.position.copy(gate.origin).add(new Vector3(.2,.13,1.4))
  for (let i=0;i<90 && player.position.z>gate.origin.z-.45;i++) player.step({z:-1})
  assert(gate.passable)
  for (let i=0;i<50;i++) {
    player.step({pressed:i===0,held:true})
    assert(player.position.y<gate.origin.y+.27)
  }
  assert(player.grounded)
  player.reset()
})
