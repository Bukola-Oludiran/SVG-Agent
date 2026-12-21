// Offline section exercise. Rebuild the projected points from SVG Agent
// each time a new drawing study is generated. No character art is embedded.
import assert from 'node:assert/strict'
export function projectTurns(camera,lengthenLens) {
  // Rotate a cylinder about its midpoint. Use the engine to sample the axis,
  // the circular sections, their extrema and both tangent generators.
  const close=camera({target:[0,0,0],projection:'perspective',distance:6,
    azimuth:0,elevation:0,roll:0,fov:2*Math.atan(.5)*180/Math.PI})
  const far=camera(lengthenLens(close.view,2))
  const parallel=camera({...close.view,projection:'orthographic',span:6})
  const r=.54,sections=[-2,-1.74,-1,0,1,1.74,2],round=v=>+v.toFixed(3)
  const check=(x,y)=>assert.ok(Math.abs(x-y)<1e-6,`Projection mismatch ${x} and ${y}`)
  return [close,far,parallel].map(cam=>{
    const d=cam.ortho?Infinity:cam.view.distance
    const project=p=>cam.project(p).p.map(v=>240*v)
    return Array.from({length:91},(_,angle)=>{
      const t=angle*Math.PI/180,s=Math.sin(t),c=Math.cos(t)
      const axis=u=>[u*c,0,u*s]
      const a=axis(-2),b=axis(2),x0=project(a)[0],x1=project(b)[0]
      const span=(x1-x0)/320,ratio=cam.ortho?1:cam.depth(a)/cam.depth(b)
      check(Math.hypot(...a.map((n,i)=>n-b[i])),4)
      check(span,c/(1-(2*s/d)**2))
      check(ratio,(1+2*s/d)/(1-2*s/d))
      const capOnly=angle===90||d*c<=r
      const cap=cam.ortho?angle>0:s*d>2
      const tangent=capOnly?1:r/(d*c)
      const slices=sections.map(u=>{
        const rim=q=>project([u*c-r*s*q,r*Math.sqrt(Math.max(0,1-q*q)),u*s+r*c*q])
        const front=rim(1)[0],back=rim(-1)[0]
        const x=(front+back)/2,rx=Math.abs(front-back)/2
        const [top,ry]=rim(r*c/(d-u*s))
        const [tx,ty]=rim(tangent)
        check(x,top)
        // Check the conic against points on the 3D ring, independently
        // of the SVG arc chosen to represent its visible part.
        if(rx>1e-6)for(const q of [-.8,-.25,.5,tangent]){
          const [xx,yy]=rim(q)
          check(((xx-x)/rx)**2+(yy/ry)**2,1)
        }
        const sweep=front>x?1:0
        const large=(front-x)*(tx-x)<-1e-8?1:0
        return [round(x),round(rx),round(ry),round(tx),round(ty),sweep,large]
      })
      return [round(x0),round(x1),round(100*c),round(100*span),round(ratio),capOnly?2:cap?1:0,slices]
    })
  })
}

function mountProjection(host,table) {
  if(!host)return
  const root=host.attachShadow({mode:'open'})
  root.innerHTML=`<style>
  :host{display:block;max-width:820px;margin:22px 0 27px;color:#1b2c3f;background:#fffefa;border:1px solid #d6dacd;border-radius:7px;container-type:inline-size;overflow:hidden;font:14px/1.4 system-ui,sans-serif;--red:#b94024;--ink:#1b2c3f}
  *{box-sizing:border-box}
  header,.line,.tabs,label,.readings,.views{display:flex;align-items:center}
  header{padding:15px 18px 12px;gap:8px;justify-content:space-between;flex-wrap:wrap}
  b{font-weight:650}header>b{font-size:16px;letter-spacing:-.25px}
  label{gap:7px;cursor:pointer}input{accent-color:var(--red);cursor:pointer;margin:0}
  .views{background:#f2f3ea;border-block:1px solid #dce1d5;align-items:stretch}
  .part{width:70%;min-width:0}.part.side{width:30%;border-left:1px solid #dce1d5}
  .name{margin:11px 13px 0;font:600 11px/1.3 ui-monospace,monospace;text-transform:uppercase;letter-spacing:1px;color:#475760}
  svg{display:block;width:100%;height:auto}svg text{font:600 13px ui-monospace,monospace}
  .control{padding:16px 18px 14px}
  .tabs{background:#edf0eb;border-radius:5px;gap:2px;padding:3px;margin-bottom:15px}
  button{font:600 13px system-ui;border:0;border-radius:3px;padding:8px 4px;cursor:pointer;color:var(--ink);background:none}
  .tabs button{flex:1}button[aria-pressed=true]{background:#1b2c3f;color:white}
  button[aria-pressed=false]:hover{background:#dee5de}
  .line{gap:13px}.line b{font-size:13px}.line output{text-align:right;min-width:41px;color:var(--red);font:700 16px ui-monospace,monospace}
  input[type=range]{flex:1;min-width:40px;height:24px}
  .readings{align-items:stretch;border-block:1px solid #dee2d6}
  .readings>div{flex:1;padding:11px 14px 13px;font-size:12px;color:#395061}
  .readings>div+div{border-left:1px solid #dee2d6}
  .readings strong{display:block;margin-top:5px;font:500 24px/1 ui-monospace,monospace;letter-spacing:-1px;color:var(--ink)}
  .readings>div:nth-child(2) strong{color:var(--red)}
  p{font-size:14px;line-height:1.45;margin:12px 18px 15px}
  details{padding:0 18px 14px}summary{cursor:pointer;color:#2546a3;font-weight:600;font-size:13px}
  details p{margin:9px 0 3px;color:#3a4c5d;font-size:13px}
  @container(max-width:520px){
   .part{width:68%}.part.side{width:32%}.name{font-size:9px;letter-spacing:.2px;margin:9px 8px 0}
   header{padding:11px 12px}header>b{font-size:15px}label{font-size:12px}
   .control{padding:10px 10px}.tabs{margin:0 0 10px}.tabs button{font-size:12px}
   .readings>div{padding:9px;font-size:11px}.readings strong{font-size:20px}
   .line{gap:7px}.line b{font-size:12px}.line output{font-size:13px;min-width:32px}
   p{font-size:13px;margin:11px 12px}details{padding:0 12px 12px}
  }
  @container(max-width:362px){
   .tabs button{font-size:11px;padding-block:9px}.readings strong{font-size:17px}.readings>div{padding:8px 6px}
   .readings span{display:block;min-height:32px}.name{font-size:8px}
  }
  </style>
  <header><b>Turn one solid</b><label><input id="through" type="checkbox" checked> Draw through</label></header>
  <div class="views">
    <div class="part"><div class="name">Camera view</div><svg id="view" viewBox="0 0 480 210" role="img" aria-label="Cylinder and projected axis"></svg></div>
    <div class="part side"><div class="name">From above</div><svg id="plan" viewBox="0 0 206 210" role="img" aria-label="Cylinder of fixed length seen from above"></svg></div>
  </div>
  <div class="control">
    <div class="tabs" role="group" aria-label="Projection">
      <button type="button" aria-pressed="true">Near</button><button type="button" aria-pressed="false">2× farther</button><button type="button" aria-pressed="false">Parallel</button>
    </div>
    <div class="line"><label for="angle"><b>Turn</b></label><input id="angle" type="range" min="-90" max="90" step="1" value="60"><output for="angle" id="degrees">60°</output></div>
  </div>
  <div class="readings"><div><span>Across the plane</span><strong id="across"></strong></div><div><span>Projected axis</span><strong id="apparent"></strong></div><div><span>End scale ratio</span><strong id="size"></strong></div></div>
  <p id="prompt" aria-live="polite"></p>
  <details><summary>Read the measurements</summary>
  <p>The centers stay four units apart. At 0° the axis is parallel to the picture plane. A positive turn brings the red end closer. A negative turn brings the blue end closer.</p>
  <p><b>Across the plane</b> shows the part of the axis perpendicular to the viewing direction. <b>Projected axis</b> compares the screen distance between the two centers with the same distance at 0°. Both include hidden points.</p>
  <p><b>End scale ratio</b> compares equal upright marks at the near and far centers. The two perspective cameras are six and twelve units from the midpoint. The lens keeps the midpoint plane at the same scale. Parallel projection keeps all depths at that scale.</p>
  <p>Use the same check on a real drawing. Mark both joints, project each section and trace the nearer contour over the farther one. Check the visible length again with the guides hidden.</p>
  </details>`
  const get=id=>root.getElementById(id)
  const tabs=Array.from(root.querySelectorAll('button'))
  const blue='#214b74',red='#c34a2b',ink='#183348'
  const ring=(j,attr)=>`<ellipse cx="${j[0]}" cy="0" rx="${j[1]}" ry="${j[2]}" ${attr}/>`
  const dot=(x,color)=>`<circle cx="${x}" cy="0" r="5.6" fill="${color}" stroke="#fffdf4" stroke-width="2.1"/>`
  const arc=(j,down)=>{
    const [,rx,ry,x,y,side,large]=j
    return (rx?`A${rx} ${ry} 0 ${large} ${down?side:1-side} `:'L')+x+' '+(down?y:-y)
  }
  let camera=0
  function update(){
    const angle=Number(get('angle').value),rev=angle<0,sign=rev?-1:1
    const guides=get('through').checked
    const [a,b,across,projected,ratio,cap,rings]=table[camera][Math.abs(angle)]
    const lo=rev?red:blue,hi=rev?blue:red
    let solid=''
    if(cap!==2){
      const stripColors=[lo,'url(#light)','url(#light)','url(#light)','url(#light)',hi]
      for(let i=0;i<rings.length-1;i++){
        const l=rings[i],h=rings[i+1]
        const d=`M${l[3]} ${-l[4]}L${h[3]} ${-h[4]}${arc(h,true)}L${l[3]} ${l[4]}${arc(l,false)}Z`
        solid+=`<path d="${d}" fill="${stripColors[i]}" stroke="${ink}" stroke-width="1.55" stroke-linejoin="round"/>`
      }
    }
    if(cap)solid+=ring(rings[6],`fill="${hi}" stroke="${ink}" stroke-width="2.2"`)
    if(guides){
      const behind=rings.map(j=>ring(j,'fill="none" stroke="#23485e" stroke-width="1.5" stroke-dasharray="5 4"')).join('')
      solid+=`<g opacity=".82" stroke-linecap="round">
        <path d="M${a} 0H${b}" stroke="#fffef5" stroke-width="5"/>
        <path d="M${a} 0H${b}" stroke="${ink}" stroke-dasharray="9 5" stroke-width="2.2"/>
        ${behind}
        <path d="M${a} 8V85 M${b} 8V85" stroke="#356c7a" stroke-width="1.5" stroke-dasharray="4 5"/>
        <path d="M${a} 81H${b} M${a} 76v10 M${b} 76v10" stroke="#ab432a" stroke-width="2.6"/></g>${dot(a,lo)+dot(b,hi)}`
    }
    get('view').innerHTML=`<defs>
      <linearGradient id="light" x1="0" y1="0" x2="0" y2="1">
       <stop stop-color="#b4d5ce"/><stop offset=".26" stop-color="#f5f3db"/>
       <stop offset=".53" stop-color="#e2ead7"/><stop offset=".82" stop-color="#97bbb2"/><stop offset="1" stop-color="#719591"/>
      </linearGradient>
      <pattern id="grid" patternUnits="userSpaceOnUse" width="24" height="24" x="0" y="0"><circle cx="1" cy="1" r="1.1" fill="#c5d1c5"/></pattern>
      </defs><g transform="translate(240 99) scale(${sign} 1)">
      <rect x="-240" y="-96" width="480" height="200" fill="url(#grid)"/>${solid}</g>`
    get('plan').innerHTML=`<g transform="translate(103 94)">
       <circle r="69" fill="none" stroke="#afbfbb" stroke-dasharray="4 4" stroke-width="1.5"/>
       <path d="M-94 0H94 M0 -82V83" stroke="#bbc8c2" fill="none" stroke-width="1.3"/>
       <g transform="rotate(${angle})"><rect x="-69" y="-18.63" width="138" height="37.26" fill="#d1e3d9" stroke="${ink}" stroke-width="1.8"/>
        <path d="M-34.5 -18.63v37.26 M0 -18.63v37.26 M34.5 -18.63v37.26" stroke="#698d8a" fill="none"/>
        <path d="M-69 0H69" stroke="${ink}" stroke-width="1.9" stroke-dasharray="4 3"/>
        <path d="M-64.5 -18.63v37.26" stroke="${blue}" stroke-width="9"/><path d="M64.5 -18.63v37.26" stroke="${red}" stroke-width="9"/>
        ${dot(-69,blue)+dot(69,red)}</g>
       <path d="M0 83l-5 8h10z" fill="${ink}"/><text x="0" y="106" text-anchor="middle" fill="${ink}">CAMERA</text>
    </g>`
    get('degrees').value=angle+'°'
    get('across').textContent=across.toFixed(1)+'%'
    get('apparent').textContent=projected.toFixed(1)+'%'
    get('size').textContent=ratio.toFixed(2)+'×'
    const near=rev?'blue':'red'
    get('prompt').textContent=angle===0?'The axis lies across the picture plane. Turn either end toward the camera. Both centers stay four units apart.':
      Math.abs(angle)===90?'The two centers project to one point. The axis still measures four units. Only the '+near+' cap faces the camera.':
      cap===2?'The '+near+' cap hides the entire side. The centers still project to different points. Switch off Draw through to check the overlap.':
      camera===2?'The ends have equal scale. The turn alone shortens the axis on the page. Compare the same angle with Near.':
      !cap?'The '+near+' end is closer, but its outside face is still hidden. Increase the turn until the cap appears.':
      camera===1?'The farther camera reduces the size difference between the ends. The axis keeps the same angle. Compare with Near.':
      'The '+near+' end is closer. Keep the turn fixed and select 2× farther. Watch the end sizes change while the angle stays the same.'
    get('view').setAttribute('aria-label',`Cylinder at ${angle} degrees. The projected axis measures ${projected.toFixed(1)} percent of its side view. ${guides?'Hidden sections shown.':'Visible contours only.'}`)
  }
  tabs.forEach((b,i)=>b.onclick=()=>{
    camera=i
    tabs.forEach((item,n)=>item.setAttribute('aria-pressed',String(n===i)))
    update()
  })
  get('angle').oninput=get('through').onchange=update
  update()
}
export function projectionScript(camera,lengthenLens) {
  const table=projectTurns(camera,lengthenLens)
  return 'const attachProjection=host=>('+mountProjection.toString()+')(host,'+JSON.stringify(table)+');'
}
