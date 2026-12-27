import assert from 'node:assert/strict'
import test from 'node:test'
import { AnimationClip, Group, Vector3 } from 'three'
import { createPlayer, tick } from '../src/world63/controller.js'
import { rectangle } from '../src/world63/collision.js'
import { npcContacts } from '../src/world63/npc-contacts.js'
import { patrol } from '../src/world63/patrol.js'
import { start } from '../src/world63/route.js'
import { troublemakers } from '../src/world63/tuning.js'
import { createWorld } from '../src/world63/world.js'

const surfaces = []
createWorld(null,surfaces)

test('Tiny’s full slide gives one small push, with no push after a sidestep',() => {
  const model = {
    scene: new Group(),
    animations: ['Walking','Running','Dive'].map(name => new AnimationClip(name,2,[])),
  }
  for (const dodge of [true,false]) {
    const player = createPlayer(surfaces,start)
    const tiny = patrol(new Group(),surfaces,model,troublemakers.patrols[0])
    const resolve = npcContacts({ walkers:[tiny], hoppers:[] },surfaces)
    const p = player.position
    const origin = p.clone()
    for (let i=0;i<5/tick;i++) {
      player.step({ x: dodge && tiny.diveTime>0 && tiny.diveTime<.18 ? 1 : 0 })
      tiny.update(tick,p)
      resolve(player,tick)
      if (tiny.state === 'dive' && tiny.diveTime < .5) assert.equal(p.z,origin.z)
    }
    if (dodge) assert.equal(p.z,origin.z)
    else assert(Math.abs(p.distanceTo(origin)-.33)<.01)
  }
})

test('a roll cannot push a planted player over a rim or through a raised wall',() => {
  for (const wall of [false,true]) {
    const lawn = rectangle(new Vector3(),4,4,0)
    lawn.island = 0
    const floor = [lawn]
    if (wall) floor.push({ ...rectangle(new Vector3(1.9,1,0),.4,4), depth:1 })
    const actor = new Group()
    actor.position.set(1,0,0)
    const ball = { actor, state:'roll', path:{height:.57}, impact() { this.state='recoil' } }
    const resolve = npcContacts({ walkers:[], hoppers:[ball] },floor)
    const player = createPlayer(floor,new Vector3(1.5,0,0))
    for (let i=0;i<120;i++) {
      player.step({})
      resolve(player,tick)
      assert(player.grounded)
      assert(player.position.x <= (wall ? 1.7 : 2))
    }
    assert(player.position.x>1.51)
  }
})

test('a jumping cube clears Rusty and ground contact preserves tangential movement',() => {
  const actor = new Group(), root = new Group()
  root.name = 'Root'
  actor.add(root)
  const player = createPlayer(surfaces,start)
  actor.position.copy(player.position)
  actor.position.z -= .45
  const cube = { actor, path:{ height:.64 } }
  const resolve = npcContacts({ walkers:[], hoppers:[cube] },surfaces)
  player.velocity.set(2,0,-3)
  root.position.y = 2
  resolve(player,tick)
  assert.equal(player.position.z,start.z)
  root.position.y = 0
  resolve(player,tick)
  assert(Math.abs(player.position.z-actor.position.z-.55)<1e-6)
  assert.equal(player.velocity.z,0)
  assert.equal(player.velocity.x,2)
})
