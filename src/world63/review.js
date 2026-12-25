// Development only. Render the same controller and rig at fixed simulation
// times, then send the composed canvases through the local capture middleware.
import { Vector3 } from 'three'
import { createPlayer, tick } from './controller.js'
import { createRenderer } from './render.js'
import { gaps, route, start, mapCamera } from './route.js'
import { movement } from './tuning.js'
import { destinations, shortcuts } from './shortcuts.js'
import { rectangle } from './collision.js'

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

export async function save(renderer, canvas) {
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
  const camera = view.camera
  const side = new Vector3(-direction.z,0,direction.x).multiplyScalar(3.55)
  side.addScaledVector(direction,.8).y = .68
  const ctx = sheet(2176, 1410)
  ctx.fillStyle = ink
  ctx.fillRect(0,0,2176,1410)
  label(ctx,'WORLD 63     /     MOVEMENT STUDY',32,48,22,yellow)
  label(ctx,'Double jump to the orange blocks',30,109,47,cream,800)
  ctx.textAlign = 'right'
  label(ctx,'One continuous run    /    Side camera    /    120 Hz',2144,105,25,cream,500)
  ctx.textAlign = 'left'
  const second = Math.round(movement.jumpSpeed/movement.gravity/tick)
  const flipTicks = Math.round(Math.min(movement.flipTime, Math.sqrt(2*movement.doubleJumpHeight/movement.gravity)-tick)/tick)
  const landing = Math.ceil((movement.jumpSpeed/movement.gravity +
    Math.sqrt(2*movement.doubleJumpHeight/movement.gravity) +
    Math.sqrt(2*(movement.jumpSpeed**2/(2*movement.gravity)+movement.doubleJumpHeight+a.y-b.y)/movement.gravity))/tick)
  const samples = [-1, 8, second-2, ...[.26,.5,.74,1].map(t => second-1+Math.round(t*flipTicks)), landing-15, landing+6]
  const captions = ['Run','Takeoff','First apex','Second lift','Inverted','Rotating','Upright','Descent','Landed']
  let braking = false
  for (let i = -17; i <= samples.at(-1); i++) {
    const { position, velocity } = player
    const d = Math.hypot(b.x-position.x,b.z-position.z)
    if (d < (velocity.x**2 + velocity.z**2)/(2*movement.airBraking) + .025) braking = true
    player.step({ x:braking ? 0 : direction.x, z:braking ? 0 : direction.z, pressed:i===0 || i===second, held:i>=0 && i!==second-1 })
    rusty.pose(player,tick)
    const index = samples.indexOf(i)
    if (index < 0) continue
    const focus = player.position.clone().addScaledVector(direction,.18)
    focus.y += .59
    camera.position.copy(focus).add(side)
    camera.lookAt(focus)
    output.draw()
    const x = 32 + index%3*710, y = 144 + Math.floor(index/3)*416
    ctx.drawImage(renderer.domElement,x,y,692,390)
    ctx.fillStyle = ink
    ctx.fillRect(x,y+346,267,44)
    label(ctx, String(index+1).padStart(2,'0'),x+10,y+377,21,yellow)
    label(ctx,captions[index],x+49,y+377,21,cream)
    label(ctx, ((i+1)*tick).toFixed(2)+' s',x+182,y+377,20,cream,500)
  }
  if (!player.grounded || player.position.distanceTo(b) > .1) throw new Error('Missed the block')
  await save(renderer,ctx.canvas)
}

function range(double) {
  const origin = new Vector3()
  const player = createPlayer([rectangle(origin,100,10)],origin)
  while (player.velocity.x < movement.runSpeed) player.step({x:1})
  const x = player.position.x
  const second = double ? Math.round(movement.jumpSpeed/movement.gravity/tick) : -1
  for (let i=0;i<600;i++) {
    player.step({ x:1, held:i!==second-1, pressed:i===0 || i===second })
    if (player.grounded) return player.position.x - x
  }
  throw new Error('Jump did not land')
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

  const teal = '#57f5df'
  const letter = i => String.fromCharCode(65+i)
  for (const [key,[x,z]] of Object.entries(destinations)) points[key] = project(new Vector3(x,0,z))
  const tags = []
  ctx.textAlign = 'center'
  shortcuts.forEach(([from,to,,bend],i) => {
    const [x,y] = points[from], [u,v] = points[to]
    const len = Math.hypot(u-x,v-y)
    const a = (x+u)/2-(v-y)*bend/len, b = (y+v)/2+(u-x)*bend/len
    const theta = Math.atan2(v-b,u-a)
    ctx.beginPath()
    ctx.moveTo(x,y)
    ctx.quadraticCurveTo(a,b,u,v)
    ctx.strokeStyle = ink
    ctx.lineWidth = 7
    ctx.stroke()
    ctx.strokeStyle = teal
    ctx.lineWidth = 3
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(u,v)
    for (const sign of [-1,1]) ctx.lineTo(u-17*Math.cos(theta+sign*.45),v-17*Math.sin(theta+sign*.45))
    ctx.closePath()
    ctx.lineWidth = 2
    ctx.strokeStyle = ink
    ctx.stroke()
    ctx.fillStyle = teal
    ctx.fill()
    tags.push([(x+2*a+u)/4,(y+2*b+v)/4,letter(i)])
  })
  for (const [x,y,key] of tags) {
    dot(x,y,17,ink)
    label(ctx,key,x,y+7,20,teal,800)
  }
  const openings = gaps(surfaces)
  const names = ['First landing','Stair seam','Orange blocks','Block seam 1','Block seam 2','Flag terrace','Bridge island','Plaza stairs']
  const offsets = [[66,5],[-57,-48],[28,-104],[-15,82],[16,63],[46,-70],[-16,88],[46,78]]
  openings.forEach(({point},i) => {
    const [x,y] = project(point), [dx,dy] = offsets[i]
    ctx.beginPath()
    ctx.moveTo(x,y)
    ctx.lineTo(x+dx,y+dy)
    ctx.strokeStyle = ink
    ctx.lineWidth = 4
    ctx.stroke()
    dot(x,y,8,ink)
    dot(x,y,5,yellow)
    dot(x+dx,y+dy,21,ink)
    dot(x+dx,y+dy,17,yellow)
    label(ctx,i+1,x+dx,y+dy+7,21,ink,800)
  })
  for (const [point,name,dx,dy] of [[points[0],'START',82,13],[points[34],'FORT',107,-28]]) {
    const [x,y] = point
    dot(x,y,12,ink)
    dot(x,y,7,cream)
    ctx.fillStyle = ink
    ctx.fillRect(x+dx-55,y+dy-21,110,42)
    label(ctx,name,x+dx,y+dy+8,22,cream,800)
  }
  ctx.textAlign = 'left'
  function panel(x,y,w,h) {
    ctx.fillStyle = ink
    ctx.beginPath()
    ctx.roundRect(x,y,w,h,24)
    ctx.fill()
  }
  panel(36,36,547,616)
  label(ctx,'WORLD 63     /     CONTROLLER TEST',68,84,21,yellow)
  label(ctx,'Double-jump shortcuts',66,143,39,cream,800)
  label(ctx,'Dashed line   •   Single-jump route',68,185,21,cream,500)
  shortcuts.forEach(([,,name],i) => {
    label(ctx,letter(i),68,226+i*26,19,teal,800)
    label(ctx,name,104,226+i*26,19,cream,500)
  })
  panel(731,1037,660,353)
  const single = range(false), double = range(true)
  label(ctx,'LEVEL RANGE  −  GAP WIDTH',757,1077,18,yellow)
  ctx.textAlign = 'right'
  for (const [x,title] of [[1113,'WIDTH'],[1234,'SINGLE'],[1360,'DOUBLE']]) label(ctx,title,x,1077,18,yellow)
  openings.forEach(({width},i) => {
    const y = 1115+i*31
    ctx.textAlign = 'left'
    label(ctx,i+1,757,y,20,yellow,800)
    label(ctx,names[i],789,y,20,cream,600)
    ctx.textAlign = 'right'
    label(ctx,width.toFixed(3),1113,y,20,cream,500)
    label(ctx,'+'+(single-width).toFixed(3),1234,y,20,cream,500)
    label(ctx,'+'+(double-width).toFixed(3),1360,y,20,teal,600)
  })
  label(ctx,'World units   /   Second press at the first apex',1360,1370,17,cream,500)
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
