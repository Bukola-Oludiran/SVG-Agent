"""Select expression controls for the lip arch. Preserve eye construction."""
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
    initial.write_text('# Set the mouth over the dental arch\n\nKeep the head, camera and eyes fixed. Given the acting cue, set the span, opening and depth of the lips. Check the far corner in three-quarter view.\n\n'+'\n'.join(w.line(k,v) for k,v in start.items())+'\n')
    env=w.Studio()
    cfg=dict(model_backend='qwen',optimizer_backend='qwen_chat',target_backend='qwen_chat',
       optimizer_model='local-discrete-rules',target_model='svg-agent-mouth',
       qwen_chat_base_url='http://127.0.0.1:1/v1',out_root=str(out),skill_init=str(initial),
       batch_size=len(env.train),train_size=len(env.train)*15,num_epochs=1,seed=32978,
       accumulation=1,merge_batch_size=1,edit_budget=1,min_edit_budget=1,analyst_workers=1,
       sel_env_num=len(env.valid),eval_test=False,test_env_num=0,use_gate=True,gate_metric='soft',
       lr_control_mode='fixed',use_slow_update=False)
    w.ReflACTTrainer(cfg,env).train()
    policy=w.parse((out/'best_skill.md').read_text())
    if w.quality(env.valid,policy)<=w.quality(env.valid,start):policy=start
    names=['rules.json','train.json','validation.json','run/best_skill.md']
    source=['train.tsv','validation.tsv','measure.mts','fit.py','../../direction/train.py']+[
        '../../../../../src/construction/'+n+'.ts' for n in
        ('mouth-cue','profile-form','side-policy','side-rule','oral','eyes','orbital','oral-layout','dental','mandible','occipital','jaw-rule','jaw-performance')]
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
    result={'unit':'eye separation','target':['mouth center x','mouth center y','span','opening'],
            'policy':lock['policy'],'seed':start}
    policy=lock['policy']
    used=set()
    for label in ('train','validation','test','extra'):
        rows=read(label)
        pages=sorted({row['id'].split('-')[0] for row in rows})
        assert not used.intersection(pages),pages
        used.update(pages)
        def errors(r,part):
            return [abs(x-y) if y is not None else None for x,y in zip(r[part],r['target'],strict=True)]
        scores=[dict(id=r['id'],cue=r['cue'],turn=r['turn'],pitch=r['pitch'],
                    seed=w.chosen(r,start)['error'],selected=w.chosen(r,policy)['error']) for r in rows]
        avg={k:mean(x[k] for x in scores) for k in ('seed','selected')}
        wins=sum(x['seed']>x['selected']+1e-8 for x in scores)
        losses=[x['id'] for x in scores if x['seed']<x['selected']-1e-8]
        record=dict(n=len(rows),pages=pages,mean=avg,wins=wins,losses=losses,rows=scores)
        if label in ('test','extra'):
            for part in ('original','selected'):
                values=[errors(r,part) for r in rows]
                record[part+'ByField']=[mean(q) if (q:=[v[i] for v in values if v[i]!=None]) else None for i in range(16)]
                for r,e,s in zip(rows,values,scores,strict=True):
                    assert abs(mean(e[6:10])-s['seed' if part=='original' else 'selected'])<1e-10
                    s[part+'Mouth']=r[part][6:10]
                    s['target']=r['target'][6:10]
            # Eye sockets and nose stay put. The lower face is allowed to
            # rotate with the lower teeth. Report the movement separately.
            record['chinChange']=[mean(abs(r['selected'][i]-r['original'][i]) for r in rows) for i in (10,11)]
            record['annotationSha256']=digest(here/(label+'.tsv'))
            record['scoreSha256']=digest(base/(label+'.json'))
        result[label]=record
        print(label,len(rows),avg,wins,'wins',len(losses),'losses')
    write(base/'results.json',result)

if __name__=='__main__':
    if '--report' in sys.argv:report()
    else:fit()
