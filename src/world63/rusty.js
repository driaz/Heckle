import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { movement as tune } from './tuning.js'
import { floorBelow } from './collision.js'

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
  const actions = ['Idle_03','Walking','Running','Regular_Jump'].map((name,i) => {
    const clip = animations.find(a => a.name === name)
    return mixer.clipAction(clip).setEffectiveWeight(i === 0 ? 1 : 0).play()
  })
  const [ , walk, run, jump] = actions
  jump.paused = true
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
    const weights = grounded ? [1-moving, moving-running, running, 0] : [0,0,0,1]
    actions.forEach((action,i) => {
      action.weight = T.MathUtils.damp(action.weight, weights[i], 1/tune.animationBlend, dt)
    })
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
        onStep(player.footing, speed)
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
