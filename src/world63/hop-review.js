// Development only. Capture the actual Three.js skin, grass and play renderer.
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { Vector3 } from 'three'
import { npcContacts } from './npc-contacts.js'
import { createPlayer, tick } from './controller.js'
import { save } from './review.js'
import { cubeEffects, puffEffects } from './effects.js'
import { dumplingPath, loadHopper } from './hoppers.js'

export async function hopReview({ renderer, scene, view, output, patrols, review }) {
  const { camera } = view
  const { hoppers } = patrols
  function resize(w,h,fov) {
    renderer.setSize(w,h,false)
    output.resize(w,h)
    camera.aspect = w/h
    camera.fov = fov
    camera.updateProjectionMatrix()
  }
  const snap = async () => {
    output.draw()
    await save(renderer,renderer.domElement)
  }
  function aim(focus, yaw, distance, up) {
    camera.position.copy(focus).add(new Vector3(Math.sin(yaw)*distance,up,Math.cos(yaw)*distance))
    camera.lookAt(focus)
  }
  async function strips(hopper) {
    const { actor, pose, yaw, cycle, path } = hopper
    const w = 330, h = 310
    resize(w,h,23)
    const frames = path.name === 'puffball' ? [0,7,11,14,20,28,37,43,45,50,57,64] :
      [0,6,10,14,17,22,26,29,30,33,39,48]
    for (const angle of [yaw,yaw+(path.name === 'puffball' ? 1 : -1)*Math.PI/2]) {
      const sheet = document.createElement('canvas')
      sheet.width = w*4
      sheet.height = (h+30)*3
      const ctx = sheet.getContext('2d')
      ctx.fillStyle = '#132b42'
      ctx.fillRect(0,0,sheet.width,sheet.height)
      ctx.fillStyle = '#fff7df'
      ctx.font = 'bold 16px system-ui'
      pose(cycle*1.5)
      const focus = actor.position.clone()
      focus.y += path.height*(path.name === 'puffball' ? .84 : .61)
      aim(focus,angle,path.height*(path.name === 'puffball' ? 5.3 : 4.65),path.name === 'puffball' ? .68 : .12)
      for (const [i,frame] of frames.entries()) {
        pose(cycle+frame/60)
        output.draw()
        const x = i%4*w, y = Math.floor(i/4)*(h+30)
        ctx.drawImage(renderer.domElement,x,y)
        ctx.fillText(path.name+'    /    '+(angle===yaw?'front':'side')+'    /    '+frame+' f',x+12,y+h+21)
      }
      await save(renderer,sheet)
    }
    pose(cycle)
  }
  // Exercise both endpoints at each fixed timestep. Save a continuous
  // contact sheet, taking extra samples while the feet pivot in the air.
  async function turns(hopper, fps) {
    const { actor, pose, path, cycle, leg, yaw } = hopper
    const w = 220, h = 166
    resize(w,h,32)
    const sheet = document.createElement('canvas')
    sheet.width = w*8
    sheet.height = h*6+36
    const ctx = sheet.getContext('2d')
    ctx.fillStyle = '#132b42'
    ctx.fillRect(0,0,sheet.width,sheet.height)
    ctx.fillStyle = '#fff7df'
    ctx.font = 'bold 18px system-ui'
    ctx.fillText(path.name+'    /    '+fps+' fps    /    out and back',12,25)
    pose(0)
    const focus = actor.position.clone()
    focus.x = (path.a[0]+path.b[0])/2
    focus.z = (path.a[1]+path.b[1])/2
    focus.y += .36
    aim(focus,yaw+(path.name==='puffball'?1:-1)*1.35,3.3,1.03)
    const samples = []
    for (const lap of [0,1]) {
      const { launch, land } = actor.userData
      const turn = path.hops*cycle
      const sample = t => samples.push(Math.round((lap*leg+t)*fps))
      for (let i=0;i<15;i++) sample(i*turn/15)
      sample(turn)
      for (let i=0;i<6;i++) sample(turn+launch+(land-launch)*i/5)
      sample(turn+land+.09)
      sample(leg-.06)
    }
    let i = 0
    for (let frame=0; frame<=Math.ceil(2*leg*fps); frame++) {
      pose(frame/fps)
      output.draw()
      if (frame === samples[i]) {
        ctx.drawImage(renderer.domElement,i%8*w,36+Math.floor(i/8)*h)
        i++
      }
    }
    await save(renderer,sheet)
    pose(0)
  }

  // Include every scene batch, independent of the player's sight line.
  const culled = []
  scene.traverse(obj => {
    if (obj.frustumCulled) culled.push(obj)
    obj.frustumCulled = false
  })
  const puff = hoppers[1].actor
  let locks
  puff.traverse(obj => {
    if (obj.material?.name === 'Lilac locks') locks = obj
  })
  output.draw()
  for (const hopper of hoppers) hopper.actor.visible = false
  await snap()
  for (const hopper of hoppers) hopper.actor.visible = true
  locks.visible = false
  await snap()
  locks.visible = true
  await snap()
  for (const obj of culled) obj.frustumCulled = true

  if (review === 'cubes') {
    const cubes = hoppers.filter(h => h.path.name === 'grumpy_cube')
    const center = new Vector3(6.35,2.10,4.72)
    resize(1220,760,36)
    aim(center,-1.17,7.4,3.6)
    for (const time of [0,.58,2.47,1.12,3.01]) {
      for (const cube of cubes) cube.pose(time+(cube.path.phase ?? 0)*cube.leg)
      await snap()
    }
    const cube = cubes[0]
    const { land } = cube.actor.userData
    cube.pose(cube.leg+land)
    const focus = cube.actor.position.clone()
    focus.y += .28
    resize(420,308,29)
    aim(focus,cube.yaw+.40,3.32,1.18)
    const sheet = document.createElement('canvas')
    sheet.width = 1260
    sheet.height = 680
    const ctx = sheet.getContext('2d')
    ctx.fillStyle = '#132b42'
    ctx.fillRect(0,0,sheet.width,sheet.height)
    ctx.fillStyle = '#fff7df'
    ctx.font = 'bold 16px system-ui'
    for (const [i,age] of [0,.06,.14,.24,.36,.52].entries()) {
      cube.pose(cube.leg+land+age)
      output.draw()
      const x = i%3*420, y = Math.floor(i/3)*340
      ctx.drawImage(renderer.domElement,x,y)
      ctx.fillText(age ? '+'+Math.round(age*1000)+' ms' : 'Contact',x+12,y+330)
    }
    await save(renderer,sheet)
    resize(860,680,30)
    aim(focus,cube.yaw,1.39,4.05)
    cube.pose(cube.leg+land+.16)
    await snap()
    output.dispose()
    location.replace(location.pathname+(location.search.includes('dumpling=short') ? '?dumpling=short' : ''))
    return
  }

  if (review === 'cube') {
    const { actor, pose, update, yaw, leg, path } = hoppers.find(h => h.path.name === 'grumpy_cube')
    pose(0)
    const center = actor.position.clone()
    center.y += .32
    resize(780,720,23)
    aim(center,yaw,2.32,.18)
    await snap()
    resize(1280,720,52)
    aim(center,yaw,4.32,2.1)
    await snap()
    async function poses(frames, w, h, distance, up, height, angle, fixed, startTime = 0) {
      const sheet = document.createElement('canvas')
      sheet.width = w*3
      sheet.height = (h+34)*Math.ceil(frames.length/3)
      const ctx = sheet.getContext('2d')
      ctx.fillStyle = '#132b42'
      ctx.fillRect(0,0,sheet.width,sheet.height)
      ctx.fillStyle = '#fff7df'
      ctx.font = 'bold 17px system-ui'
      resize(w,h,28)
      for (const [i,[frame,title]] of frames.entries()) {
        pose(startTime+frame/60)
        const focus = actor.position.clone()
        focus.y += height + (fixed ? 0 : actor.getObjectByName('Root').position.y*actor.scale.y)
        aim(focus,fixed ? yaw+angle : actor.rotation.y+angle,distance,up)
        output.draw()
        const x = i%3*w, y = Math.floor(i/3)*(h+34)
        ctx.drawImage(renderer.domElement,x,y)
        ctx.fillText(title,x+12,y+h+23)
      }
      await save(renderer,sheet)
    }
    await poses([9,27,45,63,81,99].map((f,i) => [f,(i+1)+(i%2 ? '   Right':'   Left')]),
      390,350,2.25,.31,.35,0,true)
    const jump = [[119,'Crouch'],[132,'Launch'],[149,'Apex'],[165,'Drop'],[175,'Slam'],[193,'Settle']]
    await poses(jump,310,510,6.12,.61,1.34,.35,true,leg)
    await poses([[9,'Left'],[27,'Right'],[119,'Crouch'],[149,'Apex'],[175,'Slam'],[193,'Settle']],
      400,350,2.36,.52,.34,-.12,false)
    // A fixed lens keeps the height of the slam visible across both legs.
    resize(1672,941,33)
    center.set((path.a[0]+path.b[0])/2,actor.position.y+1.23,(path.a[1]+path.b[1])/2)
    aim(center,yaw+.74,5.45,1.06)
    pose(leg+149/60)
    await snap()
    pose(0)
    await snap()
    document.title = 'Grumpy Cube · World 63'
    const audio = listen(cubeEffects,'wobble and slam')
    let previous
    renderer.setAnimationLoop(time => {
      previous ??= time
      update(Math.min(.1,(time-previous)/1000),actor.position,audio())
      previous = time
      output.draw()
    })
    return
  }

  // Compare the original and groomed coat with the same pose and cameras.
  const raw = await new GLTFLoader().loadAsync('/ref/meshy/angry_dumpling.glb')
  const source = raw.scene
  source.scale.setScalar(.49/.98584)
  scene.add(source)
  const focus = new Vector3(13.27,3.904+.245,-3.45)
  source.position.copy(focus)
  puff.position.copy(focus)
  puff.position.y -= .245
  puff.rotation.y = 0
  for (const original of [true,false]) {
    source.visible = original
    puff.visible = !original
    resize(780,720,22)
    aim(focus,-.2,1.66,.075)
    await snap()
    resize(1280,720,52)
    aim(focus,-.2,4.32,2.1)
    await snap()
  }
  scene.remove(source)
  for (const hopper of hoppers) {
    if (hopper.path.name === 'grumpy_cube') continue
    await strips(hopper)
    for (const fps of [30,60]) await turns(hopper,fps)
  }
  output.dispose()
  location.replace(location.pathname)
}

// Use exactly the same lane, pose and lens for each half of the comparison.
export async function dumplingReview({ renderer, scene, view, output, patrols, surfaces }) {
  const { camera } = view
  const current = patrols.hoppers[0]
  const isShort = current.path.name === 'angry_dumpling_sa'
  const other = await loadHopper(patrols.group,surfaces,dumplingPath(isShort ? 'long' : 'short'))
  const pair = isShort ? [other,current] : [current,other]
  function show(index) {
    pair.forEach(({ actor },i) => { actor.visible = index === i })
  }
  const culled = []
  scene.traverse(obj => {
    if (obj.frustumCulled) culled.push(obj)
    obj.frustumCulled = false
  })
  show(0)
  output.draw()
  for (const index of [0,1]) {
    show(index)
    output.draw()
    await save(renderer, renderer.domElement)
  }
  for (const obj of culled) obj.frustumCulled = true

  async function compare(w,h,fov,distance,up,frames,angle=0) {
    renderer.setSize(w,h,false)
    output.resize(w,h)
    camera.aspect = w/h
    camera.fov = fov
    camera.updateProjectionMatrix()
    const sheet = document.createElement('canvas')
    const ctx = sheet.getContext('2d')
    const cols = frames.length === 1 ? 2 : frames.length
    sheet.width = cols*w + (cols+1)*6
    sheet.height = (frames.length === 1 ? 1 : 2)*(h+52)+6
    ctx.fillStyle = '#132b42'
    ctx.fillRect(0,0,sheet.width,sheet.height)
    ctx.font = 'bold 21px system-ui'
    for (const [index, hopper] of pair.entries()) {
      show(index)
      const { actor, cycle, yaw, pose } = hopper
      for (const [i,frame] of frames.entries()) {
        pose(cycle+frame/60)
        const focus = actor.position.clone()
        focus.y += frames.length === 1 ? .285 : .35
        camera.position.copy(focus).add(new Vector3(
          distance*Math.sin(yaw+angle),up,distance*Math.cos(yaw+angle)))
        camera.lookAt(focus)
        output.draw()
        const x = 6+(w+6)*(frames.length === 1 ? index : i)
        const y = frames.length === 1 ? 0 : (h+52)*index
        ctx.fillStyle = index ? '#ffd774' : '#fff6dd'
        const title = index ? 'Short arms' : 'Long arms'
        ctx.fillText(frames.length === 1 ? title : title+'   /   '+frame+' f',x+12,y+31)
        ctx.drawImage(renderer.domElement,x,y+46)
      }
    }
    await save(renderer,sheet)
  }
  // Check the rear pleats from two angles, including a compressed pose.
  await compare(510,440,22,2.09,.58,[0,22,33],Math.PI)
  await compare(510,440,22,2.09,.78,[0,22,33],-2.36)
  await compare(620,510,22,2.02,.13,[0])
  await compare(800,540,52,4.32,2.1,[0])
  await compare(335,310,23,2.4,.18,[0,10,14,22,33,48])
  await compare(335,310,23,2.4,.18,[0,10,14,22,33,48],-Math.PI/2)
  output.dispose()
  location.replace(location.pathname+'?dumpling=short')
}

// Exercise the live sight trigger from spawn, then dodge once he commits.
export async function rollReview({ renderer, scene, view, output, patrols, player, rusty }) {
  const { camera } = view
  const starter = patrols.hoppers.find(h => h.path.island === 0)
  const culled = []
  scene.traverse(obj => {
    if (obj.frustumCulled) culled.push(obj)
    obj.frustumCulled = false
  })
  const resize = (w,h,fov) => {
    renderer.setSize(w,h,false)
    output.resize(w,h)
    camera.aspect = w/h
    camera.fov = fov
    camera.updateProjectionMatrix()
  }
  resize(960,540,52)
  output.draw()
  output.draw()
  await save(renderer,renderer.domElement)
  for (const obj of culled) obj.frustumCulled = true

  const w = 390, h = 255
  const sheet = document.createElement('canvas')
  sheet.width = 3*w
  sheet.height = 2*(h+32)
  const ctx = sheet.getContext('2d')
  ctx.fillStyle = '#132b42'
  ctx.fillRect(0,0,sheet.width,sheet.height)
  ctx.fillStyle = '#fff7df'
  ctx.font = 'bold 16px system-ui'
  resize(w,h,26)
  let begin, count = 0
  for (let i=0; i<240; i++) {
    starter.update(1/60,player.position)
    if (starter.state === 'roll' && begin === undefined) {
      begin = i
      player.position.x += .95
      rusty.pose(player,0)
    }
    if (begin === undefined) continue
    const frame = i-begin
    const stopped = starter.state === 'stop'
    if (!stopped && ![0,10,17,28,37].includes(frame)) continue
    const focus = starter.actor.position.clone()
    focus.y += .29
    camera.position.copy(focus).add(new Vector3(-2.1,.65,1.65))
    camera.lookAt(focus)
    output.draw()
    const x = count%3*w, y = Math.floor(count/3)*(h+32)
    ctx.drawImage(renderer.domElement,x,y)
    ctx.fillText((stopped ? 'Stopped' : frame ? 'Rolling' : 'Locked on')+'    '+(frame/60).toFixed(2)+' s',x+12,y+h+22)
    count++
    if (stopped) break
  }
  await save(renderer,sheet)

  // Frame Tiny on the path beside the first spring, using the same live chase.
  const walker = patrols.walkers[0]
  player.position.copy(walker.actor.position)
  player.position.z += 1.23
  player.velocity.set(0,0,1)
  rusty.pose(player,.25)
  player.velocity.set(0,0,0)
  rusty.pose(player,.3)
  const focus = player.position.clone().add(new Vector3(0,.30,-.40))
  camera.position.copy(focus).add(new Vector3(2.5,.62,.63))
  camera.lookAt(focus)
  const labels = new Map([[21,'Dive'],[30,'Contact'],[37,'Slide'],[46,'Skid'],[58,'Stop'],[78,'Up again']])
  begin = undefined
  count = 0
  for (let i=0; i<180; i++) {
    walker.update(1/60,player.position)
    if (walker.state === 'dive' && begin === undefined) begin = i
    const frame = i-begin
    if (frame > 0 && frame <= 18) {
      player.position.x -= .72/18
      player.velocity.set(-2.4,0,0)
      rusty.pose(player,1/60)
    } else if (frame > 18) {
      player.velocity.set(0,0,0)
      rusty.pose(player,1/60)
    }
    if (!labels.has(frame)) continue
    output.draw()
    const x = count%3*w, y = Math.floor(count/3)*(h+32)
    ctx.fillStyle = '#132b42'
    ctx.fillRect(x,y,w,h+32)
    ctx.drawImage(renderer.domElement,x,y)
    ctx.fillStyle = '#fff7df'
    ctx.fillText(labels.get(frame)+'    '+(frame/60).toFixed(2)+' s',x+12,y+h+22)
    if (frame === 46) {
      // Check the trail at normal play distance as well as from the side.
      resize(1280,720,52)
      view.update(player.position,0,true)
      output.draw()
      await save(renderer,renderer.domElement)
      resize(w,h,26)
      camera.position.copy(focus).add(new Vector3(2.5,.62,.63))
      camera.lookAt(focus)
    }
    count++
    if (count === labels.size) break
  }
  if (count !== labels.size) throw new Error('Missed the dive at the first spring')
  await save(renderer,sheet)
  output.dispose()
  location.replace(location.pathname+(starter.path.name === 'angry_dumpling_sa' ? '?dumpling=short' : ''))
}

// Fixed camera and a stationary player. The two NPCs reach spawn in order.
export async function contactReview({ renderer, view, output, patrols, player, rusty, surfaces }) {
  const resolve = npcContacts(patrols,surfaces)
  const { camera } = view
  const w = 412, h = 312
  renderer.setSize(w,h,false)
  output.resize(w,h)
  camera.aspect = w/h
  camera.fov = 33
  camera.updateProjectionMatrix()
  const focus = player.position.clone().add(new Vector3(0,.49,.21))
  camera.position.copy(focus).add(new Vector3(-3.38,.9,-.12))
  camera.lookAt(focus)
  const canvas = document.createElement('canvas')
  canvas.width = w*3
  canvas.height = (h+32)*2
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#132b42'
  ctx.fillRect(0,0,canvas.width,canvas.height)
  ctx.fillStyle = '#fff7df'
  ctx.font = 'bold 16px system-ui'
  const times = [1.14,1.24,1.62,4.06,4.24,4.72]
  let i = 0
  for (let frame=1; i<times.length; frame++) {
    player.step({})
    patrols.update(tick,player.position)
    resolve(player,tick)
    if (frame*tick<times[i]) continue
    rusty.pose(player,0)
    output.draw()
    const x = i%3*w, y = Math.floor(i/3)*(h+32)
    ctx.drawImage(renderer.domElement,x,y)
    ctx.fillText(['Roll','Contact','Recoil','Dive','Slide','Nudge'][i]+'    '+times[i]+' s',x+12,y+h+22)
    i++
  }
  await save(renderer,canvas)

  const cube = patrols.hoppers.find(h => h.path.name === 'grumpy_cube')
  const { drop } = cube.actor.userData
  // Compare a direct hit with a player standing inside the ring, clear of the body.
  for (const offset of [0,.63]) {
    cube.pose(drop)
    const start = cube.actor.position.clone().add(new Vector3(-offset,0,-offset))
    const under = createPlayer(surfaces,start)
    const slam = npcContacts({ walkers:[], hoppers:[cube] },surfaces)
    focus.copy(cube.actor.position).add(new Vector3(-.87-offset/2,1.1,-.87-offset/2))
    camera.position.copy(focus).add(new Vector3(-4.6,2.6,4.6))
    camera.lookAt(focus)
    const frames = offset ? [0,26,29,35,44,88] : [0,18,21,25,32,72]
    const labels = offset ? ['Beside','Descent','Impact','Dust ring','Push','Clear'] :
      ['Overhead','Descent','Contact','Push','Landing','Clear']
    i = 0
    for (let frame=0; frame<=frames.at(-1); frame++) {
      if (frame) cube.update(tick)
      under.step({})
      slam(under,tick)
      if (frame !== frames[i]) continue
      rusty.pose(under,0)
      output.draw()
      const x = i%3*w, y = Math.floor(i/3)*(h+32)
      ctx.fillStyle = '#132b42'
      ctx.fillRect(x,y,w,h+32)
      ctx.drawImage(renderer.domElement,x,y)
      ctx.fillStyle = '#fff7df'
      ctx.fillText(labels[i]+'    '+(frame*tick).toFixed(2)+' s',x+12,y+h+22)
      i++
    }
    await save(renderer,canvas)
  }
  output.dispose()
  location.replace(location.pathname+location.search.replace(/review=contacts&?/,''))
}

function listen(effects,label) {
  const play = document.createElement('a')
  play.className = 'music-prompt'
  play.style.left = '14px'
  play.href = location.pathname+(location.search.includes('dumpling=short') ? '?dumpling=short' : '')
  play.style.pointerEvents = 'auto'
  play.textContent = 'Play World 63'
  document.body.append(play)
  // An opt-in audition without the game soundtrack or any other effects.
  const sound = document.createElement('button')
  sound.className = 'music-prompt'
  sound.style.right = '14px'
  sound.style.pointerEvents = 'auto'
  sound.textContent = 'Enable '+label
  document.body.append(sound)
  let context, audio, enabled = false
  function audition(buffer, volume, rate = 1) {
    if (!enabled || document.hidden || context.state !== 'running') return
    const source = context.createBufferSource()
    source.buffer = buffer
    source.playbackRate.value = rate
    const gain = context.createGain()
    gain.gain.value = volume
    source.connect(gain).connect(context.destination)
    source.start()
  }
  sound.onclick = () => {
    context ??= new AudioContext()
    audio ??= effects(context,audition)
    context.resume()
    enabled = !enabled
    if (!enabled) audio.stopWhirl?.()
    sound.textContent = enabled ? 'Mute '+label : 'Enable '+label
  }
  document.addEventListener('visibilitychange',() => {
    if (document.hidden) audio?.stopWhirl?.()
  })
  return () => enabled ? audio : null
}

// Alternate a direct hit with a sidestep after the target is locked.
export async function puffReview({ renderer, view, output, patrols, surfaces, rusty }) {
  const puff = patrols.hoppers.find(h => h.path.name === 'puffball')
  // Start at the end of the patrol with room for the full draw-back.
  puff.update(3*puff.cycle)
  const { camera } = view
  const w = 412, h = 280
  const canvas = document.createElement('canvas')
  canvas.width = 3*w
  canvas.height = 2*(h+32)
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#132b42'
  ctx.fillRect(0,0,canvas.width,canvas.height)
  ctx.fillStyle = '#fff7df'
  ctx.font = 'bold 16px system-ui'
  function resize(width,height) {
    renderer.setSize(width,height,false)
    output.resize(width,height)
    camera.aspect = width/height
    camera.fov = 33
    camera.updateProjectionMatrix()
  }
  const center = new Vector3(12.02,4.62,-2.85)
  camera.position.copy(center).add(new Vector3(2.42,1.60,5.46))
  camera.lookAt(center)
  const resolve = npcContacts({ walkers:[], hoppers:[puff] },surfaces)
  const mark = new Vector3(12.15,3.915,-2.75)
  let player = createPlayer(surfaces,mark)
  let frame = 0, dodge = false
  function step(audio) {
    const side = dodge && frame >= 50 && frame < 66
    player.step(side ? { x:.57,z:.82 } : {})
    puff.update(tick,player.position,audio)
    resolve(player,tick)
    rusty.pose(player,tick)
    if (puff.state !== 'patrol') frame++
    else if (frame) {
      dodge = !dodge
      frame = 0
      player = createPlayer(surfaces,mark)
    }
  }
  resize(w,h)
  const keys = [1,77,126,137,141,170]
  for (const [i,key] of keys.entries()) {
    for (let j=0; frame<key && j<240; j++) step()
    if (frame!==key) throw new Error('Puffball missed the fort approach')
    output.draw()
    const x = i%3*w, y = Math.floor(i/3)*(h+32)
    ctx.drawImage(renderer.domElement,x,y)
    ctx.fillText(['Spotted','Whirl','Roll','Trail','Contact','Clear'][i]+'    '+(key*tick).toFixed(2)+' s',x+12,y+h+22)
  }
  await save(renderer,canvas)
  resize(1440,810)
  const audio = listen((context,play) => puffEffects(context,context.destination,play),'hop and whirl')
  document.title = 'Puffball · World 63'
  let previous, elapsed = 0
  renderer.setAnimationLoop(time => {
    previous ??= time
    elapsed += Math.min(.1,(time-previous)/1000)
    previous = time
    while (elapsed >= tick) {
      step(audio())
      elapsed -= tick
    }
    output.draw()
  })
}
