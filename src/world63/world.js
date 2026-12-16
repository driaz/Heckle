import { batchStatic } from './batch.js'
import { garden } from './garden.js'
import { landmarks } from './landmarks.js'
import * as THREE from 'three'
import { cameraFor } from './model.js'
import { terrain } from './terrain.js'

export function createWorld(view) {
  const scene = new THREE.Scene()
  const camera = cameraFor(view)
  scene.add(new THREE.HemisphereLight(0xb4ddff, 0x7f9dbe, 1.31))
  const sun = new THREE.DirectionalLight(0xffefb9, 4.07)
  sun.target.position.set(0, 0, -23)
  sun.position.set(22, 26, -25)
  sun.castShadow = true
  sun.shadow.mapSize.set(4096, 4096)
  Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, near: 1, far: 55 })
  sun.shadow.bias = -0.00013
  sun.shadow.normalBias = 0.015
  sun.shadow.radius = 4
  scene.add(sun, sun.target)
  const bounce = new THREE.DirectionalLight(0xffcc7c, 1.21)
  bounce.position.set(14, 1, 7)
  const rim = new THREE.DirectionalLight(0xfffae5, 1.6)
  rim.position.set(6, 3, -15)
  scene.add(bounce, rim)
  terrain(scene)
  landmarks(scene)
  garden(scene)
  batchStatic(scene)
  return { scene, camera }
}
