import assert from 'node:assert/strict'
import test from 'node:test'
import { Group, Vector3 } from 'three'
import { createPlayer, tick } from '../src/world63/controller.js'
import { rectangle } from '../src/world63/collision.js'
import { createRun } from '../src/world63/run.js'
import { combat } from '../src/world63/tuning.js'
import { coinCounter } from '../src/world63/coins.js'

function fixture(kind='grumpy_cube',x=.4) {
  const lawn = rectangle(new Vector3(),30,30)
  lawn.island = 0
  const surfaces = [lawn], events = []
  const emit = (...event) => events.push(event)
  const player = createPlayer(surfaces,new Vector3(),emit)
  const actor = new Group()
  actor.position.x = x
  const npc = { actor, path:{name:kind,island:0,height:.6}, state:'slam',
    impact() { this.state='recoil' }, reset() { this.state='slam' } }
  const patrols = { walkers:[], hoppers:[npc], update() {} }
  const placements = Array.from({length:25},(_,i)=>[new Vector3(i+1,.5,2),.15,0])
  const counter = coinCounter([{ placements, batches:[] }])
  const run = createRun({ player, patrols, surfaces, counter, emit })
  run.time = combat.calm
  return { run, npc, patrols, player, counter, events, surfaces }
}

for (const fps of [15,30,60,120]) {
  function frame(run,input={}) {
    for (let n=0;n<120/fps;n++) run.step(input)
  }
  test('one heart for cube body and grounded ring at '+fps+' fps',()=>{
    const {run,npc,player,events} = fixture()
    frame(run)
    assert.equal(run.hearts,4)
    npc.slamRadius = 1.5
    for (let i=0;i<2*fps;i++) {
      player.position.x = 0
      frame(run)
    }
    assert.equal(events.filter(([name])=>name==='hit').length,1)
    assert.equal(run.hearts,4)
  })
  test('stomp wins over a charge, cancels it and restores flip at '+fps+' fps',()=>{
    const {run,npc,player,events} = fixture('puffball',0)
    npc.state = 'roll'
    player.step({pressed:true,held:true})
    player.step({pressed:true,held:true})
    player.position.y = .68
    player.velocity.y = -25
    frame(run,{held:true})
    assert.equal(run.hearts,5)
    assert.equal(run.beaten,1)
    assert(npc.defeated && player.velocity.y>0)
    assert.deepEqual(events.map(e=>e[0]),['enemy-beaten'])
    run.step({pressed:true})
    assert(player.flip>0)
  })
  test('swept roll across a falling player at '+fps+' fps',()=>{
    const {run,npc,player,patrols} = fixture('puffball',-1)
    npc.state = 'roll'
    player.step({pressed:true})
    player.position.y = .45
    player.velocity.y = -3
    patrols.update = () => { npc.actor.position.x += 2 }
    frame(run)
    assert.equal(run.hearts,4)
  })
}

test('safe after hit and fall, no second charge for a knock off, new fall costs one',()=>{
  const {run,npc,player} = fixture()
  run.step({})
  npc.state = 'waddle'
  run.step({})
  npc.state = 'slam'
  player.position.set(0,0,0)
  run.step({})
  assert.equal(run.hearts,4)
  player.position.set(20,-6,0)
  assert(run.step({}))
  assert.equal(run.hearts,4)
  assert.equal(run.safe,combat.safety)
  npc.actor.position.x = 8
  for (let i=0;i<2/tick;i++) run.step({})
  player.position.set(20,-6,0)
  run.step({})
  assert.equal(run.hearts,3)
})

test('coins heal on the tenth and twentieth pickup only',()=>{
  const {run,player} = fixture('grumpy_cube',-8)
  run.hearts = 2
  for (let i=1;i<=25;i++) {
    player.position.set(i,0,2)
    run.step({})
    assert.equal(run.hearts,2+Math.floor(i/10))
  }
})

test('no damage through a solid or from a different level',()=>{
  for (const level of [false,true]) {
    const {npc,player,surfaces,patrols,counter} = fixture()
    if (level) npc.path.island = 1
    else surfaces.push({...rectangle(new Vector3(.2,1,0),.05,2),depth:1})
    const run = createRun({ player,surfaces,patrols,counter })
    run.time = combat.calm
    run.step({})
    assert.equal(run.hearts,5)
  }
})

test('defeat resets in place after a short beat with all enemies and pickups',()=>{
  const {run,player,counter,npc,events} = fixture('puffball',0)
  player.position.y = .61
  player.velocity.y = -5
  run.step({})
  assert(npc.defeated)
  counter.collect(new Vector3(1,0,2))
  run.hearts = 1
  player.position.set(20,-6,0)
  run.step({})
  assert.equal(run.phase,'lost')
  assert(events.some(([name,data])=>name==='out-of-hearts' && data.cause==='fall'))
  for (let i=0;run.phase==='lost' && i<3/tick;i++) run.step({})
  assert.equal(run.phase,'playing')
  assert.equal(run.time,0)
  assert.equal(run.hearts,5)
  assert.equal(run.beaten,0)
  assert(!npc.defeated && npc.actor.visible)
  assert.equal(counter.count,0)
  assert(counter.collect(new Vector3(1,0,2)))
  assert.equal(player.position.length(),0)
})

test('a second stomp needs a fresh landing after the cooldown',()=>{
  for (const kind of ['angry_dumpling_sa','grumpy_cube']) {
    const {run,npc,player} = fixture(kind,0)
    npc.state = 'patrol'
    function drop() {
      player.position.set(0,.61,0)
      player.velocity.y = -5
      run.step({})
    }
    drop()
    assert.equal(npc.hp,1)
    assert.equal(npc.angry,kind==='angry_dumpling_sa')
    assert(player.velocity.y>0)
    drop()
    assert.equal(npc.hp,1)
    player.position.x = 4
    for (let i=0;i<.7/tick;i++) run.step({})
    drop()
    assert.equal(run.beaten,1)
    assert(npc.defeated)
    player.position.set(20,-6,0)
    run.step({})
    assert(npc.defeated)
  }
})

test('a grounded ring hits once, airborne feet and passive bodies never hurt',()=>{
  for (const jump of [false,true]) {
    const {run,player,npc} = fixture('grumpy_cube',1)
    npc.state = 'waddle'
    npc.slamRadius = 1.5
    run.step({pressed:jump,held:jump})
    assert.equal(run.hearts,jump?5:4)
    npc.slamRadius = 0
    player.position.set(.75,0,0)
    for(let i=0;i<2/tick;i++) run.step({})
    assert.equal(run.hearts,jump?5:4)
  }
})

test('opening grace delays target acquisition, then a landed attack locks input briefly',()=>{
  const {run,patrols,player,npc} = fixture('grumpy_cube',4)
  run.time = 0
  let targeted = false
  patrols.update = (dt,target) => { targeted ||= !!target }
  for(let i=0;i<(combat.calm-.02)/tick;i++) run.step({})
  assert(!targeted)
  for(let i=0;i<5;i++) run.step({})
  npc.actor.position.x = .4
  for(let i=0;i<5;i++) run.step({})
  assert(targeted)
  assert.equal(run.hearts,4)
  run.step({pressed:true,held:true})
  assert(player.grounded)
  for(let i=0;i<combat.stun/tick;i++) run.step({held:true})
  assert(!player.grounded)
})

test('a hit in the air still pays for the same fall after safety expires',()=>{
  const {run,player,npc} = fixture()
  player.step({pressed:true})
  run.step({})
  assert.equal(run.hearts,4)
  npc.actor.position.x = 7
  player.position.set(20,45,0)
  player.velocity.set(0,0,0)
  let fell = false
  for(let i=0;i<3/tick && !fell;i++) fell = run.step({})
  assert(fell)
  assert.equal(run.hearts,4)
})

test('ten consecutive run resets reuse the same contacts and clear every gameplay state',()=>{
  const {run,player,npc,counter} = fixture('puffball',0)
  const bodies = run.bodies, actor = npc.actor
  for(let i=0;i<10;i++) {
    player.position.y = .61
    player.velocity.y = -5
    run.step({})
    assert(npc.defeated)
    counter.collect(new Vector3(1,0,2))
    assert.equal(counter.count,1)
    run.reset()
    assert.equal(run.bodies,bodies)
    assert.equal(npc.actor,actor)
    assert.equal(run.bodies.length,1)
    assert.equal(run.phase,'playing')
    assert.equal(run.time+run.safe+run.stun+run.beaten+counter.count,0)
    assert.equal(run.hearts,5)
    assert.equal(player.island,0)
    assert.equal(player.position.length()+player.velocity.length(),0)
    assert.equal(npc.hp,1)
    assert(npc.actor.visible && !npc.defeated)
  }
})

test('a tap in hit stop survives until the next tick without catch-up',async()=>{
  const {gameClock} = await import('../src/world63/game-clock.js')
  const presses = []
  const run = {freeze:.07,step(input) { presses.push(input.pressed) }}
  const advance = gameClock(run)
  advance(.02,{pressed:true})
  advance(.05,{pressed:false})
  assert.equal(presses.length,0)
  advance(2*tick,{pressed:false})
  assert.deepEqual(presses,[true,false])
})

test('two simultaneous enemies cannot trade damage for a successful stomp',()=>{
  const {player,patrols,surfaces,counter,npc} = fixture('puffball',0)
  const tall = new Group()
  tall.position.x = .28
  patrols.hoppers.unshift({actor:tall,path:{name:'grumpy_cube',height:1,island:0},state:'slam'})
  const run = createRun({player,patrols,surfaces,counter,emit(){}})
  run.time = 5
  player.position.y = .61
  player.velocity.y = -5
  run.step({})
  assert(npc.defeated)
  assert.equal(run.hearts,5)
  assert.equal(run.freeze,combat.stompPause)
})

test('holding jump produces a higher stomp bounce and both heights allow another landing',()=>{
  const peaks = []
  for(const held of [false,true]) {
    const {run,player,npc} = fixture('angry_dumpling_sa',0)
    npc.state = 'patrol'
    player.position.y = .61
    player.velocity.y = -5
    run.step({held})
    let peak = 0
    for(let i=0;i<1.2/tick && !npc.defeated;i++) {
      run.step({held})
      peak = Math.max(peak,player.position.y)
    }
    assert(npc.defeated)
    peaks.push(peak)
  }
  assert(peaks[1]>peaks[0]+.7)
})
