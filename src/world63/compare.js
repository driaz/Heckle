// Dev-only A/B. Capture a fixed pose at the reported window size, then
// time a repeatable orbit at the game's pixel cap in both orders.
import { Vector3 } from 'three'
import { createRenderer } from './render.js'

async function save(renderer, canvas) {
  const { triangles, calls } = renderer.info.render
  const body = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', .99))
  const result = await fetch('/__world63/capture', {
    method: 'POST', headers: { 'X-World-Stats': triangles+' triangles, '+calls+' calls' }, body,
  })
  if (!result.ok) throw new Error('Comparison capture failed')
}

const frame = () => new Promise(resolve => requestAnimationFrame(resolve))

export async function compare({ renderer, scene, player, camera, rusty }) {
  const sheet = document.createElement('canvas')
  sheet.width = 1440
  sheet.height = 848
  const ctx = sheet.getContext('2d')
  ctx.fillStyle = '#102c40'
  ctx.fillRect(0,0,sheet.width,sheet.height)
  function label(text,x,y,size,color='#fff9e8') {
    ctx.fillStyle = color
    ctx.font = '600 '+size+'px system-ui'
    ctx.fillText(text,x,y)
  }
  label('WORLD 63    /    RENDERING TEST',34,48,21,'#ffcd58')
  label('Start island at 1594 × 909',34,100,39)
  label('Same pose and camera   •   Actual pixels',917,98,23)
  const focus = new Vector3(-16.275,.803,23.775)
  player.position.copy(focus).setY(.043)
  rusty.actor.rotation.y = -.70
  rusty.pose(player,.12)
  function orbit(yaw,pitch) {
    camera.position.set(-Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch))
      .multiplyScalar(4.85).add(focus)
    camera.lookAt(focus)
  }
  function setup(baseline,w,h) {
    renderer.setSize(w,h,false)
    camera.aspect = w/h
    camera.updateProjectionMatrix()
    const output = createRenderer(renderer,scene,camera,true,baseline)
    output.resize(w,h)
    return output
  }
  orbit(-.855,.12)
  for (const baseline of [true,false]) {
    const output = setup(baseline,1594,909)
    output.draw()
    const y = baseline ? 140 : 418
    label(baseline ? 'Before' : 'After',34,y+126,26)
    for (const [i,[x,top]] of [[334,358],[500,126],[673,367],[1120,514]].entries()) {
      ctx.drawImage(renderer.domElement,x,top,300,255,155+i*315,y,300,255)
    }
    await save(renderer,renderer.domElement)
    output.dispose()
  }

  focus.copy(player.position.set(-17.25,.043,30.74)).setY(.803)
  rusty.actor.rotation.y = Math.PI
  const times = [[],[]]
  for (const baseline of [true,false,false,true]) {
    const output = setup(baseline,1672,941)
    document.title = 'World 63 · Timing ' + (baseline ? 'baseline' : 'updated view')
    const pass = []
    let previous
    // Skip shader compilation and restart if the tab was backgrounded.
    for (let i = -30; i <= 120; i++) {
      const now = await frame()
      if (document.hidden || now - previous > 500) {
        pass.length = 0
        i = -31
        previous = now
        continue
      }
      if (i > 0) pass.push(now - previous)
      previous = now
      orbit(.44 + .48*Math.sin(i*Math.PI/60),.35)
      rusty.pose(player,1/60)
      output.draw()
    }
    times[baseline ? 0 : 1].push(...pass)
    output.dispose()
  }
  label('Course orbit   /   1672 × 941   /   240 frames per setting',34,736,23,'#ffcd58')
  times.forEach((samples,i) => {
    samples.sort((a,b) => a-b)
    const n = samples.length
    const fps = 1000*n/samples.reduce((a,b)=>a+b,0)
    const x = 34+i*690
    label((i ? 'After' : 'Before')+'     '+fps.toFixed(1)+' FPS     ·     95th percentile '+
      samples[Math.ceil(n*.95)-1].toFixed(1)+' ms',x,799,26)
  })
  await save(renderer,sheet)
}
