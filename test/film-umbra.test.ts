import {execFileSync} from 'node:child_process'
import {mkdtempSync,readdirSync,rmSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {expect,it} from 'vitest'

function storage(...args:string[]){
  const command=['--import','tsx','cli.ts','storage',...args]
  return JSON.parse(execFileSync(process.execPath,command,{encoding:'utf8',stdio:['ignore','pipe','pipe']}))
}

function produce(root:string,take:object,angles='shadow'){
  const file=join(root,'Take.json')
  writeFileSync(file,JSON.stringify(take))
  return storage('produce','--scene','umbra','--take',file,'--out',join(root,'film'),'--angles',angles,
    '--width','320','--cels','320','--jobs','1','--first','1240','--last','1241','--verify-all')
}

it('reopens the shadow and dial from a compact index and plans the native shot',()=>{
  const root=mkdtempSync(join(tmpdir(),'umbra-proof-'))
  try{
    const {report}=produce(root,{performance:'film'})
    expect(report.checks).toEqual({records:2,totalLayers:24,redrawnLayers:24})
    const out=join(root,'film')
    expect(readdirSync(out).sort()).toEqual(['Production.json','Take.json','Take.sqlite','shadow-1240-1241.mp4'])
    const project=join(out,'Take.sqlite')
    const one=storage('verify',project,'--name','main','--camera','shadow','--frames','1240','--levels','Middle,Front')
    expect(one).toMatchObject({checked:2,generated:2,skipped:0})
    const plan=storage('shot',project,'--name','main','--plan','--frames','1240-1241','--out',join(root,'cut'))
    expect(plan).toMatchObject({camera:'shadow',levels:12,sound:false,first:1240,last:1241})
    expect(()=>storage('retake',project,'--base','main','--name','later','--delay','1')).toThrow(/umbra/)
  }finally{rmSync(root,{recursive:true,force:true})}
},150000)

it('rejects a different camera and a take from Chapter X before starting a job',()=>{
  const root=mkdtempSync(join(tmpdir(),'umbra-reject-'))
  try{
    expect(()=>produce(root,{},'signal')).toThrow(/shadow/)
    expect(()=>produce(root,{performance:'film',direction:'doubt'})).toThrow(/direction/)
    expect(readdirSync(root)).toEqual(['Take.json'])
  }finally{rmSync(root,{recursive:true,force:true})}
},40000)
import {existsSync,readFileSync} from 'node:fs'

it('cuts the sound and captions on the same frames and includes editable sources',()=>{
  const root=mkdtempSync(join(tmpdir(),'umbra-fx-'))
  try{
    const out=join(root,'film'),take=join(root,'Take.json'),source=join(root,'edit')
    writeFileSync(take,'{}')
    storage('produce','--scene','umbra','--take',take,'--out',out,'--effects',
      '--width','320','--cels','320','--first','1244','--last','1246','--jobs','1')
    const project=join(out,'Take.sqlite')
    const caption=readFileSync(join(out,'shadow-1244-1246.vtt'),'utf8')
    expect(caption).toContain('00:00:00.000 --> 00:00:00.100')
    const plan=storage('shot',project,'--name','main','--plan','--frames','1244','--out',join(root,'cut'))
    expect(plan).toMatchObject({camera:'shadow',sound:true})
    storage('source',project,'--name','main','--out',source)
    for(const file of ['chapter.json','foley.py','captions.py','swing.mts','drawing.mts','study.mts','README.md'])
      expect(existsSync(join(source,'examples/life/umbra',file)),file).toBe(true)
    expect(existsSync(join(source,'examples/life/farewell/voices'))).toBe(false)
  }finally{rmSync(root,{recursive:true,force:true})}
},180000)
