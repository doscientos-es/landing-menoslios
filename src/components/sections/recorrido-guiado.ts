const firstActionDelay = 480
const actionGap = 1000
const holdAfterLastAction = 2200

for (const root of document.querySelectorAll<HTMLElement>('[data-tour]')) {
  const find = <T extends HTMLElement>(selector: string) => root.querySelector<T>(selector)
  const player = find<HTMLElement>('[data-tour-player]')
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
    scenes: [...element.querySelectorAll<HTMLElement>('[data-tour-scene]')].map((panel) => ({
      panel,
      screen: panel.querySelector<HTMLElement>('[data-tour-screen]'),
      buttons: [...panel.querySelectorAll<HTMLButtonElement>('[data-tour-action]')],
      results: [...panel.querySelectorAll<HTMLElement>('[data-tour-result]')],
      targets: [...panel.querySelectorAll<HTMLButtonElement>('[data-tour-target]')],
    })),
    links: [...element.querySelectorAll<HTMLButtonElement>('[data-tour-seek]')],
  }))

  if (!player || !play || !playLabel || !playIcon || !pauseIcon || !previous || !next ||
      modes.length !== roles.length || !roles.length || roles.some((role) =>
        !role.scenes.length || role.scenes.some((scene) => !scene.buttons.length))) continue

  let activeRole = roles[0]
  let position = 0
  let selection: number | null = null
  let playing = false
  let finished = false
  let startTime = 0
  let remaining = duration()
  const timers = new Set<number>()

  function scene() {
    return activeRole.scenes[position]
  }

  function duration() {
    return firstActionDelay + (scene().buttons.length - 1) * actionGap + holdAfterLastAction
  }

  function announce(message: string) {
    if (announcement) announcement.textContent = message
  }

  function clearTimers() {
    for (const timer of timers) window.clearTimeout(timer)
    timers.clear()
  }

  function scheduleAt(delay: number, callback: () => void) {
    const timer = window.setTimeout(() => {
      timers.delete(timer)
      callback()
    }, delay)
    timers.add(timer)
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

  function renderAction() {
    const active = scene()
    const spotlight = selection ?? 0
    active.screen?.style.setProperty('--tour-pan', (active.buttons[spotlight].dataset.tourPan ?? '0') + '%')
    active.targets.forEach((target) => {
      const targetIndex = Number(target.dataset.tourTarget)
      target.hidden = targetIndex !== spotlight
      target.setAttribute('aria-pressed', String(targetIndex === selection))
    })
    active.buttons.forEach((button, index) => {
      button.setAttribute('aria-pressed', String(index === selection))
    })
    active.results.forEach((result, index) => {
      result.hidden = index !== selection
    })
  }

  function select(index: number | null, report: boolean) {
    const active = scene()
    if (index !== null && (!Number.isInteger(index) || !active.buttons[index])) return
    selection = index
    renderAction()
    if (report && index !== null) announce(active.results[index].dataset.tourResultText ?? '')
  }

  function show(index: number, report: boolean) {
    position = index
    finished = false
    remaining = duration()
    for (const role of roles) role.element.hidden = role !== activeRole
    for (const button of modes) button.setAttribute('aria-pressed', String(button.dataset.tourMode === activeRole.id))
    activeRole.scenes.forEach(({ panel }, i) => { panel.hidden = i !== position })
    activeRole.links.forEach((link, i) => {
      if (i === position) link.setAttribute('aria-current', 'step')
      else link.removeAttribute('aria-current')
    })
    select(null, false)
    renderControls()
    if (report) announce(`Paso ${position + 1} de ${activeRole.scenes.length}: ${scene().panel.dataset.tourTitle}`)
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
    const elapsed = duration() - remaining
    scene().buttons.forEach((_, index) => {
      const offset = firstActionDelay + actionGap * index - elapsed
      if (offset >= 0) scheduleAt(offset, () => select(index, false))
    })
    scheduleAt(remaining, () => {
      clearTimers()
      if (position + 1 === activeRole.scenes.length) {
        playing = false
        finished = true
        renderControls()
        announce('Recorrido terminado.')
        return
      }
      show(position + 1, true)
      schedule()
    })
  }

  function seek(index: number) {
    if (!Number.isInteger(index) || !activeRole.scenes[index]) return
    pause()
    if (index !== position) show(index, true)
  }

  player.addEventListener('click', (event) => {
    if (event.target instanceof Element && event.target.closest('[data-image-zoom]')) {
      pause()
      return
    }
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
      if (button.disabled) activeRole.links[position]?.focus({ preventScroll: true })
      return
    }
    if (button.hasAttribute('data-tour-seek')) {
      seek(Number(button.dataset.tourSeek))
      return
    }
    const action = button.dataset.tourAction ?? button.dataset.tourTarget
    if (action !== undefined) {
      pause()
      const index = Number(action)
      const hadFocus = document.activeElement === button
      select(selection === index ? null : index, true)
      if (button.hidden && hadFocus) {
        scene().buttons[index]?.focus({ preventScroll: true })
      }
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
}
