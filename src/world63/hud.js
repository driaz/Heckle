import { duration } from './tail.js'
import { combat, feedback } from './tuning.js'

const ink = '#102e46', cream = '#fff5d8', gold = '#ffcb35'
const heart = new Path2D('M0 13 C-3 10 -16 2 -16 -6 C-16 -16 -5 -18 0 -10 C5 -18 16 -16 16 -6 C16 2 3 10 0 13Z')
const crack = new Path2D('M0 -11 L-3 -4 L3 0 L-2 5 L0 13')
function pill(ctx,x,y,w,h,r,color) {
  ctx.beginPath()
  ctx.roundRect(x,y,w,h,r)
  ctx.fillStyle = color
  ctx.fill()
}
function text(ctx,label,x,y,size,color=cream,weight=800) {
  ctx.font = weight+' '+size+'px system-ui'
  ctx.fillStyle = color
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(label,x,y)
}

function drawHeart(ctx,x,y,full,scale,broken) {
  ctx.save()
  ctx.translate(x,y)
  ctx.scale(scale,scale)
  ctx.lineJoin = 'round'
  ctx.lineWidth = 2.3
  ctx.strokeStyle = full ? '#ffe2ad' : '#648096'
  ctx.fillStyle = full ? '#fa3846' : '#0a1c33'
  ctx.fill(heart)
  ctx.stroke(heart)
  if (full) {
    pill(ctx,-11,-10,7,4,2,'#ffb6a2')
    if (broken) {
      ctx.strokeStyle = ink
      ctx.lineWidth = 3.5
      ctx.stroke(crack)
    }
  }
  ctx.restore()
}

function tailPrompt(ctx,swing,age,height) {
  const flash = Math.max(0,1-age/.24)
  ctx.save()
  ctx.translate(14,height-14-49)
  pill(ctx,0,0,152,49,25,'#102940ef')
  if (flash) {
    ctx.globalAlpha = flash
    pill(ctx,0,0,152,49,25,'#ab5013')
    ctx.globalAlpha = 1
  }
  ctx.lineWidth = 3
  ctx.strokeStyle = '#405973'
  ctx.beginPath()
  ctx.arc(25,24.5,17,0,2*Math.PI)
  ctx.stroke()
  ctx.strokeStyle = flash ? cream : gold
  ctx.beginPath()
  ctx.arc(25,24.5,17,-Math.PI/2,Math.PI*(2*swing.time/duration-.5))
  ctx.stroke()
  ctx.strokeStyle = '#ffabd6'
  ctx.beginPath()
  ctx.roundRect(18.5,18,13,13,1)
  ctx.stroke()
  text(ctx,flash ? 'Thwack!' : 'Tail spin',81,25,15+flash*1.5,flash ? gold : cream)
  pill(ctx,119,13,22,23,5,cream)
  text(ctx,'F',130,25,15,ink)
  ctx.restore()
}

export function hud(run) {
  // The game and local review sheets draw the same overlay, at the same
  // logical scale. Static frames don't repaint the transparent canvas.
  const canvas = document.createElement('canvas')
  canvas.className = 'game-hud'
  canvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none'
  const ctx = canvas.getContext('2d')
  const button = document.createElement('button')
  button.textContent = 'Play again'
  button.style.cssText = 'position:fixed;opacity:0;cursor:pointer'
  button.hidden = true
  let tailAge = Infinity
  let replay = false, event = '', age = Infinity, last = ''
  button.onclick = ()=>{ replay = true }
  const status = document.createElement('output')
  status.style.cssText = 'position:fixed;clip-path:inset(100%);pointer-events:none'
  const panel = document.querySelector('.grumple')
  for (const element of [canvas,button,status]) document.body.insertBefore(element,panel)
  function cue(name) {
    if (name==='tail') tailAge = 0
    if (name==='reset' || name==='tail-start') tailAge = Infinity
    if (['hit','fall','reset','restore'].includes(name)) {
      event = name
      age = 0
    }
  }
  function update(dt,w,h,scale=1) {
    age += dt
    tailAge += dt
    const {hearts,phase,phaseTime,time,counter,beaten} = run
    const results = phase==='results'
    const key = [w,h,phase,hearts,counter.count,event,run.swing.time,Math.min(.24,tailAge)].join('/')
    if (last===key && age>feedback.refillTime+dt && hearts!==1 && phase!=='lost' && !results) return
    last = key
    if (canvas.width!==w || canvas.height!==h) {
      canvas.width = w
      canvas.height = h
    }
    ctx.resetTransform()
    ctx.clearRect(0,0,w,h)
    const unit = Math.min(w/410,Math.max(.78,Math.min(w/1140,h/670)))*scale
    const width = w/unit, height = h/unit
    ctx.scale(unit,unit)
    const lost = event==='hit' || event==='fall'
    const pop = Math.min(1,age/feedback.heartPop)
    const edge = Math.max(lost?.67*(1-pop)**2:0,hearts===1?.17+.08*Math.cos(3.6*time):0)
    if (edge>0) {
      ctx.save()
      ctx.scale(width,height)
      const vignette = ctx.createRadialGradient(.5,.5,.30,.5,.5,.68)
      vignette.addColorStop(0,'rgba(220,21,19,0)')
      vignette.addColorStop(1,'rgba(220,21,19,'+edge+')')
      ctx.fillStyle = vignette
      ctx.fillRect(0,0,1,1)
      ctx.restore()
    }
    const label = hearts+' hearts, '+counter.count+' of '+counter.total+' coins'
    if (status.textContent!==label) status.textContent = label
    ctx.save()
    ctx.translate(14,14)
    ctx.scale(.75,.75)
    pill(ctx,0,0,328,49,26,'#102940ef')
    for(let i=0;i<combat.hearts;i++) {
      let size = .9
      if (hearts===1 && !i) size += .13*Math.sin(3.6*time)**8
      if (event==='restore' && i===hearts-1) size += .46*Math.sin(Math.PI*pop)
      if (event==='reset') {
        const t = Math.min(1,Math.max(0,(age-.07*i)/.34))
        size *= 1+.36*Math.sin(Math.PI*t)
      }
      const px = 27+36*i
      drawHeart(ctx,px,26,i<hearts,size,false)
      if (lost && i===hearts && pop<1) {
        ctx.globalAlpha = 1-pop**3
        drawHeart(ctx,px,26+12*pop, true, (.9+.53*Math.sin(pop*Math.PI))*(1-pop**4),true)
        ctx.globalAlpha = 1
      }
    }
    pill(ctx,202,7,34,35,17,'#c5790a')
    pill(ctx,202,6,34,33,17,'#fff4aa')
    pill(ctx,205,9,28,27,14,gold)
    text(ctx,'?',219,23,23,'#9d560a',950)
    text(ctx,counter.count+' / '+counter.total,279,25,20)
    ctx.restore()
    if (phase==='playing') tailPrompt(ctx,run.swing,tailAge,height)
    button.hidden = !results
    if (phase==='lost') {
      const fade = Math.max(0,1-(combat.defeatTime-phaseTime)/combat.fadeTime)
      ctx.fillStyle = 'rgba(16,38,61,'+fade+')'
      ctx.fillRect(0,0,width,height)
      text(ctx,'Out of hearts!',width/2,height*.36,36,cream,950)
    }
    if (results) {
      const k = Math.min(1,height/440,width/500)
      const cx = Math.max(196*k,width*.28), cy = height*.48
      ctx.translate(cx,cy)
      ctx.scale(k,k)
      pill(ctx,-185,-164,370,348,35,'#081d31a6')
      pill(ctx,-185,-172,370,348,35,cream)
      pill(ctx,-179,-166,358,336,30,ink)
      text(ctx,'★',0,-144,49,gold)
      text(ctx,'Star collected!',0,-96,34,cream,950)
      const seconds = Math.floor(time)
      const duration = Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0')
      for (const [i,[name,value]] of [['Time',duration],['Coins',counter.count+' / '+counter.total],
        ['Enemies beaten',beaten+' / '+run.bodies.length],['Hearts left',hearts+' / '+combat.hearts]].entries()) {
        text(ctx,name,-65,-51+i*32,18,'#c0deed',650)
        text(ctx,String(value),92,-51+i*32,20)
      }
      pill(ctx,-128,76,256,52,26,'#c77a13')
      pill(ctx,-128,71,256,52,26,gold)
      text(ctx,'Play again',0,97,24,ink,900)
      text(ctx,'A / Cross   ·   Enter   ·   Click',0,145,14)
      Object.assign(button.style,{left:100*(cx-128*k)/width+'%',top:100*(cy+71*k)/height+'%',
        width:100*256*k/width+'%',height:100*57*k/height+'%'})
    }
  }
  function takeReplay() {
    const clicked = replay
    replay = false
    return clicked
  }
  return { canvas, cue, update, takeReplay }
}
