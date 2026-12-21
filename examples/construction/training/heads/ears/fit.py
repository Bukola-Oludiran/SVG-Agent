"""Select a profile for the outer ear, without moving the skull."""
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
    initial.write_text('# Set the ear on the side plane\n\nKeep the attachment and vertical size. Start with a C and check the back and front edges at one quarter, one half and three quarters of its height.\n\n'+'\n'.join(w.line(k,v) for k,v in start.items())+'\n')
    env=w.Studio()
    cfg=dict(model_backend='qwen',optimizer_backend='qwen_chat',target_backend='qwen_chat',
       optimizer_model='local-discrete-rules',target_model='svg-agent-ear',
       qwen_chat_base_url='http://127.0.0.1:1/v1',out_root=str(out),skill_init=str(initial),
       batch_size=len(env.train),train_size=len(env.train)*15,num_epochs=1,seed=32980,
       accumulation=1,merge_batch_size=1,edit_budget=1,min_edit_budget=1,analyst_workers=1,
       sel_env_num=len(env.valid),eval_test=False,test_env_num=0,use_gate=True,gate_metric='soft',
       lr_control_mode='fixed',use_slow_update=False)
    w.ReflACTTrainer(cfg,env).train()
    policy=w.parse((out/'best_skill.md').read_text())
    if w.quality(env.valid,policy)<=w.quality(env.valid,start):policy=start
    names=['rules.json','train.json','validation.json','run/best_skill.md']
    source=['train.tsv','validation.tsv','samples.mts','fit.py','../../direction/train.py','../../../../../src/construction/auricle.ts','../../../../../src/construction/profile-form.ts']+[
        '../../../../../src/construction/'+n+'.ts' for n in
        ('oral-layout','dental','mandible','occipital','jaw-rule','jaw-performance','side-policy','side-rule')]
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
    result={'unit':'mean absolute distance in ear heights over six side landmarks','policy':policy,
            'controls':rules['choices'][w.key(policy)],'nRules':len(rules['choices'])}
    seen=set()
    for label in ('train','validation','test'):
        rows=read(label)
        pages=sorted({r['page'] for r in rows})
        assert not seen.intersection(pages)
        seen.update(pages)
        samples=[dict(id=r['id'],target=r['target'],seed=w.chosen(r,start)['error'],
                      selected=w.chosen(r,policy)['error']) for r in rows]
        losses=[x['id'] for x in samples if x['seed']<x['selected']]
        avg={key:mean(x[key] for x in samples) for key in ('seed','selected')}
        result[label]=dict(pages=pages,n=len(rows),mean=avg,losses=losses,rows=samples)
        print(label,len(rows),avg,'losses',losses)
    result['testSha256']=digest(base/'test.json')
    result['annotationSha256']=digest(here/'test.tsv')
    write(base/'results.json',result)

if __name__=='__main__':
    if '--report' in sys.argv:report()
    else:fit()
