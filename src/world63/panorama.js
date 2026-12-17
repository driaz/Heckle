import * as T from 'three'
import { V } from './model.js'

// A shallow isometric view keeps distant platforms and their rewards
// legible. The map describes the projected rim of each horizontal deck.
// Silhouettes, walls and props are all built in the same 3D space.
export const unit = 37
const sine = .317
const cosine = Math.sqrt(1-sine*sine)

export function deck(x, y, height=0) {
  return V((x-836)/unit,height,((y-470.5)/unit+height*cosine)/sine)
}

export function startPoint(u,v,h=0) {
  // Unfold the first cluster across the lower left, retaining the original
  // path knots. The high terraces climb more steeply in the wider painting.
  const rise = T.MathUtils.smoothstep(465-v,0,262)
  let x = .454*u-3
  let y = .464*v+434-34*rise
  if (u<725) x += .068*(u-711)*rise
  if (u<895) {
    const lip = T.MathUtils.smoothstep(v,849,1002)
    // Tuck the low verge inside the diagonal edge of the new footprint.
    x += 5+49*lip + 10*T.MathUtils.smoothstep(v,630,699)*(1-T.MathUtils.smoothstep(u,120,207))
    y += 4-35*lip
  }
  if (h<0 && u<1400) {
    y += 11-(v-700)*.117
    x -= (v-700)*.035
  }
  if (u>1400 && h<0) {
    y -= 13+(v-580)*.21 + (h>-1.8 ? 10 : 0)
    x += 4
  }
  if (u>1000 && v>=450 && h>=0) x -= 14
  if (h>=.91 && h<=1.34 && u>=830 && u<1020) {
    x = 406+(u-923)*.419
    y = 645+(v-465)*.412
  }
  if (u>900 && v<390) { y += 4; x += 8 }
  return deck(x,y,h)
}

export function panoramaCamera(view) {
  const cam = new T.OrthographicCamera(-836/unit,836/unit,470.5/unit,-470.5/unit,.2,165)
  const focus = view==='castle' ? deck(1463,177,4) :
    view==='plaza' ? deck(1080,471,1) : V(0,0,0)
  cam.position.copy(focus).add(V(0,60*sine,60*cosine))
  cam.lookAt(focus)
  cam.zoom = view==='castle' ? 2.675 : view==='plaza' ? 2.7 : 1
  cam.updateProjectionMatrix()
  cam.userData.focus = focus
  return cam
}
