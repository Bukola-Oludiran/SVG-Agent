"""Draw either the original or the affected sections of a retake.
Call this script with a new version folder. Render sizes must match
when using a parent. Use --resume only with the same source and take.
"""
from pathlib import Path
import subprocess as sp
import concurrent.futures as cf
import argparse
import shutil
import hashlib
import json
import sys
import os

here = Path(__file__).resolve().parent
title = 'The Last Minute of Night | A Song for Six'
rate = 30

def sha(path):
    with path.open('rb') as f:
        return hashlib.file_digest(f,'sha256').hexdigest()

def package(folder, name, value):
    data = json.dumps(value, indent=2, sort_keys=True)+'\n'
    file = folder/name
    if file.exists():
        if file.read_text() != data:
            raise RuntimeError(f'Different settings in {file}. Use a new directory.')
    else:
        with file.open('x') as dest:
            dest.write(data)

def decide(variant, parent=None):
    if variant not in ('main','alternate'):
        variant = str(Path(variant).resolve())
    p = ['node','--import','tsx',here/'plan.mts',variant]
    if parent:
        p.append(parent/'Take.json')
    return json.loads(sp.check_output(p,cwd=here))

def check(path,width,count):
    streams = json.loads(sp.check_output(['ffprobe','-v','error','-count_frames','-show_streams','-of','json',path]))['streams']
    v = streams[0]
    if (len(streams)!=1 or v['codec_name']!='h264' or v['pix_fmt']!='yuv420p'
        or v['width']!=width or v['height']*16!=width*9 or v['r_frame_rate']!='30/1'
        or int(v['nb_read_frames'])!=count or abs(float(v['duration'])-count/rate)>.00001):
        raise RuntimeError('Incorrect decoded clip '+str(path))

def common():
    return ['ffmpeg','-nostdin','-hide_banner','-v','error','-xerror','-n','-threads','2','-filter_threads','2']

def encode(width):
    level = {3840:'5.1',1920:'4.1',1280:'3.2'}[width]
    return ['-c:v','libx264','-crf','13','-threads','2','-preset','veryfast','-tune','animation',
        '-profile:v','high','-level:v',level,'-pix_fmt','yuv420p','-refs','3','-bf','2','-g','30',
        '-maxrate','78M' if width==3840 else '19M','-bufsize','78M' if width==3840 else '19M',
        '-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709',
        '-movflags','+faststart','-video_track_timescale','30000','-movie_timescale','30000','-metadata','title='+title]

def plan(spans,base):
    for span in spans:
        for start in range(span['first'],span['last']+1,18):
            yield start,min(start+17,span['last']),span['level'] if base else 'all'

def clip(folder,base,job,width,pixel):
    a,b,scope = job
    name = f'{a:04}-{b:04}'
    path = folder/'cache'/(name+'.mp4')
    if scope=='none':
        source = base/'cache'/path.name
        if not source.is_file():
            raise ValueError('The previous section is unavailable. Rebuild the base take.')
        if not path.exists():
            shutil.copyfile(source,path)
        if sha(source)!=sha(path):
            raise RuntimeError('Protected section changed '+name)
        return path
    if path.exists():
        check(path,width,b+1-a)
        return path
    tmp = path.with_name(name+f'.{os.getpid()}.part.mp4')
    args = ['node','--expose-gc','--import','tsx',here/'render.mts',folder,str(a),str(b),str(width),str(pixel)]
    if base:
        args.append(base)
    stream = common()+['-f','rawvideo','-pix_fmt','rgba','-s:v',f'{width}x{width*9//16}',
        '-framerate','30','-i','pipe:0','-an',
        '-vf','scale=out_color_matrix=bt709:out_range=tv:flags=accurate_rnd+full_chroma_int,format=yuv420p,setsar=1']
    with (folder/'log'/(name+'.txt')).open('a') as log:
        with sp.Popen(args,cwd=here,stdout=sp.PIPE,stderr=log) as drawings:
            try:
                sp.run(stream+encode(width)+[tmp],check=True,stdin=drawings.stdout,stderr=log)
            finally:
                drawings.stdout.close()
            if drawings.wait():
                raise RuntimeError('Drawing failed. Check log/'+name+'.txt')
    check(tmp,width,b+1-a)
    tmp.rename(path)
    print(name,scope,'checked',flush=True)
    return path

def assemble(folder,files,width):
    target=folder/'Picture.mp4'
    if target.exists():
        check(target,width,1080)
        return
    listing=folder/'cache'/'order.txt'
    if any(p.parent!=listing.parent for p in files):
        raise ValueError('Keep all segments in this folder')
    listing.write_text(''.join("file '"+p.name+"'\n" for p in files))
    tmp=folder/'cache'/f'picture.{os.getpid()}.mp4'
    # Use two frames of decode lead for every segment including short
    # tails. The stream clock is thirty thousand ticks per second.
    sp.run(common()+['-f','concat','-safe','1','-i',listing,'-map','0:v','-c:v','copy',
        '-bsf:v','setts=pts=PTS:dts=(N-2)*1000:duration=1000','-movflags','+faststart',
        '-movie_timescale','30000','-video_track_timescale','30000','-metadata','title='+title,tmp],check=True)
    check(tmp,width,1080)
    stamps=sp.check_output(['ffprobe','-v','error','-select_streams','v:0','-show_entries',
        'packet=pts','-of','csv=p=0',tmp]).decode().strip().splitlines()
    if sorted(map(int,stamps))!=list(range(0,1080000,1000)):
        raise RuntimeError('The frame clock has a gap')
    sp.run(common()+['-i',tmp,'-f','null','-'],check=True)
    tmp.rename(target)
    print('1080 decoded frames',target,flush=True)

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('root',type=Path)
    p.add_argument('--base',type=Path)
    p.add_argument('--take',default='main',help='main, alternate or JSON path')
    p.add_argument('--jobs',type=int,choices=range(1,9),default=2)
    p.add_argument('--width',type=int,choices=[3840,1920,1280],default=3840)
    p.add_argument('--levels',type=int,default=1920)
    p.add_argument('--resume',action='store_true')
    args=p.parse_args()
    folder=args.root.resolve()
    base=args.base.resolve() if args.base else None
    if base and (base==folder or base in folder.parents or folder in base.parents):
        p.error('Keep takes in independent directories')
    if args.levels%32 or not 0<=args.levels<=3840:
        p.error('Use a multiple of 32 for level width, or zero to make a film only')
    settings=dict(width=args.width,pixel=args.levels,fps=rate,rows=1080)
    if base:
        if settings!=json.loads((base/'Settings.json').read_text()) or not (base/'Picture.mp4').exists():
            p.error('Match the settings of a finished parent')
        if (base/'Parent.json').exists():
            p.error('Base this revision on the original complete take')
    direction=decide(args.take,base)
    folder.mkdir(parents=True,exist_ok=args.resume)
    if args.resume and (folder/'Parent.json').exists()!=bool(base):
        p.error('Use the original parent settings')
    for name in ('cache','log'):
        (folder/name).mkdir(exist_ok=True)
    package(folder,'Settings.json',settings)
    package(folder,'Take.json',direction['chosen'])
    if base:
        package(folder,'Parent.json',dict(parent=sha(base/'Picture.mp4'),revision=direction))
    jobs=list(plan(direction['spans'],base))
    if sum(b-a+1 for a,b,k in jobs if k!='none')!=(direction['rows'] if base else 1080):
        raise RuntimeError('Bad cut list')
    with cf.ThreadPoolExecutor(max_workers=args.jobs) as pool:
        running=[pool.submit(clip,folder,base,job,args.width,args.levels) for job in jobs]
        try:
            for task in cf.as_completed(running):
                task.result()
        except BaseException:
            for task in running:
                task.cancel()
            raise
    results=[task.result() for task in running]
    package(folder,'Segments.json',[dict(first=a,last=b,scope=scope,sha256=sha(file))
        for (a,b,scope),file in zip(jobs,results,strict=True)])
    assemble(folder,results,args.width)
if __name__=='__main__':
    sys.exit(main())
