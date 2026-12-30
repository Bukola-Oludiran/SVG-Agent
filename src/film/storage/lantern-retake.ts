/** Change the load or lens of a silent take without writing intermediate
 * cels. Before impact only the concealed ballast can differ. Update that
 * part of the action record even when the artwork stays identical. */
import type {Catalog} from './catalog.ts'
import {delta,detachMovies,digest,numberFor,stats,type Request,type Tree} from './model.ts'
import {lampRecord} from './layout.ts'
import {bundle} from './source.ts'
import {processDrawings,type Task} from './pool.ts'
import type {Options} from './save.ts'
import {actor} from '../../../examples/life/station/drawing.mts'
import {act,takeSchema} from '../../../examples/life/lantern/score.mts'
import {contact} from '../../../examples/life/lantern/shots.mts'
import {levels} from '../../../examples/life/lantern/stage.mts'
import type {Load} from '../../../examples/life/lantern/motion.mts'

type Change=Options&{base:string;load?:string;angle?:string}

function signature(tick:number,load:Load){
  const f=act(tick,load)
  return digest(JSON.stringify({tick,lamp:f.lamp,oru:actor(f.oru)}))
}

export async function lanternRetake(db:Catalog,o:Change){
  const before=db.size(),frames:number[]=[],tasks:Task[]=[],moviesInBase:string[]=[]
  let kept=0
  const snap=await db.append(o.name,async()=>{
    const base=db.open(o.base),source=base.doc.source
    if(!source||source.hash!==digest(await bundle()))throw Error('Use the engine saved with the base project')
    const tree:Tree=new Map(base.tree)
    const read=(path:string)=>{
      const f=base.tree.get(path)
      if(!f||!('blocks' in f)||f.bytes>1048576)throw Error('Check the original record '+path)
      return JSON.parse(db.bytes(f).toString())
    }
    const old=takeSchema.parse(read('Take.json'))
    if(old.performance==='film'||o.angle==='film')throw Error('Retake the aisle or wing study. Keep the story on the film take.')
    const take=takeSchema.parse({...old,performance:o.angle??old.performance,load:o.load??old.load})
    if(old.load===take.load&&old.performance===take.performance)throw Error('The take is unchanged')
    const write=(path:string,obj:unknown)=>tree.set(path,db.store([Buffer.from(JSON.stringify(obj)+'\n')]))
    moviesInBase.push(...detachMovies(tree))
    write('Take.json',take)
    for(const path of base.tree.keys()){
      if(/\.(wav|flac|aac|m4a|mp3|aiff?)$/i.test(path))throw Error('Use a silent study')
      const match=/^lamp\/records\/(\d{4})\.json$/.exec(path)
      if(!match)continue
      const original=read(path),row=lampRecord.parse(original)
      const {t,tick,view,width,pixel}=row
      if(!pixel||t!==Number(match[1])||row.part!==old.performance||JSON.stringify(old)!==JSON.stringify(row.take))
        throw Error('Mixed studies at '+path)
      const key=(k:string)=>view+'/inputs/'+k+'.'+numberFor(t)+'.png'
      for(const level of levels){
        const ref=tree.get(key(level))
        if(!ref||!('draw' in ref)||ref.draw.scene!=='lantern'||ref.draw.t!==t||ref.draw.pixel!==pixel||
           ref.level!==level||ref.hash!==row.layers[level]?.png)
          throw Error('Start with an unedited study. Preserve overlays separately at '+key(level))
      }
      if(old.performance===take.performance&&tick<contact){
        if(row.world!==signature(tick,old.load))throw Error('Action changed at '+path)
        write(path,{...original,take,world:signature(tick,take.load)})
        kept++
        continue
      }
      const job:Request={scene:'lantern',view,t,pixel,take}
      tasks.push({job,levels:[...levels],recordWidth:width,accept(data){
        const next=JSON.parse(data.Record!.toString()),r=lampRecord.parse(next)
        if(r.t!==t||r.tick!==tick||r.pixel!==pixel||r.width!==width||r.part!==take.performance||
          JSON.stringify(r.take)!==JSON.stringify(take))throw Error('Wrong study row at '+path)
        if(old.load===take.load&&row.world!==r.world)throw Error('The camera changed the action at '+path)
        const sizes:Record<string,number>={}
        for(const level of levels){
          const b=data[level]!,hash=digest(b)
          if(r.layers[level]?.png!==hash)throw Error('Wrong layer hash at '+key(level))
          sizes[level]=b.length
          if(hash!==tree.get(key(level))!.hash)tree.set(key(level),{level,draw:job,hash,bytes:b.length})
        }
        if(row.celBytes)next.celBytes=sizes
        write(path,next)
        frames.push(t)
      }})
    }
    if(!kept&&!tasks.length)throw Error('Missing lantern study records')
    await processDrawings(tasks,o.jobs,o.progress)
    return delta(o.name,base.doc.directories,tree,base,source)
  })
  return {...stats(snap),redrawn:tasks.length,reused:kept,moviesInBase,effects:false,
    frames:frames.sort((a,b)=>a-b),catalogBytes:db.size(),addedBytes:db.size()-before}
}
