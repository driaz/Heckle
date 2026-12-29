import test from 'node:test'
import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import { setImmediate } from 'node:timers/promises'
import { Group, Vector3 } from 'three'
import { getLevelGuide } from '../src/config/level.js'
import { guideForQuery } from '../server/livekitToken.js'
import { rectangle } from '../src/world63/collision.js'
import { createPlayer, tick } from '../src/world63/controller.js'
import { createRun } from '../src/world63/run.js'
import { gameClock } from '../src/world63/game-clock.js'
import { combat } from '../src/world63/tuning.js'
import { createNarrator } from '../src/world63/narrator.js'

const click = { isTrusted: true, detail: 1 }
const agent = { identity: 'agent', isAgent: true, attributes: {} }
const proxy = { identity: 'video', isAgent: true, attributes: { 'lk.publish_on_behalf': 'agent' } }
const roomEvents = [
  'SignalConnected', 'ParticipantConnected',
  'TrackSubscribed', 'TrackUnsubscribed', 'TrackMuted', 'TrackUnmuted', 'ActiveSpeakersChanged',
  'AudioPlaybackStatusChanged', 'ParticipantDisconnected', 'Disconnected', 'Reconnecting', 'SignalReconnecting',
]

function media() {
  return {
    readyState: 0, paused: true, muted: false,
    play() { this.paused = false; this.readyState = 4; this.onplaying?.() },
    pause() { this.paused = true; this.onpause?.() },
    remove() { this.removed = true },
  }
}

function track(kind) {
  return {
    kind, stopped: false,
    attach(element) { this.element = element },
    detach(element) { assert.equal(this.element, element); this.detached = true },
    stop() { this.stopped = true },
  }
}

function fixture(query = 'grumple=1', dev = false) {
  const f = {
    rooms: [], requests: [], imports: 0, grants: [], sent: [], volume: [1], time: 0,
    win: new EventTarget(), page: new EventTarget(), video: media(),
    response: { ok: true, json: async () => ({ url: 'wss://example.invalid', token: 'fake' }) },
  }
  f.page.createElement = media
  f.page.body = { append() {} }
  f.win.setTimeout = (fn, delay) => (f.timer = { at: f.time + delay, fn })
  f.win.clearTimeout = timer => { if (f.timer === timer) f.timer = null }
  f.advance = ms => {
    f.time += ms
    if (f.timer?.at <= f.time) f.timer.fn()
  }
  class Room extends EventEmitter {
    constructor(options) {
      super()
      f.rooms.push(this)
      f.room = this
      this.options = options
      this.disconnections = 0
      this.canPlaybackAudio = true
      this.remoteParticipants = new Map([[proxy.identity, proxy]])
      this.localParticipant = {
        publishTrack: async (track, options) => {
          f.published = { track, options }
          await f.publishing
        },
        unpublishTrack: async track => { f.unpublished = track },
        publishData: async (bytes, options) => {
          f.sent.push({ bytes, options, payload: JSON.parse(new TextDecoder().decode(bytes)) })
        },
      }
    }
    async connect(_url, _grant, options) {
      this.connectOptions = options
      await f.connection
      this.connected = true
    }
    async disconnect() { this.connected = false; this.disconnections++ }
    async startAudio() {
      if (f.blocked) throw new Error()
      this.canPlaybackAudio = true
      this.emit('AudioPlaybackStatusChanged')
    }
  }
  const sdk = {
    Room, RoomEvent: Object.fromEntries(roomEvents.map(name => [name, name])),
    ConnectionErrorReason: { 0: 'NotAllowed' },
    Track: { Source: { Microphone: 'microphone' } },
    setLogLevel: value => { f.level = value },
    isBrowserSupported: () => !f.unsupported,
  }
  f.win.navigator = { mediaDevices: { async getUserMedia(options) {
    f.grants.push(options)
    if (f.denied) throw new Error()
    const local = await (f.permission ?? track('audio'))
    return { getAudioTracks: () => [local] }
  } } }
  f.narrator = createNarrator(new URLSearchParams(query), {
    setMusicScale: scale => f.volume.push(scale),
  }, {
    dev, page: f.page, win: f.win, now: () => f.time,
    load: async () => { f.imports++; await f.loading; return sdk },
    request: async (path, options) => {
      f.requests.push({ path, ...options })
      if (f.offline) throw new Error('private network detail')
      return f.response
    },
    panel(preview, actions) {
      f.preview = preview
      f.actions = actions
      return {
        video: f.video,
        show(session, reason) { f.state = session; f.reason = reason },
        remove() { f.removed = true },
      }
    },
  })
  f.join = () => {
    f.room.remoteParticipants.set(agent.identity, agent)
    f.room.emit('ParticipantConnected', agent)
  }
  f.subscribe = (kind, play = true) => {
    const remote = track(kind)
    f.room.emit('TrackSubscribed', remote)
    if (play) remote.element.play()
    return remote
  }
  f.live = async () => {
    await f.actions.start(click)
    f.join()
    f.picture = f.subscribe('video')
    f.voice = f.subscribe('audio')
  }
  f.talk = () => f.room.emit('ActiveSpeakersChanged', [proxy])
  return f
}

test('no opt-in, ambiguous opt-in, production preview and excluded modes stay inert', () => {
  for (const q of ['', 'grumple=0', 'grumple=preview', 'grumple=1&grumple=preview',
    ...['view', 'capture', 'review', 'review=npc', 'compare', 'comparison', 'render-test',
      'render-test=compare', 'quality=baseline'].map(key => 'grumple=1&' + key)]) {
    const f = fixture(q)
    assert.equal(f.narrator, null, q)
    assert.equal(f.actions, undefined)
    assert.equal(f.imports + f.requests.length, 0)
  }
})

test('development preview cannot import, request, or open a mic', async () => {
  const f = fixture('grumple=preview', true)
  assert.equal(f.preview, true)
  await f.actions.start(click)
  await f.actions.mic(click)
  assert.equal(f.imports + f.requests.length + f.grants.length, 0)
})

test('only a visible trusted click can start, double clicks allocate one room', async () => {
  const f = fixture()
  await f.actions.start({ isTrusted: false })
  f.page.hidden = true
  await f.actions.start(click)
  assert.equal(f.imports + f.requests.length, 0)
  f.page.hidden = false
  await Promise.all([f.actions.start(click), f.actions.start(click)])
  assert.equal(f.imports, 1)
  assert.equal(f.level, 'silent')
  assert.equal(f.requests.length, 1)
  assert.equal(f.requests[0].method, 'POST')
  assert.equal(f.requests[0].path, '/api/livekit-token?level=world63')
  assert.equal(f.rooms.length, 1)
  assert.equal(f.room.options.reconnectPolicy.nextRetryDelayInMs(), null)
  assert.equal(f.room.connectOptions.maxRetries, 0)
  await f.actions.mic(click)
  assert.equal(f.grants.length, 0)
})

for (const phase of ['loading', 'response', 'connection']) {
  test('Stop during ' + phase + ' invalidates late work without affecting a fresh start', async () => {
    const f = fixture()
    const gate = Promise.withResolvers()
    const initial = f[phase]
    f[phase] = gate.promise
    const pending = f.actions.start(click)
    await setImmediate()
    f.actions.stop()
    const old = f.room
    assert.equal(f.reason, 'Stopped')
    assert.equal(f.volume.at(-1), 1)
    if (f.requests.length) assert.equal(f.requests[0].signal.aborted, true)
    f[phase] = initial
    await f.live()
    gate.resolve(initial)
    await pending
    if (old) assert.equal(old.connected, false)
    assert.equal(f.rooms.length, phase === 'connection' ? 2 : 1)
    assert.equal(f.requests.length, phase === 'loading' ? 1 : 2)
    assert.equal(f.state.status, 'Live')
    assert.equal(f.room.connected, true)
    f.actions.stop()
  })
}

test('video must play within 60 seconds, even with a subscribed track', async () => {
  const f = fixture()
  await f.actions.start(click)
  const video = f.subscribe('video', false)
  f.subscribe('audio')
  f.talk()
  f.advance(59999)
  assert.equal(f.room.connected, true)
  f.advance(1)
  assert.equal(f.reason, 'Video did not play within 60s')
  assert.equal(video.stopped, true)
  assert.equal(f.volume.at(-1), 1)
  assert.equal(f.room.connected, false)
  f.advance(300000)
  assert.equal(f.requests.length, 1)
})

test('early video before connect resolves cancels the timeout', async () => {
  const f = fixture()
  const gate = Promise.withResolvers()
  f.connection = gate.promise
  const start = f.actions.start(click)
  await setImmediate()
  f.subscribe('video')
  gate.resolve()
  await start
  f.advance(270000)
  assert.equal(f.state.status, 'Live')
  assert.equal(f.requests.length, 1)
})

test('client and token failures are distinct and never initiate a room', async () => {
  for (const [setup, reason] of [
    [{ loading: Promise.reject(new Error('private loader detail')) }, 'LiveKit client failed to load'],
    [{ unsupported: true }, 'WebRTC unavailable in this browser'],
    [{ offline: true }, 'Token service unreachable'],
    [{ response: { ok: false, status: 503 } }, 'LiveKit settings unavailable (HTTP 503)'],
    [{ response: { ok: false, status: 404 } }, 'Token service missing (HTTP 404)'],
    [{ response: { ok: false, status: 400 } }, 'Level request rejected (HTTP 400)'],
    [{ response: { ok: false, status: 500 } }, 'Token request failed (HTTP 500)'],
    [{ response: { ok: false, status: 'private detail' } }, 'Token request failed'],
    [{ response: { ok: true, json: async () => { throw new Error('private HTML') } } }, 'Invalid token service response'],
    [{ response: { ok: true, json: async () => ({}) } }, 'Invalid token service response'],
    [{ response: { ok: true, json: async () => ({ url: 'bad', token: 'fake' }) } }, 'Invalid room server address'],
  ]) {
    const f = fixture()
    Object.assign(f, setup)
    await f.actions.start(click)
    f.advance(300000)
    assert.equal(f.reason, reason)
    assert.equal(f.volume.at(-1), 1)
    assert.equal(f.rooms.length, 0)
    assert.equal(f.requests.length, f.unsupported || f.loading ? 0 : 1)
    assert.equal(f.timer, null)
  }
})

test('join rejection survives an earlier disconnect without exposing SDK error data', async t => {
  const output = t.mock.method(console, 'log', () => {})
  for (const [reasonName, status, expected] of [
    ['NotAllowed', 401, 'Room access denied (HTTP 401)'],
    ['WebSocket', 1006, 'Room WebSocket failed'],
    ['ServerUnreachable', undefined, 'Room server unreachable'],
    ['Timeout', undefined, 'Room join timed out'],
    ['private detail', 'private detail', 'Room join failed'],
  ]) {
    const f = fixture('grumple=1', true)
    const gate = Promise.withResolvers()
    f.connection = gate.promise
    const start = f.actions.start(click)
    await setImmediate()
    f.room.emit('Disconnected')
    // The SDK wraps signal failures and copies the numeric reason and HTTP
    // status onto the wrapper, leaving its original reasonName in place.
    const code = reasonName === 'NotAllowed' ? { reason: 0, reasonName: 'ServerUnreachable' } : { reasonName }
    gate.reject(Object.assign(new Error('private detail'), { ...code, status, context: 'private detail' }))
    await start
    f.advance(300000)
    assert.equal(f.reason, expected)
    assert.equal(f.volume.at(-1), 1)
    assert.equal(f.requests.length, 1)
    assert.equal(f.timer, null)
  }
  assert.doesNotMatch(JSON.stringify(output.mock.calls.map(call => call.arguments)), /private|example\.invalid|fake/)
})

test('the deadline distinguishes waiting for media, agent arrival and video', async () => {
  const f = fixture()
  const gate = Promise.withResolvers()
  f.connection = gate.promise
  const start = f.actions.start(click)
  await setImmediate()
  f.room.emit('SignalConnected')
  assert.equal(f.state.status, 'Connecting media…')
  f.advance(60000)
  assert.equal(f.reason, 'Media connection timed out')
  gate.resolve()
  await start
  assert.equal(f.room.connected, false)
  await f.actions.start(click)
  assert.equal(f.state.status, 'Waiting for agent…')
  f.advance(60000)
  assert.equal(f.reason, 'No agent joined within 60s')
  await f.actions.start(click)
  f.join()
  assert.equal(f.state.status, 'Waiting for video…')
  f.advance(60000)
  assert.equal(f.reason, 'Agent joined but no video within 60s')
})

for (const [reason, finish] of Object.entries({
  'Stopped': f => f.actions.stop(),
  'Grumple left': f => f.room.emit('ParticipantDisconnected', agent),
  'Tab hidden': f => { f.page.hidden = true; f.page.dispatchEvent(new Event('visibilitychange')) },
  'Page closed': f => f.win.dispatchEvent(new Event('pagehide')),
  'Reloaded': f => f.narrator.dispose(),
  'Session ended': f => { f.advance(270000); f.room.emit('Disconnected') },
  'Connection lost': f => f.room.emit('Reconnecting'),
  'Video ended': f => f.room.emit('TrackUnsubscribed', f.picture),
})) {
  test(reason + ' releases media and restores music without renewal', async () => {
    const f = fixture()
    await f.live()
    await f.actions.mic(click)
    f.talk()
    assert.equal(f.volume.at(-1), .25)
    finish(f)
    assert.equal(f.state, null)
    assert.equal(f.reason, reason)
    assert.equal(f.room.connected, false)
    assert.equal(f.room.eventNames().length, 0)
    assert.equal(f.published.track.stopped, true)
    assert.equal(f.unpublished, f.published.track)
    for (const t of [f.picture, f.voice]) {
      assert(t.stopped && t.detached && t.element.paused)
    }
    assert(f.voice.element.removed)
    f.talk()
    f.advance(300000)
    assert.equal(f.volume.at(-1), 1)
    assert.equal(f.requests.length, 1)
  })
}

test('blocked playback can be retried and only playable remote speech ducks music', async () => {
  const f = fixture()
  await f.live()
  f.room.canPlaybackAudio = false
  f.room.emit('AudioPlaybackStatusChanged')
  f.talk()
  f.blocked = true
  await f.actions.enableSound(click)
  assert(f.state.blocked)
  assert.equal(f.volume.at(-1), 1)
  f.blocked = false
  await f.actions.enableSound(click)
  assert(!f.state.blocked)
  assert.equal(f.volume.at(-1), .25)
  f.voice.element.pause()
  assert.equal(f.volume.at(-1), 1)
  f.voice.element.play()
  assert.equal(f.volume.at(-1), .25)
  f.room.emit('ActiveSpeakersChanged', [f.room.localParticipant])
  assert.equal(f.volume.at(-1), 1)
  f.talk()
  f.room.emit('TrackUnsubscribed', f.voice)
  assert.equal(f.volume.at(-1), 1)
})

test('mic is opt-in, retryable, constrained and physically stops when switched off', async () => {
  const f = fixture()
  await f.live()
  await f.actions.mic({ isTrusted: false })
  assert.equal(f.grants.length, 0)
  f.denied = true
  await f.actions.mic(click)
  assert.equal(f.state.mic, 'blocked')
  f.denied = false
  await Promise.all([f.actions.mic(click), f.actions.mic(click)])
  assert.equal(f.state.mic, 'on')
  assert.equal(f.grants.length, 2)
  assert.deepEqual(f.grants[1], {
    audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }, video: false,
  })
  assert.equal(f.published.options.source, 'microphone')
  assert.deepEqual(f.volume, [1])
  await f.actions.mic(click)
  assert.equal(f.state.mic, 'off')
  assert(f.published.track.stopped)
  assert.equal(f.unpublished, f.published.track)
})

test('a lost device or refused publication requires another Mic click', async () => {
  const f = fixture()
  await f.live()
  await f.actions.mic(click)
  f.published.track.onended()
  assert.equal(f.state.mic, 'blocked')
  assert(f.published.track.stopped)
  assert.equal(f.grants.length, 1)
  f.publishing = Promise.reject(new Error())
  await f.actions.mic(click)
  assert(f.published.track.stopped)
  assert.equal(f.state.mic, 'blocked')
  assert.equal(f.grants.length, 2)
})

test('late mic permission and in-flight publication cannot survive Stop', async () => {
  for (const phase of ['permission', 'publishing']) {
    const f = fixture()
    await f.live()
    const gate = Promise.withResolvers()
    f[phase] = gate.promise
    const enable = f.actions.mic(click)
    await setImmediate()
    f.actions.stop()
    const local = track('audio')
    gate.resolve(local)
    await enable
    assert.equal(f.state, null)
    if (phase === 'permission') {
      assert(local.stopped)
      assert.equal(f.published, undefined)
    } else assert(f.published.track.stopped)
  }
})

function game(f, enemies = []) {
  const start = new Vector3()
  const surfaces = [0, 1, 2, 59, 60].map((island, i) => ({
    ...rectangle(new Vector3(i * 10, 0, 0), 8, 8), island,
  }))
  const narrate = f.narrator?.event
  const player = createPlayer(surfaces, start, narrate ?? (() => {}))
  const hoppers = enemies.map(([name, x, z, state = 'patrol']) => {
    const actor = new Group()
    actor.position.set(x, 0, z)
    return { actor, state, path: name === 'tiny' ? undefined : { name, height: .6, island: 0 },
      impact() { this.state = 'recoil' } }
  })
  const patrols = { walkers: [], hoppers, update() {} }
  const counter = { count: 0, collect() {}, reset() { this.count = 0 } }
  const star = new Vector3(32, 1, 0)
  const run = createRun({ player, patrols, surfaces, counter, star, narrate, emit() {} })
  const advance = gameClock(run)
  function frame(input = {}) {
    f.advance(tick * 1000)
    advance(tick, input)
  }
  function wait(seconds) {
    for (let i = 0; i < seconds / tick; i++) frame()
  }
  function land(x, y = 0) {
    player.position.set(x, y, 0)
    player.velocity.set(0, 0, 0)
    frame()
  }
  function fall() { land(-10, -6) }
  function spin() { frame({ attack: true }); wait(1) }
  return { run, player, hoppers, counter, frame, wait, land, fall, spin }
}

function messages(f, expected) {
  assert.deepEqual(f.sent.map(item => item.payload), expected)
  for (const { bytes, options, payload } of f.sent) {
    assert.notEqual(payload.t, 'death')
    assert(bytes.byteLength <= 512)
    assert.deepEqual(options, { topic: 'heckle.event', reliable: true, destinationIdentities: [agent.identity] })
  }
}

test('fall cost is known at respawn and counts distinguish islands within one area', async () => {
  const f = fixture()
  await f.live()
  const { land, fall, player, wait } = game(f)
  land(10)
  fall()
  assert.equal(player.island, 1)
  assert.equal(player.position.x, 10)
  fall()
  wait(2)
  land(20)
  fall()
  messages(f, [
    { t: 'fall', run: 1, at: 'Summit stairs', lost: 1, hearts: 4, n: 1, here: 1 },
    { t: 'fall', run: 1, at: 'Summit stairs', lost: 0, hearts: 4, n: 2, here: 2 },
    { t: 'fall', run: 1, at: 'Summit stairs', lost: 1, hearts: 3, n: 3, here: 1 },
  ])
})

test('a roll pays for the knock-off even after protection expires, but not another fall', async () => {
  const f = fixture()
  await f.live()
  const { run, frame, land, wait, fall } = game(f, [['puffball', .4, 0, 'roll']])
  run.time = combat.calm
  frame({ pressed: true })
  land(-10, 45)
  wait(2.2)
  fall()
  messages(f, [
    { t: 'hit', run: 1, by: 'puffball', hearts: 4 },
    { t: 'fall', run: 1, at: 'Start lawn', lost: 0, hearts: 4, n: 1, here: 1, by: 'puffball' },
    { t: 'fall', run: 1, at: 'Start lawn', lost: 0, hearts: 4, n: 2, here: 2 },
  ])
})

test('a fatal hit sends only the loss with the run totals', async () => {
  const f = fixture()
  await f.live()
  const { run, counter, frame, wait } = game(f, [['puffball', .4, 0, 'roll']])
  Object.assign(run, { hearts: 1, time: 41.9, beaten: 3 })
  counter.count = 12
  frame()
  assert.equal(run.phase, 'lost')
  wait(1)
  messages(f, [{ t: 'out_of_hearts', run: 1, cause: 'hit', by: 'puffball', secs: 41, coins: 12, beaten: 3 }])
})

test('a grounded recovery clears the enemy attribution before protection ends', async () => {
  const f = fixture()
  await f.live()
  const { run, frame, wait, fall } = game(f, [['puffball', .4, 0, 'roll']])
  run.time = combat.calm
  frame()
  wait(.6)
  fall()
  messages(f, [
    { t: 'hit', run: 1, by: 'puffball', hearts: 4 },
    { t: 'fall', run: 1, at: 'Start lawn', lost: 0, hearts: 4, n: 1, here: 1 },
  ])
})

test('two stomps report both hits on a cube', async () => {
  const f = fixture()
  await f.live()
  const { player, frame, wait } = game(f, [['grumpy_cube', 0, 0]])
  function stomp() {
    player.position.set(0, .61, 0)
    player.velocity.y = -5
    frame()
  }
  stomp()
  player.position.x = 3
  wait(.7)
  stomp()
  messages(f, [
    { t: 'stomp', run: 1, on: 'grumpy cube', beaten: false },
    { t: 'stomp', run: 1, on: 'grumpy cube', beaten: true },
  ])
})

test('successive tail spins report a hit, a defeat, then nothing for a miss', async () => {
  const f = fixture()
  await f.live()
  const { spin } = game(f, [['angry_dumpling_sa', 0, -.8]])
  spin()
  spin()
  spin()
  messages(f, [
    { t: 'tail', run: 1, on: 'angry dumpling', beaten: false },
    { t: 'tail', run: 1, on: 'angry dumpling', beaten: true },
  ])
})

test('one sweep prefers a later defeat across ticks and reports only one enemy', async () => {
  const f = fixture()
  await f.live()
  const { frame, wait, hoppers, run } = game(f, [
    ['grumpy_cube', 0, .8], ['tiny', 0, -.8], ['angry_dumpling_sa', -.8, 0],
  ])
  frame({ attack: true })
  wait(.12)
  assert.deepEqual(hoppers.map(n => n.hp), [1, 1, 2])
  wait(1)
  assert.deepEqual(hoppers.map(n => n.hp), [1, 0, 1])
  assert.equal(run.beaten, 1)
  messages(f, [{ t: 'tail', run: 1, on: 'tiny troublemaker', beaten: true }])
})

test('an interrupted tail sweep still reports its landed strike before damage', async () => {
  const f = fixture()
  await f.live()
  const { run, frame, wait, hoppers } = game(f, [['grumpy_cube', 0, .8], ['puffball', 3, 0]])
  run.time = combat.calm
  frame({ attack: true })
  wait(.12)
  hoppers[1].actor.position.x = .4
  hoppers[1].state = 'roll'
  wait(1)
  messages(f, [
    { t: 'tail', run: 1, on: 'grumpy cube', beaten: false },
    { t: 'hit', run: 1, by: 'puffball', hearts: 4 },
  ])
})

test('loss and Play again reset counts and fort without interrupting speech across three runs', async () => {
  const f = fixture()
  await f.live()
  f.talk()
  const { run, counter, land, fall, wait, frame } = game(f)
  const fort = { t: 'checkpoint', name: 'fort' }
  const firstFall = run => ({ t: 'fall', run, at: 'Start lawn', lost: 1, hearts: 4, n: 1, here: 1 })
  fall()
  land(30)
  land(40)
  wait(2)
  Object.assign(run, { time: 41.5, hearts: 1, beaten: 3 })
  counter.count = 12
  fall()
  assert.equal(run.phase, 'lost')
  wait(1.64)
  assert.equal(run.phase, 'lost')
  wait(.03)
  assert.equal(run.phase, 'playing')
  fall()
  Object.assign(run, { time: 62.7, hearts: 2, beaten: 4 })
  counter.count = 18
  land(32)
  assert.equal(run.phase, 'won')
  const throughWin = [
    firstFall(1), fort,
    { t: 'out_of_hearts', run: 1, cause: 'fall', at: 'The fort', secs: 41, coins: 12, beaten: 3 },
    { t: 'run', run: 2 }, firstFall(2), fort,
    { t: 'star', run: 2, secs: 62, hearts: 2, coins: 18, beaten: 4 },
  ]
  messages(f, throughWin)
  wait(3)
  assert.equal(run.phase, 'results')
  frame({ replay: true })
  fall()
  land(30)
  land(40)
  messages(f, [...throughWin, { t: 'run', run: 3 }, firstFall(3), fort])
  assert.equal(f.requests.length, 1)
  assert.equal(f.room.disconnections, 0)
  assert.equal(f.voice.element.paused, false)
  assert.deepEqual(f.volume, [1, .25])
})

test('Start mid-run and Stop then Start renumber sessions without losing gameplay counts', async () => {
  const f = fixture()
  const { run, fall, land } = game(f)
  run.reset()
  fall()
  assert.equal(f.imports + f.requests.length, 0)
  await f.live()
  fall()
  land(30)
  run.reset()
  f.actions.stop()
  fall()
  await f.live()
  fall()
  land(30)
  const second = { t: 'fall', run: 1, at: 'Start lawn', lost: 0, hearts: 4, n: 2, here: 2 }
  const fort = { t: 'checkpoint', name: 'fort' }
  messages(f, [second, fort, { t: 'run', run: 2 }, second, fort])
})

test('coin healing on the winning tick appears only in the star totals', async () => {
  const f = fixture()
  await f.live()
  const { run, counter, land } = game(f)
  run.hearts = 3
  counter.count = 9
  counter.collect = () => { counter.count++; return true }
  land(32)
  messages(f, [
    { t: 'checkpoint', name: 'fort' },
    { t: 'star', run: 1, secs: 0, hearts: 4, coins: 10, beaten: 0 },
  ])
})

test('a proxy alone receives nothing and joining never replays earlier events or strikes', async () => {
  const f = fixture()
  const { run, frame, wait, fall, land } = game(f, [['tiny', 0, .8]])
  const start = f.actions.start(click)
  run.reset()
  await start
  frame({ attack: true })
  wait(.12)
  assert.equal(run.beaten, 1)
  f.join()
  wait(1)
  messages(f, [])
  fall()
  messages(f, [{ t: 'fall', run: 2, at: 'Start lawn', lost: 1, hearts: 4, n: 1, here: 1 }])
  f.actions.stop()
  await f.actions.start(click)
  land(30)
  fall()
  f.join()
  land(40)
  assert.equal(f.sent.length, 1)
})

test('failed sends cannot interrupt gameplay, delay a new event or retry old data', async () => {
  const f = fixture()
  await f.live()
  const { fall, run } = game(f)
  const local = f.room.localParticipant
  const publish = local.publishData
  local.publishData = () => { throw new Error() }
  fall()
  local.publishData = () => Promise.reject(new Error())
  fall()
  local.publishData = () => new Promise(() => {})
  fall()
  local.publishData = publish
  fall()
  await setImmediate()
  assert.equal(run.hearts, 4)
  messages(f, [{ t: 'fall', run: 1, at: 'Start lawn', lost: 0, hearts: 4, n: 4, here: 4 }])
})

test('the same fall, fort, win and replay run with narration switched off', () => {
  const f = fixture('')
  const { fall, land, run, wait, frame } = game(f)
  fall()
  assert.equal(run.hearts, 4)
  land(32)
  assert.equal(run.phase, 'won')
  wait(2)
  frame({ replay: true })
  assert.equal(run.phase, 'playing')
  assert.equal(run.hearts, 5)
  assert.equal(f.imports + f.requests.length + f.rooms.length, 0)
  messages(f, [])
})

test('only resolved events go on the wire', async () => {
  const f = fixture()
  await f.live()
  for (const name of ['death', 'respawn', 'coin', 'restore', 'gate-open', 'spring', 'jump', 'double-jump',
    'swish', 'tail-ready', 'enemy-beaten', 'out-of-hearts', 'lost']) f.narrator.event(name, new Vector3())
  messages(f, [])
})

test('the World 63 guide addresses the player directly without supplying the character’s name', () => {
  const guide = guideForQuery('?level=world63')
  assert.doesNotMatch(guide, /\bRusty\b/i)
  assert.match(guide, /\bplayer as “you”/i)
})

test('server selects only fixed guides, keeps the old default and rejects unknown levels', async () => {
  assert.equal(guideForQuery(''), getLevelGuide())
  assert.equal(guideForQuery('?guide=anything'), getLevelGuide())
  for (const q of ['level=', 'level=unknown', 'level=world63&level=unknown', 'level=__proto__']) {
    assert.equal(guideForQuery('?' + q), null)
  }
  const guide = guideForQuery('?level=world63')
  assert(guide.length < 3500)
  assert.equal(guideForQuery('?level=world63&guide=anything'), guide)
  const f = fixture()
  await f.live()
  for (const island of [0, 1, 11, 45, 51, 55, 60, 66]) {
    f.narrator.event('fall', { player: { island }, hearts: 4 }, { lost: 0, knocked: false })
    assert(guide.includes(f.sent.at(-1).payload.at + ' —'))
  }
  assert.equal(new Set(f.sent.map(item => item.payload.at)).size, 8)
})
