import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { movement as tune } from './tuning.js'
import { floorBelow } from './collision.js'

// Local rotations relative to Rusty's original standing frame.
function turnJoint(clip, bone, x, y = 0, z = 0) {
  const track = clip.tracks.find(t => t.name === 'mixamorig' + bone + '.quaternion')
  const turn = new T.Quaternion().setFromEuler(new T.Euler(x, y, z))
  new T.Quaternion().fromArray(track.values).multiply(turn).normalize().toArray(track.values)
}

// Bake the small idle motions into one loop so they fade together on movement.
function standingIdle(clip) {
  const rest = T.AnimationUtils.subclip(clip, 'Rest', 0, 1)
  const cycle = 3.6
  // Look along the path. Soften the bent right elbow and let the gloves
  // hang in a loose curl instead of holding the stretch's opening pose.
  turnJoint(rest, 'Head', -.35)
  turnJoint(rest, 'RightForeArm', -.46)
  turnJoint(rest, 'RightHand', .42, 0, -.13)
  turnJoint(rest, 'LeftForeArm', .12)
  turnJoint(rest, 'LeftHand', .06, 0, .1)
  for (const [side, sign] of [['Left', 1], ['Right', -1]]) {
    turnJoint(rest, side+'HandThumb1', 0, 0, -.45*sign)
    for (const finger of ['Index','Middle','Ring','Pinky']) {
      turnJoint(rest, side+'Hand'+finger+'1', .15, 0, .23*sign)
      turnJoint(rest, side+'Hand'+finger+'2', 0, 0, .24*sign)
    }
  }
  function lift(bone, peak, dx, dy, dz) {
    const name = 'mixamorig' + bone + '.position'
    const index = rest.tracks.findIndex(track => track.name === name)
    const [x, y, z] = rest.tracks[index].values
    rest.tracks[index] = new T.VectorKeyframeTrack(name, [0, peak, cycle],
      [x,y,z, x+dx,y+dy,z+dz, x,y,z], T.InterpolateSmooth)
  }
  lift('Spine2', 1.5, 0, .018, .006)
  lift('LeftShoulder', 1.65, .003, .0045, 0)
  lift('RightShoulder', 1.65, -.003, .0045, 0)

  // These joints bend sideways around their local Z axes. Rotate from
  // the authored pose to preserve the curve of the tail and the gloves.
  const axis = new T.Vector3(0, 0, 1)
  const times = Array.from({ length: 37 }, (_, i) => cycle*i/36)
  function sway(bone, degrees, delay, wave) {
    const name = bone + '.quaternion'
    const index = rest.tracks.findIndex(track => track.name === name)
    const base = new T.Quaternion().fromArray(rest.tracks[index].values)
    const values = []
    for (const t of times) {
      const angle = T.MathUtils.degToRad(degrees) * wave(2*Math.PI*(t-delay)/cycle)
      const turn = new T.Quaternion().setFromAxisAngle(axis, angle)
      values.push(...turn.premultiply(base).normalize().toArray())
    }
    rest.tracks[index] = new T.QuaternionKeyframeTrack(name, times, values)
  }

  // Keep the root planted and let the brush trail the rest of the tail.
  sway('RustyTail2', 1.6, 0, Math.sin)
  sway('RustyTail3', 2.2, .12, Math.sin)
  sway('RustyTail4', 2.9, .25, Math.sin)
  sway('RustyTail5', 2.6, .39, Math.sin)

  // Let each glove swing out a little on the inhale and settle after the elbow.
  const relax = phase => .5 - .5*Math.cos(phase)
  sway('mixamorigLeftForeArm', 4, .02, relax)
  sway('mixamorigLeftHand', 3, .2, relax)
  sway('mixamorigRightForeArm', -3, .15, relax)
  sway('mixamorigRightHand', -3.5, .33, relax)
  return rest.resetDuration()
}

// Local joint quaternions for Rusty's lower left palm and upper right
// glove. The two poses share the same breathing and tail tracks.
function foldedArms(rest) {
  const folded = rest.clone()
  folded.name = 'FoldedArms'
  const pose = {
    LeftShoulder: [-.50331,-.52138,-.65097,.22601],
    LeftArm: [.17012,-.82821,.36663,-.38821],
    LeftForeArm: [.36792,.00896,.00354,.92981],
    LeftHand: [-.46878,-.00443,.2245,-.8543],
    RightShoulder: [.32165,-.59415,-.73617,-.03978],
    RightArm: [.16055,.70051,-.23195,-.65552],
    RightForeArm: [.47117,.22912,.1282,.84206],
    RightHand: [-.08053,.11019,.62935,.76504],
  }
  for (const [bone, values] of Object.entries(pose)) {
    const name = 'mixamorig' + bone + '.quaternion'
    const index = folded.tracks.findIndex(track => track.name === name)
    const rotation = new T.Quaternion(...values).normalize()
    folded.tracks[index] = new T.QuaternionKeyframeTrack(name, [0], rotation.toArray())
  }
  return folded
}

export async function addRusty(scene, surfaces) {
  const url = new URL('../../assets/character/rusty.glb', import.meta.url)
  const { scene: rig, animations } = await new GLTFLoader().loadAsync(url.href)
  const bounds = new T.Box3().setFromObject(rig, true)
  const hips = rig.getObjectByName('mixamorigHips').getWorldPosition(new T.Vector3())
  rig.position.set(-hips.x, -bounds.min.y, -hips.z)
  const actor = new T.Group()
  // Leave headroom under the fort arch and space to turn on the small stones.
  actor.scale.setScalar(1.14 / (bounds.max.y - bounds.min.y))
  actor.rotation.y = Math.PI
  // Rotate just the model about its centre. Heading, feet, contact shadow
  // and the camera's tracking target all stay in world space.
  const pivot = new T.Group()
  pivot.position.y = (bounds.max.y - bounds.min.y)/2
  rig.position.y -= pivot.position.y
  pivot.add(rig)
  actor.add(pivot)
  rig.traverse(part => {
    if (part.isMesh) {
      part.receiveShadow = true
      part.frustumCulled = false
    }
  })

  const mixer = new T.AnimationMixer(rig)
  const [walk, run, jump] = ['Walking','Running','Regular_Jump'].map(name => {
    const clip = animations.find(a => a.name === name)
    return mixer.clipAction(clip).setEffectiveWeight(0).play()
  })
  jump.paused = true
  const clip = animations.find(a => a.name === 'Idle_03')
  const rest = mixer.clipAction(standingIdle(clip)).play()
  const fold = mixer.clipAction(foldedArms(rest.getClip())).setEffectiveWeight(0).play()

  function blend(action, weight, dt) {
    action.weight = T.MathUtils.damp(action.weight, weight, 1/tune.animationBlend, dt)
  }

  // Keep the original idle schedule. Ease the arms in and back out while
  // both standing loops run in sync, even when one has zero weight.
  const firstDelay = 5
  let foldTime = -firstDelay
  function foldWeight(still, dt) {
    if (!still) {
      foldTime = -firstDelay
      return 0
    }
    foldTime += dt
    if (foldTime >= clip.duration) foldTime -= clip.duration + T.MathUtils.randFloat(8, 15)
    return T.MathUtils.smoothstep(Math.min(foldTime, clip.duration-foldTime), 0, .8)
  }

  const shadow = new T.Mesh(new T.PlaneGeometry(.67,.67), new T.ShaderMaterial({
    transparent: true, depthWrite: false,
    vertexShader: `varying vec2 point;
      void main() {
        point = uv - .5;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `varying vec2 point;
      void main() {
        gl_FragColor = vec4(.035,.022,.015,.48 * (1. - smoothstep(.07,.49,length(point))));
      }`,
  }))
  shadow.rotation.x = -Math.PI/2
  scene.add(actor, shadow)

  function pose(player, dt, onStep) {
    const { velocity, position, grounded } = player
    actor.position.copy(position)
    pivot.rotation.x = player.flip < 1 ? 2*Math.PI*T.MathUtils.smoothstep(player.flip,0,1) : 0
    const speed = Math.hypot(velocity.x, velocity.z)
    if (speed > .05) {
      const angle = Math.atan2(velocity.x, velocity.z) - actor.rotation.y
      actor.rotation.y += Math.atan2(Math.sin(angle), Math.cos(angle)) * (1 - Math.exp(-tune.turnRate*dt))
    }
    const moving = T.MathUtils.smoothstep(speed, 0, tune.walkSpeed*.6)
    const running = T.MathUtils.smoothstep(speed, tune.walkSpeed, tune.runSpeed*.85)
    const folded = foldWeight(grounded && speed === 0, dt)
    blend(rest, grounded ? 1-moving-folded : 0, dt)
    blend(fold, folded, dt)
    blend(walk, grounded ? moving-running : 0, dt)
    blend(run, grounded ? running : 0, dt)
    blend(jump, grounded ? 0 : 1, dt)
    walk.timeScale = T.MathUtils.clamp(speed/tune.walkSpeed, .65, 1.6)
    run.timeScale = T.MathUtils.clamp(1.42*speed/tune.runSpeed, .85, 1.65)
    // Skip the clip's long wind-up. Hold the extended legs on longer falls.
    const phase = T.MathUtils.clamp(1 - velocity.y/tune.jumpSpeed, 0, 2)
    jump.time = grounded ? 1.16 : .49 + .305*phase
    mixer.update(dt)

    if (onStep && grounded && speed > .35) {
      // Boot contacts measured in the 30 Hz source clips. Check the interval
      // swept this frame so a slow render or clip wrap can't skip a strike.
      const sprint = run.weight > walk.weight
      const action = sprint ? run : walk
      const start = action.time - dt*action.timeScale
      const crossed = frame => start < frame/30 && action.time >= frame/30
      if (sprint ? crossed(6) || crossed(15) : crossed(2) || crossed(16)) {
        onStep(speed)
      }
    }

    const floor = floorBelow(surfaces, position, position.y + .035)
    shadow.visible = !!floor
    if (floor) {
      shadow.position.copy(position).setY(floor.height(position) + .021)
      shadow.scale.setScalar(1 / (1 + .22 * Math.max(0,position.y - shadow.position.y)))
    }
  }
  return { actor, pose }
}
