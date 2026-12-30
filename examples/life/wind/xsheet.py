"""Write one new scene from render.mts --levels. Use the installed
OpenToonz AI acting module for both construction and source checks."""
from pathlib import Path
from xml.etree import ElementTree as xml
import argparse
import os
import struct
import zlib
import tempfile
import json
import sys
import shutil

def camera_scale(path):
    """Add the image resolution expected by the 120 dpi Toonz camera.
    Copy all original PNG chunks and the lossless pixel stream verbatim."""
    data = path.read_bytes()
    if data[:8]!=b'\x89PNG\r\n\x1a\n' or data[12:16]!=b'IHDR':
        raise ValueError('Expected PNG input '+str(path))
    ppm=round(120/0.0254)
    chunk=b'pHYs'+struct.pack('>IIB',ppm,ppm,1)
    pos=8
    while pos<len(data):
        size=struct.unpack('>I',data[pos:pos+4])[0]
        name=data[pos+4:pos+8]
        if name==b'pHYs':
            if data[pos+4:pos+8+size]!=chunk:
                raise ValueError('Different pixel scale on '+str(path))
            return
        if name==b'IDAT':
            break
        pos+=size+12
    tag=struct.pack('>I',9)+chunk+struct.pack('>I',zlib.crc32(chunk))
    temp=None
    try:
        with tempfile.NamedTemporaryFile(dir=path.parent,delete=False) as out:
            temp=Path(out.name)
            out.write(data[:33]+tag+data[33:])
            os.fchmod(out.fileno(),path.stat().st_mode&0o777)
        os.replace(temp,path)
    finally:
        if temp:temp.unlink(missing_ok=True)

def build(root, agent, track=None, trial=False, holds=None):
    sys.path.insert(0, str(agent))
    import acting
    numbers = [5, 35, 71, 108, 145] if trial else list(range(1, 541))
    if holds is not None:
        if trial or sorted(set(holds))!=holds or not holds or holds[0]!=1 or holds[-1]>540:
            raise ValueError('Supply sorted unique exposures starting at 1.')
        numbers=[max(k for k in holds if k<=t) for t in numbers]
    columns = {k:numbers for k in ('Workshop','Clock','Ama','Light')}
    first=root/'inputs'/f'Workshop.{numbers[0]:04}.png'
    with first.open('rb') as f:
        w,h=struct.unpack('>II',f.read(24)[-8:])
    if w*9!=h*16:raise ValueError('Use a 16 by 9 camera')
    sheet = dict(version=1, width=w,height=h, fps=30,
                 frames=len(numbers), paper=[18, 21, 43, 255], columns=columns)
    path = root/'scenes'/'The First Tick.tnz'
    if path.exists():
        raise FileExistsError('Use a new project for the rendered levels.')
    if track:
        if trial:raise ValueError('Use the full performance with sound')
        to=root/'inputs'/'Clockwork.wav'
        if not to.exists():
            with track.open('rb') as f, to.open('xb') as dest:shutil.copyfileobj(f,dest)
        elif to.read_bytes()!=track.read_bytes():raise ValueError('Use the matching sound take')
        sheet['sound']='Clockwork'
    acting.validate_sources(sheet,root)
    for level in columns:
        for k in sorted(set(numbers)):
            camera_scale(root/'inputs'/f'{level}.{k:04}.png')
    acting.create(sheet,path)
    acting.validate_sources(sheet,root)
    result = acting.audit(xml.parse(path).getroot(),sheet)
    for name, obj in [('Xsheet',sheet), ('Audit',result)]:
        with (root/'extras'/f'{name}.json').open('x') as out:
            json.dump(obj,out,indent=2)
            out.write('\n')
    print(result)
    return path

if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('project',type=Path)
    p.add_argument('agent',type=Path)
    p.add_argument('--track',type=Path)
    p.add_argument('--trial',action='store_true')
    a=p.parse_args()
    build(a.project.resolve(),a.agent.resolve(),a.track,a.trial)
