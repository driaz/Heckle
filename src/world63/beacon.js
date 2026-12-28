import * as T from 'three'
import { goal } from './tuning.js'
import { tau } from './model.js'
import { finishPoint } from './finish.js'

export function beacon(scene,surfaces,camera) {
  const center = finishPoint(surfaces,goal)
  const group = new T.Group()
  scene.add(group)
  group.position.copy(center)
  const outline = new T.Shape()
  for(let i=0;i<10;i++) {
    const a = i*tau/10, r = goal.size*(i%2?.51:1)
    const x = r*Math.sin(a), y = r*Math.cos(a)
    if (!i) outline.moveTo(x,y)
    else outline.lineTo(x,y)
  }
  outline.closePath()
  const shell = new T.ExtrudeGeometry(outline,{depth:.19,bevelThickness:.11,
    bevelSize:.075,bevelSegments:5}).translate(0,0,-.095)
  const gold = new T.MeshStandardMaterial({color:0xffb213,emissive:0xf48906,
    emissiveIntensity:.58,metalness:.24,roughness:.28})
  const star = new T.Mesh(shell,gold)
  group.add(star)
  const face = new T.Mesh(new T.ShapeGeometry(outline),new T.MeshBasicMaterial({
    color:new T.Color(2.8,1.58,.24), side:T.DoubleSide,
  }))
  face.scale.setScalar(.86)
  face.position.z = .209
  star.add(face)
  const back = face.clone()
  back.position.z *= -1
  star.add(back)

  function veil(width,height,fragment) {
    const mesh = new T.Mesh(new T.PlaneGeometry(width,height),new T.ShaderMaterial({
      transparent:true, depthWrite:false, side:T.DoubleSide,
      vertexShader:`varying vec2 v;
        void main(){ v = uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader:'varying vec2 v; void main(){'+fragment+'}',
    }))
    group.add(mesh)
    return mesh
  }
  const beam = veil(3.4,goal.beamHeight,`
    float d = abs(v.x-.5)*2.;
    float a = (.33*exp(-5.*d*d)+.51*exp(-83.*d*d)+.16*exp(-650.*d*d));
    gl_FragColor=vec4(2.1,1.43,.29,a*(1.-smoothstep(.43,1.,v.y)));
  `)
  beam.position.y = goal.beamHeight/2
  const glow = veil(4.5,4.5,`
    float r=length(v-.5)*2.;
    gl_FragColor=vec4(1.87,.94,.065,.68*exp(-4.8*r*r)*(1.-smoothstep(.8,1.,r)));
  `)
  const spark = new T.Shape()
  for(let i=0;i<8;i++) {
    const a = i*tau/8, r = i%2?.24:1
    spark.lineTo(r*Math.sin(a),r*Math.cos(a))
  }
  const glints = new T.InstancedMesh(new T.ShapeGeometry(spark),
    new T.MeshBasicMaterial({color:new T.Color(2.5,1.9,.57),side:T.DoubleSide}),32)
  const sprite = new T.Object3D()
  glints.frustumCulled = false
  group.add(glints)
  function update(run) {
    group.visible = run.phase!=='won' && run.phase!=='results'
    if (!group.visible) return
    const t = run.time
    star.rotation.y = t*goal.spin
    star.position.y = goal.bob*Math.sin(t*2.7)
    beam.rotation.y = Math.atan2(camera.position.x-center.x,camera.position.z-center.z)
    glow.quaternion.copy(camera.quaternion)
    for(let i=0;i<glints.count;i++) {
      const u = (i*.618+t*.38)%1
      const a = i*2.4+t*.6, r = .77+.56*Math.sin(i*4.1)
      sprite.position.set(Math.cos(a)*r,u*3.3-.9,Math.sin(a)*r)
      sprite.scale.setScalar((.046+.045*Math.cos(i*4.7)**2)*Math.sin(Math.PI*u))
      sprite.quaternion.copy(camera.quaternion)
      sprite.rotateZ(.3*Math.sin(t+i))
      sprite.updateMatrix()
      glints.setMatrixAt(i,sprite.matrix)
    }
    glints.instanceMatrix.needsUpdate = true
  }
  return { center, update, group }
}
