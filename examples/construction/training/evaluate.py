"""Evaluate a frozen SkillOpt rule against the fixed three-quarter camera.
Run after measure.mts test. Only the Python standard library is needed.
"""
from pathlib import Path
import sys, hashlib, json, random
from statistics import mean
root=Path(sys.argv[1])
def read(key):
    return json.loads((root/(key+'.json')).read_text())
frozen=read('freeze')
rules=read('rules')
for name,sha in frozen['sha256'].items():
    f=root/name
    if not f.exists():f=root/'run'/name
    if not f.exists():f=Path(__file__).parent/name
    assert hashlib.sha256(f.read_bytes()).hexdigest()==sha,f
def pick(row, policy):
    weights=rules['weights']
    w=sum([weights[k][policy[k]] for k in ('stance','contacts','read')],[])
    return max((o for o in row['options'] if o['elevation'] in weights['height'][policy['height']]),
               key=lambda o:sum(x*y for x,y in zip(w,o['features'])))
def aggregate(rows):
    result={'count':len(rows)}
    for key in ('fixed','selected'):
        opts=[r[key] for r in rows]
        result[key]=dict(score=mean(o['soft'] for o in opts),clear_contacts=sum(o['parts']['worst']>=.75 for o in opts),
            **{k:mean(o['parts'][k] for o in opts) for k in opts[0]['parts']})
    diff=[r['selected']['soft']-r['fixed']['soft'] for r in rows]
    result.update(delta=mean(diff),wins=sum(x>0 for x in diff),losses=sum(x<0 for x in diff),ties=sum(x==0 for x in diff))
    return result
seen=set()
splits={}
for split in ['train','validation','test']:
    records=read(split)
    rows=[]
    for r in records:
        assert r['hash'] not in seen
        seen.add(r['hash'])
        assert len(r['options'])==24
        w=pick(r,rules['seed'])
        x=pick(r,frozen['policy'])
        assert (w['azimuth'],w['elevation'])==(30,6)
        rows.append(dict(id=r['id'],fixed=w,selected=x))
    if split=='test':
        for row,engine in zip(rows,read('engine'),strict=True):
            assert row['id']==engine['id']
            for select,key in [('selected','selected'),('fixed','first')]:
                for k in ('azimuth','elevation'):
                    assert row[select][k]==engine[key][k]
    splits[split]=aggregate(rows)
rng=random.Random(183)
delta=[r['selected']['soft']-r['fixed']['soft'] for r in rows]
boot=sorted(mean(rng.choices(delta,k=len(delta))) for _ in range(10000))
splits['test']['paired_pose_bootstrap_95pct']=[boot[249],boot[9749]]
splits['unseen_actions']=aggregate([r for r in rows if r['id'].split('-')[1] in ('leap','carry')])
summary=dict(splits=splits,policy=frozen['policy'],metric='Weighted fraction of projected area visible in an independent 336 x 336 depth buffer. Hands and feet 36%, limbs 20%, head 14%, least visible hand or foot 16%, eyes 14%.',unique=len(seen),views=len(seen)*24)
(root/'results.json').write_text(json.dumps(dict(**summary,test_rows=rows),indent=2)+'\n')
print(json.dumps(summary,indent=2))
