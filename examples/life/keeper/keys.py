"""Encode the held poses from a checked native OpenToonz PNG sequence."""
from pathlib import Path
import argparse, json
import subprocess as sp
from finish import probe,frames,hash_file
from xsheet import write_json,KEYS
def sound(src):
    return sp.check_output(['ffmpeg','-nostdin','-v','error','-xerror','-i',src,
        '-map','0:a:0','-c:a','copy','-f','hash','-hash','sha256','-']).decode().strip().split('=')[1]

def export(folder,reference,dest,report):
    if dest.exists() or report.exists():raise FileExistsError('Use a new file')
    dest.parent.mkdir(parents=True,exist_ok=True)
    temp=dest.with_suffix('.part.mp4')
    sp.run(['ffmpeg','-nostdin','-n','-v','error','-xerror','-threads','2','-filter_threads','2',
        '-framerate','30','-start_number','1','-i',folder/'frame.%04d.png',
        '-i',reference,'-map','0:v:0','-map','1:a:0','-c:a','copy',
        '-vf','scale=1920:1080:out_color_matrix=bt709:out_range=tv:flags=lanczos+accurate_rnd+full_chroma_int,format=yuv420p,setsar=1',
        '-c:v','libx264','-threads','3','-preset','medium','-tune','animation','-crf','15',
        '-profile:v','high','-level:v','4.1','-pix_fmt','yuv420p','-bf','2','-g','30','-refs','3',
        '-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-movflags','+faststart',
        '-movie_timescale','30000','-video_track_timescale','30000','-metadata','title=The Last Minute of Night | Key poses',
        '-metadata',f'comment={len(KEYS)} held poses from the OpenToonz Xsheet. Original clockwork effects.',temp],check=True)
    v,a=probe(temp)
    assert (v['width'],v['height'],v['avg_frame_rate'])==(1920,1080,'30/1')
    assert all(float(s['duration'])==36 for s in (v,a))
    assert sound(reference)==sound(temp)
    checks=frames(['-i',temp])
    assert len(checks)==1080
    for i in (1,71,211,366,444,566,636,850,949,1080):
        assert frames(['-ss',str((i-1)/30),'-i',temp,'-frames:v','1'])==[checks[i-1]]
    temp.rename(dest)
    data=dict(name=dest.name,source='Key poses.tnz',heldFrames=KEYS,drawings=len(KEYS),decoded=len(checks),
              sameSound=True,duration=36,sha256=hash_file(dest))
    write_json(report,data)
    print(len(KEYS),'poses.',len(checks),'movie frames.')
if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    for label in ['directory','master','movie','report']:p.add_argument(label,type=Path)
    args=p.parse_args()
    export(args.directory,args.master,args.movie,args.report)
