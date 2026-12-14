import type { FilmProject } from '../src/film/core'
import { resolveCues } from '../src/film/audio'
import type { FilmController } from '../src/film/player'

export function soundControls(
  current: () => FilmController | undefined,
  pause: () => void,
  apply: (film: FilmProject) => Promise<void>,
  showError: (e: unknown) => void,
) {
  const root = document.getElementById('sound')!
  const mute = document.getElementById('mute') as HTMLInputElement
  const rate = document.getElementById('rate') as HTMLSelectElement
  const editor = document.getElementById('mix') as HTMLFormElement
  const cues = document.getElementById('cues')!
  const tracks = document.getElementById('tracks')!
  const label = (text: string, input: HTMLInputElement) => {
    const l = document.createElement('label')
    l.append(text, input)
    return l
  }
  const slider = (value: number, min: number, max: number) => {
    const input = document.createElement('input')
    input.type = 'range'
    input.min = String(min)
    input.max = String(max)
    input.step = '0.01'
    input.value = String(value)
    const out = document.createElement('output')
    out.textContent = value.toFixed(2)
    input.oninput = () => {
      out.textContent = input.valueAsNumber.toFixed(2)
    }
    return { input, out }
  }
  const unlock = () =>
    current()
      ?.enableAudio(!mute.checked)
      .catch((e) => {
        mute.checked = true
        showError(e)
      })
  mute.onchange = () => {
    void unlock()
  }
  rate.onchange = () => current()?.setPlaybackRate(Number(rate.value))
  function show(film: FilmProject) {
    root.hidden = !film.audio
    cues.replaceChildren()
    tracks.replaceChildren()
    editor.onsubmit = null
    if (!film.audio) return
    current()?.setPlaybackRate(Number(rate.value))
    for (const cue of resolveCues(film, film.audio).cues) {
      const button = document.createElement('button')
      button.textContent =
        cue.id + ' · ' + (cue.frame / film.fps).toFixed(2) + 's'
      button.onclick = () => {
        pause()
        void current()
          ?.seek(cue.frame / film.fps)
          .catch(showError)
      }
      cues.append(button)
    }
    const rows = film.audio.clips.map((clip) => {
      const row = document.createElement('div')
      row.className = 'stem'
      const title = document.createElement('strong')
      title.textContent = clip.id
      const gain = slider(clip.gain, 0, 4),
        pan = slider(clip.pan, -1, 1)
      const off = document.createElement('input')
      off.type = 'checkbox'
      off.checked = clip.mute
      row.append(
        title,
        label('Gain ', gain.input),
        gain.out,
        label('Pan ', pan.input),
        pan.out,
        label('Mute ', off),
      )
      tracks.append(row)
      return () => ({
        ...clip,
        gain: gain.input.valueAsNumber,
        pan: pan.input.valueAsNumber,
        mute: off.checked,
      })
    })
    editor.onsubmit = (e) => {
      e.preventDefault()
      const next = {
        ...film,
        audio: { ...film.audio!, clips: rows.map((r) => r()) },
      }
      void apply(next).catch(showError)
    }
  }
  return { show, unlock }
}
