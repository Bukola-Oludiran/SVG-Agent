import { createFilm, type FilmController } from '../src/film/player'
import type { FilmProject } from '../src/film/core'
import { cloud } from '../src/film/transitions/cloud'
import { compileTransitions, type Program } from '../src/film/transitions/plan'

export function transitionStudio(
  host: HTMLElement,
  film: FilmProject,
  initial?: unknown,
) {
  const root = host.attachShadow({ mode: 'open' })
  root.innerHTML = `<style>
 :host{display:block;background:#101923;color:#f0eee7;font:15px/1.45 system-ui;--gold:#ffc77b;color-scheme:dark}
 *{box-sizing:border-box}main{margin:auto;max-width:1540px;padding:18px}
 h2{font-size:21px;margin:0 0 14px;font-weight:550}
 article{display:grid;grid-template-columns:minmax(0,1fr) 316px;gap:20px}
 #screen{position:relative;background:#080e15;overflow:hidden;height:min(65vh,53vw)}
 aside{background:#192632;padding:16px;border-radius:9px}
 button,input,select,.open{background:#273846;color:inherit;border:1px solid #405160;padding:8px;border-radius:6px;font:inherit;max-width:100%}
 button,.open{cursor:pointer}button:hover,.open:hover{border-color:var(--gold)}
 button[aria-pressed=true],#check{color:#17232b;background:var(--gold)}
 :disabled{opacity:.55;cursor:default}
 #scrub{width:100%;accent-color:var(--gold);padding:0}
 nav,.row{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-block:10px}
 .row label{flex:1;min-width:84px}label{display:block;color:#c7d5dc;font-size:13px}
 label input,label select{display:block;width:100%;margin-top:4px;color:white}
 output{margin-left:auto;font-variant-numeric:tabular-nums}
 #sheet{font-size:14px;white-space:pre-wrap;overflow-wrap:anywhere;color:#c4d6e3}
 #status{color:var(--gold)}pre{max-height:30vh;overflow:auto;font-size:12px}
 @media(max-width:840px){article{grid-template-columns:1fr}main{padding:10px}}
 </style>
 <main><h2></h2><article><section>
 <div id="screen"></div>
 <nav><button id="start">Play from start</button><button id="play">Play</button><button id="prev" aria-label="Previous frame">−1</button><button id="next" aria-label="Next frame">+1</button>
 <button id="cut">A · Cut</button><button id="effect">B · Effect</button><output></output></nav>
 <input id="scrub" aria-label="Program frame" type="range" min="0" step="1">
 <div id="status" role="status"></div>
 <div id="sheet"></div><details><summary>Full cue sheet</summary><pre></pre></details>
 </section><aside>
 <label>Shot boundary<select id="pair"></select></label>
 <div class="row"><label>Transition<select id="kind"><option value="match">Match cut</option><option value="dissolve">Dissolve</option><option value="mask">Vector wipe</option></select></label>
 <label>Timing<select id="timing"><option value="overlap">Overlap</option><option value="fixed">Fixed length</option></select></label></div>
 <div class="row"><label>Frames<input type="number" id="frames" min="0" max="3600"></label><label>Out tail<input type="number" id="tail" min="0"></label><label>In head<input type="number" id="head" min="0"></label></div>
 <div class="row"><label>Ease<select id="ease"><option>linear</option><option>sine.inOut</option><option>power2.inOut</option></select></label><label>Weather<select id="weather"><option>cut</option><option>carry</option></select></label></div>
 <button id="check">Check timing</button>
 <nav><label class="open">Open plan<input hidden style="display:none" type="file" accept=".json" id="file"></label><button id="save">Save plan</button><button id="film">Save film</button></nav>
 <small>Check each change before preview. A and B keep the same clock and soundtrack. Edit protected cues, audio and custom masks in the plan.</small>
 </aside></article></main>`
  const get = <T extends HTMLElement = HTMLElement>(id: string) =>
    root.querySelector<T>('#' + id)!
  const input = (id: string) => get<HTMLInputElement>(id)
  const pair = get<HTMLSelectElement>('pair'),
    status = get('status'),
    scrub = input('scrub'),
    screen = get('screen')
  root.querySelector('h2')!.textContent = film.title + '  /  Transitions'
  for (let i = 1; i < film.shots.length; i++)
    pair.add(
      new Option(film.shots[i - 1]!.id + ' → ' + film.shots[i]!.id, String(i)),
    )
  if (!pair.length) throw Error('Transitions need two shots')
  let program: Program | undefined,
    player: FilmController | undefined,
    serial = 0,
    playing = false,
    dead = false,
    valid = false
  const masks = new Map<string, typeof cloud>()
  const index = () => Number(pair.value)
  const selected = () => program?.windows.find((w) => w.index === index())
  function message(e: unknown) {
    status.textContent = String(e)
  }
  function pause() {
    playing = false
    player?.pause()
    get('play').textContent = 'Play'
  }
  function controls() {
    for (const id of ['start', 'play', 'prev', 'next', 'scrub'])
      input(id).disabled = !player || !valid
    for (const id of ['cut', 'effect', 'save']) input(id).disabled = !valid
  }
  function dirty() {
    invalidate()
    get('sheet').textContent = ''
    root.querySelector('pre')!.textContent = ''
    const match = input('kind').value === 'match',
      fixed = input('timing').value === 'fixed'
    input('frames').disabled = match
    for (const id of ['head', 'tail']) input(id).disabled = match || !fixed
    message('Check timing to apply this edit.')
  }
  function form() {
    const w = selected()
    input('kind').value = w?.kind ?? 'match'
    input('timing').value = w?.timing ?? 'overlap'
    input('frames').value = String(w?.frames ?? 0)
    input('tail').value = String(w?.handles.tail ?? 0)
    input('head').value = String(w?.handles.head ?? 0)
    input('ease').value = w?.ease ?? 'sine.inOut'
    input('weather').value = w?.weather ?? 'cut'
    dirty()
  }
  function accept(p: Program) {
    program = p
    for (const w of p.windows) if (w.mask) masks.set(w.incoming, w.mask)
    const w = selected()
    scrub.max = String(p.length - 1)
    scrub.value = String(w?.cut ?? p.starts[index()]!)
    const s = p.sheet
    get('sheet').textContent = [
      s.frames +
        ' frames at ' +
        film.fps +
        ' fps · ' +
        (s.frames / film.fps).toFixed(3) +
        ' s · original ' +
        s.originalFrames +
        ' frames',
      ...s.windows.map(
        (a) =>
          a.outgoing +
          ' → ' +
          a.incoming +
          '   ' +
          a.kind +
          '  [' +
          a.start +
          ', ' +
          a.end +
          ') · cut ' +
          a.cut +
          ' · ' +
          a.audio.mode,
      ),
      ...s.cues.map(
        (c) =>
          c.id +
          ' · frame ' +
          c.frame +
          ' · sample ' +
          c.sample +
          (c.protected ? ' · protected' : ''),
      ),
    ].join('\n')
    root.querySelector('pre')!.textContent = JSON.stringify(s, null, 2)
    valid = true
    controls()
    message('Timing checked. Choose A or B to preview.')
  }
  function invalidate() {
    ++serial
    pause()
    player?.destroy()
    player = undefined
    root.querySelector('output')!.textContent = ''
    valid = false
    controls()
    for (const id of ['cut', 'effect'])
      get(id).setAttribute('aria-pressed', 'false')
  }
  function check() {
    invalidate()
    try {
      const incoming = film.shots[index()]!.id,
        prior = program?.plan.transitions.find((t) => t.incoming === incoming)
      const kind = input('kind').value,
        timing = input('timing').value
      const entry = {
        outgoing: film.shots[index() - 1]!.id,
        incoming,
        ownership: 'midpoint',
        protectedCues: [],
        fallback: 'reject',
        audio: { mode: 'carry' },
        ...prior,
        kind,
        timing,
        frames: input('frames').valueAsNumber,
        handles: {
          tail: input('tail').valueAsNumber,
          head: input('head').valueAsNumber,
        },
        weather: input('weather').value,
        ease: input('ease').value,
        mask: kind === 'mask' ? (masks.get(incoming) ?? cloud) : undefined,
      }
      accept(
        compileTransitions(film, {
          version: 1,
          compiler: 'two-shot-1',
          film: film.id,
          transitions: [
            ...(program?.plan.transitions ?? []).filter(
              (w) => w.incoming !== incoming,
            ),
            entry,
          ],
        }),
      )
    } catch (e) {
      message(e)
    }
  }
  async function show(mode: 'cut' | 'effect') {
    if (!program || !valid || dead) return
    const frame = Number(scrub.value),
      p = program
    invalidate()
    const ticket = serial
    message('Loading preview…')
    try {
      const current = await createFilm(screen, film, {
        transitions: p.plan,
        transitionMode: mode,
        onTime(t, shot) {
          if (ticket !== serial) return
          const f = Math.min(p.length - 1, Math.floor(t * film.fps + 1e-7))
          scrub.value = String(f)
          root.querySelector('output')!.textContent =
            shot + ' · ' + f + ' / ' + (p.length - 1)
          if (t >= p.length / film.fps) pause()
        },
      })
      if (dead || ticket !== serial) {
        current.destroy()
        return
      }
      player = current
      await current.seek(frame / film.fps)
      if (ticket !== serial) return
      valid = true
      controls()
      get(mode).setAttribute('aria-pressed', 'true')
      message(
        current.transitionFallback
          ? 'Device fallback · reviewed cut'
          : current.diagnostics.map((d) => d.message).join(' · ') ||
              (mode === 'cut' ? 'A · Reference cut' : 'B · Transition preview'),
      )
    } catch (e) {
      if (ticket === serial) {
        invalidate()
        valid = true
        controls()
        message(e)
      }
    }
  }
  async function open(source: unknown) {
    const p = compileTransitions(film, source)
    invalidate()
    masks.clear()
    program = p
    pair.value = String(p.windows[0]!.index)
    form()
    accept(p)
    await show('effect')
  }
  pair.onchange = () => {
    invalidate()
    form()
    if (program) accept(program)
    else check()
  }
  for (const id of [
    'kind',
    'weather',
    'ease',
    'timing',
    'frames',
    'head',
    'tail',
  ])
    input(id).oninput = () => {
      if (id === 'kind' || id === 'timing') {
        if (input('kind').value === 'match') input('frames').value = '0'
        else if (!Number(input('frames').value)) input('frames').value = '12'
        if (
          input('timing').value === 'overlap' ||
          input('kind').value === 'match'
        )
          input('tail').value = input('head').value = '0'
      }
      dirty()
    }
  get('check').onclick = check
  get('cut').onclick = () => void show('cut')
  get('effect').onclick = () => void show('effect')
  function seek(delta = 0) {
    pause()
    void player
      ?.seek(Math.max(0, Number(scrub.value) + delta) / film.fps)
      .catch(message)
  }
  scrub.oninput = () => seek()
  get('prev').onclick = () => seek(-1)
  get('next').onclick = () => seek(1)
  get('start').onclick = () => void play(true)
  get('play').onclick = () => void play(false)
  async function play(restart: boolean) {
    if (restart) pause()
    if (playing) {
      pause()
      return
    }
    const current = player
    if (!current || !program || !valid) return
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      message('Reduced motion enabled. Step through the frames.')
      return
    }
    try {
      playing = true
      get('play').textContent = 'Pause'
      await Promise.all([
        current.enableAudio(true),
        restart || Number(scrub.value) === program.length - 1
          ? current.seek(0)
          : undefined,
      ])
      if (playing && player === current) current.play()
    } catch (e) {
      pause()
      message(e)
    }
  }
  function save(suffix: string, data: unknown) {
    const a = document.createElement('a')
    a.href = URL.createObjectURL(
      new Blob([JSON.stringify(data)], { type: 'application/json' }),
    )
    a.download = film.id + suffix
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 1000)
  }
  get('save').onclick = () => save('.transitions.json', program?.plan)
  get('film').onclick = () => save('.film.json', film)
  input('file').onchange = async () => {
    const file = input('file').files?.[0]
    if (file)
      try {
        await open(JSON.parse(await file.text()))
      } catch (e) {
        message(e)
      }
    input('file').value = ''
  }
  if (initial) void open(initial).catch(message)
  else {
    form()
    check()
  }
  return {
    destroy() {
      dead = true
      invalidate()
      root.replaceChildren()
    },
    get plan() {
      return program?.plan
    },
  }
}
