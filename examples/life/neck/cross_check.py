"""Verify the frozen weights, predict from the sparse cards in a separate
process and score another 20 builds. Use the folder written by cross_capture.py."""
from pathlib import Path
import sys,hashlib,json,subprocess,tempfile,os
here=Path(__file__).resolve().parent
engine=here.parents[2]
def read(p):return json.loads(p.read_text())
def main(root,out):
    manifest=read(root/'index.json')
    tags=manifest['builds']
    keys=sorted(a+'--'+b for a in tags for b in manifest['actions'])
    assert len(tags)==20 and len(keys)==1280
    assert keys==sorted(p.stem for p in (root/'cross/inputs').glob('*.json'))
    for name,sha in manifest['frozen'].items():
        assert hashlib.sha256((engine/'src/construction/life'/name).read_bytes()).hexdigest()==sha
    for tag in tags:assert read(root/'data'/tag/'complete.json')['count']==64
    if out.exists():raise FileExistsError('Use a fresh output file.')
    out.parent.mkdir(exist_ok=True,parents=True)
    with tempfile.TemporaryDirectory(dir=out.parent) as d:
        base=Path(d)/'cross'
        subprocess.run(['node','--import','tsx',str(here/'run.mts'),str(root),'cross',str(base)],cwd=engine,check=True)
        subprocess.run([sys.executable,str(here/'evaluate.py'),str(root),str(base)],cwd=engine,
            env=dict(os.environ,PYTHONDONTWRITEBYTECODE='1'),check=True)
        data=read(Path(str(base)+'-metrics.json'))
        assert keys==[a['key'] for a in data['cases']]
        data['source']=manifest
        data['bodiesImproved']=sum(v['mean'][1]<v['mean'][0]for v in data['byBuild'].values())
        data['limited']=sum(a['limited']for a in data['cases'])
        print('Builds improved',data['bodiesImproved'],'of',len(tags),'limited cases',data['limited'])
        with out.open('x') as stream:json.dump(data,stream,indent=2,allow_nan=False)
if __name__=='__main__':main(*[Path(p).resolve()for p in sys.argv[1:]])
