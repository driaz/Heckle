import { createWorld } from './world.js'
import { createRenderer } from './render.js'
import { controls } from './input.js'
import { createPlayer } from './controller.js'
import { followCamera } from './follow.js'
import { addRusty } from './rusty.js'
import { start, mapCamera } from './route.js'
import { coinCounter } from './coins.js'
import { coinSparkles } from './sparkles.js'
import { createRun } from './run.js'
import { camera as cameraTune, feedback, goal, tail } from './tuning.js'
import { gameClock } from './game-clock.js'
import { hud } from './hud.js'
import { beacon } from './beacon.js'
import { impacts } from './impact.js'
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
    addRusty(scene, surfaces), addPatrols(scene, surfaces, query.get('tiny')),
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
  if (reviewing && ['dumpling','roll'].includes(query.get('review'))) {
    const { dumplingReview } = await import('./hop-review.js')
    await dumplingReview({ renderer, scene, view, output, patrols, player, rusty })
    return
  }
  if (reviewing && ['hops','cube','cubes'].includes(query.get('review'))) {
    const { hopReview } = await import('./hop-review.js')
    await hopReview({ renderer, scene, view, output, patrols, review: query.get('review') })
    return
  }
  if (reviewing && query.get('review') === 'npc') {
    const { npcReview } = await import('./npc-review.js')
    await npcReview({ renderer, scene, view, player, rusty, output, patrols })
    return
  }
  if (reviewing && !['gameplay','tail','victory','gate'].includes(query.get('review'))) {
    const { review } = await import('./review.js')
    await review({ renderer, scene, surfaces, view, rusty, output })
    return
  }

  const counter = coinCounter(coins,(center,radius)=>{
    audio?.coin()
    sparkles.burst(center,radius)
  })
  const sparkles = coinSparkles(scene,camera,counter.total)
  const star = beacon(scene,surfaces,camera)
  const run = createRun({ player, patrols, surfaces, counter, audio, star:star.center, cue })
  const display = hud(run)
  const impact = impacts(scene,camera,rusty,run)
  const boxes = import.meta.env.DEV && query.get('hitboxes')==='1'
    ? (await import('./hitboxes.js')).hitboxes(scene,run) : null
  const reportRumble = import.meta.env.DEV && query.has('rumble-check')
    ? (await import('./rumble-check.js')).rumbleCheck(renderer) : null
  let pad, winAngle
  function opening() {
    view.resetOrbit()
    view.orbit(goal.openingYaw-cameraTune.initialYaw,goal.openingPitch-cameraTune.initialPitch)
    view.update(player.position,0,true)
  }
  opening()

  function cue(name,body,nx,nz) {
    display.cue(name)
    impact.cue(name,name==='star' ? star.center : body,nx,nz)
    if (name==='reset') {
      sparkles.reset()
      rusty.actor.rotation.y = Math.PI
      opening()
    } else if (name==='hit' || name==='fall') {
      audio?.cue('rusty-hurt')
      rumble(feedback.rumbleMs,.42,.65)
    } else if (name==='stomp' || name==='tail') {
      audio?.cue(name,body.kind)
      if (name==='tail') rumble(tail.rumbleMs,.19,.43)
      if (body.npc.defeated) audio?.cue('enemy-beaten',name)
    } else if (name==='swish' || name==='tail-ready') {
      audio?.cue(name)
    } else if (name==='restore') audio?.cue('heart-restored')
    else if (name==='lost') audio?.cue('out-of-hearts')
    else if (name==='star') {
      const angle = Math.atan2(camera.position.x-player.position.x,camera.position.z-player.position.z)
      // Keep the orbit on the lawn side of the wall and the two towers.
      winAngle = (angle<0 ? -1 : 1)*Math.max(1.85,Math.abs(angle))
      audio?.cue('star-collected')
    }
  }

  function rumble(duration,strongMagnitude,weakMagnitude) {
    const motor = pad?.vibrationActuator
    if (motor?.playEffect) {
      try {
        motor.playEffect('dual-rumble',{duration,strongMagnitude,weakMagnitude})
          .then(result=>reportRumble?.(result),()=>reportRumble?.('rejected'))
      } catch { reportRumble?.('unsupported effect') }
    } else if (pad) reportRumble?.('no vibration actuator')
  }

  function draw(dt) {
    const celebrating = run.phase==='won' || run.phase==='results'
    rusty.pose(player,dt,run.phase==='playing' ? audio?.step : null,run.swing,celebrating)
    if (celebrating) {
      const u = Math.min(1,run.phaseTime/goal.celebration)
      const t = u*u*(3-2*u)
      const a = winAngle+(Math.atan2(Math.sin(Math.PI-winAngle),Math.cos(Math.PI-winAngle)))*t
      const p = player.position
      const focus = Math.sin(Math.PI*t)
      const distance = 3.4-.88*focus
      camera.position.set(p.x+Math.sin(a)*distance,p.y+1.68+.55*(1-t)-.54*focus,p.z+Math.cos(a)*distance)
      camera.lookAt(p.x+Math.min(.97,camera.aspect*.64)*t,p.y+.72+.22*focus,p.z)
      const facing = run.swing.heading
      const turn = Math.atan2(Math.sin(winAngle-facing),Math.cos(winAngle-facing))+(a-winAngle)
      const faceCamera = Math.min(1,run.phaseTime/.32)
      rusty.actor.rotation.y = facing+turn*faceCamera*faceCamera*(3-2*faceCamera)
      if (player.grounded) rusty.celebrate(run.phaseTime)
    }
    if (run.phase==='lost') rusty.actor.rotation.z = Math.min(1,run.phaseTime*2.6)*1.39
    else rusty.actor.rotation.z = 0
    counter.update(dt)
    sparkles.update(dt)
    star.update(run)
    impact.update(dt)
    if (boxes?.group.visible) boxes.update()
    display.update(dt,canvas.width,canvas.height)
    output.draw()
  }

  // Warm the actual offscreen format, skinned material variants and pools.
  draw(0)
  if (reviewing) {
    const { gameplayReview } = await import('./gameplay-review.js')
    await gameplayReview({ renderer, scene, view, output, patrols, run, rusty, star,
      boxes, display, surfaces, draw, opening }, query.get('review'))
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
  hint.textContent = 'Move  WASD / left stick   ·   Jump twice  Space / Cross / A   ·   Stomp from above   ·   Tail spin  F / Square / X   ·   Map  Tab / Y   ·   Mute  M'
  document.body.append(hint)
  const map = document.querySelector('.map')
  const marker = map.querySelector('span')
  const overhead = mapCamera()
  const reportPads = import.meta.env.DEV && query.has('pads') ? (await import('./pad-readout.js')).padReadout() : null
  if (import.meta.env.DEV && query.has('tune')) (await import('./tune-panel.js')).tunePanel(view)
  const sample = controls(canvas, reportPads, audio.gamepadInput)
  const advance = gameClock(run)
  let previous
  renderer.setAnimationLoop(time => {
    const dt = previous === undefined ? 0 : Math.min((time - previous)/1000, .1)
    previous = time
    const input = sample(view, dt)
    input.replay = display.takeReplay() || input.replay
    pad = input.pad
    const mapping = input.map && run.phase==='playing'
    display.canvas.style.visibility = mapping ? 'hidden' : ''
    if (mapping) {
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
    if (input.x || input.z || input.pressed || input.attack) hint.classList.add('hide')
    const { reset, seconds } = advance(dt,input)
    view.update(player.position, seconds, reset)
    draw(seconds)
  })
}
