import { tick } from './controller.js'
import { save } from './review.js'

// Development only. Align the normally staggered slams, then replay the
// transition through impact. Force all batches on for the full-scene count.
export async function benchmark({ renderer, scene, run, draw, view, patrols, output }) {
  const { player } = run
  const cubes = patrols.hoppers.filter(n=>n.path.name==='grumpy_cube')
  const culled = []
  scene.traverse(o=>{
    if (o.frustumCulled) culled.push(o)
    o.frustumCulled = false
  })
  const frame = () => new Promise(resolve=>requestAnimationFrame(resolve))
  const {camera} = view
  camera.fov = 42
  camera.aspect = 1672/941
  camera.updateProjectionMatrix()
  camera.position.set(-.4,5.5,8.5)
  camera.lookAt(6.35,1.65,4.72)
  renderer.setSize(1672,941,false)
  output.resize(1672,941)
  const focus = camera.position.clone()
  function impact() {
    run.reset()
    run.time = 5
    for (const cube of cubes) cube.pose(cube.actor.userData.land-tick*.5)
    // Ground the player on the plaza before the ring arrives.
    player.position.copy(cubes[0].actor.position)
    player.position.x -= .75
    player.position.y += .02
    player.velocity.y = -5
    run.step({})
    if (run.hearts!==4 || !cubes.every(n=>n.slamRadius)) throw Error('Expected two live rings and one hit')
  }
  function render() {
    camera.position.copy(focus)
    camera.lookAt(6.35,1.65,4.72)
    draw(0)
  }
  impact()
  render()
  render()
  const { triangles,calls } = renderer.info.render
  const objects = () => {
    let count = 0
    scene.traverse(()=>count++)
    return [count,renderer.info.memory.geometries,renderer.info.memory.textures,
      renderer.info.programs.length,run.bodies.length].join(' / ')
  }
  const before = objects()
  for(let i=0;i<10;i++) {
    impact()
    render()
  }
  const after = objects()
  if (before!==after) throw Error('Restart growth '+before+' -> '+after)

  const samples = []
  let last = await frame()
  for(let i=0;i<150;i++) {
    // Include the actual contact tick and advance both dust clouds
    // each frame, plus the overhead of staging a fresh pair of impacts.
    impact()
    for (const cube of cubes) cube.update(.085)
    render()
    const now = await frame()
    if (i>=30) samples.push(now-last)
    last = now
  }
  const mean = samples.reduce((a,b)=>a+b)/samples.length
  const p95 = samples.sort((a,b)=>a-b)[Math.ceil(samples.length*.95)-1]
  render()
  const sheet = document.createElement('canvas')
  sheet.width = 1672
  sheet.height = 1051
  const ctx = sheet.getContext('2d')
  ctx.drawImage(renderer.domElement,0,0)
  ctx.fillStyle = '#132b42'
  ctx.fillRect(0,941,1672,110)
  ctx.fillStyle = '#fff7df'
  ctx.font = 'bold 22px system-ui'
  ctx.fillText('Both rings + hit   /   '+triangles+' triangles   /   '+calls+' calls   /   '+
    mean.toFixed(2)+' ms mean   /   '+p95.toFixed(2)+' ms p95   /   '+(1000/mean).toFixed(1)+' fps',24,980)
  ctx.fillText('10 resets   ·   nodes / geometries / textures / shaders / enemies     '+before+'    →    '+after,24,1021)
  await save(renderer,sheet)
  for (const o of culled) o.frustumCulled = true
  run.reset()
}
