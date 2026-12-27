import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { cubeEffects, cubeSlam } from '../src/world63/effects.js'
import { inset } from '../src/world63/collision.js'
import { paths, hopPatrol, dumplingPath, cubePath, cubePatrol } from '../src/world63/hoppers.js'
import { createWorld } from '../src/world63/world.js'

const variants = [...paths, dumplingPath('short')]
const surfaces = []
const { coins } = createWorld(null,surfaces)

// Keep the shipped skin and animation data. Skip browser-only image decoding.
async function loadRig(name) {
  const bytes = await readFile(new URL('../assets/character/'+name+'.glb',import.meta.url))
  const size = bytes.readUInt32LE(12)
  const doc = JSON.parse(bytes.toString('utf8',20,20+size))
  delete doc.images
  delete doc.textures
  delete doc.materials
  for (const prim of doc.meshes[0].primitives) delete prim.material
  bytes.write(JSON.stringify(doc).padEnd(size),20,size)
  return new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),'')
}

for (const path of variants) {
  test(path.name+' plants both feet and turns twice without drifting at 30 and 60 fps',async () => {
    const lawn = surfaces.find(s => s.island === path.island)
    for (const fps of [30,60]) {
      const model = await loadRig(path.name)
      const feet = ['FootL','FootR'].map(name => model.scene.getObjectByName(name))
      const ankles = feet.map(foot => foot.position.y)
      const { actor, update, leg, cycle, yaw } = hopPatrol(model,surfaces,path)
      const { launch, land } = actor.userData
      const obstacles = surfaces.filter(s => s.center.y > lawn.center.y+.01)
      const pos = actor.position
      let lastGround, lastHeading, turns = 0
      for (let frame=0; frame<=Math.ceil(2*leg*fps); frame++) {
        if (frame) update(1/fps)
        const time = frame/fps
        const lap = Math.floor(time/leg)
        const elapsed = time-lap*leg
        const step = Math.floor(elapsed/cycle)
        const local = elapsed-step*cycle
        const airborne = step <= path.hops && local > launch+1e-6 && local < land-1e-6
        assert(inset(lawn,pos) > .5)
        for (const s of obstacles) assert(inset(s,pos) < -.43)
        for (const { placements } of coins) {
          for (const [p] of placements) assert(p.distanceTo(pos) > .8)
        }
        if (airborne) {
          lastGround = null
          continue
        }
        const heading = Math.cos(actor.rotation.y-yaw)
        assert(Math.abs(heading) > .999999)
        if (lastHeading*heading < 0) turns++
        lastHeading = heading
        const current = feet.map((foot,i) => {
          const p = foot.getWorldPosition(new Vector3())
          assert(Math.abs(p.y-ankles[i]*actor.scale.y-lawn.grassHeight(p)) < 1e-6)
          if (lastGround) assert(lastGround[i].distanceTo(p) < 1e-6)
          return p
        })
        lastGround = current
      }
      assert.equal(turns,2)
      assert(Math.hypot(pos.x-path.a[0],pos.z-path.a[1]) < 1e-6)
    }
  })
}

for (const path of [...variants,cubePath]) {
  test(path.name+' has a rigid face, a closed hop and normalized skin weights', async () => {
    const model = await loadRig(path.name)
    const patrol = path === cubePath ? cubePatrol : hopPatrol
    const { actor, pose, cycle } = patrol(model,surfaces,path)
    const face = actor.getObjectByName('Face')
    const squash = actor.getObjectByName('Squash')
    const scale = new Vector3()
    actor.traverse(part => {
      if (!part.isSkinnedMesh) return
      const { skinWeight, skinIndex } = part.geometry.attributes
      for (let i=0;i<skinWeight.count;i++) {
        let sum = 0
        for (let j=0;j<4;j++) {
          const w = skinWeight.getComponent(i,j)
          assert(w>=0 && w<=1)
          assert(skinIndex.getComponent(i,j) < part.skeleton.bones.length)
          sum += w
        }
        assert(Math.abs(sum-1) < 1e-6)
      }
    })
    for (let i=0;i<=Math.round(cycle*60);i++) {
      pose(i/60)
      face.getWorldScale(scale)
      assert(scale.distanceTo(actor.scale) < 1e-6)
      const { x,y,z } = squash.scale
      assert(Math.abs(x*y*z-1) < 1e-5)
    }
    for (const track of model.animations[0].tracks) {
      const n = track.getValueSize()
      assert.deepEqual(track.values.slice(0,n), track.values.slice(-n))
    }
  })
}

test('only Dumpling squishes once per landing, including the softer pivots',async () => {
  for (const path of variants) {
    for (const fps of [15,30,60,120]) {
      const { update, pose, actor, leg, cycle } = hopPatrol(await loadRig(path.name),surfaces,path)
      const target = new Vector3(-9,2,14)
      const hits = []
      const audio = { squish(turn, distance) {
        assert.equal(distance,actor.position.distanceTo(target))
        hits.push(turn)
      } }
      pose(actor.userData.land)
      for (let frame=1;frame<=Math.ceil(4*leg*fps);frame++) {
        const count = hits.length
        update(1/fps,target,audio)
        if (hits.length !== count) {
          const t = frame/fps%leg
          assert(Math.abs(t%cycle-actor.userData.land) <= 1/fps+1e-6)
        }
      }
      const expected = Array.from({length:16},(_,i) => i%4===3)
      assert.deepEqual(hits,path.name === 'puffball' ? [] : expected)
    }
  }
})

test('Grumpy Cube rocks on alternating planted feet, turns high and lands flat',async () => {
  const lawn = surfaces.find(s => s.island === cubePath.island)
  const obstacles = surfaces.filter(s => s.center.y > lawn.center.y+.01)
  for (const fps of [30,60,120]) {
    const model = await loadRig(cubePath.name)
    const feet = ['FootR','FootL'].map(name => model.scene.getObjectByName(name))
    const ankle = feet[0].position.y
    const { actor, update, pose, leg, yaw } = cubePatrol(model,surfaces)
    const { launch, drop, land, steps, beat } = actor.userData
    const root = actor.getObjectByName('Root')
    const body = actor.getObjectByName('Body')
    const squash = actor.getObjectByName('Squash')
    assert.equal(steps,6)
    let previous, previousStep, peak = 0, impacts = 0, airborne = false
    for (let frame=0;frame<Math.ceil(2*leg*fps);frame++) {
      if (frame) update(1/fps)
      const time = frame/fps
      const lap = Math.floor(time/leg)
      const t = time-lap*leg
      const step = Math.min(steps-1,Math.floor((t+1e-7)/beat))
      const pos = actor.position
      assert(inset(lawn,pos) > .7)
      for (const s of obstacles) assert(inset(s,pos) < -.6)
      for (const { placements } of coins) {
        for (const [p] of placements) assert(p.distanceTo(pos) > 1)
      }
      const lift = root.position.y*actor.scale.y
      peak = Math.max(peak,lift)
      if (t >= steps*beat) {
        const [x,z] = lap ? cubePath.a : cubePath.b
        assert(Math.hypot(pos.x-x,pos.z-z) < 1e-5)
      }
      if (t > launch+1e-6 && t < land-1e-6) {
        assert(lift > 0)
        airborne = true
        previousStep = null
        continue
      }
      if (airborne) impacts++
      airborne = false
      assert(Math.abs(lift)<1e-5)
      assert(Math.abs(Math.cos(actor.rotation.y-yaw-Math.PI*(lap+Number(t>=land-1e-6)))-1)<1e-6)
      for (const [i,foot] of feet.entries()) {
        if (i !== step%2 && t < steps*beat) continue
        const point = foot.getWorldPosition(new Vector3())
        assert(Math.abs(point.y-ankle*actor.scale.y-lawn.grassHeight(point)) < 1e-5)
        if (i !== step%2) continue
        if (previousStep === step) assert(point.distanceTo(previous)<1e-5, `foot drift at ${fps} fps, frame ${frame}, step ${step} = ${point.distanceTo(previous)}`)
        previousStep = step
        previous = point
      }
    }
    assert.equal(impacts,2)
    const priorLift = 2.25*actor.scale.y
    assert(Math.abs(peak-1.25*priorLift)<1e-5)
    assert(land-drop < .25)
    for (let i=0;i<steps;i++) {
      pose((i+.5)*beat)
      assert(body.rotation.z*(i%2 ? -1 : 1) > .2)
      assert(feet[1-i%2].position.y-feet[i%2].position.y > .06)
    }
    pose(land+.05)
    assert(squash.scale.y<.75)
    assert(Math.abs(body.rotation.z)<1e-6)
    pose(2*leg)
    assert(Math.hypot(actor.position.x-cubePath.a[0],actor.position.z-cubePath.a[1])<1e-6)
  }
})

test('Grumpy Cube slams once on contact, never during the waddle or a pose seek',async () => {
  for (const fps of [15,30,60,120]) {
    const { actor, leg, pose, update } = cubePatrol(await loadRig(cubePath.name),surfaces)
    const target = new Vector3(6,1.3,7)
    let hits = 0
    const audio = { slam(distance) {
      assert.equal(distance,actor.position.distanceTo(target))
      assert(Math.abs(actor.getObjectByName('Root').position.y)<1e-5)
      hits++
    } }
    pose(actor.userData.land)
    pose(0)
    for (let frame=1; frame<=4*leg*fps; frame++) {
      const prior = hits
      update(1/fps,target,audio)
      if (prior !== hits) {
        const elapsed = frame/fps%leg-actor.userData.land
        assert(elapsed >= -1e-6 && elapsed < 1/fps+1e-6)
      }
    }
    assert.equal(hits,4)
  }
})

test('Cube impact has a short, finite waveform and silent endpoints',() => {
  for (const sampleRate of [44100,48000,96000]) {
    const clip = cubeSlam({ sampleRate, createBuffer(channels,length) {
      assert.equal(channels,1)
      const data = new Float32Array(length)
      return { getChannelData: () => data }
    } })
    const data = clip.getChannelData(0)
    assert(data.length <= sampleRate*.3)
    assert(data.every(x => Number.isFinite(x) && Math.abs(x)<=1))
    assert(data.some(x => Math.abs(x)>.9))
    assert(data[0]===0 && data.at(-1)===0)
  }
})

test('Cube wobble alternates on six leans per leg and stays silent through the jump',async () => {
  for (const fps of [10,15,30,60,120]) {
    const { actor, leg, pose, update } = cubePatrol(await loadRig(cubePath.name),surfaces)
    const { steps, beat } = actor.userData
    const target = new Vector3(6,1.3,7)
    const leans = []
    let frame
    const audio = { wobble(left,distance) {
      const step = leans.length%steps
      const elapsed = frame/fps%leg-(step+.25)*beat
      assert(elapsed >= -1e-6 && elapsed <= 1/fps+1e-6)
      assert.equal(distance,actor.position.distanceTo(target))
      assert.equal(left,actor.getObjectByName('Body').rotation.z>0)
      leans.push(left)
    } }
    pose(beat/2)
    update(.001,target,audio)
    assert.equal(leans.length,0)
    pose(0)
    for (frame=1; frame<=4*leg*fps; frame++) update(1/fps,target,audio)
    assert.deepEqual(leans,Array(4).fill([true,false,true,false,true,false]).flat())
  }
})

test('Wobbles are softer and more local than the slam',() => {
  for (const sampleRate of [44100,48000,96000]) {
    const hits = []
    const audio = cubeEffects({ sampleRate, createBuffer(_,length) {
      const data = new Float32Array(length)
      return { getChannelData: () => data }
    } }, (buffer,gain) => hits.push({ data:buffer.getChannelData(0), gain }))
    audio.wobble(true,0)
    audio.wobble(false,0)
    audio.wobble(true,3)
    audio.wobble(true,4.5)
    audio.slam(0)
    assert.equal(hits.length,4)
    const [left,right,far,slam] = hits
    assert(left.gain < slam.gain*.2 && far.gain < left.gain)
    assert.equal(left.gain,right.gain)
    assert.notDeepEqual(left.data,right.data)
    assert.equal(left.data,far.data)
    for (const { data } of [left,right]) {
      assert(data.length < .2*sampleRate)
      assert(data.every(x => Number.isFinite(x) && Math.abs(x)<=1))
      assert(data.some(x => Math.abs(x)>.9))
      assert(data[0]===0 && data.at(-1)===0)
    }
  }
})
