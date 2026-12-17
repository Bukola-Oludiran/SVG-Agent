// Each SVG loads as an image. No markup from the drawing runs in this page.
export function reviewPage(report,panels) {
  const frames=report.sweeps.reduce((n,s)=>n+s.samples.length,0)
  const data=JSON.stringify(panels).replaceAll('<','\\u003c')
  return `<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:">
<title>Under the drawing · SVG-Agent</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#f8f4e9;color:#25192e;font:16px/1.45 system-ui,sans-serif}
header{background:#25192e;color:#fff7df}header div,main{width:min(1100px,93%);margin:auto}
header div,footer,section{display:flex;align-items:center;gap:14px}header div{justify-content:space-between;padding:16px 0}
b,small{font:700 12px ui-monospace,monospace;letter-spacing:.09em;text-transform:uppercase}header b{color:#88f5d7}
main{display:grid;grid-template-columns:1fr 1.5fr;gap:5%;padding:4vh 0}
h1{font-size:clamp(38px,5vw,76px);line-height:.93;letter-spacing:-.065em;margin:20px 0}
p{margin:16px 0 28px}nav{display:flex;gap:7px;flex-wrap:wrap}
button{font:inherit;font-size:14px;font-weight:650;cursor:pointer;border:1px solid #b9afad;border-radius:24px;padding:9px 15px;background:transparent;color:inherit}
button[aria-pressed=true],#play{color:white;background:#25192e;border-color:#25192e}
button:hover{border-color:#fa5128}figure{margin:0;min-width:0}.stage{position:relative;aspect-ratio:1;background:white;border-radius:22px;overflow:hidden}
img{display:block;position:absolute;width:100%;height:100%}#map{opacity:.62}#map[hidden]{display:none}
#label{position:absolute;left:15px;top:15px;color:white;background:#25192e;padding:8px 12px;border-radius:20px}
#label.warn{background:#a42d18}section{margin:15px 0}input{flex:1;accent-color:#f04e2c;min-width:40px}
footer{margin-top:27px;flex-wrap:wrap}#note{font-size:14px;min-height:40px}aside{font-size:14px;padding-top:18px}
@media(max-width:740px){main{display:flex;flex-direction:column;padding:12px 0;gap:14px}h1{margin:6px 0}
p{margin:9px 0;font-size:14px}button{font-size:13px;padding:6px 10px}header div{padding:10px 0}
small,b{font-size:10px}aside,footer{margin:8px 0;padding:0;font-size:12px}section{margin:9px 0}}
</style>
<header><div><b>SVG-Agent &nbsp; / &nbsp; M100</b><small>Inferred · Review pending</small></div></header>
<main><article><h1>Under the drawing</h1>
<p>${report.edits.length} repairs · ${frames} motion samples${report.sleeve?' · 13 reach poses':''}<br>
${report.pass?'All automated checks passed.':'Check failed samples before use.'}</p>
<nav aria-label="Studies"></nav>
<footer><button id="overlay" aria-pressed="false">Show map</button><small>Mint · covered &nbsp; Red · gap</small></footer>
<aside>Maps show the full sweep or the sampled contacts.${report.sleeve?' Switch between Nia and Extra elbow at the same pose. Compare the upper sleeve.':''}</aside>
</article><figure><div class="stage"><img id="art" alt="Selected pose"><img id="map" hidden alt="Coverage map"><small id="label"></small></div>
<section><button id="play">Play</button><input aria-label="Pose" type="range" min="0" value="0"><small id="count"></small></section>
<figcaption id="note"></figcaption></figure></main>
<script>
const panels=${data}
const get=id=>document.getElementById(id)
const slider=document.querySelector('input'),nav=document.querySelector('nav')
let current,index=0,timer,step=1
const uri=svg=>'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg)
function show(i){
 index=i
 slider.value=i
 get('count').textContent=(i+1)+' / '+current.images.length
 get('art').src=uri(current.images[i])
 get('map').src=uri(Array.isArray(current.overlay)?current.overlay[i]:current.overlay)
 get('note').textContent=current.notes[i]
 get('label').textContent=current.control?'Fault sample':current.name.replaceAll('-',' ')
 get('label').className=current.control||!current.pass?'warn':''
}
function stop(){clearInterval(timer);timer=null;get('play').textContent='Play'}
function choose(p){
 stop()
 const keep=current?.images.length===p.images.length
 current=p
 slider.max=p.images.length-1
 ;[...nav.children].forEach((b,i)=>b.setAttribute('aria-pressed',panels[i]===p))
 show(keep?index:0)
}
for(const p of panels){
 const button=document.createElement('button')
 button.textContent=p.name.replaceAll('-',' ').replace(/^./,c=>c.toUpperCase())
 button.onclick=()=>choose(p)
 nav.append(button)
}
slider.oninput=()=>{stop();show(Number(slider.value))}
get('overlay').onclick=()=>{
 const map=get('map')
 map.hidden=!map.hidden
 get('overlay').textContent=map.hidden?'Show map':'Hide map'
 get('overlay').setAttribute('aria-pressed',!map.hidden)
}
get('play').onclick=()=>{
 if(timer)return stop()
 get('play').textContent='Pause'
 timer=setInterval(()=>{
 if(index===0)step=1
 if(index===current.images.length-1)step=-1
 show(index+step)
 },current.images.length===2?1100:current.images.length>8?90:165)
}
choose(panels[0])
</script></html>`
}
