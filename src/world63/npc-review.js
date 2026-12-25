// Development only. Use the actual mixers, terrain and play renderer.
import { Vector3 } from 'three'
import { save } from './review.js'
import { troublemakers as tune } from './tuning.js'

async function walkStrip({ renderer, view, output, patrols }) {
  const walker = patrols.walkers[1]
  const { camera } = view
  const w = 440, h = 360, gap = 12
  const canvas = document.createElement('canvas')
  canvas.width = 4*w + 5*gap
  canvas.height = 3*(h+44) + 82 + 2*gap
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#102940'
  ctx.fillRect(0,0,canvas.width,canvas.height)
  ctx.font = 'bold 32px system-ui'
  ctx.fillStyle = '#fff8dd'
  ctx.fillText('Tiny Troublemaker', 20, 49)
  ctx.font = '600 21px system-ui'
  ctx.fillStyle = '#ffcf4c'
  ctx.textAlign = 'right'
  ctx.fillText('WORLD 63     /     WALK AND TURN', canvas.width-20, 48)
  ctx.textAlign = 'left'
  renderer.setSize(w,h,false)
  output.resize(w,h)
  camera.aspect = w/h
  camera.fov = 22
  camera.updateProjectionMatrix()
  const side = new Vector3(-Math.cos(walker.yaw), 0, Math.sin(walker.yaw))
  walker.pose(walker.duration - walker.cycle/2)
  const focus = walker.actor.position.clone()
  focus.y += tune.scale
  camera.position.copy(focus).addScaledVector(side, 7.45*tune.scale)
  camera.position.y += .09
  camera.lookAt(focus)
  for (let i = 0; i < 12; i++) {
    const walking = i < 8
    const time = walking ? walker.duration - walker.cycle*(1-i/8) :
      walker.duration + tune.turnTime*(i-8)/3
    walker.pose(time)
    output.draw()
    const x = gap + (i%4)*(w+gap), y = 78 + Math.floor(i/4)*(h+44)
    ctx.drawImage(renderer.domElement, x, y)
    ctx.fillStyle = walking ? '#fff8dd' : '#ffcf4c'
    ctx.fillText(walking ? 'Walk   ' + (i+1) + ' / 8' :
      'Turn   ' + (time-walker.duration).toFixed(2) + ' s', x+8, y+h+29)
  }
  await save(renderer, canvas)
}

export async function npcReview(game) {
  const { renderer, output, player, view, rusty, patrols } = game
  const { camera } = view
  // Discard the initial shadow pass for like-for-like steady frame counts.
  patrols.group.visible = false
  output.draw()
  output.draw()
  await save(renderer, renderer.domElement)
  patrols.group.visible = true
  output.draw()
  await save(renderer, renderer.domElement)

  const frame = () => new Promise(resolve => requestAnimationFrame(resolve))
  let previous = await frame()
  const times = []
  for (let i = -30; i < 120; i++) {
    const now = await frame()
    if (i >= 0) times.push(now-previous)
    const dt = Math.min(.1,(now-previous)/1000)
    previous = now
    patrols.update(dt)
    rusty.pose(player,dt)
    output.draw()
  }
  const timing = document.createElement('canvas')
  timing.width = 840
  timing.height = 78
  const ctx = timing.getContext('2d')
  ctx.fillStyle = '#102940'
  ctx.fillRect(0,0,840,78)
  ctx.font = '600 24px system-ui'
  ctx.fillStyle = '#fff8dd'
  const fps = 120000/times.reduce((a,b) => a+b,0)
  times.sort((a,b) => a-b)
  ctx.fillText('Spawn   /   1672 × 941   /   120 frames   /   '+fps.toFixed(1)+' fps   /   p95 '+times[113].toFixed(1)+' ms',20,48)
  await save(renderer,timing)

  player.position.set(-18.58, .043, 25.72)
  rusty.actor.rotation.y = .88
  rusty.pose(player,0)
  const first = patrols.walkers[0]
  for (const walker of patrols.walkers) walker.pose(walker.offset + 2.5)
  first.pose(first.duration + .23)
  camera.position.set(-19.86, 1.88, 30.64)
  camera.fov = 34
  camera.updateProjectionMatrix()
  camera.lookAt(-16.99,.49,23.95)
  output.draw()
  await save(renderer, renderer.domElement)
  await walkStrip(game)
  output.dispose()
  location.replace(location.pathname)
}
