import assert from 'node:assert/strict'
import test from 'node:test'
import { Group, Vector3 } from 'three'
import { rectangle } from '../src/world63/collision.js'
import { createPlayer, tick } from '../src/world63/controller.js'
import { gameClock } from '../src/world63/game-clock.js'
import { controls } from '../src/world63/input.js'
import { createRun } from '../src/world63/run.js'
import { combat, tail } from '../src/world63/tuning.js'

function setup(placements,walls=[]) {
  const lawn = rectangle(new Vector3(),10,10)
  lawn.island = 0
  const surfaces = [lawn,...walls]
  const player = createPlayer(surfaces,new Vector3(),()=>{})
  const enemies = placements.map(([name,x,z,y=0,island=0])=>{
    const actor = new Group()
    actor.position.set(x,y,z)
    return {actor,island,path:name==='tiny' ? undefined : {name,height:.6,island},
      cancel() { this.cancelled = true }}
  })
  const patrols = {walkers:enemies,hoppers:[],update(){}}
  const cues = []
  const run = createRun({player,patrols,surfaces,cue:name=>cues.push(name),emit(){},
    counter:{count:0,collect(){},reset(){}}})
  run.time = combat.calm
  const advance = gameClock(run)
  return {run,enemies,advance,cues}
}

test('Square and F emit one edge per press without jumping or mapping',t=>{
  const buttons = Array.from({length:4},()=>({pressed:false}))
  const pad = {buttons,axes:[],mapping:'standard'}
  const win = new EventTarget()
  for (const [key,value] of Object.entries({window:win, document:{hasFocus:()=>true},
    navigator:{getGamepads:()=>[pad]}})) {
    const previous = Object.getOwnPropertyDescriptor(globalThis,key)
    Object.defineProperty(globalThis,key,{value,configurable:true})
    t.after(()=>{
      if (previous) Object.defineProperty(globalThis,key,previous)
      else delete globalThis[key]
    })
  }
  const sample = controls(new EventTarget())
  const read = ()=>sample({yaw:0,orbit(){}},tick)
  buttons[2].pressed = true
  const first = read()
  assert(first.attack && !first.pressed && !first.map && !first.replay)
  assert(!read().attack)
  buttons[2].pressed = false
  read()
  buttons[2].pressed = true
  assert(read().attack)
  for (const repeat of [false,true]) {
    win.dispatchEvent(Object.assign(new Event('keydown'),{code:'KeyF',repeat}))
    assert.equal(read().attack,!repeat)
    assert(!read().attack)
  }
})

for (const fps of [15,30,60,120]) {
  test('one turn strikes each of four enemies once without bouncing at '+fps+' fps',()=>{
    const {run,enemies,advance,cues} = setup([['tiny',0,.8],['puffball',.8,0],
      ['grumpy_cube',0,-.8],['angry_dumpling_sa',-.8,0]])
    advance(tick/2,{attack:true})
    assert.equal(cues.length,0)
    advance(tick/2,{})
    advance(tail.windup-tick,{})
    assert.deepEqual(cues,['tail-start'])
    for(let i=0;i<fps;i++) advance(1/fps,{})
    assert.equal(cues.filter(c=>c==='tail').length,4)
    assert.equal(cues.filter(c=>c==='swish').length,1)
    assert.equal(cues.at(-1),'tail-ready')
    assert.deepEqual(enemies.map(n=>n.hp),[0,0,1,1])
    assert(enemies.every(n=>n.cancelled))
    assert.equal(run.beaten,2)
    assert.equal(run.hearts,combat.hearts)
    assert(run.player.grounded && !run.player.velocity.y && !run.swing.busy)
    assert(enemies[3].angry)
  })
}

test('a buffered second swing can finish a cube on the first available turn',()=>{
  const {run,enemies:[cube],advance,cues} = setup([['grumpy_cube',0,-.83]])
  for(let i=0;i<160;i++) advance(tick,{attack:i===0 || i===58})
  assert.deepEqual(cues.filter(n=>n==='tail-start' || n==='tail'),['tail-start','tail','tail-start','tail'])
  assert(cube.defeated && run.beaten===1)
})

test('a wall, another lawn, height or distance can turn a sweep into a miss',()=>{
  const wall = rectangle(new Vector3(.42,1,0),.08,2)
  wall.depth = 1.3
  const {advance,cues} = setup([['tiny',.8,0],['tiny',-.8,0,0,1],
    ['tiny',0,-.8,.7],['tiny',0,1.4]],[wall])
  for(let i=0;i<80;i++) advance(tick,{attack:i===0})
  assert.deepEqual(cues,['tail-start','swish'])
})

test('lighter enemies fly further and higher, a wall stops travel and reset clears recoil',()=>{
  function launch(kind,walls) {
    const {run,enemies:[npc],advance} = setup([[kind,0,-.82]],walls)
    const origin = npc.actor.position.clone()
    for(let i=0;i<50 && !npc.stunned;i++) advance(tick,{attack:i===0})
    assert.equal(run.freeze,tail.hitPause)
    advance(tail.hitPause,{})
    assert.deepEqual(npc.actor.position,origin)
    for(let i=0;i<18;i++) advance(tick,{})
    const offset = npc.actor.position.clone().sub(origin)
    assert(npc.actor.quaternion.x!==0)
    run.reset()
    assert.deepEqual(npc.actor.position,origin)
    assert.equal(npc.actor.quaternion.x,0)
    assert(!run.swing.busy && !run.swing.struck.size && !run.bodies[0].recoil)
    assert(!npc.defeated && !npc.stunned)
    return offset
  }
  const tiny = launch('tiny'), cube = launch('grumpy_cube')
  assert(tiny.z<cube.z && cube.z<0 && tiny.y>cube.y && cube.y>0)
  const wall = rectangle(new Vector3(0,1,-1.38),2,.1)
  wall.depth = 1.2
  const stopped = launch('tiny',[wall])
  assert(stopped.z>-.35 && stopped.z<0)
})

test('taking damage interrupts the wind-up and a swing never spends a double jump',()=>{
  const {run,enemies:[npc],advance,cues} = setup([['tiny',.8,0]])
  advance(tick,{attack:true})
  npc.actor.position.x = .1
  npc.dangerous = true
  advance(tick,{})
  assert(!run.swing.busy && run.stun>0)
  assert.deepEqual(cues,['tail-start','hit'])
  run.reset()
  npc.actor.position.x = 2
  advance(tick,{pressed:true,held:true,attack:true})
  advance(tick,{pressed:true,held:true})
  assert(run.swing.busy && run.player.flip>0 && run.player.velocity.y>0)
})
