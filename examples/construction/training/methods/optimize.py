"""Fit a local lesson-search policy with SkillOpt. Use a fresh result directory.
SKILLOPT_DIR=/path/to/skillopt python3 examples/construction/training/methods/optimize.py ./work/methods
No optimizer or target model is called. Do not run with Python -O.
"""
import sys, os, re, json, hashlib
from pathlib import Path
from statistics import mean
from datetime import datetime, timezone
sys.path.insert(0, os.environ['SKILLOPT_DIR'])
from skillopt.engine.trainer import ReflACTTrainer
from skillopt.envs.base import EnvAdapter

ROOT = Path(sys.argv[1]).resolve()
SOURCE = Path(__file__).resolve().parent
def load(name):
    return json.loads((ROOT / (name+'.json')).read_text())
def dump(path, obj):
    path.parent.mkdir(exist_ok=True, parents=True)
    path.write_text(json.dumps(obj, indent=2)+'\n')
RULES = load('rules')

SEED, CHOICES = RULES['originalSearch'], RULES['rules']
def line(k,v):
    return '- ['+k+'='+v+'] '+CHOICES[k][v]
def read(text):
    values = dict(re.findall(r'^- \[(\w+)=(\w+)\]', text, re.M))
    assert set(values) == set(SEED)
    return values

def identity(cfg):
    return '/'.join(cfg[k] for k in RULES['order'])
def hard(rank):
    return int(1 <= rank <= 3)
def soft(rank):
    return 0.8*hard(rank) + (0.2/rank if rank else 0)
def score(rows,cfg):
    key=identity(cfg)
    return mean(soft(row['ranks'][key]) for row in rows)

class Workshop(EnvAdapter):
    """Deterministic reflection. Evaluate one-line neighbors on training only.
    Let SkillOpt apply the patch, roll it out, gate it and select the best skill."""
    def __init__(self):
        self.train = load('train')
        self.validation = load('validation')
        self.tried = {tuple(SEED.values())}
        self.trials = []
        self.cache = {}
    def get_task_types(self):
        return ['lesson']
    def build_train_env(self,batch_size,seed,**kwargs):
        return self.train
    def build_eval_env(self,env_num,split,seed,**kwargs):
        assert split=='valid_seen'
        return self.validation

    def rollout(self,env_manager,skill_content,out_dir,**kwargs):
        key=identity(read(skill_content))
        rows=[]
        for row in env_manager:
            rank=row['ranks'][key]
            rows.append(dict(id=row['id'],task_type='lesson',rank=rank,hard=hard(rank),soft=soft(rank)))
        dump(Path(out_dir)/'rows.json',rows)
        return rows
    def reflect(self,results,skill_content,out_dir,**kwargs):
        cfg=read(skill_content)
        options=[]
        for k,values in CHOICES.items():
            for val in values:
                trial={**cfg,k:val}
                key=tuple(trial[s] for s in SEED)
                if key in self.tried: continue
                if key not in self.cache:self.cache[key]=score(self.train,trial)
                options.append((self.cache[key],k,val,key))
        best,k,val,key=max(options)
        self.tried.add(key)
        trace=dict(field=k,before=cfg[k],after=val,policy=cfg,train=score(self.train,cfg),new_train=best)
        self.trials.append(trace)
        dump(Path(out_dir)/'candidates.json',options)
        print('Trial',len(self.trials),trace,flush=True)
        return [dict(source_type='failure',patch=dict(edits=[dict(op='replace',target=line(k,cfg[k]),
            content=line(k,val),reason='Highest remaining measured training retrieval score among one-line edits.')]))]
def digest(f):
    return hashlib.sha256(f.read_bytes()).hexdigest()
def main():
    assert not (ROOT/'results.json').exists()
    out=ROOT/'run'
    out.mkdir(exist_ok=False)
    initial=out/'initial.md'

    initial.write_text('# Match a request to drawing methods\n\n'
        'Preserve exact lesson, page and named fold lookups. Evaluate the first three suggestions.\n\n'
        +'\n'.join(line(k,v) for k,v in SEED.items())+'\n')
    env=Workshop()
    n=len(env.train)
    # These backend names satisfy the SkillOpt configuration interface. The
    # adapter implements both ends locally. No provider or model is invoked.
    cfg=dict(model_backend='qwen',optimizer_backend='qwen_chat',target_backend='qwen_chat',
        optimizer_model='local-discrete-rules',target_model='svg-agent-methods',qwen_chat_base_url='http://127.0.0.1:1/v1',
        out_root=str(out),skill_init=str(initial),batch_size=n,train_size=n*9,seed=2930,num_epochs=1,
        accumulation=1,merge_batch_size=1,edit_budget=1,min_edit_budget=1,analyst_workers=1,
        sel_env_num=len(env.validation),eval_test=False,test_env_num=0,use_gate=True,gate_metric='soft',
        lr_control_mode='fixed',use_slow_update=False)
    ReflACTTrainer(cfg,env).train()
    best=out/'best_skill.md'
    selected_policy=read(best.read_text())

    # Adopt only if the gate improved validation with no loss of top-three hits.
    def hits(cfg):
        return sum(hard(r['ranks'][identity(cfg)]) for r in env.validation)
    if score(env.validation,selected_policy)<=score(env.validation,SEED) or hits(selected_policy)<hits(SEED):
        selected_policy=SEED
    files=['train.json','validation.json','rules.json','run/best_skill.md']
    dump(ROOT/'freeze.json',dict(utc=datetime.now(timezone.utc).isoformat(),policy=selected_policy,
         sources=RULES['hashes'],files={f:digest(ROOT/f) for f in files},trials=env.trials))
    print('Selected',selected_policy)
    print('Validation top three',hits(SEED),hits(selected_policy))
if __name__=='__main__':
    main()
