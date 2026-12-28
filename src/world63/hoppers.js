import { AnimationClip, AnimationMixer, MathUtils, Sphere, Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { clone } from 'three/addons/utils/SkeletonUtils.js'
import { combat } from './tuning.js'
import { slamDust } from './dust.js'
import { hopperAttack } from './hopper-attack.js'
import { puffSwirl } from './puff-swirl.js'

export const paths = [
  { name: 'angry_dumpling_sa', height: .57, island: 9, banks: [9,8], a: [-8.57,13.49], b: [-8.42,14.34], hops: 3, pause: .5, landing: 'squish' },
  { name: 'puffball', height: .49, island: 57, banks: [57,56,58,71], a: [13.83,-3.94], b: [12.9,-3.1], hops: 3, pause: .62, takeoff: 'puffHop' },
]

// On the gate's right lawn, clear of the landing and the flagstones.
export const fortPuffPath = {
  ...paths[1], island:59, banks:[59], a:[18.72,-7.09], b:[17.99,-6.02],
  localOnly:true, pause:.76,
}

export const cubePath = {
  name: 'grumpy_cube', height: .64, island: 51, a: [5.67,6.12], b: [5.98,7.12], pause: .43,
}

// Across the red spring. Same stride length, half a leg between slams.
export const farCubePath = {
  ...cubePath, a: [6.85,2.65], b: [5.85,2.96], phase: .5,
}

export const startDumplingPath = {
  ...paths[0], island: 0, banks: [0], a: [-15.8,27.72], b: [-16.55,28.21],
}

export const treeDumplingPath = {
  ...startDumplingPath, a: [-18.95,23.15], b: [-18.05,23.83],
}

// Re-sample after posing so the moving foot follows the terrain too.
function groundedPose(actor, lawn, action, mixer, place) {
  const feet = ['FootL','FootR'].map(name => ({
    bone: actor.getObjectByName(name), offset: 0, sample: new Vector3(),
  }))
  return function ground(local) {
    // Undo the last terrain correction even when the mixer skips a repeat key.
    for (const foot of feet) foot.bone.position.y -= foot.offset
    action.time = local
    mixer.update(0)
    if (place) place()
    // The small ripples on a lawn can put the soles at different heights.
    // Sample under each ankle, then carry the body at their mean elevation.
    for (const { bone, sample } of feet) {
      sample.copy(bone.position).multiplyScalar(actor.scale.y)
        .applyQuaternion(actor.quaternion).add(actor.position)
      sample.y = lawn.grassHeight(sample)
    }
    actor.position.y = (feet[0].sample.y + feet[1].sample.y)/2
    for (const foot of feet) {
      foot.offset = (foot.sample.y-actor.position.y)/actor.scale.y
      foot.bone.position.y += foot.offset
    }
  }
}

// As with Tiny, sample a whole number of cycles along a fixed lawn chord.
// Grounded time advances the pose alone, including at both ends of a turn.
export function hopPatrol(model, surfaces, path) {
  const actor = model.scene
  const { launch, land, height } = actor.userData
  actor.scale.setScalar(path.height/height)
  const lawn = surfaces.find(s => s.island === path.island)
  const a = new Vector3(path.a[0], 0, path.a[1])
  const b = new Vector3(path.b[0], 0, path.b[1])
  const yaw = Math.atan2(b.x-a.x, b.z-a.z)
  const mixer = new AnimationMixer(actor)
  const clip = AnimationClip.findByName(model.animations, 'Hop')
  const action = mixer.clipAction(clip).play()
  const cycle = clip.duration
  const leg = (path.hops+1)*cycle + path.pause
  const root = actor.getObjectByName('Root')
  const ground = groundedPose(actor,lawn,action,mixer)
  // The same authored key drives patrol hops and the trip home after a roll.
  const cue = path.takeoff ?? path.landing
  function hopSound(before,after,step,turn,target,audio) {
    const key = step*cycle + (path.takeoff ? launch : land)
    if (target && cue && before < key && after >= key) {
      audio?.[cue]?.(turn,actor.position.distanceTo(target))
    }
  }
  const special = name => {
    const clip = mixer.clipAction(AnimationClip.findByName(model.animations,name)).play()
    clip.enabled = false
    return clip
  }
  const spin = path.name === 'puffball' ? special('Spin') : null
  const swirl = spin && puffSwirl(actor,root,path.height)
  const attack = hopperAttack(actor,lawn,surfaces,ground,action,cycle,path,hopSound,
    spin ? { spin, roll:special('Roll') } : { bounds:special('Bounds') })
  let clock = 0

  function pose(time) {
    const lap = Math.floor(time/leg)
    const elapsed = time - lap*leg
    const step = Math.floor(elapsed/cycle)
    const turn = step === path.hops
    const local = step > path.hops ? 0 : elapsed-step*cycle
    const air = MathUtils.clamp((local-launch)/(land-launch),0,1)
    const fraction = Math.min(1,(step+air)/path.hops)
    actor.position.lerpVectors(a,b,lap%2 ? 1-fraction : fraction)
    const pivot = turn ? MathUtils.smoothstep(air,0,1) : Number(step > path.hops)
    actor.rotation.y = yaw + Math.PI*(lap%2 + pivot)
    ground(local)
    if (turn) actor.position.y -= .58*root.position.y*actor.scale.y
  }

  pose(0)
  function update(dt, target, audio) {
    const phase = clock%leg
    const local = phase >= (path.hops+1)*cycle ? 0 : phase%cycle
    if (attack.update(dt,target,local,audio)) {
      swirl?.(dt,attack.state)
      // Resume from the neutral pose at this exact landing point.
      if (attack.state === 'windup' && local > 0) {
        clock = (clock-local+(local>=land ? cycle : 0))%(2*leg)
      }
      return
    }
    const before = clock%leg
    clock = (clock+dt)%(2*leg)
    pose(clock)
    // Include the pivot, but never trigger during the idle interval.
    const after = clock%leg
    const step = Math.floor(after/cycle)
    if (step <= path.hops) hopSound(before,after,step,step === path.hops,target,audio)
  }
  function reset() {
    attack.reset()
    swirl?.(1,'patrol')
    clock = 0
    pose(0)
  }
  return { actor, pose, update, cycle, leg, yaw, path, reset, cancel: attack.cancel,
    impact: attack.impact, get dangerous() { return attack.dangerous }, get state() { return attack.state } }
}

// Drive travel from the supporting foot in the Blender clip. The first
// and last steps are half length. The entire jump stays over the endpoint.
export function cubePatrol(model, surfaces, path = cubePath) {
  const actor = model.scene
  const { height, launch, drop, land, steps, beat, stride } = actor.userData
  actor.scale.setScalar(path.height/height)
  const lawn = surfaces.find(s => s.island === path.island)
  const a = new Vector3(path.a[0],0,path.a[1])
  const b = new Vector3(path.b[0],0,path.b[1])
  const yaw = Math.atan2(b.x-a.x,b.z-a.z)
  const mixer = new AnimationMixer(actor)
  const clip = AnimationClip.findByName(model.animations,'WaddleSlam')
  const action = mixer.clipAction(clip).play()
  const cycle = clip.duration
  const leg = cycle + path.pause
  const feet = ['FootR','FootL'].map(name => actor.getObjectByName(name))
  const rest = feet.map(foot => foot.position.z)
  const strideScale = a.distanceTo(b)/((steps-1)*stride*actor.scale.z)
  let clock = 0
  // The full width including the mitts is one model unit.
  const radius = combat.ringRadius
  const dust = slamDust(actor,1,radius)
  let landed = false
  const correction = [0,0]
  function place() {
    const lap = Math.floor(clock/leg)
    const local = clock-lap*leg
    const step = Math.min(steps-1,Math.floor(local/beat))
    const pivot = MathUtils.smoothstep(local,launch,drop)
    actor.rotation.y = yaw + Math.PI*(lap%2 + pivot)
    const i = step%2
    const offset = feet[i].position.z-rest[i]
    const fraction = MathUtils.clamp((step-offset/stride)/(steps-1),0,1)
    actor.position.lerpVectors(a,b,lap%2 ? 1-fraction : fraction)
    for (let j=0;j<2;j++) {
      correction[j] = (feet[j].position.z-rest[j])*(strideScale-1)
      feet[j].position.z += correction[j]
    }
  }
  const ground = groundedPose(actor,lawn,action,mixer,place)
  function pose(time) {
    landed = false
    clock = time%(2*leg)
    const local = clock%leg
    for (let j=0;j<2;j++) feet[j].position.z -= correction[j]
    ground(local >= cycle ? 0 : local)
    dust(local-land)
  }
  pose((path.phase ?? 0)*leg)
  function update(dt, target, audio) {
    const before = clock%leg
    pose(clock+dt)
    const after = clock%leg
    const start = after < before ? before-leg : before
    landed = start < land && after >= land
    if (!target || !audio) return
    // Let the soft onset swell into the peak tilt midway through the step.
    const step = Math.floor(after/beat)
    const cue = (step+.25)*beat
    if (step < steps && start < cue && after >= cue) {
      audio.wobble?.(step%2 === 0,actor.position.distanceTo(target))
    }
    if (landed) audio.slam?.(actor.position.distanceTo(target))
  }
  return {
    actor, pose, update, cycle, leg, yaw, path,
    reset() { pose((path.phase ?? 0)*leg) },
    cancel() {
      const local = clock%leg
      if (local >= steps*beat && local < land) pose(clock-local+land)
      dust(-1)
    },
    get slamRadius() { return landed ? radius*actor.scale.x : 0 },
    get state() {
      const local = clock%leg
      return local >= drop && local <= land ? 'slam' : 'waddle'
    },
  }
}

async function loadHopper(group, surfaces, path, ...copies) {
  const urls = import.meta.glob('../../assets/character/{angry_dumpling_sa,puffball,grumpy_cube}.glb', {
    eager: true, query: '?url', import: 'default',
  })
  const loader = new GLTFLoader()
  const model = await loader.loadAsync(urls['../../assets/character/'+path.name+'.glb'])
  model.scene.traverse(part => {
    if (!part.isMesh) return
    part.receiveShadow = true
    // Cover the full jump, independent of which pose first enters the view.
    const h = model.scene.userData.height
    part.boundingSphere = path.name === 'grumpy_cube'
      ? new Sphere(new Vector3(0,2.06*h,0),2.36*h)
      : path.name === 'puffball' ? new Sphere(new Vector3(0,1.7*h,0),1.95*h)
        : new Sphere(new Vector3(0,1.5*h,0),1.8*h)
    if (path.name === 'puffball' && part.material.name !== 'Lilac locks') {
      part.material.emissiveMap = part.material.map
      part.material.emissive.setRGB(.26,.23,.26)
    }
    if (part.material.name === 'Lilac locks') {
      const mat = part.material
      mat.map.anisotropy = 4
      mat.onBeforeCompile = shader => {
        // Normals follow the plush surface on both sides of a lock.
        shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_begin>', `
          #include <normal_fragment_begin>
          normal *= faceDirection;
        `).replace('#include <opaque_fragment>', `
          float fuzz = pow(1. - max(0.,dot(normal,normalize(vViewPosition))), 2.5);
          outgoingLight = .84 * outgoingLight + diffuseColor.rgb * (.47 + .24 * fuzz);
          #include <opaque_fragment>
          // Preserve premultiplication. The half-float composite uses
          // coverage above one to soften occlusion on individual hairs.
          // Keep contact shadow where the coat parts at the cheeks and toes.
          gl_FragColor *= 1. + .82 * (1. - smoothstep(.50,1.,vMapUv.y));
        `)
      }
    }
  })
  const patrol = path.name === 'grumpy_cube' ? cubePatrol : hopPatrol
  // Clone before posing. Share the mesh and textures, with independent rigs.
  const scenes = [model.scene,...copies.map(() => clone(model.scene))]
  return [path,...copies].map((route,i) => {
    const scene = scenes[i]
    group.add(scene)
    return patrol({ scene, animations:model.animations },surfaces,route)
  })
}

export async function addHoppers(group, surfaces) {
  const [[terrace, starter, tree], [puff,fortPuff], [cube,farCube]] = await Promise.all([
    loadHopper(group,surfaces,paths[0],startDumplingPath,treeDumplingPath),
    loadHopper(group,surfaces,paths[1],fortPuffPath),
    loadHopper(group,surfaces,cubePath,farCubePath),
  ])
  return [terrace,puff,cube,starter,farCube,tree,fortPuff]
}
