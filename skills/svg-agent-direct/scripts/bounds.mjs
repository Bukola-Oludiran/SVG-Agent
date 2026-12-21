// A film camera can look past a nominal SVG viewport. Report the required
// overhang separately from the question of what actually fills that area.
import {readFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import assert from 'node:assert/strict'
const {values:flags,positionals:args}=parseArgs({allowPositionals:true,options:{
  check:{type:'boolean'},json:{type:'boolean'},strict:{type:'boolean'},help:{type:'boolean',short:'h'}
}})
const usage='film.sh bounds FILM.json [--json] [--strict]  |  film.sh bounds --check'
if(flags.help){console.log(usage);process.exit(0)}
const root=process.env.SVG_AGENT_DIR
if(!root)throw Error('Run this through film.sh')
const {parseFilm,cameraAt,cameraRect}=await import(pathToFileURL(join(root,'src/film/core.ts')).href)
function report(film){
  let start=0
  const shots=film.shots.map(shot=>{
    const asset=film.projects[shot.project].asset
    const svg=asset.kind==='svg'
    const tag=svg?asset.source.match(/<svg\b[^>]*>/i)?.[0]??'':''
    const overflow=svg?tag.match(/\soverflow\s*=\s*['"]([^'"]+)['"]/i)?.[1]?.trim()??'unset':null
    const sides=['left','top','right','bottom']
    const extra=[0,0,0,0],worst=[null,null,null,null]
    let count=0,first=null,last=null
    for(let f=0;f<shot.durationFrames;f++){
      const q=cameraRect(film,cameraAt(shot,f))
      const margins=[-q.x,-q.y,q.x+q.width-film.width,q.y+q.height-film.height]
      if(!margins.every(Number.isFinite))throw Error('Invalid projection in '+shot.id+' at '+f)
      if(margins.some(x=>x>1e-6)){
        first??=start+f;last=start+f;count++
      }
      margins.forEach((x,i)=>{
        if(x>1e-6&&x>extra[i]){extra[i]=x;worst[i]=start+f}
      })
    }
    const required=Object.fromEntries(sides.map((s,j)=>[s,Math.ceil(extra[j])]))
    const frames=Object.fromEntries(sides.map((s,j)=>[s,worst[j]]))
    const risk=svg&&count>0&&overflow!=='visible'
    const out={id:shot.id,kind:asset.kind,start,frames:shot.durationFrames,outside:count,first,last,required,extreme:frames,overflow,risk}
    start+=shot.durationFrames
    return out
  })
  return {frames:start,shots,flagged:shots.filter(s=>s.risk).length}
}
function test(){
  const make=(tag,keys,count=3,kind='svg')=>({
    width:200,height:120,projects:{plate:{asset:{kind,source:tag}}},shots:[
      {id:'test',project:'plate',durationFrames:count,camera:keys}]
  })
  const a={frame:0,x:100,y:60,scale:1},b={...a,frame:2,scale:.5}
  const base=report(make('<svg/>',[a]))
  assert.equal(base.shots[0].outside,0)
  const missing=report(make('<svg width="200" height="120">',[a,b]))
  assert.equal(missing.flagged,1)
  assert.deepEqual(missing.shots[0].required,{left:100,top:60,right:100,bottom:60})
  assert.equal(missing.shots[0].first,1)
  const visible=report(make('<svg overflow="visible">',[a,b]))
  assert.equal(visible.flagged,0)
  assert.deepEqual(visible.shots[0].required,missing.shots[0].required)
  const off=make("<svg overflow='hidden'>",[{...a,x:150,y:25}])
  off.shots.unshift({id:'lead',project:'plate',durationFrames:7,camera:[a]})
  const side=report(off).shots[1]
  assert.deepEqual(side.required,{left:0,top:35,right:50,bottom:0})
  assert.equal(side.extreme.top,7)
  assert.equal(side.risk,true)
  assert.equal(report(make('',[{...a,scale:.5}],1,'mesh')).flagged,0)
  assert.equal(report(make('<svg/>',[{...a,scale:2}])).shots[0].outside,0)
  console.log(JSON.stringify({ok:true,scenarios:6}))
}
if(flags.check)test()
else{
  if(args.length!==1)throw Error(usage)
  const out=report(parseFilm(JSON.parse(readFileSync(args[0],'utf8'))))
  if(flags.json)console.log(JSON.stringify(out))
  else{
    console.log('Camera bounds · '+out.frames+' frames. Frame 0 is the first. Distances are in composition units.')
    for(const s of out.shots){
      const range=s.outside?' · '+s.outside+' beyond the field, first '+s.first+', last '+s.last:' · inside'
      console.log(s.id+range)
      if(!s.outside)continue
      console.log('  '+Object.entries(s.required).map(([name,value])=>name+' '+value+(value?' at '+s.extreme[name]:'')).join(' · '))
      console.log('  '+(s.kind==='svg'?'Root overflow '+s.overflow+(s.risk?'. Check for clipping.':'. Inspect the painted edges.'):'Check coverage in the rendered shot.'))
    }
    console.log('Inspect the actual frames. This geometry check cannot prove painted coverage, CSS behavior or artistic intent.')
  }
  if(flags.strict&&out.flagged)process.exitCode=1
}
