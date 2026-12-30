"""Summarize the sealed tests with equal weight per camera and pose.
Run with a new folder to produce the human-readable CSV tables.
"""
from pathlib import Path
from statistics import mean, median
from collections import defaultdict
import sys, csv, json
here=Path(__file__).resolve().parent
load=lambda name:json.loads((here/name).read_text())
modes=['prior','basic','selected']
metrics=['edge','joint','elbow','knee']
def calculate(rows):
    d={'views':len(rows)}
    for field in metrics:
        for model in modes:
            d[model+'_'+field]=mean(r['values'][model][field] for r in rows)
    for model in ['prior','basic']:
        d['wins_vs_'+model]=sum(r['values']['selected']['edge']+1e-8<r['values'][model]['edge'] for r in rows)
        d['reduction_vs_'+model]=100*(1-d['selected_edge']/d[model+'_edge'])
    return d
def table(dest,name,rows):
    with (dest/(name+'.csv')).open('w',newline='') as f:
        out=csv.DictWriter(f,fieldnames=list(rows[0]))
        out.writeheader()
        for row in rows:
            out.writerow({k:round(v,8) if isinstance(v,float) else v for k,v in row.items()})
def main(dest):
    actions=load('actions.json')
    groups=[('Test',load('results.json')['rows']),('Transfer',load('transfer-results.json')['rows'])]
    rows=groups[0][1]+groups[1][1]
    by_action=defaultdict(list)
    by_build=defaultdict(list)
    views=[]
    expected={f['actor']+'--'+f['pose'] for f in rows}
    if len(expected)!=256 or len(rows)!=1792:raise ValueError('Wrong sample count')
    for group,data in groups:
        for row in data:
            pose=row['pose']
            by_action[pose].append(row)
            by_build[row['actor']].append(row)
            views.append({'group':group,'action':actions[pose]['name'],'pose':pose,'build':row['actor'],
                          'azimuth':row['camera'][0],'elevation':row['camera'][1],
                          **{m+'_'+f:row['values'][m][f]for f in metrics for m in modes}})
    if set(actions)!=set(by_action) or any(len(v)!=28 for v in by_action.values()):raise ValueError('Uneven poses')
    dest.mkdir(exist_ok=False,parents=True)
    summary=[{'group':g,**calculate(r)} for g,r in [('Pooled',rows),*groups,*by_build.items()]]
    poses=[{'action':a['name'],'pose':k,**calculate(by_action[k])} for k,a in actions.items()]
    table(dest,'By group',summary)
    table(dest,'By pose',poses)
    table(dest,'All views',views)
    form=load('form/scores.json')['summary']
    samples=form['all']['samples']
    forms=[{'build':k,**{g+'_'+m:group['samples'][m][k] for g,group in form.items()
                    for m in ('mean','lengths','selected')}} for k in samples['mean']]
    table(dest,'Body fit',forms)
    for q in summary:
        print(q['group'],q['views'],*[round(q[m+'_edge'],4)for m in modes],
              *[q['wins_vs_'+m] for m in modes[:2]],*[round(q['reduction_vs_'+m],2)for m in modes[:2]])
    for m in modes[:2]:
        changes=[r['reduction_vs_'+m] for r in poses]
        print('Mean edge error lower on',sum(d>0 for d in changes),'of',len(poses),'poses vs',m,
              '· median relative reduction',round(median(changes),2),'percent')
    print('Proportion fit better than length cues for',sum(k['all_selected']<k['all_lengths'] for k in forms),'of 24 builds')
if __name__=='__main__':main(Path(sys.argv[1]))
