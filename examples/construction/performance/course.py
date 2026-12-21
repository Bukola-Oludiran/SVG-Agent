"""Replay the selected examples in order. No default downloads or writes to source."""
from pathlib import Path
import argparse,os,subprocess,sys,json
SOURCE=Path(__file__).resolve().parent
ROOT=SOURCE.parents[2]
# folder, exercise name, SkillOpt task name, engine policy file stem
COURSE=[["01-motion","motion","motion","motion"],
        ["01-recoil","flight","flight","flight"],
        ["02-depth","depth","depth","near"],
        ["02-separation","opening","opening","depth-space"],
        ["03-acting","acting","acting","acting"],
        ["04-design","cast","cast","cast"],
        ["04-silhouette","silhouette","silhouette","silhouette"],
        ["04-variation","accent","accent","accent"],
        ["05-composition","composition","composition","composition"],
        ["05-spacing","exchange","exchange","exchange"],
        ["06-pressure","pen","pressure","line-weight"],
        ["06-shadow","shadow","value","shadow"],
        ["06-turn","touch","touch","touch"]]
def replay():
    parser=argparse.ArgumentParser(description='Run the local SVG Agent drawing exercises in sequence.')
    parser.add_argument('out',type=Path,help='new folder for the complete run')
    parser.add_argument('--only',nargs='+',choices=[c[0] for c in COURSE])
    args=parser.parse_args()
    if not os.environ.get('SKILLOPT_DIR'):
        parser.error('Set SKILLOPT_DIR to the local SkillOpt checkout.')
    work=args.out.resolve()
    if work.exists():parser.error('Choose a new folder to preserve existing results.')
    work.mkdir(parents=True)
    def call(*cmd):
        subprocess.run(list(map(str,cmd)),check=True,cwd=ROOT)
    finished=[]
    for identifier,script,kind,_ in COURSE:
        if args.only and identifier not in args.only:continue
        selected=work/identifier
        print('Drawing lesson',identifier,flush=True)
        engine=['node','--import','tsx',SOURCE/(script+'.mts')]
        call(*engine,'train',selected)
        call(sys.executable,SOURCE/('fit.py' if kind=='motion' else 'combine.py'),selected)
        if not (selected/'freeze.json').is_file():raise RuntimeError('Missing selection')
        call(*engine,'test',selected)
        call(sys.executable,SOURCE/'fit.py',selected,'--report')
        finished.append(identifier)
        (work/'runs.json').write_text(json.dumps(finished,indent=2)+'\n')
if __name__=='__main__':
    replay()
