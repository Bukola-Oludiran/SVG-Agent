"""Send only measurements to the installed fitter. Compare its quantized
output on new rest shapes with the fixed training mean."""
import json,sys,subprocess
from pathlib import Path
import numpy as np
from shape import region,rows,regions,landmarks,read

def check(root,dest):
    raw=np.load(root/'form/train-01/rest.npz')
    ids,_,neck,dominant=region(raw)
    zones=regions(neck,dominant)
    x,ref,bodies=rows(root,ids,'test')
    for kind in ['train','validation']:
        assert not set(read(root/'form'/(kind+'.json'))).intersection(bodies)
    mean=rows(root,ids,'train')[1].mean(0).reshape(-1,3)
    here=Path(__file__).resolve().parent
    mdl=read(here.parents[2]/'src/construction/life/neck-shape.json')
    output=subprocess.run(['node','--import','tsx',str(here/'rest.mts')],cwd=here.parents[2],
        input=json.dumps(x[:,:len(mdl['mean'])].tolist()),text=True,capture_output=True,check=True)
    predicted=json.loads(output.stdout)
    assert len(predicted)==len(bodies)
    cases=[]
    for body,row,y in zip(bodies,predicted,ref):
        fit=np.vstack([[row['points'][k]for k in landmarks],row['xyz']])
        e=np.linalg.norm(np.stack([mean,fit])-y.reshape(-1,3),axis=2)*(100/7.4)
        assert np.isfinite(e).all()
        errors={k:e[:,m].mean(1).tolist() for k,m in zones.items()}
        cases.append(dict(body=body,limited=row['limited'],errors=errors))
    def stats(k):
        d=np.array([r['errors'][k] for r in cases])
        return dict(mean=d.mean(0).tolist(),p90=np.percentile(d,90,axis=0).tolist(),lower=int((d[:,1]<d[:,0]).sum()))
    results={k:stats(k)for k in zones}
    report=dict(n=len(cases),limited=sum(r['limited']for r in cases),order=['training mean','fitted rest shape'],
        units='Mean 3D distance as % of standing height. One observation per reserved unposed build.',regions=results,rows=cases)
    print(report['n'],'rest builds,',report['limited'],'limited')
    for k,s in results.items():print(k,np.round(s['mean'],4).tolist(),s['lower'])
    dest.write_text(json.dumps(report,indent=2)+'\n')
if __name__=='__main__':check(*map(Path,sys.argv[1:]))
