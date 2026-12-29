import { tick, worldEvent } from './controller.js'
import { npcContacts } from './npc-contacts.js'
import { touchesStar } from './finish.js'
import { tailSwing } from './tail.js'
import { combat as tune, goal, tail } from './tuning.js'

// The page, rig, listeners, audio context and patrols live across runs.
export function createRun({ player, patrols, surfaces, counter, audio, star,
  cue = () => {}, emit = worldEvent, narrate }) {
  const swing = tailSwing()
  const run = { player, counter, step, reset, swing }
  const contacts = npcContacts(patrols,surfaces,{ hit, strike, swing })
  run.bodies = contacts.bodies
  let knocked, queuedJump
  function fresh() {
    swing.cancel()
    swing.heading = Math.PI
    Object.assign(run,{ hearts:tune.hearts, time:0, safe:0, stun:0, beaten:0,
      phase:'playing', phaseTime:0, freeze:0 })
    knocked = queuedJump = false
  }
  fresh()

  function reset() {
    player.reset()
    contacts.reset()
    counter.reset()
    audio?.stopWhirl()
    fresh()
    narrate?.('reset')
    cue('reset')
  }

  function lose(cause) {
    run.hearts--
    if (cause!=='fall') emit('hit',{ enemy:cause, hearts:run.hearts })
    if (run.hearts===0) {
      run.phase = 'lost'
      audio?.stopWhirl()
      emit('out-of-hearts',{ cause })
      cue('lost')
    }
  }

  function hit(body,nx,nz) {
    if (run.safe>0 || run.phase!=='playing' || run.time<tune.calm) return false
    if (swing.struck.size) narrate?.('tail-end')
    swing.cancel()
    knocked = true
    run.stun = tune.stun
    run.safe = tune.safety+tune.stun
    run.freeze = tune.hitPause
    lose(body.kind)
    narrate?.('hit',run,body.kind)
    cue('hit',body,nx,nz)
    return true
  }

  function strike(body,attack) {
    run.freeze = attack==='tail' ? tail.hitPause : tune.stompPause
    if (body.npc.defeated) {
      run.beaten++
      emit('enemy-beaten',{ enemy:body.kind })
    }
    narrate?.(attack,run,body)
    cue(attack,body)
  }

  function openGate() { audio?.cue?.('gate-open') }

  function step(input) {
    if (run.phase!=='playing') {
      run.phaseTime += tick
      if (run.phase==='won') {
        // A double jump can touch the star before the boots reach the lawn.
        // Settle under gravity while the camera turns, without steering.
        if (!player.grounded) player.step({})
        if (run.phaseTime>=goal.celebration) run.phase = 'results'
      }
      if ((run.phase==='lost' && run.phaseTime>=tune.defeatTime) ||
          (run.phase==='results' && input.replay)) {
        reset()
        return true
      }
      return false
    }
    run.time += tick
    run.safe = Math.max(0,run.safe-tick)
    run.stun = Math.max(0,run.stun-tick)
    if (knocked && !run.stun && player.grounded) knocked = false
    contacts.begin(player,tick)
    queuedJump ||= input.pressed
    const respawn = player.step(run.stun ? {} : { ...input, pressed:queuedJump },audio?.jump,audio?.spring,openGate)
    if (!run.stun) queuedJump = false
    const sweeping = narrate && swing.live
    if (respawn || run.stun || player.springCompression!=null) swing.cancel()
    else swing.update(tick,input.attack,player,cue)
    patrols.update(tick,run.time<tune.calm ? null : player.position,audio)
    contacts(player,tick,respawn,input.held)
    // The final contact test can straddle the end of the active sweep.
    if (sweeping && !swing.live) narrate('tail-end')
    if (respawn) {
      const beforeFall = run.hearts
      if (!knocked && !run.safe) {
        lose('fall')
        cue('fall')
      }
      narrate?.('fall',run,{ lost:beforeFall-run.hearts, knocked })
      knocked = queuedJump = false
      run.safe = tune.safety
      run.stun = 0
    }
    if (run.phase!=='playing') return respawn
    const before = counter.count
    if (counter.collect(player.position) && run.hearts<tune.hearts &&
        Math.floor(counter.count/tune.coinsPerHeart)>Math.floor(before/tune.coinsPerHeart)) {
      run.hearts++
      cue('restore')
    }
    if (star && touchesStar(player,star,goal)) {
      if (swing.struck.size) narrate?.('tail-end')
      swing.cancel()
      run.phase = 'won'
      player.velocity.set(0,Math.min(0,player.velocity.y),0)
      audio?.stopWhirl()
      emit('star',{time:run.time,coins:counter.count,hearts:run.hearts})
      narrate?.('star',run)
      cue('star')
    }
    return respawn
  }
  return run
}
