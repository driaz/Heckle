import test from 'node:test'
import assert from 'node:assert/strict'
import { AnimationMixer, Group, Vector3 } from 'three'
import { loadRig } from './load-rig.js'
import { goal } from '../src/world63/tuning.js'
import { victoryLift, victoryPose } from '../src/world63/victory.js'

test('one victory jump peaks midway and lands before the result card',()=>{
  const { takeoff, flight, lift, celebration } = goal
  assert(takeoff+flight<celebration)
  assert.equal(victoryLift(0),0)
  assert.equal(victoryLift(takeoff),0)
  assert(Math.abs(victoryLift(takeoff+flight/2)-lift)<1e-8)
  assert.equal(victoryLift(celebration),0)
  for (const fps of [15,30,60,120]) {
    const heights = Array.from({length:fps*3},(_,i)=>victoryLift(i/fps))
    assert.equal(heights.filter((h,i)=>h && !heights[i-1]).length,1)
    assert(Math.max(...heights)>lift*.98)
  }
})

test('Rusty leads with the right glove, raises both, and restores the rig for replay',async()=>{
  const {scene,animations} = await loadRig('rusty')
  const actor = new Group(), shadow = new Group()
  actor.rotation.y = 2.61
  actor.add(scene)
  const mixer = new AnimationMixer(scene)
  mixer.clipAction(animations.find(c=>c.name==='Idle_03')).play()
  mixer.update(0)
  const pose = victoryPose(scene,actor,shadow)
  const at = name=>actor.worldToLocal(scene.getObjectByName('mixamorig'+name).getWorldPosition(new Vector3()))
  const original = new Map()
  scene.traverse(b=>{
    if (b.isBone) original.set(b,[b.position.clone(),b.quaternion.clone()])
  })
  for (const t of [goal.takeoff+.08,goal.takeoff+goal.flight/2,goal.celebration,8]) {
    actor.position.y = 0
    pose.apply(t)
    const right = at('RightHand'), left = at('LeftHand'), head = at('Head')
    if (t<goal.takeoff+.1) assert(right.y>left.y+.2)
    else {
      assert(right.y>head.y && left.y>head.y)
      assert(right.x<head.x-.25 && left.x>head.x+.25)
      // Both palms face the viewer. The index side is toward the face
      // on each raised glove, including when Rusty turns with the camera.
      for (const [side,wrist,sign] of [['Right',right,1],['Left',left,-1]]) {
        const index = at(side+'HandIndex1').sub(wrist)
        const pinky = at(side+'HandPinky1').sub(wrist)
        assert((index.x-pinky.x)*sign>0)
        assert(index.cross(pinky).normalize().z*sign>.98)
      }
    }
    if (t===goal.takeoff+goal.flight/2) {
      assert(at('LeftLeg').y>at('RightLeg').y+.12)
      assert(shadow.scale.x<1)
    }
    pose.restore()
    for (const [bone,[p,q]] of original) {
      assert(bone.position.equals(p) && bone.quaternion.equals(q),bone.name)
    }
  }
})
