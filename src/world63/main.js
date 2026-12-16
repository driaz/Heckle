import * as THREE from 'three'
import { render } from './render.js'
import { createWorld } from './world.js'

const renderer = new THREE.WebGLRenderer({ antialias: true })
renderer.setSize(1672, 941, false)
renderer.shadowMap.enabled = true
renderer.shadowMap.type = THREE.PCFShadowMap
document.body.appendChild(renderer.domElement)

const query = new URLSearchParams(location.search)
const { scene, camera } = createWorld(query.get('view'))
render(renderer, scene, camera)

if (import.meta.env.DEV && query.has('capture')) {
  const { triangles, calls } = renderer.info.render
  renderer.domElement.toBlob(async blob => {
    const response = await fetch('/__world63/capture', {
      method: 'POST',
      headers: { 'X-World-Stats': `${triangles} triangles, ${calls} calls` },
      body: blob,
    })
    if (!response.ok) throw new Error(`Capture failed (${response.status})`)
    document.title = await response.text()
  }, 'image/jpeg', 0.97)
}
