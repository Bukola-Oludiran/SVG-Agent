"""Extra MakeHuman poses for a second evaluation. Reuse the exact
original capture path. No supplementary pose goes into a fit."""
import json,zipfile,sys
from pathlib import Path
from hashlib import sha256
import capture as mh
here=Path(__file__).resolve().parent
def add_packs():
    poses={}
    for pack in ('poses03','poses04','poses05'):
        with zipfile.ZipFile(mh.base/(pack+'.zip')) as z:
            entries=json.loads(z.read('packs/'+pack+'.json'))
            for path in sorted(z.namelist()):
                if not path.lower().endswith('.bvh'):continue
                key=Path(path).stem
                meta=entries[key]
                if meta['license']!='CC0' or key in poses or key in mh.poses:raise ValueError(key)
                raw=z.read(path)
                p=mh.base/'poses'/pack/Path(path).name
                p.parent.mkdir(exist_ok=True,parents=True)
                if p.exists():
                    if p.read_bytes()!=raw:raise ValueError(p)
                else:p.write_bytes(raw)
                poses[key]=dict(pack=pack,file=p.name,author=meta['author'],license=meta['license'],sha256=sha256(raw).hexdigest())
    source=mh.out/'extra.json'
    if not source.exists():source.write_text(json.dumps(poses,indent=2))
    if poses!=json.loads(source.read_text()):raise RuntimeError('Pose sources changed')
    mh.poses.update(poses)
    return poses
if __name__=='__main__':
    added=add_packs()
    if sys.argv[3]=='index':
        print(len(added),'CC0 motion files,',len(mh.poses),'total')
    elif sys.argv[3]=='scan':
        mh.extract('scan',sorted(added))
    else:
        table=json.loads((here/'transfer.json').read_text())
        for who in table['bodies']:mh.extract(who,table['poses'])
