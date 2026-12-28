import * as T from 'three'
import { tailTrail } from './tail-pose.js'
import { combat, feedback, tail } from './tuning.js'
import { randomStream, tau } from './model.js'

// Clone materials per rig, retaining Tiny's coat and Puffball's coverage
// hooks. Identical programs still share GPU code, never flash uniforms.
function flashRig(actor,cube=false) {
  const light = {value:new T.Vector3()}
  const copies = new Map()
  actor.traverse(mesh=>{
    if (!mesh.isMesh || !mesh.material.isMeshStandardMaterial) return
    const base = mesh.material
    if (!copies.has(base)) {
      const mat = base.clone()
      const key = base.customProgramCacheKey()
      mat.customProgramCacheKey = () => key+'-impact-'+cube
      mat.onBeforeCompile = shader=>{
        base.onBeforeCompile(shader)
        shader.uniforms.impact = light
        const crack = cube ? `
          float fault = abs(localPoint.x + .09 + .22*abs(localPoint.y-.49)
            + .072*sin(19.*localPoint.y) + .035*sin(31.*localPoint.y));
          float chip = (1.-smoothstep(.009,.023,fault))*smoothstep(.33,.45,localPoint.y);
          outgoingLight *= 1.-.86*chip*impact.z;
        ` : ''
        shader.vertexShader = 'varying vec3 localPoint;\n'+shader.vertexShader.replace(
          '#include <begin_vertex>','#include <begin_vertex>\nlocalPoint = position;')
        shader.fragmentShader = 'varying vec3 localPoint; uniform vec3 impact;\n'+
          shader.fragmentShader.replace('#include <opaque_fragment>',`
            float edgeLight = pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),1.55);
            ${crack}
            outgoingLight += vec3(2.6,.105,.035)*impact.y*(.12+edgeLight);
            outgoingLight = mix(outgoingLight,vec3(2.45,2.25,1.96),impact.x);
            #include <opaque_fragment>
          `)
      }
      copies.set(base,mat)
    }
    mesh.material = copies.get(base)
  })
  return light.value
}

const colors = {
  hit:[0xff3017,0xff9a22,0xffedaf], stomp:[0xffe149,0xfff4b6,0xffffff],
  tiny:[0xff7440,0xffbb54,0xffe2b0], puffball:[0xc183ff,0xffd6ff,0x9261ff],
  grumpy_cube:[0x2853be,0x80dfff,0xc2f1ff], angry_dumpling_sa:[0xff8161,0xffdbad,0xfff7de],
  star:[0xffb100,0xffdf2e,0xfff6a6],
}

// A fixed pool of camera-facing comic rays, clouds, chips and stars.
function particlePool(scene,camera) {
  const pool = Array.from({length:128},()=>({ point:new T.Vector3(), drift:new T.Vector3(),
    color:new T.Color(), age:Infinity, life:0 }))
  const geo = new T.PlaneGeometry()
  const style = new T.InstancedBufferAttribute(new Float32Array(pool.length),1)
  geo.setAttribute('style',style)
  const mat = new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:`
      attribute float style;
      varying vec2 q;
      varying float kind;
      varying vec3 tint;
      void main() {
        q = position.xy*2.;
        kind = style;
        tint = instanceColor;
        gl_Position = projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 q;
      varying float kind;
      varying vec3 tint;
      void main() {
        float d = length(q);
        if (kind<.5) d = abs(q.x)+abs(q.y);
        else if (kind<1.5) d += .095*sin(6.*atan(q.y,q.x));
        else if (kind<2.5) d = max(abs(q.x),abs(q.y));
        else d *= 1.22-.48*cos(5.*atan(q.x,q.y));
        float alpha = 1.-smoothstep(.86,1.,d);
        gl_FragColor = vec4(tint*(1.25+.28*q.y+.4*(1.-d)),alpha);
      }`,
  })
  const mesh = new T.InstancedMesh(geo,mat,pool.length)
  const sprite = new T.Object3D(), random = randomStream(6310)
  mesh.setColorAt(0,new T.Color())
  mesh.frustumCulled = false
  mesh.count = 0
  scene.add(mesh)
  let cursor = 0
  function burst(key,point) {
    const rays = key==='hit' || key==='stomp'
    const n = key==='star' ? 60 : rays ? 16 : 26
    for (let i=0;i<n;i++) {
      const s = pool[cursor++%pool.length]
      const angle = tau*(i+random(-.22,.22))/n
      const speed = random(.52,1.1)*(key==='star'?2.2:rays?.74:.9)
      s.point.copy(point)
      s.drift.set(Math.cos(angle),Math.sin(angle),random(-.4,.4))
        .applyQuaternion(camera.quaternion).multiplyScalar(speed)
      s.color.setHex(colors[key][i%3])
      s.life = random(.72,1.16)*feedback.burstTime*(key==='star'?2:rays?.77:1)
      s.age = 0
      s.kind = rays ? 0 : key==='grumpy_cube' ? 2 : key==='tiny' || key==='star' ? 3 : 1
      s.angle = angle
      s.size = random(.13,.3)*(key==='puffball'?1.42:1)
      s.gravity = key==='grumpy_cube' ? 1.06 : key==='puffball' ? -.32 : .24
    }
  }
  function update(dt) {
    mesh.count = 0
    for (const s of pool) {
      s.age += dt
      if (s.age>=s.life) continue
      const t = s.age/s.life
      const ray = s.kind===0
      const size = s.size*(1-t*t)
      sprite.position.copy(s.point).addScaledVector(s.drift,1-.69*(1-t)**3)
      sprite.position.y += ray ? 0 : .45*t-s.gravity*t*t
      sprite.quaternion.copy(camera.quaternion)
      sprite.rotateZ(s.angle+(ray ? 0 : 3*t))
      sprite.scale.set(ray?size*1.75:size,ray?size*.47:size,1)
      sprite.updateMatrix()
      style.setX(mesh.count,s.kind)
      mesh.setColorAt(mesh.count,s.color)
      mesh.setMatrixAt(mesh.count++,sprite.matrix)
    }
    if (mesh.count) style.needsUpdate = mesh.instanceColor.needsUpdate = mesh.instanceMatrix.needsUpdate = true
  }
  function reset() {
    for (const s of pool) s.age = Infinity
    mesh.count = cursor = 0
  }
  return { burst, update, reset }
}

export function impacts(scene,camera,rusty,run) {
  const pulse = flashRig(rusty.actor)
  const particles = particlePool(scene,camera)
  const trail = tailTrail(scene)
  const kick = new T.Vector3(), point = new T.Vector3()
  let age = Infinity
  const states = new Map()
  for (const body of run.bodies) states.set(body,{
    light:flashRig(body.npc.actor,body.kind==='grumpy_cube'), age:Infinity, origin:new T.Vector3(),
  })

  function cue(name,body,nx,nz) {
    if (name==='reset') {
      particles.reset()
      age = Infinity
      for (const state of states.values()) state.age = Infinity
    } else if (name==='hit' || name==='fall') {
      age = 0
      kick.set(nx || 0,.35,nz || 0)
      point.copy(run.player.position).addScaledVector(kick,-.18)
      point.y += name==='fall' ? .15 : T.MathUtils.clamp(body.now.top-point.y,.22,.91)
      particles.burst('hit',point)
    } else if (name==='stomp' || name==='tail') {
      const state = states.get(body)
      state.age = 0
      state.side = name==='tail'
      state.origin.set(body.now.x,state.side ? body.now.base+body.now.height*.5 : body.now.top,body.now.z)
      particles.burst('stomp',state.origin)
    } else if (name==='star') particles.burst('star',body)
  }

  function update(dt) {
    trail(run.swing,run.player.position)
    age += dt
    const flash = t=>1-T.MathUtils.smoothstep(t,.025,feedback.flash)
    const rim = 1-T.MathUtils.smoothstep(age,.08,feedback.rim)
    pulse.set(flash(age),rim+(run.safe>0 ? .26+.14*Math.cos(8*run.safe) : 0),0)
    if (age<feedback.kickTime) {
      const t = age/feedback.kickTime
      camera.position.addScaledVector(kick,feedback.kick*Math.sin(2*Math.PI*t)*(1-t))
    }
    for (const [body,state] of states) {
      const { npc, scale, kind } = body
      const before = state.age
      state.age += dt
      const t = state.age
      const popTime = state.side ? tail.popTime : feedback.popTime
      const gone = npc.defeated && t>=popTime
      if (gone && before<popTime) {
        if (state.side) {
          state.origin.copy(npc.actor.position)
          state.origin.y += body.now.height*.4
        } else state.origin.y -= .16
        particles.burst(kind,state.origin)
      }
      npc.actor.visible = !gone
      const damaged = npc.hp===1 && combat.stomps[kind]===2
      state.light.set(flash(t),npc.angry ? .19 : 0,damaged?1:0)
      const cooldown = state.side ? tail.stun : combat.stompCooldown
      const squash = 1-T.MathUtils.smoothstep(t,.14,cooldown)
      const spring = t<cooldown ? Math.sin(t*17)*squash : 0
      const y = state.side ? 1-.21*squash-.11*spring : 1-.71*squash-.115*spring
      npc.actor.scale.set(scale/Math.sqrt(y)**.6,scale*y,scale/Math.sqrt(y)**.6)
    }
    particles.update(dt)
  }
  return { cue, update }
}
