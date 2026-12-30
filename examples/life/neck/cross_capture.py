"""Additional transfer check. Pose all twenty independent test builds in
the same 64 held actions. Store only sparse input cards and the scored part
of the mesh. Run in the same offline bpy environment as probe.py. The last
argument is the full capture folder, which contains form/train-01/rest.npz."""
import json,sys,shutil,hashlib
from pathlib import Path
import numpy as np
here=Path(__file__).resolve().parent
sys.path.insert(0,str(here.parent))
import capture as cap
from extra import add_packs
from prepare import selected_edges,skeleton,rest_radii,anchors,sidecodes,dump
from shape import region
def read(p):return json.loads(p.read_text())
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def main(root):
    add_packs()
    expected={**read(here.parent/'sources.json'),**read(here.parent/'sources-extra.json')}
    assert expected==cap.poses
    roster=read(here.parent/'form/roster.json')['test']
    split=read(here.parent/'split.json')['splits']
    actions=split['test']['poses']+read(here.parent/'transfer.json')['poses']
    assert len(roster)==20 and len(set(actions))==64
    for label in ('train','validation'):
        assert set(actions).isdisjoint(split[label]['poses'])
        assert set(roster).isdisjoint(read(root/'form'/(label+'.json')))
    frozen={p.name:sha(p) for p in (here.parents[2]/'src/construction/life').glob('neck-*.json')}
    dest=cap.out/'form/train-01/rest.npz'
    dest.parent.mkdir(exist_ok=True,parents=True)
    if not dest.exists():shutil.copyfile(root/'form/train-01/rest.npz',dest)
    ref=np.load(dest)
    ids,*_=region(ref)
    cards=cap.out/'cross/inputs'
    cards.mkdir(exist_ok=True,parents=True)
    result=cap.out/'index.json'
    info=dict(builds=list(roster),actions=actions,frozen=frozen)
    if result.exists():assert read(result)==info
    else:result.write_text(json.dumps(info,indent=2)+'\n')
    for actor,spec in roster.items():
        folder=cap.out/'data'/actor
        done=folder/'complete.json'
        if done.exists() and read(done)['count']==len(actions):continue
        folder.mkdir(parents=True,exist_ok=True)
        mesh,rig=cap.human(spec)
        names,v,j,w,t=cap.grab(mesh,rig,True)
        assert names==ref['bones'].tolist()
        assert np.max(np.abs(w-ref['weights']))<1e-5
        stored=np.load(root/'form'/actor/'rest.npz')
        delta=np.max(np.abs(stored['xyz']-v))
        assert delta<3e-5,(actor,delta)
        np.savez_compressed(folder/'rest.npz',bones=names,xyz=v,joints=j)
        factor=7.4/float(np.ptp(v[:,1]))
        rest=skeleton(names,j.astype(float)*factor)
        edges=selected_edges(dict(bones=np.array(names),weights=w,triangles=t))
        measures={};tape={}
        for side,z in sidecodes.items():
            for part,h,k,l in [('Arm','upperarm01','lowerarm01','wrist'),('Leg','upperleg01','lowerleg01','foot')]:
                a,b,c=[rest[p+z][0] for p in (h,k,l)]
                measures[side+part]=[np.linalg.norm(a-b),np.linalg.norm(b-c)]
                tape[side+part]=rest_radii(v.astype(float)*factor,edges[side+part],b,c)
        for name in actions:
            xyz,joints=cap.pose(mesh,rig,name)
            p=anchors(skeleton(names,joints.astype(float)*factor))
            card=cards/(actor+'--'+name+'.json')
            if not card.exists():
                dump(card,dict(format='life-pose/v1',points={k:a-p['base']for k,a in p.items()},lengths=measures,radii=tape))
            np.savez_compressed(folder/(name+'.npz'),neck_xyz=xyz[ids],joints=joints)
        for obj in (mesh,rig):cap.bpy.data.objects.remove(obj,do_unlink=True)
        cap.bpy.data.orphans_purge(do_recursive=True)
        done.write_text(json.dumps(dict(count=len(actions),restDifference=float(delta))))
        print('Checked',actor,len(actions),float(delta),flush=True)
if __name__=='__main__':main(Path(sys.argv[3]))
