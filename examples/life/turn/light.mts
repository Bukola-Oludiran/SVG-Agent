type Cell={vectors:string,report:{mean:number,sun:[number,number,number]}}
declare const maps:Record<'oru'|'ama',Cell>[]
const elem=(s:string)=>document.getElementById(s)!
const az=elem('az') as HTMLInputElement,alt=elem('alt') as HTMLInputElement
const scale=180/Math.PI
const [x,y,z]=maps[0]!.oru.report.sun
const originalA=scale*Math.atan2(x,z),originalH=scale*Math.asin(y)
let angle=originalA,height=originalH
let actor:'oru'|'ama'='oru',bands=false,raf=0
function selected(k:string,on:boolean){elem(k).setAttribute('aria-pressed',String(on))}
async function normals(cell:Cell){
  const data=Uint8Array.from(atob(cell.vectors),ch=>ch.charCodeAt(0))
  const stream=new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate'))
  const pixels=new Int8Array(await new Response(stream).arrayBuffer())
  return {pixels,mean:cell.report.mean}
}
const renderers=['before','after'].map(id=>{
  const canvas=elem(id) as HTMLCanvasElement
  const ctx=canvas.getContext('2d',{alpha:false})!
  const im=ctx.createImageData(canvas.width,canvas.height)
  const out=im.data
  return (pixels:Int8Array,a:number,b:number,c:number)=>{
    if(pixels.length*4!==out.length*3)throw Error('Incompatible normal map size.')
    for(let j=0,i=0;j<pixels.length;j+=3,i+=4){
      const u=pixels[j]!,v=pixels[j+1]!,w=pixels[j+2]!
      if(u||v||w){
        const dot=(a*u+b*v+c*w)/127
        const t=bands?(dot<.074?.055:.916):Math.sqrt(Math.min(1,Math.max(0,(dot+.229)/1.229)))
        out[i]=68+181*t;out[i+1]=59+174*t;out[i+2]=83+130*t
      }else{out[i]=235;out[i+1]=229;out[i+2]=220}
      out[i+3]=255
    }
    ctx.putImageData(im,0,0)
  }
})
async function start(){
  const pair=async(k:'oru'|'ama')=>Promise.all(maps.map(q=>normals(q[k])))
  const data={oru:await pair('oru'),ama:await pair('ama')}
  function refresh(){
    const readings=data[actor]
    selected('oru',actor==='oru');selected('ama',actor==='ama')
    selected('soft',!bands);selected('steps',bands)
    elem('score').textContent=readings.map(z=>z.mean.toFixed(3)).join(' → ')
    elem('angle').textContent=angle.toFixed(1)+'°';elem('height').textContent=height.toFixed(1)+'°'
    cancelAnimationFrame(raf)
    raf=requestAnimationFrame(()=>{
      const a=angle/scale,b=height/scale
      for(const [j,paint] of renderers.entries())
        paint(readings[j]!.pixels,Math.cos(b)*Math.sin(a),Math.sin(b),Math.cos(b)*Math.cos(a))
    })
  }
  function reset(){
    angle=originalA;height=originalH
    az.value=angle.toFixed(1);alt.value=height.toFixed(1)
    refresh()
  }
  for(const name of ['oru','ama'] as const)elem(name).onclick=()=>{actor=name;refresh()}
  for(const name of ['steps','soft'])elem(name).onclick=()=>{bands=name==='steps';refresh()}
  elem('reset').onclick=reset
  az.oninput=()=>{angle=+az.value;refresh()};alt.oninput=()=>{height=+alt.value;refresh()}
  for(const canvas of Array.from(document.querySelectorAll('canvas'))){
    const update=(e:PointerEvent)=>{
      const box=canvas.getBoundingClientRect()
      az.value=String(170*(e.clientX-box.left)/box.width-85)
      angle=+az.value;refresh()
    }
    canvas.onpointerdown=e=>{if(e.button===0){canvas.setPointerCapture(e.pointerId);update(e)}}
    canvas.onpointermove=e=>{if(canvas.hasPointerCapture(e.pointerId))update(e)}
  }
  reset()
}
void start().catch(()=>{elem('score').textContent='Open this file in a recent browser.'})
