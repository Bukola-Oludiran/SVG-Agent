const el = (id: string) => document.getElementById(id)!
const boot = JSON.parse(el('data').textContent!)
const video = document.querySelector('video')!,
  button = el('mark') as HTMLButtonElement
video.src = 'data:video/mp4;base64,' + boot.movie
let frame: number | null = null
let displayed: number | undefined
function paint(_: number, meta: VideoFrameCallbackMetadata) {
  displayed = meta.mediaTime
  video.requestVideoFrameCallback(paint)
}
if (typeof video.requestVideoFrameCallback === 'function')
  video.requestVideoFrameCallback(paint)
el('play').onclick = () => {
  if (video.paused)
    video.play().catch(() => (el('state').textContent = 'Playback unavailable'))
  else video.pause()
}
video.onplay = () => {
  button.disabled = frame !== null
  el('play').textContent = 'Pause'
}
video.onpause = () => {
  button.disabled = true
  el('play').textContent = 'Resume'
}
button.onclick = () => {
  if (frame !== null || video.paused) return
  frame = Math.min(
    boot.length - 1,
    displayed === undefined
      ? Math.floor(video.currentTime * boot.fps)
      : Math.round(displayed * boot.fps),
  )
  button.disabled = true
  el('state').textContent = 'Moment saved'
}
document.onkeydown = (e) => {
  if (e.code === 'Space' && !video.paused) {
    e.preventDefault()
    button.click()
  }
}
video.onended = () => {
  document.querySelector('section')!.hidden = false
  document.querySelector('h2')!.textContent = boot.question
  el('play').hidden = true
  el('state').textContent =
    frame === null ? 'No moment marked' : 'Frame ' + frame
}
el('save').onclick = () => {
  const answer = document.querySelector('textarea')!.value.trim()
  if (!answer) {
    el('state').textContent = 'Enter a response first'
    return
  }
  const a = document.createElement('a')
  a.href = URL.createObjectURL(
    new Blob(
      [
        JSON.stringify({
          version: 1,
          revision: boot.revision,
          response: { frame, answer },
          accepted: [],
        }),
      ],
      { type: 'application/json' },
    ),
  )
  a.download = 'first-view.json'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}
export {}
