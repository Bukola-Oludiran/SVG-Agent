"""Stream a Take.json to independent AVC shots and registered OpenToonz cels.
Only complete, verified sections can be reused. Frame numbers start at 1.
"""
from pathlib import Path
import argparse, concurrent.futures as cf, hashlib, json, os, subprocess as sp, tempfile
from contextlib import nullcontext

HERE=Path(__file__).resolve().parent
RATE=30
ANGLES=('river','tower','close','main','lamp','signal','shadow','glass')
# An eight-frame pickup lasts 8000 ticks at 30 kHz. The usual 1 kHz
# movie clock can trim the last packet even with a 30 kHz video track.
CLOCK=['-video_track_timescale','30000','-movie_timescale','30000']

def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()

def deliver(path, value):
    data=(json.dumps(value,sort_keys=True,indent=2)+'\n').encode()
    if path.exists():
        if path.is_symlink() or path.read_bytes()!=data:
            raise ValueError(f'Different settings at {path}. Choose a new take folder.')
    else:
        with path.open('xb') as stream:stream.write(data)

def checked(path, first, last, width):
    check=['ffprobe','-v','error','-select_streams','v:0','-show_entries',
           'stream=width,height,avg_frame_rate,codec_name,nb_frames,duration,pix_fmt','-of','json',str(path)]
    s=json.loads(sp.check_output(check))['streams'][0]
    if (s['width'],s['height'],s['codec_name'],s['pix_fmt'],s['avg_frame_rate'],int(s['nb_frames']))!=(
        width,width*9//16,'h264','yuv420p','30/1',last-first+1) or abs(float(s['duration'])*RATE-(last-first+1))>.01:
        raise ValueError(f'Clip failed verification {path} {s}')

def section(job):
    folder,tmp,angle,a,b,width,pixel,crf,compact=job
    label=f'{angle}-{a:04}-{b:04}'
    path=tmp/(label+'.mp4')
    done=tmp/(label+'.json')
    pending=tmp/(label+'.work.mp4')
    if done.exists() and path.is_file():
        if digest(path)!=json.loads(done.read_text())['sha256']:raise ValueError('Section changed '+label)
        checked(path,a,b,width)
        for t in range(a,b+1):
            row=json.loads((folder/angle/'records'/f'{t:04}.json').read_text())
            if compact:
                if (row.get('t'),row.get('view'),row.get('width'),row.get('pixel'))!=(t,angle,width,pixel):
                    raise ValueError('Different compact record '+label)
                if not row.get('layers') or any(not d.get('png') or row.get('celBytes',{}).get(k,0)<=0 for k,d in row['layers'].items()):
                    raise ValueError('Incomplete compact record '+label)
                if digest(folder/angle/'records'/f'{t:04}.json')!=json.loads(done.read_text())['records'][str(t)]:
                    raise ValueError('Compact record changed '+label)
            elif pixel:
                for part,d in row['layers'].items():
                    drawing=folder/angle/'inputs'/f'{part}.{t:04}.png'
                    if not drawing.is_file() or digest(drawing)!=d['png']:raise ValueError('Check '+str(drawing))
        print('Kept',label,flush=True)
        return path
    print('Drawing',label,flush=True)
    draw=['node','--expose-gc','--import','tsx',str(HERE/'render.mts'),str(folder),angle,*map(str,[a,b,width,pixel])]
    if compact:draw.append('index')
    encode=['ffmpeg','-nostdin','-hide_banner','-loglevel','error','-f','rawvideo','-pix_fmt','rgba',
       '-s:v',f'{width}x{width*9//16}','-framerate',str(RATE),'-i','pipe:0','-an','-filter_threads','1',
       '-vf','scale=out_color_matrix=bt709:out_range=tv,format=yuv420p,'
       'setparams=range=tv:colorspace=bt709:color_primaries=bt709:color_trc=bt709','-colorspace','bt709','-color_primaries','bt709',
       '-color_trc','bt709','-color_range','tv','-c:v','libx264','-preset','fast','-crf',str(crf),'-threads','2',
       '-g','15','-bf','2',*CLOCK,'-movflags','+faststart','-y',str(pending)]
    with (tmp/(label+'.log')).open('a') as log:
        with sp.Popen(draw,cwd=HERE,stdout=sp.PIPE,stderr=log) as job:
            with sp.Popen(encode,stdin=job.stdout,stderr=log) as writer:
                job.stdout.close()
                enc=writer.wait()
            if job.wait() or enc:raise RuntimeError('Check '+log.name)
    checked(pending,a,b,width)
    pending.replace(path)
    info=dict(first=a,last=b,sha256=digest(path))
    if compact:
        info['records']={str(t):digest(folder/angle/'records'/f'{t:04}.json') for t in range(a,b+1)}
    deliver(done,info)
    print('Verified',label,round(path.stat().st_size/1048576,2),'MiB',flush=True)
    return path

def chapter_ten():
    return json.loads((HERE.parent/'farewell'/'chapter.json').read_text())

def chapter_eleven():
    return json.loads((HERE.parent/'umbra'/'chapter.json').read_text())

def chapter_twelve():
    return json.loads((HERE.parent/'below'/'chapter.json').read_text())

def movie_title(label):
    if label.startswith('glass'):return chapter_twelve()['title']
    if label.startswith('shadow'):return chapter_eleven()['title']
    if label.startswith('signal'):return chapter_ten()['title']
    if label.startswith('lamp'):return 'The Weight of a Star'
    if label.startswith('main'):return 'The Last Passenger'
    return 'The Return Trip  |  '+label.capitalize()

def signal_limit(folder):
    take=json.loads((folder/'Take.json').read_text())
    chapter=chapter_ten()
    if take.get('performance','film')=='film':return chapter['range']['end']
    if take['performance']!='silent':raise ValueError('Unknown farewell performance')
    return chapter['pause']['last']-chapter['pause']['first']+1

def join(paths,output,tmp,label,first,last,width):
    spec=tmp/(label+'.ffconcat')
    spec.write_text('ffconcat version 1.0\n'+''.join("file '"+os.path.relpath(p,tmp).replace("'","'\\''")+"'\n" for p in paths))
    title=movie_title(label)+'  |  A Song for Six'
    part=tmp/(label+'.assembling.mp4')
    sp.run(['ffmpeg','-loglevel','error','-nostdin','-f','concat','-safe','0','-i',str(spec),'-an','-c','copy',
          *CLOCK,'-movflags','+faststart','-metadata','title='+title,'-y',str(part)],check=True)
    checked(part,first,last,width)
    sp.run(['ffmpeg','-loglevel','error','-nostdin','-xerror','-i',str(part),'-f','null','-'],check=True)
    if output.exists():
        if output.is_symlink() or digest(output)!=digest(part):raise FileExistsError(output)
        part.unlink()
    else:part.rename(output)
    print('Complete',output,flush=True)

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('root',type=Path)
    p.add_argument('--angles',nargs='+',choices=ANGLES,default=['river','tower'])
    p.add_argument('--width',type=int,default=3840)
    p.add_argument('--cels',type=int,default=1920)
    p.add_argument('--crf',type=int,default=15)
    p.add_argument('--first',type=int,default=1)
    p.add_argument('--last',type=int)
    p.add_argument('--batch',type=int,default=15)
    p.add_argument('--jobs',type=int,default=2)
    p.add_argument('--cache',type=Path)
    p.add_argument('--compact',action='store_true',help='Stream movies and record regenerable cel sizes and hashes. Keep only the final encodes unless --cache is given.')
    opts=p.parse_args()
    folder=opts.root.resolve()
    if 'main' in opts.angles and len(opts.angles)>1:p.error('Use main separately for station')
    if 'lamp' in opts.angles and len(opts.angles)>1:p.error('Use lamp separately for lantern')
    if 'glass' in opts.angles and len(opts.angles)>1:p.error('Use glass separately for below')
    if 'shadow' in opts.angles and len(opts.angles)>1:p.error('Use shadow separately for umbra')
    if 'signal' in opts.angles and len(opts.angles)>1:p.error('Use signal separately for farewell')
    opts.limit=signal_limit(folder) if opts.angles==['signal'] else 240
    if opts.angles==['glass']:opts.limit=chapter_twelve()['range']['end']
    if opts.angles==['shadow']:opts.limit=chapter_eleven()['range']['end']
    if opts.angles==['lamp']:
        take=json.loads((folder/'Take.json').read_text())
        opts.limit={'film':1440,'aisle':180,'wing':180}[take.get('performance','film')]
    if opts.angles==['main']:
        take=json.loads((folder/'Take.json').read_text())
        opts.limit={'film':1110,'turn':180,'exchange':306}[take.get('performance','film')]
    if opts.last is None:opts.last=opts.limit
    if (not 1<=opts.first<=opts.last<=opts.limit or opts.batch<1 or not 1<=opts.jobs<=16
        or not 320<=opts.width<=7680 or not 0<=opts.cels<=3840 or (opts.compact and not opts.cels)
        or opts.width%32 or opts.cels%32 or len(set(opts.angles))!=len(opts.angles)):p.error('Check sizes, angles and rows')
    if opts.compact and any((folder/angle/'inputs').exists() for angle in opts.angles):
        p.error('Use a new compact folder. Keep existing editable projects separate.')
    if opts.compact and not opts.cache:
        cache=tempfile.TemporaryDirectory(prefix='.svg-film-',dir=folder)
    else:
        cache=nullcontext(opts.cache.resolve() if opts.cache else folder/'parts')
    with cache as tmp:produce(opts,folder,Path(tmp))

def produce(opts,folder,tmp):
    take=json.loads((folder/'Take.json').read_text())
    tmp.mkdir(parents=True,exist_ok=True)
    plan=dict(take=take,width=opts.width,cel=opts.cels,crf=opts.crf)
    if opts.compact:plan['compact']=1
    deliver(tmp/'render.json',plan)
    by_angle={v:[] for v in opts.angles}
    jobs=[]
    for a in range(opts.first,opts.last+1,opts.batch):
        b=min(a+opts.batch-1,opts.last)
        for v in opts.angles:
            jobs.append((folder,tmp,v,a,b,opts.width,opts.cels,opts.crf,opts.compact))
    with cf.ThreadPoolExecutor(max_workers=opts.jobs) as workers:
        todo={workers.submit(section,j):j for j in jobs}
        try:
            for f in cf.as_completed(todo):
                by_angle[todo[f][2]].append(f.result())
        except BaseException:
            for f in todo:f.cancel()
            raise
    suffix='' if opts.first==1 and opts.last==opts.limit else f'-{opts.first:04}-{opts.last:04}'
    for angle,paths in by_angle.items():
        label=angle+suffix
        join(sorted(paths),folder/(label+'.mp4'),tmp,label,opts.first,opts.last,opts.width)
if __name__=='__main__':main()
