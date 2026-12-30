"""Replay against a local numerical MakeHuman capture. No downloads, no writes to the engine."""
import argparse,json,os,subprocess,sys
from pathlib import Path
from tempfile import TemporaryDirectory

here=Path(__file__).resolve().parent
engine=here.parents[2]

def read(f):
    return json.loads(f.read_text())

def main():
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument('capture',type=Path,help='Capture directory from the life study with actual NPZ surfaces')
    cli.add_argument('output',type=Path,help='New folder for summaries and optional fit candidates')
    cli.add_argument('--fit',action='store_true',help='Also repeat the shape, roll and wrist searches')
    cli.add_argument('--outlines',action='store_true',help='Also compare all projected garments. Requires OpenCV.')
    args=cli.parse_args()
    root=args.capture.resolve()
    out=args.output.resolve()
    source={'data':root/'data' if (root/'data/atlas/rest.npz').is_file() else root/'surfaces',
            'bench/v2':root/'bench/v2' if (root/'bench/v2/train/inputs').is_dir() else root/'motion',
            'form':root/'form','more':root/'more'}
    required={'data':'ama/rest.npz','form':'train-01/rest.npz','more':'oru','bench/v2':'validation/inputs'}
    for key,entry in required.items():
        path=source[key]/entry
        if not path.exists():cli.error(f'Missing {path}. Use the full numerical capture.')
    out.mkdir(parents=True,exist_ok=False)
    env=dict(os.environ,PYTHONDONTWRITEBYTECODE='1',OPENBLAS_NUM_THREADS='1',VECLIB_MAXIMUM_THREADS='1')
    def run(name,*values):
        cmd=[sys.executable] if name.endswith('.py') else ['node','--import','tsx']
        subprocess.run([*cmd,str(here/name),*map(str,values)],cwd=engine,env=env,check=True)
    expected=read(here/'results.json')
    report={}
    def compare(name,value,want,tolerance=1e-5):
        report[name]=dict(value=value,previous=want,passed=abs(value-want)<=tolerance)
    with TemporaryDirectory(dir=out) as scratch:
        tmp=Path(scratch)
        # The original local capture and the published replay use different
        # directory names. Normalize them in a private, disposable folder.
        for key,origin in source.items():
            target=tmp/key
            target.parent.mkdir(exist_ok=True,parents=True)
            target.symlink_to(origin,target_is_directory=True)
        motion=tmp/'bench/v2'
        if args.fit:
            run('fit.py',tmp/'form',tmp/'data',out/'physique.json',out/'rest-fit.json')
            run('rhythm.py',tmp,out/'rhythm.json',out/'trials.json')
            run('labels.py',tmp,tmp/'targets')
            run('calibrate.mts',motion,tmp/'targets',out/'rolls.json')
            compare('rest validation',read(out/'rest-fit.json')['winner'][0],expected['fit']['winner'][0])
            compare('rotation search',min(row[0] for row in read(out/'rolls.json')['trials']),expected['roll']['best'][0])
            compare('wrist validation',read(out/'trials.json')['selected']['cost'],expected['motion']['choice']['cost'])
        # Always test the installed model. Candidate files are never promoted here.
        run('rest_check.py',tmp,out/'rest-test.json')
        run('gestures.mts',motion/'validation/inputs',out/'gestures.json')
        run('run.mts',motion,'held',tmp/'held')
        run('evaluate.py',tmp,tmp/'held')
        (tmp/'held-scores.json').rename(out/'held-scores.json')
        rest=read(out/'rest-test.json')
        gest=read(out/'gestures.json')['catalog']
        held=read(out/'held-scores.json')
        compare('rest count',rest['n'],expected['rest']['n'],0)
        compare('rest shoulder',rest['regions']['shoulder']['mean'][1],expected['rest']['regions']['shoulder']['mean'][1])
        compare('wrist transitions',gest['pairs'],expected['motion']['score']['catalog']['pairs'],0)
        compare('wrist response',gest['follow']['mean'],expected['motion']['score']['catalog']['follow']['mean'])
        compare('pose count',len(held['rows']),expected['surface']['regions']['shoulder']['n'],0)
        compare('posed shoulder',held['regions']['shoulder']['mean'][2],expected['surface']['regions']['shoulder']['mean'][2])
        if args.outlines:
            run('outlines.mts',tmp/'mask')
            run('gap.py',tmp,tmp/'mask',out/'gap.json')
            g=read(out/'gap.json')['summary']
            want=expected['garment']['summary']
            compare('camera count',g['views'],want['views'],0)
            for i,name in enumerate(['classic','fitted']):
                compare(name+' outside',g['meanPerView'][i][2],want['meanPerView'][i][2],.03)
    (out/'comparison.json').write_text(json.dumps(report,indent=2)+'\n')
    failures=[k for k,v in report.items() if not v['passed']]
    if failures:raise SystemExit('Changed results for '+', '.join(failures)+'. See comparison.json.')
    print('Verified',len(report),'measurements. Results saved in',out)
if __name__=='__main__':main()
