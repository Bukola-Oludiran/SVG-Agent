"""Train an editable procedure with Microsoft SkillOpt. Local deterministic adapter only.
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


# Each instruction maps to a real solver or section control. Penalties
# are fitted only on training examples in bench.mts.
candidates=read('candidates')
labels={
    'force':'Use the previous full-lean elbow or free-knee pole.',
    'aim':'Turn with the hand or the toe line.',
    'basic':'Combine local front, outside, spine, gravity and the hand or foot direction.',
    'frame':'Read the hand or foot plane and its turn relative to the torso and the target.',
    'flex':'Adapt the local pole as the reach shortens and the palm or foot turns.',
    'turn':'Use the target direction in the body and hand frames to vary the basic pole.',
    'broad':'Vary all local pole terms with the target direction and compression.',
    'taperOnly':'Join the two rest radii with straight edges.',
    'mean':'Correct the basic taper at three intervals.',
    'taper':'Use the resting end widths and shaft length to adjust the taper.',
    'sectionturn':'Turn each side with the joint, the distal frame and the view.',
    'plane':'Allow a different apparent thickness as the cross section turns.',
    'joint':'Vary section thickness with bend, build and view direction.',
    'sectionforce':'Use the prior Force bow and visibility rule.',
}
def explain(part,key):
    mode=key.removesuffix('Fine')
    edge=part in ['forearm','calf']
    if edge and mode in ['force','turn']:mode='section'+mode
    line=labels[mode]
    if key.endswith('Fine'):line+=' Use lighter regularization.'
    return line
start={k:'force' for k in candidates}
text={k:{v:explain(k,v)for v in opts}for k,opts in candidates.items()}
choices=text
rules=dict(kind='life-drawing',heading='Place the hinges and draw the lower limb in a new view',trials=96)
def line(k,v):
    return '- ['+k+'='+v+'] '+text[k][v]
def key(cfg):return '/'.join(cfg[k] for k in start)
def parse(content):
    fields=dict(re.findall(r'^- \[(\w+)=(\w+)\]',content,re.M))
    if set(fields)!=set(start) or any(line(k,v) not in content for k,v in fields.items()):
        raise AssertionError('Unexpected procedure')
    return fields
def chosen(row,cfg):
    errors=[row['scores'][k][v] for k,v in cfg.items()]
    return dict(soft=1-sum(errors)/4,hard=int(max(errors)<=.1))
def rows(tag):
    return [dict(id=k,scores=v) for k,v in read(tag+'-scores').items()]
def quality(rows,cfg):
    return mean(chosen(r,cfg)['soft'] for r in rows)
class Studio(EnvAdapter):
    """Reflect on training failures. Compare one clause at a time. Validation is read by rollouts only."""
    def __init__(self):
        self.train=rows('train')
        self.valid=rows('validation')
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
              content=line(k,v),reason='Best remaining single change in the measured drawing exercises.')]))]
def main():
    assert not any((base/s).exists() for s in ('freeze.json','test','run'))
    out=base/'run';out.mkdir()
    initial=out/'initial.md'
    heading=rules['heading']
    initial.write_text(heading+'\n\n'+'\n'.join(line(k,v) for k,v in start.items())+'\n')
    env=Studio()
    trials=rules.get('trials',12)
    # Backend names are required by the configuration model. The adapter
    # provides every prediction and every proposal. No API client is called.
    cfg=dict(model_backend='qwen',optimizer_backend='qwen_chat',target_backend='qwen_chat',
       optimizer_model='local-discrete-rules',target_model='svg-agent-'+rules['kind'],
       qwen_chat_base_url='http://127.0.0.1:1/v1',out_root=str(out),skill_init=str(initial),
       batch_size=len(env.train),train_size=len(env.train)*trials,num_epochs=1,seed=719211,
       accumulation=1,merge_batch_size=1,edit_budget=1,min_edit_budget=1,analyst_workers=1,
       sel_env_num=len(env.valid),eval_test=False,test_env_num=0,use_gate=True,gate_metric='soft',
       lr_control_mode='fixed',use_slow_update=False)
    ReflACTTrainer(cfg,env).train()
    best=out/'best_skill.md'
    policy=parse(best.read_text())
    if quality(env.valid,policy)<=quality(env.valid,start):raise RuntimeError('No improvement on the validation set')
    import inspect,skillopt
    files=['train-scores.json','validation-scores.json','candidates.json','run/best_skill.md']
    inputs=['capture.py','builds.json','split.json','prepare.py','bench.mts','fit.py','evaluate.mts','../../src/construction/life/cues.ts','../../src/construction/life/section.ts','../../src/construction/pose.ts','../../src/construction/force/shape.ts','../../src/construction/force/policy.ts']
    winner={k:candidates[k][v] for k,v in policy.items()}
    write(base/'selected.json',winner)
    entries={tag:{'count':len(r),'before':1-quality(r,start),'after':1-quality(r,policy)}
      for tag,r in [('train',env.train),('validation',env.valid)]}
    write(base/'freeze.json',dict(utc=datetime.now(timezone.utc).isoformat(),seed=start,policy=policy,
          files={f:digest(base/f) for f in files+['selected.json']},code={f:digest(src/f) for f in inputs},
          trainer=digest(Path(inspect.getfile(ReflACTTrainer))),skillopt=getattr(skillopt,'__version__','local'),
          trainingSteps=env.trials,summary=entries))
    print('Selected',policy,len(env.trials),'trials')
    print(entries)
if __name__=='__main__':main()
