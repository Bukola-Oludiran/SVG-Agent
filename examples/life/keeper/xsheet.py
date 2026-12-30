"""Make an editable OpenToonz project from the eleven full-color levels.
Each scene uses the same registered cels, timebase and stereo sound.
The third Xsheet has deliberate exposure edits to test a later retake."""
from pathlib import Path
from xml.etree import ElementTree as ET
import argparse, json, shutil, struct, sys, wave

LEVELS=('Sky','School','City','Whale','Landing','Shadows','Oru','Ama','Pip','Fish','Light')
SCENES={'Xsheet':'The Last Minute of Night','Keys':'Key poses','Holds':'Exposure edits'}
KEYS=[1,9,17,24,32,38,43,49,55,61,65,70,
      71,76,83,90,98,104,111,116,120,124,129,134,140,145,150,
      151,159,167,174,183,191,199,206,210,
      211,220,227,237,247,258,268,278,291,300,306,
      307,314,318,324,329,330,334,337,342,348,357,364,365,370,374,382,390,
      391,398,403,408,413,419,424,430,441,449,457,465,
      466,473,477,483,489,495,500,506,513,520,
      521,527,533,537,542,548,551,556,561,565,570,576,580,586,592,596,
      597,604,611,617,623,628,632,635,639,641,645,652,660,666,672,
      673,680,689,696,702,709,715,720,728,734,738,
      739,745,751,756,760,761,765,766,770,774,779,782,788,796,800,
      801,809,815,822,828,834,840,846,852,860,866,
      867,875,881,887,893,899,905,911,918,924,930,937,
      938,942,946,949,952,955,959,963,968,973,979,984,990,996,1002,
      1003,1012,1020,1028,1036,1043,1050,1057,1065,1073,1080]
# Four intentional one-frame holds, on independent levels. Keep the
# editorial stress test out of the full film and the key-pose sheet.
HOLDS=[('Pip',331,328),('Oru',543,534),('Whale',832,818),('Fish',949,945)]

def write_json(path,data):
    with path.open('x',encoding='utf-8') as stream:
        json.dump(data,stream,indent=2)
        stream.write('\n')

def sheets(w,h):
    all_rows=list(range(1,1081))
    for label in SCENES:
        numbers=all_rows if label!='Keys' else [max(k for k in KEYS if k<=t) for t in all_rows]
        columns={name:numbers.copy() for name in LEVELS}
        if label=='Holds':
            for layer,t,called in HOLDS:
                columns[layer][t-1]=called
        yield label,dict(version=1,width=w,height=h,fps=30,frames=len(numbers),paper=[18,21,43,255],
                         columns=columns,sound='Keeper',lessons=list(range(1,13)))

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
    first=root/'inputs'/'Sky.0001.png'
    with first.open('rb') as stream:w,h=struct.unpack('>II',stream.read(24)[-8:])
    if w*9!=h*16 or root.is_symlink():raise ValueError('Expected a local 16 by 9 scene')
    if (root/'scenes').exists():raise FileExistsError('Start in a new render folder')
    with wave.open(str(track)) as sound:
        if (sound.getframerate(),sound.getnframes(),sound.getnchannels(),sound.getsampwidth())!=(48000,1728000,2,2):
            raise ValueError('Use the 36 second stereo PCM mix')
    local=root/'inputs'/'Keeper.wav'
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
