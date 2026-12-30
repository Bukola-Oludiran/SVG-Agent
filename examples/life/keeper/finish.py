"""Mux the original effects without re-encoding the master. Decode
the result end to end, including timed frames, before promoting the file."""
from pathlib import Path
import subprocess as sp
import json, hashlib, argparse, wave

def hash_file(path):
    with path.open('rb') as stream:return hashlib.file_digest(stream,'sha256').hexdigest()

def probe(path):
    return json.loads(sp.check_output(['ffprobe','-v','error','-show_streams','-of','json',path]))['streams']

def frames(src):
    command=['ffmpeg','-nostdin','-v','error','-xerror','-threads','2','-filter_threads','1',*src,
        '-map','0:v:0','-an','-fps_mode','passthrough','-threads','1','-f','framemd5','-']
    data=sp.check_output(command).decode()
    return [row.split(',')[-1].strip() for row in data.splitlines() if row and not row.startswith('#')]

def audit(path,width,ref=None):
    streams=probe(path)
    assert len(streams)==2
    v,a=streams
    assert (v['width'],v['height'])==(width,width*9//16)
    assert v['codec_name']=='h264' and v['pix_fmt']=='yuv420p' and v['color_space']=='bt709'
    assert a['codec_name']=='aac' and a['channels']==2 and a['sample_rate']=='48000'
    assert v['time_base']=='1/30000' and v['avg_frame_rate']=='30/1'
    assert all(float(k['start_time'])==0 and abs(float(k['duration'])-36)<.00003 for k in streams)
    decoded=frames(['-i',path])
    assert len(decoded)==len(set(decoded))==1080
    if ref is not None and decoded!=ref:raise RuntimeError('Mismatch after mux')
    times=sp.check_output(['ffprobe','-v','error','-select_streams','v:0','-show_entries','frame=pts','-of','csv=p=0',path]).decode()
    assert [int(line.split(',')[0]) for line in times.splitlines() if line.strip()]==list(range(0,1080000,1000))
    sp.run(['ffmpeg','-nostdin','-v','error','-xerror','-i',path,'-vn','-f','null','-'],check=True)
    # Check that a player can start in the middle or on the last frame.
    for i in [0,69,70,150,210,332,413,499,565,635,765,849,937,984,1078,1079]:
        one=frames(['-ss',str(i/30),'-i',path,'-frames:v','1'])
        assert one==[decoded[i]],'Seek error at '+str(i+1)
    return dict(sha256=hash_file(path),width=width,height=v['height'],fps=30,duration=36,video='H.264 High • BT.709',
        audio='AAC stereo 48 kHz',decodedFrames=len(decoded),uniqueFrames=len(set(decoded)),
        matchedSourceFrames=bool(ref),presentationTimesChecked=True,randomSeeks=16,
        frameMD5=decoded)

def finish(source,track,target,hd=False):
    path=target.resolve()
    directory=path.parent
    directory.mkdir(parents=True,exist_ok=True)
    path_new=path.with_suffix('.composing.mp4')
    if path_new.exists() or path.exists():
        raise FileExistsError('Use a fresh movie name.')
    w=probe(source)[0]['width']
    assert w>=1920
    audio_in=['-i',track]
    acodec=['-c:a','aac','-b:a','256k','-ar','48000','-ac','2']
    if track.suffix.lower()=='.mp4' and hd:
        # Preserve the master AAC stream exactly for the portable edition.
        sound=probe(track)[1]
        assert sound['codec_name']=='aac' and sound['channels']==2 and sound['sample_rate']=='48000'
        if track.resolve()==source.resolve():audio_in=[]
        acodec=['-c:a','copy']
    else:
        with wave.open(str(track)) as s:
            assert (s.getnchannels(),s.getframerate(),s.getnframes())==(2,48000,1728000)
    if hd:
        vcodec=['-vf','scale=1920:1080:in_color_matrix=bt709:out_color_matrix=bt709:flags=lanczos+accurate_rnd+full_chroma_int,format=yuv420p,setsar=1',
            '-c:v','libx264','-threads','3','-preset','medium','-profile:v','high','-level:v','4.1',
            '-crf','16','-maxrate','14M','-bufsize','14M','-g','30','-bf','2','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709']
    else:vcodec=['-c:v','copy']
    sp.run(['ffmpeg','-nostdin','-v','error','-xerror','-n','-threads','2','-filter_threads','2',
       '-i',source,*audio_in,'-map','0:v:0','-map','1:a:0' if audio_in else '0:a:0',*vcodec,
       *acodec,'-movflags','+faststart',
       '-movie_timescale','30000','-video_track_timescale','30000','-metadata','title=The Last Minute of Night | A Song for Six'+(' | Second take' if 'Second' in path.name else ''),
       '-metadata','comment=Oru and Ama follow the mechanical kingfisher through the moon gate. Original mechanical effects.',
       path_new],check=True)
    ref=frames(['-i',source]) if not hd else None
    report=audit(path_new,1920 if hd else w,ref)
    path_new.rename(path)
    print('Decoded',report['decodedFrames'],'frames at',report['width'],'pixels',path,flush=True)
    return report

if __name__=='__main__':
    c=argparse.ArgumentParser(description=__doc__)
    c.add_argument('source',type=Path)
    c.add_argument('track',type=Path)
    c.add_argument('destination',type=Path)
    c.add_argument('--hd',action='store_true')
    c.add_argument('--report',type=Path)
    args=c.parse_args()
    r=finish(args.source,args.track,args.destination,args.hd)
    if args.report:
        with args.report.open('x') as out:json.dump(r,out,indent=2)
