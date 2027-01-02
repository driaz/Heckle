// Island numbers are the controller's last grounded checkpoint. A floating
// block or a rope bridge must not advance the checkpoint mid-crossing.
function area(island) {
  if (island === 0) return 'Start lawn'
  if ([1, 2, 3, 15, 16, 17, 18].includes(island)) return 'Summit stairs'
  if ([8, 9, 10, 11, 12, 13, 14, 19, 20].includes(island)) return 'Flag terrace'
  if ([45, 46].includes(island)) return 'Bridge islands'
  if ([50, 51, 52, 53, 67, 68, 72].includes(island)) return 'Plaza'
  if ([54, 55, 56, 57, 58, 69, 70, 71].includes(island)) return 'Upper walk'
  if ([59, 60, 61].includes(island)) return 'The fort'
  return 'Coin islands'
}

const enemyNames = {
  tiny: 'tiny troublemaker', angry_dumpling_sa: 'angry dumpling',
  grumpy_cube: 'grumpy cube', puffball: 'puffball',
}

function totals(game) {
  return { secs: Math.floor(game.time), coins: game.counter.count, beaten: game.beaten }
}

// Counts belong to the game even when Start is clicked partway through.
// Run numbers and any unfinished sweep belong to the current session.
function runEvents(send, dev) {
  const fallsByIsland = new Map()
  let falls = 0, lastHit, reached = false, ended = false
  return (session, name, game, detail) => {
    if (name === 'reset') {
      fallsByIsland.clear()
      falls = 0
      lastHit = undefined
      reached = ended = false
      if (session) {
        session.tail = null
        send({ t: 'run', run: ++session.run })
      }
      return
    }
    if (ended) return
    const run = session?.run
    if (name === 'death') {
      // The controller has not yet resolved damage. Keep its diagnostic local.
      if (dev) console.log('[World 63]', name, game.toArray())
    } else if (name === 'reached-the-fort' && !reached) {
      reached = true
      send({ t: 'checkpoint', name: 'fort' })
    } else if (name === 'fall') {
      const { island } = game.player
      const at = area(island)
      const here = (fallsByIsland.get(island) ?? 0) + 1
      fallsByIsland.set(island, here)
      falls++
      if (!game.hearts) {
        ended = true
        send({ t: 'out_of_hearts', run, cause: 'fall', at, ...totals(game) })
      } else {
        const payload = { t: 'fall', run, at, lost: detail.lost, hearts: game.hearts, n: falls, here }
        if (detail.knocked) payload.by = lastHit
        send(payload)
      }
    } else if (name === 'hit') {
      lastHit = enemyNames[detail]
      if (!game.hearts) {
        ended = true
        send({ t: 'out_of_hearts', run, cause: 'hit', by: lastHit, ...totals(game) })
      } else send({ t: 'hit', run, by: lastHit, hearts: game.hearts })
    } else if (name === 'stomp' || name === 'tail') {
      const strike = { t: name, run, on: enemyNames[detail.kind], beaten: detail.npc.defeated }
      if (name === 'stomp') return send(strike)
      // A later contact in this sweep may beat an enemy. Never save a
      // contact that happened before the agent joined.
      if (recipient(session) && (!session.tail || strike.beaten)) session.tail = strike
    } else if (name === 'tail-end' && session?.tail) {
      const strike = session.tail
      session.tail = null
      send(strike)
    } else if (name === 'star') {
      ended = true
      send({ t: 'star', run, secs: Math.floor(game.time), hearts: game.hearts,
        coins: game.counter.count, beaten: game.beaten })
    }
  }
}

function recipient(session) {
  if (session?.connected) return [...session.room.remoteParticipants.values()].find(isAgent)
}

function isAgent(participant) {
  return participant.isAgent && !participant.attributes?.['lk.publish_on_behalf']
}

// Only display our own labels and validated status codes. SDK messages,
// response bodies and error context can contain credentials or room details.
function httpStatus(status) {
  return Number.isInteger(status) && status >= 400 && status <= 599 ? ' (HTTP ' + status + ')' : ''
}

function tokenFailure(status) {
  const suffix = httpStatus(status)
  if (status === 503) return 'LiveKit settings unavailable' + suffix
  if (status === 404 || status === 405) return 'Token service missing' + suffix
  if (status === 400) return 'Level request rejected' + suffix
  return 'Token request failed' + suffix
}

function joinFailure(error, session) {
  const suffix = httpStatus(error?.status)
  // A wrapped signal error can retain the wrapper's original reasonName.
  const reason = session.sdk.ConnectionErrorReason[error?.reason] ?? error?.reasonName
  switch (reason) {
    case 'NotAllowed': return 'Room access denied' + suffix
    case 'WebSocket': return 'Room WebSocket failed' + suffix
    case 'ServerUnreachable': return 'Room server unreachable' + suffix
    case 'ServiceNotFound': return 'Room service unavailable' + suffix
    case 'Timeout': return session.signalled ? 'Media connection timed out' : 'Room join timed out'
    case 'LeaveRequest': return 'Room closed during join'
    default: return session.signalled ? 'Media connection failed' : 'Room join failed' + suffix
  }
}

function timeoutReason(session) {
  if (!session.sdk) return 'Client load timed out'
  if (!session.room) return 'Token request timed out'
  if (!session.connected) return joinFailure({ reasonName: 'Timeout' }, session)
  if ([...session.tracks.keys()].some(track => track.kind === 'video')) return 'Video did not play within 60s'
  if (![...session.room.remoteParticipants.values()].some(isAgent)) return 'No agent joined within 60s'
  return 'Agent joined but no video within 60s'
}

const excluded = ['view', 'capture', 'review', 'compare', 'comparison', 'render-test']

export function createNarrator(query, audio, {
  dev = import.meta.env?.DEV, page = document, win = window,
  load = () => import('livekit-client'), request = fetch,
  now = () => performance.now(), panel = createPanel,
} = {}) {
  const mode = query.get('grumple')
  const preview = dev && mode === 'preview'
  if (query.getAll('grumple').length !== 1 || excluded.some(key => query.has(key))) return null
  if (!preview && (mode !== '1' || query.get('quality') === 'baseline')) return null
  const log = (...args) => { if (dev) console.log('[Grumple]', ...args) }
  const ui = panel(preview, { start, stop: () => end(current, 'Stopped'), mic, enableSound })
  let current = null, disposed = false

  function show(session, status) {
    if (status) {
      session.status = status
      log(status)
    }
    ui.show(session)
  }

  function duck(session) {
    const audible = !session.blocked && session.speaking &&
      [...session.tracks].some(([track, element]) => track.kind === 'audio' &&
        !track.isMuted && !element.paused && !element.muted && element.readyState >= 2)
    if (session.audible === audible) return
    session.audible = audible
    audio.setMusicScale(audible ? .25 : 1)
    log(audible ? 'Audible' : 'Quiet', now())
  }

  function detach(session, track) {
    const element = session.tracks.get(track)
    if (!element) return
    session.tracks.delete(track)
    element.onplaying = element.onpause = element.onwaiting = null
    element.pause()
    track.detach(element)
    track.stop()
    element.srcObject = null
    if (track.kind === 'audio') element.remove()
  }

  function subscribe(session, track) {
    if (session.tracks.has(track)) return
    const video = track.kind === 'video'
    const element = video ? ui.video : page.createElement('audio')
    if (!video) page.body.append(element)
    session.tracks.set(track, element)
    if (video) {
      element.hidden = false
      element.onplaying = () => {
        if (current !== session || !session.tracks.has(track)) return
        win.clearTimeout(session.timeout)
        session.video = true
        if (session.connected) show(session, 'Live')
      }
    } else {
      element.onplaying = element.onpause = element.onwaiting = () => {
        if (current === session) duck(session)
      }
    }
    track.attach(element)
  }

  function listen(session) {
    const { room, sdk: { RoomEvent: events } } = session
    function on(event, handler) {
      const listener = (...args) => { if (current === session) handler(...args) }
      room.on(event, listener)
      session.off.push(() => room.off(event, listener))
    }
    on(events.TrackSubscribed, track => subscribe(session, track))
    on(events.TrackUnsubscribed, track => {
      detach(session, track)
      if (track.kind === 'video') end(session, 'Video ended')
      else duck(session)
    })
    on(events.ActiveSpeakersChanged, speakers => {
      session.speaking = speakers.some(person => person !== room.localParticipant)
      duck(session)
    })
    on(events.TrackMuted, () => duck(session))
    on(events.TrackUnmuted, () => duck(session))
    on(events.AudioPlaybackStatusChanged, () => {
      session.blocked = !room.canPlaybackAudio
      duck(session)
      show(session)
    })
    on(events.ParticipantDisconnected, participant => {
      if (isAgent(participant)) end(session, 'Grumple left')
    })
    on(events.SignalConnected, () => {
      session.signalled = true
      if (!session.connected) show(session, 'Connecting media…')
    })
    on(events.ParticipantConnected, participant => {
      if (isAgent(participant) && session.connected && !session.video) show(session, 'Waiting for video…')
    })
    on(events.Disconnected, () => {
      if (session.connected) return end(session, 'Session ended')
      // During a failed join LiveKit emits Disconnected before rejecting
      // connect(). Let that rejection supply the more specific reason.
      session.disconnected = true
      session.disconnectTimer = win.setTimeout(() => end(session, 'Room closed during join'), 0)
    })
    on(events.Reconnecting, () => end(session, 'Connection lost'))
    on(events.SignalReconnecting, () => end(session, 'Connection lost'))
  }

  async function start(click) {
    if (!click.isTrusted || click.detail > 1 || preview || disposed || current || page.hidden) return
    const session = current = {
      run: 1, abort: new AbortController(), tracks: new Map(), off: [], mic: 'off',
      connected: false, video: false, audible: false, speaking: false, blocked: false,
    }
    show(session, 'Loading client…')
    session.timeout = win.setTimeout(() => end(session, timeoutReason(session)), 60000)
    let failure = 'LiveKit client failed to load'
    try {
      const sdk = await load()
      if (current !== session) return
      sdk.setLogLevel('silent')
      if (!sdk.isBrowserSupported()) return end(session, 'WebRTC unavailable in this browser')
      session.sdk = sdk
      show(session, 'Requesting token…')
      failure = 'Token service unreachable'
      const response = await request('/api/livekit-token?level=world63', {
        method: 'POST', signal: session.abort.signal,
      })
      if (current !== session) return
      if (!response.ok) return end(session, tokenFailure(response.status))
      failure = 'Invalid token service response'
      const { url, token } = await response.json()
      if (current !== session) return
      if (typeof token !== 'string' || !token.trim() || typeof url !== 'string') return end(session, failure)
      failure = 'Invalid room server address'
      if (!['ws:', 'wss:', 'http:', 'https:'].includes(new URL(url).protocol)) return end(session, failure)
      show(session, 'Joining room…')
      failure = 'Room setup failed'
      const room = session.room = new sdk.Room({
        reconnectPolicy: { nextRetryDelayInMs: () => null },
      })
      listen(session)
      failure = null
      await room.connect(url, token, { maxRetries: 0 })
      // A pending connect may finish even after disconnect was requested.
      if (current !== session) return void room.disconnect().catch(() => {})
      if (session.disconnected) return end(session, 'Room closed during join')
      session.connected = true
      const joined = [...room.remoteParticipants.values()].some(isAgent)
      show(session, session.video ? 'Live' : joined ? 'Waiting for video…' : 'Waiting for agent…')
    } catch (error) {
      end(session, failure ?? joinFailure(error, session))
    }
  }

  async function enableSound(click) {
    const session = current
    if (!click.isTrusted || !session?.blocked) return
    try {
      await session.room.startAudio()
      if (current !== session) return
      session.blocked = !session.room.canPlaybackAudio
      duck(session)
      show(session)
    } catch {
      if (current === session) log('Audio blocked')
    }
  }

  function releaseMic(session) {
    const track = session.local
    if (!track) return
    session.local = null
    track.onended = null
    track.stop()
    session.room.localParticipant.unpublishTrack(track).catch(() => {})
    log('Mic off')
  }

  async function mic(click) {
    const session = current
    if (!click.isTrusted || !session?.connected || !session.video || session.pending) return
    if (session.local) {
      releaseMic(session)
      session.mic = 'off'
      show(session)
      return
    }
    session.pending = true
    show(session)
    try {
      // Supply our own track so the SDK cannot automatically reacquire a
      // different device when the user revokes permission or unplugs it.
      const stream = await win.navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
        video: false,
      })
      const [track] = stream.getAudioTracks()
      if (current !== session) return track.stop()
      session.local = track
      track.onended = () => {
        if (current !== session || session.local !== track) return
        releaseMic(session)
        session.mic = 'blocked'
        show(session)
      }
      await session.room.localParticipant.publishTrack(track, {
        source: session.sdk.Track.Source.Microphone,
      })
      if (current !== session || session.local !== track) {
        session.room.localParticipant.unpublishTrack(track).catch(() => {})
        return
      }
      session.mic = 'on'
      log('Mic on')
    } catch {
      if (current !== session) return
      releaseMic(session)
      session.mic = 'blocked'
      log('Mic blocked')
    } finally {
      session.pending = false
      if (current === session) show(session)
    }
  }

  function end(session, reason) {
    if (!session || session !== current) return
    current = null
    session.abort.abort()
    win.clearTimeout(session.timeout)
    win.clearTimeout(session.disconnectTimer)
    for (const off of session.off) off()
    releaseMic(session)
    for (const track of session.tracks.keys()) detach(session, track)
    audio.setMusicScale(1)
    session.room?.disconnect().catch(() => {})
    log(reason)
    ui.show(null, reason)
  }

  function send(payload) {
    const agent = recipient(current)
    if (!agent) return
    const bytes = new TextEncoder().encode(JSON.stringify(payload))
    if (bytes.length > 512) return
    log('Sending', payload.t, now())
    current.room.localParticipant.publishData(bytes, {
      topic: 'heckle.event', reliable: true, destinationIdentities: [agent.identity],
    }).catch(() => log('Event send failed'))
  }

  const hide = () => { if (page.hidden) end(current, 'Tab hidden') }
  const leave = () => end(current, 'Page closed')
  page.addEventListener('visibilitychange', hide)
  win.addEventListener('pagehide', leave)
  function dispose() {
    disposed = true
    end(current, 'Reloaded')
    page.removeEventListener('visibilitychange', hide)
    win.removeEventListener('pagehide', leave)
    ui.remove()
  }
  import.meta.hot?.dispose(dispose)
  const report = runEvents(send, dev)
  function event(name, game, detail) {
    // SDK methods can throw synchronously as well as reject a send.
    try { report(current, name, game, detail) }
    catch { log('Event send failed') }
  }
  return { event, dispose }
}

// A static illustration keeps preview independent of the SDK and media hosts.
const portrait = `<svg viewBox="0 0 200 144" aria-label="Preview portrait" role="img">
  <defs>
    <linearGradient id="twilight" x2="0" y2="1">
      <stop stop-color="#244766"/><stop offset="1" stop-color="#70bcb9"/>
    </linearGradient>
  </defs>
  <path fill="url(#twilight)" d="M0 0h200v144H0z"/>
  <circle fill="#ffce69" cx="100" cy="79" r="65"/>
  <path fill="#fff5bc" d="m23 31 3 8 8 3-8 3-3 8-3-8-8-3 8-3zm149 42 2 6 6 2-6 2-2 6-2-6-6-2 6-2zM157 15l2 5 5 2-5 2-2 5-2-5-5-2 5-2z"/>
  <path fill="#384466" d="M26 144q11-38 74-38t74 38"/>
  <path fill="#e68851" d="M65 72Q32 52 46 84l20 15h68l20-15q14-32-19-12"/>
  <path fill="#f5a465" d="M58 73q0-40 42-40t42 40v31H58"/>
  <path fill="#f8f3dd" d="M54 74q8 18 46 18t46-18q6 31-13 45l-1-9q-10 24-32 32-21-8-32-32l-1 9Q48 105 54 74"/>
  <path fill="#a03840" d="M55 48Q73-3 135 10l23 6-25 5 12 31z"/>
  <path fill="#d95946" d="M50 55q-5-10 4-14 46-14 92 0 9 4 4 14l-4 7q-46-12-92 0z"/>
  <g fill="#26364a"><ellipse cx="81" cy="75" rx="5" ry="7"/><ellipse cx="119" cy="75" rx="5" ry="7"/></g>
  <path stroke="#63372d" stroke-width="8" stroke-linecap="round" d="m68 58 22 9m42-9-22 9"/>
  <path stroke="#63372d" fill="none" stroke-width="4" stroke-linecap="round" d="M90 112q10-9 20 0"/>
  <path fill="#fffdf1" d="M100 85q-10-8-27 3-9 7-18 5 20 22 45 4 25 18 45-4-9 2-18-5-17-11-27-3"/>
  <ellipse fill="#e57851" cx="100" cy="86" rx="14" ry="10"/>
</svg>`

const styles = `
  .grumple {
    position:fixed; right:12px; bottom:14px; box-sizing:border-box;
    width:clamp(178px,16vw,226px); max-width:94vw; color:#fff9e6;
    padding:9px; background:#102940f5; border:1px solid #fff9e63d;
    border-radius:18px; box-shadow:0 4px 14px #09203555;
    font:650 13px/1.35 system-ui; text-align:center;
  }
  .grumple [hidden], .grumple header:empty {display:none}
  .grumple header {padding:0 0 8px; font-weight:650}
  .grumple:has(.stop:not([hidden])) header {padding-right:25px; text-align:left}
  .grumple header b {color:#ffd468; font-weight:800}
  .grumple video, .grumple svg {
    display:block; width:100%; height:clamp(64px,23vh,164px);
    border-radius:10px; margin-bottom:8px; background:#203e59; object-fit:contain;
  }
  .grumple footer {display:flex; gap:6px; flex-wrap:wrap}
  .grumple button {
    border:0; border-radius:11px; cursor:pointer; color:#102940;
    font:750 13px/1.25 system-ui; flex:auto; background:#ffcf52;
    padding:9px 6px; box-shadow:inset 0 -2px #55260936;
  }
  .grumple button:hover {filter:brightness(1.1)}
  .grumple button:disabled {cursor:default; filter:none}
  .grumple button:focus-visible {outline:2px solid #ffcf52; outline-offset:2px}
  .grumple .stop {
    position:absolute; right:3px; top:3px; width:30px; height:30px;
    padding:0; border-radius:50%; background:transparent; box-shadow:none;
    color:#fff9e6; font:500 21px/1 system-ui;
  }
  .grumple .stop:hover, .grumple .stop:focus-visible {background:#ffffff24}
  .grumple .stop span {
    position:absolute; top:100%; right:0; width:max-content; padding:6px 9px;
    border-radius:8px; background:#fff9e6; color:#102940; box-shadow:0 2px 8px #07182766;
    font:700 12px/1.3 system-ui; visibility:hidden; pointer-events:none;
  }
  .grumple .stop:focus-visible span {visibility:visible}
  @media (hover:hover) {
    .grumple .stop:hover span {visibility:visible; transition:visibility 0s .3s}
  }
  .grumple .mic:not([hidden]) {
    display:flex; align-items:center; justify-content:center; gap:10px;
    padding:6px; background:#ffffff0d; box-shadow:none; color:#fff9e6;
  }
  .grumple .mic:disabled {opacity:.55}
  .grumple .mic::after {
    content:''; width:40px; height:22px; border-radius:12px;
    background:radial-gradient(circle, white 8px, transparent 9px) #718396;
    background-size:58px 100%; background-position:-18px center;
  }
  .grumple .mic[aria-checked=true]::after {background-color:#209957; background-position:0 center}
  @media (prefers-reduced-motion:no-preference) {
    .grumple .mic::after {transition:background-position .16s, background-color .16s}
  }
  .grumple .sound {flex-basis:100%}
  .map:not([hidden]) ~ .grumple {visibility:hidden; pointer-events:none}
  body:has(.grumple) .hint {left:12px; right:calc(clamp(178px,16vw,226px) + 26px); margin:auto; width:fit-content; box-sizing:border-box}
  body:has(.grumple) .lil-gui.root {max-height:calc(100vh - var(--panel-height) - 86px) !important}
  @media (max-height:460px) {
    .grumple {bottom:6px; padding:6px}
    .grumple video, .grumple svg {height:clamp(42px,100vh - 232px,92px)}
    .grumple button {padding:7px 4px}
    body:has(.grumple) .hint {padding:6px 10px; font-size:11px}
  }
`

function createPanel(preview, actions) {
  const style = document.createElement('style')
  style.textContent = styles
  document.head.append(style)
  const root = document.createElement('section')
  root.className = 'grumple'
  root.setAttribute('aria-label', 'Grumple')
  root.innerHTML = `<header role="status"></header>
    <button class="stop" aria-label="End session">×<span aria-hidden="true">End session</span></button>
    ${preview ? portrait : '<video hidden muted autoplay playsinline></video>'}
    <footer>
      <button class="start">Start Grumple</button>
      <button class="mic" role="switch" aria-checked="false">Mic</button>
      <button class="sound">Enable sound</button>
    </footer>`
  const header = root.querySelector('header')
  const video = root.querySelector('video')
  function button(name, action) {
    const control = root.querySelector('.' + name)
    control.onclick = event => {
      if (event.detail) control.blur()
      action(event)
    }
    return control
  }
  // Keep preview interactions local, without any media or room actions.
  if (preview) {
    const demo = { status: 'Preview', mic: 'off', connected: true, video: true }
    actions = {
      start() {
        demo.mic = 'off'
        show(demo)
      },
      stop() { show(null, 'Preview ended') },
      mic() {
        demo.mic = demo.mic === 'on' ? 'off' : 'on'
        show(demo)
      },
    }
  }
  const start = button('start', actions.start)
  if (preview) start.textContent = 'Restart preview'
  const stop = button('stop', actions.stop)
  const mic = button('mic', actions.mic)
  const sound = preview ? root.querySelector('.sound') : button('sound', actions.enableSound)
  function show(session, reason = '') {
    header.textContent = reason
    if (session) {
      const title = document.createElement('b')
      title.textContent = 'Grumple'
      header.replaceChildren(title, ' · ' + session.status)
    }
    if (video) video.hidden = !session
    else root.querySelector('svg').toggleAttribute('hidden', !session)
    start.hidden = !!session
    stop.hidden = mic.hidden = !session
    mic.disabled = !session?.video || !session.connected || !!session.pending
    mic.textContent = session?.pending ? 'Mic…' : session?.mic === 'blocked' ? 'Mic blocked' : 'Mic'
    mic.setAttribute('aria-checked', String(session?.mic === 'on'))
    sound.hidden = !session?.blocked
  }
  if (preview) actions.start()
  else show(null)
  document.body.append(root)
  // The game uses Tab for the map. Let Shift+Tab reach the panel from play.
  function focusControls(event) {
    if (event.key !== 'Tab' || !event.shiftKey || event.target !== document.body) return
    const control = [sound, mic, stop, start].find(el => !el.hidden && !el.disabled)
    control?.focus()
    if (document.activeElement === control) {
      event.preventDefault()
      event.stopPropagation()
    }
  }
  document.addEventListener('keydown', focusControls)
  const size = new ResizeObserver(() => {
    document.body.style.setProperty('--panel-height', root.offsetHeight + 'px')
  })
  size.observe(root)
  return { show, video, remove() {
    document.removeEventListener('keydown', focusControls)
    size.disconnect()
    root.remove()
    style.remove()
    document.body.style.removeProperty('--panel-height')
  } }
}
