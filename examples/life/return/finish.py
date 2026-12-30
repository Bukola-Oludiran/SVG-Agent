"""Make HD players, a synchronized two-camera file and an optional cut.
The two cameras occupy the upper and lower half of the same video frame.
All frame indices in the edit decision list are one-based and inclusive.
"""
from pathlib import Path
import argparse,json,subprocess as sp,shutil
from movie import checked,digest

HERE=Path(__file__).resolve().parent
EDL=json.loads((HERE/'Edit.json').read_bytes())

def encode(out,inputs,filters,label,width=1920,quality=16,stack=False):
    tmp=out.with_suffix('.draft.mp4')
    if out.exists():
        if stack:check_pair(out)
        else:checked(out,1,240,width)
        return
    opts=['ffmpeg','-nostdin','-hide_banner','-loglevel','error','-filter_complex_threads','1']
    for src in inputs:opts+=['-threads','1','-i',str(src)]
    opts+=['-filter_complex',filters,'-map','[picture]','-an','-r','30','-fps_mode','cfr','-c:v','libx264',
      '-crf',str(quality),'-preset','fast','-threads','3','-g','15','-bf','2','-pix_fmt','yuv420p',
      '-colorspace','bt709','-color_trc','bt709','-color_primaries','bt709','-color_range','tv',
      '-video_track_timescale','30000','-movflags','+faststart','-metadata','title=The Return Trip | '+label,'-y',str(tmp)]
    sp.run(opts,check=True)
    if stack:check_pair(tmp)
    else:checked(tmp,1,240,width)
    tmp.rename(out)
    print(out.name,out.stat().st_size,flush=True)

def check_pair(file):
    s=json.loads(sp.check_output(['ffprobe','-v','error','-show_streams','-of','json',str(file)]))['streams']
    if len(s)!=1 or (s[0]['width'],s[0]['height'],s[0]['avg_frame_rate'],int(s[0]['nb_frames']))!=(1920,2160,'30/1',240):
        raise RuntimeError('Check paired video '+str(file))

def copy(src,dest):
    if not dest.exists():
        with src.open('rb') as i,dest.open('xb') as o:shutil.copyfileobj(i,o)
    if digest(src)!=digest(dest):raise ValueError('Different output '+str(dest))

def rows(base):
    result={}
    for angle in ['river','tower']:
        q=[json.loads((base/angle/'records'/f'{n:04}.json').read_bytes()) for n in range(1,241)]
        if any((r['t'],r['view'],r['quality'],r['pass'])!=(n,angle,'detailed','color') for n,r in enumerate(q,1)):
            raise ValueError('Missing detailed drawing')
        if len({r['rgba'] for r in q})!=240:raise ValueError('Unexpected held image')
        result[angle]=q
    for a,b in zip(result['river'],result['tower']):
        if a['world']!=b['world'] or a['take']!=b['take']:raise ValueError('Different performances')
    return result

scale='scale=w=1920:h=1080:flags=lanczos+accurate_rnd,setsar=1'
def companion(folder,output,actor='oru'):
    src=[folder/(v+'.mp4') for v in ('river','tower')]
    q=rows(folder)
    width=q['river'][0]['width']
    if not all(r['take']==dict(carrier=actor,delay=0)for r in q['river']):raise ValueError('Different take')
    for p in src:checked(p,1,240,width)
    if actor=='oru':
        for view,p in zip(('River','Tower'),src):
            copy(p,output/(view+' 4K.mp4'))
            encode(output/(view+'.mp4'),[p],'[0:v]'+scale+'[picture]',view)
    paired=output/('Both angles.mp4' if actor=='oru' else 'Studio/Ama.mp4')
    encode(paired,src,'[0:v]'+scale+'[r];[1:v]'+scale+'[t];[r][t]vstack=inputs=2[picture]',
       'Two angles | '+actor.capitalize(),stack=True)

def edit(folder,output):
    if [i for q in EDL for i in range(q['first'],q['last']+1)]!=list(range(1,241)):
        raise ValueError('A cut changed the clock')
    clips=[]
    q=rows(folder)
    graph=[]
    for j,shot in enumerate(EDL):
        first,last,view=map(shot.get,['first','last','view'])
        if view=='close':
            file=folder/f'close-{first:04}-{last:04}.mp4'
            checked(file,first,last,3840)
            for n in range(first,last+1):
                record=json.loads((folder/'close'/'records'/f'{n:04}.json').read_bytes())
                if record['world']!=q['river'][n-1]['world']:raise ValueError('Pick-up changed the action')
            a,b=0,last-first+1
        else:
            file=folder/(view+'.mp4')
            a,b=first-1,last
        clips.append(file)
        graph.append(f'[{j}:v]trim=start_frame={a}:end_frame={b},setpts=PTS-STARTPTS,setsar=1[v{j}]')
    count=len(EDL)
    graph.append(''.join(f'[v{j}]'for j in range(count))+f'concat=n={count}:v=1:a=0[picture]')
    movie=output/'The Return Trip 4K.mp4'
    encode(movie,clips,';'.join(graph),'Director cut',3840,14)
    encode(output/'The Return Trip.mp4',[movie],'[0:v]'+scale+'[picture]','Director cut')
    copy(HERE/'Edit.json',output/'Studio/Edit.json')

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('component',choices=('main','alt','edit'))
    p.add_argument('take',type=Path)
    p.add_argument('output',type=Path)
    a=p.parse_args()
    root=a.output.resolve()
    (root/'Studio').mkdir(parents=True,exist_ok=True)
    if a.component=='edit':edit(a.take.resolve(),root)
    else:companion(a.take.resolve(),root,'ama'if a.component=='alt'else'oru')

if __name__=='__main__':main()
