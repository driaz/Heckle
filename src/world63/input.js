import { movement, camera } from './tuning.js'

function stick(pad, axis) {
  const x = pad?.axes[axis] ?? 0, y = pad?.axes[axis+1] ?? 0
  const length = Math.hypot(x,y)
  const dead = movement.stickDeadZone
  if (length <= dead) return [0,0]
  const scale = (Math.min(1,length) - dead) / ((1-dead)*length)
  return [x*scale, y*scale]
}

export function controls(canvas, reportPads, onPadInput) {
  const keys = new Set()
  let attack = false, squareDown = false
  let enter = false, pressed = false, button = false, dx = 0, dy = 0
  window.addEventListener('keydown', e => {
    if (e.metaKey || e.ctrlKey || e.altKey || e.target?.matches?.('input, textarea, button')) return
    if (e.code === 'Space' || e.code === 'Tab' || e.code.startsWith('Arrow')) e.preventDefault()
    if (!e.repeat && e.code === 'Space') pressed = true
    if (!e.repeat && e.code === 'KeyF') attack = true
    if (!e.repeat && e.code === 'Enter') enter = true
    keys.add(e.code)
  })
  window.addEventListener('keyup', e => keys.delete(e.code))
  window.addEventListener('blur', () => {
    keys.clear()
    attack = squareDown = false
    enter = pressed = button = false
    dx = dy = 0
  })
  canvas.addEventListener('pointerdown', e => canvas.setPointerCapture(e.pointerId))
  canvas.addEventListener('pointermove', e => {
    if (!canvas.hasPointerCapture(e.pointerId)) return
    dx += e.movementX
    dy += e.movementY
  })
  canvas.addEventListener('contextmenu', e => e.preventDefault())
  const down = (a,b) => Number(keys.has(a) || keys.has(b))

  return function sample(view, dt) {
    const focused = document.hasFocus()
    let pads = [], status = ''
    if (!focused) status = 'Click the game to focus'
    else if (!navigator.getGamepads) status = 'Gamepad API unavailable'
    else {
      try {
        pads = Array.from(navigator.getGamepads()).filter(p => p && p.connected !== false)
      } catch (error) {
        status = 'Gamepad access failed · ' + error.name
      }
    }
    const pad = pads.find(p => p.mapping === 'standard')
    reportPads?.(pads, pad, status)
    const [right, forward] = stick(pad, 0)
    const [yaw, pitch] = stick(pad, 2)
    if (right || forward || yaw || pitch || pad?.buttons.some(b => b.pressed)) onPadInput?.()
    view.orbit(dx*camera.mouseSensitivity + yaw*camera.stickSpeed*dt,
      dy*camera.mouseSensitivity + pitch*camera.stickSpeed*dt)
    dx = dy = 0
    const x = down('KeyD','ArrowRight') - down('KeyA','ArrowLeft') + right
    const y = down('KeyW','ArrowUp') - down('KeyS','ArrowDown') - forward
    const scale = (down('ShiftLeft','ShiftRight') ? movement.walkSpeed/movement.runSpeed : 1)
      / Math.max(1, Math.hypot(x,y))
    const c = Math.cos(view.yaw), s = Math.sin(view.yaw)
    const jump = !!pad?.buttons?.[0]?.pressed
    // Standard west face button, Square on DualShock and X on Xbox.
    const square = !!pad?.buttons?.[2]?.pressed
    const input = {
      attack:attack || (square && !squareDown),
      x: (x*c + y*s)*scale, z: (x*s - y*c)*scale,
      replay:enter || (jump && !button), pad,
      map: keys.has('Tab') || !!pad?.buttons?.[3]?.pressed,
      pressed: pressed || (jump && !button), held: jump || keys.has('Space'),
    }
    enter = pressed = false
    button = jump
    squareDown = square
    attack = false
    return input
  }
}
