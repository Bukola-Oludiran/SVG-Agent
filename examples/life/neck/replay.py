"""Validate the installed neck fit against a local MakeHuman capture.
Only write to a new folder. The optional refit leaves the engine unchanged."""
import argparse,json,sys,subprocess,os,shutil
from pathlib import Path
from tempfile import TemporaryDirectory
here=Path(__file__).resolve().parent
engine=here.parents[2]
def read(path):return json.loads(path.read_text())
def digest(out):
    data={}
    for name in ('shape','motion','resolve'):
        obj=read(out/(name+'.json'))
        trials=obj.pop('trials')
        data[name]=dict(**obj,choices=len(trials),best=trials[0])
    for name,skip in [('rest','rows'),('train-metrics','cases'),('validation-metrics','cases'),
                      ('held-metrics','cases'),('edges','perView')]:
        obj=read(out/(name+'.json'))
        del obj[skip]
        data[name]=obj
    return data
def main():
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument('capture',type=Path,help='Full local numerical life capture')
    cli.add_argument('output',type=Path,help='A fresh output directory')
    cli.add_argument('--fit',type=Path,help='Repeat the shape and rotation fits using the folder from probe.py')
    cli.add_argument('--outlines',action='store_true',help='Also compare the rendered SVG edges at all 1,792 cameras')
    args=cli.parse_args()
    root=args.capture.resolve()
    out=args.output.resolve()
    source={'data':root/'data' if (root/'data/atlas/rest.npz').is_file() else root/'surfaces',
            'bench/v2':root/'bench/v2' if (root/'bench/v2/train/inputs').is_dir() else root/'motion',
            'form':root/'form','more':root/'more'}
    required={'data':'ama/rest.npz','form':'train-01/rest.npz','more':'oru','bench/v2':'validation/inputs'}
    for key,part in required.items():
        p=source[key]/part
        if not p.exists():cli.error(f'Missing {p}. Supply the full numerical capture.')
    out.mkdir(parents=True,exist_ok=False)
    env=dict(os.environ,PYTHONDONTWRITEBYTECODE='1',OPENBLAS_NUM_THREADS='1',VECLIB_MAXIMUM_THREADS='1')
    def run(name,*values):
        cmd=[sys.executable] if name.endswith('.py') else ['node','--import','tsx']
        subprocess.run([*cmd,str(here/name),*map(str,values)],cwd=engine,env=env,check=True)
    target=read(here/'results.json')
    checks={}
    def check(key,a,b,tol=1e-5):
        checks[key]=dict(observed=a,expected=b,passed=abs(a-b)<=tol)
    with TemporaryDirectory(dir=out) as d:
        tmp=Path(d)
        for key,src in source.items():
            path=tmp/key
            path.parent.mkdir(parents=True,exist_ok=True)
            path.symlink_to(src,target_is_directory=True)
        inp=tmp/'bench/v2'
        if args.fit:
            for tag in ['train','validation']:
                shutil.copyfile(args.fit/(tag+'.npz'),tmp/(tag+'.npz'))
            run('shape.py',tmp,out/'neck-shape.json',out/'shape.json')
            # Use the same installed quantized shape as the drawing tool.
            run('signals.mts',inp,tmp)
            run('motion.py',tmp,out/'neck-motion.json',out/'motion.json')
            run('resolve.py',tmp,out/'neck-motion.json',out/'motion.json',out/'resolve.json',tmp)
            for tag in ['shape','motion','resolve']:
                result=read(out/(tag+'.json'))
                check(tag+' search',result['trials'][0][0],target[tag]['best'][0])
                check(tag+' trials',len(result['trials']),target[tag]['choices'],0)
        run('rest_check.py',tmp,out/'rest.json')
        rest=read(out/'rest.json')
        check('rest count',rest['n'],target['rest']['n'],0)
        for key,value in rest['regions'].items():
            check('rest '+key,value['mean'][1],target['rest']['regions'][key]['mean'][1])
        for tag in ['train','validation','held']:
            run('run.mts',inp,tag,tmp/tag)
            run('evaluate.py',tmp,tmp/tag)
            name=tag+'-metrics'
            (tmp/(name+'.json')).rename(out/(name+'.json'))
            scores=read(out/(name+'.json'))
            for region,v in scores['results'].items():
                prev=target[name]['results'][region]
                check(tag+' '+region+' count',v['n'],prev['n'],0)
                for i,label in enumerate(['baseline','fitted']):
                    check(tag+' '+region+' '+label,v['mean'][i],prev['mean'][i])
        if args.outlines:
            run('outlines.mts',tmp/'views.json')
            run('edges.py',tmp,tmp/'views.json',out/'edges.json')
            r=read(out/'edges.json')
            for name in ['bySample','byPose']:
                e=target['edges'][name]
                check(name+' count',r[name]['n'],e['n'],0)
                for i,label in enumerate(['baseline','fitted']):
                    check(name+' '+label,r[name]['mean'][i],e['mean'][i],.002)
            for point in ['skull','base']:
                check(point+' gaps',len(r['contactFailures']['fitted'][point]),0,0)
            if args.fit:(out/'results.json').write_text(json.dumps(digest(out),indent=2)+'\n')
    (out/'checks.json').write_text(json.dumps(checks,indent=2)+'\n')
    failed=[k for k,r in checks.items() if not r['passed']]
    if failed:raise SystemExit('Review '+', '.join(failed))
    print('Verified',len(checks),'measurements.')
if __name__=='__main__':main()
