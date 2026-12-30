"""Produce shoulder training targets in a separate step from the engine."""
import sys,json,numpy as np
from pathlib import Path
from evaluate import regions,pose_path
from fit import domain
root,out=map(Path,sys.argv[1:])
raw=np.load(root/'form/train-01/rest.npz')
indices,_=domain(raw)
masks,_=regions(raw,indices)
w=.65*masks['shoulder']/masks['shoulder'].sum()+.35*masks['arms']/masks['arms'].sum()
idx=np.nonzero(w>0)[0]
out.mkdir(parents=True,exist_ok=True)
for group in ['train','validation']:
    bodies={}
    records=[]
    dest=out/(group+'.f32')
    with dest.open('wb') as fd:
        for f in sorted((root/'bench/v2'/group/'inputs').glob('*.json')):
            body,pose=f.stem.split('--')
            if body not in bodies:
                v=np.load(root/'data'/body/'rest.npz')
                bodies[body]=(v['bones'].tolist().index('spine05'),7.4/float(np.ptp(v['xyz'][:,1])))
            anchor,s=bodies[body]
            posed=np.load(pose_path(root,body,pose))
            xyz=(posed['xyz'][indices[idx]]-posed['joints'][anchor,0])*s
            xyz.astype('<f4').tofile(fd)
            records.append(f.name)
    (out/(group+'.json')).write_text(json.dumps(dict(indices=idx.tolist(),weights=w[idx].tolist(),records=records)))
