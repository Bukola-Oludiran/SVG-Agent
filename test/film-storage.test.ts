import {afterEach,beforeEach,describe,expect,it} from 'vitest'
import {join,dirname} from 'node:path'
import {tmpdir} from 'node:os'
import {execFileSync} from 'node:child_process'
import {storageCommand} from '../src/film/storage/cli.ts'
import {retake} from '../src/film/storage/retake.ts'
import {exportSource} from '../src/film/storage/source.ts'
import {createRequire} from 'node:module'
const {DatabaseSync}=createRequire(import.meta.url)('node:sqlite') as typeof import('node:sqlite')
import {existsSync,mkdirSync,mkdtempSync,readFileSync,rmSync,symlinkSync,writeFileSync} from 'node:fs'
import {Catalog} from '../src/film/storage/catalog.ts'
import {save} from '../src/film/storage/save.ts'
import {restore,select,frames} from '../src/film/storage/restore.ts'
import {delta,digest,pathCheck,stats} from '../src/film/storage/model.ts'
import {stage} from '../src/film/storage/files.ts'

let temp:string,file:string,db:Catalog
const place=(p:string)=>join(temp,p)
function write(path:string,b:Buffer|string){
  mkdirSync(dirname(place(path)),{recursive:true})
  writeFileSync(place(path),b)
}
function commit(name:string,base?:string){
  return save(db,{scene:'files',name,base,input:place(name),jobs:1})
}
const get=(name:string,target:string)=>restore(db,{name,out:place(target),jobs:1,reserve:0})
beforeEach(()=>{
  temp=mkdtempSync(join(tmpdir(),'svg-storage-'))
  file=place('project.db')
  db=new Catalog(file,true,0)
})
afterEach(()=>{db.close();rmSync(temp,{recursive:true,force:true})})

describe('compact takes',()=>{
  it('rejects misplaced databases and invalid bases before touching the project',async()=>{
    write('project/Take.json','{}')
    const nested=place('project/disallowed.db'),missing=place('absent.db')
    await expect(storageCommand(['save',nested,'--name','x','--from',place('project')])).rejects.toThrow(/outside/)
    await expect(storageCommand(['retake',missing,'--base','x','--name','y','--delay','1'])).rejects.toThrow(/Missing/)
    expect(existsSync(nested)||existsSync(missing)).toBe(false)
  })
  it('reports holes inside an explicit frame and level selection',async()=>{
    write('pick/inputs/Floor.0001.png','a')
    write('pick/inputs/Light.0001.png','b')
    write('pick/inputs/Light.0002.png','c')
    await commit('pick')
    expect(()=>select(db.open('pick'),{name:'pick',jobs:1,reserve:0,frames:'1-2',levels:'Floor,Light'}))
      .toThrow(/Missing requested layer Floor at 2/)
  })
  it('checks out a complete tree including empty directories, empty files and multi-block binaries',async()=>{
    const b=Buffer.alloc(2**21+23,61)
    b[2**20+6]=37
    write('main/inputs/cel.png',b);write('main/empty','')
    mkdirSync(place('main/palettes'))
    const a=await commit('main')
    expect(a.bytes).toBe(b.length)
    expect(a.catalogBytes).toBeLessThan(b.length)
    expect(await get('main','open')).toMatchObject({checked:2,skipped:0})
    expect(existsSync(place('open/palettes'))).toBe(true)
    expect(readFileSync(place('open/empty')).length).toBe(0)
    expect(readFileSync(place('open/inputs/cel.png')).equals(b)).toBe(true)
  })
  it('keeps only changed paths, shares repeated blocks and preserves branches and deletions',async()=>{
    write('first/A','same');write('first/B','same')
    await commit('first')
    write('second/A','same');write('second/C','new')
    write('third/A','other');write('third/B','same')
    const b=await commit('second','first'),c=await commit('third','first')
    expect([b.updated,b.removed,c.updated,c.removed]).toEqual([1,1,1,0])
    const con=new DatabaseSync(file,{readOnly:true})
    try{expect(con.prepare('SELECT COUNT(*) n FROM blocks').get()?.n).toBe(3)}finally{con.close()}
    await get('second','right');await get('first','base')
    expect(existsSync(place('right/B'))).toBe(false)
    expect(readFileSync(place('base/B'),'utf8')).toBe('same')
    expect(db.open('third').tree.get('A')?.hash).toBe(digest('other'))
    expect(db.open('second').tree.get('A')?.hash).toBe(digest('same'))
  })
  it('rolls back a failed append, including staged blocks',async()=>{
    write('main/keep','original');await commit('main')
    await expect(db.append('bad',async()=>{
      db.store([Buffer.from('uncommitted')])
      throw Error('sensor stopped')
    })).rejects.toThrow('sensor stopped')
    expect(db.names()).toEqual(['main'])
    const raw=new DatabaseSync(file,{readOnly:true})
    try{expect(raw.prepare('SELECT COUNT(*) n FROM blocks').get()?.n).toBe(1)}finally{raw.close()}
    await expect(commit('main')).rejects.toThrow(/new revision/)
    await expect(commit('main','missing')).rejects.toThrow()
    expect(db.open('main').tree.get('keep')?.hash).toBe(digest('original'))
  })
  it('preserves a one-cel artist overlay and refuses new or unrelated paths',async()=>{
    write('ink/river/inputs/Front.0003.png','original')
    write('ink/river/inputs/Rear.0003.png','behind')
    write('ink/river/scenes/Sheet.tnz','sheet')
    await commit('ink')
    write('fix/river/inputs/Front.0003.png','painted')
    const add=(name:string)=>save(db,{scene:'files',name,base:'ink',input:place('fix'),overlay:true,jobs:1})
    expect((await add('fix')).changedDrawings).toBe(1)
    await get('fix','edited')
    expect(readFileSync(place('edited/river/inputs/Front.0003.png'),'utf8')).toBe('painted')
    expect(readFileSync(place('edited/river/inputs/Rear.0003.png'),'utf8')).toBe('behind')
    expect(db.open('ink').tree.get('river/inputs/Front.0003.png')?.hash).toBe(digest('original'))
    write('fix/Take.json','{}')
    await expect(add('other')).rejects.toThrow(/Overlay/)
  })
  it('plans disk space and extracts only a requested camera, exposure and level',async()=>{
    for(const c of ['river','tower'])for(const t of [1,2])for(const l of ['Sky','Gate'])
      write('camera/'+c+'/inputs/'+l+'.000'+t+'.png',c+t+l)
    await commit('camera')
    const o={name:'camera',camera:'river',frames:'1-2',levels:'Gate',jobs:1,reserve:0,out:place('cells')}
    expect(await restore(db,{...o,plan:true})).toMatchObject({files:2,fits:true})
    expect(existsSync(place('cells'))).toBe(false)
    await expect(restore(db,{...o,reserve:Number.MAX_SAFE_INTEGER})).rejects.toThrow(/space/i)
    expect(existsSync(place('cells'))).toBe(false)
    await restore(db,o)
    expect(existsSync(place('cells/river/inputs/Gate.0002.png'))).toBe(true)
    expect(existsSync(place('cells/river/inputs/Sky.0002.png'))).toBe(false)
    expect(existsSync(place('cells/tower'))).toBe(false)
    expect(()=>select(db.open('camera'),{...o,frames:'9'})).toThrow(/Missing/)
    expect(()=>select(db.open('camera'),{...o,levels:'Unknown'})).toThrow(/Missing/)
    expect(()=>frames('3-1')).toThrow()
    expect(()=>frames('0')).toThrow()
  })
  it('verifies blocks and the revision chain before publishing',async()=>{
    write('one/A','original');write('two/A','original')
    await commit('one');await commit('two','one')
    const raw=new DatabaseSync(file)
    try{
      raw.prepare('UPDATE blocks SET compressed=0,data=?').run(Buffer.from('wrong'))
      await expect(get('one','dest')).rejects.toThrow(/Damaged/)
      expect(existsSync(place('dest'))).toBe(false)
      raw.prepare("UPDATE revisions SET hash='broken' WHERE name='one'").run()
      expect(()=>db.open('two')).toThrow(/Damaged/)
    }finally{raw.close()}
  })
  it('rejects linked inputs, ambiguous paths, nested catalogs and existing destinations',async()=>{
    write('keep/data','keep');await commit('keep')
    write('unsafe/file','unsafe');symlinkSync(place('keep/data'),place('unsafe/x'))
    await expect(commit('unsafe')).rejects.toThrow(/symlinks/)
    await expect(get('keep','unsafe')).rejects.toThrow(/new output/)
    expect(readFileSync(place('keep/data'),'utf8')).toBe('keep')
    await expect(save(db,{input:temp,scene:'files',name:'bad',jobs:1})).rejects.toThrow(/outside/)
    for(const p of ['../file','/tmp/A','x\\q','d/../file','C:/a'])expect(()=>pathCheck([],[p])).toThrow()
    expect(()=>pathCheck([],['FOO','foo'])).toThrow()
    expect(()=>pathCheck([],['unknown/file'])).toThrow()
  })
  it('removes only its own staging tree on failure',async()=>{
    write('keep/first','preserved')
    await expect(stage(place('new'),[],0,0,async dir=>{
      writeFileSync(join(dir!,'partial'),'bytes')
      throw Error('stopped')
    })).rejects.toThrow('stopped')
    expect(existsSync(place('new'))).toBe(false)
    expect(readFileSync(place('keep/first'),'utf8')).toBe('preserved')
  })
  it('regenerates real compact drawings, saves edits and keeps movies with the right take',async()=>{
    const key='river/inputs/Front.0055.png',preview='river-0055-0055.mp4'
    const render=(dir:string,mode:string[])=>{
      write(dir+'/Take.json','{"carrier":"oru","delay":0}\n')
      execFileSync(process.execPath,['--import','tsx','examples/life/return/render.mts',place(dir),
        'river','55','55','320','320',...mode],{stdio:['ignore','ignore','pipe'],env:{...process.env,TSX_DISABLE_CACHE:'1'}})
    }
    render('full',[]);render('compact',['index'])
    write('compact/'+preview,'movie')
    expect(existsSync(place('compact/river/inputs'))).toBe(false)
    const a=await save(db,{scene:'return',name:'small',virtual:true,input:place('compact'),jobs:1})
    expect(a.generated).toBe(8)
    expect(await get('small','back')).toMatchObject({checked:11,skipped:0})
    const row=JSON.parse(readFileSync(place('full/river/records/0055.json'),'utf8'))
    for(const level of Object.keys(row.layers)){
      const p='/river/inputs/'+level+'.0055.png'
      expect(readFileSync(place('back'+p)).equals(readFileSync(place('full'+p)))).toBe(true)
    }
    const src=db.open('small').doc.source!
    await exportSource(db.bytes(src),place('engine'),0)
    expect(existsSync(place('engine/scripts/storage.mts'))).toBe(true)
    expect(existsSync(place('engine/examples/life/return/drawing.mts'))).toBe(true)
    const b=await retake(db,{base:'small',name:'pause',delay:6,jobs:1})
    expect(b.redrawn).toBe(1)
    expect(b.changedDrawings).toBeGreaterThan(0)
    expect(b.changedDrawings).toBeLessThan(8)
    expect(db.open('pause').tree.has(preview)).toBe(false)
    expect(db.open('small').tree.has(preview)).toBe(true)
    write('fix/'+key,'artist')
    const c=await save(db,{scene:'files',name:'fix',base:'small',input:place('fix'),overlay:true,jobs:1})
    expect(c).toMatchObject({generated:7,changedDrawings:1,moviesInBase:[preview]})
    expect(db.open('fix').tree.get(key)?.hash).toBe(digest('artist'))
    await expect(retake(db,{base:'fix',name:'overwrite',delay:6,jobs:1})).rejects.toThrow(/manual changes/)
    expect(db.names()).toEqual(['fix','pause','small'])
    write('full/'+key,'painted')
    const d=await save(db,{scene:'return',name:'paint',input:place('full'),jobs:1})
    expect(d).toMatchObject({generated:7,pinnedDifferences:[key]})
    await restore(db,{name:'paint',jobs:1,out:place('restored'),levels:'Front',frames:'55',reserve:0})
    expect(readFileSync(place('restored/'+key),'utf8')).toBe('painted')
  },150000)
  it('preserves the approach on a load edit and the world on a camera edit',async()=>{
    const root='witness',key='lamp/inputs/Front.0072.png',old='lamp/inputs/Front.0051.png'
    write(root+'/Take.json',JSON.stringify({performance:'aisle',load:'light'}))
    const {drawing}=await import('../examples/life/lantern/drawing.mts')
    for(const t of [51,72]){
      const celBytes:Record<string,number>={}
      const {record}=drawing(t,{performance:'aisle',load:'light'}).render(320,320,(k,b)=>{celBytes[k]=b.length})
      write(root+'/lamp/records/00'+t+'.json',JSON.stringify({...record,celBytes}))
    }
    write(root+'/lamp.mp4','original')
    const path=root+'/lamp/records/0051.json',row=JSON.parse(readFileSync(place(path),'utf8'))
    const request={scene:'lantern' as const,name:'light',virtual:true,input:place(root),jobs:1}
    write(path,JSON.stringify({...row,tick:528}))
    await expect(save(db,request)).rejects.toThrow(/Mismatched lantern take/)
    write(path,JSON.stringify(row))
    expect(await save(db,request)).toMatchObject({generated:24})
    const change={base:'light',name:'heavy',jobs:1}
    await expect(retake(db,{...change,delay:1})).rejects.toThrow(/--load/)
    await expect(retake(db,{...change,angle:'film'})).rejects.toThrow(/aisle/)
    await expect(retake(db,{...change,load:'light'})).rejects.toThrow(/unchanged/)
    expect(await retake(db,{...change,load:'heavy'})).toMatchObject({
      redrawn:1,reused:1,frames:[72],moviesInBase:['lamp.mp4']})
    const light=db.open('light'),heavy=db.open('heavy')
    expect(heavy.tree.get(old)).toEqual(light.tree.get(old))
    expect(heavy.tree.get(key)?.hash).not.toEqual(light.tree.get(key)?.hash)
    const meta=(name:string,t:number)=>{
      const file=db.open(name).tree.get('lamp/records/00'+t+'.json')!
      if(!('blocks' in file))throw Error('Expected an action record')
      return JSON.parse(db.bytes(file).toString())
    }
    expect(meta('heavy',51)).toMatchObject({tick:527,world:drawing(51,{performance:'aisle',load:'heavy'}).world,rgba:row.rgba})
    expect(await retake(db,{base:'heavy',name:'back',jobs:1,angle:'wing'})).toMatchObject({
      redrawn:2,reused:0,frames:[51,72]})
    expect(meta('back',72)).toMatchObject({part:'wing',world:meta('heavy',72).world,tick:548})
    expect(meta('back',72).rgba).not.toEqual(meta('heavy',72).rgba)
    const result=await restore(db,{name:'back',jobs:1,reserve:0,frames:'72',camera:'lamp',levels:'Front',out:place('one')})
    expect(result).toMatchObject({checked:1,generated:1,skipped:0})
    expect(digest(readFileSync(place('one/'+key)))).toBe(meta('back',72).layers.Front.png)
    expect(existsSync(place('one/'+old))).toBe(false)
    write('glove/'+key,'artist edit')
    await save(db,{scene:'files',base:'light',name:'glove',input:place('glove'),overlay:true,jobs:1})
    await expect(retake(db,{base:'glove',name:'collision',angle:'wing',jobs:1})).rejects.toThrow(/unedited study/)
    expect(db.names()).toEqual(['back','glove','heavy','light'])
  },180000)
  it('retimes the station grip without replacing earlier drawings or artist overlays',async()=>{
    const earlier='main/inputs/Front.0249.png',changed='main/inputs/Front.0250.png'
    write('station/Take.json','{}\n')
    execFileSync(process.execPath,['--import','tsx','examples/life/return/render.mts',place('station'),
      'main','249','250','320','320','index'],{stdio:['ignore','ignore','pipe'],env:{...process.env,TSX_DISABLE_CACHE:'1'}})
    expect(existsSync(place('station/main/inputs'))).toBe(false)
    write('station/main.mp4','original')
    const a=await save(db,{scene:'station',name:'original',virtual:true,input:place('station'),jobs:1})
    expect(a.generated).toBe(24)
    const snapshot=db.open('original')
    expect(snapshot.tree.get(earlier)?.hash).toBeDefined()
    const spec={base:'original',name:'late',jobs:1}
    await expect(retake(db,{...spec,delay:1})).rejects.toThrow(/release-delay/)
    await expect(retake(db,{...spec,releaseDelay:7})).rejects.toThrow()
    await expect(retake(db,{...spec,releaseDelay:0})).rejects.toThrow(/unchanged/)
    const edited=await retake(db,{...spec,releaseDelay:6})
    expect(edited).toMatchObject({redrawn:1,reused:1,frames:[250],effects:false,moviesInBase:['main.mp4']})
    expect(edited.changedDrawings).toBeGreaterThan(0)
    expect(edited.changedDrawings).toBeLessThan(12)
    const late=db.open('late')
    expect(late.tree.get(earlier)).toEqual(snapshot.tree.get(earlier))
    expect(late.tree.has('main.mp4')).toBe(false)
    expect(db.open('original').tree.has('main.mp4')).toBe(true)
    const r=await restore(db,{name:'late',reserve:0,jobs:1,frames:'249-250',camera:'main',levels:'Front',out:place('cells')})
    expect(r).toMatchObject({checked:2,skipped:0})
    for(const layer of [earlier,changed])expect(digest(readFileSync(place('cells/'+layer)))).toEqual(late.tree.get(layer)?.hash)
    write('fix/'+changed,'a hand-painted replacement')
    await save(db,{scene:'files',name:'fix',base:'original',input:place('fix'),overlay:true,jobs:1})
    await expect(retake(db,{...spec,base:'fix',name:'conflict',releaseDelay:6})).rejects.toThrow(/unedited base/)
    expect(db.names()).toEqual(['fix','late','original'])
  },180000)
  it('reports a quick check honestly and refuses to publish changed generator output',async()=>{
    const draw={scene:'return' as const,view:'river' as const,t:0,pixel:320,take:{carrier:'oru'}}
    expect(()=>delta('bad',[],new Map([['x',{hash:digest('x'),bytes:1,level:'Sky',draw}]]))).toThrow()
    const snap=await db.append('pose',async()=>delta('pose',[],new Map([['cel',{
      hash:digest('wrong'),bytes:5,level:'Sky',draw:{...draw,t:36}}]]),undefined,db.store([Buffer.from('backup')])))
    expect(stats(snap).generated).toBe(1)
    const report=await restore(db,{name:'pose',reserve:0,jobs:1,quick:true})
    expect(report).toMatchObject({checked:0,skipped:1})
    await expect(get('pose','rejected')).rejects.toThrow(/differ/)
    expect(existsSync(place('rejected'))).toBe(false)
  },90000)
})
