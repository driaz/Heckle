// Dev-only motion comparison for /char-63.html?review. Both rigs use the
// same locked cameras, light rig, sample times and orthographic scale.
import {
  AnimationMixer, Color, DirectionalLight, HemisphereLight, OrthographicCamera, Scene, Vector3,
} from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'

const width = 444, height = 348, gap = 6, margin = 26, labels = 108

function sheet(title, view, seconds) {
  const canvas = document.createElement('canvas')
  canvas.width = margin * 2 + labels + width * 4 + gap * 3
  canvas.height = margin * 2 + 60 + 2 * (height * 2 + gap + 55)
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#111d2b'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.textBaseline = 'middle'
  ctx.fillStyle = '#f6f7fa'
  ctx.font = 'bold 32px system-ui'
  ctx.fillText('Rusty   /   ' + title, margin, margin + 22)
  ctx.textAlign = 'right'
  ctx.font = '500 20px system-ui'
  ctx.fillStyle = '#b9ccdf'
  ctx.fillText('Running     /     ' + view + '     /     1 cycle', canvas.width - margin, margin + 22)
  ctx.textAlign = 'left'
  return (frame, row, source) => {
    const x = margin + labels + (frame % 4) * (width + gap)
    const y = margin + 60 + Math.floor(frame / 4) * (2 * height + gap + 55) + 50
    if (!row) {
      ctx.font = 'bold 19px system-ui'
      ctx.fillStyle = '#f6f7fa'
      ctx.fillText('0' + (frame + 1), x, y - 24)
      ctx.font = '18px system-ui'
      ctx.fillStyle = '#b9ccdf'
      ctx.fillText(Math.round(frame * seconds * 1000 / 8) + ' ms', x + 48, y - 24)
    }
    const top = y + row * (height + gap)
    if (frame % 4 === 0) {
      ctx.fillStyle = row ? '#7de3ce' : '#ffc496'
      ctx.font = 'bold 19px system-ui'
      ctx.fillText(row ? 'AFTER' : 'BEFORE', margin, top + height / 2)
    }
    ctx.drawImage(source, x, top, width, height)
    return canvas
  }
}

export async function compareRun(renderer, fixed, save) {
  const url = new URL('../../ref/meshy/Meshy_AI_Rusty_Trailtail_20261217_animate.glb', import.meta.url)
  const original = await new GLTFLoader().loadAsync(url.href)
  const scene = new Scene()
  scene.background = new Color(0x9eb2c4)
  const key = new DirectionalLight(0xfff1dc, 2.05)
  const fill = new DirectionalLight(0xdceaff, .95)
  scene.add(new HemisphereLight(0xfff8ee, 0xddd6d0, 1.45), key, fill)
  renderer.setSize(width * 2, height * 2, false)
  const seconds = fixed.animations.find(a => a.name === 'Running').duration
  for (const [title, view, centre, direction, span] of [
    ['Face', 'Front', [.062, 1.535, .45], [0, 0, 1], 1.075],
    ['Tail base', 'Rear', [.02, .785, .145], [.57, .66, -1], .81],
  ]) {
    const half = span / 2, rise = half * height / width
    const camera = new OrthographicCamera(-half, half, rise, -rise, .05, 8)
    const target = new Vector3(...centre)
    camera.position.copy(target).addScaledVector(new Vector3(...direction), 3)
    camera.lookAt(target)
    key.position.set(-2, 4, 3 * direction[2])
    fill.position.set(3, 1, 2 * direction[2])
    const draw = sheet(title, view, seconds)
    let canvas
    for (const [row, asset] of [original, fixed].entries()) {
      const mixer = new AnimationMixer(asset.scene)
      mixer.clipAction(asset.animations.find(a => a.name === 'Running')).play()
      scene.add(asset.scene)
      for (let i = 0; i < 8; i++) {
        mixer.setTime(seconds * i / 8)
        renderer.render(scene, camera)
        canvas = draw(i, row, renderer.domElement)
      }
      mixer.stopAllAction()
      scene.remove(asset.scene)
    }
    await save(canvas)
  }
}
