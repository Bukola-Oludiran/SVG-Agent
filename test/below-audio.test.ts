import {execFileSync} from 'node:child_process'
import {expect,it} from 'vitest'
import {sequence} from '../examples/life/below/score.mts'

function python(script:string){
  const path="from pathlib import Path\nfrom runpy import run_path\nfolder=Path('examples/life/below')\n"
  return execFileSync('python3',['-I','-B','-c',path+script],{encoding:'utf8'})
}

it('keeps every caption cue on the same frame as the performance for each direction',()=>{
  const output=python(`
import json
schedule=run_path(str(folder/'captions.py'))
for delay in range(13):
    marks=schedule['cues']({'answerDelay':delay})
    tracks=schedule['track'](marks,720,898)
    print(json.dumps([marks,tracks]))
`)
  output.trim().split('\n').forEach((line,i)=>{
    const [marks,text]=JSON.parse(line)
    expect(marks).toEqual(sequence({answerDelay:i}).cues)
    expect(text).toContain('key')
    expect(text).toContain('chirp')
    expect(text).not.toContain('winds')
    if(i===6)expect(text).toContain('00:00:02.533 -->')
    if(i===0)expect(text).toContain('00:00:02.333 -->')
  })
  expect(output.trim().split('\n')).toHaveLength(13)
})

const compareMix=`
import numpy as np
sound=run_path(str(folder/'foley.py'))
bed=sound['background']()
def mix(n):
    marks=sound['cues']({'answerDelay':n})
    return sound['mix'](marks,bed).astype('int32')
original=mix(0)
late=mix(6)
assert original.shape==(2880000,2)
assert abs(original).max() < 31785
a=original-bed
b=late-bed
assert np.any(a)
assert np.array_equal(a[:-9600],b[9600:])
assert not np.any(a[:730*1600]) and not np.any(b[889*1600:])
assert np.array_equal(original[:730*1600],late[:730*1600])
assert np.array_equal(original[889*1600:],late[889*1600:])
assert not np.array_equal(original[:,0],original[:,1])
for f in [790,815,852]:
    edge=(f-1)*1600
    hit=abs(a[edge:edge+1600]).max()
    prior=abs(a[edge-1600:edge]).max()
    assert hit > 2800 and hit > prior*2,(f,hit,prior)
print('matched')
`

it('moves the metal, glass and reply by 9600 stereo sample frames with the independent bed bit-exact',()=>{
  const output=python(compareMix)
  expect(output.trim()).toBe('matched')
},95000)

it('makes the OpenToonz sheet and video encoder agree on the title and length',()=>{
  const result=python(`
sheet=run_path(str(folder.parent/'station/xsheet.py'))
encoder=run_path(str(folder.parent/'station/finish.py'))
levels,title,end=sheet['timeline']('glass')
assert len(levels)==12
assert title==encoder['TITLES'][12]
assert end==encoder['FRAMES'][12]==1800
print(title)
`)
  expect(result.trim()).toBe('The Bird Below')
})

it('gives the smaller bird a rising reply to Pip’s falling call',()=>{
  const text=python(`
import numpy as np
s=run_path(str(folder/'foley.py'))
def whistle(baby):
    w=s['workshop'](30,33335)
    if baby:s['fledgling'](w,1,(0,1.,1.08))
    else:w.pip(1,0,1.)
    def peak(ms):
        y=w.mix[ms*48:(ms+25)*48,0]
        return 20*np.argmax(abs(np.fft.rfft(y*np.hanning(len(y)),n=2400)))
    return [int(peak(t)) for t in (50,158)]
blue,copper=whistle(False),whistle(True)
print(blue,copper)
assert blue[0]>blue[1] and copper[0]<copper[1],(blue,copper)
assert copper[0]<.8*blue[0]
`)
  expect(text).toContain('[')
})
