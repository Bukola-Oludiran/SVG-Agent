"""Redraw four independent transparent OpenToonz levels from the scene.
Use --key-poses for a held timing study. Omit it for all 540 drawings.
Pass --match Evidence/Frames.jsonl.gz to verify the original vector take.
"""
from pathlib import Path
import subprocess as sp
import json
import argparse
import gzip

from xsheet import build
here=Path(__file__).resolve().parent
KEYS=(1,14,25,37,48,55,69,82,96,104,109,123,131,142,151,169,179,196,205,211,223,232,
      240,248,260,268,275,283,290,305,314,320,327,334,342,353,364,378,383,389,395,405,418,439,458,473,501,525,540)
def levels(root, agent, width, key_poses=False, audio=False, reference=None, resume=False, indexed=False):
    if not 320<=width<=3840 or width%32:
        raise ValueError('Choose an even 16 by 9 resolution. The width must be a multiple of 32.')
    keys=list(KEYS if key_poses else range(1,541))
    root=root.resolve()
    root.mkdir(parents=True,exist_ok=resume)
    project=root/'OpenToonz'
    inputs=project/'inputs'
    info=root/'levels.json'
    options=dict(width=width,marks=keys,frames=540,fps=30,sound=audio)
    if indexed:options['palette']='preview.json'
    if info.exists():
        if json.loads(info.read_text())!=options:raise ValueError('Take or width changed. Use a new folder.')
    else:
        if list(root.iterdir()):raise ValueError('Use a new or empty folder.')
        with info.open('x') as f:json.dump(options,f,indent=2)
    if (project/'scenes'/'The First Tick.tnz').exists():raise FileExistsError('This scene is complete.')
    original=None
    if reference:
        with gzip.open(reference,'rt') as f:original={q['frame']:q['digest'] for q in map(json.loads,f)}
        if len(original)!=540:raise ValueError('Use the original 540 frame record.')
    agent=agent.resolve()
    if not (agent/'acting.py').is_file():raise FileNotFoundError('Supply the directory containing acting.py')
    def report(t):
        p=root/'Records'/f'{t:04}.json'
        if not p.exists():return False
        data=json.loads(p.read_text())
        if data['level']!=width or data['frame']!=t:raise RuntimeError(f'Unexpected record at {t}')
        if original and data['digest']!=original[t]:raise RuntimeError(f'Vector mismatch at {t}')
        return all((inputs/f'{name}.{t:04}.png').is_file() for name in ['Workshop','Clock','Ama','Light'])
    todo=[i for i in keys if not report(i)]
    for start in range(0,len(todo),18):
        batch=todo[start:start+18]
        sp.run(['node','--expose-gc','--import','tsx',here/'render.mts',root,'film',
               str(batch[0]),str(batch[-1]),'3840',str(width),'1','--levels-only',
               '--pick='+','.join(map(str,batch)),*(['--indexed'] if indexed else [])],cwd=here,check=True)
        for k in batch:
            if not report(k):raise RuntimeError(f'Missing layer at frame {k}')
    track=None
    if audio:
        from foley import render
        plan=sp.check_output(['node','--import','tsx',here/'sound.mts'],cwd=here)
        track=inputs/'Clockwork.wav'
        if not track.exists():
            temporary=inputs/'Clockwork.part.wav'
            render(json.loads(plan),temporary)
            temporary.rename(track)
    path=build(project,agent,track,holds=keys if key_poses else None)
    print('Verified',len(keys),'original exposures' if original else 'exposures','in each of four levels at',width)
    return path

if __name__=='__main__':
    c=argparse.ArgumentParser(description=__doc__)
    c.add_argument('folder',type=Path)
    c.add_argument('agent',type=Path, help='Directory containing the OpenToonz AI acting module')
    c.add_argument('--width',type=int,default=1920)
    c.add_argument('--key-poses',action='store_true')
    c.add_argument('--sound',action='store_true')
    c.add_argument('--indexed',action='store_true',help='Use the smaller 256-color palette per level for editing proxies.')
    c.add_argument('--match',type=Path)
    c.add_argument('--resume',action='store_true')
    a=c.parse_args()
    print(levels(a.folder,a.agent,a.width,a.key_poses,a.sound,a.match,a.resume,a.indexed))
