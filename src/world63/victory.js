import { MathUtils, Quaternion, Vector3 } from 'three'
import { goal } from './tuning.js'

const ease = MathUtils.smoothstep

// The jump is a one-shot flourish layered on the planted idle pose.
// World collision, the camera target and the contact shadow stay grounded.
export function victoryLift(time) {
  const u = MathUtils.clamp((time-goal.takeoff)/goal.flight,0,1)
  return goal.lift*4*u*(1-u)
}

export function victoryPose(rig,actor,shadow) {
  const joints = new Map()
  function joint(name) {
    const bone = rig.getObjectByName('mixamorig'+name)
    joints.set(bone,bone.quaternion.clone())
    return bone
  }
  const hips = joint('Hips'), spine = joint('Spine'), chest = joint('Spine2')
  const head = joint('Head'), shoulder = joint('RightShoulder')
  const arm = joint('RightArm'), elbow = joint('RightForeArm'), glove = joint('RightHand')
  const left = joint('LeftArm'), forearm = joint('LeftForeArm')
  const thigh = joint('LeftUpLeg'), knee = joint('LeftLeg'), boot = joint('LeftFoot')
  const back = joint('RightUpLeg'), shin = joint('RightLeg'), toe = joint('RightFoot')
  const leftShoulder = joint('LeftShoulder'), palm = joint('LeftHand')
  const brush = [1,2,3,4].map(i=>rig.getObjectByName('RustyTail'+i))
  for (const bone of brush) joints.set(bone,bone.quaternion.clone())
  const reach = [arm,elbow,glove,left,forearm,palm].map(bone=>({bone,length:bone.position.y}))
  let baseY, applied = false
  const legs = [[thigh,knee,boot],[back,shin,toe]]
  const direction = new Vector3(), current = new Vector3()
  const inverse = new Quaternion(), turn = new Quaternion(), identity = new Quaternion()

  // Aim the links in Rusty's frame, keeping their original roll. The
  // elbow leads out to the side so the rising glove clears his cheek.
  function aim(bone,x,y,z,weight) {
    bone.parent.getWorldQuaternion(inverse).invert()
    direction.set(x,y,z).normalize().applyQuaternion(actor.quaternion).applyQuaternion(inverse)
    current.set(0,1,0).applyQuaternion(bone.quaternion)
    turn.setFromUnitVectors(current,direction).slerp(identity,1-weight)
    bone.quaternion.premultiply(turn)
  }
  // The two gloves are mirrored. Measure each palm across its knuckles,
  // then turn it about the hand axis toward Rusty's forward direction.
  function palmNormal(hand,sign) {
    const knuckle = finger=>hand.getObjectByName(hand.name+finger+'1').position
    return new Vector3().crossVectors(knuckle('Index'),knuckle('Pinky')).normalize().multiplyScalar(sign)
  }
  const rightNormal = palmNormal(glove,1), leftNormal = palmNormal(palm,-1)
  const axis = new Vector3(), cross = new Vector3()
  function openPalm(hand,normal,weight) {
    hand.getWorldQuaternion(turn)
    axis.set(0,1,0).applyQuaternion(turn)
    current.copy(normal).applyQuaternion(turn).projectOnPlane(axis)
    direction.set(0,0,1).applyQuaternion(actor.quaternion).projectOnPlane(axis)
    const angle = Math.atan2(axis.dot(cross.crossVectors(current,direction)),current.dot(direction))
    hand.rotateY(angle*weight)
  }
  function restore() {
    if (!applied) return
    for (const [bone,base] of joints) bone.quaternion.copy(base)
    for (const {bone,length} of reach) bone.position.y = length
    hips.position.y = baseY
    applied = false
  }
  function apply(time) {
    applied = true
    for (const [bone,base] of joints) base.copy(bone.quaternion)
    baseY = hips.position.y
    for (const link of reach) link.length = link.bone.position.y
    const t = time-goal.takeoff, land = t-goal.flight
    const dip = ease(t,-.30,-.095)-ease(t,-.095,.015)+
      .78*(ease(land,-.025,.09)-ease(land,.09,.29))
    const air = ease(t,-.025,.17)*(1-ease(land,-.22,.005))
    const lift = victoryLift(time)
    const proud = ease(t,-.1,.12)
    const pump = ease(t,-.1,.13)-.20*ease(land,-.04,.10)+.20*ease(land,.1,.30)
    const rise = pump-.16*ease(land,.35,.70)
    const wind = ease(t,-.33,-.11)*(1-ease(t,-.11,.14))

    actor.position.y += lift
    shadow.scale.setScalar(1-.35*lift/goal.lift)
    hips.position.y -= .095*dip
    spine.rotateX(.33*dip-.13*air)
    chest.rotateZ(-.08*proud-.09*air)
    head.rotateX(-.18*proud+.02*air+.12*dip)
    head.rotateZ(.06*proud)
    const punch = Math.max(wind,proud)
    for (const {bone,length} of reach) bone.position.y = length*(1+.17*air+.09*rise)
    aim(shoulder,-.85,.78*rise,0,proud)
    aim(arm,-.87,1.10*rise-.96*wind,0,punch)
    // Share the roll along each arm before aligning the palm, so neither
    // wrist has to twist through the full turn on its own.
    arm.rotateY(.74*punch)
    aim(elbow,-.83+.30*air,1-.75*wind,.09+.85*wind,punch)
    elbow.rotateY(.85*punch)
    aim(glove,-.48,1,.06,punch)
    openPalm(glove,rightNormal,punch)
    // The second arm opens a beat later into a wide V.
    const cheer = ease(t,.03,.23)
    aim(leftShoulder,1,.73*rise,0,cheer)
    aim(left,1,.82*rise,0,cheer)
    left.rotateY(-1.02*cheer)
    aim(forearm,.88,1,.13,cheer)
    forearm.rotateY(-1.21*cheer)
    aim(palm,.56,1,.06,cheer)
    openPalm(palm,leftNormal,cheer)

    // Compress on both feet, then pop the opposite knee up and flick
    // the trailing boot back. Unfold both legs before touching down.
    for (const [upper,lower,foot] of legs) {
      upper.rotateX(-.57*dip)
      lower.rotateX(1.09*dip)
      foot.rotateX(-.52*dip)
    }
    aim(thigh,.5,.03,1,air)
    aim(knee,.08,-1,-.47,air)
    aim(back,-.34,-1,-.27,air)
    aim(shin,-.12,-1,-.85,air)
    boot.rotateX(.29*air)
    toe.rotateX(.37*air)
    for (const [i,bone] of brush.entries()) {
      bone.rotateZ(-.42*proud+.10*Math.sin(8*t-.48*i)*proud)
    }
  }
  return {apply,restore}
}
