import assert from 'node:assert/strict'
import test from 'node:test'
import { AnimationClip, Group, Vector3 } from 'three'
import { inset } from '../src/world63/collision.js'
import { patrol } from '../src/world63/patrol.js'
import { troublemakers } from '../src/world63/tuning.js'
import { createWorld } from '../src/world63/world.js'

const surfaces = []
createWorld(null, surfaces)
// Exercise the live movement and sound timing without loading textures in Node.
const model = {
  scene: new Group(),
  animations: [new AnimationClip('Walking',31/30,[]), new AnimationClip('Running',19/30,[])],
}

for (const [i,path] of troublemakers.patrols.entries()) {
  test('Patrol ' + (i+1) + ' chases on its own lawn and returns quietly', () => {
    const lawn = surfaces.find(s => s.island === [0,1,51][i])
    for (const fps of [15,30,60,120]) {
      const walker = patrol(new Group(),surfaces,model,path)
      const pos = walker.actor.position
      const direction = i === 0 ? new Vector3(0,0,1) : new Vector3(1,0,0)
      const target = pos.clone().addScaledVector(direction,.95)
      const steps = [], states = new Set()
      let alerts = 0
      const audio = {
        alert() { alerts++ },
        patter(left, distance) {
          assert.equal(walker.state,'chase')
          assert(Number.isFinite(distance))
          assert.notEqual(steps.at(-1),left)
          steps.push(left)
        },
      }
      for (let frame=0; frame<12*fps; frame++) {
        const t = frame/fps
        if (t > .45 && t < 2.2) target.addScaledVector(direction,1.8/fps)
        if (t >= 2.2) target.set(45,-10,45)
        walker.update(1/fps,target,audio)
        states.add(walker.state)
        assert(inset(lawn,pos) >= troublemakers.edgeMargin)
      }
      assert.deepEqual([...states], ['alert','chase','return','patrol'])
      assert.equal(alerts,1)
      assert(steps.length >= 4)
    }
  })
}

test('The spring blocks sight, and a stationary player only gets one alert', () => {
  const walker = patrol(new Group(),surfaces,model,troublemakers.patrols[0])
  const target = new Vector3(-14.85,.043,25.78)
  let alerts = 0
  const audio = { alert() { alerts++ }, patter() {} }
  walker.update(1/60,target,audio)
  assert.equal(alerts,0)
  target.copy(walker.actor.position)
  target.z += 1
  for (let i=0; i<1200; i++) walker.update(1/60,target,audio)
  assert.equal(walker.state,'patrol')
  assert.equal(alerts,1)
})
