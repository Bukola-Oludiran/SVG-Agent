import {parseArgs} from 'node:util'
import {resolve} from 'node:path'
import {z} from 'zod'
import {Catalog} from './catalog.ts'
import {stats,nameSchema,compactScenes,scenes} from './model.ts'
import {lstatSync} from 'node:fs'
import {separate} from './files.ts'
import {save} from './save.ts'
import {retake} from './retake.ts'
import {restore} from './restore.ts'
import {recordingSources} from './voices.ts'
import {exportSource} from './source.ts'

const help = `svg-agent storage
  save FILE --name ID --from DIR [--scene files|return|station|lantern|farewell|umbra|below|answer|passage|keeper] [--base ID]
       --overlay             apply just the supplied edited PNGs over the base
       --virtual            recover the PNGs indexed by movie.py --compact
       --proof DIR           trusted independent compact render of the same take
  retake FILE --base ID --name ID --answer-delay 0..12 [--plan]                below
  retake FILE --base ID --name ID [--delay 0..6] [--carrier oru|ama]
  retake FILE --base ID --name ID [--release-delay 0..6] [--arrival-delay 0..4]   station
  retake FILE --base ID --name ID [--load light|heavy] [--angle aisle|wing]      lantern study
  info FILE [--name ID]      report logical size, catalog size and changes
  restore FILE --name ID --out NEW_DIR [--plan]
  shot FILE --name ID --frames 230-260 --agent DIR --out NEW_DIR [--camera main] [--plan]
       open a range in OpenToonz using the trusted local agent directory
  verify FILE --name ID [--quick]
       --camera river|tower|close|main|lamp|signal|shadow|glass   choose one camera
       --frames 36,52-60 --levels Rear,Front    extract only selected cells
  source FILE --name ID --out NEW_DIR          export saved renderer sources
  --jobs 1..8    simultaneous drawings (default 2)
  --reserve-mib N    space to leave free (default 1024)
`
const flags={
  save:['name','from','scene','base','overlay','proof','virtual','jobs','reserve-mib'],
  retake:['name','base','answer-delay','plan','delay','carrier','load','angle','release-delay','arrival-delay','jobs','reserve-mib'],
  info:['name'],
  restore:['name','out','plan','camera','frames','levels','jobs','reserve-mib'],
  shot:['name','out','frames','agent','plan','camera','jobs','reserve-mib'],
  verify:['name','quick','camera','frames','levels','jobs'],
  source:['name','out','reserve-mib']
}
function direction(input?:string){
  if(input===undefined)return
  if(!/^(?:[0-9]|1[0-2])$/.test(input))throw Error('Use --answer-delay with an integer from 0 through 12')
  return Number(input)
}
export async function storageCommand(args:string[]){
  if(!args.length||args[0]==='help'||args.includes('--help')){console.log(help);return}
  const command=args[0] as keyof typeof flags
  if(!Object.hasOwn(flags,command))throw Error('Use storage help')
  const options=Object.fromEntries(flags[command].map(k=>[k,{type:
    ['overlay','plan','quick','virtual'].includes(k)?'boolean' as const:'string' as const}]))
  const {values:v,positionals}=parseArgs({args:args.slice(1),options,allowPositionals:true,strict:true})
  if(positionals.length!==1)throw Error('Give one catalog filename')
  function value(k:string,required=false){
    const x=v[k]
    if(required&&!x)throw Error('Supply --'+k)
    return x as string|undefined
  }
  const name=value('name',command!=='info')!
  const reserve=z.coerce.number().int().min(0).max(2**30).parse(v['reserve-mib']??1024)*2**20
  const jobs=z.coerce.number().int().min(1).max(8).parse(v.jobs??2)
  const common={name,jobs,progress:(n:number,total:number)=>{
    if(n%20===0||n===total)console.error(n+'/'+total+' drawings')
  }}
  const target=resolve(positionals[0]!)
  if(name!==undefined)nameSchema.parse(name)
  const base=value('base',command==='retake'||!!v.overlay)
  if(base!==undefined){
    nameSchema.parse(base)
    if(!lstatSync(target,{throwIfNoEntry:false}))throw Error('Missing base catalog '+target)
  }
  const scene=z.enum(['files',...scenes.options]).parse(v.scene??'files')
  if(command==='save'){
    separate(value('from',true)!,target)
    if(v.proof)separate(value('proof')!,target)
    if((v.proof||v.virtual)&&!compactScenes.safeParse(scene).success)throw Error('Choose --scene return, station, lantern, farewell, umbra or below for compact records')
    if(v.proof&&v.virtual)throw Error('Choose a proof or virtual cels')
    if(v.overlay&&scene!=='files')throw Error('Use file mode for an overlay')
  }
  const db=new Catalog(target,command==='save'||command==='retake'&&!v.plan,reserve)
  let result:unknown
  try{
    switch(command){
      case 'info': result={catalogBytes:db.size(),revisions:(name?[name]:db.names()).map(k=>stats(db.open(k)))};break
      case 'retake': result=await retake(db,{...common,base:base!,carrier:value('carrier'),load:value('load'),angle:value('angle'),
        answerDelay:direction(value('answer-delay')),plan:!!v.plan,
        releaseDelay:v['release-delay']===undefined?undefined:Number(v['release-delay']),
        arrivalDelay:v['arrival-delay']===undefined?undefined:Number(v['arrival-delay']),
        delay:v.delay===undefined?undefined:Number(v.delay)});break
      case 'save': result=await save(db,{...common,input:value('from',true)!,base,scene,
        overlay:!!v.overlay,virtual:!!v.virtual,proof:value('proof')});break
      case 'shot': {
        const {shot}=await import('./shot.ts')
        result=await shot(db,{...common,reserve,camera:value('camera'),frames:value('frames',true)!,
          out:value('out',true)!,agent:value('agent'),plan:!!v.plan})
        break
      }
      case 'source': {
        const snapshot=db.open(name),ref=snapshot.doc.source
        if(!ref)throw Error('No procedural source in this revision')
        const media=recordingSources(db,snapshot)
        result=await exportSource({data:db.bytes(ref),media},value('out',true)!,reserve)
        break
      }
      default: result=await restore(db,{...common,reserve,camera:value('camera'),frames:value('frames'),
        levels:value('levels'),plan:!!v.plan,quick:!!v.quick,out:value('out',command==='restore')})
    }
    console.log(JSON.stringify(result,null,2))
  }finally{db.close()}
}
