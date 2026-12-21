"""Select a single side construction, with no character targets."""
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
    initial.write_text('# Construct a side view\n\nSet one square from crown to chin. Drop a vertical from the brow and keep the eye level horizontal. Use the following starting points before varying the character.\n\n'+'\n'.join(w.line(k,v) for k,v in start.items())+'\n')
    env=w.Studio()
    cfg=dict(model_backend='qwen',optimizer_backend='qwen_chat',target_backend='qwen_chat',
       optimizer_model='local-discrete-rules',target_model='svg-agent-side',
       qwen_chat_base_url='http://127.0.0.1:1/v1',out_root=str(out),skill_init=str(initial),
       batch_size=len(env.train),train_size=len(env.train)*15,num_epochs=1,seed=32975,
       accumulation=1,merge_batch_size=1,edit_budget=1,min_edit_budget=1,analyst_workers=1,
       sel_env_num=len(env.valid),eval_test=False,test_env_num=0,use_gate=True,gate_metric='soft',
       lr_control_mode='fixed',use_slow_update=False)
    w.ReflACTTrainer(cfg,env).train()
    policy=w.parse((out/'best_skill.md').read_text())
    if w.quality(env.valid,policy)<=w.quality(env.valid,start):policy=start
    names=['rules.json','train.json','validation.json','run/best_skill.md']
    source=['train.tsv','validation.tsv','mark.mts','fit.py','../../direction/train.py','../../../../../src/construction/side-rule.ts']
    write(base/'freeze.json',dict(utc=datetime.now(timezone.utc).isoformat(),policy=policy,
          files={n:digest(base/n) for n in names},code={n:digest(here/n) for n in source},trainingSteps=env.trials))
    print('Selected',policy)
    for label,rows in [('train',env.train),('validation',env.valid)]:
        print(label,len(rows),mean(a['original']['error'] for a in rows),*[1-w.quality(rows,p) for p in (start,policy)])

def report():
    lock=read('freeze')
    for s,root in [('files',base),('code',here)]:
        for path,value in lock[s].items():
            assert digest(root/path)==value,path
    result={'unit':'mean absolute error in head heights, equal drawings','policy':lock['policy']}
    used=set()
    for label in ('train','validation','test'):
        rows=read(label)
        pages=sorted({row['id'].split('-')[0] for row in rows})
        assert not used.intersection(pages)
        used.update(pages)
        samples=[dict(id=r['id'],target=r['target'],old=r['original']['error'],first=w.chosen(r,start)['error'],
                     selected=w.chosen(r,lock['policy'])['error']) for r in rows]
        losses=[x['id'] for x in samples if x['old'] < x['selected']]
        avg={key:mean(x[key] for x in samples) for key in ('old','first','selected')}
        result[label]=dict(pages=pages,n=len(rows),mean=avg,losses=losses,rows=samples)
        print(label,len(rows),avg,'losses',losses)
    result['testSha256']=digest(base/'test.json')
    result['annotationSha256']=digest(here/'test.tsv')
    write(base/'results.json',result)

if __name__=='__main__':
    if '--report' in sys.argv:report()
    else:fit()
