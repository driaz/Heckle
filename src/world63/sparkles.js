import * as T from 'three'
import { randomStream, tau } from './model.js'

const rays = 7

// One batch for all live pickups. The soft gold halo and four-point core
// share a quad, so even overlapping bursts need only one draw.
export function coinSparkles(scene, camera, coinCount) {
  const material = new T.ShaderMaterial({
    transparent: true, depthWrite: false,
    vertexShader: `
      varying vec2 point;
      void main() {
        point = uv * 2. - 1.;
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `
      varying vec2 point;
      void main() {
        vec2 p = abs(point);
        float d = p.x + p.y + 5. * p.x * p.y;
        float star = 1. - smoothstep(.56, 1., d);
        float glow = exp(-5. * dot(p, p));
        vec3 gold = mix(vec3(1.5, .56, .025), vec3(2., 1.65, .74), glow * star);
        gl_FragColor = vec4(gold, max(star, .4 * glow));
      }`,
  })
  const mesh = new T.InstancedMesh(new T.PlaneGeometry(), material, rays * coinCount)
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  mesh.frustumCulled = false
  mesh.visible = false
  mesh.count = 0
  scene.add(mesh)

  const random = randomStream(633)
  const live = []
  const sprite = new T.Object3D()

  function burst(center, radius) {
    // Fan out across the view at contact, then stay in world space.
    const phase = random(0, tau)
    for (let i = 0; i < rays; i++) {
      const angle = phase + tau*i/rays + random(-.17, .17)
      const offset = new T.Vector3(Math.cos(angle), Math.sin(angle), random(-.3, .3))
      offset.applyQuaternion(camera.quaternion).multiplyScalar(radius + random(.13, .28))
      live.push({ center, offset, age: 0, life: random(.38, .50),
        size: random(.11, .19), tilt: random(-.42, .42) })
    }
  }

  function update(dt) {
    if (!live.length) return
    mesh.count = 0
    for (let i = live.length-1; i >= 0; i--) {
      const spark = live[i]
      spark.age += dt
      const u = spark.age / spark.life
      if (u >= 1) {
        live.splice(i, 1)
        continue
      }
      // Keep the initial pop quick, then let the glints hang as they fade.
      const spread = Math.min(1, spark.age/.33)
      sprite.position.copy(spark.center).addScaledVector(spark.offset, 1-.84*(1-spread)**3)
      sprite.position.y += .32*u - .12*u*u
      sprite.quaternion.copy(camera.quaternion)
      sprite.rotateZ(spark.tilt + .55*u)
      sprite.scale.setScalar(spark.size * Math.min(1, .4+15*spark.age) * (1-u*u))
      sprite.updateMatrix()
      mesh.setMatrixAt(mesh.count++, sprite.matrix)
    }
    mesh.visible = mesh.count > 0
    mesh.instanceMatrix.needsUpdate = true
  }
  function reset() {
    live.length = mesh.count = 0
    mesh.visible = false
  }
  return { burst, update, reset }
}
