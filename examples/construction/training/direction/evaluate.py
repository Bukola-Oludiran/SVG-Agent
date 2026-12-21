"""Only after freeze. Score apples to apples from frozen rollouts. No policy changes."""
from train import read,write,digest,src,base,chosen,start,pose,key
from statistics import mean
import random
lock=read('freeze')
for files,folder in [(lock['code'],src),(lock['files'],base)]:
    for file,checksum in files.items():
        assert digest(folder/file)==checksum,file
policy=lock['policy']
def bootstrap(vals):
    r=random.Random(88893)
    means=sorted(mean(r.choices(vals,k=len(vals))) for i in range(4000))
    return [means[99],means[3899]]
def evaluate(rows,tag):
    raw=[r['options'][0] if pose else r['clean'] for r in rows]
    prior=[chosen(r,start) for r in rows]
    selected=[chosen(r,policy) for r in rows]
    if tag=='test' and pose:
        assert all(p['id']==r['first'] and e['id']==r['selected'] for p,e,r in zip(prior,selected,rows))
    def averages(items):
        return {k:mean(r[k] for r in items) for k,q in items[0].items() if isinstance(q,(float,int)) and k!='id'}
    def change(v):
        delta=[s['soft']-p['soft'] for p,s in zip(v,selected)]
        return dict(gain=mean(delta),wins=sum(x>1e-7 for x in delta),ties=sum(abs(x)<=1e-7 for x in delta),
                    losses=sum(x< -1e-7 for x in delta),interval=bootstrap(delta))
    return dict(count=len(rows),original=averages(raw),first=averages(prior),selected=averages(selected),
                fromOriginal=change(raw),fromFirst=change(prior))
def main():
    taken=set()
    results={'policy':policy}
    for tag in ['train','validation','test']:
        rows=read(tag)
        for r in rows:
            assert r['hash'] not in taken,r['id']
            taken.add(r['hash'])
        result=evaluate(rows,tag)
        results[tag]=result
        print(tag,len(rows),*[round(result[k]['soft']*100,3) for k in ['original','first','selected']],result['fromFirst'])
        if tag=='test':
            novel=[row for row in rows if row.get('novel')]
            if novel:results['novel']=evaluate(novel,'test')
            results['families']={k:evaluate([r for r in rows if r['family']==k],'test') for k in sorted({r['family'] for r in rows})}
            results['testCases']=[dict(id=r['id'],original=(r['options'][0] if pose else r['clean'])['soft'],
                 first=chosen(r,start)['soft'],selected=chosen(r,policy)['soft'],choice=chosen(r,policy).get('id',key(policy))) for r in rows]
            results['testSha256']=digest(base/'test.json')
    write(base/'results.json',results)
if __name__=='__main__': main()
