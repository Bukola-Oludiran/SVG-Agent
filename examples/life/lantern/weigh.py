"""Draw the 12 second silent load comparison from both angles. Keep raw frames off disk."""
from pathlib import Path
import argparse
import json
import os
import subprocess as sp
import tempfile

HERE = Path(__file__).resolve().parent
FRAMES = 360


def render(output, swapped, batch, receipt=None):
    output = output.absolute()
    if output.is_symlink() or output.exists() or output.suffix.lower() != '.mp4':
        raise ValueError('Choose a new MP4 file')
    if not 1 <= batch <= 30:
        raise ValueError('Batch size must be 1 through 30')
    if receipt and (receipt.exists() or receipt.is_symlink() or receipt.suffix.lower()!='.json'):
        raise ValueError('Choose a new .json file')
    records=[]
    with tempfile.TemporaryDirectory(prefix='.balance-', dir=output.parent) as tmp:
        film = Path(tmp) / 'study.mp4'
        cmd = ['ffmpeg','-nostdin','-loglevel','error','-f','rawvideo','-pix_fmt','rgba',
               '-s','1920x1080','-framerate','30','-i','pipe:0','-an','-filter_threads','1',
               '-vf','scale=out_color_matrix=bt709:out_range=tv,format=yuv420p,'
               'setparams=range=tv:colorspace=bt709:color_primaries=bt709:color_trc=bt709',
               '-c:v','libx264','-threads','2','-crf','14','-preset','medium','-g','30','-bf','2',
               '-profile:v','high','-level:v','4.1','-color_range','tv','-colorspace','bt709',
               '-color_primaries','bt709','-color_trc','bt709','-movflags','+faststart',
               '-movie_timescale','30000','-video_track_timescale','30000',
               '-metadata','title=Which lantern? | The Weight of a Star | A Song for Six',str(film)]
        with sp.Popen(cmd, stdin=sp.PIPE) as encoder:
            try:
                for start in range(1, FRAMES+1, batch):
                    stop = min(start+batch-1, FRAMES)
                    stat = os.statvfs(tmp)
                    if stat.f_bavail * stat.f_frsize < 2**30:
                        raise RuntimeError('Insufficient room for the study')
                    p=sp.run(['node','--expose-gc','--import','tsx','weigh.mts',
                              str(start),str(stop),'ba' if swapped else 'ab'],
                             stdout=encoder.stdin,stderr=sp.PIPE,cwd=HERE,
                             env={**os.environ,'TSX_DISABLE_CACHE':'1'})
                    if p.returncode:
                        raise RuntimeError(p.stderr[-1800:].decode(errors='replace'))
                    for text in p.stderr.splitlines():
                        if text.startswith(b'{"id":'):
                            records.append(json.loads(text))
                    print('Sent',start,'through',stop,flush=True)
            finally:
                encoder.stdin.close()
        if encoder.returncode:
            raise RuntimeError('Study encoder failed')
        if [q['id'] for q in records]!=list(range(1,361)):
            raise ValueError('Check the exposure receipts')
        for a,b in zip(records[:180],records[180:]):
            if (a['angle'],b['angle'],a['tick'],b['tick'])!=('aisle','wing',a['id']+476,a['id']+476):
                raise ValueError('The cameras ran on different clocks')
            for k in 'ab':
                if a[k]['world']!=b[k]['world']:
                    raise ValueError('The cameras saw different motion')
            for q in (a,b):
                if q['tick']<528 and q['a']['rgba']!=q['b']['rgba']:
                    raise ValueError('The loads differ before impact')
                if 537<=q['tick']<=549 and q['changed']<60000:
                    raise ValueError('Check the two recoveries')
        streams = json.loads(sp.check_output(['ffprobe','-loglevel','error','-of','json',
                            '-show_streams',str(film)]))['streams']
        if len(streams)!=1 or streams[0]['codec_type']!='video':
            raise ValueError('The comparison must be silent')
        facts=streams[0]
        if (int(facts['nb_frames']), facts['avg_frame_rate'],float(facts['duration'])) != (FRAMES,'30/1',FRAMES/30):
            raise RuntimeError('Check study timing')
        if any(facts.get(k)!='bt709' for k in ('color_space','color_primaries','color_transfer')):
            raise RuntimeError('Check study colour tags')
        sp.run(['ffmpeg','-v','error','-nostdin','-xerror','-i',str(film),'-f','null','-'],check=True)
        if receipt:
            with receipt.open('x') as log:
                json.dump(dict(order='ba' if swapped else 'ab',frames=records),log,separators=(',',':'))
        os.link(film,output)
    print('Verified',output,flush=True)


if __name__ == '__main__':
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('output',type=Path)
    p.add_argument('--swap',action='store_true')
    p.add_argument('--receipt',type=Path)
    p.add_argument('--batch',type=int,default=8)
    args=p.parse_args()
    render(args.output,args.swap,args.batch,args.receipt)
