"""Read actual MPFB armature transforms in the isolated capture environment.
Arguments are the verified pose archive folder and a fresh output folder.
Only training and validation bodies are opened. No rendering or scene saves.
"""
from pathlib import Path
import json,sys
import numpy as np
here=Path(__file__).resolve().parent
sys.path.insert(0,str(here.parent))
import capture as cap

chain=['spine01','neck01','neck02','neck03','head','jaw']
split=json.loads((here.parent/'split.json').read_text())['splits']
for tag in ('train','validation'):
    rows={}
    checks={}
    for who in split[tag]['bodies']:
        mesh,rig=cap.human(cap.builds[who])
        names,v,j,w,_=cap.grab(mesh,rig,True)
        bones=rig.pose.bones
        for a,b in zip(chain[:4],chain[1:5]):
            assert bones[b].parent.name==a and np.allclose(j[names.index(a),1],j[names.index(b),0],atol=1e-6)
        rel=cap.Matrix([[1,0,0,0],[0,0,1,0],[0,-1,0,0],[0,0,0,1]])@rig.matrix_world
        keep=w[:,[names.index(k) for k in chain[1:4]]].sum(1)>=.1
        scale=100/np.ptp(v[:,1])
        err=[]
        for name in split[tag]['poses']:
            target,joints=cap.pose(mesh,rig,name)
            M=np.array([(rel@b.matrix@(rel@b.bone.matrix_local).inverted())[:3] for b in bones])
            rows[who+'--'+name]=M[[names.index(k) for k in chain],:,:3]
            pred=(w[keep]@M.reshape(-1,12)).reshape(-1,3,4)@np.column_stack([v[keep],np.ones(keep.sum())])[...,None]
            error=np.linalg.norm(pred[...,0]-target[keep],axis=1)*scale
            err.append(error.mean())
        checks[who]=dict(n=len(err),points=int(keep.sum()),mean=float(np.mean(err)),maxPoseMean=float(max(err)))
        print(tag,who,checks[who],flush=True)
        for obj in (mesh,rig):cap.bpy.data.objects.remove(obj,do_unlink=True)
        cap.bpy.data.orphans_purge(do_recursive=True)
    np.savez_compressed(cap.out/(tag+'.npz'),**rows)
    (cap.out/(tag+'.json')).write_text(json.dumps(dict(bones=chain,unit='reconstruction with exact bone matrices as percent of rest height',check=checks),indent=2)+'\n')
