import { save } from './review.js'

// Opt-in local play check. Record only the capability and the result of
// a real hit. Never request a test vibration on page load.
export function rumbleCheck(renderer) {
  let recorded = false
  return async result=>{
    if (recorded) return
    recorded = true
    const canvas = document.createElement('canvas')
    canvas.width = 760
    canvas.height = 100
    const ctx = canvas.getContext('2d')
    ctx.fillStyle = '#102e46'
    ctx.fillRect(0,0,760,100)
    ctx.font = 'bold 24px system-ui'
    ctx.fillStyle = '#fff5d8'
    ctx.fillText('World 63   /   dual-rumble   /   '+result,24,58)
    await save(renderer,canvas)
  }
}
