import { PCFShadowMap, Vector3, WebGLRenderer } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { ground } from '../world63/model.js'
import { enableOrbit } from '../world63/orbit.js'
import { createRenderer } from '../world63/render.js'
import { createWorld } from '../world63/world.js'

async function capture(renderer) {
  const { triangles, calls } = renderer.info.render
  const body = await new Promise(resolve => renderer.domElement.toBlob(resolve, 'image/jpeg', .97))
  const response = await fetch('/__world63/capture', {
    method: 'POST',
    headers: { 'X-World-Stats': `${triangles} triangles, ${calls} calls` },
    body,
  })
  if (!response.ok) throw new Error(`Capture failed (${response.status})`)
  document.title = await response.text()
}

async function showCharacter() {
  const model = new URL('../../assets/character/main_char.glb', import.meta.url)
  const { scene: character } = await new GLTFLoader().loadAsync(model.href)
  const { scene, camera } = createWorld('b')
  const renderer = new WebGLRenderer({ antialias: true })
  const anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy())
  character.traverse(part => {
    if (!part.isMesh) return
    part.castShadow = part.receiveShadow = true
    for (const map of [part.material.map, part.material.normalMap]) {
      if (map) map.anisotropy = anisotropy
    }
  })
  character.position.copy(ground(432, 845))
  character.position.y = .042
  character.rotation.y = -.58
  // Keep World 63's key, bounce and rim in the same relationship to the
  // opening camera. The lawn casts the island shadow, so omit the
  // underlying sod and masonry from the viewer's shadow pass.
  const up = new Vector3(0, 1, 0)
  scene.traverse(part => {
    if (part.isDirectionalLight) {
      const target = part.target.position
      part.position.sub(target).applyAxisAngle(up, -1.43).add(target)
      if (part.castShadow) {
        part.position.sub(target)
        target.copy(character.position)
        part.position.add(target)
        part.shadow.normalBias = .004
      }
    }
    if (part.isMesh && ['sod', 'rock'].includes(part.material.customProgramCacheKey())) {
      part.castShadow = false
    }
  })
  scene.add(character)

  const focus = character.position.clone().add(new Vector3(0, .88, 0))
  camera.userData.focus = focus
  camera.position.copy(focus).add(new Vector3(-3.91, .46, 2.32))
  camera.fov = 28.5
  camera.near = .035
  camera.updateProjectionMatrix()
  camera.lookAt(focus)

  renderer.setSize(1672, 941, false)
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = PCFShadowMap
  renderer.domElement.setAttribute('aria-label',
    'Character on the start island. Drag to orbit, scroll to zoom, double-click to reset.')
  document.body.replaceChildren(renderer.domElement)
  const { draw } = createRenderer(renderer, scene, camera)
  draw()
  if (import.meta.env.DEV && new URLSearchParams(location.search).has('capture')) {
    await capture(renderer)
  }
  enableOrbit(camera, renderer.domElement, 'b', draw)
}

showCharacter().catch(error => {
  console.error(error)
  document.body.textContent = 'Could not load the character. Rebuild the GLB with tools/blender.sh and reload.'
})
