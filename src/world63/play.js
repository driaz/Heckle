import { createWorld } from './world.js'
import { createRenderer } from './render.js'
import { controls } from './input.js'
import { createPlayer, tick } from './controller.js'
import { followCamera } from './follow.js'
import { addRusty } from './rusty.js'
import { start, mapCamera } from './route.js'

export async function play(renderer, query) {
  const canvas = renderer.domElement
  const surfaces = []
  const { scene } = createWorld(null, surfaces)
  const player = createPlayer(surfaces, start)
  const view = followCamera(surfaces)
  const { camera } = view
  const rusty = await addRusty(scene, surfaces)
  if (import.meta.env.DEV && query.get('render-test') === 'compare') {
    const { compare } = await import('./compare.js')
    await compare({ renderer, scene, player, camera, rusty })
    // Reset the test pose and clock before handing the page back to the player.
    location.replace(location.pathname)
    return
  }
  const output = createRenderer(renderer, scene, camera, true, query.get('quality') === 'baseline')
  view.update(player.position, 0, true)
  rusty.pose(player, 0)
  if (import.meta.env.DEV && query.has('review')) {
    const { review } = await import('./review.js')
    await review({ renderer, scene, surfaces, view, rusty, output })
    return
  }

  function resize() {
    const scale = Math.min(devicePixelRatio, Math.sqrt(1672*941 / (innerWidth*innerHeight)))
    const w = Math.round(innerWidth*scale), h = Math.round(innerHeight*scale)
    camera.aspect = w/h
    camera.updateProjectionMatrix()
    renderer.setSize(w, h, false)
    output.resize(w, h)
  }
  document.body.classList.add('playing')
  window.addEventListener('resize', resize)
  resize()
  const hint = document.createElement('div')
  hint.className = 'hint'
  hint.textContent = 'Run  WASD / left stick    ·    Jump  Space / A    ·    Look  drag / right stick    ·    Map  hold M / Y'
  document.body.append(hint)
  const map = document.querySelector('.map')
  const marker = map.querySelector('span')
  const overhead = mapCamera()
  const reportPads = import.meta.env.DEV ? (await import('./pad-readout.js')).padReadout() : null
  const sample = controls(canvas, reportPads)
  let previous, elapsed = 0, pending = false
  renderer.setAnimationLoop(time => {
    const dt = previous === undefined ? 0 : Math.min((time - previous)/1000, .1)
    previous = time
    const input = sample(view, dt)
    if (input.map) {
      if (map.hidden) {
        map.hidden = false
        const point = player.position.clone().project(overhead)
        marker.style.left = (1+point.x)*50 + '%'
        marker.style.top = (1-point.y)*50 + '%'
      }
      return
    }
    if (!map.hidden) map.hidden = true
    if (input.x || input.z || input.pressed) hint.classList.add('hide')
    pending ||= input.pressed
    elapsed += dt
    let reset = false
    while (elapsed >= tick) {
      input.pressed = pending
      reset = player.step(input) || reset
      pending = false
      elapsed -= tick
    }
    view.update(player.position, dt, reset)
    rusty.pose(player, dt)
    output.draw()
  })
}
