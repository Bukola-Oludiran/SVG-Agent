"""SkillOpt study of a missing mouth location. Use the same local adapter as the ink experiment."""
from datetime import datetime, timezone
from pathlib import Path
from statistics import mean, median
import json
import sys

here = Path(__file__).resolve().parent
sys.path.insert(0, str(here.parent / 'direction'))
import train as w
from train import base, read, write, rules, digest, start

def fit():
    assert not any((base/s).exists() for s in ('freeze.json','test.json','run'))
    out = base/'run'
    out.mkdir()
    initial = out/'initial.md'
    title = ('# Locate the center of the mouth\n\nUse both outside eye corners. Measure across the eye axis and down toward the chin. '
             'Mark the base of the nose. Set a light dot for the midpoint between the mouth corners. '
             'Use a profile construction if an eye is hidden.\n\n')
    initial.write_text(title + '\n'.join(w.line(k,v) for k,v in start.items())+'\n')
    env = w.Studio()
    cfg = dict(model_backend='qwen',optimizer_backend='qwen_chat',target_backend='qwen_chat',
       optimizer_model='local-discrete-rules',target_model='svg-agent-heads',
       qwen_chat_base_url='http://127.0.0.1:1/v1',out_root=str(out),skill_init=str(initial),
       batch_size=len(env.train),train_size=len(env.train)*12,num_epochs=1,seed=731024,
       accumulation=1,merge_batch_size=1,edit_budget=1,min_edit_budget=1,analyst_workers=1,
       sel_env_num=len(env.valid),eval_test=False,test_env_num=0,use_gate=True,gate_metric='soft',
       lr_control_mode='fixed',use_slow_update=False)
    w.ReflACTTrainer(cfg,env).train()
    policy=w.parse((out/'best_skill.md').read_text())
    if w.quality(env.valid,policy)<=w.quality(env.valid,start):policy=start
    names=['rules.json','train.json','validation.json','run/best_skill.md']
    code=['train.tsv','validation.tsv','cases.mts','learn.py','../direction/train.py',
          '../../../../src/construction/mouth-locator.ts','../../../../src/construction/space.ts']
    write(base/'freeze.json',dict(utc=datetime.now(timezone.utc).isoformat(),policy=policy,
          files={n:digest(base/n) for n in names},code={n:digest(here/n) for n in code},
          trainingSteps=env.trials))
    print('Selected',policy)
    for tag,rows in [('train',env.train),('validation',env.valid)]:
        print(tag,len(rows),*[round((1-w.quality(rows,p))*100,3) for p in (rules['triangle'],start,policy)])

def report():
    lock=read('freeze')
    for s,root in [('files',base),('code',here)]:
        for path,value in lock[s].items():
            assert digest(root/path)==value, path
    result={'unit':'error divided by outer eye span','policy':lock['policy']}
    used=set()
    for label in ('train','validation','test'):
        rows=read(label)
        pages=sorted({row['page'] for row in rows})
        assert not used.intersection(pages)
        used.update(pages)
        data={}
        for key,rule in [('triangle',rules['triangle']),('third',start),('selected',lock['policy'])]:
            errors=[w.chosen(r,rule)['error'] for r in rows]
            data[key]=dict(mean=mean(errors),median=median(errors),worst=max(errors),hits=sum(e<=.1 for e in errors))
        details=[{k:r[k] for k in ('id','page','input','target')}|dict(first=w.chosen(r,start),after=w.chosen(r,lock['policy'])) for r in rows]
        gains=[r['first']['error']-r['after']['error'] for r in details]
        print(label,len(rows),data)
        result[label]=dict(pages=pages,n=len(rows),wins=sum(d>1e-8 for d in gains),ties=sum(abs(d)<=1e-8 for d in gains),
                           losses=sum(d < -1e-8 for d in gains),**data,rows=details)
    result['testSha256']=digest(base/'test.json')
    result['annotationSha256']=digest(here/'test.tsv')
    write(base/'results.json',result)

if __name__=='__main__':
    if '--report' in sys.argv:report()
    else:fit()
