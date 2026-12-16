import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { orbitTarget } from './model.js'

export function enableOrbit(camera, canvas, view, draw) {
  // The constructor immediately orbits the origin, nudging a camera on the Y axis.
  const openingPosition = camera.position.clone()
  const controls = new OrbitControls(camera, canvas)
  camera.position.copy(openingPosition)
  controls.target.copy(camera.userData.focus ?? orbitTarget(view))
  controls.minZoom = .53
  controls.maxZoom = 12
  controls.minDistance = 2
  controls.maxDistance = 68
  controls.cursorStyle = 'grab'
  controls.update()
  controls.saveState()
  canvas.addEventListener('dblclick', () => controls.reset())

  // Coalesce pointer events without running a render loop while idle.
  let pending = false
  controls.addEventListener('change', () => {
    if (pending) return
    pending = true
    requestAnimationFrame(() => {
      pending = false
      draw()
    })
  })
}
