import {it,expect} from 'vitest'
import {execFileSync} from 'node:child_process'
import {mkdtempSync,rmSync,readFileSync,readdirSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {printStudy} from '../examples/life/umbra/study.mts'
import {drawing} from '../examples/life/umbra/drawing.mts'
import {digest} from '../src/film/storage/model.ts'

it('reprints all three finishes from one measured pose and retains only the movies and evidence',async()=>{
  const dir=mkdtempSync(join(tmpdir(),'umbra-compare-'))
  try{
    const out=join(dir,'lamplight')
    await printStudy(out,{first:623,last:623})
    const names=['color.mp4','flat.mp4','lines.mp4','study.json']
    expect(readdirSync(out).sort()).toEqual(names)
    const log=JSON.parse(readFileSync(join(out,'study.json'),'utf8'))
    expect(log).toMatchObject({first:623,last:623,fps:30,width:1920})
    const [image]=log.frames
    expect(image.cover.behindVisor).toBeGreaterThan(0)
    expect(image.drawings.color.svg).toEqual(digest(drawing(623,{}).image()))
    const {lines,flat,color}=image.drawings
    expect(new Set([lines.svg,flat.svg,color.svg]).size).toBe(3)
    for(const name of names.slice(0,3))checkClip(join(out,name))
    await expect(printStudy(out,{first:623,last:623})).rejects.toThrow(/new/)
  }finally{rmSync(dir,{recursive:true,force:true})}
},100000)

function checkClip(file:string){
  const args=['-v','error','-of','json','-count_frames','-show_streams',file]
  const {streams}=JSON.parse(execFileSync('ffprobe',args,{encoding:'utf8'}))
  expect(streams).toHaveLength(1)
  expect(streams[0]).toMatchObject({width:1920,height:1080,nb_read_frames:'1',avg_frame_rate:'30/1',
    color_transfer:'bt709',color_primaries:'bt709',color_space:'bt709'})
}

it('rejects a range outside the single swing shot before exposing a drawing',async()=>{
  await expect(printStudy('never',{first:528,last:625})).rejects.toThrow(/swing/i)
  await expect(printStudy('never',{first:690,last:740})).rejects.toThrow(/swing/i)
  await expect(printStudy('never',{first:623,last:622})).rejects.toThrow(/swing/i)
})
