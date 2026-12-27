import assert from 'node:assert/strict'
import test from 'node:test'
import { AnimationClip, Group, Vector3 } from 'three'
import { inset } from '../src/world63/collision.js'
import { tinySlide } from '../src/world63/effects.js'
import { patrol } from '../src/world63/patrol.js'
import { troublemakers } from '../src/world63/tuning.js'
import { createWorld } from '../src/world63/world.js'

const surfaces = []
createWorld(null, surfaces)
// Exercise the live movement and sound timing without loading textures in Node.
const model = {
  scene: new Group(),
  animations: [new AnimationClip('Walking',31/30,[]), new AnimationClip('Running',19/30,[]), new AnimationClip('Dive',83/60,[])],
}

for (const [i,path] of troublemakers.patrols.entries()) {
  test('Patrol ' + (i+1) + ' chases on its own lawn and returns quietly', () => {
    const lawn = surfaces.find(s => s.island === [0,1,51][i])
    for (const fps of [15,30,60,120]) {
      const walker = patrol(new Group(),surfaces,model,path)
      const pos = walker.actor.position
      const direction = i === 0 ? new Vector3(0,0,1) : new Vector3(1,0,0)
      const target = pos.clone().addScaledVector(direction,1.09)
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

test('Tiny commits to one short dive, skids to a stop and returns after a dodge', () => {
  for (const [i,path] of troublemakers.patrols.entries()) {
    const lawn = surfaces.find(s => s.island === [0,1,51][i])
    for (const fps of [30,60,120]) {
      const walker = patrol(new Group(),surfaces,model,path)
      const pos = walker.actor.position
      const direction = i ? new Vector3(1,0,0) : new Vector3(0,0,1)
      const target = pos.clone().addScaledVector(direction,i ? 1.04 : 1.23)
      const dust = walker.actor.parent.getObjectByName('Slide dust')
      let anchor
      let begin, from, previous = 0, lastSpeed = Infinity
      const states = new Set()
      for (let frame=0; frame<5*fps; frame++) {
        walker.update(1/fps,target)
        states.add(walker.state)
        assert(inset(lawn,pos) >= troublemakers.edgeMargin)
        const age = walker.diveTime-troublemakers.dive.land
        if (age<0 || age>.83) assert(!dust.visible)
        if (age>=0 && age<.6) {
          assert(dust.visible)
          anchor ??= dust.position.clone()
          assert(dust.position.equals(anchor))
          const origins = dust.geometry.getAttribute('origin')
          assert(Math.abs(origins.getZ(0)+.065)<1e-6)
          if (age>.48) assert(origins.getZ(origins.count-1)>.15)
        }
        if (walker.state !== 'dive') continue
        if (begin === undefined) {
          begin = frame
          from = pos.clone()
          target.add(new Vector3(direction.z,0,-direction.x).multiplyScalar(.75))
        }
        const time = (frame-begin)/fps
        const delta = pos.clone().sub(from).setY(0)
        const travel = delta.dot(direction)
        assert(Math.abs(travel-delta.length()) < 1e-6)
        assert(travel >= previous-1e-6)
        if (time <= .2) assert(travel < 1e-6)
        if (time === .5) assert(Math.abs(travel-.36) < 1e-6)
        if (time > .5) {
          const speed = travel-previous
          assert(speed <= lastSpeed+1e-6)
          lastSpeed = speed
        }
        if (time >= 58/60) assert(Math.abs(travel-.64) < 1e-6)
        previous = travel
      }
      assert.deepEqual([...states],['alert','chase','dive','return','patrol'])
      assert(Math.abs(previous-.64)<1e-6)
    }
  }
})

test('Tiny sees spawn at the longer range and brushes the grass only on contact', () => {
  assert.equal(troublemakers.sightRange,5.85)
  for (const fps of [15,30,60,120]) {
    const walker = patrol(new Group(),surfaces,model,troublemakers.patrols[0])
    const pos = walker.actor.position
    const target = new Vector3(-17.25,.043,30.74)
    assert(pos.distanceTo(target)>3.9)
    let frame, begin, hits = 0, alerts = 0
    const audio = {
      alert() { alerts++ },
      slide(distance) {
        assert.equal(walker.state,'dive')
        assert.equal(distance,pos.distanceTo(target))
        assert.equal(frame-begin,Math.ceil(.5*fps))
        hits++
      },
    }
    for (frame=0;frame<14*fps;frame++) {
      walker.update(1/fps,target,audio)
      if (!frame) assert.equal(walker.state,'alert')
      if (walker.state === 'dive') begin ??= frame
    }
    assert.equal(hits,1)
    assert.equal(alerts,1)
    assert.equal(walker.state,'patrol')
  }
})

test('the grass skid fades to silence over the slide at common sample rates',() => {
  for (const sampleRate of [44100,48000,96000]) {
    const buffer = tinySlide({ sampleRate, createBuffer(_,n) {
      const data = new Float32Array(n)
      return { getChannelData: () => data }
    } })
    const data = buffer.getChannelData(0)
    assert(Math.abs(data.length/sampleRate-28/60) <= 1/sampleRate)
    assert(data.every(Number.isFinite))
    assert(Math.abs(data[0]) + Math.abs(data.at(-1)) === 0)
    const energy = a => a.reduce((s,x) => s+x*x,0)
    const n = Math.floor(data.length/4)
    assert(energy(data.slice(0,n)) > 5*energy(data.slice(-n)))
    assert(energy(data.slice(n,3*n)) > 0)
  }
})
