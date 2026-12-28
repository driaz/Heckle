import { tick } from './controller.js'

// Sample the pad on every render, including hit stop. Keep an edge until a
// physics tick consumes it. Frozen wall time never becomes catch-up motion.
export function gameClock(run) {
  let elapsed = 0, pending = false, replay = false, attack = false
  return function advance(dt,input) {
    pending ||= input.pressed
    replay ||= input.replay
    attack ||= input.attack
    const frozen = Math.min(run.freeze,dt)
    run.freeze -= frozen
    elapsed += dt-frozen
    let reset = false, steps = 0
    while (elapsed+1e-10>=tick && !run.freeze) {
      input.pressed = pending
      input.replay = replay
      input.attack = attack
      reset = run.step(input) || reset
      pending = replay = attack = false
      elapsed -= tick
      steps++
      if (run.freeze) {
        const remaining = Math.min(run.freeze,Math.max(0,elapsed))
        run.freeze -= remaining
        elapsed -= remaining
      }
    }
    return { reset, seconds:steps*tick }
  }
}
