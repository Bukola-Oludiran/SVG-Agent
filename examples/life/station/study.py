"""Draw the 12 second fixed-camera Sena study. Keep raw frames off disk."""
from pathlib import Path
import argparse
import json
import os
import subprocess as sp
import tempfile

HERE = Path(__file__).resolve().parent
FRAMES = 360


def render(output, take, batch):
    output = output.absolute()
    if output.is_symlink() or output.exists() or output.suffix.lower() != '.mp4':
        raise ValueError('Choose a new MP4 file')
    if not 1 <= batch <= 30:
        raise ValueError('Batch size must be 1 through 30')
    with tempfile.TemporaryDirectory(prefix='.station-proof-', dir=output.parent) as tmp:
        film = Path(tmp) / 'study.mp4'
        cmd = ['ffmpeg','-nostdin','-loglevel','error','-f','rawvideo','-pix_fmt','rgba',
               '-s','1920x1080','-framerate','30','-i','pipe:0','-an','-filter_threads','1',
               '-vf','scale=out_color_matrix=bt709:out_range=tv,format=yuv420p,'
               'setparams=range=tv:colorspace=bt709:color_primaries=bt709:color_trc=bt709',
               '-c:v','libx264','-threads','2','-crf','14','-preset','medium','-g','30','-bf','2',
               '-profile:v','high','-level:v','4.1','-color_range','tv','-colorspace','bt709',
               '-color_primaries','bt709','-color_trc','bt709','-movflags','+faststart',
               '-movie_timescale','30000','-video_track_timescale','30000',
               '-metadata','title=Sena | The turn and the handoff | A Song for Six',str(film)]
        with sp.Popen(cmd, stdin=sp.PIPE) as encoder:
            try:
                for start in range(1, FRAMES+1, batch):
                    stop = min(start+batch-1, FRAMES)
                    stat = os.statvfs(tmp)
                    if stat.f_bavail * stat.f_frsize < 2**30:
                        raise RuntimeError('Insufficient room for the study')
                    sp.run(['node','--expose-gc','--import','tsx','study.mts',
                            str(take.resolve()) if take else '-',str(start),str(stop)],check=True,
                           stdout=encoder.stdin,cwd=HERE,env={**os.environ,'TSX_DISABLE_CACHE':'1'})
                    print('Sent',start,'through',stop,flush=True)
            finally:
                encoder.stdin.close()
        if encoder.returncode:
            raise RuntimeError('Study encoder failed')
        facts = json.loads(sp.check_output(['ffprobe','-loglevel','error','-of','json',
                            '-show_streams',str(film)]))['streams'][0]
        if (int(facts['nb_frames']), facts['avg_frame_rate'],float(facts['duration'])) != (FRAMES,'30/1',FRAMES/30):
            raise RuntimeError('Check study timing')
        if any(facts.get(k)!='bt709' for k in ('color_space','color_primaries','color_transfer')):
            raise RuntimeError('Check study colour tags')
        sp.run(['ffmpeg','-v','error','-nostdin','-xerror','-i',str(film),'-f','null','-'],check=True)
        os.link(film,output)
    print('Verified',output,flush=True)


if __name__ == '__main__':
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('output',type=Path)
    p.add_argument('--take',type=Path)
    p.add_argument('--batch',type=int,default=8)
    args=p.parse_args()
    render(args.output,args.take,args.batch)
