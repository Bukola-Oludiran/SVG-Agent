"""Render eight chapter thumbnails from the finished film at exact exposure times."""
from pathlib import Path
import subprocess as sp
import sys

def thumbnails(clip, target):
    target.mkdir(parents=True,exist_ok=True)
    for t in (25,60,104,179,211,334,386,439):
        out=target/f'{t:03}.jpg'
        sp.run(['ffmpeg','-nostdin','-v','error','-xerror','-n','-threads','2',
            '-ss',str((t-1)/30),'-i',clip,'-frames:v','1','-vf',
            'scale=384:216:in_color_matrix=bt709:out_color_matrix=bt601:flags=lanczos,format=yuvj444p',
            '-q:v','2',out],check=True)

if __name__=='__main__':
    thumbnails(Path(sys.argv[1]), Path(sys.argv[2]))
