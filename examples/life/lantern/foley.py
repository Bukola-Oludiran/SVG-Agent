"""The Weight of a Star. Original stereo mechanical effects, without a score.
The cue list uses the same one-based exposures as the drawings.
Run with Python 3, NumPy and SciPy. The only data input is Take.json.
"""
import argparse
import json
import sys
from contextlib import nullcontext
from types import SimpleNamespace
from pathlib import Path
import wave

import numpy as np
from scipy import signal

SR, FPS, FIRST, LAST = 48000, 30, 1, 1440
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


def workshop(frames, seed):
    """Render an independent bank of contact, motion and creature sounds."""
    rng = np.random.default_rng(seed)
    N = SR * frames // FPS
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
        add(first, w*contour(t, t[-1]*.54, t[-1]*.46)*(.82+.117*air(t, 12, 68)), v*.62, p)

    # The lamp has three distinct voices. A loose pair of lugs, a
    # thin glass envelope and a leather liner around the spindle.
    def glass(frame, gain, pan, size=1, damp=1):
        t = clock(2.8)
        taps = .148*blow(t, 395, 5300, .013)
        shell = plate(t, [(348,.177,.259),(873,.201,.762),(881,.091,.615),
                          (1297,.128,.241),(2409,.085,.419),(3594,.042,.331),
                          (5218,.019,.126)], size, damp)
        add(frame, (shell+taps)*contour(t,.00019,.69), gain*.783, pan)

    def hinge(frame, span, gain, pan, rising=False):
        t = clock(span)
        u = t/t[-1]
        # Irregular stick-slip. Reverse the pressure profile on release.
        a = 1-u if rising else u
        resistance = 97+125*a**.681+43*np.sin(8.13*a)+14*air(t,13,36)
        n = hz(resistance)
        tones = .061*np.sin(n+.315*np.sin(n*.437))+.044*np.sin(2.43*n)
        scrape = air(t,183,451)*.065+air(t,677,1741)*.032+air(t,2241,6839)*.017
        w = (tones+scrape)*(.437+.314*smooth(.823*air(t,11,47)))
        add(frame,w*contour(t,span*.32,span*.529),gain,pan)

    def knock(frame, gain, pan, scale=1, leather=False):
        t = clock(1.7)
        n = hz(42+79*np.exp(-t/.061))
        thunk = np.sin(n)*np.exp(-t/.119)*smooth(t/.007)*.284
        body = plate(t,[(76,.124,.227),(156,.188,.13),(313,.081,.107),
                        (507,.076,.062),(1190,.051,.069)],scale)
        surface = blow(t,54,302,.046)*.234+blow(t,328,830,.024)*.118
        grit = .071*blow(t,923,4616,.012)+.034*blow(t,2545,8719,.007)
        w = thunk + surface + grit + body*(.51 if leather else 1)
        if leather:
            w += .074*blow(np.maximum(t-.012,0),727,3131,.043,.009)
        add(frame,w*contour(t,.00042,.287),gain*.874,pan)

    def crossing(a,b,pan,to,gain,power):
        t = clock((b-a)/FPS)
        u = t/t[-1]
        pitch = power*(1327+794/(1+np.exp(11.51*(u-.583))))
        ph = hz(pitch*(1+.013*air(t,5,23)))
        plume = air(t,1251,5171)*.033+.068*air(t,223,565)
        shriek = .034*np.sin(ph+.47*np.sin(ph*1.374))+.012*np.sin(ph*1.72)
        w = (plume+shriek)*contour(t,t[-1]*.59,t[-1]*.41)
        add(a,w,gain,pan+(to-pan)*smooth(u))
        for d in np.sort(rng.uniform(.15,.89,int(3+7.1*t[-1]))):
            contact(a+(b-a)*d,gain*rng.uniform(.032,.146),pan+(to-pan)*d,
                    'key',rng.uniform(1.23,2.48))

    def call(frame, span, pan, to, child=False, gain=1, turn=.5):
        # Bellows driven through a brass cavity. Turbulence, air pressure
        # and the two formants vary together with an irregular exhale.
        t = clock(span)
        u = t/t[-1]
        q = (.066+1.053*turn)
        voice = 89+322*child
        breath = .91+.147*air(t,3.23,9.2)
        wobble = .116*np.sin(25.173*u+2.23*np.sin(8*u))*u**1.54
        if child:
            wobble += .217*np.sin(u*7.38-.321)*smooth((u-.34)*2.034)
        flow = (.963+.543*np.sin(u*3.732-q)+.192*np.sin(u*5.117+.71)+wobble-.146*u)
        if child:
            # The calf tests the first vent, loses pressure and catches
            # it halfway through the next exhale. Each reply is shorter.
            breath *= 1-.551*np.exp(-((u-.394)/.046)**2)
            flow = .894+.303*np.sin((4.3+turn*2.23)*u+.231)+.129*np.sin(11.44*u)
            flow += .319*smooth((u-.369)/.161)+wobble*.732-.395*smooth((u-.691)/.289)
        if frame>=1379:
            flow = 1.04+.184*np.cos(4.25*u)+wobble-.246*smooth((u-.5)*1.918)
        p = hz(voice*flow*(1+.0091*air(t,4.13,9.477)+.00468*air(t,33,139)))
        b = hz(voice*flow*(2.165+.36*np.cos(7*u+.139)+.0196*air(t,4.3,29)))
        a = np.sin(p+.167*np.sin(b))*.164+.066*np.sin(p*2.011+.237*np.sin(b))
        a += .059*np.sin(b+.427*np.sin(p))+.019*np.sin(b*1.473+.381*np.sin(p))
        a += .044*air(t,voice*.789,voice*1.4)+.019*air(t,voice*2.29,voice*4.37)
        if child:
            a *= .75+.115*np.sin(51*u+np.sin(u*16.6))
            a += .016*np.sin(2*p+.713*np.sin(b))*smooth((u-.58)*5.14)
        a *= breath*contour(t,span*(.218 if child else .331),span*.644)
        add(frame,a,gain,pan+(to-pan)*smooth(u))
        gust(frame,frame+span*FPS*.878,gain*.497,pan,to,2.913 if child else 1.147,.296)

    def pip(frame, pan, amount):
        t = clock(.246)
        u = t/t[-1]
        n = hz(1345+821*np.sin(4.1*u**.749)-372*u+.96*air(t,46,108)*33)
        reed = np.sin(n+.124*np.sin(n*1.717))+.043*np.sin(n*2.173)
        z = .15*reed+.02*air(t,748,2991)
        add(frame,z*contour(t,.026,.116)*(.82+.18*air(t,32,103)),amount,pan)
        contact(frame+.587,amount*.377,pan,'ratchet',1.68)

    return SimpleNamespace(mix=mix, rng=rng, air=air, add=add, contact=contact,
                           gust=gust, rustle=rustle, glass=glass, hinge=hinge,
                           knock=knock, crossing=crossing, call=call, pip=pip)


def studio():
    w = workshop(LAST, 135719678)
    mix, rng, air, add = w.mix, w.rng, w.air, w.add
    contact, gust, rustle, glass = w.contact, w.gust, w.rustle, w.glass
    hinge, knock, crossing, call, pip = w.hinge, w.knock, w.crossing, w.call, w.pip
    # Over the gate the town clock is still audible. Let the aerial
    # beacon break away over two short metal stops.
    gust(1,83,.216,.35,-.6,.85,.63)
    contact(9.17,.185,.244,'ratchet',.82)
    hinge(11,.414,.277,.244)
    glass(23.61,.521,.203,1.164)
    knock(25,.36,.183,1.282)
    crossing(18,101,.35,-.81,.42,.767)
    call(31,2.304,.59,.737,gain=.431)
    gust(52,99,.664,.47,-.91,1.732,.694)
    # A rush of compressed air precedes the three carriages. Wing
    # hinges tick behind the whistle, then Pip veers to the left.
    crossing(82,151,.86,-.534,.276,1.194)
    for i,f in enumerate([102.56,110.321,117.493,123.824,130.649,137.667,144.4,151.38,
                          158.803,165.386,173.357]):
        x = min(1,(f-102)/75)
        pan = .912-1.75*x*x
        level = .121+.116*x
        contact(f,level,pan,'ratchet',1.667-.49*x)
        rustle(f-.78,f+4.12,level*1.35,pan)
    pip(107.4,.763,.321)
    pip(114.08,.667,.382)
    pip(155.14,-.158,.273)
    gust(102,196,.371,.86,-.69,.82,.594)
    gust(146,189,.387,.51,-.84,1.727,.61)
    crossing(142,202,-.58,.537,.574,.503)
    gust(154,203,.494,-.65,.429,.66,.694)
    for i,f in enumerate((129,151.3,169.74)):
        knock(f,.104+i*.069,.57-i*.46,.82)
        contact(f+1.975,.084+i*.081,.487-i*.451,'heel',.871)
    # The reflected pinprick in Ama's round lenses. A hinge in her
    # spectacles responds. The scarf flaps on Oru's head turn.
    glass(199,.129,.017,1.762,.546)
    glass(213.81,.171,-.027,1.81,.783)
    contact(231,.076,-.068,'ratchet',1.65)
    rustle(222,259,.174,-.17)
    rustle(264,303,.143,-.39)
    rustle(281,326,.212,.066)
    gust(305,347,.238,-.16,.603,2.74,.419)
    # Star enters, circular wave reaches the hooks, the pressure needle
    # approaches the stop. Each side of the shackle protests in turn.
    crossing(314,389,-.62,.693,.44,.691)
    gust(351,393,.557,.84,.083,1.363,.857)
    glass(385.7,.831,.078,1.184)
    knock(387.63,.818,.037,.93)
    glass(389.916,.337,-.048,.928)
    for j in range(24):
        f = 386.64+rng.uniform(.01,23.14)
        contact(f,.041+.147*np.exp((386-f)*.168),rng.uniform(-.593,.663),
                'key',rng.uniform(.89,2.441))
    gust(386,443,.429,.3,-.155,.653,.317)
    call(394,2.49,.067,.603,True,.104,.13)
    for f,k,pan in [(411,.139,.07),(429,.288,-.09),(447,.176,.697),(462,.277,.648),
                    (473,.34,.633),(481,.149,.72),(497,.215,.44),(507,.339,.43)]:
        contact(f,k*.839,pan,'latch',1.336+np.sin(f*.228)*.173)
        contact(f+1.13,k*.74,pan-.096,'ratchet',.813)
    hinge(416,.891,.361,.006)
    hinge(458,.547,.441,.591,True)
    hinge(488,.744,.461,.49)
    rustle(477,504,.248,.034)
    # The axle falls for eight frames. Leave a distinct interval
    # between the glove taking the bar and the left heel hitting teak.
    rustle(508,528,.55,.149)
    contact(518.8,.561,.369,'ratchet',1.24)
    contact(519.94,.682,.498,'latch',1.089)
    contact(520.83,.443,.283,'ratchet',.829)
    gust(518.53,529,.628,.497,.414,2.726,.785)
    hinge(520.3,.187,.461,.419,True)
    knock(528,.924,.42,.859,True)
    glass(528.31,.335,.381,.84,.392)
    for f in (530.52,531.21,531.88,532.36,532.77):
        contact(f,.092,.424,'heel',1.839)
    hinge(529.8,.554,.45,.426)
    gust(528.24,550,.529,.317,.547,.691,.336)
    rustle(527.4,537.54,.489,-.117)
    rustle(533.8,553.71,.621,-.173)
    contact(543,.744,.145,'heel',.879)
    knock(543.2,.572,.183,.836)
    contact(548,.421,.234,'heel',1.073)
    glass(548.78,.179,.479,.875,.431)
    hinge(558,.477,.32,.405,True)
    rustle(569.8,599,.376,-.046)
    contact(574,.164,-.113,'heel',1.06)
    rustle(576,588,.296,-.066)
    contact(596,.498,-.097,'heel',.975)
    contact(603,.264,-.081,'heel',1.127)
    hinge(606,.386,.28,.425)
    glass(617.2,.126,.457,.789,.489)
    # A close leather creak, a small irregular double thump. The
    # mechanism has been wound from the inside all along.
    for f,s in [(632,.15),(654,.271),(678,.317),(698,.461),
                (716,.412),(738,.358),(758,.271),(796,.209),
                (904,.107),(942,.162),(967,.244),(989,.192),(1008,.27),(1025,.287),(1044,.328)]:
        pan = .318 if f<638 else .03 if f<805 else .38
        knock(f,s*.875,pan,1.053,True)
        knock(f+4.16,s*.518,pan,1.23,True)
        contact(f+.113,s*.529,pan,'ratchet',.824)
    hinge(637.8,.371,.414,.102)
    rustle(649,675,.304,-.247)
    hinge(669,.54,.46,-.064,True)
    gust(676,710,.241,-.084,.099,1.22,.763)
    glass(695,.286,.044,1.136,1.302)
    call(702,2.692,-.101,.128,True,.463,.84)
    contact(741.6,.262,.253,'ratchet',2.103)
    glass(748.5,.154,.264,1.759,.536)
    for i in range(21):
        t = clock(.14)
        u = t/t[-1]
        tone = hz(rng.uniform(478,2122)*(1+.344*u+.002*air(t,11,68)))
        add(701+rng.uniform(.124,87), np.sin(tone)*np.exp(-t/.0231)*contour(t,.012,.047),
            rng.uniform(.014,.058),rng.uniform(-.26,.39))
    # The distant voice reaches their carriage from above. Wind alone
    # bridges the look. A quiet catch in the sleeve precedes the squat.
    call(810,3.725,-.779,-.217,gain=.536,turn=.728)
    rustle(825,845,.287,.29)
    rustle(849,884,.324,-.292)
    contact(858,.074,-.356,'key',1.831)
    contact(904,.159,.302,'ratchet',1.584)
    rustle(895,921,.21,.164)
    hinge(918,.859,.355,.483)
    rustle(929,955,.461,.017)
    knock(950.96,.256,.081,.79,True)
    contact(953.06,.254,.147,'heel',.913)
    # The upward drive. The hand keeps the axle. The chamber vents
    # with a long hiss, then two smaller brass returns over the recoil.
    rustle(951,984,.472,.314)
    gust(955,1041,.468,.469,.306,1.427,.429)
    hinge(958.66,.934,.353,.432,True)
    contact(980,.139,.331,'ratchet',1.27)
    glass(1001,.23,.335,.957,1.083)
    call(1011,1.996,.42,.171,True,.363,.894)
    hinge(1026,.686,.34,.496)
    contact(1048,.159,.336,'ratchet',1.538)
    gust(1041,1078,.347,.347,.022,3.05,.803)
    contact(1064.34,.316,.024,'latch',1.298)
    glass(1070.61,.709,.097,1.311,1.28)
    knock(1071.18,.714,.044,.72)
    gust(1067,1127,.655,-.139,.711,1.191,.274)
    crossing(1061,1136,-.256,.713,.384,1.162)
    call(1078,2.364,-.004,.882,True,.668,.501)
    rustle(1071,1088,.338,-.547)
    hinge(1074,.314,.383,-.56,True)
    glass(1089.62,.141,-.592,.946,.698)
    for i in range(49):
        u = rng.uniform(.0,1.)
        contact(1071+44*u**2,.119*(1-u)**.564,rng.uniform(-.681,.581),
                'key',rng.uniform(1.53,2.866))
    rustle(1145,1173,.217,.314)
    hinge(1160,.541,.217,.591)
    glass(1189,.134,.638,1.067,.7)
    rustle(1194,1216,.316,.057)
    # Consonant-free breaths of air between the two calls.
    gust(1139,1201,.128,.1,-.19,2.219,.414)
    call(1156,3.422,-.24,.431,gain=.482,turn=.346)
    gust(1211,1307,.392,-.63,.694,.817,.293)
    for i in range(6):
        f = 1232+5.29*i
        crossing(f,f+54,-.84,.772,.082+i*.008,1.523+i*.129)
        contact(f+7,.104,-.688,'key',2.331+i*.088)
    call(1248,2.732,-.35,.851,True,.686,.838)
    gust(1271,1321,.337,-.195,.56,1.745,.719)
    # Reprise the parent's air column. At the nuzzle, leave just
    # a clock and a small sigh. The flame answers from the spire.
    call(1305,2.225,.71,.372,gain=.57,turn=.492)
    gust(1317,1369,.241,-.625,.368,1.449,.55)
    knock(1363.31,.193,.443,1.026,True)
    glass(1367,.187,.454,1.06,.534)
    crossing(1368,1398,.48,.007,.269,1.346)
    glass(1394.711,.526,-.012,1.167,1.118)
    contact(1395.6,.42,-.022,'latch',.695)
    call(1379,2.12,.286,.732,True,.565,.24)
    call(1386,2.417,.24,.188,gain=.46,turn=.824)
    gust(1396,1446,.148,-.483,.466,1.159,.419)
    # Wheel joints and the slow clock on the whale's brass hull.
    f = 90.82
    while f < 1269:
        away = max(0,1-abs(f-732)/79,1-abs(f-1068)/72)
        gain = .087*(1-.981*away)*(1.45 if f<190 else 1)
        contact(f,gain,-.213,'heel',.819)
        contact(f+1.793,gain*.776,.209,'heel',.692)
        f += 13.72+.331*np.sin(f*.017)+rng.uniform(-.29,.29)
    for start, end, gain, pan in ((4,88,.126,.34),(1327.78,1440,.143,.054)):
        for i,f in enumerate(np.arange(start,end,14.996)):
            contact(f,gain,pan,'ratchet',.814+.261*(i%2))
            contact(f+.344,gain*.811,pan,'latch',.607)

    # Dry flutter as each little tail catches a wake on the crossing.
    for j in range(6):
        rustle(1251+4.4*j,1257+4.4*j,.12,.208+j*.043)
        gust(1373+6.8*j,1387+6.8*j,.073,-.28,.07,2.178,.358)
    # A short return from the coach and a broader one in clear air.
    # Duck the floor noise for the catch, first blink and nuzzle.
    t = clock(N/SR)
    frame = t*FPS+FIRST
    on_deck = smooth((frame-141)/76)*smooth((1253-frame)/43)
    valley = (1-.371*np.exp(-((frame-519)/15)**2))
    valley *= (1-.71*np.exp(-((frame-735)/52)**2))
    valley *= (1-.64*np.exp(-((frame-1363)/21)**2))
    valley *= .896+.121*np.sin(t*1.522)+.114*np.cos(t*2.103)
    centre = mix.mean(axis=1)
    common = air(t,42,83)
    for i in range(2):
        for d,g in ((.0183,.109),(.0316,.078),(.0638,.043),(.126,.038)):
            delay = round(SR*d*(1+i*.23))
            mix[delay:,i] += g*centre[:-delay]*(.433+on_deck[delay:]*.333)
        tail = clock(.869)
        impulse = air(tail,216,2588)*np.exp(-tail/.18)*smooth((tail-.02)/.047)
        impulse /= np.linalg.norm(impulse)
        mix[:,i] += .144*signal.fftconvolve(centre,impulse)[:N]
        wind = .0131*air(t,68,241)+.0063*air(t,416,922)+.0023*air(t,1476,3511)
        wind *= (1.258+.148*air(t,.72,3.19)-.551*on_deck)
        axle = .0118*air(t,137,147)+.0063*air(t,339,423)+.0139*common
        axle *= (1+.119*air(t,2.23,4.14)+.163*np.sin(7.81*t))
        mix[:,i] += (wind+axle*on_deck)*valley
    result = signal.sosfilt(signal.butter(2,34,btype='high',fs=SR,output='sos'),mix,axis=0)
    result *= contour(t,.211,1.115)[:,None]
    if not np.isfinite(result).all():
        raise ArithmeticError('Non-finite sample in stereo mix')
    # Apply identical gain on both channels to keep the moving image.
    peak = np.max(np.abs(result),axis=1)
    result *= (.786*np.tanh(2.52*peak)/np.maximum(peak,1e-10))[:,None]
    return result


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('output',type=Path)
    p.add_argument('--take',type=Path)
    args = p.parse_args()
    take = (json.load(sys.stdin) if str(args.take)=='-' else json.loads(args.take.read_text())) if args.take else {}
    if (not isinstance(take, dict) or any(k not in ('performance','load','pass') for k in take)
            or take.get('performance','film')!='film' or take.get('load','heavy')!='heavy'
            or take.get('pass','color')!='color'):
        p.error('Choose a detailed color film take. The A/B study stays silent.')
    samples = studio()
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
