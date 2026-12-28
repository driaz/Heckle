import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { cubeEffects, cubeSlam, puffEffects } from '../src/world63/effects.js'
import { createPlayer, tick } from '../src/world63/controller.js'
import { npcContacts } from '../src/world63/npc-contacts.js'
import { start } from '../src/world63/route.js'
import { inset } from '../src/world63/collision.js'
import { paths, fortPuffPath, hopPatrol, treeDumplingPath, startDumplingPath, cubePath, farCubePath, cubePatrol } from '../src/world63/hoppers.js'
import { createWorld } from '../src/world63/world.js'

const variants = [...paths, fortPuffPath, startDumplingPath, treeDumplingPath]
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
  test(path.name+' at '+path.a+' plants both feet and turns twice without drifting at 30 and 60 fps',async () => {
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

for (const path of [...paths,cubePath]) {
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
      // Listen outside the sight trigger for uninterrupted patrol timing.
      const target = new Vector3(-12,2,14)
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

test('each short-arm Dumpling commits to three longer, faster bounds and hops home',async () => {
  for (const path of [startDumplingPath,treeDumplingPath,paths[0]]) {
    const lawns = surfaces.filter(s => path.banks.includes(s.island))
    for (const fps of [30,60,120]) {
      const rig = await loadRig(path.name)
      assert.deepEqual(rig.animations.map(c=>c.name),['Hop','Bounds'])
      const h = hopPatrol(rig,surfaces,path)
      const p = h.actor.position, root = h.actor.getObjectByName('Root')
      const target = path.island ? new Vector3(-9.42,2,13.41) :
        path===treeDumplingPath ? new Vector3(-18.1,.043,26) : start.clone()
      const from = p.clone(), dir = target.clone().sub(from).setY(0).normalize()
      const states = new Set(), strides = [], peaks = []
      let peak = 0, last = 0
      const audio = { squish() {
        if (h.state!=='bound') return
        const travel = p.clone().sub(from).dot(dir)
        strides.push(travel-last)
        last = travel
        peaks.push(peak)
        peak = 0
      } }
      for (let frame=0;frame<10*fps;frame++) {
        h.update(1/fps,target,audio)
        states.add(h.state)
        if (!frame) target.add(new Vector3(dir.z,0,-dir.x))
        assert(lawns.some(s => inset(s,p) >= .39-1e-6))
        const delta = p.clone().sub(from).setY(0)
        assert(Math.abs(delta.dot(dir)-delta.length()) < 1e-6)
        assert(Math.abs(root.rotation.x)<1e-5)
        if (h.state==='windup') assert(delta.length()<1e-6)
        peak = Math.max(peak,root.position.y*h.actor.scale.y)
        if (h.state==='patrol') break
      }
      assert.deepEqual([...states],['windup','bound','recover','stop','return','patrol'])
      assert.equal(strides.length,3)
      assert(strides[0]>0 && strides[0]<strides[1] && strides[1]<strides[2])
      if (path===startDumplingPath) assert(strides[0]>1 && strides[2]>2)
      const [a,b,c] = h.actor.userData.bounds.map(([up,down])=>down-up)
      assert(a>b && b>c)
      peaks.forEach((height,i)=>assert(Math.abs(height-[.274,.399,.53][i])<.015))
      assert(p.distanceTo(from)<1e-6)
    }
  }
})

test('the tree Dumpling waits beyond spawn while the first sees out to 4.65',async () => {
  const tree = hopPatrol(await loadRig(treeDumplingPath.name),surfaces,treeDumplingPath)
  for (let i=0;i<12*60;i++) {
    tree.update(1/60,start)
    assert.equal(tree.state,'patrol')
  }
  const h = hopPatrol(await loadRig(startDumplingPath.name),surfaces,startDumplingPath)
  const dir = new Vector3(Math.sin(25*Math.PI/18),0,Math.cos(25*Math.PI/18))
  for (const target of [new Vector3(-16.11,.04,25.5), new Vector3(-16,2,28.6),
    h.actor.position.clone().addScaledVector(dir,4.66)]) {
    h.update(0,target)
    assert.equal(h.state,'patrol')
  }
  h.update(tick,h.actor.position.clone().addScaledVector(dir,4.64))
  assert.equal(h.state,'windup')
})

test('a bound bumps Rusty once, while a jump or dodge lets it pass',async () => {
  for (const mode of ['hit','jump','dodge']) {
    const path = startDumplingPath
    const h = hopPatrol(await loadRig(path.name),surfaces,path)
    const resolve = npcContacts({ walkers:[], hoppers:[h] },surfaces)
    const player = createPlayer(surfaces,start)
    const origin = player.position.clone()
    let hits = 0, squishes = 0
    const audio = { squish() { if (h.state!=='return') squishes++ } }
    for (let i=0;i<10/tick;i++) {
      player.step({ pressed:mode==='jump' && i===124, held:true,
        x:(mode==='dodge' && i>=55 && i<73) || (mode==='jump' && i>=240 && i<258) ? 1 : 0 })
      h.update(tick,player.position,audio)
      const bounding = h.state==='bound'
      resolve(player,tick)
      if (bounding && h.state==='settle') hits++
      if (i>240 && h.state==='patrol') break
    }
    assert.equal(hits,mode==='hit' ? 1 : 0)
    assert.equal(squishes,3)
    assert.equal(h.state,'patrol')
    if (mode==='hit') assert(Math.abs(player.position.distanceTo(origin)-.95)<.04)
    else assert.equal(player.position.z,origin.z)
  }
})

test('a direct cube hit gives one strong push without doubling up at landing',async () => {
  const cube = cubePatrol(await loadRig(cubePath.name),surfaces)
  const { drop, land } = cube.actor.userData
  for (const offset of [0,.18]) {
    cube.pose(drop)
    const player = createPlayer(surfaces,cube.actor.position.clone().add(new Vector3(offset,0,0)))
    const origin = player.position.clone()
    const resolve = npcContacts({ walkers:[], hoppers:[cube] },surfaces)
    let first
    for (let frame=0; frame<120; frame++) {
      const time = drop+frame*tick
      if (frame) cube.update(tick)
      player.step({})
      resolve(player,tick)
      assert(player.grounded)
      if (player.position.distanceTo(origin)>.001) first ??= time
    }
    const travel = player.position.distanceTo(origin)
    assert(first>drop+.14 && first<land)
    // The centered hit has a clear diagonal. The offset hit meets the rim.
    if (!offset) assert(Math.abs(travel-2.325)<.01)
    else assert(travel>1.25 && travel<1.65)
  }
})

test('both cubes push outward inside the dust circle only on touchdown',async () => {
  for (const path of [cubePath,farCubePath]) {
    const cube = cubePatrol(await loadRig(path.name),surfaces,path)
    const { land } = cube.actor.userData
    const dust = cube.actor.getObjectByName('Slam dust')
    const radius = dust.material.uniforms.outerRadius.value*cube.actor.scale.x
    const dir = new Vector3(-1,0,path === cubePath ? -1 : 1).normalize()
    for (const mode of ['inside','rim','outside','jump','late']) {
      cube.pose(land-4.5*tick)
      const offset = mode === 'rim' ? radius-.001 : mode === 'outside' || mode === 'late' ? radius+.001 : .72
      const player = createPlayer(surfaces,cube.actor.position.clone().addScaledVector(dir,offset))
      const resolve = npcContacts({ walkers:[], hoppers:[cube] },surfaces)
      let origin = player.position.clone()
      for (let i=0;i<70;i++) {
        cube.update(tick)
        player.step({ pressed:mode === 'jump' && i===0, held:true })
        if (mode === 'late' && i===5) {
          player.position.addScaledVector(dir,-.15)
          origin = player.position.clone()
        }
        assert.equal(cube.slamRadius,i===4 ? radius : 0)
        resolve(player,tick)
        const delta = player.position.clone().sub(origin).setY(0)
        if (i<=4 || !['inside','rim'].includes(mode)) assert.equal(delta.length(),0)
        else if (i===5) assert(delta.dot(dir)>.1)
        if (i===69 && mode==='inside' && path===cubePath) assert(Math.abs(delta.length()-2.325)<.03)
      }
    }
  }
})

test('Puffball whirls through the airborne spin and the full missed roll',async () => {
  const path = paths[1]
  const lawns = surfaces.filter(s => path.banks.includes(s.island))
  for (const fps of [30,60,120]) {
    const h = hopPatrol(await loadRig(path.name),surfaces,path)
    const root = h.actor.getObjectByName('Root')
    const origin = h.actor.position.clone()
    const p = h.actor.position
    const target = new Vector3(11.25,3.915,-2.11)
    const dir = target.clone().sub(p).setY(0).normalize()
    let angle = 0, spin = 0, peak = 0, sounding = false, stops = 0, fastest = 0
    let last, rate, speed = 0, lastRate = 0
    const states = new Set()
    const audio = {
      whirl(distance,turns) {
        rate = turns
        assert.equal(distance,p.distanceTo(target))
        assert(Number.isFinite(rate))
        fastest = Math.max(fastest,rate)
        sounding = true
      },
      stopWhirl() {
        assert(sounding)
        sounding = false
        stops++
      },
      squish() { assert.fail('Puffball should not use the Dumpling landing') },
    }
    for (let i=0;i<11*fps;i++) {
      h.update(1/fps,target,audio)
      states.add(h.state)
      assert.equal(sounding,h.state==='spin' || h.state==='roll')
      if (i === 0) target.set(11.74,3.915,-1.38)
      if (h.state === 'spin') {
        assert(p.clone().sub(origin).dot(dir)<=1e-6)
        const tilt = root.rotation.x
        spin += Math.atan2(Math.sin(tilt-angle),Math.cos(tilt-angle))
        angle = tilt
        const lift = root.position.y*h.actor.scale.y - .5*path.height*(1-Math.cos(tilt))
        peak = Math.max(peak,lift)
      }
      const delta = p.clone().sub(origin).setY(0)
      const along = delta.dot(dir)
      assert(Math.abs(Math.abs(along)-delta.length())<1e-5)
      if (h.state==='roll') {
        if (last===undefined) assert(along<-.3 && along>-.4)
        else {
          const current = (along-last)*fps
          assert(current>speed && rate>lastRate)
          speed = current
          lastRate = rate
        }
        last = along
      }
      assert(lawns.some(l => inset(l,p)>=.30-1e-6))
      if (h.state === 'stop') assert(delta.length()>4)
      if (h.state === 'patrol') break
    }
    assert.deepEqual([...states],['windup','spin','roll','stop','return','patrol'])
    assert(Math.abs(spin-angle-8*Math.PI)<1e-5)
    assert(Math.abs(peak-1.176)<.02)
    assert.equal(stops,1)
    assert(speed>18.9 && speed<21.01)
    assert(fastest>12 && fastest<14.1)
    assert(p.distanceTo(origin)<1e-5)
  }
})

test('Puffball extends his run twice by 25% where clear and recovers from an early interception',async () => {
  const path = paths[1]
  for (const hit of [false,true]) {
    const h = hopPatrol(await loadRig(path.name),surfaces,path)
    h.update(3*h.cycle)
    const p = h.actor.position, home = p.clone()
    const target = new Vector3(12.15,3.915,-2.75)
    const dir = target.clone().sub(home).setY(0).normalize()
    let launch, stopped
    for (let i=0;i<10/tick;i++) {
      h.update(tick,target)
      const along = p.clone().sub(home).dot(dir)
      if (h.state==='roll' && launch===undefined) {
        launch = along
        if (hit) h.impact()
        target.add(new Vector3(dir.z,0,-dir.x))
      }
      if (h.state==='stop') stopped = along
      if (h.state==='patrol') break
    }
    assert(launch<-.8)
    if (hit) assert(Math.abs(stopped-launch)<1e-6)
    else assert(Math.abs(stopped-launch-1.25**2*stopped)<1e-6)
    assert.equal(h.state,'patrol')
    assert(p.distanceTo(home)<1e-6)
  }
})

test('Puffball detects across the approach but stays on connected ground',async () => {
  const path = paths[1]
  const h = hopPatrol(await loadRig(path.name),surfaces,path)
  const p = h.actor.position
  const target = new Vector3(p.x,3.915,p.z+6.6)
  h.update(tick,target)
  assert.equal(h.state,'patrol')
  target.set(11.57,2.52,.93)
  assert(target.distanceTo(p)>5)
  h.update(tick,target)
  assert.equal(h.state,'windup')
  for (let i=0;i<3/tick && h.state!=='stop';i++) h.update(tick,target)
  assert.equal(h.state,'stop')
  assert(inset(surfaces.find(s=>s.island===57),p)>.29)
})

test('Puffball keeps a single local whirling loop, then fades and releases it',() => {
  for (const sampleRate of [44100,48000,96000]) {
    const sources = []
    const param = () => ({
      value:0, setTargetAtTime(v) { this.value=v }, cancelScheduledValues() {},
      setValueAtTime(v) { this.value=v }, linearRampToValueAtTime(v) { this.value=v },
    })
    const context = {
      sampleRate, state:'running', currentTime:0,
      createBuffer(_,n) {
        const samples = new Float32Array(n)
        return { getChannelData: () => samples }
      },
      createGain() { return { gain:param(), connect() {} } },
      createBufferSource() {
        return {
          playbackRate:param(), connect(level) { this.level=level; return level },
          start() { sources.push(this) }, stop(time) { this.end=time },
        }
      },
    }
    const audio = puffEffects(context,{})
    audio.whirl(10,4)
    assert.equal(sources.length,0)
    audio.whirl(0,7)
    const [source] = sources
    const data = source.buffer.getChannelData(0)
    assert(source.loop && data.every(Number.isFinite))
    assert(data.some(x=>Math.abs(x)>.5))
    assert(Math.abs(data[0])+Math.abs(data.at(-1))===0)
    const initial = source.level.gain.value
    audio.whirl(0,10)
    const rising = source.playbackRate.value
    audio.whirl(0,14)
    assert(source.playbackRate.value>rising && rising>1.4)
    context.currentTime = 1.28
    audio.whirl(5,3)
    assert.equal(sources.length,1)
    assert(source.level.gain.value>0 && source.level.gain.value<initial)
    assert.equal(source.playbackRate.value,.6)
    audio.stopWhirl()
    assert.equal(source.end,1.292)
    assert.equal(source.level.gain.value,0)
    audio.whirl(1,5)
    assert.equal(sources.length,2)
    audio.whirl(10,5)
    assert.equal(sources[1].end,1.292)
  }
})

test('a late Puffball hit catches Rusty near the rim and leaves him on grass',async () => {
  const path = paths[1]
  const puff = hopPatrol(await loadRig(path.name),surfaces,path)
  const resolve = npcContacts({ walkers:[], hoppers:[puff] },surfaces)
  const home = puff.actor.position.clone()
  const dir = new Vector3(12.15,0,-2.75).sub(home).setY(0).normalize()
  const player = createPlayer(surfaces,home.clone().addScaledVector(dir,3.65))
  let hits = 0
  for (let frame=0;frame<240;frame++) {
    player.step({})
    const previous = puff.actor.position.clone()
    puff.update(tick,player.position)
    const rolling = puff.state==='roll'
    resolve(player,tick)
    if (rolling && puff.state==='recoil') {
      assert(puff.actor.position.distanceTo(previous)/tick>18)
      hits++
    }
    assert(player.grounded)
  }
  assert.equal(hits,1)
  assert(player.position.clone().sub(home).dot(dir)>3.9)
})

test('Puffball delivers one three-quarter-strength slam push and misses a sidestep',async () => {
  const path = paths[1]
  const puff = hopPatrol(await loadRig(path.name),surfaces,path)
  const resolve = npcContacts({ walkers:[], hoppers:[puff] },surfaces)
  const mark = new Vector3(12.15,3.915,-2.75)
  let player = createPlayer(surfaces,mark)
  let frame = 0, count = 0, stops = 0, hits = 0, sounding = false
  const audio = {
    whirl() { sounding = true },
    stopWhirl() { assert(sounding); stops++; sounding = false },
  }
  for (let i=0;i<2600 && count<3;i++) {
    const side = count===1 && frame>=50 && frame<66
    player.step(side ? { x:.57,z:.82 } : {})
    puff.update(tick,player.position,audio)
    const rolling = puff.state === 'roll'
    resolve(player,tick)
    assert.equal(sounding,puff.state==='spin' || puff.state==='roll')
    if (rolling && puff.state==='recoil') hits++
    assert(player.grounded)
    if (puff.state!=='patrol') frame++
    else if (frame) {
      const displacement = player.position.distanceTo(mark)
      if (count===1) assert(displacement<.85)
      else assert(Math.abs(displacement-2.325*.75)<.06)
      count++
      frame = 0
      player = createPlayer(surfaces,mark)
    }
  }
  assert.equal(count,3)
  assert.equal(hits,2)
  assert.equal(stops,3)
})

test('the lilac swirl follows spin height and leaves a fading trail on a hit or miss',async () => {
  const path = paths[1]
  for (const hit of [false,true]) {
    const puff = hopPatrol(await loadRig(path.name),surfaces,path)
    const swirl = puff.actor.getObjectByName('Lilac swirl')
    const { travel, fade } = swirl.material.uniforms
    assert(!swirl.visible && !swirl.material.depthWrite)
    const target = new Vector3(12.15,3.915,-2.75)
    const player = createPlayer(surfaces,target)
    const resolve = npcContacts({ walkers:[], hoppers:[puff] },surfaces)
    let peak = 0, length = 0, anchor, cleared = false
    for (let i=0;i<3/tick;i++) {
      player.step({})
      puff.update(tick,player.position)
      if (hit) resolve(player,tick)
      const pos = swirl.getWorldPosition(new Vector3())
      if (puff.state==='spin') {
        assert(swirl.visible && travel.value===0)
        peak = Math.max(peak,pos.y-puff.actor.position.y)
      } else if (puff.state==='roll') {
        assert(swirl.visible && travel.value>=length)
        length = travel.value
      } else if (swirl.visible) {
        anchor ??= pos
        assert(anchor.distanceTo(pos)<1e-6)
        assert(fade.value<1)
      } else if (anchor) {
        assert.equal(fade.value,1)
        cleared = true
      }
    }
    assert(Math.abs(peak-1.176-path.height/2)<.02)
    assert(hit ? length>1.5 && length<2.1 : length>4)
    assert(cleared && !swirl.visible)
  }
})

test('Puffball puffs once per takeoff on patrol, turns and the way home',async () => {
  const path = paths[1]
  for (const fps of [15,30,60,120]) {
    const h = hopPatrol(await loadRig(path.name),surfaces,path)
    const target = new Vector3(11.25,1,-2.11)
    const cues = []
    let frame
    const audio = { puffHop(turn,distance) {
      assert.equal(distance,h.actor.position.distanceTo(target))
      assert(['patrol','return'].includes(h.state))
      if (h.state === 'patrol') {
        const age = (frame/fps%h.leg)%h.cycle-h.actor.userData.launch
        assert(age>=-1e-6 && age<=1/fps+1e-6)
      }
      cues.push(turn)
    } }
    h.pose(h.actor.userData.launch)
    h.pose(0)
    for (frame=1;frame<=Math.ceil(2*h.leg*fps);frame++) h.update(1/fps,target,audio)
    assert.deepEqual(cues,[false,false,false,true,false,false,false,true])
    cues.length = 0
    target.y = 3.915
    h.update(1/fps,target,audio)
    assert.equal(h.state,'windup')
    target.set(11.74,3.915,-1.38)
    for (let i=0;i<11*fps && h.state!=='patrol';i++) h.update(1/fps,target,audio)
    assert.equal(h.state,'patrol')
    assert.deepEqual(cues,Array(6).fill(false))
  }
})

test('Puffball hop is brief, softer on turns, varied and local',() => {
  for (const sampleRate of [44100,48000,96000]) {
    const cues = []
    const audio = puffEffects({ sampleRate, createBuffer(_,n) {
      const data = new Float32Array(n)
      return { getChannelData: () => data }
    } },{},(buffer,gain,rate)=>cues.push({ buffer,gain,rate }))
    audio.puffHop(false,0)
    audio.puffHop(false,3)
    audio.puffHop(true,0)
    audio.puffHop(false,6)
    assert.equal(cues.length,3)
    assert(cues[0].gain>cues[1].gain && cues[1].gain>0)
    assert.equal(cues[2].gain,cues[0].gain*.6)
    assert.notEqual(cues[0].rate,cues[1].rate)
    const data = cues[0].buffer.getChannelData(0)
    assert(data.every(Number.isFinite) && data.some(x=>Math.abs(x)>.5))
    assert(Math.abs(data[0])+Math.abs(data.at(-1))===0)
    assert(data.length/sampleRate<.2)
  }
})

test('the two plaza cubes stay across the spring and alternate slams',async () => {
  const lawn = surfaces.find(s => s.island === cubePath.island)
  const obstacles = surfaces.filter(s => s.depth && s.center.y>lawn.center.y+.01)
  const spring = obstacles.find(s => s.setSpringOffset && inset(lawn,s.center)>0)
  for (const fps of [30,60,120]) {
    const pair = await Promise.all([cubePath,farCubePath].map(async path =>
      cubePatrol(await loadRig(path.name),surfaces,path)))
    const { leg } = pair[0]
    const hits = []
    let frame
    const sounds = pair.map((_,i) => ({ slam() { hits.push([i,frame/fps]) } }))
    for (frame=1;frame<=Math.ceil(4*leg*fps);frame++) {
      for (const [i,cube] of pair.entries()) {
        cube.update(1/fps,spring.center,sounds[i])
        const p = cube.actor.position
        assert(inset(lawn,p)>.7)
        assert(i ? p.z < spring.center.z-1.5 : p.z > spring.center.z+1.25)
        for (const obstacle of obstacles) assert(inset(obstacle,p)<-.6)
        for (const { placements } of coins) {
          for (const [coin] of placements) assert(p.distanceTo(coin)>1)
        }
      }
    }
    assert.deepEqual(hits.map(([i])=>i),[1,0,1,0,1,0,1,0])
    for (let i=1;i<hits.length;i++) {
      assert(Math.abs(hits[i][1]-hits[i-1][1]-leg/2)<1/fps+1e-6)
    }
  }
})

test('both cubes kick up dust at each landing and clear it before walking, even muted',async () => {
  for (const path of [cubePath,farCubePath]) {
    const cube = cubePatrol(await loadRig(path.name),surfaces,path)
    const dust = cube.actor.getObjectByName('Slam dust')
    const { land } = cube.actor.userData
    assert.equal(dust.visible,false)
    assert.equal(dust.material.depthWrite,false)
    for (const fps of [30,60,120]) {
      cube.pose((path.phase ?? 0)*cube.leg)
      let bursts = 0, start
      for (let frame=1;frame<=Math.ceil(4*cube.leg*fps);frame++) {
        const visible = dust.visible
        cube.update(1/fps)
        if (dust.visible && !visible) {
          bursts++
          start = frame
          const local = (frame/fps+(path.phase ?? 0)*cube.leg)%cube.leg
          assert(Math.abs(local-land)<=1/fps+1e-6)
        }
        if (dust.visible) {
          const age = dust.material.uniforms.age.value
          assert(age>=0 && age<1)
          assert.equal(cube.state,'waddle')
        } else if (visible) assert(Math.abs((frame-start)/fps-.52)<=1/fps+1e-6)
      }
      assert.equal(bursts,4)
    }
  }
})

test('a stomp interrupts each shipped attack and reset restores its original pose',async()=>{
  const { createRun } = await import('../src/world63/run.js')
  const { sampleBody } = await import('../src/world63/npc-contacts.js')
  const { gameClock } = await import('../src/world63/game-clock.js')
  for (const path of [startDumplingPath,paths[1],cubePath]) {
    const build = path===cubePath ? cubePatrol : hopPatrol
    const npc = build(await loadRig(path.name),surfaces,path)
    const origin = npc.actor.position.clone()
    const player = createPlayer(surfaces,start,()=>{})
    const patrols = {walkers:[],hoppers:[npc],update(dt,p) {
      if (!npc.defeated && !npc.stunned) npc.update(dt,p)
    }}
    let releases = 0
    const audio = {whirl(){},stopWhirl(){releases++}}
    const counter = {count:0,collect(){},reset(){}}
    const run = createRun({player,patrols,surfaces,counter,emit(){}})
    for (const fps of [15,30,60,120]) {
      run.reset()
      run.time = 6
      const advance = gameClock(run)
      const body = run.bodies[0]
      const target = path===paths[1] ? new Vector3(11.25,3.915,-2.11) : player.position
      for(let i=0;i<600;i++) {
        npc.update(tick,target,audio)
        if (sampleBody(body,body.now).attack) break
      }
      assert(body.now.attack,path.name)
      player.position.set(body.now.x,body.now.top+.015,body.now.z)
      player.velocity.y = -20
      advance(1/fps,{held:true})
      assert.equal(run.hearts,5)
      assert(npc.stunned>0,path.name)
      assert(player.velocity.y>0)
      assert.equal(npc.hp,path===paths[1]?0:1)
      run.reset()
      assert(npc.actor.position.distanceTo(origin)<1e-6)
      assert(!sampleBody(body,body.now).attack)
      assert(!npc.defeated && !npc.angry && !npc.stunned)
    }
    assert.equal(releases,path===paths[1]?4:0)
  }
})

test('the tail hits shipped hopper rigs and survivors settle back onto their patrols',async()=>{
  const { createRun } = await import('../src/world63/run.js')
  for (const path of [startDumplingPath,paths[1],cubePath]) {
    const build = path===cubePath ? cubePatrol : hopPatrol
    const npc = build(await loadRig(path.name),surfaces,path)
    const startPoint = npc.actor.position.clone()
    const lawn = surfaces.find(s=>s.island===path.island)
    const offset = lawn.center.clone().sub(startPoint).setY(0).setLength(.8)
    const player = createPlayer(surfaces,startPoint.clone().add(offset),()=>{})
    const patrols = {walkers:[],hoppers:[npc],update(dt,p) {
      if (!npc.defeated && !npc.stunned) npc.update(dt,p)
    }}
    const run = createRun({player,patrols,surfaces,emit(){},counter:{count:0,collect(){},reset(){}}})
    for(let i=0;i<62;i++) run.step({attack:i===0})
    assert.equal(npc.hp,path===paths[1] ? 0 : 1,path.name)
    assert(run.bodies[0].recoil,path.name)
    for(let i=0;i<100;i++) run.step({})
    assert(!npc.stunned && !run.bodies[0].recoil)
    if (!npc.defeated) assert(inset(lawn,npc.actor.position)>0)
    run.reset()
    assert(npc.actor.position.distanceTo(startPoint)<1e-6,path.name)
  }
})

test('the gate Puffball waits for the court, rolls across the entry and resets',async()=>{
  const path = fortPuffPath
  const fort = surfaces.find(s=>s.island===path.island)
  const h = hopPatrol(await loadRig(path.name),surfaces,path)
  const home = h.actor.position.clone()
  for (const target of [new Vector3(14.81,3.92,-4.18),new Vector3(16.2,4.69,-10.63)]) {
    for (let i=0;i<300;i++) {
      h.update(tick,target)
      assert.equal(h.state,'patrol')
    }
    h.reset()
  }
  const approach = new Vector3(16.44,4.77,-6.7)
  let closest = Infinity
  for (let i=0;i<400;i++) {
    h.update(tick,approach)
    assert(inset(fort,h.actor.position)>.29)
    if (h.dangerous) closest = Math.min(closest,h.actor.position.distanceTo(approach))
    if (h.state==='stop') break
  }
  assert(closest<.28)
  h.reset()
  assert.equal(h.state,'patrol')
  assert(h.actor.position.distanceTo(home)<1e-6)
})
