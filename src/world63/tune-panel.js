import GUI from 'three/addons/libs/lil-gui.module.min.js'
import { camera, movement } from './tuning.js'

export function tunePanel(view) {
  const panel = new GUI({ title: 'Tune Rusty', width: 286 }).close()
  Object.assign(panel.domElement.style, {
    top: '62px', right: '12px', maxHeight: 'calc(100vh - 74px)', overflowY: 'auto',
  })
  const values = { movement, camera }
  const initial = structuredClone(values)
  const text = document.createElement('textarea')
  text.readOnly = true
  text.hidden = true
  text.rows = 6
  text.setAttribute('aria-label','Tuning changes to copy')
  text.style.cssText = 'width:100%;box-sizing:border-box;resize:vertical'
  function refresh() {
    const lines = []
    for (const [group, options] of Object.entries(values)) {
      for (const [name, value] of Object.entries(options)) {
        if (initial[group][name] !== value) lines.push(name + ' = ' + value)
      }
    }
    text.value = lines.join('\n') || 'No changes yet'
  }
  panel.add({ show() {
    text.hidden = !text.hidden
    if (!text.hidden) {
      refresh()
      text.select()
    }
  } }, 'show').name('Show / hide changes to copy')
  panel.add({ reset() { panel.reset() } }, 'reset').name('Reset to saved values')
  panel.$children.append(text)
  function section(title, options, ranges) {
    const folder = panel.addFolder(title).close()
    for (const [key, range] of Object.entries(ranges)) folder.add(options,key,...range)
  }
  section('Running and steering',movement,{
    runSpeed:[2,14,.05], walkSpeed:[.5,6,.05], acceleration:[5,160,1], braking:[5,180,1],
    airAcceleration:[5,140,1], airBraking:[5,160,1], stickDeadZone:[0,.45,.01],
    turnRate:[1,60,1], animationBlend:[.01,.3,.005],
  })
  section('Jump and flip',movement,{
    jumpSpeed:[3,15,.1], gravity:[8,60,.5], releaseSpeed:[1,12,.1], ledgeGrace:[0,.3,.005],
    jumpBuffer:[0,.3,.005], doubleJumpHeight:[.35,3,.01], flipTime:[.1,.6,.01],
  })
  section('Camera',camera,{
    stickSpeed:[.2,8,.05], mouseSensitivity:[.001,.012,.0005], fieldOfView:[30,95,1],
    distance:[2,10,.05], focusHeight:[.1,2,.01], initialYaw:[-3.14,3.14,.01],
    initialPitch:[-.2,1.5,.01], minPitch:[-.6,.5,.01], maxPitch:[.55,1.55,.01],
    followRate:[1,50,1], verticalRate:[1,50,1], zoomOutRate:[1,30,1], minimumDistance:[.4,2,.05],
  })
  section('Contact',movement,{
    stepHeight:[.1,.6,.01], footRadius:[.05,.25,.005], bodyRadius:[.1,.4,.01],
    bodyHeight:[.5,1.6,.01], fallLimit:[-15,-2,.1],
  })
  panel.onChange(({ property }) => {
    if (property === 'fieldOfView') {
      view.camera.fov = camera.fieldOfView
      view.camera.updateProjectionMatrix()
    }
    if (property === 'initialYaw' || property === 'initialPitch') view.resetOrbit()
    refresh()
  })
}
