"""Print the isolated reply for the chapter editor. No archive code or file names."""
from pathlib import Path
import json
import runpy
import sys

rig = runpy.run_path(str(Path(__file__).resolve().with_name('foley.py')))


def cue_strip(start, end):
    before = rig['cues']({'answerDelay': start})
    after = rig['cues']({'answerDelay': end})
    track = rig['CAPTIONS']['track']
    body = rig['answer'](before)
    if not (body == rig['answer'](after)).all() or abs(body).max() > 32767:
        raise ValueError('The selected take changes more than timing')
    header = dict(before=before, after=after, original=track(before), revised=track(after))
    return json.dumps(header).encode()+b'\n'+body.astype('<i2').tobytes()


if __name__ == '__main__':
    sys.stdout.buffer.write(cue_strip(int(sys.argv[1]), int(sys.argv[2])))
