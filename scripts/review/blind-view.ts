const {
  fps,
  review,
  takes,
}: { fps: number; review: string; takes: string[][] } = JSON.parse(
  document.querySelector('#data')!.textContent!,
)
const range = document.querySelector('input')!,
  play = document.querySelector('#play')!,
  speed = document.querySelector<HTMLSelectElement>('#speed')!
let timer = 0
const grades = ['connection', 'drawing', 'acting']
const panels = takes.map((frames, i) => {
  const card = document.createElement('article')
  const title = document.createElement('h2')
  title.textContent = 'Take ' + (i + 1)
  const img = new Image()
  img.alt = title.textContent
  card.append(title, img)
  const choices = grades.map((name, j) => {
    const label = document.createElement('label')
    label.textContent = ['Connection', 'Drawing quality', 'Acting'][j]!
    const select = document.createElement('select')
    select.required = true
    select.name = name + i
    select.add(new Option('Choose…', ''))
    for (const value of ['accept', 'rework', 'unsure'])
      select.add(new Option(value[0]!.toUpperCase() + value.slice(1), value))
    label.append(select)
    card.append(label)
    return select
  })
  document.querySelector('main')!.append(card)
  return { frames, img, choices }
})
range.max = String(takes[0]!.length - 1)
function draw(i: number) {
  range.value = String(i)
  document.querySelector('output')!.textContent =
    String(i + 1) + ' / ' + takes[0]!.length
  for (const p of panels) p.img.src = 'data:image/jpeg;base64,' + p.frames[i]
}
function pause() {
  clearInterval(timer)
  timer = 0
  play.textContent = 'Play'
}
function toggle() {
  if (timer) return pause()
  play.textContent = 'Pause'
  timer = window.setInterval(
    () => draw((Number(range.value) + 1) % takes[0]!.length),
    1000 / (fps * Number(speed.value)),
  )
}
play.addEventListener('click', toggle)
speed.onchange = () => {
  if (timer) {
    pause()
    toggle()
  }
}
range.oninput = () => {
  pause()
  draw(Number(range.value))
}
document.querySelector('form')!.onsubmit = (e) => {
  e.preventDefault()
  pause()
  const data = {
    version: 1,
    review,
    takes: panels.map((p) =>
      Object.fromEntries(grades.map((v, j) => [v, p.choices[j]!.value])),
    ),
    notes: document.querySelector('textarea')!.value,
  }
  const a = document.createElement('a')
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }),
  )
  a.download = 'ballot.json'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 5000)
}
draw(0)
export {}
