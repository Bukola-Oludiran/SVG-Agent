"""Train a four-line view-selection procedure, using local SkillOpt and no API.
Work in a fresh directory. There is no test measurement in this step.
SKILLOPT_DIR=/path/to/skillopt python3 examples/construction/training/optimize.py ./work/views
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
SEED, WEIGHTS = RULES['seed'], RULES['weights']
LANGUAGE = {
    'stance': ['Start at 30 degrees toward the left shoulder.', 'Keep the projected limbs long.',
               'Separate corresponding elbows, knees, wrists and ankles.',
               'Preserve length and spacing. Check the most foreshortened limb.',
               'Check the shortest segment and closest pair before approving the pose.'],
    'contacts': ['Do not score contacts.', 'Protect wrist clearance first, including the more crowded wrist.',
                 'Keep hands and feet clear of the body. Check both sides.',
                 'Give extra weight to the most crowded wrist and ankle.',
                 'Favor hand visibility and protect the more crowded wrist. Check the ankles too.'],
    'read': ['Give no preference to the face.', 'Favor a readable turn of the head.',
             'Prioritize the facial plane. Keep the far eye in view.',
             'Reward the facial plane and a three-quarter view of the features.',
             'Use the angle of the face to resolve close decisions.'],
    'height': ['Keep the eye six degrees above level.', 'Try six degrees above level or twelve below.',
               'Check six degrees and twenty-four degrees above level.',
               'Compare elevations of minus twelve, six and twenty-four degrees.']
}
def line(k,v):
    return '- ['+k+'='+v+'] '+LANGUAGE[k][list(WEIGHTS[k]).index(v)]
def read(text):
    values = dict(re.findall(r'^- \[(\w+)=(\w+)\]', text, re.M))
    assert set(values) == set(SEED)
    return values
def selected(row, cfg):
    weights = sum([WEIGHTS[k][cfg[k]] for k in ('stance','contacts','read')], [])
    valid = WEIGHTS['height'][cfg['height']]
    return max((opt for opt in row['options'] if opt['elevation'] in valid),
               key=lambda opt: sum(a*b for a,b in zip(weights,opt['features'])))
def score(rows, cfg):
    return mean(selected(r,cfg)['soft'] for r in rows)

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
        return ['oblique']
    def build_train_env(self,batch_size,seed,**kwargs):
        return self.train
    def build_eval_env(self,env_num,split,seed,**kwargs):
        assert split=='valid_seen'
        return self.validation
    def rollout(self,env_manager,skill_content,out_dir,**kwargs):
        cfg=read(skill_content)
        rows=[]
        for row in env_manager:
            chosen=selected(row,cfg)
            rows.append(dict(id=row['id'],task_type='oblique',hard=int(chosen['parts']['worst']>=.75),
                             soft=chosen['soft'],angle=[chosen['azimuth'],chosen['elevation']]))
        dump(Path(out_dir)/'rows.json',rows)
        return rows
    def reflect(self,results,skill_content,out_dir,**kwargs):
        cfg=read(skill_content)
        options=[]
        for k,values in WEIGHTS.items():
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
            content=line(k,val),reason='Highest remaining measured training visibility among one-line edits.')]))]
def digest(f):
    return hashlib.sha256(f.read_bytes()).hexdigest()
def main():
    assert not (ROOT/'test.json').exists()
    out=ROOT/'run'
    out.mkdir(exist_ok=False)
    initial=out/'initial.md'
    initial.write_text('# Oblique views for a single moving figure\n\n'
        'Use this optional rule for an open camera brief. Compare turns of ±17°, ±30°, ±46° and ±62° about the figure.\n'
        'Honor a specified viewpoint. Review overlap again after adding props and clothing.\n\n'
        +'\n'.join(line(k,v) for k,v in SEED.items())+'\n')
    env=Workshop()
    n=len(env.train)
    # These backend names satisfy the SkillOpt configuration interface. The
    # adapter implements both ends locally. No provider or model is invoked.
    cfg=dict(model_backend='qwen',optimizer_backend='qwen_chat',target_backend='qwen_chat',
        optimizer_model='local-discrete-rules',target_model='svg-agent-view',qwen_chat_base_url='http://127.0.0.1:1/v1',
        out_root=str(out),skill_init=str(initial),batch_size=n,train_size=n*10,seed=2930,num_epochs=1,
        accumulation=1,merge_batch_size=1,edit_budget=1,min_edit_budget=1,analyst_workers=1,
        sel_env_num=len(env.validation),eval_test=False,test_env_num=0,use_gate=True,gate_metric='soft',
        lr_control_mode='fixed',use_slow_update=False)
    ReflACTTrainer(cfg,env).train()
    best=out/'best_skill.md'
    selected_policy=read(best.read_text())
    sources=[ROOT/(x+'.json') for x in ('train','validation','rules')]+[SOURCE/'measure.mts',SOURCE/'optimize.py',best]
    dump(ROOT/'freeze.json',dict(utc=datetime.now(timezone.utc).isoformat(),policy=selected_policy,
          sha256={f.name:digest(f) for f in sources},trials=env.trials))
    print('Selected',selected_policy)
if __name__=='__main__':
    main()
