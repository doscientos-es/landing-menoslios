const stepDuration = 3300
const actionDelay = 680

for (const root of document.querySelectorAll<HTMLElement>('[data-tour]')) {
  const find = <T extends HTMLElement>(selector: string) => root.querySelector<T>(selector)
  const player = find<HTMLElement>('[data-tour-player]')
  const reading = find<HTMLDetailsElement>('[data-tour-reading]')
  const play = find<HTMLButtonElement>('[data-tour-play]')
  const playLabel = find<HTMLElement>('[data-tour-play-label]')
  const playIcon = root.querySelector('[data-tour-play-icon]')
  const pauseIcon = root.querySelector('[data-tour-pause-icon]')
  const previous = find<HTMLButtonElement>('[data-tour-prev]')
  const next = find<HTMLButtonElement>('[data-tour-next]')
  const announcement = find<HTMLOutputElement>('[data-tour-announcement]')
  const modes = [...root.querySelectorAll<HTMLButtonElement>('[data-tour-mode]')]
  const roles = [...root.querySelectorAll<HTMLElement>('[data-tour-role]')].map((element) => ({
    element,
    id: element.dataset.tourRole,
    scenes: Array.from(element.querySelectorAll<HTMLElement>('[data-tour-scene]')),
    links: Array.from(element.querySelectorAll<HTMLButtonElement>('[data-tour-seek]')),
  }))

  if (!player || !reading || !play || !playLabel || !playIcon || !pauseIcon || !previous || !next ||
      modes.length !== roles.length || !roles.length || roles.some((item) => !item.scenes.length)) continue

  let activeRole = roles[0]
  let position = 0
  let playing = false
  let finished = false
  let revealed = false
  let startTime = 0
  let remaining = stepDuration
  let sceneTimer: number | undefined
  let revealTimer: number | undefined

  function announce(message: string) {
    if (announcement) announcement.textContent = message
  }

  function clearTimers() {
    window.clearTimeout(sceneTimer)
    window.clearTimeout(revealTimer)
    sceneTimer = undefined
    revealTimer = undefined
  }

  function renderControls() {
    if (!playLabel || !previous || !next) return
    player?.toggleAttribute('data-tour-playing', playing)
    playLabel.textContent = playing ? 'Pausar' : finished ? 'Volver a reproducir' : 'Reproducir'
    playIcon?.toggleAttribute('hidden', playing)
    pauseIcon?.toggleAttribute('hidden', !playing)
    previous.disabled = position === 0
    next.disabled = position === activeRole.scenes.length - 1
  }

  function renderResult() {
    const scene = activeRole.scenes[position]
    scene.querySelector('[data-tour-reveal]')?.setAttribute('aria-pressed', String(revealed))
    scene.querySelector('[data-tour-result]')?.toggleAttribute('hidden', !revealed)
    scene.querySelector('[data-tour-hint]')?.toggleAttribute('hidden', revealed)
  }

  function reveal(report: boolean) {
    if (revealed) return
    revealed = true
    renderResult()
    if (report) announce(activeRole.scenes[position].dataset.tourResultText ?? '')
  }

  function show(index: number, report: boolean) {
    position = index
    finished = false
    revealed = false
    remaining = stepDuration
    for (const role of roles) role.element.hidden = role !== activeRole
    for (const button of modes) button.setAttribute('aria-pressed', String(button.dataset.tourMode === activeRole.id))
    activeRole.scenes.forEach((scene, i) => { scene.hidden = i !== position })
    activeRole.links.forEach((link, i) => {
      if (i === position) link.setAttribute('aria-current', 'step')
      else link.removeAttribute('aria-current')
    })
    renderResult()
    renderControls()
    if (report) announce(`Paso ${position + 1} de ${activeRole.scenes.length}: ${activeRole.scenes[position].dataset.tourTitle}`)
  }

  function pause() {
    if (!playing) return
    remaining = Math.max(1, remaining - (performance.now() - startTime))
    playing = false
    clearTimers()
    renderControls()
  }

  function schedule() {
    startTime = performance.now()
    if (!revealed) {
      const delay = Math.max(0, actionDelay - (stepDuration - remaining))
      revealTimer = window.setTimeout(() => reveal(false), delay)
    }
    sceneTimer = window.setTimeout(() => {
      clearTimers()
      if (position + 1 === activeRole.scenes.length) {
        playing = false
        finished = true
        remaining = stepDuration
        renderControls()
        announce('Recorrido terminado.')
        return
      }
      show(position + 1, true)
      schedule()
    }, remaining)
  }

  function seek(index: number) {
    if (!Number.isInteger(index) || !activeRole.scenes[index]) return
    pause()
    if (index !== position) show(index, true)
  }

  player.addEventListener('click', (event) => {
    if (!(event.target instanceof Element)) return
    const button = event.target.closest<HTMLButtonElement>('button')
    if (!button || button.disabled) return
    if (button === play) {
      if (playing) pause()
      else {
        if (finished) show(0, true)
        playing = true
        renderControls()
        schedule()
      }
      return
    }
    if (button === previous || button === next) {
      seek(position + (button === previous ? -1 : 1))
      if (button.disabled) {
        activeRole.links[position]?.focus({ preventScroll: true })
      }
      return
    }
    if (button.hasAttribute('data-tour-seek')) {
      seek(Number(button.dataset.tourSeek))
      return
    }
    if (button.hasAttribute('data-tour-reveal')) {
      pause()
      if (revealed) {
        revealed = false
        renderResult()
      } else reveal(true)
      return
    }
    const role = roles.find((item) => item.id === button.dataset.tourMode)
    if (!role) return
    pause()
    if (role !== activeRole) {
      activeRole = role
      show(0, true)
    }
  })

  player.addEventListener('focusin', (event) => {
    if (event.target !== play) pause()
  })
  player.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && playing) {
      event.preventDefault()
      pause()
    }
  })
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pause()
  })

  show(0, false)
  player.hidden = false
  reading.open = false
}
