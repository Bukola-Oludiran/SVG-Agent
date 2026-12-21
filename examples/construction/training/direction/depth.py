"""Repeat the SkillOpt procedure with optional tests for limb mass and air gaps."""
import sys
from statistics import mean
import train as work
from train import src,base,read,write,digest,chosen,start,rules
work.text.update({
 'mass':{
 'skip':'Measure the joints only.',
 'whole':'Check how much of the hands, feet, limbs and face remains in view. Give the worst overlap a separate vote.',
 'weakest':'Protect the most hidden hand or foot, then the whole body.',
 'body':'Give the long bones and the face as much attention as the hands and feet.',
 'hands':'Give priority to exposed hand and foot shapes, especially the most hidden one.',
 'light':'Check limb occlusion only as a tie breaker.'},
 'edge':{
 'skip':'Do not estimate the outer contour.',
 'window':'Look for open air around the fingers, heels and toes.',
 'tight':'Separate the most tangled extremity first.',
 'airy':'Emphasize the outer silhouettes of all four extremities.',
 'touch':'Use space around extremities to decide close cases.'},
 'accent':{
 'skip':'Do not compare against the accent studies.',
 'crown':'Preserve the accent of the action while allowing a range near the peak.',
 'center':'Favor the draft closest to the requested accent.',
 'strong':'Get close to the accent and keep the arc strong.',
 'suggest':'Use the accent as a loose guide.'}
})
def train():
    work.main()
    lock=read('freeze')
    for f in ['depth.py','poses-depth.ts','mask.ts','measure-depth.mts','shapes.mts','../../../../src/construction/volume-read.ts']:
        lock['code'][f]=digest(src/f)
    for f in ['proof-train.json','proof-validation.json']:
        lock['files'][f]=digest(base/f)
    write(base/'freeze.json',lock)
def report():
    import evaluate
    evaluate.main()
    results=read('results')
    rows=read('test')
    for part,subset in [('train',read('train')),('validation',read('validation')),('test',rows),
                        ('novel',[r for r in rows if r['novel']])]:
        old=[chosen(r,rules['pilotRule']) for r in subset]
        assert all(q['id']==r['pilotRule'] for r,q in zip(subset,old))
        results[part]['pilotRule']=mean(q['soft'] for q in old)
    results['proofSha256']=digest(base/'proof-test.json')
    write(base/'results.json',results)
if __name__=='__main__':
    if '--report' in sys.argv:report()
    else:train()
