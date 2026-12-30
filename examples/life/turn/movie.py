"""Render One Turn without keeping hundreds of full resolution prints."""
from pathlib import Path
from tempfile import TemporaryDirectory
import argparse
import json
import os
import shutil
import subprocess as sp

def film(folder, width, start, stop, levels):
    if not 1 <= start <= stop <= 480:
        raise ValueError('Use exposure numbers from 1 to 480.')
    for cmd in ('node', 'ffmpeg', 'ffprobe'):
        if not shutil.which(cmd):
            raise RuntimeError('Missing executable '+cmd)
    folder.mkdir(parents=True, exist_ok=False)
    entry = Path(__file__).resolve().with_name('render.mts')
    level = {3840:'5.1',1920:'4.1',1280:'3.2'}[width]
    final = folder/('One Turn 4K.mp4' if width == 3840 else 'One Turn.mp4')
    args = ['node','--import','tsx',entry,folder,str(start-1),str(stop-1),'1',str(width),'--pipe']
    if levels:
        args.append('--levels')
    with TemporaryDirectory(dir=folder) as scratch:
        temp = Path(scratch)/'print.mp4'
        ff = ['ffmpeg','-nostdin','-n','-v','error','-xerror','-threads','2','-filter_threads','2',
              '-f','image2pipe','-framerate','30','-c:v','png','-i','pipe:0','-an',
              '-vf','scale=out_color_matrix=bt709:flags=accurate_rnd+full_chroma_int,format=yuv420p,setsar=1',
              '-c:v','libx264','-crf','15','-threads','3','-preset','veryfast','-profile:v','high','-level:v',level,
              '-g','30','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709',
              '-movflags','+faststart','-video_track_timescale','30000','-metadata','title=One Turn | A Song for Six',temp]
        with sp.Popen(args,stdout=sp.PIPE) as drawings:
            try:
                sp.run(ff,stdin=drawings.stdout,check=True)
            finally:
                drawings.stdout.close()
            if drawings.wait():
                raise RuntimeError('Frame generation failed. Check the render log.')
        probe=json.loads(sp.check_output(['ffprobe','-v','error','-count_frames','-show_streams','-of','json',temp]))
        video=probe['streams'][0]
        count=stop-start+1
        if (video.get('codec_name')!='h264' or video.get('pix_fmt')!='yuv420p' or
            (video['width'],video['height'])!=(width,width*9//16) or video['r_frame_rate']!='30/1' or
            video.get('nb_read_frames')!=str(count) or abs(float(video['duration'])-count/30)>.00001):
            raise RuntimeError('The decoded exposures differ from the shot.')
        sp.run(['ffmpeg','-nostdin','-v','error','-xerror','-threads','2','-i',temp,'-f','null','-'],check=True)
        os.link(temp,final)
    print('Verified',count,'exposures in',final)

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('folder',type=Path)
    p.add_argument('--width',type=int,choices=(1280,1920,3840),default=3840)
    p.add_argument('--first',type=int,default=1)
    p.add_argument('--last',type=int,default=480)
    p.add_argument('--levels',action='store_true',help='Save the four 1920 × 1080 OpenToonz levels as well.')
    a=p.parse_args()
    film(a.folder.resolve(),a.width,a.first,a.last,a.levels)
