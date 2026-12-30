"""Measure corresponding points in 3D, independent of the costume and lens.
Compare the old core to the new surface, then freeze shape and weights for a
motion-only comparison. The straight-line joint estimate gets fitted rest lengths.
"""
from pathlib import Path
import json,sys
import numpy as np
from shape import region,markers,read
from fit import domain
def pose_path(root,actor,name):
    rel=Path(actor)/(name+'.npz')
    path=root/'data'/rel
    return path if path.is_file() else root/'more'/rel
def metrics(pair):
    q=np.asarray(pair)
    before,after=q.mean(0)
    return dict(n=len(q),mean=[before,after],median=np.median(q,axis=0).tolist(),p90=np.percentile(q,90,axis=0).tolist(),
        lower=int((q[:,1]<q[:,0]).sum()),reduction=100*(1-after/before))
def main(root,prefix):
    raw=np.load(root/'form/train-01/rest.npz')
    ids,_,weight,core=region(raw)
    base,_=domain(raw)
    dominant=np.where(core)[0]
    assert np.isin(ids[dominant],base).all()
    shared=np.searchsorted(base,ids[dominant])
    n,m=len(base),len(ids)
    manifest=read(Path(str(prefix)+'.json'))
    data=np.memmap(str(prefix)+'.f32',dtype='<f4',mode='r',shape=(len(manifest),n+3*m+4,3))
    r=raw['xyz'][ids]
    x,y,z=(r-raw['joints'][raw['bones'].tolist().index('neck01'),0]).T*(7.4/np.ptp(raw['xyz'][:,1]))
    zone=weight>=.1
    masks=dict(blend=zone,core=core,nape=zone&(z<.045)&(y>.10),throat=zone&(z>.21)&(y>-.045),
        underEar=zone&(np.abs(x)>.20)&(y>.24)&(z>=.045)&(z<=.21))
    scale=100/7.4
    rest={};scores=[]
    for row,d in zip(manifest,data):
        actor,name=row['key'].split('--')
        if actor not in rest:
            raw=np.load(root/'data'/actor/'rest.npz')
            factor=7.4/np.ptp(raw['xyz'][:,1])
            bones=raw['bones'].tolist()
            rest[actor]=(factor,bones,(raw['xyz'][ids]-raw['joints'][bones.index('neck01'),0])*factor)
        factor,bones,neutral=rest[actor]
        with np.load(pose_path(root,actor,name)) as ref:
            joint=ref['joints'][:,0].astype(float)*factor
            origin=joint[bones.index('spine05')]
            surface=ref['neck_xyz'] if 'neck_xyz' in ref else ref['xyz'][ids]
            actual=surface*factor-origin
            truth=joint[[bones.index('neck02'),bones.index('neck03')]]-origin
        old=d[:n][shared]
        shape,flat,solved=d[n:n+3*m].reshape(3,m,3)
        errors=np.linalg.norm(np.array([flat,solved])-actual,axis=-1)*scale
        trials={k:errors[:,mask].mean(1).tolist() for k,mask in masks.items()}
        trials['previous']=[float(np.linalg.norm(old-actual[core],axis=1).mean()*scale),trials['core'][1]]
        trials['joints']=(np.linalg.norm(d[-4:].reshape(2,2,3)-truth,axis=-1).mean(1)*scale).tolist()
        length=np.asarray(row['lengths'])
        scores.append(dict(key=row['key'],limited=row['limited'],errors=trials,
                 rest=float(np.linalg.norm(shape-neutral,axis=1)[zone].mean()*scale),
                 span=float(np.abs(length-row['bindLengths']).sum()*scale)))
    result={k:metrics([r['errors'][k]for r in scores]) for k in scores[0]['errors']}
    actors={k:metrics([s['errors']['previous']for s in scores if s['key'].startswith(k+'--')]) for k in rest}
    summary=dict(unit='Mean Euclidean distance in 3D as % of unposed standing height',
        order=['previous core (previous), chord estimate (joints), or matched shape and old motion (remaining rows)','new'],
        counts={k:int(v.sum()) for k,v in masks.items()},results=result,byBuild=actors,
        variation=float(np.mean([r['span']for r in scores])),rest=float(np.mean([r['rest']for r in scores])),
        cases=scores)
    Path(str(prefix)+'-metrics.json').write_text(json.dumps(summary,indent=2)+'\n')
    print(summary['counts'],'rest %.5f'%summary['rest'],'link sum absolute change %.4f'%summary['variation'])
    for k,v in {**result,**actors}.items():print('%10s %4d %7.4f %7.4f  %6.1f%% lower %d'%(k,v['n'],*v['mean'],v['reduction'],v['lower']))
if __name__=='__main__':main(*map(Path,sys.argv[1:]))
