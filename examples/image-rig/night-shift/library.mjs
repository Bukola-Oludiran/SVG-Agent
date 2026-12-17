import { mkdirSync,readFileSync,writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { traceDesign,selected,face,move,group,views,expressions,palette } from './design.mjs'
import { hand,cuff,mug } from './studio.mjs'
import { sha256 } from '../../../scripts/image-rig/release.mjs'
import { render } from '../../../scripts/image-rig/review.mjs'

const [root,output]=process.argv.slice(2)
const {parts,hashes}=traceDesign()
const read=f=>readFileSync(join(root,f))
const ref=selected()
if(sha256(ref)!==JSON.parse(read('study.json')).source||
  JSON.stringify(hashes)!==JSON.stringify(JSON.parse(read('design.json')).landmarks.cutoutHashes))
  throw Error('Design changed')
mkdirSync(output)
const save=(name,content)=>writeFileSync(join(output,name),content,{flag:'wx'})
save('selected.png',ref)
const png=bytes=>'data:image/png;base64,'+bytes.toString('base64')
const svg=(w,h,body)=>'<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'" height="'+h+'" viewBox="0 0 '+w+' '+h+'">'+body+'</svg>'
const heads={}
for(const [i,v] of Object.keys(views).entries()){
  heads[v]={}
  for(const mood of expressions){
    const key=v+'-'+mood
    const ear=[-33,-23,-9,4,18][i]
    const art=svg(502,375,move(290,193,group('puff',parts['hair-back'])+
      group('face',face(v,mood,key))+group('phones',move(ear,0,parts.headset))))
    save(key+'.svg',art)
    heads[v][mood]=png(render(art,444).asPng())
  }
}
const hands={}
for(const name of ['open','wrapped','hook','release']){
  const art=svg(400,256,move(170,119,(name==='open'?'':group('drink',mug()))+
    move(name==='release'?-35:0,0,group('fingers',hand(name))+group('cuff',cuff()))))
  save('hand-'+name+'.svg',art)
  hands[name]=png(render(art,416).asPng())
}
function frame(dir,f){
  const bytes=read(dir+'/frame-'+String(f).padStart(6,'0')+'.png')
  const crop='<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="730" height="415" viewBox="270 453 730 415"><image width="1000" height="1000" xlink:href="'+png(bytes)+'"/></svg>'
  return png(render(crop,600).asPng())
}
const samples=[61,65,78,97,105,110,115,121].map(f=>({f,a:frame('movie',f),b:frame('later',f)}))
const video=dir=>'data:video/mp4;base64,'+read(dir+'/study.mp4').toString('base64')
const payload={heads,hands,palette,samples,selected:png(ref),videos:[video('movie'),video('later')]}
const page=readFileSync(new URL('review.html',import.meta.url),'utf8')
save('review.html',page.replace('/*payload*/',()=>JSON.stringify(payload)))
