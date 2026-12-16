import * as T from 'three'
import { randomStream, tau } from './model.js'

// Paint the distant sky dome once. Each cloud bank is a height field of
// overlapping billows, lit from its local gradient before the soft focus pass.
export function sky() {
  const rng = randomStream(992)
  const width = 1672, height = 941
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  const air = ctx.createLinearGradient(0, 0, 0, height)
  for (const [t, c] of [[0, '#2d9bf4'], [.24, '#7cd1ff'], [.47, '#b9e4fb'], [.78, '#87bdeb'], [1, '#5e9cd7']]) air.addColorStop(t, c)
  ctx.fillStyle = air
  ctx.fillRect(0, 0, width, height)
  const sun = ctx.createRadialGradient(1325, 246, 0, 1325, 246, 904)
  sun.addColorStop(0, '#f7ffff5b')
  sun.addColorStop(1, '#f7ffff00')
  ctx.fillStyle = sun
  ctx.fillRect(0, 0, width, height)

  const table = Float32Array.from({ length: 65536 }, () => rng(-1, 1))
  const at = (i, j) => table[((j & 255) << 8) + (i & 255)]
  function noise(x, y) {
    const i = Math.floor(x), j = Math.floor(y)
    let u = x - i, v = y - j
    u *= u * (3 - 2 * u)
    v *= v * (3 - 2 * v)
    return (1-v) * ((1-u)*at(i,j) + u*at(i+1,j)) + v * ((1-u)*at(i,j+1) + u*at(i+1,j+1))
  }

  // Long, faint wisps break up the atmospheric gradient behind the clouds.
  const airPixels = ctx.getImageData(0,0,width,height)
  for (let y=0;y<height;y++) {
    for (let x=0;x<width;x++) {
      const u=x*.009, v=y*.014
      const vapor = noise(u,v)*.55 + noise(u*2,v*2+u)*.28 + noise(u*6,v*4+u*3)*.17
      const drift = Math.max(0,vapor+.16)
      const idx = 4*(y*width+x)
      airPixels.data[idx] += drift*24
      airPixels.data[idx+1] += drift*11
      airPixels.data[idx+2] += drift*4
    }
  }
  ctx.putImageData(airPixels,0,0)

  function bank(x, y, scale, alpha, puffs) {
    const w = Math.ceil(450 * scale), h = Math.ceil(300 * scale)
    const field = new Float32Array(w * h)
    const offset = rng(0, 100)
    function ball(cx, cy, r, depth) {
      const row = (cy + 215)*scale, col = (cx + 225)*scale, radius = r*scale
      for (let j = Math.max(0, Math.floor(row-radius)); j < Math.min(h, row+radius); ++j) {
        for (let i = Math.max(0, Math.floor(col-radius)); i < Math.min(w, col+radius); ++i) {
          const d = radius**2 - (i-col)**2 - (j-row)**2
          if (d <= 0) continue
          const k = j*w+i
          const z = Math.sqrt(d) * .88 + depth * scale
          const blend = Math.max(0, 1 - Math.abs(z-field[k]) / (9*scale))
          field[k] = Math.max(z, field[k]) + blend*blend*3*scale
        }
      }
    }
    for (const [cx, cy, r] of puffs) {
      ball(cx, cy, r, 0)
      for (let i = 0; i < 30; ++i) {
        const a = rng(0, tau), t = rng(.23,.96)
        ball(cx+Math.cos(a)*t*r, cy+Math.sin(a)*t*r, rng(.14,.33)*r, (1-t*t)*r*.78)
      }
    }
    const left = Math.round(x - 225*scale), top = Math.round(y - 215*scale)
    const pixels = ctx.getImageData(left, top, w, h)
    const out = pixels.data
    for (let j = 4; j < h-4; j++) {
      for (let i = 4; i < w-4; i++) {
        const px = i/scale, py = j/scale
        const dx = noise(px/24, py/24+offset)*6 + noise(px/8,py/8)*2.5
        const dy = noise(px/20+offset, py/20)*5 + noise(px/7+offset,py/7)*2
        const k = Math.round(j + scale*dy)*w + Math.round(i + scale*dx)
        const z = field[k]
        if (!(z > 0)) continue
        const step = Math.max(1, Math.round(4*scale))
        const nx = (field[k-step]-field[k+step])/(2*step)
        const ny = (field[k-w*step]-field[k+w*step])/(2*step)
        const sun = (nx*.48 - ny*.8 + .36) / Math.hypot(nx, ny, 1)
        const light = T.MathUtils.clamp(.424 + .48*sun + (151-py)*.0037 + .125*noise(px/18,py/18), 0, 1)
        const opacity = alpha * Math.min(1, z/(18*scale)) * T.MathUtils.clamp((248-py)/68,0,1)
        const index = (j*w+i)*4
        out[index] += (144+122*light - out[index])*opacity
        out[index+1] += (186+75*light - out[index+1])*opacity
        out[index+2] += (227+28*light - out[index+2])*opacity
      }
    }
    ctx.putImageData(pixels, left, top)
  }

  const cloud = [[-111,-28,24],[-72,-47,37],[-29,-78,61],[16,-50,48],[68,-31,29],[99,-20,18],[127,-13,9]]
  const bankShape = [[-155,0,51],[-95,-30,58],[-37,-61,83],[40,-27,69],[110,-14,52],[152,-9,33]]
  for (const settings of [[151,197,1.15,.976],[822,215,.5,.85],[1024,85,.39,.59],[1179,241,1.042,.97],
    [1629,149,.86,.98],[184,290,.37,.62],[401,146,.3,.32],[289,334,.34,.5],[1001,247,.28,.42]]) {
    bank(...settings, cloud)
  }
  for (const settings of [[-4,485,.77,.72],[283,507,.93,.61],[734,499,.86,.72],[945,560,.83,.58],
    [1511,490,.89,.48],[1715,532,1.1,.94],[84,666,1.25,.77],[554,726,1.19,.88],[870,781,.91,.85],
    [1149,839,1.17,.64],[1560,980,1.36,.91],[1691,845,.79,.77],[59,1020,1.14,.45]]) {
    bank(...settings, bankShape)
  }

  for (const settings of [[764,478,.4,.68], [283,478,.65,.86], [982,626,.72,.43],
    [1382,614,.89,.7], [1657,609,.72,.59], [810,759,.87,.72], [1430,806,.46,.47],
    [66,596,.89,.63], [20,891,1.17,.62], [1289,889,.89,.59]]) {
    bank(...settings, cloud)
  }

  function echo(x, y, size) {
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(size, size)
    ctx.globalAlpha = .265
    ctx.fillStyle = '#4779a3'
    ctx.beginPath()
    for (const [u,v] of [[-43,0],[49,0],[44,17],[29,20],[27,35],[13,41],[9,57],[0,66],[-20,48],[-24,30],[-36,24]]) ctx.lineTo(u,v)
    ctx.fill()
    ctx.fillStyle = '#6d97c4'
    ctx.fillRect(-34,12,19,18)
    ctx.fillRect(-12,27,21,13)
    ctx.fillStyle = '#fff1b2'
    ctx.fillRect(17,8,19,17)
    ctx.fillRect(-1,23,14,12)
    const puff = (u,v,r,c) => {
      ctx.beginPath()
      ctx.fillStyle = c
      ctx.arc(u,v,r,0,tau)
      ctx.fill()
    }
    for (let i = 0; i < 20; ++i) puff(rng(-37,40), rng(-4,6), rng(5,13), i % 3 ? '#73aa80' : '#c9d764')
    for (const [u,v,r] of [[-12,-17,18],[13,-21,21],[3,-38,15],[-29,-10,12]]) {
      puff(u,v,r,'#418788')
      puff(u+3,v-r*.4,r*.65,'#9ecf73')
    }
    ctx.restore()
  }
  echo(57,320,1)
  echo(913,218,.91)
  echo(1647,275,.62)
  echo(27,535,1.14)
  const result = new T.CanvasTexture(canvas)
  result.generateMipmaps = false
  result.minFilter = T.LinearFilter
  return result
}
