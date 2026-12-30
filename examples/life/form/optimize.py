"""Calibrate unposed body proportions as a separate SkillOpt task.
Each example is one distinct body, without camera or pose repeats.
Usage SKILLOPT_DIR=/checkout python3 optimize.py FORM_DIR
"""
from pathlib import Path
import json,sys,hashlib,inspect
from datetime import datetime,timezone
import numpy as np
here=Path(__file__).resolve().parent
sys.path.insert(0,str(here.parent))
base=Path(sys.argv[1]).resolve()
fields=['limbs','hips','waist','ribs']
modes={
 'mean':([],None,'Use the sample mean for all builds.'),
 'basic':([0,1,2,3,6,7],.12,'Read the hip span, head height and segment lengths.'),
 'frame':([0,4,5,8,9],.12,'Read the hip span and four distal widths.'),
 'flex':(list(range(10)),.15,'Combine length and girth with stronger shrinkage.'),
 'flexFine':(list(range(10)),.012,'Combine length and girth with lighter shrinkage.'),
 'turn':(list(range(10)),.002,'Combine length and girth with minimal shrinkage.'),
 'turnFine':([0,4,5,8,9],.009,'Read the hip span and four distal widths with lighter shrinkage.')
}
def read(file):return json.loads((base/(file+'.json')).read_text())
def write(name,value):
    with (base/(name+'.json')).open('x') as f:json.dump(value,f,indent=1,allow_nan=False)
def digest(path):return hashlib.sha256(path.read_bytes()).hexdigest()
def target(row,k):
    t=row['truth']
    return np.array(t[k] if k!='limbs' else t['arm']+t['leg'])
def coefficients(rows,k,tag):
    order,reg,_=modes[tag]
    x=np.array([r['cues'] for r in rows])
    y=np.array([target(r,k)for r in rows])
    mu=x.mean(axis=0)
    fitted=np.zeros((10,len(y[0])))
    if order:
        sigma=x[:,order].std(axis=0)
        a=(x[:,order]-mu[order])/sigma
        fitted[order]=np.linalg.solve(a.T@a+np.eye(len(order))*reg*len(a),a.T@(y-y.mean(axis=0)))/sigma[:,None]
    bias=y.mean(axis=0)-mu@fitted
    return (np.vstack((bias,fitted)).T.round(10)).tolist()
def error(row,k,weights):
    true=target(row,k)
    guess=np.array(weights)@np.array([1]+row['cues'])
    return float(np.mean(np.abs(guess-true)/true))
def train():
    for tag in ('locked.json','test.json','run'):
        if (base/tag).exists():raise ValueError('Use a fresh training folder')
    train=read('train')
    valid=read('validation')
    if set(train)&set(valid):raise ValueError('Body overlap')
    policies={k:{name:coefficients(list(train.values()),k,name)for name in modes}for k in fields}
    write('candidates',policies)
    for name,ex in [('train',train),('validation',valid)]:
        write(name+'-scores',{n:{k:{mode:error(r,k,w)for mode,w in table.items()}for k,table in policies.items()}for n,r in ex.items()})
    # Reuse the tested four-clause adapter and its local validation gate.
    import fit
    import skillopt
    fit.start={k:'mean' for k in fields}
    fit.rules.update(kind='life-proportions',heading='Build volumes from a sparse proportion card')
    fit.text={k:{m:label for m,(_,_,label) in modes.items()}for k in fields}
    fit.choices=fit.text
    env=fit.Studio()
    out=base/'run'
    out.mkdir()
    initial=out/'initial.md'
    initial.write_text(fit.rules['heading']+'\n\n'+'\n'.join(fit.line(k,v)for k,v in fit.start.items())+'\n')
    cfg=dict(model_backend='qwen',optimizer_backend='qwen_chat',target_backend='qwen_chat',
        optimizer_model='local-discrete-rules',target_model='svg-agent-form',
        qwen_chat_base_url='http://127.0.0.1:1/v1',out_root=str(out),skill_init=str(initial),
        batch_size=len(env.train),train_size=len(env.train)*47,num_epochs=1,seed=215381,
        accumulation=1,merge_batch_size=1,edit_budget=1,min_edit_budget=1,analyst_workers=1,
        sel_env_num=len(env.valid),eval_test=False,test_env_num=0,use_gate=True,gate_metric='soft',
        lr_control_mode='fixed',use_slow_update=False)
    fit.ReflACTTrainer(cfg,env).train()
    policy=fit.parse((out/'best_skill.md').read_text())
    sums={k:dict(n=len(rows),before=1-fit.quality(rows,fit.start),after=1-fit.quality(rows,policy))
        for k,rows in [('train',env.train),('validation',env.valid)]}
    if sums['validation']['after']>=sums['validation']['before']:raise ValueError('Reselect')
    write('volume',{k:policies[k][p]for k,p in policy.items()})
    files=['train.json','validation.json','train-scores.json','validation-scores.json','candidates.json','run/best_skill.md','volume.json']
    code=['roster.json','gather.py','measure.py','optimize.py','../capture.py','../fit.py','../prepare.py','../../../src/construction/life/volume.ts']
    write('locked',dict(utc=datetime.now(timezone.utc).isoformat(),policy=policy,summary=sums,
        files={n:digest(base/n) for n in files},code={n:digest(here/n) for n in code},trials=env.trials,
        trainer=digest(Path(inspect.getfile(fit.ReflACTTrainer))),skillopt=skillopt.__version__))
    print(policy,sums)
def test():
    freeze=read('locked')
    for directory,names in [(here,freeze['code']),(base,freeze['files'])]:
        for n,h in names.items():
            if h!=digest(directory/n):raise ValueError('Changed file '+n)
    samples=read('test')
    if set(samples)&(set(read('train'))|set(read('validation'))):raise ValueError('Body overlap')
    models=read('candidates')
    summary={}
    for part in [*fields,'all']:
        keys=fields if part=='all' else [part]
        scores={}
        for label,hh in [('mean',{k:'mean'for k in keys}),('lengths',{k:'basic' for k in keys}),('selected',freeze['policy'])]:
            scores[label]={n:float(np.mean([error(r,k,models[k][hh[k]])for k in keys]))*100 for n,r in samples.items()}
        summary[part]={k:float(np.mean(list(v.values())))for k,v in scores.items()}
        summary[part]['samples']=scores
        print(part,*(round(summary[part][k],3)for k in ('mean','lengths','selected')))
    write('scores',dict(unit='Mean absolute percent error. Equal weight for each of the four groups.',count=len(samples),summary=summary))
if __name__=='__main__':
    if len(sys.argv)>2 and sys.argv[2]=='test':test()
    else:train()
