"""Score the final quantized TypeScript fitter on the reserved rest builds."""
from pathlib import Path
import json,sys,subprocess
import numpy as np
from fit import read,training,domain
from evaluate import regions

def check(root,dest):
    form=root/'form'
    raw=np.load(form/'train-01/rest.npz')
    keep,_=domain(raw)
    masks,_=regions(raw,keep)
    x,y,names,bodies=training(form,root/'data',keep,'test')
    for kind in ['train','validation']:
        assert not set(read(form/(kind+'.json'))).intersection(bodies)
    here=Path(__file__).resolve().parent
    mean=training(form,root/'data',keep,'train')[1].mean(0).reshape(-1,3)
    output=subprocess.run(['node','--import','tsx',str(here/'rest.mts')],cwd=here.parents[2],
          text=True,input=json.dumps(x.tolist()),capture_output=True,check=True)
    predicted=json.loads(output.stdout)
    assert len(predicted)==len(bodies)
    rows=[]
    for body,row,ref in zip(bodies,predicted,y):
        points=[row['points'][k]for k in names]
        fit=np.vstack([points,row['xyz']])
        e=np.linalg.norm(np.stack([mean,fit])-ref.reshape(-1,3),axis=2)*(100/7.4)
        assert np.isfinite(e).all()
        errors={k:e[:,len(names):][:,m].mean(1).tolist() for k,m in masks.items()}
        errors['anchors']=e[:,:len(names)].mean(1).tolist()
        rows.append(dict(body=body,limited=row['limited'],errors=errors))
    def stats(region):
        d=np.array([r['errors'][region] for r in rows])
        return dict(mean=d.mean(0).tolist(),p90=np.percentile(d,90,axis=0).tolist(),lower=int((d[:,1]<d[:,0]).sum()))
    results={k:stats(k)for k in rows[0]['errors']}
    report=dict(n=len(rows),limited=sum(r['limited']for r in rows),order=['training mean shape','fitted rest shape'],
        units='Mean 3D distance as % of standing height. One observation per reserved unposed body.',regions=results,rows=rows)
    print(report['n'],'rest builds,',report['limited'],'limited')
    for k,s in results.items():print(k,np.round(s['mean'],4).tolist(),s['lower'])
    dest.write_text(json.dumps(report,indent=2)+'\n')
if __name__=='__main__':check(*map(Path,sys.argv[1:]))
