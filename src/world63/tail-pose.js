import * as T from 'three'
import { tail } from './tuning.js'
import { brushAngle, turnAt } from './tail.js'

// Keep the base walk/jump mixer authoritative. Restore each local pose
// before the next sample, including identical keys during hit stop.
export function tailPose(rig,pivot) {
  const joints = []
  function joint(name) {
    const bone = rig.getObjectByName(name)
    joints.push({bone,base:bone.quaternion.clone()})
    return bone
  }
  const brush = Array.from({length:6},(_,i)=>joint('RustyTail'+(i+1)))
  const spine = joint('mixamorigSpine'), chest = joint('mixamorigSpine2')
  const head = joint('mixamorigHead')
  const arms = ['Left','Right'].map(side=>joint('mixamorig'+side+'Arm'))
  const desired = new T.Vector3(), current = new T.Vector3()
  const inverse = new T.Quaternion(), turn = new T.Quaternion()
  const up = new T.Vector3(0,1,0)
  let applied = false

  function restore() {
    if (!applied) return
    for (const {bone,base} of joints) bone.quaternion.copy(base)
    pivot.rotation.y = 0
    pivot.scale.y = 1
    applied = false
  }

  function apply(swing) {
    if (!swing?.busy) return
    applied = true
    for (const {bone,base} of joints) base.copy(bone.quaternion)
    const {time,strength} = swing
    const wind = T.MathUtils.smoothstep(time,0,tail.windup)*
      (1-T.MathUtils.smoothstep(time,tail.windup,tail.windup+.08))
    const whip = Math.sin(Math.PI*T.MathUtils.clamp((time-tail.windup)/tail.sweep,0,1))
    const twist = .38*whip-.32*wind
    pivot.rotation.order = 'YXZ'
    pivot.rotation.y = turnAt(time)
    pivot.scale.y = 1-.1*wind-.045*strength
    spine.rotateY(twist)
    spine.rotateX(.24*strength)
    chest.rotateY(.71*twist)
    head.rotateY(.26*whip)
    head.rotateX(-.16*strength)
    arms[0].rotateZ(-.56*strength)
    arms[1].rotateZ(.56*strength)
    arms[0].rotateX(-.36*strength)
    arms[1].rotateX(.42*strength)

    // Aim each link's local +Y in world space while retaining its bind
    // roll. The brush unfurls from the hips and curls back tip last.
    for (let i=0;i<brush.length;i++) {
      const bone = brush[i]
      const lag = (i-2.5)*(.075+.055*whip)
      const yaw = brushAngle(swing)-lag
      desired.set(Math.sin(yaw),-.13+.045*i+.16*wind,Math.cos(yaw)).normalize()
      bone.parent.getWorldQuaternion(inverse).invert()
      desired.applyQuaternion(inverse)
      current.copy(up).applyQuaternion(bone.quaternion)
      turn.setFromUnitVectors(current,desired)
      turn.slerp(identity,1-strength)
      bone.quaternion.premultiply(turn)
    }
  }
  const identity = new T.Quaternion()
  return {restore,apply}
}

// One tapered ribbon, with a cream leading edge and an orange wake.
// Render only the part of the arc the brush has already crossed.
export function tailTrail(scene) {
  const geo = new T.PlaneGeometry(1,1,32,1)
  const material = new T.ShaderMaterial({
    uniforms:{heading:{value:0}, span:{value:0}, power:{value:0}},
    transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
    vertexShader:`
      uniform float heading,span;
      varying vec2 v;
      void main() {
        v = uv;
        float a = heading-span*(1.-uv.x);
        float r = .81 + (uv.y-.5)*.32*sqrt(uv.x);
        vec3 p = vec3(r*sin(a), .12*(1.-uv.x)+.09*uv.y, r*cos(a));
        gl_Position = projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      uniform float power;
      varying vec2 v;
      void main() {
        float t = v.y;
        float line = smoothstep(.78,.83,t)*(1.-smoothstep(.93,1.,t));
        float fill = smoothstep(.02,.67,t)*(1.-smoothstep(.68,.76,t));
        float alpha = power*max(line,fill*.75)*smoothstep(.0,.86,v.x)*(1.-smoothstep(.82,1.,v.x));
        gl_FragColor = vec4(mix(vec3(2.,.39,.03),vec3(2.6,1.88,.65),line),alpha);
      }`,
  })
  const mesh = new T.Mesh(geo,material)
  mesh.frustumCulled = false
  mesh.visible = false
  scene.add(mesh)
  return (swing,p)=>{
    const t = swing.time
    mesh.visible = t>tail.windup && t<tail.windup+tail.sweep+.07
    if (!mesh.visible) return
    mesh.position.copy(p)
    mesh.position.y += tail.height-.04
    const u = material.uniforms
    u.heading.value = brushAngle(swing)
    u.span.value = Math.max(0,turnAt(t)-turnAt(Math.max(tail.windup,t-.094)))
    u.power.value = swing.strength
  }
}
