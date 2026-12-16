import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// The course is static. Bake world transforms into one geometry per material.
// Keep wood and steps separate because their grain uses local coordinates.
export function batchStatic(scene) {
  scene.updateMatrixWorld()
  const buckets = new Map()
  scene.traverse(obj => {
    if (!obj.isMesh || obj.material.userData.localGrain) return
    const g = obj.geometry
    const key = [obj.material.id, !!g.index, ...Object.keys(g.attributes)].join()
    if (!buckets.has(key)) buckets.set(key, [])
    buckets.get(key).push(obj)
  })
  for (const objects of buckets.values()) {
    if (objects.length < 2) continue
    const shapes = objects.map(obj => {
      if (obj.matrixWorld.equals(identity)) return obj.geometry
      return obj.geometry.clone().applyMatrix4(obj.matrixWorld)
    })
    const combined = new T.Mesh(mergeGeometries(shapes), objects[0].material)
    combined.castShadow = combined.receiveShadow = true
    scene.add(combined)
    for (const obj of objects) obj.removeFromParent()
  }
}

const identity = new T.Matrix4()
