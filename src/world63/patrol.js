import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { clone } from 'three/addons/utils/SkeletonUtils.js'
import { combat, troublemakers as tune } from './tuning.js'
import { inset } from './collision.js'
import { addHoppers } from './hoppers.js'
import { slideDust } from './dust.js'
import { chase } from './chase.js'

// Backward travel of each planted foot is about .27 model units per step.
// Advance the clip by distance, so a stop freezes the feet through the turn.
const stride = .54

export function patrol(group, surfaces, model, path) {
  const actor = clone(model.scene)
  actor.scale.setScalar(tune.scale)
  group.add(actor)
  const mixer = new T.AnimationMixer(actor)
  const clip = T.AnimationClip.findByName(model.animations, 'Walking')
  const walk = mixer.clipAction(clip).play()
  const run = mixer.clipAction(T.AnimationClip.findByName(model.animations, 'Running')).play()
  const dive = mixer.clipAction(T.AnimationClip.findByName(model.animations, 'Dive')).play()
  dive.weight = 0
  run.weight = 0
  const a = new T.Vector3(path.a[0], 0, path.a[1])
  const b = new T.Vector3(path.b[0], 0, path.b[1])
  const lawn = surfaces.filter(s => s.island !== null && inset(s,a) >= tune.edgeMargin &&
    inset(s,b) >= tune.edgeMargin).sort((p,q) => q.center.y-p.center.y)[0]
  const yaw = Math.atan2(b.x-a.x, b.z-a.z)
  const speed = path.speed * tune.speed
  const duration = a.distanceTo(b) / speed
  // Fit whole strides so every pivot starts with both feet planted.
  const cycles = Math.max(1, Math.round(a.distanceTo(b) / (stride * tune.scale)))
  const cycle = duration / cycles
  const leg = duration + tune.turnTime

  function pose(time) {
    const lap = Math.floor(time / leg)
    const elapsed = time - lap*leg
    const walking = Math.min(elapsed, duration)
    const t = walking / duration
    const position = lap % 2 ? 1-t : t
    actor.position.lerpVectors(a, b, position)
    actor.position.y = lawn.grassHeight(actor.position)
    const turn = T.MathUtils.smoothstep(elapsed, duration, leg)
    actor.rotation.y = yaw - Math.PI * (lap % 2 + turn)
    // Frame 2 of the 31-frame cycle has both feet down.
    walk.time = (t*cycles + 2/31) % 1 * clip.duration
    mixer.update(0)
  }

  const offset = path.offset * duration
  pose(offset)
  const pursuit = chase(actor,lawn,surfaces)
  const dust = slideDust(group,actor,tune.dive.slide-tune.dive.land)
  let clock = offset
  function update(dt, target, audio) {
    const previous = pursuit.diveTime
    const step = target ? pursuit.update(dt,target,audio?.alert) : null
    const t = pursuit.diveTime
    dust(t-tune.dive.land)
    if (previous < tune.dive.land-1e-8 && t >= tune.dive.land-1e-8) {
      audio?.slide?.(actor.position.distanceTo(target))
    }
    dive.time = t
    dive.weight = T.MathUtils.smoothstep(t,0,5/60) * (1-T.MathUtils.smoothstep(t,tune.dive.end-.15,tune.dive.end))
    if (step === null) {
      run.weight = 0
      walk.weight = 1
      clock += dt
      pose(clock)
      return
    }
    // Sample by distance and blend back to the paused walk when stopped.
    // The run's planted toe moves about 1.15 model units per full cycle.
    const duration = run.getClip().duration
    const before = run.time/duration
    const after = before + step/(1.15*tune.scale)
    run.time = (after % 1)*duration
    if (audio && step > 0 && pursuit.state === 'chase') {
      // Toe contacts in the 19-frame loop. Test the interval, including wraps.
      for (const frame of [6,16]) {
        const contact = frame/19
        if (Math.floor(after-contact) > Math.floor(before-contact)) {
          audio.patter?.(frame === 6, actor.position.distanceTo(target))
        }
      }
    }
    run.weight = T.MathUtils.damp(run.weight, step > 0 ? 1 : 0, 24, dt)
    run.weight *= 1-dive.weight
    walk.weight = 1-run.weight-dive.weight
    // The original run sits .12 model units lower than the grounded walk.
    actor.position.y += .12*tune.scale*run.weight
    mixer.update(0)
  }
  function reset() {
    pursuit.reset()
    dust(-1)
    run.time = dive.time = run.weight = dive.weight = 0
    walk.weight = 1
    clock = offset
    pose(clock)
  }
  return { actor, pose, update, reset, cancel: () => dust(-1), island: lawn.island, offset, cycle, duration, yaw, get diveTime() { return pursuit.diveTime }, get state() { return pursuit.state } }
}

// Soft grazing light on the coat. Evaluate the face mask before skinning
// so the eyes and frown keep their original contrast throughout the walk.
function peachCoat(material) {
  material.customProgramCacheKey = () => 'tiny-peach-coat'
  material.onBeforeCompile = program => {
    program.vertexShader = 'varying float coat;\n' + program.vertexShader.replace(
      '#include <begin_vertex>', `
        #include <begin_vertex>
        vec2 eyes = (vec2(abs(position.x),position.y) - vec2(.215,1.055)) / vec2(.205,.166);
        vec2 mouth = (position.xy - vec2(0.,.886)) / vec2(.144,.081);
        float face = 1. - smoothstep(.90,1.42,min(dot(eyes,eyes),dot(mouth,mouth)));
        coat = 1. - face*smoothstep(.32,.43,position.z);
      `)
    program.fragmentShader = 'varying float coat;\n' + program.fragmentShader.replace(
      '#include <opaque_fragment>', `
        float fuzz = pow(1. - max(0.,dot(normal,normalize(vViewPosition))), 2.5);
        outgoingLight += coat * diffuseColor.rgb * (.18 + .38 * fuzz);
        #include <opaque_fragment>
      `)
  }
}

export async function addPatrols(scene, surfaces, variant) {
  // Both models ship in Git. Keep the original available for comparison
  // and as a fallback if the coat is absent during a local rebuild.
  const models = import.meta.glob('../../assets/character/tiny_troublemaker*.glb', {
    eager: true, query: '?url', import: 'default',
  })
  const fur = models['../../assets/character/tiny_troublemaker_fur.glb']
  const original = variant === 'original' || !fur
  const url = original ? models['../../assets/character/tiny_troublemaker.glb'] : fur
  const group = new T.Group()
  const [model, hoppers] = await Promise.all([
    new GLTFLoader().loadAsync(url), addHoppers(group, surfaces),
  ])
  model.scene.traverse(part => {
    if (!part.isMesh) return
    part.receiveShadow = true
    if (!original) peachCoat(part.material)
  })
  scene.add(group)
  const walkers = tune.patrols.map(path => patrol(group, surfaces, model, path))
  const all = [...hoppers,...walkers]
  function update(dt, target, audio) {
    for (const npc of all) {
      if (npc.defeated || npc.stunned > 0) continue
      npc.update(npc.angry ? dt*combat.angrySpeed : dt,target,audio)
    }
  }
  return { group, walkers, hoppers, update }
}
