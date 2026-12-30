"""Check the actual MPFB default bone chain and its evaluated surface.
Use the isolated environment from examples/life/recapture.py. No scene or renders saved.
"""
import json,sys
from pathlib import Path
import numpy as np
here=Path(__file__).resolve().parent
sys.path.insert(0,str(here.parent))
import capture as cap
spec=json.loads((here.parent/'split.json').read_text())['splits']
def read(one):
    body,rig=cap.human(cap.builds[one])
    names,V,J,W,F=cap.grab(body,rig,True)
    bones=rig.pose.bones
    print('Shape controls',len(body.data.shape_keys.key_blocks),'Modifiers',[(m.name,m.type,getattr(m,'use_deform_preserve_volume',None)) for m in body.modifiers])
    print('Chain',[(n,bones[n].parent.name)for n in ['clavicle.L','shoulder01.L','upperarm01.L','upperarm02.L']])
    assert np.allclose(J[names.index('clavicle.L'),1],J[names.index('shoulder01.L'),0])
    assert np.allclose(J[names.index('shoulder01.L'),1],J[names.index('upperarm01.L'),0])
    world=rig.matrix_world
    rel=cap.Matrix([[1,0,0,0],[0,0,1,0],[0,-1,0,0],[0,0,0,1]]) @world
    shoulder=np.linalg.norm(V-J[names.index('upperarm01.L'),0],axis=1)<np.ptp(V[:,1])*.055
    wt=W[shoulder].mean(0)
    data=dict(body=one,points=int(shoulder.sum()),weights={n:float(wt[i])for i,n in enumerate(names) if wt[i]>.001},poses=[])
    matrices={}
    for action in spec['train']['poses']:
        v,j=cap.pose(body,rig,action)
        skin=np.array([(rel@bone.matrix@(rel@bone.bone.matrix_local).inverted())[:3] for bone in bones])
        p=np.column_stack([V,np.ones(len(V))])
        posed=((W@skin.reshape(len(skin),12)).reshape(-1,3,4)@p[...,None]).squeeze(-1)
        factor=100/np.ptp(V[:,1])
        err=np.linalg.norm(v-posed,axis=1)*factor
        row=dict(action=action,shoulder=float(err[shoulder].mean()),globalMean=float(err.mean()))
        data['poses'].append(row)
        matrices[action]=skin
    print('LBS residual',np.mean([r['shoulder'] for r in data['poses']]))
    (cap.out/(one+'.json')).write_text(json.dumps(data,indent=2)+'\n')
    np.savez_compressed(cap.out/(one+'.npz'),**matrices)
    for obj in [body,rig]:cap.bpy.data.objects.remove(obj,do_unlink=True)
    cap.bpy.data.orphans_purge(do_recursive=True)
for who in sys.argv[3:]:
    assert who in spec['train']['bodies']
    read(who)
