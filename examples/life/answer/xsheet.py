"""Make an editable OpenToonz project from the six full-color levels.
Each scene uses the same registered cels, timebase and stereo sound.
The third Xsheet has deliberate exposure edits to test a later retake."""
from pathlib import Path
from xml.etree import ElementTree as ET
import argparse, json, shutil, struct, sys, wave

LEVELS=('District','Clock','Ama','Oru','Hourbird','Light')
SCENES={'Xsheet':'On the Sixth Stroke','Keys':'Key poses','Holds':'Exposure edits'}
KEYS=[1,16,24,31,40,54,55,72,81,90,97,105,114,115,127,143,149,156,165,174,
      175,185,193,203,214,222,236,249,251,266,277,288,296,303,311,
      312,320,337,346,353,354,360,369,377,387,390,402,414,425,440,451,
      452,463,477,490,502,510,518,526,535,543,554,565,578,592,600]
# Three holds inside the planned timing and camera changes. A fourth
# one outside them checks the behavior on either side of the revision.
HOLDS=[('Oru',164,163),('Light',178,177),('Clock',355,354),('Ama',470,469)]

def write_json(path,data):
    with path.open('x',encoding='utf-8') as stream:
        json.dump(data,stream,indent=2)
        stream.write('\n')

def sheets(w,h):
    all_rows=list(range(1,601))
    for label in SCENES:
        numbers=all_rows if label!='Keys' else [max(k for k in KEYS if k<=t) for t in all_rows]
        columns={name:numbers.copy() for name in LEVELS}
        if label=='Holds':
            for layer,t,called in HOLDS:
                columns[layer][t-1]=called
        yield label,dict(version=1,width=w,height=h,fps=30,frames=len(numbers),paper=[18,21,43,255],
                         columns=columns,sound='Chimes',lessons=list(range(1,13)))

def readback(root,acting):
    results={}
    for label,filename in SCENES.items():
        path=root/'scenes'/(filename+'.tnz')
        sheet=json.loads((root/'extras'/(label+'.json')).read_text())
        acting.validate_sources(sheet,root)
        results[label]=acting.audit(ET.parse(path).getroot(),sheet)
    return results

def build(root,agent,track):
    sys.path.insert(0,str(agent))
    import acting
    first=root/'inputs'/'District.0001.png'
    with first.open('rb') as stream:w,h=struct.unpack('>II',stream.read(24)[-8:])
    if w*9!=h*16 or root.is_symlink():raise ValueError('Expected a local 16 by 9 scene')
    if (root/'scenes').exists():raise FileExistsError('Start in a new render folder')
    with wave.open(str(track)) as sound:
        if (sound.getframerate(),sound.getnframes(),sound.getnchannels(),sound.getsampwidth())!=(48000,960000,2,2):
            raise ValueError('Use the 20 second stereo PCM mix')
    local=root/'inputs'/'Chimes.wav'
    if not local.exists():
        with track.open('rb') as src,local.open('xb') as dst:shutil.copyfileobj(src,dst)
    elif local.is_symlink() or track.read_bytes()!=local.read_bytes():
        raise ValueError('Different sound')
    clock=list(sheets(w,h))
    for name,sheet in clock:
        acting.validate_sources(sheet,root)
        acting.audit(ET.fromstring(acting.scene_text(sheet)),sheet)
    for name,sheet in clock:
        acting.create(sheet,root/'scenes'/(SCENES[name]+'.tnz'))
        write_json(root/'extras'/(name+'.json'),sheet)
    report=readback(root,acting)
    write_json(root/'extras'/'Audit.json',report)
    print(len(report),'scenes,',len(KEYS),'key poses,',len(HOLDS),'exposure edits,',w,'x',h)

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    for item in ['root','agent','track']:parser.add_argument(item,type=Path)
    args=parser.parse_args()
    build(args.root.resolve(),args.agent.resolve(),args.track.resolve())
