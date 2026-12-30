"""Compare rendered SVG contours to the outside of the posed MPFB mesh.
For each row across the projected neck, intersect *all* triangles. Only an
actual external edge with >=10% neck influence can be counted. If an arm,
chin, hairless skull or chest hides that edge we do not call it a neck.
"""
import json,sys
from pathlib import Path
from collections import defaultdict
import numpy as np
def path(root,actor,name):
    rel=Path(actor)/(name+'.npz')
    return next(root/d/rel for d in ('data','more') if (root/d/rel).is_file())
def read(p):return json.loads(p.read_text())
def camera(cam):
    a,e=np.radians(cam)
    return np.array([[np.cos(a),0,-np.sin(a)],[np.sin(a)*np.sin(e),-np.cos(e),np.cos(a)*np.sin(e)]])
def samples(X,Y,E,W,S):
    # Restrict to edges crossing the slab before doing exact intersections.
    i,j=E.T
    A=Y[i];B=Y[j]
    keep=(np.minimum(A,B)<=max(S))&(np.maximum(A,B)>=min(S))
    i=i[keep];j=j[keep];A=A[keep];B=B[keep]
    for k,y in enumerate(S):
        q=(A>y)!=(B>y)
        if not q.any():continue
        s=i[q];e=j[q];t=(y-A[q])/(B[q]-A[q])
        r=X[s]*(1-t)+X[e]*t
        for side,m in enumerate((r.argmin(),r.argmax())):
            if W[s[m]]*(1-t[m])+W[e[m]]*t[m]>=.10:
                yield k,side,float(r[m])
def metric(x):
    a=np.asarray(x)
    before,after=a.mean(0)
    return dict(n=len(a),mean=[before,after],reduction=100*(1-after/before),p90=np.percentile(a,90,axis=0).tolist(),lower=int((a[:,0]>a[:,1]).sum()))
def main(root,source,dest):
    views=read(source)['cases']
    raw=np.load(root/'form/train-01/rest.npz')
    t=raw['triangles']
    edges=np.unique(np.sort(np.vstack([t[:,:2],t[:,1:],t[:,[2,0]]]),axis=1),axis=0)
    b=raw['bones'].tolist()
    weights=raw['weights'][:,[b.index('neck0'+s)for s in '123']].sum(1)
    results=[];errors=defaultdict(list);byBody=defaultdict(list)
    prev=None
    miss=[0,0]
    overlaps={}
    for i,mode in enumerate(('classic','fitted')):
        overlaps[mode]={k:[dict(key=row['key'],cam=row['cam'])for row in views if not row['readings'][i][k]]for k in ['skull','base']}
    skipped=0
    cache={}
    for row in views:
        if row['span']<16:
            skipped+=1;continue
        key=row['key']
        actor,pose=key.split('--')
        if key!=prev:
            if actor not in cache:
                ref=np.load(root/'data'/actor/'rest.npz')
                cache[actor]=740/np.ptp(ref['xyz'][:,1])
            with np.load(path(root,actor,pose))as ref:
                v=(ref['xyz']-ref['joints'][b.index('neck01'),0])*cache[actor]
            prev=key
        x,y=row['axis']
        X,Y=(np.array([[-y,x],[x,y]])@camera(row['cam']))@v.T
        pairs=[]
        for k,side,target in samples(X,Y,edges,weights,row['stations']):
            pair=[]
            for i,q in enumerate(row['readings']):
                m=q['edges'][k]
                if m is None:miss[i]+=1
                pair.append(abs((0 if m is None else m[side])-target))
            pairs.append(pair)
        if pairs:
            errors[key].extend(pairs)
            byBody[actor].extend(pairs)
            results.append(dict(key=key,cam=row['cam'],samples=len(pairs),mean=np.mean(pairs,axis=0).tolist()))
    stats=dict(unit='Absolute error in projected drawing units at 740 units per standing height. Empty section uses centerline.',
        order=['classic SVG fill','fitted SVG fill'],views=len(views),eligible=len(results),shortened=skipped,
        missing=miss,contactFailures=overlaps,bySample=metric(sum(byBody.values(),[])),
        byPose=metric([np.mean(a,axis=0)for a in errors.values()]),byBody={k:metric(t)for k,t in byBody.items()},
        perView=results)
    dest.write_text(json.dumps(stats,indent=1)+'\n')
    print('views',len(views),'measured',len(results),'foreshortened',skipped,'missing',miss)
    for k,r in {**stats['byBody'],'samples':stats['bySample'],'poses':stats['byPose']}.items():
        print(k,r['n'],np.round(r['mean'],3).tolist(),round(r['reduction'],1),r['lower'])
if __name__=='__main__':main(*map(Path,sys.argv[1:]))
