import assert from 'node:assert/strict'
import { Vector3 } from 'three'
import { rectangle, inset } from '../src/world63/collision.js'
import { createPlayer } from '../src/world63/controller.js'
import { movement } from '../src/world63/tuning.js'
import { createWorld } from '../src/world63/world.js'
import { deck } from '../src/world63/panorama.js'
import { plaza, walk } from '../src/world63/course.js'

const surfaces = []
createWorld(null, surfaces)
const barriers = Object.groupBy(surfaces, f => f.barrier)
const expected = { trunk:10, post:46, fence:19, 'bridge post':16, rope:8, flagpole:2, tower:2 }
for (const [kind,count] of Object.entries(expected)) {
  const walls = barriers[kind]
  assert.equal(walls.length,count)
  for (const wall of walls) {
    // Isolate the actual authored shape from its neighbours and rim so
    // even the outside of a post can be approached at a full run.
    const base = wall.center.clone()
    base.y = wall.height(base) - wall.depth + .043
    const track = [rectangle(base,10,10), wall]
    const directions = kind === 'trunk' ? 360 : 4
    for (let i=0; i<directions; i++) {
      const angle = 2*Math.PI*i/directions
      const dir = wall.radius ? new Vector3(Math.sin(angle),0,Math.cos(angle))
        : new Vector3(wall.edges[i].x,0,wall.edges[i].z)
      const player = createPlayer(track,base.clone().addScaledVector(dir,-2))
      for (let j=0; j<90; j++) {
        player.step(dir)
        if (wall.radius) {
          const r = kind === 'trunk' ? movement.bodyRadius : movement.footRadius
          assert(player.position.distanceTo(base) >= wall.radius + r - 1e-6,kind)
        } else assert(inset(wall,player.position) <= -movement.footRadius+1e-6,kind)
      }
      assert(player.position.clone().sub(base).dot(dir)<0,kind + ' deflected a head-on run')
    }
  }
}
console.log('Blocked straight approaches',expected)

// Walk the centreline of each real bridge, including both pairs of posts.
for (const [a,b] of [
  [deck(605,363,1.97),deck(660,355,1.97)],
  [deck(782,609,0),deck(855,579,0)],
  [deck(896,437,plaza),deck(944,473,plaza)],
  [deck(1129,283,walk),deck(1197,321,walk)],
]) {
  for (const [from,to] of [[a,b],[b,a]]) {
    const dir = to.clone().sub(from).normalize()
    const p = createPlayer(surfaces,from)
    for (let n=0; n<180 && p.position.clone().sub(to).dot(dir)<0; n++) {
      assert(!p.step(dir))
      assert(p.grounded,'Fell through a bridge')
    }
    assert(p.position.clone().sub(to).setY(0).length()<.06,'Bridge blocked')
  }
}
console.log('Walked all four bridges both ways')
