"""Render all three quarter-turns in one continuous 14-second shot.
The movement advances by half a film frame. Rebuild the original mechanical
effects on the new clock, with independent pitches for the metal parts.
Run from the checkout or source kit with the same tools as the main film.
"""
import argparse
import gzip
import json
from pathlib import Path
import subprocess as sp
from tempfile import TemporaryDirectory
from finish import frames, hash_file, probe
from foley import render as sound

here=Path(__file__).resolve().parent
start=194
count=420
rate=30
clock=lambda n:start+(n-1)/2
node=['node','--expose-gc','--import','tsx']
def plan():
    original=json.loads(sp.check_output([*node,'sound.mts'],cwd=here))
    beats=[]
    for e in original['events']:
        frame=(e['frame']-start)*2+1
        if not 1<=frame<count+1:continue
        # Keep resonant strikes at their natural pitch. Let slow slides
        # and wind friction last as long as the new contact intervals.
        gain={'strike':.51,'unfold':.36,'cloth':.77,'tooth':1.04}.get(e['kind'],1.)
        beats.append(dict(e,frame=frame,seconds=e['seconds']*2,gain=e['gain']*gain))
    assert len([e for e in beats if e['kind']=='tooth'])==18
    return dict(original,frames=count,rate=rate,events=beats)
def draw(dest,audio,records,w):
    command=['ffmpeg','-v','error','-nostdin','-xerror','-n','-threads','2','-filter_threads','1',
        '-f','rawvideo','-pixel_format','rgba','-s:v',f'{w}x{w*9//16}','-framerate',str(rate),
        '-i','pipe:0','-i',audio,'-map','0:v','-map','1:a',
        '-vf','scale=out_color_matrix=bt709:out_range=tv:flags=accurate_rnd+full_chroma_int,format=yuv420p,setsar=1',
        '-c:v','libx264','-threads','3','-preset','medium','-tune','animation','-profile:v','high',
        '-level:v','4.1','-refs','4','-bf','2','-crf','15','-g','30','-maxrate','14M','-bufsize','18M',
        '-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709',
        '-c:a','aac','-b:a','256k','-ar','48000','-ac','2','-movflags','+faststart',
        '-movie_timescale','30000','-video_track_timescale','30000',
        '-metadata','title=Three Turns | A Song for Six',
        '-metadata','comment=Ama winds the clock. A continuous close-up at half speed.',dest]
    with sp.Popen(command,stdin=sp.PIPE) as encoder:
        try:
            for i in range(1,count+1,21):
                j=min(i+20,count)
                run=sp.run([*node,'close-up.mts',str(w),f'{clock(i)}..{clock(j)}'],
                             cwd=here,stdout=encoder.stdin,stderr=sp.PIPE)
                if run.returncode:
                    raise RuntimeError(run.stderr.decode()[-1200:])
                rows=[json.loads(data) for data in run.stderr.splitlines() if data.startswith(b'{"t":')]
                assert [r['t'] for r in rows]==[clock(k) for k in range(i,j+1)]
                assert all(r['quality']=='detailed' and r['pass']=='color' and
                      r['left'][0]<-.04 and r['right'][0]<-.04 and
                      all(.08<x<.88 and .05<y<.93 for x,y in r['pads']+[r['slot'],r['bow']]) for r in rows)
                records.extend(rows)
                print('Drawn',j,'of',count,'from exposure',clock(j),'tooth',rows[-1]['teeth'],flush=True)
        finally:
            encoder.stdin.close()
        if encoder.wait():raise RuntimeError('FFmpeg did not finish the insert.')
def review(f,rows,w,events):
    v,a=probe(f)
    assert (v['width'],v['height'],v['avg_frame_rate'],v['time_base'])==(w,w*9//16,'30/1','1/30000')
    assert (v['codec_name'],v['pix_fmt'],v['color_space'])==('h264','yuv420p','bt709')
    assert (a['codec_name'],a['channels'],int(a['sample_rate']))==('aac',2,48000)
    assert all(float(s['duration'])==count/rate and float(s['start_time'])==0 for s in (v,a))
    times=sp.check_output(['ffprobe','-v','error','-select_streams','v:0','-show_entries','frame=pts','-of','csv=p=0',f]).decode()
    assert [int(s.split(',')[0]) for s in times.splitlines() if s.strip()]==list(range(0,count*1000,1000))
    sp.run(['ffmpeg','-nostdin','-v','error','-xerror','-i',f,'-vn','-f','null','-'],check=True)
    images=frames(['-i',f])
    assert len(images)==len(set(images))==len(set(q['digest'] for q in rows))==count
    markers=[2,34,67,109,141,190,249,300,355,397,419]
    for i in markers:
        assert frames(['-ss',str(i/rate),'-i',f,'-frames:v','1'])==[images[i]]
    clicks=[q['frame'] for q in events if q['kind']=='tooth']
    assert all(row['teeth']==sum(c<=i+1e-7 for c in clicks) for i,row in enumerate(rows,1))
    return dict(sha256=hash_file(f),width=w,height=w*9//16,fps=rate,duration=count/rate,first=clock(1),last=clock(count),
        increment=.5,passName='detailed color',camera='Continuous move around the keyhole',frames=count,
        uniqueVectors=len(set(r['digest'] for r in rows)),uniqueDecodedFrames=len(set(images)),
        stereoEvents=len(events),ratchetCrossings=clicks,presentationTimesChecked=True,randomSeeks=len(markers),frameMD5=images)
def main(folder,w):
    folder=folder.resolve()
    folder.mkdir(parents=True,exist_ok=False)
    with TemporaryDirectory(dir=folder) as scratch:
        root=Path(scratch)
        cues=plan()
        wav=root/'Clockwork.wav'
        sound(cues,wav)
        output=root/'Insert.mp4'
        records=[]
        draw(output,wav,records,w)
        data=review(output,records,w,cues['events'])
        with gzip.open(folder/'Close-up.jsonl.gz','wt') as out:
            for row in records:out.write(json.dumps(row,separators=(',',':'))+'\n')
        for file,info in [('Close-up.json',data),('Close-up sound.json',cues)]:
            with (folder/file).open('x') as stream:
                json.dump(info,stream,indent=2)
                stream.write('\n')
        output.rename(folder/'Three Turns.mp4')
    print('Verified',count,'unique exposures and all 18 catches.')
if __name__=='__main__':
    c=argparse.ArgumentParser(description=__doc__)
    c.add_argument('folder',type=Path)
    c.add_argument('--width',type=int,default=1920,choices=[1280,1920])
    a=c.parse_args()
    main(a.folder,a.width)
