// Development only. Render the same controller and rig at fixed simulation
// times, then send the composed canvases through the local capture middleware.
import { Vector3 } from 'three'
import { createPlayer, tick } from './controller.js'
import { createRenderer } from './render.js'
import { gaps, route, start, mapCamera } from './route.js'
import { movement } from './tuning.js'

const ink = '#102f48', cream = '#fff7df', yellow = '#ffce46'
function sheet(width,height) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  return canvas.getContext('2d')
}

function label(ctx, text, x, y, size, color, weight = 700) {
  ctx.font = weight + ' ' + size + 'px system-ui'
  ctx.fillStyle = color
  ctx.fillText(text, x, y)
}

async function save(renderer, canvas) {
  const { calls, triangles } = renderer.info.render
  const body = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', .97))
  const result = await fetch('/__world63/capture', {
    method: 'POST', headers: { 'X-World-Stats': triangles+' triangles, '+calls+' calls' }, body,
  })
  if (!result.ok) throw new Error('Could not save review frame')
  document.title = await result.text()
}

async function jumpSheet({ renderer, surfaces, rusty, output, view }) {
  const a = new Vector3(-15.9,3.03,12.45), b = new Vector3(-13.15,2.38,14.42)
  const direction = b.clone().sub(a).setY(0).normalize()
  const player = createPlayer(surfaces, a.clone().addScaledVector(direction,-.55))
  const focus = a.clone().lerp(b,.5).setY(3.89)
  const camera = view.camera
  camera.position.copy(focus).add(new Vector3(-direction.z*5.75 + 1.65,2.08,direction.x*5.75 + .86))
  camera.lookAt(focus)
  const ctx = sheet(2176, 1410)
  ctx.fillStyle = ink
  ctx.fillRect(0,0,2176,1410)
  label(ctx,'WORLD 63     /     MOVEMENT STUDY',32,48,22,yellow)
  label(ctx,'Summit to orange blocks',30,109,47,cream,800)
  ctx.textAlign = 'right'
  label(ctx,'Full-speed takeoff    /    Held jump    /    Air braking',2144,105,25,cream,500)
  ctx.textAlign = 'left'
  const samples = [-1, 10, 23, 34, 43, 56, 72, 86, 100]
  let braking = false
  for (let i = -17; i <= samples.at(-1); i++) {
    const { position, velocity } = player
    const d = Math.hypot(b.x-position.x,b.z-position.z)
    if (d < (velocity.x**2 + velocity.z**2)/(2*movement.airBraking) + .025) braking = true
    player.step({ x:braking ? 0 : direction.x, z:braking ? 0 : direction.z, pressed:i===0, held:i>=0 })
    rusty.pose(player,tick)
    const index = samples.indexOf(i)
    if (index < 0) continue
    output.draw()
    const x = 32 + index%3*710, y = 144 + Math.floor(index/3)*416
    ctx.drawImage(renderer.domElement,x,y,692,390)
    ctx.fillStyle = ink
    ctx.fillRect(x,y+346,140,44)
    label(ctx, String(index+1).padStart(2,'0'),x+10,y+377,21,yellow)
    label(ctx, ((i+1)*tick).toFixed(2)+' s',x+48,y+377,21,cream,500)
  }
  if (!player.grounded || player.position.distanceTo(b) > .1) throw new Error('Missed the block')
  await save(renderer,ctx.canvas)
}

async function mapSheet({ renderer, scene, surfaces }) {
  const width = 2176, height = 1410
  const ctx = sheet(width,height)
  const camera = mapCamera()
  renderer.setSize(width,height,false)
  const { draw, dispose, resize } = createRenderer(renderer,scene,camera)
  resize(width,height)
  draw()
  ctx.drawImage(renderer.domElement,0,0)
  dispose()
  function project(p) {
    const q = p.clone().project(camera)
    return [(1+q.x)*width/2, (1-q.y)*height/2]
  }
  function dot(x,y,r,fill) {
    ctx.fillStyle = fill
    ctx.beginPath()
    ctx.arc(x,y,r,0,2*Math.PI)
    ctx.fill()
  }
  const points = [start, ...route.map(([x,z]) => new Vector3(x,0,z))].map(project)
  ctx.lineJoin = ctx.lineCap = 'round'
  ctx.beginPath()
  for (const p of points) ctx.lineTo(...p)
  ctx.strokeStyle = ink
  ctx.lineWidth = 10
  ctx.stroke()
  ctx.strokeStyle = cream
  ctx.lineWidth = 5
  ctx.setLineDash([9,10])
  ctx.stroke()
  ctx.setLineDash([])

  const openings = gaps(surfaces)
  const jumps = openings.filter(g => g.label)
  for (const {point} of openings.filter(g => !g.label)) {
    dot(...project(point),8,ink)
    dot(...project(point),4,cream)
  }
  ctx.textAlign = 'center'
  const offsets = [[-82,-5],[30,-112],[75,-89],[32,78],[62,73]]
  jumps.forEach(({point},i) => {
    const [x,y] = project(point), [dx,dy] = offsets[i]
    ctx.beginPath()
    ctx.moveTo(x,y)
    ctx.lineTo(x+dx,y+dy)
    ctx.strokeStyle = ink
    ctx.lineWidth = 4
    ctx.stroke()
    dot(x,y,10,ink)
    dot(x,y,6,yellow)
    dot(x+dx,y+dy,25,ink)
    dot(x+dx,y+dy,21,yellow)
    label(ctx,i+1,x+dx,y+dy+9,25,ink,800)
  })
  for (const [point,name,dx,dy] of [[points[0],'START',82,13],[points.at(-1),'FORT',0,-103]]) {
    const [x,y] = point
    dot(x,y,14,ink)
    dot(x,y,9,cream)
    ctx.fillStyle = ink
    ctx.fillRect(x+dx-55,y+dy-21,110,42)
    label(ctx,name,x+dx,y+dy+8,22,cream,800)
  }
  ctx.textAlign = 'left'
  ctx.fillStyle = ink
  ctx.beginPath()
  ctx.roundRect(42,42,605,212,26)
  ctx.fill()
  label(ctx,'WORLD 63     /     ROUTE MAP',76,96,23,yellow)
  label(ctx,'The climb to the fort',74,165,50,cream,800)
  label(ctx,'Follow the line. Gold marks show the gaps.',76,217,23,cream,500)
  ctx.fillStyle = ink
  ctx.beginPath()
  ctx.roundRect(1570,960,562,402,26)
  ctx.fill()
  label(ctx,'LANDING',1608,1017,22,yellow)
  label(ctx,'GAP',1951,1017,22,yellow)
  jumps.forEach(({label:name,width},i) => {
    const y = 1077+i*51
    label(ctx,i+1,1608,y,26,yellow,800)
    label(ctx,name,1653,y,26,cream)
    label(ctx,width.toFixed(2)+' units',1951,y,25,cream,500)
  })
  label(ctx,'White dots mark seams you can walk across.',1608,1330,21,cream,500)
  await save(renderer,ctx.canvas)
}

export async function review(game) {
  const { renderer, output } = game
  output.resize(1672,941)
  output.draw()
  await save(renderer,renderer.domElement)
  await jumpSheet(game)
  output.dispose()
  await mapSheet(game)
}
