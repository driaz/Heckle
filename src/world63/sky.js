import * as T from 'three'
import { randomStream, tau } from './model.js'

// Paint the distant sky dome once. Each cloud bank is a height field of
// overlapping billows, lit from its local gradient before the soft focus pass.
export function sky(wide=false) {
  const rng = randomStream(992)
  const width = 1672, height = 941
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  const air = ctx.createLinearGradient(0, 0, 0, height)
  const gradient = wide ?
    [[0,'#289ffa'],[.285,'#78cfff'],[.47,'#aae0ff'],[.757,'#71bffc'],[1,'#64adf2']] :
    [[0,'#2d9bf4'],[.24,'#7cd1ff'],[.47,'#b9e4fb'],[.78,'#87bdeb'],[1,'#5e9cd7']]
  for (const [t,c] of gradient) air.addColorStop(t,c)
  ctx.fillStyle = air
  ctx.fillRect(0, 0, width, height)
  const sun = ctx.createRadialGradient(1325, 246, 0, 1325, 246, 904)
  sun.addColorStop(0, wide ? '#f7ffff37' : '#f7ffff5b')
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
        const light = wide
          ? T.MathUtils.clamp(.435 + .464*sun + (146-py)*.00336 + .159*noise(px/16,py/16),0,1)
          : T.MathUtils.clamp(.424 + .48*sun + (151-py)*.0037 + .125*noise(px/18,py/18), 0, 1)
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
  if (wide) {
    for (const settings of [[155,199,1.151,1],[818,222,.584,.88],[1027,87,.404,.75],[1172,241,1.055,.98],
      [1627,63,.31,.78],[1728,154,.56,.61],[180,287,.367,.63],[404,146,.315,.35],[579,182,.344,.78],
      [1224,116,.175,.32],[1008,242,.33,.58],[416,481,.56,.48],[280,433,.62,.43],
      [479,379,.47,.55],[1511,759,.56,.68],[1247,688,.44,.6],[309,457,.35,.35],
      [520,581,.57,.46],[930,404,.44,.49],[1480,589,.58,.5]]) bank(...settings,cloud)
    for (const settings of [[20,505,.7,.63],[201,445,.67,.67],[522,538,.93,.83],[796,503,.61,.66],
      [1161,497,.7,.72],[1629,490,.77,.46],[758,604,.72,.67],[1558,607,.8,.6],
      [718,788,.79,.94],[1187,861,1.332,.969],[1544,951,1.118,.974],[617,987,.879,.85],
      [1050,951,.79,.66],[1334,963,1.07,.98],[1210,823,.93,.642],[798,783,.624,.68],[398,395,.437,.42],[29,421,.455,.62],[1023,902,.661,.52],[1720,232,.94,.67],[1603,605,.58,.77],[108,996,1.02,.97]]) bank(...settings,bankShape)
  } else {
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
  // A few distant, hazy islands share the colours of the cloud layer.
  // Their staggered courses, narrow crowns and firs remain legible
  // through the defocus filter at the edges of the panorama.
  function distantIsland(x,y,size) {
    ctx.save()
    ctx.translate(x,y)
    ctx.scale(size,size)
    const light = .822 + .096*Math.sin(x*.3)
    const poly = (tint,alpha,points) => {
      ctx.globalAlpha = alpha*light
      ctx.fillStyle = tint
      ctx.beginPath()
      for (const [u,v] of points) ctx.lineTo(u,v)
      ctx.closePath()
      ctx.fill()
    }
    poly('#4578a4',.425,[[-41,0],[43,-1],[40,19],[34,20],[32,41],[22,43],[18,55],
      [7,62],[0,71],[-15,54],[-21,39],[-30,35],[-31,19],[-39,17]])
    poly('#335f91',.31,[[-37,10],[8,12],[1,67],[-16,50],[-23,33],[-29,31]])
    for (let j=0;j<3;j++) {
      poly('#f8d394',.36,[[15,14+j*13],[35-5*j,11+j*13],[32-5*j,21+j*13],[14,24+j*13]])
    }
    poly('#a1cb50',.57,[[-45,-3],[-8,-12],[47,-3],[44,5],[4,12],[-44,5]])
    // A raised shelf and a few ledges interrupt the cone of each island.
    const side = Math.cos(y*.09)<0 ? 1 : -1
    const offset = side*rng(7,18)
    poly('#557e9a',.57,[[offset-15,-13],[offset+18,-19],[offset+16,1],[offset-18,2]])
    poly('#99c864',.78,[[offset-21,-15],[offset+8,-24],[offset+22,-19],[offset+12,-10],[offset-16,-9]])
    for (let i=0;i<7;i++) {
      const v=rng(5,42), u=rng(-38+v*.4,34-v*.38)
      ctx.globalAlpha = .35*light
      ctx.fillStyle = i%2 ? '#4d769e' : '#b6bfaa'
      ctx.fillRect(u,v,rng(6,14),rng(5,12))
    }
    ctx.save()
    ctx.translate(offset,-14)
    ctx.scale(rng(.64,.87),rng(.391,.624))
    poly('#466c59',.64,[[-10,-27],[2,-29],[1,-3],[-10,-3]])
    for (let j=0;j<3;j++) {
      const v=-18-16*j, r=27-4*j
      poly('#297374',.78,[[-5-r,v],[-7,v-24],[r-4,v+1],[3,v+5],[-13,v+4]])
      poly('#b0d968',.59,[[-9,v-18],[-4,v-24],[r-4,v],[4,v+1]])
    }
    ctx.globalAlpha=.44*light
    ctx.beginPath()
    ctx.fillStyle='#b6d375'
    ctx.ellipse(-4,-63,18,16,0,0,tau)
    ctx.fill()
    ctx.restore()
    for (const [u,v,r] of [[-30,-8,10],[24,-11,12],[9,-3,7],[side*-24,-16,10],[side*-35,-1,9]]) {
      ctx.globalAlpha=.56*light
      ctx.fillStyle='#458481'
      ctx.beginPath()
      ctx.arc(u,v,r,0,tau)
      ctx.fill()
      ctx.fillStyle='#d1e563'
      ctx.beginPath()
      ctx.arc(u+3,v-r*.56,r*.63,0,tau)
      ctx.fill()
    }
    ctx.restore()
  }
  if (wide) {
    distantIsland(57,320,.865)
    for (const island of [[914,194,.734],[384,295,.488],[302,356,.623],[33,541,.732],
      [1588,460,.752],[1561,640,.948],[866,846,.787]]) distantIsland(...island)
  } else {
    echo(57,320,1)
    echo(913,218,.91)
    echo(1647,275,.62)
    echo(27,535,1.14)
  }
  const result = new T.CanvasTexture(canvas)
  result.generateMipmaps = false
  result.minFilter = T.LinearFilter
  return result
}
