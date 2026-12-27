// World units, seconds and radians. Keyboard runs by default.
export const movement = {
  runSpeed: 6.6,
  walkSpeed: 2.45,
  acceleration: 55,
  braking: 80,
  airAcceleration: 39,
  airBraking: 32,
  jumpSpeed: 9.6,
  springHeight: 4.5,
  doubleJumpHeight: 1.42,
  flipTime: .30, // seconds, limited to the second ascent
  gravity: 27,
  releaseSpeed: 4.6, // cap upward velocity on early release
  ledgeGrace: .1,
  jumpBuffer: .12,
  stepHeight: .34,
  footRadius: .105,
  bodyRadius: .23,
  bodyHeight: 1.14,
  fallLimit: -5,
  stickDeadZone: .16,
  turnRate: 23,
  animationBlend: .075,
}

export const camera = {
  fieldOfView: 52,
  distance: 4.85,
  focusHeight: .76,
  initialYaw: -.1,
  initialPitch: .45,
  minPitch: .06,
  maxPitch: 1.23,
  mouseSensitivity: .004,
  stickSpeed: 2.85,
  followRate: 17,
  verticalRate: 9,
  zoomOutRate: 6,
  minimumDistance: 1.25,
}

export const troublemakers = {
  scale: .27, // about .54 world units tall during the walk
  speed: .19,
  turnTime: .4,
  sightRange: 5.85,
  chaseSpeed: 1.35,
  edgeMargin: .35,
  alertTime: .28,
  // Seconds at the matching keys in characters/tiny.py.
  dive: { reach: .96, travel: .64, launch: 12/60, land: 30/60, slide: 58/60, end: 83/60 },
  // A and B in world X/Z, initial fraction of the leg, speed multiplier.
  patrols: [
    { a: [-18.65, 26.22], b: [-17.64, 26.37], offset: .22, speed: 1 },
    { a: [-15.12, 17.59], b: [-14.30, 18.20], offset: .67, speed: .96 },
    { a: [7.78, 4.36], b: [7.97, 3.355], offset: .44, speed: 1.04 },
  ],
}

// Unobstructed horizontal displacement in world units. Keep steering live.
const slamPush = 2.325
export const knockback = { bound: .95, slide: .33, slam: slamPush, puff: .75*slamPush, drag: 9 }

export const dumplingBounds = {
  range: 4.65, maxTravel: 4.65, near: 1.25, margin: .39, minRun: .58,
  strides: [.23,.32,.45], pause: .55, cooldown: 1.45,
}

export const puffRoll = {
  range: 6.5, maxTravel: 6.5*1.25**2, near: 6.5, margin: .30, minRun: .45,
  windup: .24, pullback: 1.25**2-1, startSpeed: 9, endSpeed: 21, pause: .45, cooldown: 1.8,
}

export const music = { volume: .21525 }

export const effects = {
  jump: .17, jumpSemitones: -2, step: .14, coin: .16, spring: .18,
  alert: .14, patter: .072, slide: .13, squish: .14, whirl: .15, puffHop: .098, slam: .21, wobble: .036,
}
