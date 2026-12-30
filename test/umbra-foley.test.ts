import {execFileSync} from 'node:child_process'
import {it,expect} from 'vitest'
import {strikes} from '../examples/life/umbra/lock.mts'
import {bolts} from '../examples/life/umbra/viaduct.mts'
import {flashes} from '../examples/life/umbra/load.mts'

it('syncs the two flashes, six catches and six bridge hinges with the drawing clock',()=>{
  const script=`
import runpy,numpy as np,json
mix=runpy.run_path('examples/life/umbra/foley.py')
y=mix['mix']()
assert y.dtype==np.int16 and y.shape==(2880000,2)
x=y.astype(np.float64)/32768
assert abs(x).max()<.94 and abs(x[0]).max()<.001 and abs(x[-1]).max()<.001
assert np.mean((x[:,0]-x[:,1])**2)>.00015
def rms(a,b):
    return np.mean(x[(a-1)*1600:b*1600]**2)**.5
quiet=rms(1219,1240)
for t in mix['STRIKES']+mix['BOLTS']+mix['FLASHES']:
    assert rms(t,t+3)>2.8*quiet, (t,rms(t,t+3),quiet)
assert rms(775,780)>rms(808,824)*1.55
print(json.dumps([mix['STRIKES'],mix['BOLTS'],mix['FLASHES']]))
`
  const frames=JSON.parse(execFileSync('python3',['-I','-B','-c',script],{encoding:'utf8'}))
  expect(frames).toEqual([strikes,bolts,flashes])
},80000)

it('keeps a partial cut of the swing at relative time zero and trims its last caption',()=>{
  const script=`
import runpy
vtt=runpy.run_path('examples/life/umbra/captions.py')
print(vtt['track'](620,640))
`
  const cut=execFileSync('python3',['-I','-B','-c',script],{encoding:'utf8'})
  expect(cut).toContain('00:00:00.000 --> 00:00:00.700')
  expect(cut).toMatch(/glass|hinge|metal|lantern|brass/i)
})
