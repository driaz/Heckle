import * as T from 'three'
import { brushAngle } from './tail.js'
import { combat, tail } from './tuning.js'
import { sampleBody } from './npc-contacts.js'

// The red attack volume and green landing disc are sampled from physics.
// The live wireframe remains legible inside an opaque skin.
export function hitboxes(scene, run) {
  const group = new T.Group()
  group.name = 'Contact diagnostics'
  scene.add(group)
  const cylinder = new T.CylinderGeometry(1,1,1,36)
  const cube = new T.BoxGeometry(2,1,2)
  const circle = new T.RingGeometry(.93,1,48).rotateX(-Math.PI/2)
  function volume(geometry,color,opacity) {
    const material = new T.MeshBasicMaterial({color,opacity,transparent:true,
      depthWrite:false,side:T.DoubleSide})
    const mesh = new T.Mesh(geometry,material)
    group.add(mesh)
    return mesh
  }
  const player = volume(cylinder,0x22eaff,.36)
  const brush = volume(new T.CapsuleGeometry(tail.radius,tail.reach-tail.inner,4,16),0xffbb00,.66)
  const up = new T.Vector3(0,1,0), direction = new T.Vector3()
  const views = run.bodies.map(body=>({
    body, shape:{},
    attack:volume(body.now.cube ? cube : cylinder,0xff3417,.5),
    outline:volume(body.now.cube ? cube : new T.CylinderGeometry(1,1,1,12,1,true),0xff3518,.78),
    top:volume(cylinder,0x41ff91,.34),
    ring:body.now.cube ? volume(circle,0xff3417,.9) : null,
  }))
  for (const {outline} of views) {
    outline.material.wireframe = true
    outline.material.depthTest = false
    outline.renderOrder = 1
  }
  function update() {
    const p = run.player.position
    brush.visible = run.swing.live
    if (brush.visible) {
      const yaw = brushAngle(run.swing)
      direction.set(Math.sin(yaw),0,Math.cos(yaw))
      brush.position.copy(p).addScaledVector(direction,(tail.inner+tail.reach)/2)
      brush.position.y += tail.height
      brush.quaternion.setFromUnitVectors(up,direction)
    }
    player.position.copy(p)
    player.position.y += combat.bodyHeight/2
    player.scale.set(combat.bodyRadius,combat.bodyHeight,combat.bodyRadius)
    for (const {body,shape:b,attack,outline,top,ring} of views) {
      const { npc } = body
      const active = !npc.defeated && !npc.stunned
      const show = !npc.defeated
      sampleBody(body,b)
      const live = active && !!(b.attack || b.ring)
      attack.visible = top.visible = show
      attack.position.set(b.x,b.base+b.height/2,b.z)
      attack.rotation.y = b.yaw
      attack.scale.set(b.radius,b.height,b.radius)
      attack.material.color.setHex(live ? 0xff2200 : 0x7791b2)
      attack.material.opacity = live ? .52 : .22
      outline.visible = show && live
      outline.position.copy(attack.position)
      outline.scale.copy(attack.scale)
      outline.rotation.copy(attack.rotation)
      top.position.set(b.x,b.top+.01,b.z)
      top.scale.set(b.stomp,.022,b.stomp)
      top.material.color.setHex(active ? 0x31ff84 : 0x8899aa)
      if (ring) {
        ring.visible = show
        ring.position.copy(npc.actor.position)
        ring.position.y += .045
        ring.scale.setScalar(combat.ringRadius*body.scale)
        ring.material.color.setHex(active && b.ring ? 0xff3214 : 0x879ec4)
      }
    }
  }
  return { group, update }
}
