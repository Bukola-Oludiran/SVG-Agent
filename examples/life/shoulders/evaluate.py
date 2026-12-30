"""Read predictions after rendering. Distances are % of unposed height.
Cameras do not multiply the sample count. The region mask is fixed on train-01.
"""
from pathlib import Path
from collections import defaultdict
import sys,json
import numpy as np
from fit import read,domain

def regions(raw,keep):
    w=raw['weights'][keep];names=raw['bones'].tolist()
    def mass(prefix):return w[:,[i for i,k in enumerate(names) if k.startswith(prefix)]].sum(1)
    def main(prefix):return np.asarray([names[i].startswith(prefix) for i in np.argmax(w,1)])
    shoulder=main(('shoulder','clavicle','upperarm01'))|(mass(('shoulder','clavicle'))>.07)
    cap=shoulder&main('upperarm01')
    slope=shoulder&main(('shoulder','clavicle'))
    bridge=shoulder&~(slope|cap)
    arm=main(('upperarm','lowerarm'))
    left=raw['xyz'][keep,0]>raw['joints'][names.index('spine05'),0,0]
    return dict(shoulder=shoulder,cap=cap,slope=slope,bridge=bridge,
                neck=main('neck'),trunk=main(('spine','breast')),arms=arm,
                legs=main(('upperleg','lowerleg')),surface=np.ones(len(keep),bool)),left
def pose_path(root,k,action):
    base=root/'data'/k/(action+'.npz')
    return base if base.is_file() else root/'more'/k/(action+'.npz')
def match(root,prefix):
    raw=np.load(root/'form/train-01/rest.npz')
    keep,_=domain(raw)
    masks,left=regions(raw,keep)
    reading=read(Path(str(prefix)+'.json'))
    outputs=np.memmap(str(prefix)+'.f32',dtype='<f4',mode='r',shape=(len(reading),4,len(keep),3))
    rest={};pool=defaultdict(list);scores=[];armBins=defaultdict(list)
    scale=100/7.4
    for row,values in zip(reading,outputs):
        body,act=row['key'].split('--')
        if body not in rest:
            obj=np.load(root/'data'/body/'rest.npz')
            bones=obj['bones'].tolist()
            factor=7.4/float(np.ptp(obj['xyz'][:,1]))
            origin=obj['joints'][bones.index('spine05'),0]
            rest[body]=(factor,bones,(obj['xyz'][keep]-origin)*factor)
        factor,bones,neutral=rest[body]
        ref=np.load(pose_path(root,body,act))
        joint=ref['joints'][:,0].astype(float)*factor
        j=joint-joint[bones.index('spine05')]
        actual=ref['xyz'][keep]*factor-joint[bones.index('spine05')]
        error=np.linalg.norm(values[1:]-actual,axis=-1)*scale
        for name,m in masks.items():pool[name].append(np.mean(error[:,m],axis=1))
        p=dict(zip(bones,j))
        y=(p['neck01']-p['spine01']);y/=np.linalg.norm(y)
        arms=[]
        for i,s in enumerate(['.L','.R']):
            e=p['lowerarm01'+s];d=e-p['upperarm01'+s]
            elevation=np.degrees(np.arccos(np.clip(-d@y/np.linalg.norm(d),-1,1)))
            err=error[:,masks['shoulder']&(left==(i==0))].mean(1)
            label='down' if elevation<45 else 'middle' if elevation<90 else 'high'
            armBins[label].append(err)
            arms.append(dict(elevation=float(elevation),elbow=float(np.linalg.norm(e-row['elbows'][i])*scale),error=err.tolist()))
        scores.append(dict(key=row['key'],limited=row['limited'],error=pool['shoulder'][-1].tolist(),arms=arms,
            rest=float(np.linalg.norm(neutral-values[0],axis=1)[masks['shoulder']].mean()*scale)))
    def stats(q):
        e=np.asarray(q)
        return dict(n=len(e),mean=e.mean(0).tolist(),median=np.median(e,0).tolist(),p90=np.percentile(e,90,axis=0).tolist(),
            lower=(e[:,:2]>e[:,2:]).sum(0).tolist())
    out=dict(unit='Mean corresponding 3D point distance as % of rest height',order=['single strongest bone','collar and shoulder weights frozen to chest','articulated, up to four weights'],
        counts={k:int(m.sum())for k,m in masks.items()},rest=float(np.mean([p['rest']for p in scores])),
        regions={k:stats(m)for k,m in pool.items()},byElevation={k:stats(m)for k,m in armBins.items()},
        byBuild={k:stats([q['error']for q in scores if q['key'].startswith(k+'--')])for k in rest},rows=scores)
    dest=Path(str(prefix)+'-scores.json')
    dest.write_text(json.dumps(out,indent=2)+'\n')
    print('Selected points',out['counts'],'rest %.4f'%out['rest'])
    for part in ['regions','byBuild','byElevation']:
        for k,s in out[part].items():print('%10s %4d %7.4f %7.4f %7.4f  wins %s'%(k,s['n'],*s['mean'],s['lower']))
    print('Highest',[(r['key'],round(r['error'][-1],3))for r in sorted(scores,key=lambda q:-q['error'][-1])[:4]])
if __name__=='__main__':match(*map(Path,sys.argv[1:]))
