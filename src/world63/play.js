import { createWorld } from './world.js'
import { createRenderer } from './render.js'
import { controls } from './input.js'
import { createPlayer, tick } from './controller.js'
import { followCamera } from './follow.js'
import { addRusty } from './rusty.js'
import { start, mapCamera } from './route.js'
import { coinCounter } from './coins.js'
import { coinSparkles } from './sparkles.js'
import { npcContacts } from './npc-contacts.js'
import { addPatrols } from './patrol.js'
import { startAudio } from './music.js'

export async function play(renderer, query) {
  const canvas = renderer.domElement
  const surfaces = []
  const { scene, coins } = createWorld(null, surfaces)
  const view = followCamera(surfaces)
  const { camera } = view
  const reviewing = import.meta.env.DEV && query.has('review')
  const compareTest = import.meta.env.DEV && query.get('render-test') === 'compare'
  const audio = !reviewing && !compareTest ? startAudio(query.get('music')) : null
  const [rusty, patrols] = await Promise.all([
    addRusty(scene, surfaces), addPatrols(scene, surfaces, query.get('tiny'), query.get('dumpling')),
  ])
  const narrator = query.has('grumple')
    ? (await import('./narrator.js')).createNarrator(query, audio) : null
  const player = createPlayer(surfaces, start, narrator
    ? (name, position) => narrator.event(name, position, player.island) : undefined)
  if (compareTest) {
    const { compare } = await import('./compare.js')
    await compare({ renderer, scene, player, camera, rusty })
    // Reset the test pose and clock before handing the page back to the player.
    location.replace(location.pathname)
    return
  }
  const output = createRenderer(renderer, scene, camera, true, query.get('quality') === 'baseline')
  view.update(player.position, 0, true)
  rusty.pose(player, 0)
  if (reviewing && query.get('review') === 'puff') {
    const { puffReview } = await import('./hop-review.js')
    await puffReview({ renderer, view, output, patrols, surfaces, rusty })
    return
  }
  if (reviewing && query.get('review') === 'contacts') {
    const { contactReview } = await import('./hop-review.js')
    await contactReview({ renderer, view, output, patrols, player, rusty, surfaces })
    return
  }
  if (reviewing && query.get('review') === 'roll') {
    const { rollReview } = await import('./hop-review.js')
    await rollReview({ renderer, scene, view, output, patrols, player, rusty })
    return
  }
  if (reviewing && query.get('review') === 'dumpling') {
    const { dumplingReview } = await import('./hop-review.js')
    await dumplingReview({ renderer, scene, view, output, patrols, surfaces })
    return
  }
  if (reviewing && ['hops','cube'].includes(query.get('review'))) {
    const { hopReview } = await import('./hop-review.js')
    await hopReview({ renderer, scene, view, output, patrols, cubeOnly: query.get('review') === 'cube' })
    return
  }
  if (reviewing && query.get('review') === 'npc') {
    const { npcReview } = await import('./npc-review.js')
    await npcReview({ renderer, scene, view, player, rusty, output, patrols })
    return
  }
  if (reviewing) {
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
  hint.textContent = 'Run  WASD / left stick    ·    Jump  Space / A (again to flip)    ·    Look  drag / right stick    ·    Map  hold Tab / Y    ·    Mute  M'
  document.body.append(hint)
  const counter = coinCounter(coins, (center, radius) => {
    audio.coin()
    sparkles.burst(center, radius)
  })
  const sparkles = coinSparkles(scene, camera, counter.total)
  const score = document.createElement('output')
  score.className = 'coins'
  score.setAttribute('aria-label', 'Coins collected')
  score.textContent = '0 / ' + counter.total
  document.body.append(score)
  const map = document.querySelector('.map')
  const marker = map.querySelector('span')
  const overhead = mapCamera()
  const reportPads = import.meta.env.DEV ? (await import('./pad-readout.js')).padReadout() : null
  if (import.meta.env.DEV) (await import('./tune-panel.js')).tunePanel(view)
  const sample = controls(canvas, reportPads, audio.gamepadInput)
  const contacts = npcContacts(patrols,surfaces)
  let previous, elapsed = 0, pending = false
  renderer.setAnimationLoop(time => {
    const dt = previous === undefined ? 0 : Math.min((time - previous)/1000, .1)
    previous = time
    const input = sample(view, dt)
    if (input.map) {
      if (map.hidden) {
        audio.stopWhirl()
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
      const respawn = player.step(input, audio.jump, audio.spring)
      reset ||= respawn
      patrols.update(tick,player.position,audio)
      contacts(player,tick,respawn)
      if (counter.collect(player.position)) {
        score.textContent = counter.count + ' / ' + counter.total
      }
      pending = false
      elapsed -= tick
    }
    view.update(player.position, dt, reset)
    rusty.pose(player, dt, audio.step)
    counter.update(dt)
    sparkles.update(dt)
    output.draw()
  })
}
