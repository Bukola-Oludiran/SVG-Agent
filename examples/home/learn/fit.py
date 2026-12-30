"""Train an editable animation procedure with Microsoft SkillOpt. Local deterministic adapter only.
SKILLOPT_DIR=/path/to/skillopt python3 fit.py <new-run-with-train-and-validation>
"""
from pathlib import Path
from datetime import datetime,timezone
import hashlib,json,sys,os,re
from statistics import mean
sys.path.insert(0,os.environ['SKILLOPT_DIR'])
from skillopt.envs.base import EnvAdapter
from skillopt.engine.trainer import ReflACTTrainer

src=Path(__file__).resolve().parent
base=Path(sys.argv[1]).resolve()
def read(name):
    return json.loads((base/(name+'.json')).read_text())
def write(file,obj):
    file.parent.mkdir(parents=True,exist_ok=True)
    file.write_text(json.dumps(obj,indent=2)+'\n')
def digest(file):
    return hashlib.sha256(file.read_bytes()).hexdigest()

rules=read('rules')
start=rules['seed']
choices=text=rules['language']
weights=rules.get('weights')
def line(k,v):
    return '- ['+k+'='+v+'] '+text[k][v]
def key(cfg):return '/'.join(cfg[k] for k in start)
def parse(content):
    fields=dict(re.findall(r'^- \[(\w+)=(\w+)\]',content,re.M))
    if set(fields)!=set(start) or any(line(k,v) not in content for k,v in fields.items()):
        raise AssertionError('Unexpected procedure')
    return fields
def chosen(row,cfg):
    if not weights or isinstance(row['options'],dict):return row['options'][key(cfg)]
    v=[n for k in start for n in weights[k][cfg[k]]]
    return max(row['options'],key=lambda opt:sum(a*b for a,b in zip(opt['features'],v,strict=True)))
def quality(rows,cfg):
    return mean(chosen(r,cfg)['soft'] for r in rows)
class Studio(EnvAdapter):
    """Reflect on training failures. Compare one clause at a time. Validation is read by rollouts only."""
    def __init__(self):
        self.train=read('train')
        self.valid=read('validation')
        self.tried={key(start)}
        self.trials=[]
    def get_task_types(self):return [rules['kind']]
    def build_train_env(self,batch_size,seed,**kw):
        return self.train
    def build_eval_env(self,env_num,split,seed,**kw):
        assert split=='valid_seen' and env_num==len(self.valid)
        return self.valid
    def rollout(self,env_manager,skill_content,out_dir,**kw):
        policy=parse(skill_content)
        rows=[]
        for row in env_manager:
            s=chosen(row,policy)
            rows.append(dict(id=row['id'],task_type=rules['kind'],soft=s['soft'],hard=s['hard'],selected=s.get('id',key(policy))))
        write(Path(out_dir)/'observations.json',rows)
        return rows
    def reflect(self,results,skill_content,out_dir,**kw):
        cfg=parse(skill_content)
        scores=[]
        for k in start:
            for v in choices[k]:
                opt={**cfg,k:v}
                if key(opt) not in self.tried:
                    scores.append((quality(self.train,opt),k,v,key(opt)))
        if not scores:return []
        val,k,v,ident=max(scores)
        self.tried.add(ident)
        current=quality(self.train,cfg)
        before={r['id']:chosen(r,cfg)['soft'] for r in self.train}
        delta={r['id']:chosen(r,{**cfg,k:v})['soft']-before[r['id']] for r in self.train}
        step=dict(clause=k,before=cfg[k],after=v,prior=cfg,train=current,candidate=val,
                  wins=sum(x>1e-8 for x in delta.values()),losses=sum(x< -1e-8 for x in delta.values()))
        self.trials.append(step)
        write(Path(out_dir)/'neighbors.json',dict(quality=scores,change=delta))
        print('Try',len(self.trials),k,v,round(current,5),round(val,5),flush=True)
        return [dict(source_type='failure',patch=dict(edits=[dict(op='replace',target=line(k,cfg[k]),
              content=line(k,v),reason='Best remaining single change in the measured motion exercises.')]))]
def main():
    assert not any((base/s).exists() for s in ('freeze.json','test.json','run'))
    out=base/'run';out.mkdir()
    initial=out/'initial.md'
    heading=rules['heading']+'\n\n'+rules['teaching']
    initial.write_text(heading+'\n\n'+'\n'.join(line(k,v) for k,v in start.items())+'\n')
    env=Studio()
    trials=rules.get('trials',12)
    # Backend names are required by the configuration model. The adapter
    # provides every prediction and every proposal. No API client is called.
    cfg=dict(model_backend='qwen',optimizer_backend='qwen_chat',target_backend='qwen_chat',
       optimizer_model='local-discrete-rules',target_model='svg-agent-'+rules['kind'],
       qwen_chat_base_url='http://127.0.0.1:1/v1',out_root=str(out),skill_init=str(initial),
       batch_size=len(env.train),train_size=len(env.train)*trials,num_epochs=1,seed=421105,
       accumulation=1,merge_batch_size=1,edit_budget=1,min_edit_budget=1,analyst_workers=1,
       sel_env_num=len(env.valid),eval_test=False,test_env_num=0,use_gate=True,gate_metric='soft',
       lr_control_mode='fixed',use_slow_update=False)
    ReflACTTrainer(cfg,env).train()
    best=out/'best_skill.md'
    policy=parse(best.read_text())
    if quality(env.valid,policy)<=quality(env.valid,start):policy=start
    previous=rules['parent']
    (base/'selected.md').write_text(heading+'\n\n'+'\n'.join(line(k,v) for k,v in policy.items())+'\n')
    files=['train.json','validation.json','rules.json','run/best_skill.md','selected.md']
    inputs=['fit.py','bench.mts','exercises.mts']+rules['code']
    import inspect,skillopt
    trainer=Path(inspect.getfile(ReflACTTrainer))
    write(base/'freeze.json',dict(utc=datetime.now(timezone.utc).isoformat(),parent=previous,policy=policy,
          files={f:digest(base/f) for f in files},code={f:digest(src/f) for f in inputs},
          trainer=digest(trainer),skillopt=getattr(skillopt,'__version__','local'),trainingSteps=env.trials))
    for tag,data in [('train',env.train),('validation',env.valid)]:
        print(tag,len(data),quality(data,start),quality(data,policy))
    print('Selected',policy)
# Score only after the policy has been sealed.
def report():
    lock=read('freeze')
    for files,folder in [(lock['code'],src),(lock['files'],base)]:
        for file,checksum in files.items():
            if digest(folder/file)!=checksum:raise RuntimeError('Changed after selection: '+file)
    policy=lock['policy']
    def avg(rows):
        return {k:mean(x[k] for x in rows) for k,q in rows[0].items()
                if isinstance(q,(float,int)) and k!='id' and all(k in x for x in rows)}
    def evaluate(rows):
        a=[chosen(r,start) for r in rows]
        b=[chosen(r,policy) for r in rows]
        delta=[v['soft']-u['soft'] for u,v in zip(a,b,strict=True)]
        return dict(count=len(rows),first=avg(a),selected=avg(b),gain=mean(delta),wins=sum(x>1e-7 for x in delta),
                    ties=sum(abs(x)<=1e-7 for x in delta),losses=sum(x< -1e-7 for x in delta))
    seen=set()
    results=dict(kind=rules['kind'],title=rules['heading'],seed=start,policy=policy,metric=rules['metric'])
    for tag in ['train','validation','test']:
        rows=read(tag)
        for r in rows:
            if r['hash'] in seen:raise RuntimeError('Repeated input: '+r['id'])
            seen.add(r['hash'])
        result=evaluate(rows)
        results[tag]=result
        print(tag,len(rows),*(round(result[k]['soft']*100,3) for k in ['first','selected']),
              *(result[k] for k in ('wins','ties','losses')))
        if tag=='test':
            results['families']={k:evaluate([r for r in rows if r['family']==k]) for k in sorted({r['family'] for r in rows})}
            results['cases']=[dict(id=r['id'],family=r['family'],first=chosen(r,start),selected=chosen(r,policy)) for r in rows]
            results['testSha256']=digest(base/'test.json')
    write(base/'results.json',results)
    print('Policy',policy)
    print('Test',results['test'])
if __name__=='__main__':
    if '--report' in sys.argv:report()
    else:main()
