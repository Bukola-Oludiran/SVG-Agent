"""Joint edits for coupled artist decisions. ReflACT still accepts or
rejects the whole patch on validation. The proposal sees training only."""
from fit import (Studio, Path, datetime, timezone, ReflACTTrainer, base, src,
                 write, line, key, parse, chosen, digest, rules, start, quality)
from itertools import product
from statistics import mean
class Coordinated(Studio):
    def __init__(self):
        super().__init__()
        self.proposals=[]
        for vals in product(*(rules['language'][k] for k in start)):
            opt=dict(zip(start,vals,strict=True))
            if key(opt)==key(start):continue
            scores=[chosen(row,opt)['soft'] for row in self.train]
            # Alternate joint merit with performance on harder samples.
            weakest=mean(sorted(scores)[:max(len(scores)//3,1)])
            self.proposals.append((mean(scores),weakest,opt))
    def reflect(self,results,skill_content,out_dir,**kw):
        current=parse(skill_content)
        available=[s for s in self.proposals if key(s[2]) not in self.tried]
        if not available:return []
        guard=[0,.25,.55,0][len(self.trials)%4]
        score,minimum,candidate=max(available,key=lambda s:(1-guard)*s[0]+guard*s[1])
        self.tried.add(key(candidate))
        changes={row['id']:chosen(row,candidate)['soft']-chosen(row,current)['soft'] for row in self.train}
        edits=[dict(op='replace',target=line(k,current[k]),content=line(k,candidate[k]),
              reason='Coordinate related changes measured together across the training views.')
               for k,v in current.items() if candidate[k]!=v]
        self.trials.append(dict(prior=current,proposal=candidate,train=quality(self.train,current),
             candidate=score,lowerThird=minimum,guard=guard,wins=sum(x>1e-8 for x in changes.values()),
             losses=sum(x< -1e-8 for x in changes.values())))
        print('Try',len(self.trials),key(candidate),round(score,4),flush=True)
        write(Path(out_dir)/'changes.json',changes)
        return [dict(source_type='failure',patch=dict(edits=edits))]
def main():
    assert not any((base/s).exists() for s in ('freeze.json','test.json','run'))
    out=base/'run';out.mkdir()
    initial=out/'initial.md'
    heading=rules['heading']
    initial.write_text(heading+'\n\n'+'\n'.join(line(k,v) for k,v in start.items())+'\n')
    env=Coordinated()
    trials=rules.get('trials',12)
    # Backend names are required by the configuration model. The adapter
    # provides every prediction and every proposal. No API client is called.
    cfg=dict(model_backend='qwen',optimizer_backend='qwen_chat',target_backend='qwen_chat',
       optimizer_model='local-discrete-rules',target_model='svg-agent-'+rules['kind'],
       qwen_chat_base_url='http://127.0.0.1:1/v1',out_root=str(out),skill_init=str(initial),
       batch_size=len(env.train),train_size=len(env.train)*trials,num_epochs=1,seed=719211,
       accumulation=1,merge_batch_size=1,edit_budget=len(start),min_edit_budget=1,analyst_workers=1,
       sel_env_num=len(env.valid),eval_test=False,test_env_num=0,use_gate=True,gate_metric='soft',
       lr_control_mode='fixed',use_slow_update=False)
    ReflACTTrainer(cfg,env).train()
    best=out/'best_skill.md'
    policy=parse(best.read_text())
    if quality(env.valid,policy)<=quality(env.valid,start):policy=start
    files=['train.json','validation.json','rules.json','run/best_skill.md']
    inputs=['combine.py','fit.py','bench.mts']+rules['code']
    import inspect,skillopt
    trainer=Path(inspect.getfile(ReflACTTrainer))
    write(base/'freeze.json',dict(utc=datetime.now(timezone.utc).isoformat(),policy=policy,
          files={f:digest(base/f) for f in files},code={f:digest(src/f) for f in inputs},
          trainer=digest(trainer),skillopt=getattr(skillopt,'__version__','local'),trainingSteps=env.trials))
    for tag,data in [('train',env.train),('validation',env.valid)]:
        print(tag,len(data),quality(data,start),quality(data,policy))
    print('Selected',policy)
# Score only after the policy has been sealed.
if __name__=='__main__':main()
