// An index, never a command runner. Keep the large catalogs in the engine.
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { parseArgs } from 'node:util'

const here = dirname(fileURLToPath(import.meta.url))
const skills = resolve(here, '../..')
const root = process.env.SVG_AGENT_DIR
const help = 'systems [words] [--role draw|rig|animate|direct|script] [--kind workflow|method|example|schema|style|capability] [--all] [--json] [--check]\n' +
  'Search a problem or an ID. The first eight matches include the source and the visual check.\n' +
  'Try systems far eye, systems foot sliding, systems --role animate --all, systems --kind style, systems --check.\n' +
  'Run printed commands from the SVG-Agent checkout. Replace capitalized file and folder names. Each output folder must be new.\n' +
  'Search only reads the catalogs. The optional OpenToonz bridge uses OPENTOONZ_AGENT_DIR for its separate checkout.'
const {values:opt, positionals} = parseArgs({allowPositionals:true, options:{
  role:{type:'string'},kind:{type:'string'},all:{type:'boolean'},
  json:{type:'boolean'},check:{type:'boolean'},help:{type:'boolean',short:'h'}
}})
function fail(reason){console.error(reason+'\n'+help);process.exit(2)}
if(opt.help){console.log(help);process.exit(0)}
if(!root) fail('Use draw.sh systems with SVG_AGENT_DIR set to the checkout.')
const roles=['draw','rig','animate','direct','script']
const kinds=['workflow','method','example','schema','style','capability']
if(opt.role && !roles.includes(opt.role)) fail('Unknown role')
if(opt.kind && !kinds.includes(opt.kind)) fail('Unknown kind')
const load = name=>import(pathToFileURL(join(root,'src',name+'.ts')).href)
const {examples,lessons,studyLessons,locator,drawingStages}=await load('construction/index')
const {operations}=await load('construction/source')
const {BENCH_ART_REGISTERS:styles}=await load('skills/art-families')
const {BENCH_ENGINE_CAPABILITIES:caps,auditBenchRegisterReadiness,validateBenchEngineCapabilityContract}=await load('skills/engine-capabilities')
const readiness=auditBenchRegisterReadiness()
const D='skills/svg-agent-draw/draw.sh'
const F='skills/svg-agent-direct/scripts/film.sh'
const doc='docs/DRAWING-METHODS.md'
function command(value){
  if(value==='read')return ''
  if(value==='external')return 'python3 "$OPENTOONZ_AGENT_DIR/agent/ot.py" status'
  if(['eyes','head','study'].includes(value))return D+' '+value+' NEW_FOLDER'
  if(value.startsWith('film ')) return F+value.slice(4)
  if(value.startsWith('model '))return D+' '+value
  if(/^(node|npm|python3|bash) /.test(value))return value
  return D+' construct '+value+(value.startsWith('draw ')?' --out NEW_FOLDER':'')
}
const file=join(here,'../references/engine.tsv')
const problems=[]
const workflows=readFileSync(file,'utf8').trim().split(/\r?\n/).slice(1).map((s,n)=>{
  const fields=s.split('\t')
  if(fields.length!==8 || fields.some(x=>!x.trim())) throw Error('Check engine.tsv row '+(n+2))
  const [role,id,title,terms,route,src,ref,check]=fields
  const [name,symbol]=src.split(':')
  const source=name.includes('/')? name:'src/construction/'+name+'.ts'
  const guide=ref.includes('/')?ref:'skills/svg-agent-draw/references/'+ref+'.md'
  const mode=route==='external'?'external':route==='read'?'guide':/\b[A-Z][A-Z_]+\b(?!_FOLDER)/.test(route.replaceAll('NEW_FOLDER',''))?'template':route.startsWith('npm run studio')||route.startsWith('npm run film:studio')?'editor':'example'
  return {kind:'workflow',role,id,title,terms,mode,command:command(route),source,symbol,guide,check}
})
const draws=(kind,id,title,terms,props)=>({kind,role:'draw',id,title,terms,...props})
const methods=lessons.map(l=>{
  const {author,pdf,printed}=locator(l)
  return draws('method',l.id,l.title,[l.area,l.tags,l.example,l.medium,l.stage,l.book,pdf,author].join(' '),{
    mode:l.support,group:l.area,command:command('lesson '+l.id),example:l.example,guide:doc,
    source:l.book==='F'?'src/construction/force/lessons.ts':'src/construction/lessons.ts',origin:author+' · PDF '+pdf+' · print '+printed,
    action:l.draw,check:l.inspect,fix:l.revise,related:l.buildsOn
  })
})
const studies=Object.entries(examples).map(([id,e])=>{
  const links=studyLessons(id).map(l=>l.id)
  return draws('example',id,e.title,e.family+' '+links.join(' '),{
    group:e.family,mode:'example',command:command('draw '+id),source:'src/construction/library.ts',
    guide:'docs/DRAWING-SYSTEMS.md',related:links,
    check:'Inspect the SVG, plan and report. Adapt the proportions to the subject. Verify the finished drawing at the same view.'
  })
})
const schemas=operations.map(id=>draws('schema',id,'Construction schema for '+id,'item parameters plan operation '+id,{
  command:command('schema '+id),source:'src/construction/source.ts',guide:'docs/DRAWING-SYSTEMS.md',
  check:'Read required fields, units and accepted values before editing the plan.'
}))
const registers=styles.map(s=>{
  const r=readiness.find(x=>x.registerId===s.id)
  return draws('style',s.id,s.label,[s.familyId,...s.promptSignals,...s.compatibleRoles,s.description].join(' '),{
    group:s.familyId,mode:r?.ready?'benchmark ready':'benchmark gap',action:s.signature,check:[s.critic].flat().join(' '),
    plan:s.construction,constraints:s.constraints,readiness:r,source:'src/skills/art-families.ts',guide:'docs/BENCH_ART_FAMILIES_V1.md'
  })
})
const capabilities=caps.map(c=>draws('capability',c.id,c.id.replaceAll('-',' '),c.description,{
  mode:c.status,action:c.description,source:'src/skills/engine-capabilities.ts',guide:'docs/BENCH_ART_FAMILIES_V1.md',related:c.evidence,
  check:'This status applies to the art benchmark. Confirm the required primitive and inspect the exported artwork.'
}))
const entries=[...workflows,...methods,...studies,...schemas,...registers,...capabilities]
const counts=Object.fromEntries(kinds.map(k=>[k,entries.filter(e=>e.kind===k).length]))
const external=process.env.OPENTOONZ_AGENT_DIR
const toonz=Boolean(external && ['agent/ot.py','agent/README.md'].every(p=>existsSync(join(external,p))))
if(opt.check){
  const seen=new Set()
  const disk=p=>p.startsWith('skills/')?join(skills,p.slice(7)):join(root,p)
  for(const item of entries){
    const {id,role,source,symbol,guide,kind,mode,command:cmd}=item
    const key=kind+'/'+id
    if(seen.has(key)) problems.push('Duplicate '+key)
    seen.add(key)
    if(!roles.includes(role) || !item.title || !item.check) problems.push('Incomplete '+key)
    if(mode==='external'){
      if(external && !toonz)problems.push('Check OPENTOONZ_AGENT_DIR')
      continue
    }
    for(const f of [source,guide]) if(!existsSync(disk(f))) problems.push(key+' cannot find '+f)
    if(symbol && existsSync(disk(source)) && !new RegExp('\\bexport\\s+(?:function|const|class)\\s+'+symbol+'\\b').test(readFileSync(disk(source),'utf8'))) problems.push(key+' missing export '+symbol)
    if(kind==='method'&&!Object.hasOwn(examples,item.example))problems.push(key+' missing example '+item.example)
    if(kind!=='workflow')continue
    if(['eyes','head','study'].includes(id)&&(!existsSync(join(here,id+'.mjs'))||cmd!==D+' '+id+' NEW_FOLDER'))problems.push(key+' missing drawing helper')
    const example=cmd.match(/ construct (?:draw|surfaces|folds|diagnose|sections) ([\w-]+)/)?.[1]
    if(example&&!Object.hasOwn(examples,example))problems.push(key+' missing example '+example)
    const stage=cmd.match(/ --step ([\w-]+)/)?.[1]
    if(stage&&!drawingStages.includes(stage))problems.push(key+' invalid stage '+stage)
    for(const f of cmd.split(' ').filter(t=>/^(?:examples\/|scripts\/|skills\/|cli\.ts$)/.test(t)))
      if(!existsSync(disk(f))) problems.push(key+' missing input '+f)
  }
  for(const file of ['projection.mjs','orbits.mjs']){
    if(!existsSync(join(here,file)))problems.push('Missing drawing helper '+file)
  }
  const practice=join(skills,'svg-agent-draw/references/practice.md')
  if(!existsSync(practice))problems.push('Missing drawing practice')
  else{
    const guide=readFileSync(practice,'utf8').toLowerCase()
    for(const topic of ['gesture','support','cross sections','perspective','foreshortening','overlap','silhouette','contact','draw through','turn one solid']){
      if(!guide.includes(topic))problems.push('Drawing practice needs '+topic)
    }
  }
  if(!seen.has('workflow/bounds')||!existsSync(join(skills,'svg-agent-direct/scripts/bounds.mjs'))||
    !existsSync(join(skills,'svg-agent-direct/scripts/film.sh'))||
    !readFileSync(join(skills,'svg-agent-direct/scripts/film.sh'),'utf8').includes('bounds.mjs'))
    problems.push('Missing camera bounds check')
  for(const id of ['study','head','eyes']){
    if(!seen.has('workflow/'+id))problems.push('Missing drawing workflow '+id)
  }
  for(const role of ['draw','rig','animate','direct']){
    const entry=join(skills,'svg-agent-'+role,'SKILL.md')
    if(!existsSync(entry))continue
    const intro=readFileSync(entry,'utf8').split('\n## ').slice(0,2).join(' ')
    if(!intro.includes('references/practice.md')||!intro.includes('draw.sh study')||!intro.includes('foreshortening'))
      problems.push(role+' introduction must point to the construction and foreshortening practice')
  }
  problems.push(...validateBenchEngineCapabilityContract())
  const result={ok:!problems.length,counts,stages:drawingStages.length,openToonz:toonz?'found':external?'missing':'optional, unset',problems}
  console.log(JSON.stringify(result,null,opt.json?0:2))
  if(problems.length)process.exitCode=1
}else{
  const query=positionals.join(' ').trim().toLowerCase()
  const words=s=>s.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean)
  const stop=new Set('an a the and my it with is on of are for i to as some at how does do can why what look looks seems from under need get when use'.split(' '))
  function stem(s){
    if(s==='feet')return 'foot'
    if(s==='teeth')return 'tooth'
    if(['sliding','slides','skating','slipping'].includes(s))return 'slide'
    return s.length>=4?s.replace(/ies$/,'y').replace(/([^s])s$/,'$1'):s
  }
  const terms=[...new Set(words(query).filter(w=>!stop.has(w)).map(stem))]
  function rank(e){
    if(!query)return !opt.kind && !opt.all && e.kind!=='workflow'?0:1
    if(query===e.id)return e.kind==='workflow'?1200:1100
    const head=words(e.id+' '+e.title).map(stem)
    const extras=words(e.terms).map(stem)
    let matches=0,points=0
    for(const t of terms){
      const p=head.includes(t)?6:extras.includes(t)?4:t.length>3&&[...head,...extras].some(w=>w.startsWith(t))?2:0
      if(p){matches++;points+=p}
    }
    return matches ? 40*matches+points+(e.kind==='workflow'?12:0)+(e.title.toLowerCase().includes(query)?4:0):0
  }
  const pool=entries.filter(e=>(!opt.role||e.role===opt.role)&&(!opt.kind||e.kind===opt.kind))
  const matches=pool.map(e=>[rank(e),e]).filter(([score])=>score>0).sort((a,b)=>b[0]-a[0]).map(([,e])=>e)
  const results=opt.all?matches:matches.slice(0,8)
  if(opt.json) console.log(JSON.stringify({query,counts,total:matches.length,results}))
  else {
    console.log(results.length+' of '+matches.length+' matches. Run examples from the SVG-Agent checkout. Replace uppercase names. Use fresh output folders.')
    if(!query&&!opt.kind&&!opt.role) console.log(help)
    for(const e of results){
      console.log('\n'+e.title+' ['+e.role+' / '+e.kind+' / '+e.id+(e.mode?' / '+e.mode:'')+']')
      if(e.action)console.log(e.action)
      if(e.command) console.log(e.command)
      if(e.mode==='external'&&!toonz)console.log('Optional. Set OPENTOONZ_AGENT_DIR to the custom OpenToonz checkout first.')
      for(const step of e.plan||[]) console.log('  '+step)
      if(e.readiness) console.log('Benchmark requirements '+JSON.stringify(e.readiness))
      console.log('Check  '+e.check)
      if(e.fix) console.log('Correct  '+e.fix)
      if(e.example) console.log('Try  '+command('draw '+e.example))
      if(e.origin) console.log(e.origin)
      console.log(e.source+(e.symbol?' → '+e.symbol:'')+' · '+e.guide)
    }
    if(!matches.length)console.log('Try fewer words or use --all without a query.')
  }
}
