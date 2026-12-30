/** Publish playable movies once, alongside one compact editable take.
 * The directory only becomes visible after encode and redraw checks pass. */
import {spawnSync} from 'node:child_process'
import {mkdirSync,readFileSync,readdirSync,renameSync,rmSync,statSync,writeFileSync,lstatSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {parseArgs} from 'node:util'
import {z} from 'zod'
import {takeSchema} from './score.mts'
import {levels} from './scene.mts'
import {levels as lampLevels} from '../lantern/stage.mts'
import {takeSchema as lampTake,limit as lampLimit,range} from '../lantern/score.mts'
import {levels as stationLevels} from '../station/scene.mts'
import {takeSchema as stationTake} from '../station/score.mts'
import {limit} from '../station/drawing.mts'
import {Catalog,fileDigest} from '../../../src/film/storage/catalog.ts'
import {inventory,stage} from '../../../src/film/storage/files.ts'
import {takeSchema as glassTake,range as bird} from '../below/score.mts'
import {takeSchema as shadowTake,range as reel} from '../umbra/score.mts'
import {takeSchema as signalTake,limit as duration,range as film} from '../farewell/score.mts'
import {digest,nameSchema,numberFor,compactScenes,cameras} from '../../../src/film/storage/model.ts'
import {restore} from '../../../src/film/storage/restore.ts'
import {save} from '../../../src/film/storage/save.ts'
import {register,trackPath} from '../../../src/film/storage/below-media.ts'
import {bundle} from '../../../src/film/storage/source.ts'

export const instructions='  produce --scene below --take Take.json --out NEW_DIR [--angles glass] [--first 1 --last '+bird.end+']\n'+
  '  produce --scene umbra --take Take.json --out NEW_DIR [--angles shadow] [--first 1 --last '+reel.end+']\n'+
  '  produce --scene farewell --take Take.json --out NEW_DIR [--angles signal] [--first 1 --last '+film.end+']\n'+
  '  produce --scene lantern --take Take.json --out NEW_DIR [--angles lamp] [--first 1 --last 1440]\n'+
  '  produce --scene station --take Take.json --out NEW_DIR [--angles main] [--first 1 --last 1110]\n'+
  '       [--effects] [--agent DIR for the complete OpenToonz scene] [--jobs 1 --batch 6]\n'+
  '  produce --scene return --take Take.json --out NEW_DIR [--name main] [--angles river,tower]\n'+
  '       [--first 1 --last 240 --width 3840 --cels 1920 --jobs 2 --batch 15 --crf 15 --verify-all]'
const numeric=(min:number,max:number)=>z.coerce.number().int().min(min).max(max)
const latest=Math.max(film.end,range.end,reel.end,bird.end)
const row=numeric(1,latest)
const options=z.object({
  scene:compactScenes,take:z.string().min(1),out:z.string().min(1),name:nameSchema.default('main'),
  angles:z.string().transform(s=>s.split(',')).pipe(
    z.array(cameras).min(1).max(3).refine(a=>new Set(a).size===a.length)).optional(),
  first:row.default(1),last:row.optional(),width:numeric(320,7680).multipleOf(32).default(3840),
  cels:numeric(32,3840).multipleOf(32).default(1920),jobs:numeric(1,8).optional(),
  agent:z.string().min(1).optional(),effects:z.boolean().default(false),
  batch:row.optional(),crf:numeric(1,51).default(15),'verify-all':z.boolean().default(false)
}).refine(o=>o.first<=(o.last??latest),'Start the range at or before the last frame')

async function setup({scene,take:file}:z.infer<typeof options>){
  const input:unknown=JSON.parse(readFileSync(file,'utf8'))
  if(scene==='below')return {take:glassTake.parse(input),view:'glass',count:bird.end,total:lampLevels.length} as const
  if(scene==='umbra')return {take:shadowTake.parse(input),view:'shadow',count:reel.end,total:lampLevels.length} as const
  if(scene==='farewell'){
    const take=signalTake.parse(input)
    if(take.performance==='film')(await import('../farewell/recordings.mts')).recordings()
    return {take,view:'signal',count:duration(take),total:lampLevels.length} as const
  }
  if(scene==='lantern'){
    const take=lampTake.parse(input)
    return {take,view:'lamp',count:lampLimit(take),total:lampLevels.length} as const
  }
  if(scene==='station'){
    const take=stationTake.parse(input)
    return {take,view:'main',count:limit(take),total:stationLevels.length} as const
  }
  return {take:takeSchema.parse(input),view:undefined,count:240,total:levels.length} as const
}

export async function produce(args:string[]){
  if(!args.length||args.includes('--help')){console.log(instructions);return}
  const fields=Object.fromEntries(['scene','take','out','name','angles','first','last','width','cels','jobs','batch','crf','agent']
    .map(k=>[k,{type:'string' as const}]))
  const {values}=parseArgs({args,options:{...fields,effects:{type:'boolean'},'verify-all':{type:'boolean'}}})
  const argsIn=options.parse(values)
  const {take,view,count,total}=await setup(argsIn)
  const light=view==='lamp',farewell=view==='signal',arriving=!!view,umbra=view==='shadow'
  const below=view==='glass'
  const chapter=below?'12':umbra?'11':farewell?'10':light?'9':'8'
  const o={...argsIn,jobs:argsIn.jobs??(arriving?1:2),batch:argsIn.batch??(arriving?6:15),
    angles:argsIn.angles??(view?[view]:['river','tower']),last:argsIn.last??count}
  if(view?o.angles.join(',')!==view:o.angles.some(v=>!['river','tower','close'].includes(v)))
    throw Error('Choose glass for below, shadow for umbra, signal for farewell, lamp for lantern, main for station, river, tower or close for return')
  if(o.first>o.last||o.last>count)throw Error('Use exposures 1 to '+count)
  const n=o.last-o.first+1,reserve=2**30
  if((o.agent||o.effects)&&(!view||!('performance' in take)||take.performance!=='film'))
    throw Error('Sound and native assembly require a station, lantern, farewell, umbra or below film take')
  if(o.agent&&(n!==count||!lstatSync(join(o.agent,'acting.py'),{throwIfNoEntry:false})?.isFile()))
    throw Error('Use a trusted agent and the whole timeline. For a range use storage shot after rendering.')
  const out=resolve(o.out)
  let report:unknown
  await stage(out,[],16*2**20,reserve,async dir=>{
    const root=dir!,source=digest(await bundle())
    const work=join(root,'render')
    mkdirSync(work)
    writeFileSync(join(work,'Take.json'),JSON.stringify(take)+'\n',{flag:'wx'})
    const movie=fileURLToPath(new URL('movie.py',import.meta.url))
    const r=spawnSync('python3',[movie,work,'--compact','--angles',...o.angles,
      '--first',String(o.first),'--last',String(o.last),'--width',String(o.width),'--cels',String(o.cels),
      '--jobs',String(o.jobs),'--batch',String(o.batch),'--crf',String(o.crf)],
      {stdio:['ignore',2,2],env:{...process.env,TSX_DISABLE_CACHE:'1',PYTHONDONTWRITEBYTECODE:'1'}})
    if(r.error)throw r.error
    if(r.status!==0)throw Error('Movie production stopped before verification')
    const suffix=n===count?'':'-'+numberFor(o.first)+'-'+numberFor(o.last)
    const sound=join(root,'Zephyr.wav')
    function python(module:string,args:string[]){
      const local=module==='foley.py'||module==='captions.py'
      const folder=local&&(light||farewell||umbra||below)?o.scene:'station'
      const path=fileURLToPath(new URL('../'+folder+'/'+module,import.meta.url))
      const r=spawnSync('python3',['-B',path,...args],{stdio:['ignore',2,2]})
      if(r.error)throw r.error
      if(r.status!==0)throw Error(o.scene+' assembly failed in '+module)
    }
    if(o.effects)python('foley.py',[sound,'--take',join(work,'Take.json')])
    if(below&&o.effects)python('captions.py',[join(work,trackPath),'--take',join(work,'Take.json')])
    if((light||farewell||umbra||below)&&o.effects)python('captions.py',[join(root,view+suffix+'.vtt'),
      '--first',String(o.first),'--last',String(o.last),...(farewell||below?['--take',join(work,'Take.json')]:[])])
    const movies=o.angles.map(cam=>{
      const file=cam+suffix+'.mp4',target=join(root,file)
      if(o.effects){
        python('finish.py',[join(work,file),sound,target,'--chapter',chapter,'--first',String(o.first),'--last',String(o.last)])
        rmSync(join(work,file))
      }else renameSync(join(work,file),target)
      return {file,bytes:statSync(target).size,sha256:fileDigest(target)}
    })
    const expected=o.angles.length*n
    if(readdirSync(work).length!==o.angles.length+1)throw Error('Unexpected output from the movie renderer')
    if(o.agent){
      python('xsheet.py',[work,'--camera',view!,'--agent',resolve(o.agent),'--last',String(count),'--virtual',...(o.effects?['--sound',sound]:[])])
      if(o.effects)rmSync(sound)
    }else if(o.effects){
      const inputs=join(work,view!,'inputs')
      mkdirSync(inputs)
      renameSync(sound,join(inputs,'Zephyr.wav'))
    }
    if(below&&o.effects)register(work)
    const existing=inventory(work).files.size
    const file=join(root,'Take.sqlite')
    const db=new Catalog(file,true,reserve)
    try{
      const {name,jobs}=o
      const main=await save(db,{name,jobs,scene:o.scene,input:work,virtual:true})
      const auxiliaries=existing+(main.addedVoices??0)
      if(main.source!==source||main.generated!==expected*total||main.files!==main.generated+auxiliaries)
        throw Error('Source changed or production records are incomplete')
      const meta=await restore(db,{name,jobs,reserve,quick:true})
      const frames=o['verify-all']?undefined:[o.first,o.last].join(',')
      const check=await restore(db,{name,jobs,reserve,frames})
      if(!('checked' in check)||!('checked' in meta)||check.skipped||meta.checked!==auxiliaries||
        check.generated!==o.angles.length*(frames?Math.min(n,2):n)*total)
        throw Error('Incomplete redraw check')
      report={name,scene:o.scene,take,...(arriving?{effects:o.effects,native:!!o.agent}:{}),first:o.first,last:o.last,width:o.width,cels:o.cels,movies,
        catalog:{file:'Take.sqlite',bytes:db.size(),projectBytes:main.bytes,source},
        checks:{records:expected,totalLayers:main.generated,redrawnLayers:check.generated}}
    }finally{db.close()}
    // Only this job's temporary files exist here. Keep the original input untouched.
    renameSync(join(work,'Take.json'),join(root,'Take.json'))
    rmSync(work,{recursive:true})
    writeFileSync(join(root,'Production.json'),JSON.stringify(report,null,2)+'\n',{flag:'wx'})
  })
  console.log(JSON.stringify({out,report},null,2))
}
