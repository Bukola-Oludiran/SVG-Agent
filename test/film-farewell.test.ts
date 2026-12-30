import {execFileSync} from 'node:child_process'
import {mkdtempSync,readFileSync,readdirSync,rmSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {expect,it,vi} from 'vitest'

function storage(...args:string[]){
  const command=['--import','tsx','cli.ts','storage',...args]
  return JSON.parse(execFileSync(process.execPath,command,{encoding:'utf8'}))
}

function prepare(root:string,take:object){
  const input=join(root,'Take.json')
  writeFileSync(input,JSON.stringify(take))
  return ['produce','--scene','farewell','--take',input,'--out',join(root,'show'),
    '--width','320','--cels','320','--jobs','1','--verify-all']
}

it('streams a silent take through storage and reopens a chosen level',()=>{
  const root=mkdtempSync(join(tmpdir(),'farewell-'))
  try{
    const args=prepare(root,{performance:'silent',direction:'doubt'})
    const {report}=storage(...args,'--first','47','--last','47')
    expect(report.checks).toEqual({records:1,totalLayers:12,redrawnLayers:12})
    const out=join(root,'show')
    expect(readdirSync(out).sort()).toEqual(['Production.json','Take.json','Take.sqlite','signal-0047-0047.mp4'])
    const project=join(out,'Take.sqlite')
    const result=storage('verify',project,'--name','main','--camera','signal','--frames','47','--levels','Front')
    expect(result).toMatchObject({checked:1,generated:1,skipped:0})
    const shot=storage('shot',project,'--name','main','--plan','--frames','47','--out',join(root,'cut'))
    expect(shot).toMatchObject({camera:'signal',levels:12,sound:false,first:47,last:47})
  }finally{
    rmSync(root,{force:true,recursive:true})
  }
},150000)

it('mixes the train and the two signals in stereo with space for the reply',()=>{
  const test=`
import runpy
import numpy as np
score=runpy.run_path("examples/life/farewell/soundstage.py")
fx=score["atmosphere"]()
assert fx.shape == (2880000,2) and np.isfinite(fx).all()
assert not np.allclose(fx[:,0],fx[:,1])
def rms(i,j):
    return np.mean(fx[(i-1)*1600:j*1600]**2)**.5
assert rms(1065,1084) > 2*rms(1325,1374)
assert rms(1117,1135) > 2*rms(1325,1374)
assert rms(1459,1517) > 2*rms(1325,1374)
assert rms(420,570) > .0001
`
  execFileSync('python3',['-I','-B','-c',test])
},60000)

it('places both edited lines at the exact samples and leaves the 38-frame pause open',()=>{
  const test=`
import runpy, numpy as np
mix=runpy.run_path('examples/life/farewell/foley.py')
a=mix['dialogue']('doubt')
b=mix['dialogue']('concern')
assert a.shape==b.shape==(2880000,2)
start=585*1600
answer=669*1600
assert not a[:start].any() and not b[:start].any()
assert not a[start+58*1600:answer+12*1600].any()
assert not b[start+46*1600:answer].any()
assert np.max(np.abs(b[start:answer]))>.25
assert not np.array_equal(a[start:answer],b[start:answer])
assert np.max(np.abs(b[answer:]))>.25
assert np.array_equal(a[answer+12*1600:],b[answer:-12*1600])
assert not a[790*1600:].any()
`
  execFileSync('python3',['-I','-B','-c',test])
},30000)

it('moves the captions with the reading, clips partial shots and reaches one minute',()=>{
  const test=`
import runpy
cue=runpy.run_path('examples/life/farewell/captions.py')
clip=cue['track']('concern',615,700)
assert '00:00:00.000 -->' in clip and 'We could go back.' in clip
assert 'I just…' in clip and "didn't" not in clip
assert '00:00:02.867' in clip
other=cue['track']('doubt',615,700)
assert '00:00:02.233 -->' in other
full=cue['track']('concern',1,1800)
assert full.startswith('WEBVTT') and "I didn't say goodbye." in full
assert '00:01:00.000' in full
`
  execFileSync('python3',['-I','-B','-c',test])
})

it('saves and restores all three voice takes once, even for a two-frame sound cut',()=>{
  const root=mkdtempSync(join(tmpdir(),'farewell-sound-'))
  try{
    const args=prepare(root,{performance:'film'})
    const {report}=storage(...args,'--first','612','--last','613','--effects')
    expect(report.checks.redrawnLayers).toBe(24)
    expect(report.effects).toBe(true)
    const out=join(root,'show'),project=join(out,'Take.sqlite')
    const sub=readFileSync(join(out,'signal-0612-0613.vtt'),'utf8')
    expect(sub).toContain('00:00:00.000 --> 00:00:00.067')
    expect(sub).toContain('We could go back.')
    const shot=storage('shot',project,'--name','main','--frames','612-613','--plan','--out',join(root,'cut'))
    expect(shot.sound).toBe(true)
    compareVoices(project,root)
  }finally{
    rmSync(root,{recursive:true,force:true})
  }
},150000)

function compareVoices(project:string,root:string){
  const checkOut=join(root,'edit'),engine=join(root,'source')
  storage('restore',project,'--name','main','--out',checkOut,'--jobs','1')
  storage('source',project,'--name','main','--out',engine)
  const scene='examples/life/farewell'
  const voices=['Concern.wav','Doubt.wav','Goodbye.wav']
  expect(readdirSync(join(checkOut,'Voices')).sort()).toEqual(voices)
  const bytes=(file:string)=>readFileSync(file)
  for(const name of voices){
    const path=join(scene,'voices',name)
    expect(bytes(path).equals(bytes(join(checkOut,'Voices',name)))).toBe(true)
    expect(bytes(path).equals(bytes(join(engine,path)))).toBe(true)
  }
  const timing=join(scene,'timing.json')
  expect(bytes(timing).equals(bytes(join(engine,timing)))).toBe(true)
}

it('opens storage for recovery when the live timing sheet is unreadable',async()=>{
  vi.resetModules()
  vi.doMock('../examples/life/farewell/timing.json',()=>{throw Error('Damaged timing sheet')})
  try{
    const {storageCommand}=await import('../src/film/storage/cli.ts')
    await expect(storageCommand(['source'])).rejects.toThrow('Give one catalog filename')
  }finally{
    vi.doUnmock('../examples/life/farewell/timing.json')
    vi.resetModules()
  }
})

it('rejects a bad voice before it starts the renderer',async()=>{
  vi.resetModules()
  vi.doMock('../examples/life/farewell/recordings.mts',()=>({
    recordings(){throw Error('Wrong voice samples')}
  }))
  const root=mkdtempSync(join(tmpdir(),'farewell-preflight-'))
  try{
    const files=await import('../src/film/storage/files.ts')
    const stage=vi.spyOn(files,'stage')
    const {produce}=await import('../examples/life/return/compact.mts')
    const args=prepare(root,{performance:'film'}).slice(1)
    await expect(produce([...args,'--first','612','--last','612'])).rejects.toThrow('Wrong voice samples')
    expect(stage).not.toHaveBeenCalled()
    expect(readdirSync(root)).toEqual(['Take.json'])
  }finally{
    vi.restoreAllMocks()
    vi.doUnmock('../examples/life/farewell/recordings.mts')
    vi.resetModules()
    rmSync(root,{force:true,recursive:true})
  }
})
