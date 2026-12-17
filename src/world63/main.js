import * as THREE from 'three'
import { enableOrbit } from './orbit.js'
import { createRenderer } from './render.js'
import { createWorld } from './world.js'

const renderer = new THREE.WebGLRenderer({ antialias: true })
renderer.setSize(1672, 941, false)
renderer.shadowMap.enabled = true
renderer.shadowMap.type = THREE.PCFShadowMap
document.body.appendChild(renderer.domElement)

const query = new URLSearchParams(location.search)
const view = query.get('view')
const capture = query.has('capture')
if (!view && !capture) {
  const { play } = await import('./play.js')
  play(renderer, query).catch(error => {
    console.error(error)
    document.body.textContent = 'World 63 could not load. Check the local game files and reload.'
  })
} else {
  const { scene, camera } = createWorld(view)
  const { draw, dispose } = createRenderer(renderer, scene, camera)
  draw()

  if (capture) dispose()
  else enableOrbit(camera, renderer.domElement, view, draw)

  if (import.meta.env.DEV && capture) {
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
}
