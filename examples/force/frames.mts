/** Editable, camera-registered vector exposures. Preserve the lookup
 * between each actor, replay source, vector group and Xsheet column. */
import {existsSync,mkdirSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {example} from '../../src/construction/library.ts'
import {figureItem} from '../../src/construction/pose.ts'
import {forceSource} from '../../src/tools/force-cli.ts'
import {forceRule} from '../../src/construction/force/policy.ts'
import {studyView} from '../../src/construction/force/view.ts'
import {studyLayers} from '../../src/construction/force/drawing.ts'
import {benchMotion,timing,listenMotion,listening} from '../../src/construction/force/timing.ts'

const root=resolve(process.argv[2]!)
if(existsSync(root))throw Error('Choose a new folder.')
for(const paired of [false,true]){
  const title=paired?'Workshop':'Transfer'
  const clock=paired?listening:timing
  const [w,h]=paired?[1376,1080]:[1080,1440]
  const dim=paired?'1376 1080':'660 880'
  const cast=(paired?['Oru','Ama']:['Oru']).map((id,i)=>{
    const actor=figureItem.parse(example(i?'ama':'oru-ready').plan.items[0])
    mkdirSync(resolve(root,title,id),{recursive:true})
    return {actor,id,motion:paired?listenMotion(actor):benchMotion(actor)}
  })
  mkdirSync(resolve(root,title,'SVG'))
  for(let f=0;f<clock.frames;f++){
    const n=String(f).padStart(3,'0')
    let contents=''
    for(const {actor,id,motion} of cast){
      const {request,view}=motion(f)
      const shot=forceSource.parse({
        format:'force-study/v1',actor,request,frame:f,
        view:{...view,shape:forceRule,...(paired?{azimuth:38,pass:'ink'}:{pass:'color'})},
      })
      writeFileSync(resolve(root,title,id,n+'.json'),JSON.stringify(shot,null,2)+'\n',{flag:'wx'})
      const model=studyView(shot.actor,shot.request,shot.view)
      if(model.mirror!==1)throw Error('Use the right-hand take for these cameras.')
      const move=paired?` transform="translate(${id==='Oru'?11:705} 84)"`:''
      contents+=`<g id="${id}"${move}>`
      for(const [name,art] of studyLayers(model)){
        if(art)contents+=`<g id="${paired?id:''}${name}">${art}</g>`
      }
      contents+='</g>'
    }
    const file=`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${dim}" stroke-linecap="round" stroke-linejoin="round"><title>${title} / ${n}</title>${contents}</svg>`
    writeFileSync(resolve(root,title,'SVG',n+'.svg'),file,{flag:'wx'})
  }
  console.log(title,clock.frames,'camera drawings,',clock.frames*cast.length,'replay sources')
}
