import assert from 'node:assert/strict'
import { destinations, shortcuts } from '../src/world63/shortcuts.js'
import { Vector3 } from 'three'
import { createWorld } from '../src/world63/world.js'
import { floorBelow } from '../src/world63/collision.js'
import { createPlayer, tick } from '../src/world63/controller.js'
import { movement } from '../src/world63/tuning.js'
import { route, start } from '../src/world63/route.js'

const surfaces = []
createWorld(null, surfaces)
const spots = [[start.x,start.z],...route].map(([x,z]) => {
  const point = new Vector3(x,0,z)
  return point.setY(floorBelow(surfaces,point,Infinity).height(point))
})
const apex = Math.round(movement.jumpSpeed/movement.gravity/tick)

// Run up where the surface allows it. Require a clean flight and a stable
// stop on the target, with no intermediate contacts or state overrides.
function tryJump(a,b,lead,second) {
  const direction = b.clone().sub(a).setY(0).normalize()
  const from = a.clone().addScaledVector(direction,-lead)
  const floor = floorBelow(surfaces,from,a.y+movement.stepHeight)
  if (!floor || Math.abs(floor.height(from)-a.y) > movement.stepHeight) return false
  const p = createPlayer(surfaces,from,()=>{})
  for (let n=0; n<40 && a.clone().sub(p.position).dot(direction)>.025; n++) {
    if (p.step(direction) || !p.grounded) return false
  }
  if (p.position.distanceTo(a) > .1) return false
  for (let n=0;n<240;n++) {
    const dx=b.x-p.position.x,dz=b.z-p.position.z,d=Math.hypot(dx,dz)
    const speed = Math.hypot(p.velocity.x,p.velocity.z)
    const m = d < .025 || d < speed**2/(2*movement.airBraking) ? 0 : Math.min(1,d*6)/d
    if (p.step({ x:dx*m,z:dz*m,pressed:n===0 || n===second,held:n!==second-1 })) return false
    if (n===second && !p.flip) return false
    if (p.grounded) {
      if (second && n<second) return false
      for (let i=0; i<30; i++) if (p.step({}) || !p.grounded) return false
      return p.position.distanceTo(b)<.24
    }
  }
  return false
}

function test(a,b) {
  if (b.y-a.y>movement.jumpSpeed**2/(2*movement.gravity)+movement.doubleJumpHeight+.01) return
  if (Math.hypot(b.x-a.x,b.z-a.z)>11) return
  for (const second of [null,apex,apex+14,apex+25,apex-12,apex+36]) {
    for (const lead of [.5,0]) {
      if (tryJump(a,b,lead,second)) return second ? {lead,second} : null
    }
  }
}

for (let i=0;i<spots.length;i++) {
  const wins = []
  for (let j=i+2;j<spots.length;j++) {
    const result = test(spots[i],spots[j])
    if (result) wins.push(j)
  }
  if (wins.length) console.log(i,'->',wins.join(', '))
}

const extras = {
  ...destinations, garden:[-11.62,17.56], ramp:[-8.32,17.06],
  flag:[-6.53,12.0], highGarden:[-9.05,-7.66], westBridge:[-7.39,-2.95],
  eastBridge:[-3.89,-4.38], arc:[-.27,-3.66],
  northBridge:[6.74,-4.82],
  southCoins:[-1.19,7.27], westPlaza:[.80,.54], plazaCoins:[5.44,.40],
  eastPlaza:[3.78,1.5], eastGarden:[13.15,2.93], lookout:[8.78,-.76],
  offshoot:[10.92,10.13], wall:[16.7,-8.51],
  leftTower:[14.11,-8.72], rightTower:[19.65,-8.72],
}
const side = Object.entries(extras).map(([name,[x,z]]) => {
  const point = new Vector3(x,0,z)
  return [name,point.setY(floorBelow(surfaces,point,Infinity).height(point))]
})
for (const [name,point] of side) {
  const wins = []
  for (const [i,a] of spots.entries()) {
    if (test(a,point)) wins.push(i)
  }
  console.log(name,'from',wins.join(', '),'to',side.filter(([,q])=>q!==point && test(point,q)).map(([key])=>key).join(', '))
}

const all = {...spots,...Object.fromEntries(side)}
console.table(shortcuts.map(([from,to,name]) => {
  const result = test(all[from],all[to])
  assert(result,'Recheck map shortcut ' + name)
  return { name, runUp:result.lead, secondPressMs:Math.round(result.second*tick*1000) }
}))

// Flag drop. Vary the release by a tick and require another quarter
// second of stable footing on the intended bank after first contact.
const a = spots[18], b = spots[19], dir = b.clone().sub(a).setY(0).normalize()
let runUp = 0, speed = 0, steps = 0
while (speed < movement.runSpeed) {
  speed = Math.min(movement.runSpeed,speed+movement.acceleration*tick)
  runUp += speed*tick
  steps++
}
const safe = []
for (let release=0; release<=120; release++) {
  const p = createPlayer(surfaces,a.clone().addScaledVector(dir,-runUp),()=>{})
  for (let n=0;n<steps;n++) {
    assert(!p.step(dir) && p.grounded && p.velocity.length()>0)
  }
  assert(p.position.distanceTo(a)<.001)
  for (let i=0;i<240;i++) {
    if (p.step({ ...(i<release ? dir : {}), pressed:i===0, held:true })) break
    if (!p.grounded) continue
    if (p.island!==45) break
    for (let j=0;j<30;j++) p.step({})
    if (p.grounded && p.island===45) safe.push(release)
    break
  }
}
console.log('Stable stick releases in ticks after takeoff',safe)
assert(safe.length>0)
