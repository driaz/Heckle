import assert from 'node:assert/strict'
import test from 'node:test'
import { Vector3 } from 'three'
import { createWorld } from '../src/world63/world.js'
import { createPlayer } from '../src/world63/controller.js'
import { finishPoint, touchesStar } from '../src/world63/finish.js'
import { start } from '../src/world63/route.js'

import { goal } from '../src/world63/tuning.js'
import { createRun } from '../src/world63/run.js'
import { coinCounter } from '../src/world63/coins.js'
const surfaces = []
const { coins } = createWorld(null,surfaces)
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
