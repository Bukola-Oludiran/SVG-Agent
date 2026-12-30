"""Build the detailed silent picture in independent 30 fps sections.
Use --levels 1920 to generate HD cels. Use a fresh directory or --resume.
The sound script uses the same exposure clock. Mux it with finish.py.
"""
from pathlib import Path
import subprocess as sp
import argparse
import shutil
import json
import hashlib

here=Path(__file__).resolve().parent
cuts=(1,37,151,196,275,364,395,473,541)
rate=30
def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()

def segments(shot, start, stop, batch=18):
    for a,z in zip(cuts,cuts[1:]):
        b=z-1
        for i in range(max(start,a), min(b,stop)+1, batch):
            yield (shot, i, min(i+batch-1,stop,b))

def encode(width,crf):
    level={3840:'5.1',1920:'4.1',1280:'3.2'}[width]
    return ['-c:v','libx264','-crf',str(crf),'-threads','2','-preset','veryfast',
        '-profile:v','high','-level:v',level,'-pix_fmt','yuv420p','-refs','3','-bf','2',
        '-g','30','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709',
        '-movflags','+faststart','-video_track_timescale','30000','-movie_timescale','30000','-metadata','title=The First Tick | A Song for Six']

def check(path,width,count):
    r=json.loads(sp.check_output(['ffprobe','-v','error','-count_frames','-show_streams','-of','json',path]))
    q=r['streams'][0]
    if (len(r['streams'])!=1 or q['codec_name']!='h264' or q['pix_fmt']!='yuv420p'
        or q['width']!=width or q['height']*16!=width*9 or q['r_frame_rate']!='30/1'
        or int(q['nb_read_frames'])!=count or abs(float(q['duration'])-count/rate)>.00001):
        raise RuntimeError('The decoded clip differs from the shot. '+str(path))

def ffmpeg():
    return ['ffmpeg','-nostdin','-v','error','-xerror','-n','-threads','2','-filter_threads','2']

def clip(folder, seg, width, levels, crf=15, slow=False):
    shot,start,stop=seg
    name=f'{shot}-{start:04}-{stop:04}'+('-slow' if slow else '')
    count=(stop-start+1)*(2 if slow else 1)
    path=folder/'cache'/(name+'.mp4')
    if path.exists():
        check(path,width,count)
        return path
    tmp=path.with_name(name+'.part.mp4')
    if tmp.exists():
        # Retain an interrupted section until the new one decodes.
        tmp.rename(tmp.with_suffix('.'+sha(tmp)[:12]+'.interrupted'))
    args=['node','--expose-gc','--import','tsx',here/'render.mts',folder,shot,str(start),str(stop),
          str(width),str(levels),str(2 if slow else 1)]
    stream=ffmpeg()+['-f','rawvideo','-pix_fmt','rgba','-s:v',f'{width}x{width*9//16}','-framerate','30','-i','pipe:0','-an',
        '-vf','scale=out_color_matrix=bt709:out_range=tv:flags=accurate_rnd+full_chroma_int,format=yuv420p,setsar=1']
    with sp.Popen(args,cwd=here,stdout=sp.PIPE) as drawings:
        try:
            sp.run(stream+encode(width,crf)+[tmp],check=True,stdin=drawings.stdout)
        finally:
            drawings.stdout.close()
        if drawings.wait():
            raise RuntimeError('Drawing failed. Check the last frame number.')
    check(tmp,width,count)
    tmp.rename(path)
    return path

def assemble(folder,files,out,width,count):
    """Remux only checked segments. Reject any skipped or repeated PTS."""
    if out.exists():
        raise FileExistsError(out)
    listing=folder/'cache'/(out.stem+'.txt')
    if any(p.parent!=listing.parent for p in files):
        raise ValueError('Use local cached segments.')
    listing.write_text(''.join("file '"+p.name+"'\n" for p in files))
    tmp=folder/'cache'/(out.stem+'.clock.mp4')
    if tmp.exists():
        tmp.rename(tmp.with_suffix('.'+sha(tmp)[:12]+'.interrupted'))
    # All sources use 30,000 ticks and at most two B frames. Even a
    # one-frame segment must leave the same lead for decoder reordering.
    # Preserve the presentation time of every complete drawing.
    sp.run(ffmpeg()+['-f','concat','-safe','1','-i',listing,'-map','0:v','-c:v','copy','-bsf:v','setts=pts=PTS:dts=(N-2)*1000:duration=1000',
                     '-movflags','+faststart','-movie_timescale','30000','-video_track_timescale','30000',
                     '-metadata','title=The First Tick | A Song for Six',tmp],check=True)
    check(tmp,width,count)
    times=sp.check_output(['ffprobe','-v','error','-select_streams','v:0','-show_entries',
        'packet=pts','-of','csv=p=0',tmp]).decode().strip().splitlines()
    if sorted(map(int,times))!=list(range(0,1000*count,1000)):
        raise RuntimeError('Discontinuous presentation times. Check the selected clips.')
    sp.run(ffmpeg()+['-i',tmp,'-f','null','-'],check=True)
    tmp.rename(out)

def render(root, width, shot, start, stop, levels, slow, resume):
    if not 1<=start<=stop<=540 or (slow and (stop==540 or levels)) or (levels%32 or not 0<=levels<=3840):
        raise ValueError('Use frames 1 to 540. Use a multiple of 32 for the level width. At half speed, stop by 539 and omit --levels.')
    if shot=='hands' and not 190<=start<=stop<=403:raise ValueError('Use the socket camera between 190 and 403.')
    for cmd in ('node','ffmpeg','ffprobe'):
        if not shutil.which(cmd):raise RuntimeError('Missing executable '+cmd)
    folder=root.resolve()
    folder.mkdir(parents=True,exist_ok=resume)
    settings=folder/'render.json'
    info={'width':width,'shot':shot,'start':start,'stop':stop,'levels':levels,'slow':slow}
    if settings.exists():
        if json.loads(settings.read_text())!=info:
            raise ValueError('Different take. Choose a new folder.')
    else:
        if list(folder.iterdir()):raise ValueError('Use an empty location.')
        settings.write_text(json.dumps(info,indent=2)+'\n')
    (folder/'cache').mkdir(exist_ok=True)
    clips=[clip(folder,s,width,levels,crf=15 if width==3840 else 16,slow=slow) for s in segments(shot,start,stop)]
    movie=folder/'The First Tick.mp4'
    assemble(folder,clips,movie,width,(stop-start+1)*(2 if slow else 1))
    print('Verified',movie)
    return movie

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('folder',type=Path)
    p.add_argument('--width',type=int,choices=(1280,1920,3840),default=3840)
    p.add_argument('--shot',choices=('film','wide','hands'),default='film')
    p.add_argument('--first',type=int,default=1)
    p.add_argument('--last',type=int,default=540)
    p.add_argument('--slow',action='store_true')
    p.add_argument('--levels',type=int,default=0)
    p.add_argument('--resume',action='store_true')
    a=p.parse_args()
    render(a.folder,a.width,a.shot,a.first,a.last,a.levels,a.slow,a.resume)
