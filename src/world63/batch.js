import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// The course is static. Bake world transforms into one geometry per material.
// Preserve pre-transform coordinates for the wood grain on rotated planks.
export function batchStatic(scene, combineWood=false) {
  scene.updateMatrixWorld()
  const buckets = new Map()
  const groups = []
  scene.traverse(obj => {
    if (obj.isGroup && obj !== scene) groups.push(obj)
    if (!obj.isMesh || obj.isInstancedMesh || obj.userData.dynamic) return
    const g = obj.geometry
    if (obj.material.userData.localGrain) {
      if (!g.hasAttribute('timber')) g.setAttribute('timber',g.attributes.position.clone())
      if (!combineWood) return
    }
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
  // Once the transforms are baked, drop empty containers from the leaves
  // up. Keep branches with live lights and individual meshes intact.
  for (const group of groups.reverse()) {
    if (!group.children.length) group.removeFromParent()
  }
}

const identity = new T.Matrix4()

// Build a small prototype once, then instance each of its material groups.
// Include the prototype's local transforms (the token rim lies on its side).
export function repeat(scene, build, placements) {
  const prototype = new T.Group()
  build(prototype)
  batchStatic(prototype,true)
  prototype.updateMatrixWorld()
  const transforms = placements.map(([position,scale,yaw=0]) => {
    const matrix = new T.Matrix4().makeRotationY(yaw)
    matrix.scale(new T.Vector3(scale,scale,scale))
    return matrix.setPosition(position)
  })
  const batches = []
  prototype.traverse(part => {
    if (!part.isMesh) return
    const instances = new T.InstancedMesh(part.geometry,part.material,placements.length)
    transforms.forEach((transform,i) => {
      instances.setMatrixAt(i,new T.Matrix4().multiplyMatrices(transform,part.matrixWorld))
    })
    instances.castShadow = instances.receiveShadow = true
    scene.add(instances)
    batches.push(instances)
  })
  return batches
}
