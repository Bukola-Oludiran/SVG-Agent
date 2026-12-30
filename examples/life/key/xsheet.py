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
    with tempfile.NamedTemporaryFile(dir=path.parent,delete=False) as out:
        out.write(data[:33]+tag+data[33:])
        os.fchmod(out.fileno(),path.stat().st_mode&0o777)
    os.replace(out.name,path)

def build(root, agent, trial=False):
    sys.path.insert(0, str(agent))
    import acting
    numbers = [1, 82, 142, 168, 240] if trial else list(range(1, 241))
    columns = {k:numbers for k in ('Tower', 'Oru', 'Ama', 'Grip', 'Light')}
    sheet = dict(version=1, width=1920, height=1080, fps=30,
                 frames=len(numbers), paper=[18, 21, 43, 255], columns=columns)
    path = root/'scenes'/'The Last Key.tnz'
    if path.exists():
        raise FileExistsError('Use a new project for the rendered levels.')
    acting.validate_sources(sheet,root)
    for level in columns:
        for k in numbers:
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
    p.add_argument('--trial',action='store_true')
    a=p.parse_args()
    build(a.project.resolve(),a.agent.resolve(),a.trial)
