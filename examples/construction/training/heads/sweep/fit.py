"""Fit the shape of the jaw contour across side and oblique views."""
from datetime import datetime,timezone
from pathlib import Path
from statistics import mean
import sys
here=Path(__file__).resolve().parent
sys.path.insert(0,str(here.parent.parent/'direction'))
import train as w
from train import base,read,write,start,digest,rules

def fit():
    assert not any((base/s).exists() for s in ('freeze.json','test.json','run'))
    out=base/'run'; out.mkdir()
    initial=out/'initial.md'
    initial.write_text('# Turn the jaw\n\nCompare seven depths along the chord under the ear to the base of the chin. Keep the same structure through all views.\n\n'+'\n'.join(w.line(k,v) for k,v in start.items())+'\n')
    env=w.Studio()
    cfg=dict(model_backend='qwen',optimizer_backend='qwen_chat',target_backend='qwen_chat',
       optimizer_model='local-discrete-rules',target_model='svg-agent-sweep',
       qwen_chat_base_url='http://127.0.0.1:1/v1',out_root=str(out),skill_init=str(initial),
       batch_size=len(env.train),train_size=len(env.train)*15,num_epochs=1,seed=13477,
       accumulation=1,merge_batch_size=1,edit_budget=1,min_edit_budget=1,analyst_workers=1,
       sel_env_num=len(env.valid),eval_test=False,test_env_num=0,use_gate=True,gate_metric='soft',
       lr_control_mode='fixed',use_slow_update=False)
    w.ReflACTTrainer(cfg,env).train()
    policy=w.parse((out/'best_skill.md').read_text())
    if w.quality(env.valid,policy)<=w.quality(env.valid,start):policy=start
    names=['rules.json','train.json','validation.json','run/best_skill.md']
    source=['train.tsv','validation.tsv','measure.mts','fit.py','../../direction/train.py','../../../../../src/construction/jaw-rule.ts']
    source+=['../../../../../src/construction/'+n+'.ts' for n in ('jaw-outline','jaw-performance','profile-form','mandible','space','sections')]
    write(base/'freeze.json',dict(utc=datetime.now(timezone.utc).isoformat(),policy=policy,
          files={n:digest(base/n) for n in names},code={n:digest(here/n) for n in source},trainingSteps=env.trials))
    print('Selected',policy)
    for label,rows in [('train',env.train),('validation',env.valid)]:
        print(label,len(rows),*[1-w.quality(rows,p) for p in (start,policy)])

def report():
    lock=read('freeze')
    for s,root in [('files',base),('code',here)]:
        for path,value in lock[s].items():
            assert digest(root/path)==value,path
    policy=lock['policy']
    result={'unit':'Mean absolute deviation at seven perpendiculars in ear-base to chin lengths','policy':policy,
            'controls':rules['choices'][w.key(policy)],'nRules':len(rules['choices'])}
    seen=set()
    for label in ('train','validation','test'):
        rows=read(label)
        pages=sorted({r['page'] for r in rows})
        assert not seen.intersection(pages)
        seen.update(pages)
        samples=[dict(id=r['id'],target=r['target'],yaw=r['yaw'],pitch=r['pitch'],seedShape=w.chosen(r,start)['sample'],selectedShape=w.chosen(r,policy)['sample'],seed=w.chosen(r,start)['error'],
                      selected=w.chosen(r,policy)['error']) for r in rows]
        losses=[x['id'] for x in samples if x['seed']<x['selected']]
        avg={key:mean(x[key] for x in samples) for key in ('seed','selected')}
        byView={}
        for view,test in [('profile',lambda x:x==90),('turn',lambda x:0<x<90),('front',lambda x:x==0)]:
            chosen=[r for r in samples if test(r['yaw'])]
            if chosen:byView[view]=dict(n=len(chosen),**{k:mean(q[k] for q in chosen) for k in ('seed','selected')})
        result[label]=dict(pages=pages,n=len(rows),mean=avg,losses=losses,views=byView,rows=samples)
        print(label,len(rows),avg,'losses',losses)
    result['testSha256']=digest(base/'test.json')
    result['annotationSha256']=digest(here/'test.tsv')
    write(base/'results.json',result)

if __name__=='__main__':
    if '--report' in sys.argv:report()
    else:fit()


