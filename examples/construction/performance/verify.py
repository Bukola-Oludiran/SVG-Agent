"""Check frozen evidence offline. Only the Python standard library is required."""
import argparse,hashlib,json,re
from statistics import mean
from pathlib import Path
from course import COURSE,SOURCE,ROOT

def require(ok,message):
    if not ok:raise ValueError(message)

def load(path):
    return json.loads(path.read_text())

def matches(path,checksum):
    require(path.is_file(),f'Missing file {path}')
    require(hashlib.sha256(path.read_bytes()).hexdigest()==checksum,f'Changed file {path}')

def verify(folder,task,engine,check_source):
    lock=load(folder/'freeze.json')
    rules=load(folder/'rules.json')
    summary=load(folder/'results.json')
    require(rules['kind']==summary['kind']==task,'Wrong task')
    require(set(lock['files'])=={'rules.json','train.json','validation.json','run/best_skill.md'},'Incomplete selection')
    for key,value in lock['files'].items():
        matches(folder/key,value)
    matches(folder/'test.json',summary['testSha256'])
    first=rules['seed']
    final=lock['policy']
    require(final==summary['policy'] and first==summary['seed'],'Unrecognized policy')
    script=(folder/'run/best_skill.md').read_text()
    tokens=dict(re.findall(r'^- \[(\w+)=(\w+)\]',script,re.M))
    require(tokens==final,'Selected instructions disagree with the frozen rule')
    if check_source:
        for key,value in lock['code'].items():
            path=(SOURCE/key).resolve()
            require(path.is_relative_to(ROOT),'Unexpected source path')
            matches(path,value)
        code=(ROOT/'src/construction'/(engine+'-policy.ts')).read_text()
        selected=json.loads(re.search(r'^export const \w+Policy[^\n=]*=(\{.*\})$',code,re.M).group(1))
        require(selected==final,'Installed rule differs from the selection')
    def choice(sample,policy):
        options=sample['options']
        if isinstance(options,dict):
            return options['/'.join(policy[k] for k in first)]
        weights=[w for k in first for w in rules['weights'][k][policy[k]]]
        return max(options,key=lambda q:sum(v*w for v,w in zip(q['features'],weights,strict=True)))
    def scores(values):
        return {k:mean(q[k] for q in values) for k,v in values[0].items()
                if isinstance(v,(int,float)) and k!='id' and all(k in q for q in values)}
    def measure(rows):
        a=[choice(r,first) for r in rows]
        b=[choice(r,final) for r in rows]
        growth=[y['soft']-x['soft'] for x,y in zip(a,b,strict=True)]
        return dict(count=len(rows),first=scores(a),selected=scores(b),gain=mean(growth),
                    wins=sum(x>1e-7 for x in growth),ties=sum(abs(x)<=1e-7 for x in growth),
                    losses=sum(x< -1e-7 for x in growth))
    seen=set()
    for split in ('train','validation','test'):
        rows=load(folder/(split+'.json'))
        require(len({r['id'] for r in rows})==len(rows),'Duplicate case label')
        for row in rows:
            require(row['hash'] not in seen,'Repeated example across splits within task')
            seen.add(row['hash'])
        require(measure(rows)==summary[split],f'{split} scores disagree')
    require(measure(rows)['count']==len(summary['cases']),'Wrong number of tests')
    for record,row in zip(summary['cases'],rows,strict=True):
        require(record==dict(id=row['id'],family=row['family'],first=choice(row,first),selected=choice(row,final)),
                'Unmatched test case')
    groups={r['family'] for r in rows}
    require({k:measure([r for r in rows if r['family']==k]) for k in groups}==summary['families'],'Group scores disagree')
    if task=='touch':
        raw=load(folder/'widths.json')
        require(len(rows)==len(raw['observations']),'Incomplete transfer measurements')
        for info,case,row in zip(raw['observations'],summary['cases'],rows,strict=True):
            require((info['id'],info['plan'])==(case['id'],row['hash']),'Unmatched drawing')
            for phase in ['initial','first','selected']:
                view=info[phase]
                diffs=[]
                for key,role in zip('abc',['outer','overlap','fine']):
                    diffs.append(mean(abs(v/view['a'][2]-ref) for v,ref in zip(view[key],raw['target'][role],strict=True)))
                require(abs(view['score']['error']-mean(diffs))<1e-8,'Line widths disagree')
                if phase!='initial':
                    require(view['score']==case[phase],'Transfer model changed')
    history=load(folder/'run/history.json')
    require(len(history)==len(lock['trainingSteps']),'Missing edits')
    return len(history),len(rows)

def main():
    p=argparse.ArgumentParser(description='Verify a completed SVG Agent drawing course.')
    p.add_argument('folder',type=Path)
    p.add_argument('--metrics-only',action='store_true',help='verify logs without the engine checkout')
    p.add_argument('--all',action='store_true',help='also require the complete course in order')
    args=p.parse_args()
    runs=load(args.folder/'runs.json')
    match=[c for c in COURSE if c[0] in runs]
    require(runs and runs==[c[0] for c in match],'Missing, repeated or disordered runs')
    if args.all:require(match==COURSE,'Incomplete course')
    steps=0
    for key,_,kind,engine in match:
        try:
            n,cases=verify(args.folder/key,kind,engine,not args.metrics_only)
            steps+=n
            print(key,n,'edits,',cases,'tests')
        except Exception as exc:raise ValueError(f'{key}. {exc}') from exc
    print('Verified',len(match),'runs and',steps,'proposals.')
if __name__=='__main__':main()
