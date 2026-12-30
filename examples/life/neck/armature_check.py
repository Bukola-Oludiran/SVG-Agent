"""Score measured controls separately from the sparse test. Input arguments
are the full numerical capture, the measured cards folder, and the output JSON."""
import json,sys,subprocess,tempfile
from pathlib import Path
import numpy as np
from evaluate import metrics,pose_path,region,read
here=Path(__file__).resolve().parent
engine=here.parents[2]
def main(root,cards,out):
    if out.exists():raise FileExistsError('Use a fresh output file.')
    out.parent.mkdir(parents=True,exist_ok=True)
    raw=np.load(root/'form/train-01/rest.npz')
    ids,_,mass,core=region(raw)
    with tempfile.TemporaryDirectory(dir=out.parent)as tmp:
        base=Path(tmp)/'pair'
        subprocess.run(['node','--import','tsx',str(here/'armature_test.mts'),str(cards),str(base)],cwd=engine,check=True)
        data=read(base.with_suffix('.json'))
        keys=data['keys']
        pred=np.fromfile(base.with_suffix('.f32'),'<f4').reshape(len(keys),2*len(ids)+4,3)
    refs={};results=[]
    scale=100/7.4
    for key,row in zip(keys,pred):
        body,action=key.split('--')
        if body not in refs:
            ref=np.load(root/'data'/body/'rest.npz')
            refs[body]=7.4/np.ptp(ref['xyz'][:,1]),ref['bones'].tolist()
        factor,bones=refs[body]
        with np.load(pose_path(root,body,action))as ref:
            joints=ref['joints'][:,0].astype(float)*factor
            base=joints[bones.index('spine05')]
            truth=ref['xyz'][ids]*factor-base
            target=joints[[bones.index('neck02'),bones.index('neck03')]]-base
        e=np.linalg.norm(row[:-4].reshape(2,len(ids),3)-truth,axis=2)*scale
        j=np.linalg.norm(row[-4:].reshape(2,2,3)-target,axis=2)*scale
        results.append(dict(body=body,action=action,core=e[:,core].mean(1).tolist(),
            blend=e[:,mass>=.1].mean(1).tolist(),joints=j.mean(1).tolist()))
    def summary(rows):
        return {k:metrics([r[k]for r in rows])for k in ('core','blend','joints')}
    overall=summary(results)
    # The first path must remain identical to the frozen blind estimate.
    sparse=read(here/'results.json')['held-metrics']['results']
    for k,v in overall.items():
        assert abs(v['mean'][0]-sparse[k]['mean'][1])<.00001
    assert overall['joints']['mean'][1]<.00005
    action=sorted(set(u['action']for u in results))
    ref=dict(unit='Mean distance as percent of standing height. The second input supplies the intermediate joints and lateral axes.',
        order=['sparse estimate','measured rig controls'],linksDrift=data['drift'],results=overall,
        byAction={k:summary([r for r in results if r['action']==k])['core']for k in action},
        byBody={k:summary([r for r in results if r['body']==k])['core']for k in refs},
        cases=results)
    with out.open('x')as stream:json.dump(ref,stream,indent=2,allow_nan=False)
    for k,s in overall.items():print(k,s['n'],s['mean'],s['lower'])
    print('Reach high',ref['byAction']['sohh_posing5'])
if __name__=='__main__':main(*[Path(p).resolve()for p in sys.argv[1:]])
