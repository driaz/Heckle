import { Vector3 } from 'three'
import { tick } from './controller.js'
import { save } from './review.js'
import { benchmark } from './gameplay-benchmark.js'
import { sampleBody } from './npc-contacts.js'
import { combat } from './tuning.js'
import { gameClock } from './game-clock.js'

export async function gameplayReview(game,review) {
  const { renderer, view, output, run, boxes, display, draw, star, opening } = game
  const { camera } = view
  const { player } = run
  const p = player.position
  if (!boxes && !['victory','gate'].includes(review)) throw Error('Use hitboxes=1 for the gameplay review')
  if (boxes) boxes.group.visible = false

  function resize(w,h,fov) {
    renderer.setSize(w,h,false)
    output.resize(w,h)
    camera.aspect = w/h
    camera.fov = fov
    camera.updateProjectionMatrix()
  }
  function aim(point,angle,distance,up) {
    camera.position.copy(point).add(new Vector3(Math.sin(angle)*distance,up,Math.cos(angle)*distance))
    camera.lookAt(point)
  }
  function sheet(w,h,cols,rows,fov) {
    resize(w,h,fov)
    const canvas = document.createElement('canvas')
    canvas.width = cols*w
    canvas.height = rows*(h+36)
    const ctx = canvas.getContext('2d')
    ctx.fillStyle = '#102e46'
    ctx.fillRect(0,0,canvas.width,canvas.height)
    ctx.font = 'bold 17px system-ui'
    ctx.fillStyle = '#fff3cb'
    let i = 0
    function snap(label,hud=false) {
      const x = i%cols*w, y = Math.floor(i/cols)*(h+36)
      ctx.drawImage(renderer.domElement,x,y)
      if (hud) ctx.drawImage(display.canvas,x,y)
      ctx.fillText(label,x+14,y+h+24)
      i++
    }
    return {snap,save:()=>save(renderer,canvas)}
  }
  function start() {
    run.reset()
    run.time = combat.calm+1
    draw(0)
  }
  const actors = ['tiny','puffball','angry_dumpling_sa','grumpy_cube'].map(k=>run.bodies.find(b=>b.kind===k))
  const labels = ['Tiny Troublemaker','Puffball','Angry Dumpling','Grumpy Cube']

  function stageAttack(body) {
    start()
    const { npc, kind } = body
    const a = npc.actor.position
    const dir = new Vector3(Math.sin(npc.actor.rotation.y),0,Math.cos(npc.actor.rotation.y))
    if (kind==='grumpy_cube') {
      npc.pose(npc.actor.userData.land-tick*.5)
      p.copy(a)
      p.x -= .75
      p.y += .02
      player.velocity.y = -5
      run.step({})
    } else {
      if (kind==='tiny') p.copy(a).addScaledVector(dir,.82)
      else if (kind==='puffball') p.set(11.7,a.y,-2.72)
      else p.copy(a).addScaledVector(dir,1.2)
      for(let i=0;i<900;i++) {
        npc.update(tick,p)
        if (sampleBody(body,body.now).attack &&
            (kind==='tiny' || a.distanceTo(p)<1.05)) break
      }
    }
    const b = sampleBody(body,body.now)
    const target = new Vector3(b.x,b.base+.4,b.z)
    aim(target,kind==='tiny' ? -.24 : kind==='grumpy_cube' ? -.15 : npc.actor.rotation.y+1.05,kind==='grumpy_cube'?4.45:3.05,1.35)
    draw(0)
    return b
  }

  async function saveHud() {
    const frame = document.createElement('canvas')
    frame.width = renderer.domElement.width
    frame.height = renderer.domElement.height
    const ctx = frame.getContext('2d')
    ctx.drawImage(renderer.domElement,0,0)
    ctx.drawImage(display.canvas,0,0)
    await save(renderer,frame)
  }

  if (review==='gate') {
    const gate = game.surfaces.find(s=>s.gate).gate
    run.reset()
    resize(1280,720,44)
    p.copy(gate.origin).add(new Vector3(-.82,.09,1.63))
    aim(gate.origin.clone().add(new Vector3(0,1.05,0)),.06,4.55,1.09)
    draw(0)
    await save(renderer,renderer.domElement)
    const poses = sheet(544,330,2,4,52)
    run.reset()
    p.copy(gate.origin).add(new Vector3(0,.12,1.58))
    player.velocity.y = -1
    view.resetOrbit()
    const labels = new Map([[1,'Approach'],[31,'Contact'],[39,'Both leaves opening'],
      [50,'Threshold'],[63,'Under the arch'],[78,'Open passage'],[90,'Back lawn'],[100,'Star collected']])
    for (let i=1;i<=100;i++) {
      run.step({z:-1})
      view.update(p,tick,i===1)
      if (i%2===0 || labels.has(i)) draw(tick)
      if (labels.has(i)) poses.snap(labels.get(i))
    }
    if (!gate.passable || run.phase!=='won') throw Error('Expected to walk through the gate to the star')
    await poses.save()
    run.reset()
    p.copy(gate.origin).add(new Vector3(.25,.12,.48))
    player.velocity.y = -1
    resize(1280,720,40)
    aim(gate.origin.clone().add(new Vector3(0,.8,0)),-.29,3.48,.57)
    game.scene.traverse(o=>{o.frustumCulled=false})
    for(let i=0;i<21;i++) run.step({z:-1})
    draw(21*tick)
    await save(renderer,renderer.domElement)
    return
  }

  if (review==='victory') {
    const poses = sheet(490,345,3,3,45)
    start()
    p.copy(star.center)
    aim(p,2.61,4,1.6)
    while (!player.reachedFort && run.time<6) run.step({})
    if (run.phase!=='won') throw Error('Expected star pickup')
    for (const [time,label] of [[.1,'Star collected'],[.39,'Gather'],[.57,'Takeoff'],
      [.78,'Victory!'],[.94,'Kick'],[1.17,'Landing'],[1.38,'Cheer'],[1.7,'Settle'],[2,'Victory pose']]) {
      while (run.phaseTime<time) {
        for (let i=0;i<4;i++) run.step({})
        draw(4*tick)
      }
      poses.snap(label)
    }
    await poses.save()
    resize(1280,720,52)
    game.scene.traverse(o=>{o.frustumCulled=false})
    draw(0)
    await saveHud()
    return
  }

  if (review==='tail') {
    const poses = sheet(476,324,3,3,34)
    function setup() {
      run.reset()
      p.copy(actors[0].npc.actor.position)
      p.z += .8
      p.y += .012
      player.velocity.y = -3
      return gameClock(run)
    }
    const advance = setup()
    const target = p.clone().add(new Vector3(0,.56,-.56))
    aim(target,-1.25,3.48,1.29)
    const frames = new Map([[0,'Ready'],[10,'Wind-up'],[20,'Sweep'],[27,'Contact'],
      [39,'Recoil'],[44,'Follow-through'],[51,'Lift'],[65,'Pop'],[81,'Ready again']])
    let elapsed = 0
    for (let i=0;i<=81;i++) {
      const {seconds} = advance(tick,{attack:i===1})
      elapsed += seconds
      if (!frames.has(i)) continue
      draw(elapsed)
      elapsed = 0
      poses.snap(frames.get(i))
    }
    await poses.save()
    const repeat = setup()
    resize(1280,720,37)
    aim(target,-.98,4.2,1.5)
    for (let i=0;i<40 && !run.beaten;i++) repeat(tick,{attack:i===1})
    if (!run.beaten || !run.swing.live) throw Error('Expected tail hit on Tiny')
    game.scene.traverse(o=>{ o.frustumCulled = false })
    draw(0)
    await saveHud()
    boxes.group.visible = true
    draw(0)
    await save(renderer,renderer.domElement)
    return
  }

  const debug = sheet(680,408,2,2,35)
  boxes.group.visible = true
  for(const [i,body] of actors.entries()) {
    const b = stageAttack(body)
    debug.snap(labels[i]+(b.attack || b.ring ? '   /   live' : '   /   inactive'))
  }
  await debug.save()
  boxes.group.visible = false

  const hits = sheet(472,333,4,2,34)
  const tiny = actors[0]
  stageAttack(tiny)
  const focus = tiny.npc.actor.position.clone()
  focus.y += .52
  focus.x += .29
  const heading = -.23
  let last = 0
  for(let i=0;i<130 && run.hearts===5;i++) run.step({})
  for(const ms of [0,45,90,140,205,300,440,780]) {
    const target = Math.max(0,Math.round((ms/1000-combat.hitPause)/tick))
    for(let i=last;i<target;i++) run.step({})
    aim(focus,heading,3.2,.92)
    draw((target-last)*tick)
    hits.snap('Rusty   /   '+ms+' ms',true)
    last = target
  }
  await hits.save()

  const stomps = sheet(440,318,3,4,32)
  for(const [i,body] of actors.entries()) {
    start()
    const { npc } = body
    const b = sampleBody(body,body.now)
    const target = new Vector3(b.x,b.base+.85,b.z)
    const heading = i===0 ? -.14 : npc.actor.rotation.y+.43
    npc.hp = 1
    p.set(b.x,b.top+.18,b.z)
    player.velocity.set(0,-6,0)
    aim(target,heading,4.15,1.25)
    draw(.09)
    stomps.snap(labels[i])
    for(let n=0;n<12 && !npc.defeated;n++) run.step({})
    draw(.092)
    stomps.snap('Squash')
    for(let n=0;n<23;n++) run.step({})
    draw(.125)
    stomps.snap(npc.defeated?'Pop':'Miss')
  }
  await stomps.save()

  const finish = sheet(960,540,1,3,52)
  start()
  opening()
  draw(.8)
  finish.snap('The beacon from the start lawn',true)
  const point = star.center.clone()
  run.time = 41.02
  p.copy(point).add(new Vector3(-1.22,-1,.35))
  aim(point,3.45,3.6,1)
  draw(.15)
  finish.snap('Behind the fort')
  p.copy(point)
  for(let i=0;i<330;i++) {
    run.step({})
    if (i%10===9) draw(10*tick)
  }
  finish.snap('Run complete',true)
  await finish.save()
  await benchmark(game)
  // The dev server may hot-reload while testing play. Leave a static
  // completion page so it does not keep generating more review sheets.
  history.replaceState(null,'',location.pathname)
  display.canvas.remove()
  document.body.textContent = "Gameplay review saved"
}
