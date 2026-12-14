import { createFilm, type FilmController } from '../src/film/player'
import type { FilmProject } from '../src/film/core'
import { animatic } from '../src/film/storyboard/compile'
import {
  inspectBoard,
  approve,
  type Manifest,
} from '../src/film/storyboard/inspect'
import { type Board } from '../src/film/storyboard/model'

export async function storyboardStudio(
  host: HTMLElement,
  source: FilmProject,
  input: unknown,
  prior?: Manifest,
) {
  const root = host.attachShadow({ mode: 'open' })
  root.innerHTML = `<style>
 :host{display:block;background:#101921;color:#e8edf0;font:15px/1.4 system-ui;--gold:#ffd084;color-scheme:dark}
 *{box-sizing:border-box}main{margin:auto;max-width:1660px;padding:20px}
 header,nav,footer,.line{display:flex;gap:9px;align-items:center;flex-wrap:wrap;margin:0 0 13px}
 header{justify-content:space-between}h1{font-size:22px;font-weight:540;margin:0}
 #meta,small,label{color:#aec2ce;font-size:13px}
 article{display:grid;grid-template-columns:minmax(0,1fr) 304px;gap:22px}
 aside{background:#192731;border-radius:12px;padding:17px}
 button,input,select{color:inherit;background:#253847;border:1px solid #3e5563;border-radius:6px;font:inherit;padding:8px}
 button{cursor:pointer}button:hover{border-color:var(--gold)}
 :disabled{opacity:.5;cursor:default}button[aria-current=true],#apply{background:var(--gold);color:#16232d}
 #stage{height:min(59vh,50vw);background:#080f16;position:relative}
 #screen{position:absolute;inset:0}#stand{position:absolute;inset:10px 10px auto;background:#992f21;color:white;padding:9px;font-weight:700}
 #clock{font-variant-numeric:tabular-nums;margin-left:auto}
 #time{width:100%;accent-color:var(--gold);padding:0;margin:13px 0}
 label{display:block;min-width:60px;flex:1}input,select{display:block;color:white;width:100%;margin:4px 0}
 #action{font-size:18px;min-height:54px;margin-bottom:8px}#note,#impact{color:var(--gold);white-space:pre-line;overflow-wrap:anywhere}
 #rail{display:flex;overflow:auto;gap:7px;margin:12px 0}#rail button{flex:1;min-width:115px;text-align:left}
 #rail span{display:block;font:12px/1.7 ui-monospace,monospace;opacity:.82}
 #impact{margin-block:10px;font-size:14px}footer{margin-top:10px}
 @media(max-width:880px){article{grid-template-columns:1fr}main{padding:9px}}
 </style><main><header><h1></h1><div id="meta"></div></header>
 <article><section><div id="stage"><div id="screen"></div><div id="stand" hidden></div></div>
 <input type="range" id="time" min="0" step="1" aria-label="Program frame">
 <nav><button id="play">Play boards</button><button id="back">Previous pose</button><button id="next">Next pose</button><output id="clock"></output></nav>
 <div id="action"></div><div id="rail"></div><div id="note" role="status"></div></section>
 <aside><div class="line"><strong id="title"></strong></div>
 <div class="line"><label>Panel frames<input type="number" min="1" id="duration"></label><label>Program frames<input type="number" min="1" id="total"></label></div>
 <div class="line"><label>Camera X Δ<input type="number" id="x"></label><label>Y Δ<input type="number" id="y"></label><label>Zoom ×<input type="number" min="0.01" step=".05" id="zoom"></label></div>
 <label>Show IDs<input id="show" placeholder="drawing, prop"></label>
 <label>Hide IDs<input id="hide"></label>
 <div class="line"><label>Reveal ID<input id="reveal"></label><label>Local frame<input id="at" type="number" min="0"></label></div>
 <small>Keep the program total exact. Changing duration scales the panel poses. Source time and sound cues stay pinned.</small>
 <footer><button id="check">Check impact</button><button id="apply" disabled>Apply preview</button></footer>
 <div id="impact"></div>
 <footer><button id="approve">Approve panel</button><button id="save">Save board</button></footer>
 <small id="review"></small></aside></article></main>`
  const el = (id: string) => root.getElementById(id)!
  const field = (id: string) => el(id) as HTMLInputElement
  const slider = field('time')
  root.querySelector('h1')!.textContent = source.title + ' / Storyboard'
  let view = animatic(source, input, prior),
    current = '',
    selected = 0,
    dead = false,
    raf = 0,
    serial = 0,
    player: FilmController | undefined,
    candidate: Board | undefined
  const fail = (e: unknown) => {
    el('note').textContent = String(e)
  }
  function stop() {
    cancelAnimationFrame(raf)
    raf = 0
    el('play').textContent = 'Play boards'
  }
  function discard() {
    candidate = undefined
    field('apply').disabled = true
  }
  function status() {
    const pending = view.unapproved
    el('review').textContent = pending.length
      ? 'Pending review · ' + pending.join(', ')
      : 'All panels approved'
    field('approve').disabled =
      !!view.missing.length || !pending.includes(current)
  }
  function controls(id: string) {
    current = id
    field('save').disabled = false
    discard()
    const p = view.panels.find((p) => p.id === id)!
    el('title').textContent = id + ' · ' + p.environment
    for (const [key, val] of Object.entries({
      duration: p.durationFrames,
      total: view.board.totalFrames,
      ...p.staging,
      show: p.silhouette.show.join(', '),
      hide: p.silhouette.hide.join(', '),
      reveal: p.reveal?.target ?? '',
      at: p.reveal?.frame ?? 0,
    }))
      field(key).value = String(val)
    const issues = view.missing.filter((x) => x.panel === id)
    el('stand').hidden = !issues.length
    el('stand').textContent =
      'STAND-IN · ' + issues.map((r) => r.kind + ' ' + r.id).join(' / ')
    for (const b of Array.from(el('rail').children))
      b.setAttribute(
        'aria-current',
        String((b as HTMLElement).dataset.id === id),
      )
    el('impact').textContent = ''
    status()
  }
  async function seek(f: number) {
    const frame = Math.min(
      view.board.totalFrames - 1,
      Math.max(0, Math.floor(f)),
    )
    slider.value = String(frame)
    const i = view.steps.reduce((at, s, j) => (s.frame <= frame ? j : at), 0)
    const step = view.steps[i]!
    el('clock').textContent =
      frame + ' / ' + slider.max + ' · ' + view.board.fps + ' fps'
    if (selected === i && current === step.panel) return
    selected = i
    if (step.panel !== current) controls(step.panel)
    el('action').textContent = step.action
    await player?.seek(step.frame / source.fps)
  }
  async function mount(frame: number) {
    stop()
    const request = ++serial
    player?.destroy()
    player = undefined
    current = ''
    el('rail').replaceChildren()
    for (const [i, p] of view.panels.entries()) {
      const b = document.createElement('button')
      b.dataset.id = p.id
      b.textContent = p.id
      const tag = document.createElement('span')
      tag.textContent =
        String(i + 1).padStart(2, '0') + ' / ' + p.durationFrames + ' f'
      b.prepend(tag)
      b.onclick = () => {
        stop()
        void seek(view.steps.find((s) => s.panel === p.id)!.frame).catch(fail)
      }
      el('rail').append(b)
    }
    slider.max = String(view.board.totalFrames - 1)
    el('meta').textContent =
      view.panels.length +
      ' panels · ' +
      view.board.totalFrames +
      ' frames · silent animatic'
    el('note').textContent = view.missing.length
      ? 'Final blocked · ' +
        view.missing
          .map((m) => m.panel + ' / ' + m.kind + ' ' + m.id)
          .join(', ')
      : 'Stepped preview · Original drawings and camera poses. Motion recipes run on final build.'
    const next = await createFilm(el('screen'), view.film, {
      transitions: view.plan,
      transitionMode: 'cut',
    })
    if (dead || request !== serial) {
      next.destroy()
      return
    }
    player = next
    await seek(frame)
  }
  slider.oninput = () => {
    stop()
    void seek(Number(slider.value)).catch(fail)
  }
  for (const [id, delta] of [
    ['next', 1],
    ['back', -1],
  ] as const)
    el(id).onclick = () => {
      stop()
      const i = Math.max(0, Math.min(view.steps.length - 1, selected + delta))
      void seek(view.steps[i]!.frame).catch(fail)
    }
  el('play').onclick = () => {
    if (raf) {
      stop()
      return
    }
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      fail('Reduced motion enabled. Use the pose buttons.')
      return
    }
    el('play').textContent = 'Pause'
    const start = performance.now(),
      first = slider.value === slider.max ? 0 : Number(slider.value)
    function tick(now: number) {
      const frame = first + ((now - start) * source.fps) / 1000
      void seek(frame).catch(fail)
      if (frame >= view.board.totalFrames) stop()
      else raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
  }
  const names = (key: string) =>
    field(key)
      .value.split(',')
      .map((s) => s.trim())
      .filter(Boolean)
  for (const x of Array.from(root.querySelectorAll('aside input')))
    x.addEventListener('input', () => {
      stop()
      discard()
      field('approve').disabled = true
      field('save').disabled = true
      el('impact').textContent = 'Check edits before applying.'
    })
  el('check').onclick = () => {
    stop()
    discard()
    try {
      const p = view.panels.find((p) => p.id === current)!
      const draft = structuredClone(view.board)
      const durationFrames = field('duration').valueAsNumber
      const scale = <T extends { frame: number }>(k: T) => ({
        ...k,
        frame: Math.round(
          (k.frame * (durationFrames - 1)) / Math.max(1, p.durationFrames - 1),
        ),
      })
      draft.totalFrames = field('total').valueAsNumber
      draft.overrides[current] = {
        durationFrames,
        framing: p.framing.map(scale),
        beats: p.beats.map(scale),
        staging: {
          x: field('x').valueAsNumber,
          y: field('y').valueAsNumber,
          zoom: field('zoom').valueAsNumber,
        },
        silhouette: { show: names('show'), hide: names('hide') },
        reveal: field('reveal').value.trim()
          ? {
              target: field('reveal').value.trim(),
              frame: field('at').valueAsNumber,
            }
          : null,
      }
      const result = inspectBoard(source, draft, {
        panels: view.hashes,
        boundaries: view.boundaries,
        shots: {},
        projects: {},
      })
      const { panels, boundaries } = result.impact
      el('impact').textContent =
        'Panels · ' +
        (panels.join(', ') || 'none') +
        '\nBoundaries · ' +
        (boundaries.join(', ') || 'none') +
        '\nStand-ins · ' +
        (result.missing.map((m) => m.id).join(', ') || 'none')
      candidate = result.board
      field('apply').disabled = false
    } catch (e) {
      el('impact').textContent = String(e)
    }
  }
  el('apply').onclick = async () => {
    if (!candidate) return
    try {
      const result = animatic(source, candidate, prior)
      const step = result.steps.find((s) => s.panel === current)!
      view = result
      await mount(step.frame)
    } catch (e) {
      fail(e)
    }
  }
  el('approve').onclick = () => {
    try {
      view.board = approve(source, view.board, [current])
      view.unapproved = view.unapproved.filter((id) => id !== current)
      status()
    } catch (e) {
      fail(e)
    }
  }
  el('save').onclick = () => {
    const a = document.createElement('a')
    a.href = URL.createObjectURL(
      new Blob([JSON.stringify(view.board, null, 2)], {
        type: 'application/json',
      }),
    )
    a.download = source.id + '.board.json'
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 1000)
  }
  await mount(0)
  return {
    destroy() {
      dead = true
      stop()
      player?.destroy()
      root.replaceChildren()
    },
    get board() {
      return view.board
    },
  }
}
