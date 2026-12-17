import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

export const V = (x, y, z) => new T.Vector3(x, y, z)
export const tau = 2 * Math.PI
const focal = 1800, pitch = 0.265, eye = 6.7
// Intersect a ray from a point in the composition with a horizontal plane.
// All dimensions after layout, including bevels and scatter, are in world units.
export function ground(u, v, y = 0) {
  const sy = (v - 470.5) / focal
  const d = (eye - y) / (Math.sin(pitch) + sy * Math.cos(pitch))
  return V((u - 836) * d / focal, y, (sy * Math.sin(pitch) - Math.cos(pitch)) * d)
}

export function orbitTarget(view) {
  if (view === 'spring') return ground(520, 710, 0.35)
  if (view === 'summit') return ground(1290, 262, 2.3)
  // Centre ray at the height of the island crossing.
  return ground(836, 470.5, 0.55)
}

export function cameraFor(view) {
  const camera = new T.PerspectiveCamera(360 / Math.PI * Math.atan(470.5 / focal), 1672 / 941, 1, 110)
  camera.position.y = eye
  camera.rotation.x = -pitch
  if (view === 'spring' || view === 'summit') {
    const target = orbitTarget(view)
    camera.position.copy(target).add(V(-2, 3.5, 7))
    camera.lookAt(target)
  }
  return camera
}

export function randomStream(seed) {
  return (a = 0, b = 1) => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return a + (b - a) * seed / 4294967296
  }
}

export function group(parent, position) {
  const g = new T.Group()
  parent.add(g)
  g.position.copy(position)
  return g
}

const paints = new Map()
export function paint(color, roughness = 0.72, metalness = 0) {
  const key = [color, roughness, metalness].join()
  if (!paints.has(key)) paints.set(key, new T.MeshStandardMaterial({ color, roughness, metalness }))
  return paints.get(key)
}

export function mesh(parent, geometry, material, position) {
  const m = new T.Mesh(geometry, material.isMaterial ? material : paint(material))
  if (position) m.position.copy(position)
  m.castShadow = m.receiveShadow = true
  parent.add(m)
  return m
}

export function box(parent, position, w, h, d, mat, r = 0.04) {
  return mesh(parent, new RoundedBoxGeometry(w, h, d, 2, r), mat, position)
}

export function beam(parent, a, b, w, h, mat, radius) {
  const line = b.clone().sub(a)
  const obj = box(parent, a.clone().lerp(b, 0.5), w, h, line.length(), mat, radius)
  obj.lookAt(b)
  return obj
}

export function rod(parent, a, b, r1, r2, material, sides = 16) {
  const axis = b.clone().sub(a)
  const m = mesh(parent, new T.CylinderGeometry(r2, r1, axis.length(), sides), material, a.clone().lerp(b, 0.5))
  m.quaternion.setFromUnitVectors(V(0, 1, 0), axis.normalize())
  return m
}
