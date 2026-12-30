"""Make an editable OpenToonz project from the seven full-color levels.
Each scene uses the same registered cels, timebase and stereo sound.
The third Xsheet has deliberate exposure edits to test a later retake."""
from pathlib import Path
from xml.etree import ElementTree as ET
import argparse, json, shutil, struct, sys, wave

LEVELS=('City','River','Shadows','Oru','Ama','Kingfisher','Light')
SCENES={'Xsheet':'Where the River Climbs','Keys':'Key poses','Holds':'Exposure edits'}
KEYS=[1,9,17,22,26,32,37,46,54,62,70,71,78,85,93,
      103,114,125,137,150,151,157,165,172,179,184,193,201,208,209,
      215,221,224,230,239,248,256,268,277,286,287,297,306,314,322,
      330,338,345,351,356,357,364,369,372,379,386,395,401,409,415,
      419,422,427,433,436,441,445,446,453,462,471,480,489,497,504,
      505,513,521,530,539,548,557,567,575,584,585,593,600,608,616,
      626,636,645,653,660,667,668,674,684,695,706,717,728,737,745,
      750]
# Four intentional one-frame holds, on independent levels. Keep the
# editorial stress test out of the full film and the key-pose sheet.
HOLDS=[('Kingfisher',119,118),('Oru',348,347),('River',385,384),('Ama',433,432)]

def write_json(path,data):
    with path.open('x',encoding='utf-8') as stream:
        json.dump(data,stream,indent=2)
        stream.write('\n')

def sheets(w,h):
    all_rows=list(range(1,751))
    for label in SCENES:
        numbers=all_rows if label!='Keys' else [max(k for k in KEYS if k<=t) for t in all_rows]
        columns={name:numbers.copy() for name in LEVELS}
        if label=='Holds':
            for layer,t,called in HOLDS:
                columns[layer][t-1]=called
        yield label,dict(version=1,width=w,height=h,fps=30,frames=len(numbers),paper=[18,21,43,255],
                         columns=columns,sound='Passage',lessons=list(range(1,13)))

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
    first=root/'inputs'/'City.0001.png'
    with first.open('rb') as stream:w,h=struct.unpack('>II',stream.read(24)[-8:])
    if w*9!=h*16 or root.is_symlink():raise ValueError('Expected a local 16 by 9 scene')
    if (root/'scenes').exists():raise FileExistsError('Start in a new render folder')
    with wave.open(str(track)) as sound:
        if (sound.getframerate(),sound.getnframes(),sound.getnchannels(),sound.getsampwidth())!=(48000,1200000,2,2):
            raise ValueError('Use the 25 second stereo PCM mix')
    local=root/'inputs'/'Passage.wav'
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
