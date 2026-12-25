import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { clone } from 'three/addons/utils/SkeletonUtils.js'
import { troublemakers as tune } from './tuning.js'

// Backward travel of each planted foot is about .27 model units per step.
// Advance the clip by distance, so a stop freezes the feet through the turn.
const stride = .54

// The collision lawns are flat. Sample the rippled render surface once at
// load time so even these short legs follow the visible dirt path.
function groundProfile(lawns, a, b) {
  const ray = new T.Raycaster(new T.Vector3(), new T.Vector3(0,-1,0))
  const count = Math.ceil(a.distanceTo(b) / .05)
  const heights = []
  for (let i = 0; i <= count; i++) {
    ray.ray.origin.lerpVectors(a, b, i/count).y = 10
    heights.push(ray.intersectObjects(lawns, false)[0].point.y)
  }
  return fraction => {
    const index = Math.min(count-1, Math.floor(fraction*count))
    return T.MathUtils.lerp(heights[index], heights[index+1], fraction*count-index)
  }
}

function patrol(group, lawns, model, clip, path) {
  const actor = clone(model)
  actor.scale.setScalar(tune.scale)
  group.add(actor)
  const mixer = new T.AnimationMixer(actor)
  const walk = mixer.clipAction(clip).play()
  const a = new T.Vector3(path.a[0], 0, path.a[1])
  const b = new T.Vector3(path.b[0], 0, path.b[1])
  const height = groundProfile(lawns, a, b)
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
    actor.position.y = height(position)
    const turn = T.MathUtils.smoothstep(elapsed, duration, leg)
    actor.rotation.y = yaw - Math.PI * (lap % 2 + turn)
    // Frame 2 of the 31-frame cycle has both feet down.
    walk.time = (t*cycles + 2/31) % 1 * clip.duration
    mixer.update(0)
  }

  const offset = path.offset * duration
  pose(offset)
  return { actor, pose, offset, cycle, duration, yaw }
}

export async function addPatrols(scene) {
  const url = new URL('../../assets/character/tiny_troublemaker.glb', import.meta.url)
  const model = await new GLTFLoader().loadAsync(url.href)
  const clip = T.AnimationClip.findByName(model.animations, 'Walking')
  model.scene.traverse(part => {
    if (part.isMesh) part.receiveShadow = true
  })
  const lawns = scene.children.filter(part => part.geometry?.hasAttribute('trail'))
  const group = new T.Group()
  scene.add(group)
  const walkers = tune.patrols.map(path => patrol(group, lawns, model.scene, clip, path))
  let time = 0
  function update(dt) {
    time += dt
    for (const walker of walkers) walker.pose(time + walker.offset)
  }
  return { group, walkers, update }
}
