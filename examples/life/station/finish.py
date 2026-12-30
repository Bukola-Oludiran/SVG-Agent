"""Join stereo effects to a station render. Preserve the video track
unless a 1080p copy is requested. Both clocks run at 30,000 ticks/sec.
"""
from pathlib import Path
import argparse
import json
import os
import subprocess as sp
import tempfile
import wave


FRAMES = {8: 1110, 9: 1440, 10: 1800, 11: 1800, 12: 1800}
TITLES = {8: 'The Last Passenger', 9: 'The Weight of a Star', 10: 'Two Lights for Goodbye', 11: 'The Shadow Line',
          12: 'The Bird Below'}


def probe(path):
    return json.loads(sp.check_output(['ffprobe','-v','error','-show_streams',
                                       '-show_format','-of','json',str(path)]))


def verify(path,frames,width):
    video,sound = probe(path)['streams']
    if (video['codec_name'],video['width'],video['height'],video['pix_fmt'],
            video['avg_frame_rate'],int(video['nb_frames']),video['color_space']) != (
            'h264',width,width*9//16,'yuv420p','30/1',frames,'bt709'):
        raise ValueError('Unexpected picture format')
    if any(video.get(k)!='bt709' for k in ('color_transfer','color_primaries')) or video.get('color_range')!='tv':
        raise ValueError('Check the Rec. 709 colour tags')
    if (sound['codec_name'],sound['channels'],int(sound['sample_rate'])) != ('aac',2,48000):
        raise ValueError('Unexpected sound format')
    for s in (video,sound):
        if abs(float(s['start_time']))>1e-6 or abs(float(s['duration'])-frames/30)>.0001:
            raise ValueError('Check that both tracks cover the same frames '+str(s['duration']))
    sp.run(['ffmpeg','-v','error','-nostdin','-threads','2','-xerror','-i',str(path),
            '-map','0:v:0','-map','0:a:0','-f','null','-'],check=True)


def deliver(movie, sound, output, first, last, hd=False, chapter=8):
    total=FRAMES[chapter]
    if not 1 <= first <= last <= total:
        raise ValueError('Check the frame range')
    if output.is_symlink() or output.exists() or output.suffix.lower() != '.mp4':
        raise ValueError('Choose a new MP4 filename')
    n = last-first+1
    video = probe(movie)['streams'][0]
    if int(video['nb_frames']) != n or video['avg_frame_rate']!='30/1':
        raise ValueError('The render must contain exactly the selected frames')
    with wave.open(str(sound),'rb') as audio:
        if audio.getframerate()!=48000 or audio.getnchannels()!=2 or audio.getnframes()!=total*1600:
            raise ValueError(f'Expected the original {total//30} second stereo track')
    start, end = (first-1)*1600,last*1600
    trim = f'atrim=start_sample={start}:end_sample={end},asetpts=PTS-STARTPTS'
    fade = min(1920,n*320)
    if first>1:
        trim += f',afade=t=in:ss=0:ns={fade}'
    if last<total:
        trim += f',afade=t=out:ss={n*1600-fade}:ns={fade}'
    width = video['width']
    # Older RGB pipes can carry a correct 709 matrix but omit two SPS
    # fields. Write the missing tags without recompressing the picture.
    if video.get('color_space')!='bt709' or video.get('color_range')!='tv':
        raise ValueError('Expected a limited-range Rec. 709 render')
    mode = ['-c:v','copy','-bsf:v',
            'h264_metadata=colour_primaries=1:transfer_characteristics=1:matrix_coefficients=1:video_full_range_flag=0',
            '-color_range','tv','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709']
    if hd and width!=1920:
        if width<1920:
            raise ValueError('Use a source at least 1920 pixels wide')
        width = 1920
        mode = ['-vf','scale=1920:1080:flags=lanczos:in_color_matrix=bt709:out_color_matrix=bt709,format=yuv420p,'
                'setparams=range=tv:colorspace=bt709:color_primaries=bt709:color_trc=bt709',
                '-c:v','libx264','-profile:v','high','-level:v','4.1','-preset','slow','-crf','15',
                '-threads','3','-g','30','-bf','2','-maxrate','36M','-bufsize','52M',
                '-color_range','tv','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709']
    title = TITLES[chapter] + ' | A Song for Six'
    if n != total:
        title += f' | {first:04} to {last:04}'
    with tempfile.TemporaryDirectory(dir=output.parent,prefix='.sound-') as tmp:
        film = Path(tmp)/'film.mp4'
        sp.run(['ffmpeg','-nostdin','-v','error','-threads','2','-i',str(movie),'-i',str(sound),
                '-map','0:v:0','-map','1:a:0','-filter_threads','2',*mode,'-af',trim,
                '-c:a','aac','-b:a','192k','-ar','48000','-ac','2','-movflags','+faststart',
                '-movie_timescale','30000','-video_track_timescale','30000',
                '-metadata','title='+title,'-metadata','album=A Song for Six','-metadata',f'track={chapter}',
                str(film)],check=True)
        verify(film,n,width)
        os.link(film,output)
    print('Verified',width,n,'frames, 48 kHz stereo',output,flush=True)


if __name__=='__main__':
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('movie',type=Path)
    p.add_argument('sound',type=Path)
    p.add_argument('output',type=Path)
    p.add_argument('--hd',action='store_true')
    p.add_argument('--first',type=int,default=1)
    p.add_argument('--chapter',type=int,choices=FRAMES,default=8)
    p.add_argument('--last',type=int)
    args=p.parse_args()
    deliver(args.movie,args.sound,args.output,args.first,FRAMES[args.chapter] if args.last is None else args.last,args.hd,args.chapter)
