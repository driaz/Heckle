import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { movement as tune } from './tuning.js'
import { victoryPose } from './victory.js'
import { tailPose } from './tail-pose.js'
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
  turnJoint(rest, 'Head', -.35 - T.MathUtils.degToRad(3))
  turnJoint(rest, 'RightArm', -.13, 0, .1)
  turnJoint(rest, 'RightForeArm', -.71)
  turnJoint(rest, 'RightHand', .58, 0, -.13)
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

// Sample either side of the forward pose. The neck shares the turn so
// Rusty can look around without turning his shoulders or steering the player.
function lookAround() {
  function turn(bone, pitch, yaw, tilt) {
    const keys = [-1, 0, 1].flatMap(side => {
      const angle = new T.Euler(pitch*Math.abs(side), yaw*side, tilt*side)
      return new T.Quaternion().setFromEuler(angle).toArray()
    })
    return new T.QuaternionKeyframeTrack('mixamorig'+bone+'.quaternion', [0,1,2], keys)
  }
  return new T.AnimationClip('LookAround', 2, [
    turn('Neck', -.008, .06, 0),
    turn('Head', -.019, .16, .03),
  ], T.AdditiveAnimationBlendMode)
}

// Additive keys leave the breathing, glove movement and tail loop running.
// The leg rotations are local XYZ offsets in radians, solved for this rig
// with the left sole fixed and the right boot pivoting about its heel.
function toeTap() {
  const duration = 2.8
  const times = Array.from({ length: 85 }, (_, i) => i/30)
  const ease = T.MathUtils.smoothstep
  const pulse = (t, start, peak, end) => ease(t, start, peak) - ease(t, peak, end)
  const lean = times.map(t => ease(t, 0, .58) - ease(t, 1.78, 2.65))
  const tap = times.map(t => pulse(t, .62, .86, 1.03) + .85*pulse(t, 1.16, 1.38, 1.53))
  const glance = times.map(t => pulse(t, 1.4, 2.05, duration))
  const tracks = [new T.VectorKeyframeTrack('mixamorigHips.position', times,
    lean.flatMap(w => [.061*w, -.013*w, 0]))]

  function turn(bone, weights, base, raised = base) {
    const values = []
    const start = new T.Quaternion().setFromEuler(new T.Euler(...base))
    const end = new T.Quaternion().setFromEuler(new T.Euler(...raised))
    for (const [i, weight] of weights.entries()) {
      const target = start.clone().slerp(end, tap[i])
      values.push(...new T.Quaternion().slerp(target, weight).toArray())
    }
    tracks.push(new T.QuaternionKeyframeTrack('mixamorig'+bone+'.quaternion', times, values))
  }
  turn('LeftUpLeg', lean, [-.1565,-.0061,.0783])
  turn('LeftLeg', lean, [.3014,-.0471,.0719])
  turn('LeftFoot', lean, [-.1283,.0932,-.1182])
  turn('RightUpLeg', lean, [-.0272,-.0013,.0939], [-.1488,-.0102,.1369])
  turn('RightLeg', lean, [-.065,-.0275,.0171], [.2974,-.0518,-.0334])
  turn('RightFoot', lean, [.0849,.0734,-.0962], [-.303,.0409,.0503])
  turn('Spine1', lean, [0, .025, -.048])
  turn('LeftArm', lean, [.08, 0, .045])
  turn('RightArm', lean, [-.08, 0, -.09])
  turn('Head', glance, [-.075, .13, .02])
  return new T.AnimationClip('ToeTap', duration, tracks, T.AdditiveAnimationBlendMode)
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
  const tap = mixer.clipAction(toeTap()).setEffectiveWeight(0).play()
  tap.paused = true
  const look = mixer.clipAction(lookAround()).setEffectiveWeight(0).play()
  look.paused = true
  look.time = 1

  function blend(action, weight, dt) {
    action.weight = T.MathUtils.damp(action.weight, weight, 1/tune.animationBlend, dt)
  }

  // A movement interrupt fades the current pose out and resets the wait.
  const firstDelay = 5
  let tapTime = -firstDelay
  let glanceAt = null, hold = 0, side = Math.random() < .5 ? -1 : 1
  function scheduleGlance(delay) {
    glanceAt = tapTime + delay
    hold = T.MathUtils.randFloat(.4, .85)
  }

  function updateIdle(still, dt) {
    if (!still) {
      tapTime = -firstDelay
      glanceAt = null
      blend(look, 0, dt)
      blend(tap, 0, dt)
      return
    }
    tapTime += dt
    const duration = tap.getClip().duration
    if (tapTime >= duration) {
      tap.time = 0
      tapTime -= duration + T.MathUtils.randFloat(8, 15)
    }
    if (tapTime >= 0) tap.time = tapTime
    blend(tap, tapTime >= 0 ? 1 : 0, dt)

    // Only start a glance when there's room to settle before the toe taps.
    if (tapTime >= 0) glanceAt = null
    else if (glanceAt === null) scheduleGlance(T.MathUtils.randFloat(1.5, 2.6))
    if (glanceAt === null || glanceAt > -2 || tapTime < glanceAt) {
      blend(look, 0, dt)
      return
    }
    const glanceTime = tapTime - glanceAt
    const out = T.MathUtils.smoothstep(glanceTime, 0, .38)
    const back = T.MathUtils.smoothstep(glanceTime, .38+hold, .93+hold)
    look.time = 1 + side*(out-back)
    look.weight = 1
    if (back === 1) {
      side = -side
      scheduleGlance(T.MathUtils.randFloat(2.6, 4.8))
    }
  }

  const shadow = new T.Mesh(new T.PlaneGeometry(.67,.67), new T.ShaderMaterial({
    uniforms: { strength: { value: tune.shadowOpacity } },
    transparent: true, depthWrite: false,
    vertexShader: `varying vec2 point;
      void main() {
        point = uv - .5;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `uniform float strength;
      varying vec2 point;
      void main() {
        gl_FragColor = vec4(.035,.022,.015,strength * (1. - smoothstep(.07,.49,length(point))));
      }`,
  }))
  shadow.rotation.x = -Math.PI/2
  scene.add(actor, shadow)

  const attack = tailPose(rig,pivot)
  const victory = victoryPose(rig,actor,shadow)
  function pose(player, dt, onStep, swing, celebrating=false) {
    victory.restore()
    attack.restore()
    const { velocity, position, grounded } = player
    actor.position.copy(position)
    pivot.rotation.x = player.flip < 1 ? 2*Math.PI*T.MathUtils.smoothstep(player.flip,0,1) : 0
    const speed = Math.hypot(velocity.x, velocity.z)
    if (swing) actor.rotation.y = swing.heading
    else if (speed > .05) {
      const angle = Math.atan2(velocity.x, velocity.z) - actor.rotation.y
      actor.rotation.y += Math.atan2(Math.sin(angle), Math.cos(angle)) * (1 - Math.exp(-tune.turnRate*dt))
    }
    const moving = T.MathUtils.smoothstep(speed, 0, tune.walkSpeed*.6)
    const running = T.MathUtils.smoothstep(speed, tune.walkSpeed, tune.runSpeed*.85)
    updateIdle(grounded && speed === 0 && !swing?.busy && !celebrating, dt)
    blend(rest, grounded ? 1-moving : 0, dt)
    blend(walk, grounded ? moving-running : 0, dt)
    blend(run, grounded ? running : 0, dt)
    blend(jump, grounded ? 0 : 1, dt)
    walk.timeScale = T.MathUtils.clamp(speed/tune.walkSpeed, .65, 1.6)
    run.timeScale = T.MathUtils.clamp(1.42*speed/tune.runSpeed, .85, 1.65)
    // Skip the clip's long wind-up. Hold the extended legs on longer falls.
    const phase = T.MathUtils.clamp(1 - velocity.y/tune.jumpSpeed, 0, 2)
    jump.time = grounded ? 1.16 : .49 + .305*phase
    // The landing frames keep both boots down as the knees absorb the load.
    if (player.springCompression != null) jump.time = 1.1 + .22*player.springCompression
    mixer.update(dt)
    attack.apply(swing)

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
      shadow.scale.setScalar(grounded ? 1 : 1.2)
      shadow.material.uniforms.strength.value = tune.shadowOpacity * (grounded ? 1 : tune.airShadowBoost)
    }
  }
  return { actor, pose, celebrate:victory.apply }
}
