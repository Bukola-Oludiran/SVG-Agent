"""Train an editable procedure with Microsoft SkillOpt. Local deterministic adapter only.
SKILLOPT_DIR=/path/to/skillopt python3 train.py <new-run-with-train-and-validation>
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
pose=rules['kind']=='pose'
choices=rules['weights']
if pose:
    text={
     'swing':{'authored':'Keep the submitted pose.', 'lean':'Favor the largest change in body axis, or the widest grounded stance.',
              'target':'Choose the clearest movement near the requested degree of force.',
              'emphasis':'Aim for a strong swing and favor the fuller gesture when close.',
              'restrained':'Approach the requested angle, but allow a quieter pose if the limbs read better.'},
     'separation':{'ignore':'Do not compare gaps.',
          'width':'Favor a wide span through the wrists and knees.',
          'gaps':'Examine negative spaces around all four extremities. Include the tightest gap.',
          'worst':'Protect the most crowded extremity before spreading the other limbs.',
          'hands':'Give extra weight to keeping hands and feet clear of the trunk and opposing limbs.'},
     'rhythm':{'ignore':'Do not separately rank the connecting curves.',
          'head':'Keep the neck on the head-to-pelvis sweep.',
          'flow':'Check neck continuity and the space between the paired shoulders and knees.',
          'sweep':'Keep room around the shoulder and knee pairs, then check the neck.',
          'clear':'Use the neck to complete the action. Break ties with shoulder and knee separation.'},
     'front':{'ignore':'Permit a hidden face.',
          'face':'Prefer a readable plane of the face.',
          'look':'Preserve a strong read of the face and check the shortest limb.',
          'turn':'Keep some facial turn and a clear overlap in the shortest segment.',
          'accents':'Keep the shortest limb legible, then check the facial plane.'}}
else:
    text=rules['language']
def line(k,v):
    return '- ['+k+'='+v+'] '+text[k][v]
def key(cfg):return '/'.join(cfg[k] for k in start)
def parse(content):
    fields=dict(re.findall(r'^- \[(\w+)=(\w+)\]',content,re.M))
    if set(fields)!=set(start) or any(line(k,v) not in content for k,v in fields.items()):
        raise AssertionError('Unexpected procedure')
    return fields
def chosen(row,cfg):
    if not pose:return row['options'][key(cfg)]
    weights=[v for k in start for v in choices[k][cfg[k]]]
    return max(row['options'],key=lambda opt:sum(a*b for a,b in zip(opt['features'],weights,strict=True)))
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
              content=line(k,v),reason='Best remaining single change in the measured drawing exercises.')]))]
def main():
    assert not any((base/s).exists() for s in ('freeze.json','test.json','run'))
    out=base/'run';out.mkdir()
    initial=out/'initial.md'
    heading=('# Choose a stronger action study\n\nUse one requested viewpoint. Preserve contact targets. Compare the first construction with alternatives before adding ink.' if pose else
             '# Finish an original drawing in two tones\n\nKeep the structure fixed. Read the face, the contact and the white channels again after reduction.')
    initial.write_text(heading+'\n\n'+'\n'.join(line(k,v) for k,v in start.items())+'\n')
    env=Studio()
    trials=11 if pose else 9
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
    if quality(env.valid,policy)<=quality(env.valid,start):policy=start
    files=['train.json','validation.json','rules.json','run/best_skill.md']
    inputs=['reference.json','reference.py','train.py','evaluate.py']+(['poses.ts','mask.ts','measure.mts'] if pose else ['press.mts','proof.py'])
    write(base/'freeze.json',dict(utc=datetime.now(timezone.utc).isoformat(),policy=policy,
          files={f:digest(base/f) for f in files},code={f:digest(src/f) for f in inputs},
          trainingSteps=env.trials))
    for tag,data in [('train',env.train),('validation',env.valid)]:
        print(tag,len(data),quality(data,start),quality(data,policy))
    print('Selected',policy)
if __name__=='__main__':main()
