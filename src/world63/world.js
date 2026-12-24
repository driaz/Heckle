import { course } from './course.js'
import { batchStatic } from './batch.js'
import { garden } from './garden.js'
import { landmarks } from './landmarks.js'
import * as THREE from 'three'
import { startPoint, panoramaCamera } from './panorama.js'
import { cameraFor, ground } from './model.js'
import { terrain } from './terrain.js'

export function createWorld(view, surfaces) {
  const scene = new THREE.Scene()
  scene.userData.surfaces = surfaces
  const coins = scene.userData.coins = []
  const wide = !['b','spring','summit'].includes(view)
  const camera = wide ? panoramaCamera(view) : cameraFor(view)
  const project = wide ? startPoint : ground
  scene.add(new THREE.HemisphereLight(0xb4ddff, 0x7f9dbe, wide ? 1.495 : 1.31))
  const sun = new THREE.DirectionalLight(0xffefb9, 4.07)
  sun.target.position.set(0, 0, -23)
  sun.position.set(22, 26, -25)
  sun.castShadow = true
  sun.shadow.mapSize.set(4096, 4096)
  Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, near: 1, far: 55 })
  sun.shadow.bias = -0.00013
  sun.shadow.normalBias = 0.015
  sun.shadow.radius = 4
  if (wide) {
    sun.target.position.set(0,1,0)
    sun.position.set(35,51,-11)
    sun.intensity = 5.19
    sun.color.setHex(0xffefc8)
    Object.assign(sun.shadow.camera, { left:-30, right:30, top:30, bottom:-30, far:114 })
    sun.shadow.camera.updateProjectionMatrix()
  }
  scene.add(sun, sun.target)
  const bounce = new THREE.DirectionalLight(0xffcc7c, 1.21)
  bounce.position.set(14, 1, 7)
  const rim = new THREE.DirectionalLight(0xfffae5, 1.6)
  rim.position.set(6, 3, -15)
  if (wide) {
    rim.position.set(-8,10,-19)
    rim.color.setHex(0xd8f4ff)
    rim.intensity = 1.88
    bounce.color.setHex(0xffcb8b)
    bounce.intensity = 1.44
  }
  scene.add(bounce, rim)
  terrain(scene,project)
  landmarks(scene,project)
  garden(scene,project)
  if (wide) course(scene)
  delete scene.userData.surfaces
  delete scene.userData.coins
  batchStatic(scene,wide)
  return { scene, camera, coins }
}
