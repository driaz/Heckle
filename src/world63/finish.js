import { Vector3 } from 'three'
import { floorBelow } from './collision.js'

// Keep the beacon on the existing lawn behind the curtain wall.
export function finishPoint(surfaces, goal) {
  const p = new Vector3(goal.x,0,goal.z)
  const ground = floorBelow(surfaces,p,Infinity)
  return p.setY(ground.height(p)+goal.height)
}

export function touchesStar(player,center,goal) {
  if (!player.reachedFort) return false
  const p = player.position
  const dy = Math.max(0,p.y-center.y,center.y-p.y-goal.playerHeight)
  return Math.hypot(p.x-center.x,p.z-center.z,dy)<=goal.reach
}
