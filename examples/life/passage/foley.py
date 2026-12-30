"""Original mechanical effects for Where the River Climbs.
Use Python, NumPy and SciPy. The only input is the event list from sound.mts.
Noise excitation, inharmonic decays and a short room impulse supply the sound.
"""
from pathlib import Path
import argparse, json, wave
import numpy as np
from scipy import signal

def effects(plan):
    sr=plan['sampleRate']
    rate=plan['rate']
    samples=round(sr*plan['frames']/rate)
    rng=np.random.default_rng(508326)
    track=np.zeros((samples,2))
    def seconds(duration):
        return np.arange(round(sr*duration))/sr
    def noise(t,lo,hi):
        sos=signal.butter(2,[lo,hi],btype='bandpass',fs=sr,output='sos')
        x=signal.sosfilt(sos,rng.normal(size=len(t)))
        return x/(np.std(x)+1e-8)
    def skin(t,d=.02,fade=.06):
        return np.minimum(t/d,1)**1.36*np.minimum((t[-1]-t)/fade,1)**1.56
    def noise_hit(t,lo,hi,fall,rise=.00043):
        return noise(t,lo,hi)*np.exp(-t/fall)*(1-np.exp(-t/rise))
    def resonances(t,modes,jitter=.002):
        w=np.zeros_like(t)
        for f,amplitude,decay in modes:
            freq=f*(1+rng.uniform(-jitter,jitter))
            w+=amplitude*np.sin(2*np.pi*freq*t+rng.uniform(-.15,.15))*np.exp(-t/decay)
        return w*(1-np.exp(-t/.00054))
    def add(x,start,volume,pan):
        at=round(sr*(start-1)/rate)
        n=min(len(x),samples-at)
        for i,u in enumerate([-1,1]):
            track[at:at+n,i]+=volume*x[:n]*np.sqrt(.5*(1+u*pan))
    def detent(k,t):
        if k in ['tooth','tick','tock']:
            p={'tooth':1.326,'tick':.842,'tock':.637}[k]
            s=.74 if k=='tooth' else .68
            w=noise_hit(t,864*p,6868*p,.0031)*.225
            w+=resonances(t,[(731*p,.169,.018),(1606*p,.251,.013),(2398*p,.178,.029),
                (3617*p,.111,.0156),(6406*p,.041,.011)],.021 if k=='tooth' else .003)
            b=np.maximum(0,t-(.0094 if k=='tooth' else .0186))
            w+=noise_hit(b,864,4322,.003)*.17+resonances(b,[(443*p,.132,.023),(1982*p,.1,.014)])
            if k!='tooth':
                w+=resonances(t,[(243*p,.19,.05),(409*p,.091,.036)])
            return w*s*.91
        r={'pinch':1.317,'edge':.943,'jingle':1.22,'dock':.743,'stop':.833,
           'free':1.19,'latch':.641,'release':1.136}[k]
        modes=[(387,.204,.057),(621,.143,.066),(1096,.167,.085),(1872,.121,.105),
               (3106,.095,.065),(5764,.074,.069)]
        bright=k in ('edge','jingle','pinch','release')
        w=noise_hit(t,610,8031,.0067)*.175
        w+=resonances(t,[(f*r,a,d*(1.55 if bright else .61)) for f,a,d in modes],.009)
        if not bright:
            w+=resonances(t,[(176,.28,.048),(267,.192,.035),(392,.202,.02)])
            w+=noise_hit(t,167,782,.013)*.193
        if k in ('dock','latch','jingle'):
            w+=noise_hit(np.maximum(0,t-.034),721,3637,.0098)*.163
        return w
    def mechanical(kind,span):
        t=seconds(span if span else .768)
        def scuff():
            # Loose grit follows the hard tap of a leading sole.
            delay=rng.uniform(.009,.048)
            z=np.maximum(0,t-delay)
            w=noise_hit(z,693,3872,.027,.009)*.093
            w+=noise_hit(t,2491,7682,.004)*.087
            return w*(.816+.173*noise(t,36,69))
        if kind=='boot':
            # Two layers of leather, a hollow sole and a soft heel pad.
            size=rng.uniform(.913,1.097)
            w=.244*noise_hit(t,47,219,.048)+.081*noise_hit(t,341,1386,.026)
            w+=resonances(t,[(65*size,.228,.094),(114*size,.177,.068),(274*size,.119,.036)],.067)
            w+=.044*noise_hit(t,1134,3414,.024,.005)
            return .693*w+.673*scuff()
        if kind=='impact':
            shake=2*np.pi*np.cumsum(47+69*np.exp(-t/.067))/sr
            w=.343*np.sin(shake)*np.exp(-t/.181)*(1-np.exp(-t/.012))
            w+=noise_hit(t,61,367,.105,.011)*.151+noise_hit(t,384,1767,.071,.03)*.063
            w+=resonances(t,[(88,.263,.268),(162,.142,.201),(295,.081,.143),(918,.041,.187)])
            return w*skin(t,.012,.319)
        if kind=='glass':
            s=rng.uniform(.967,1.043)
            return (resonances(t,[(561*s,.113,.147),(1368*s,.157,.219),
                (1864*s,.112,.133),(3067*s,.096,.177),(5043*s,.044,.109)],.003)
                +noise_hit(t,1682,8274,.017)*.083)*skin(t,.0043,.181)
        if kind=='dip':
            u=2*np.pi*np.cumsum(362+1767*(1-np.exp(-t/.081)))/sr
            w=.258*np.sin(u)*np.exp(-t/.051)*(1-np.exp(-t/.002))
            w+=.127*noise_hit(t,128,576,.081)+.112*noise_hit(t,1643,7949,.052,.006)
            return w
        if kind in ('skim','drops'):
            foam=kind=='skim'
            w=noise(t,419,1632)*(.041 if foam else .017)+noise(t,2044,8173)*.0367
            # A spray of individual air pockets collapsing in the water.
            for _ in range(round(len(t)*(.0042 if foam else .0031))):
                i=int(rng.uniform(.001,.99)*len(t))
                z=t[:min(round(.068*sr),len(t)-i)]
                a=rng.uniform(0,1)
                f=587+3981*a
                u=2*np.pi*f*(z+rng.uniform(.418,6.26)*z*z)
                v=np.exp(-z/(.0062+.013*(1-a)))*(1-np.exp(-z/.00163))
                w[i:i+len(z)]+=rng.uniform(.019,.081)*np.sin(u)*v
            return w*skin(t,span*(.39 if foam else .144),span*.609)
        if kind in ('rise','rush','draw'):
            u=t/span
            up=kind!='rush'
            env=skin(t,span*(.668 if up else .458),span*(.332 if up else .542))
            curve=u**2 if up else 1-u
            w=.052*noise(t,122,621)+.024*noise(t,932,3422)
            w+=.064*noise(t,79,251)*(.87+.11*noise(t,11,23))
            if kind=='rise':
                fall=2*np.pi*np.cumsum(181+rng.uniform(381,589)*curve)/sr
                w+=.063*np.sin(fall+.54*noise(t,37,85))+.057*noise(t,348,2246)
                w+=.068*noise(t,617,2162)*(.71+.29*np.sin(2*np.pi*26*t))
            elif kind=='draw':
                w+=noise(t,43,149)*.115
                slip=2*np.pi*np.cumsum(53+192*curve)/sr
                w+=.063*np.sin(slip+.27*noise(t,11,37))+.027*np.sin(2.386*slip)
            else:
                w+=noise(t,53,146)*.119+noise(t,361,945)*.052
            return w*env
        if kind in ('heel','toe','wood','hand'):
            r={'heel':.836,'toe':1.212,'wood':.68,'hand':1.457}[kind]
            w=noise_hit(t,51*r,286*r,.035)*.257+noise_hit(t,498*r,1874*r,.014)*.103
            w+=resonances(t,[(89*r,.175,.082),(138*r,.215,.049),(277*r,.112,.038),(463*r,.053,.026)],.077)
            if kind=='hand':
                w+=noise_hit(t,1367,4322,.016)*.114
            if kind=='heel':return .59*w+.78*scuff()+noise_hit(t,331,2247,.011)*.134
            return w*(.81 if kind=='toe' else .959)
        if kind in ('cloth','leather','seat'):
            u=t/span
            flutter=.67+.163*noise(t,6,22)
            w=noise(t,236,937)*.094+noise(t,1155,4125)*.036
            if kind=='cloth':return w*skin(t,span*.48,span*.52)*flutter*.726
            f=(171+112*u+28*np.sin(u*7.84))*(1+.046*noise(t,9,34))
            p=2*np.pi*np.cumsum(f)/sr
            w+=.12*np.tanh(1.27*np.sin(p)+.37*np.sin(2.27*p))+.045*noise(t,77,286)
            return w*skin(t,.1*span,span*.735)*flutter
        if kind in ('wing','pinion'):
            # Hinges drive the leading edge. A softer rustle and a line of
            # small metal clicks trail the pressure wave by a few ms.
            v=t/span
            main=kind=='wing'
            rise=.32 if main else .56
            env=skin(t,span*rise,span*(1-rise))
            a=.35+.3*np.cos(4.7*v-.347)
            slip=2*np.pi*np.cumsum(121-51*v+21*np.sin(v*5.83))/sr
            w=(noise(t,88,396)*.135+np.sin(slip)*.097) if main else .132*noise(t,361,1137)
            w+=.037*noise(t,1169,4591)*(.57+.16*noise(t,21,57))
            for j in range(4):
                b=np.maximum(0,t-(.009+j*.0147)*(.93+.12*rng.random()))
                w+=resonances(b,[(1206+j*85,.061,.015),(2741+j*121,.031,.016)],.041)
            return w*env*(.831+.274*a)
        if kind=='valve':
            return (noise_hit(t,1643,5871,.0047)*.172+
                resonances(t,[(1531,.213,.017),(2858,.13,.04),(5731,.063,.016)],.012))
        if kind=='clutch':
            w=noise_hit(t,215,5841,.012)*.193
            w+=resonances(t,[(137,.293,.041),(336,.182,.04),(644,.222,.034),(1277,.213,.015),(3481,.113,.017)])
            return w+detent('tooth',np.maximum(0,t-.027))*.73
        if kind in ('wind','return','unfold','rattle'):
            u=t/span
            v=(.147+np.sin(u*np.pi)**.633)*(1.23-.57*u)
            if kind=='return':v=v[::-1]
            size={'wind':1,'return':1.392,'unfold':.763,'rattle':2.57}[kind]
            phase=2*np.pi*np.cumsum((14.1+38*v)*size)/sr
            teeth=np.maximum(np.cos(phase),0)**6
            friction=(.058*noise(t,172,594)+.027*noise(t,819,3331))
            ripple=.034*np.sin(phase*7+.381*np.sin(phase))+.021*np.sin(phase*12.337)
            shimmer=.052*noise(t,1287,5913)*teeth
            w=(friction+ripple)*(1+.232*noise(t,7,26))+shimmer
            return w*v*skin(t,.094*span,.21*span)*1.01
        if kind=='whistle':
            # An air valve in the beak. Give the attack a breath, bend
            # down through the close and let the release flutter.
            u=t/span
            lip=rng.uniform(.896,1.073)
            f=(1846+784*np.sin(.338+rng.uniform(3.915,5.012)*u)+71*np.sin(31*u))*(1+.0081*noise(t,19,91))*lip
            p=2*np.pi*np.cumsum(f)/sr
            w=.159*np.sin(p)+.024*np.sin(2.026*p)+.064*noise(t,1374,7041)
            return w*skin(t,span*.312,span*.58)*(.85+.114*np.sin(t*166))
        if kind=='bloom':
            # Air and the high ringing edge of the window.
            u=t/span
            slip=2*np.pi*np.cumsum(495+933*(1-np.exp(-u*5.14)))/sr
            w=.032*noise(t,374,1486)+.028*noise(t,1625,5611)
            w+=.038*np.sin(slip+.212*noise(t,32,105))
            w+=resonances(t,[(1391,.059,.538),(2151,.093,.671),(2154,.044,.706),(3663,.061,.363)],.00067)
            return w*skin(t,.264,span-.26)
        return detent(kind,t)
    for e in plan['events']:
        add(mechanical(e['kind'],e['seconds']),e['frame'],e['gain'],e['pan'])
    # Early reflections off the arcade, water and glass.
    direct=track.copy()
    for j,duration in enumerate([.0181,.0277,.0446,.0576,.0784,.1246,.1971]):
        n=round(duration*sr)
        track[n:]+=direct[:-n,::(-1 if j%2 else 1)]*(.151*.734**j)
    t=seconds(1.713)
    room=np.mean(direct,axis=1)
    for i in range(2):
        air=noise(t,143,4542)*np.exp(-t/.391)*skin(t,.048,.041)
        impulse=air/np.linalg.norm(air)
        track[:,i]+=.219*signal.fftconvolve(room,impulse)[:samples]
        span=np.arange(samples)/sr
        breeze=noise(span,65,244)*.0049+noise(span,371,1023)*.0033+noise(span,1681,5739)*.00094
        # The pools below the aqueduct are quieter in the stretched
        # jump. The sluices on either side grow louder on the climb.
        sec=span
        def sweep(a,b):
            q=np.clip((sec-a)/(b-a),0,1)
            return q*q*(3-2*q)
        open_water=sweep(2.24,4.54)*(1-sweep(11.87,12.824))+sweep(13.682,14.02)
        bed=(.0083*noise(sec,86,319)+.0045*noise(sec,491,1571)+.0021*noise(sec,2174,5938))
        river=sweep(14.741,17.927)*(1-sweep(18.614,20.134))+.53*sweep(21.6,23.478)
        mist=(.0194*noise(sec,65,349)+.0103*noise(sec,479,1513)+.0066*noise(sec,1825,6194))
        breeze+=bed*open_water+mist*river*(1+.145*noise(sec,.83,2.834))
        breeze+=(sweep(1.57,2.427)-sweep(5.43,6.28))*.0043*noise(sec,111,183)
        late=sweep(22.087,23.583)
        breeze+=late*(.009*noise(sec,83,94)+.005*noise(sec,153,159)+.0032*noise(sec,473,487))
        track[:,i]+=breeze*(1+.17*noise(span,.22,.69))
    track=signal.sosfilt(signal.butter(2,45,'highpass',fs=sr,output='sos'),track,axis=0)
    track*=skin(np.arange(samples)/sr,.093,.57)[:,None]
    # A gentle, linked peak limiter. Keep transient headroom for AAC.
    peak=np.max(np.abs(track))
    track=np.tanh(track*1.233/peak)
    true_peak=np.max(np.abs(signal.resample_poly(track,4,1,axis=0)))
    track*=.729/true_peak
    return track

def render(plan,out):
    samples=effects(plan)
    if out.exists():raise FileExistsError(out)
    with wave.open(str(out),'wb') as f:
        f.setnchannels(2)
        f.setsampwidth(2)
        f.setframerate(plan['sampleRate'])
        f.writeframes(np.rint(samples*32767).astype('<i2').tobytes())
    print(len(samples),'stereo samples across',len(plan['events']),'events')

if __name__=='__main__':
    cmd=argparse.ArgumentParser(description=__doc__)
    cmd.add_argument('events',type=Path)
    cmd.add_argument('wav',type=Path)
    a=cmd.parse_args()
    render(json.loads(a.events.read_text()),a.wav)
