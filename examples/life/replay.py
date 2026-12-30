"""Rebuild the two selections from measured tables in Study kit.zip.
The extraction list comes from this checkout. Only JSON measurements
are read from the archive. Nothing from the archive is ever executed.
"""
import argparse, hashlib, json, math, os, subprocess, sys
from pathlib import Path
from zipfile import ZipFile

here=Path(__file__).resolve().parent
root=here.parents[1]
def load(file):return json.loads(file.read_text())
def sha(data):return hashlib.sha256(data).hexdigest()
def same(got,want,where,tolerance=2e-8):
    if isinstance(want,dict):
        if not isinstance(got,dict) or got.keys()!=want.keys():raise ValueError(where+' fields')
        for k in want:same(got[k],want[k],where+'/'+k,tolerance)
    elif isinstance(want,list):
        if not isinstance(got,list) or len(want)!=len(got):raise ValueError(where+' length')
        for i,v in enumerate(want):same(got[i],v,where+'/'+str(i),tolerance)
    elif isinstance(want,(float,int)):
        if not math.isclose(got,want,rel_tol=0,abs_tol=tolerance):raise ValueError(where+' changed')
    elif got!=want:raise ValueError(where+' changed')

def main():
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument('kit',type=Path,help='Study kit.zip or its unpacked directory')
    cli.add_argument('output',type=Path,help='A new work directory')
    cli.add_argument('--check',action='store_true',help='Recheck the installed drawing rules without running SkillOpt')
    cli.add_argument('--capture',type=Path,help='Regenerate all data from the pinned ZIP archives in this directory')
    cli.add_argument('--bpy',type=Path,help='Path to the Python interpreter with bpy installed')
    arg=cli.parse_args()
    if arg.capture and (not arg.bpy or arg.check):
        cli.error('--capture requires --bpy and a full replay.')
    work=arg.output.resolve()
    if work.exists():cli.error('Use a new work directory.')
    env={**os.environ,'PYTHONDONTWRITEBYTECODE':'1'}
    if not arg.check:
        sk=Path(os.getenv('SKILLOPT_DIR','')).resolve()
        if not (sk/'skillopt/engine/trainer.py').is_file():cli.error('Set SKILLOPT_DIR to the SkillOpt checkout.')
        env['SKILLOPT_DIR']=str(sk)
        if sha((sk/'skillopt/engine/trainer.py').read_bytes())!=load(here/'freeze.json')['trainer']:
            cli.error('Use the pinned Microsoft SkillOpt trainer in the README.')
    for folder,lock in [(here,'freeze.json'),(here/'form','locked.json')]:
        for file,digest in load(folder/lock)['code'].items():
            if sha((folder/file).read_bytes())!=digest:raise ValueError('Study code changed. '+file)
    kit=arg.kit.resolve()
    z=None if kit.is_dir() else ZipFile(kit)
    def content(name):
        if z is None:return (kit/name).read_bytes()
        if z.getinfo(name).file_size>2048*1024:raise ValueError('Large input. '+name)
        return z.read(name)
    sums=json.loads(content('Data/index.json'))
    work.mkdir(parents=True)
    capture=None
    if arg.capture:
        from recapture import Capture
        capture=Capture(arg.capture.resolve(),work,arg.bpy)
    motion=work/'motion'
    form=work/'form'
    specs=load(here/'split.json')['splits']
    specs['transfer']=load(here/'transfer.json')
    def measurement(name):
        src='Data/'+name
        raw=content(src)
        if sha(raw)!=sums[name]:raise ValueError('Measurement changed. '+name)
        json.loads(raw)
        dest=work/name
        if capture:
            same(load(dest),json.loads(raw),name,2e-6)
            return
        dest.parent.mkdir(parents=True,exist_ok=True)
        with dest.open('xb') as f:f.write(raw)
    def stage(tag):
        s=specs[tag]
        for who in s['bodies']:
            for pose in s['poses']:
                for key in ('inputs','truth'):
                    measurement(f'motion/{tag}/{key}/{who}--{pose}.json')
    def run(tool,*args):
        cmd=([sys.executable] if tool.endswith('.py') else ['node','--import','tsx'])+[str(here/tool),*map(str,args)]
        subprocess.run(cmd,check=True,cwd=root,env=env)
    def verify(folder,lock,base,policy):
        want=load(base/lock)
        got=load(folder/lock)
        same(got['policy'],want['policy'],lock)
        same(got['summary'],want['summary'],lock)
        same(load(folder/policy),load(root/'src/construction/life'/policy),policy,1e-8)
        if (folder/'run/best_skill.md').read_bytes()!=(base/'selected.md').read_bytes():
            raise ValueError('Different skill. '+lock)
        exact=sum(want['files'][k]==got['files'][k] for k in want['files'])
        print('Reproduced',got['policy'],'· exact file matches',exact,'of',len(want['files']),flush=True)
    try:
        if not arg.check:
            if capture:capture.partition(['train','validation'],run)
            for tag in ['train','validation']:
                stage(tag)
                measurement('form/'+tag+'.json')
            run('bench.mts',motion)
            run('fit.py',motion)
            verify(motion,'freeze.json',here,'selected.json')
            run('form/optimize.py',form)
            verify(form,'locked.json',here/'form','volume.json')
        # Delay the test inputs and answer keys until after both selections.
        if capture:capture.partition(['test'],run)
        stage('test')
        stage('transfer')
        if not arg.check:
            measurement('form/test.json')
            run('evaluate.mts',motion)
            same(load(motion/'results.json'),load(here/'results.json'),'test')
            run('form/optimize.py',form,'test')
            same(load(form/'scores.json'),load(here/'form/scores.json'),'form')
        run('transfer/check.mts',motion,'test',work/'rendered-test.json')
        run('transfer/check.mts',motion,'transfer',work/'rendered-transfer.json')
        same(load(work/'rendered-transfer.json'),load(here/'transfer-results.json'),'transfer')
    finally:
        if z:z.close()
    print('Verified the live drawing measurements in all 1,792 views.')
    if not arg.check:print('Verified the two SkillOpt selections and the separate 24-body test.')
if __name__=='__main__':main()
