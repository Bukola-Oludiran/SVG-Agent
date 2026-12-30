"""The Last Passenger. Original stereo mechanical effects, without a score.
The cue list uses the same one-based exposures as the drawings.
Run with Python 3, NumPy and SciPy. The only data input is Take.json.
"""
import argparse
import json
import sys
from contextlib import nullcontext
from pathlib import Path
import wave

import numpy as np
from scipy import signal

SR, FPS, FIRST, LAST = 48000, 30, 1, 1110
N = SR * LAST // FPS


def smooth(u):
    v = np.clip(u, 0, 1)
    return v * v * (3 - 2 * v)


def clock(span):
    return np.arange(round(SR * span)) / SR


def contour(t, a=.006, b=.04):
    return smooth(t/a) * smooth((t[-1]-t)/b)


def hz(f):
    return np.cumsum(f) * (2 * np.pi / SR)


def studio(late=0, release=0):
    rng = np.random.default_rng(871322)
    mix = np.zeros((N, 2))

    def air(t, low, high):
        sos = signal.butter(2, [low, high], btype='bandpass', fs=SR, output='sos')
        part = signal.sosfilt(sos, rng.normal(size=len(t)))
        return part / (part.std() + 1e-9)

    def blow(t, low, high, decay=.02, attack=.00083):
        return air(t, low, high) * np.exp(-t / decay) * (1 - np.exp(-t / attack))

    def plate(t, modes, ratio=1, decay=1):
        w = np.zeros_like(t)
        for frequency, level, span in modes:
            f = frequency * ratio * rng.uniform(.996, 1.004)
            w += np.sin(2*np.pi*f*t) * level * np.exp(-t / (span*decay))
        return w * (1 - np.exp(-t/.0007))

    def add(frame, x, gain, pan):
        index = round((frame-FIRST) * SR/FPS)
        n = min(N-index, len(x))
        if index < 0 or n <= 0:
            raise ValueError('Cue outside the shot')
        v = (x*gain)[:n]
        p = np.clip(pan, -.98, .98)
        if np.ndim(p):
            p = p[:n]
        mix[index:index+n, 0] += v * np.sqrt(.5 * (1-p))
        mix[index:index+n, 1] += v * np.sqrt(.5 * (1+p))

    def contact(f, gain, p, kind='key', k=1):
        t = clock(1.91)
        if kind == 'heel':
            k *= rng.uniform(.937, 1.083)
            w = blow(t, 51, 263, .043)*.242 + blow(t, 439, 1987, .019)*.114
            w += plate(t, [(68,.25,.096),(153,.22,.062),(293,.142,.028)], k)
            scuff = np.maximum(0,t-.021)
            w += .081*blow(scuff, 1039, 5720, .032, .013)
        elif kind == 'latch':
            w = .188*blow(t, 73, 456, .093, .008)+.127*blow(t, 452, 2395, .019)
            w += plate(t, [(89,.271,.262),(171,.206,.117),(269,.158,.08),
                           (707,.126,.053),(1242,.09,.021)], k)
            w += .123*blow(np.maximum(t-.052,0), 760, 3483, .013)
        elif kind == 'ratchet':
            w = .198*blow(t, 926, 6287, .004)
            w += plate(t, [(315,.242,.025),(768,.224,.013),(1604,.29,.019),
                           (2081,.197,.023),(3131,.123,.013)], k)
        else:
            w = .163*blow(t, 352, 7438, .0067)
            w += plate(t, [(361,.108,.047),(721,.118,.074),(1265,.202,.102),
                           (1844,.134,.144),(2689,.078,.084),(4518,.045,.096)], k)
            if kind == 'lens':
                w += plate(t, [(432,.179,.213),(983,.132,.354),(988,.064,.271),
                               (2092,.129,.232),(3506,.067,.201)], k)
        add(f, w*contour(t,.00035,.33), gain, p)

    def gust(first, end, v, pan, destination=None, pitch=1, skew=.52):
        t = clock((end-first)/FPS)
        u = t/t[-1]
        z = contour(t, skew*t[-1], (1-skew)*t[-1])
        wind = .138*air(t, 64*pitch, 189*pitch)+.078*air(t, 227*pitch, 742*pitch)
        wind += .023*air(t, 921*pitch, 2303*pitch)+.011*air(t, 2904*pitch, 6264*pitch)
        pan = pan if destination is None else pan+(destination-pan)*smooth(u)
        add(first, wind*z*(.81+.12*air(t, 3, 24)), v, pan)

    def rustle(first, end, v, p):
        t = clock((end-first)/FPS)
        w = .12*air(t, 278, 846)+.049*air(t, 1872, 6797)+.029*air(t, 1306, 3003)
        add(first, w*contour(t, t[-1]*.54, t[-1]*.46)*(.72+.23*air(t, 12, 68)), v, p)

    # Steam reaches the bridge before the locomotive. Two rolling
    # axles unload, then the pocket doors and the folding step latch.
    gust(13, 108, .56, .945, -.413, .91, .62)
    t = clock(2.66)
    u = t/t[-1]
    speed = (1-u)**1.695
    a = hz(29+70*speed+1.5*air(t, 6, 23))
    w = .105*np.sin(a)+.089*np.sin(2.079*a+.63*np.sin(.118*a))+.052*np.sin(4.58*a)
    w += .115*air(t, 44, 155)+.058*air(t, 219, 424)
    w *= (.68+.142*np.sin(3.41*a)+.26*np.cos(.136*a))
    add(22, w*contour(t, 1.742, .918), .629, .83-1.172*smooth(u))
    for f in (46, 50, 55, 60, 65.4, 71.1, 78.5, 88.4):
        contact(f, .093+(f-46)*.0033, (69-f)*.021, 'latch', 1.285)
        contact(f+1.41, .113, (69-f)*.021, 'ratchet', .644)
    t = clock(1.176)
    u = t/t[-1]
    scrape = (np.sin(hz(972+264*u+31*air(t, 9, 142)))+.26*air(t, 931, 3866))
    add(62, scrape*contour(t, .631, .513), .023, -.21)
    contact(89, .55, -.153, 'latch', .759)
    gust(82, 129, .477, .31, -.44, 2.03, .27)
    contact(97, .31, .12, 'ratchet', .831)
    for f in [98, 102, 106, 111, 115]:
        contact(f, .119, .11, 'ratchet', 1.19)
    contact(111, .262, .06, 'latch', .937)
    contact(117, .366, .12, 'latch', 1.094)
    # Leather soles follow landings, independent of changes of camera.
    for f, gain, p in [(54,.266,-.52),(65,.293,.48),(76,.213,-.41),(92,.221,.46),
                       (157,.477,.14),(158,.202,.52),(177,.402,.197),(184,.149,.59),
                       (197,.448,.076),(216,.289,.062),(308,.217,-.57),(331,.185,-.73),
                       (558,.46,.34),(588,.391,.318)]:
        contact(f, gain, p, 'heel')
        contact(f+2.7, .178*gain, p, 'heel', 1.483)
    for first, end, p in [(9,21,-.06),(26,49,-.36),(122,137,.39),(145,164,.24),
                           (181,204,-.16),(209,228,-.29),(252+release,278+release,-.46),
                           (294,318,.24),(390,406,.47),(414,432,-.33),(537,565,.22),
                           (571,596,.176),(616,637,-.016),(642,663,.126),(797,818,-.3)]:
        rustle(first, end, .134, p)
    for f, v, p, k in [(12,.083,-.52,1.11),(35,.113,-.49,1.21),(143,.093,.31,1.371),
                        (202,.123,-.53,1.039),(230,.314,.213,1.21),(239,.246,.133,.819),
                        (245,.486,.01,1.173),(260+release,.255,-.15,1.218),
                        (269+release,.18,-.193,1.02),(296,.229,.241,1.154),
                        (319,.34,.192,.943),(332,.471,-.18,1.152),(414,.119,.22,1.403)]:
        contact(f, v, p, 'lens' if f in (245,332) else 'key', k)
    # Each relay has the same physical lens. The last solenoid stalls.
    for f, p in [(339,-.356),(354,0),(727,.31)]:
        contact(f-1.06, .283, p, 'ratchet', .836)
        contact(f, .421, p, 'lens', .923)
        contact(f+1.6, .232, p, 'latch', 1.231)
    for f in (366, 369.4, 375.8):
        contact(f, .39 if f == 366 else .214, .286, 'latch', .842)
    t = clock(.389)
    buzz = np.tanh(2.37*np.sin(hz(88+7*air(t, 14, 86))))
    add(365, (.674*buzz+.251*air(t, 163, 809))*contour(t, .046, .236), .09, .324)

    # A spring drives two wing hinges at different angles. Air strokes
    # arrive a little after each cam touches its stop.
    for f in range(443, 637):
        def phase(q):
            return ((q-464)/9.33 + 1.2*smooth((q-477)/24)
                    + 1.134*smooth((q-521)/30) - 1.312*smooth((q-587)/41))
        if np.floor(phase(f)) == np.floor(phase(f-1)):
            continue
        p = float(np.interp(f,[443,471,509,543,584,614,640],[.47,.273,.026,-.14,-.79,-.36,-.06]))
        strength = float(np.interp(f,[443,467,532,555,585,610,621,637],
                                      [.078,.617,.817,.269,.544,1,.854,.108]))
        contact(f+late, .219*strength, p, 'ratchet', 1.326)
        contact(f+late+.748, .151*strength, p-.071, 'key', 1.677)
        gust(f+late+.017, f+late+6.21, strength*.457, p+.137, p-.13, 1.433, .41)
        rustle(f+late+3, f+late+7, strength*.279, p+.061)
    gust(441, 509, .472, -.722, .833, 1.841, .473)
    gust(481, 541, .62, .643, -.8, .746, .667)
    gust(507, 556, .413, .348, -.616, 1.81)
    gust(583+late, 635+late, .597, -.826, .05, 1.06, .659)
    # Pip's little pneumatic reed rasps when it loses pressure. Each
    # sound starts on the beak animation and bends with that breath.
    for i, (f, gain, p) in enumerate([(408,.262,-.54),(415,.214,-.47),(468,.357,.39),
            (475,.296,.27),(515,.342,-.084),(602,.324,-.61),(645,.309,-.195),
            (660,.211,-.303),(697,.309,-.324),(706,.367,-.31),(722,.418,-.311),
            (758,.16,-.08),(786,.21,-.17),(815,.245,-.17),(822,.214,-.17)]):
        span = rng.uniform(.119,.228)
        t = clock(span)
        u = t/t[-1]
        fall = rng.uniform(247,694)
        pitch = rng.uniform(1078,1531)+rng.uniform(584,1192)*np.sin(3.34*u**.773)-fall*u
        pitch += 24*air(t, 34, 83)+12*np.sin(133*u)
        a = hz(pitch)
        w = .144*np.sin(a+.142*np.sin(3.16*a))+.021*np.sin(2.017*a)
        w += .013*air(t, 938, 5731)
        w *= .876+.064*air(t, 40, 99)+.17*np.sin(19*u+.63*i)
        add(f+late-1, w*contour(t, .034, .078), gain, p)
        contact(f+late+.917, gain*.41, p, 'ratchet', 1.836)
    contact(621+late, .511, -.227, 'heel', 1.26)
    contact(621+late, .244, -.234, 'key', 1.567)
    contact(621.39+late, .226, -.161, 'key', 1.41)
    contact(624+late, .236, -.163, 'ratchet', .864)
    contact(638+late, .212, -.096, 'ratchet', 1.074)
    for f, v in [(655,.119),(674,.117),(682,.125),(688,.075),(712,.078)]:
        contact(f+late, v, -.338, 'ratchet', 1.561)

    # The gate turns, followed by a quieter cut through the cabin glass.
    contact(731,.357,-.12,'latch',.78)
    gust(725,785,.738,-.502,.498,1.238,.49)
    for f in [733,736,738.4,741,743,745,747,749,752,754,757,761,765,771]:
        contact(f,.171,-.45,'ratchet',.654)
    contact(754,.541,-.316,'latch',.712)
    contact(773,.436,.251,'latch',.886)
    for f in [782,801,815,826,836]:
        contact(f,.132,(f-819)/73,'latch',1.017)
        contact(f+1.83,.098,(f-815)/73,'ratchet',.611)
    t = clock(2.154)
    a = hz(42+36*smooth(t/t[-1])+1.35*air(t, 8, 41))
    w = .044*np.sin(a)+.023*np.sin(a*2.213)+.029*air(t,72,231)
    add(780, w*contour(t,.213,.175), .722, -.16)

    # The gate is heard first through the carriage, then from outside.
    # The train sweeps past the listener once on either side of the cut.
    def flyby(first, end, onset, volume, d):
        t = clock((end-first)/FPS)
        u = t/t[-1]
        crossing = smooth((u-onset+.21)/.42)
        v = (1.19-.506*crossing)
        a = hz(72*v+1.551*air(t,4,13))
        w = .084*np.sin(a)+.049*np.sin(2.187*a)+.037*np.sin(5.73*a)
        w += .114*air(t,57,167)+.036*air(t,193,626)+.019*air(t,951,2853)
        w *= (.81+.143*np.sin(.076*a)+.073*np.sin(.163*a))
        w *= contour(t,t[-1]*onset,t[-1]*(1-onset))
        add(first, w, volume, d*(.89-1.78*crossing))
    flyby(831, 984, .577, .899, 1)
    gust(825,926,.625,-.589,.677,.946,.416)
    contact(863, .56, -.267, 'latch', .521)
    contact(864.647, .43, -.168, 'lens', .807)
    gust(899,957,.386,.637,-.591,1.969,.455)
    gust(929,1004,.791,.16,-.686,.837,.513)
    flyby(953, 1062, .363, .621, 1)
    # Whale exhalation. A broad descending formant separates into
    # two uneven, trembling resonances as the town clock catches light.
    t = clock(4.46)
    u = t/t[-1]
    drift = 1+.026*air(t,4,12)+.0033*air(t,39,123)
    f = drift*(64+72*np.sin(3.23*u+.087)+18*u+11*u*np.cos(12*u-.67))
    a = hz(f)
    b = hz(f*(2.603-.573*np.exp(-((u-.638)/.25)**2)))
    w = .137*np.sin(a)+.052*np.sin(2*a-.24*np.sin(b))+.095*np.sin(b)
    w += .047*np.sin(b*1.713+.28*np.sin(a))+.039*air(t,60,139)+.014*air(t,217,519)
    w *= (.941+.043*air(t,4,19))*contour(t,.997,2.824)
    add(972,w,.756,.061+.261*smooth(u))
    gust(969,1097,.359,.727,.016,.727,.382)
    contact(1054,.348,.321,'lens',.667)
    for f in (1043.4,1045,1049.1,1052.4,1057.38,1065.23):
        contact(f,.109,rng.uniform(.3,.731),'key',rng.uniform(1.41,1.674))

    # Short slate reflections. The platform faces open sky. Pull the
    # background down during the pause before the first distant call.
    direct = mix.copy()
    for i, lag in enumerate([.0158,.0284,.0462,.0863,.1367]):
        n = round(lag*SR)
        mix[n:] += direct[:-n,::(-1 if i%2 else 1)]*(.128*.747**i)
    t = np.arange(N)/SR
    frame = t*FPS+1

    def cut(i,j):
        return smooth((frame-i)/(j-i))
    engine = cut(42,83)-cut(372,391)+.69*(cut(421,472)-cut(756,783))
    sky = .897-.77*(cut(375,392)-cut(417,451))-.733*(cut(773,781)-cut(840,847))
    sky += .277*(cut(450,469)-cut(538,552))
    for i in range(2):
        rt = clock(1.683)
        impulse = air(rt,109,4051)*np.exp(-rt/.392)*contour(rt,.044,.083)
        impulse /= np.linalg.norm(impulse)
        mix[:,i] += .208*signal.fftconvolve(direct.mean(axis=1), impulse)[:N]
        breeze = .0128*air(t,69,239)+.0052*air(t,311,886)+.0017*air(t,1684,5412)
        breeze *= .946+.139*air(t,1,3)
        idle = .0163*air(t,57,66)+.0067*air(t,135,147)+.0022*air(t,533,634)
        layer = breeze*sky+idle*engine
        mix[:,i] += layer
    sos = signal.butter(2,34,btype='high',fs=SR,output='sos')
    result = signal.sosfilt(sos,mix,axis=0)
    result *= contour(t,.192,.983)[:,None]
    if not np.isfinite(result).all():
        raise ArithmeticError('Invalid mix')
    # Linked, soft saturation catches the very short mechanical impulses.
    peak = np.max(np.abs(result),axis=1)
    result *= (.84*np.tanh(2.398*peak)/np.maximum(peak,1.e-10))[:,None]
    return result


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('output',type=Path)
    p.add_argument('--take',type=Path)
    args = p.parse_args()
    take = (json.load(sys.stdin) if str(args.take)=='-' else json.loads(args.take.read_text())) if args.take else {}
    late, release = take.get('arrivalDelay',0), take.get('releaseDelay',0)
    if (take.get('performance','film') != 'film' or type(late) is not int or not 0<=late<=4
            or type(release) is not int or not 0<=release<=6):
        p.error('Use a film take with valid release and arrival delays')
    samples = studio(late,release)
    print('48 kHz stereo',len(samples),'samples per channel',
          'peak',round(float(np.max(np.abs(samples))),5),flush=True,file=sys.stderr)
    data = np.rint(samples*32767).astype('<i2').tobytes()
    output = nullcontext(sys.stdout.buffer) if str(args.output)=='-' else args.output.open('xb')
    with output as out:
        with wave.open(out,'wb') as dest:
            dest.setparams((2,2,SR,N,'NONE','not compressed'))
            dest.writeframes(data)


if __name__ == '__main__':
    main()
