"""Mix the local dialogue stems and the effects at 1,600 samples per exposure."""
import argparse
import hashlib
import io
import json
from pathlib import Path
import runpy

import numpy as np
from scipy.io import wavfile

HERE = Path(__file__).resolve().parent
STAGE = runpy.run_path(str(HERE / 'soundstage.py'))
SCORE = json.loads((HERE / 'timing.json').read_bytes())
SR = STAGE['SR']
STEP = SR // STAGE['FPS']
OFFERS = {'doubt': 'Doubt', 'concern': 'Concern'}


def lines(direction):
    first = SCORE['first']
    lead = SCORE[OFFERS[direction]]
    reply = first + lead['frames'] + SCORE['pause']
    return [(first, lead), (reply, SCORE['Goodbye'])]


def voice(sheet):
    name = sheet['id']
    if name not in (*OFFERS.values(), 'Goodbye'):
        raise ValueError('Unknown voice take')
    data = (HERE / 'voices' / (name + '.wav')).read_bytes()
    if hashlib.sha256(data).hexdigest() != sheet['hash']:
        raise ValueError('Recording changed for ' + name)
    rate, pcm = wavfile.read(io.BytesIO(data))
    if rate != SR or pcm.dtype != np.dtype('int16') or pcm.shape != (sheet['samples'],):
        raise ValueError('Use the measured mono 48 kHz recording for ' + name)
    if (len(pcm)+STEP-1)//STEP != sheet['frames'] or sheet['fps'] != STAGE['FPS']:
        raise ValueError('Check the recording clock for ' + name)
    return pcm.astype(np.float64) / 32768


def dialogue(direction):
    out = np.zeros((STAGE['SAMPLES'], 2))
    for first, sheet in lines(direction):
        take = voice(sheet)
        i = (first-1)*STEP
        # The close microphone follows each character a little off centre.
        level = [1.07, .994] if sheet['speaker'] == 'Ama' else [.952, 1.032]
        out[i:i+len(take)] = take[:, None]*np.array(level)
    return out


def mix(direction):
    dry = dialogue(direction)
    bed = STAGE['atmosphere']()*1.716
    # Early returns from each side of the deck. Leave the space between lines quiet.
    for side in range(2):
        for seconds, level in ((.0123, .081), (.0368, .047), (.0735, .026)):
            dt = round(seconds*SR*(1+side*.188))
            bed[dt:, side] += level*dry[:-dt, 1-side]
    # Keep the quieter performance close to the level of the preceding chapter.
    result = (dry + bed)*1.318
    if not np.all(np.isfinite(result)) or np.max(np.abs(result)) > .93:
        raise ValueError('Check the dialogue mix before export')
    return np.rint(result*32767).astype('<i2')


def selected(path):
    take = json.loads(path.read_bytes())
    if take.get('performance', 'film') != 'film':
        raise ValueError('Use a film take for dialogue')
    direction = take.get('direction', 'concern')
    if direction not in OFFERS:
        raise ValueError('Select an Oru reading')
    return direction


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('output', type=Path)
    p.add_argument('--take', type=Path, required=True)
    args = p.parse_args()
    sound = mix(selected(args.take))
    with args.output.open('xb') as stream:
        wavfile.write(stream, SR, sound)
    print('Mixed', len(sound), 'stereo samples at', SR, 'Hz')


if __name__ == '__main__':
    main()
