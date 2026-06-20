interface RoundLog {
  round: number
  score: number
  pass: boolean
  summary: string
  issues: { severity: string; area: string; detail: string }[]
  appliedEdits: number
}
interface GenResult {
  svg: string
  variations: { name: string; svg: string }[]
  critiqueLog: RoundLog[]
  bestScore: number
  spec: { concept: string }
  error?: string
}

// SVG strings come from our own compiler (text already escaped) and are injected
// as markup. LLM-authored text (concept, summary, issues) is untrusted — escape it.
const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T
const briefEl = $<HTMLTextAreaElement>('brief')
const roundsEl = $<HTMLInputElement>('rounds')
const goEl = $<HTMLButtonElement>('go')
const statusEl = $('status')
const outEl = $('out')

let timer: number | undefined

function setBusy(on: boolean) {
  goEl.disabled = on
  if (on) {
    const t0 = Date.now()
    statusEl.innerHTML = '<div class="busy">generating… 0s</div>'
    timer = window.setInterval(() => {
      const s = Math.round((Date.now() - t0) / 1000)
      statusEl.innerHTML = `<div class="busy">generating… ${s}s</div>`
    }, 1000)
  } else {
    if (timer) clearInterval(timer)
    statusEl.innerHTML = ''
  }
}

function render(r: GenResult) {
  const variants = r.variations
    .map(
      (v) => `<div class="variant ${v.name}"><div class="v">${v.svg}</div><span>${v.name}</span></div>`,
    )
    .join('')

  const rounds = r.critiqueLog
    .map((c) => {
      const issues = c.issues
        .map(
          (i) =>
            `<div class="issue sev-${esc(i.severity)}">[${esc(i.severity)}] ${esc(i.area)}: ${esc(i.detail)}</div>`,
        )
        .join('')
      return `<div class="round">
        <div class="top"><span class="score">round ${c.round} · ${c.score}/100</span>
        ${c.pass ? '<span class="pill">pass</span>' : `<span class="pill">${c.appliedEdits} edits</span>`}</div>
        <div class="issue" style="color:#cfcfd8">${esc(c.summary)}</div>
        ${issues}
      </div>`
    })
    .join('')

  outEl.innerHTML = `
    <div class="stage">
      <div class="canvas">${r.svg}</div>
      <div>
        <div style="font-size:13px;color:#9a9aa8">${esc(r.spec.concept)}</div>
        <div style="margin-top:6px;font-weight:700">best score ${r.bestScore}/100</div>
        <div class="variants">${variants}</div>
      </div>
    </div>
    <div class="log"><h1 style="font-size:13px;margin:0 0 10px">critique log</h1>${rounds}</div>`
}

async function go() {
  setBusy(true)
  outEl.innerHTML = '<div class="empty">working…</div>'
  try {
    const res = await fetch('/api/generate', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ brief: briefEl.value, rounds: Number(roundsEl.value) }),
    })
    const data: GenResult = await res.json()
    if (!res.ok || data.error) {
      outEl.innerHTML = `<div class="err">${data.error ?? 'request failed'}</div>`
      return
    }
    render(data)
  } catch (e) {
    outEl.innerHTML = `<div class="err">${e instanceof Error ? e.message : String(e)}</div>`
  } finally {
    setBusy(false)
  }
}

goEl.addEventListener('click', go)
