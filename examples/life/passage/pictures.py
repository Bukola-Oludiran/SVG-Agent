"""Create viewer thumbnails from the checked, full-size gallery."""
from pathlib import Path
import argparse,subprocess as sp

def export(source,target,w):
    sp.run(['ffmpeg','-nostdin','-v','error','-n','-i',source,'-vf',f'scale={w}:-2:flags=lanczos,format=yuvj444p',
            '-frames:v','1','-q:v','2',target],check=True)

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('directory',type=Path)
    root=p.parse_args().directory
    dest=root/'Thumbnails'
    dest.mkdir()
    for n in (32,93,179,221,326,409,489,560,645,714):
        image,=(root/'Selected frames').glob(f'{n:04} *.png')
        export(image,dest/f'{n}.jpg',352)
        if n==409:export(image,root/'Cover.jpg',1920)
