function describe(pad, active) {
  const axes = Array.from(pad.axes, n => n.toFixed(2))
  const buttons = []
  pad.buttons.forEach((button, index) => {
    if (button.pressed) buttons.push(index + '=' + button.value.toFixed(2))
  })
  const standard = pad.mapping === 'standard'
  const sticks = standard
    ? 'L ' + axes.slice(0, 2).join(' ') + '   R ' + axes.slice(2, 4).join(' ')
    : 'Raw axes ' + axes.join(' ')
  const state = active ? 'active' : standard ? 'idle' : 'unsupported · input ignored'
  return [
    '#' + pad.index + ' ' + pad.id,
    'Mapping ' + (pad.mapping || '(empty)') + ' · ' + state,
    sticks + '   Buttons ' + (buttons.join(' ') || '—'),
  ].join('\n')
}

export function padReadout() {
  const panel = document.createElement('pre')
  panel.style.cssText = `
    position: fixed; top: max(60px, 6.5vw); left: 12px; z-index: 2; pointer-events: none;
    margin: 0; padding: 8px 11px; border-radius: 8px; background: #102940d9;
    color: white; font: 12px/1.45 monospace; max-width: min(440px, 80vw);
    white-space: pre-wrap; overflow-wrap: anywhere;`
  document.body.append(panel)
  return (pads, active, status) => {
    const text = status || pads.map(p => describe(p, p === active)).join('\n\n')
      || 'No gamepad detected · press a button to connect'
    if (panel.textContent !== text) panel.textContent = text
  }
}
