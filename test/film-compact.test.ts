import {spawnSync,execFileSync} from 'node:child_process'
import {mkdtempSync,readFileSync,readdirSync,rmSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {expect,it} from 'vitest'
import {Catalog,fileDigest,freeBytes} from '../src/film/storage/catalog.ts'

const available=freeBytes(tmpdir())>1152*2**20&&
  ['python3','ffmpeg','ffprobe'].every(tool=>spawnSync(tool,[tool==='python3'?'--version':'-version'],
    {stdio:'ignore'}).status===0)

it.skipIf(!available)('publishes exactly one playable copy and a checked editable take',()=>{
  const root=mkdtempSync(join(tmpdir(),'svg-publish-'))
  try{
    const out=join(root,'film'),take=join(root,'Take.json'),record='{"carrier":"oru","delay":0}\n'
    writeFileSync(take,record)
    const run=()=>execFileSync(process.execPath,['--import','tsx','cli.ts','storage','produce','--scene','return',
      '--take',take,'--out',out,'--angles','tower','--width','320','--cels','320','--jobs','1',
      '--first','55','--last','55'],{stdio:['ignore','pipe','pipe'],env:{...process.env,TSX_DISABLE_CACHE:'1'}})
    const {report}=JSON.parse(run().toString())
    expect(report.checks).toEqual({records:1,totalLayers:8,redrawnLayers:8})
    const movie='tower-0055-0055.mp4'
    expect(readdirSync(out).sort()).toEqual(['Production.json','Take.json','Take.sqlite',movie])
    expect(report.movies[0].sha256).toBe(fileDigest(join(out,movie)))
    const catalog=new Catalog(join(out,'Take.sqlite'))
    try{
      const s=catalog.open('main')
      expect(s.tree.has(movie)).toBe(false)
      expect(s.tree.has('tower/inputs/Front.0055.png')).toBe(true)
      expect(s.tree.size).toBe(10)
    }finally{catalog.close()}
    expect(()=>run()).toThrow(/new output directory/)
    expect(readFileSync(take,'utf8')).toBe(record)
    expect(readdirSync(root).sort()).toEqual(['Take.json','film'])
  }finally{rmSync(root,{recursive:true,force:true})}
},150000)

const canMix=available&&spawnSync('python3',['-B','-c','import numpy,scipy.signal'],{stdio:'ignore'}).status===0
it.skipIf(!canMix)('keeps exact picture timing, a portable color description and matching sound on a station pickup',()=>{
  const root=mkdtempSync(join(tmpdir(),'svg-station-'))
  try{
    const out=join(root,'shot'),take=join(root,'Take.json')
    writeFileSync(take,'{}\n')
    const options={env:{...process.env,TSX_DISABLE_CACHE:'1',PYTHONDONTWRITEBYTECODE:'1'}}
    const cli=(...args:string[])=>JSON.parse(execFileSync(process.execPath,
      ['--import','tsx','cli.ts','storage',...args],{...options,stdio:['ignore','pipe','pipe']}).toString())
    const {report}=cli('produce','--scene','station','--take',take,'--out',out,'--width','320','--cels','320',
      '--first','883','--last','884','--effects','--jobs','1','--verify-all')
    expect(report.checks).toEqual({records:2,totalLayers:24,redrawnLayers:24})
    const movie='main-0883-0884.mp4',file=join(out,'Take.sqlite')
    expect(readdirSync(out).sort()).toEqual(['Production.json','Take.json','Take.sqlite',movie])
    const [picture,sound]=JSON.parse(execFileSync('ffprobe',['-v','error','-show_streams','-of','json',join(out,movie)]).toString()).streams
    expect(picture).toMatchObject({avg_frame_rate:'30/1',color_range:'tv',color_space:'bt709',
      color_primaries:'bt709',color_transfer:'bt709',nb_frames:'2',duration_ts:2000,time_base:'1/30000'})
    expect(sound).toMatchObject({codec_name:'aac',channels:2,sample_rate:'48000',duration_ts:3200})
    const s=cli('shot',file,'--name','main','--frames','883-884','--out',join(root,'edit'),'--plan')
    expect(s).toMatchObject({generated:24,levels:12,camera:'main',first:883,last:884,sound:true})
    expect(readdirSync(root).sort()).toEqual(['Take.json','shot'])
  }finally{rmSync(root,{recursive:true,force:true})}
},150000)
