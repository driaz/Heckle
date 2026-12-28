import assert from 'node:assert/strict'
import test from 'node:test'
import { Scene, Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { rectangle } from '../src/world63/collision.js'
import { createPlayer, tick } from '../src/world63/controller.js'
import { addRusty } from '../src/world63/rusty.js'
import { loadRig } from './load-rig.js'

test('the stronger airborne shadow vanishes over a gap and returns to normal on landing',async t=>{
  t.mock.method(GLTFLoader.prototype,'loadAsync',()=>loadRig('rusty'))
  const scene = new Scene()
  const surfaces = [rectangle(new Vector3(),2,2),rectangle(new Vector3(6,0,0),6,2)]
  const player = createPlayer(surfaces,new Vector3(),()=>{})
  const rusty = await addRusty(scene,surfaces)
  const shadow = scene.children.find(o=>o.isMesh && o.material.uniforms?.strength)
  rusty.pose(player,0)
  const initial = shadow.material.uniforms.strength.value
  assert.equal(initial,.48)
  const states = new Set()
  for (let i=0;i<170;i++) {
    player.step({pressed:i===0 || i===42,held:true,x:1})
    rusty.pose(player,tick)
    const x = player.position.x
    if (x>1 && x<3) {
      assert(!shadow.visible)
      states.add('gap')
    } else {
      assert(shadow.visible)
      assert.equal(shadow.position.x,x)
      assert.equal(shadow.position.y,.021)
      assert.equal(shadow.material.uniforms.strength.value,player.grounded ? initial : initial*1.25)
      states.add(player.grounded ? 'landed' : x<1 ? 'takeoff' : 'above landing')
    }
    if (player.grounded) break
  }
  assert.deepEqual([...states],['takeoff','gap','above landing','landed'])
})
