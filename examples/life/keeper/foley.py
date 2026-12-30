"""Original mechanical effects for The Last Minute of Night.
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
        if kind=='knock':
            # Hollow enamel with a small click leading it. The steel
            # note dies on contact with the spring.
            w=detent('edge',t)*.654+noise_hit(t,128,1674,.018)*.118
            w+=resonances(t,[(239,.191,.094),(716,.139,.051),(972,.231,.097),
                             (1626,.092,.121),(2693,.049,.036)],.009)
            return w*skin(t,.001,.126)
        if kind=='miss':
            u=t/span
            s=2*np.pi*np.cumsum(76+642*np.exp(-t/.093)+25*np.sin(124*t)*np.exp(-t/.124))/sr
            w=.146*np.sin(s)+.069*np.sin(1.817*s+.123*np.sin(s))+.049*np.sin(2.87*s)
            w+=noise(t,174,1773)*.073
            return w*skin(t,.022,.432)*np.exp(-t/.162)
        if kind in ('body','gate','breach'):
            wet=kind=='breach'
            u=t/span
            k=1.16 if wet else 1.41 if kind=='gate' else .831
            w=noise_hit(t,42,148,.386,.043)*.174+noise_hit(t,102,316,.091,.014)*.116
            w+=resonances(t,[(54*k,.221,.568),(83*k,.156,.39),(163*k,.093,.61),
                    (342*k,.032,.872),(467*k,.04,.791),(682*k,.028,.429)])
            w+=noise(t,51,106)*.065*skin(t,.263,span-.2)
            if wet:
                # A broad hiss and the higher spray break apart.
                w+=skin(t,.215,span*.678)*(.066*noise(t,185,617)+.049*noise(t,639,2981)
                        +.037*noise(t,2249,7391))*(1+.12*noise(t,6,31))
                w+=noise_hit(t,2417,6431,.147,.054)*.087
            elif kind=='gate':
                w+=noise_hit(t,117,727,.621,.027)*.107
                w+=resonances(t,[(508,.051,.6),(1471,.039,.35),(1941,.053,.418)])
            return w*skin(t,.014,.537)
        if kind=='rigging':
            u=t/span
            w=noise(t,61,156)*.121+noise(t,384,1145)*.047
            for _ in range(9):
                b=np.maximum(0,t-span*rng.uniform(.018,.728))
                w+=noise_hit(b,183,1727,.012)*.087+resonances(b,[(238,.099,.05),(486,.074,.041),(1237,.059,.039)],.128)
            w+=.042*np.sin(np.cumsum((143+49*u+19*np.sin(37*u)+6*noise(t,11,34))*2*np.pi)/sr)
            return w*skin(t,span*.36,span*.636)
        if kind=='breath':
            u=t/span
            air=.039*noise(t,185,717)+.052*noise(t,1246,3046)+.026*noise(t,4271,7691)
            air*=.849+.296*noise(t,3,16)
            return air*skin(t,span*.41,span*.521)
        if kind.startswith('lip-'):
            # Unpitched aspiration into three curved air calls. Pressure,
            # turbulent jitter and a moving lower lip shape each attack.
            u=t/span
            bend={'lip-in':(1071,519,-376),'lip-out':(1462,156,-574),'lip-run':(1146,557,-125)}[kind]
            a,b,c=bend
            freq=a+b*(1-np.exp(-u*7))+c*u**1.46+17*np.sin(33*u)
            freq+=.004*freq*noise(t,17,55)
            phase=2*np.pi*np.cumsum(freq)/sr
            air=(.026*noise(t,907,2523)+.011*noise(t,2924,5929))*skin(t,.025,.058)
            w=.174*np.sin(phase)+.013*np.sin(2*phase+.71)+.005*np.sin(3*phase)
            w*=skin(t,.06,.128)*(.924+.051*np.sin(38*u))
            return w+air
        if kind=='zip':
            u=t/span
            phase=np.cumsum(2*np.pi*(428+2071*(1-u)**2.4+73*noise(t,8,36)))/sr
            w=.046*np.sin(phase+.264*noise(t,11,141))+.068*noise(t,647,2934)+.071*noise(t,173,553)
            return w*skin(t,.46*span,.54*span)
        if kind=='flick':
            u=t/span
            k=rng.uniform(.734,1.191)
            w=resonances(t,[(1681*k,.11,.061),(2646*k,.086,.042),(4372*k,.063,.061)],.004)
            w+=noise_hit(t,1680,7210,.022,.003)*.082
            p=2*np.pi*np.cumsum((733+2251*(1-np.exp(-u*8)))*k)/sr
            return (w+.045*np.sin(p)*np.exp(-u*4.4))*skin(t,.009,.071)
        if kind=='deep':
            # Low pressure call with a rolling formant and a split
            # upper resonance. Keep the low end present on small speakers.
            u=t/span
            drift=1+.013*noise(t,4,19)+.003*noise(t,41,127)
            f=(76+71*np.sin(3.37*u+.06)+31*u+16*np.cos(12*u+.34)*u)*drift
            a=2*np.pi*np.cumsum(f)/sr
            upper=2.72-.43*np.exp(-((u-.674)/.231)**2)
            b=2*np.pi*np.cumsum(f*upper)/sr
            w=.123*np.sin(a)+.061*np.sin(2*a-.23*np.sin(b))+.109*np.sin(b)
            w+=.043*np.sin(b*1.752+.357*np.sin(a))+.067*noise(t,55,127)+.021*noise(t,287,581)
            w*=1+.041*noise(t,4,16)
            return w*skin(t,span*.312,span*.681)
        if kind=='toll':
            # Modal pairs beat against one another in the bronze.
            w=resonances(t,[(118.4,.175,1.143),(119,.077,1.351),(236.6,.178,1.34),
                (237.9,.082,1.36),(285.7,.142,1.14),(351.2,.093,.74),(474.3,.143,.87),(591.79,.036,.8),
                (793.1,.078,.681),(799.7,.052,.595),(1252,.037,.459),(2023,.027,.317)],.00034)
            w+=noise_hit(t,75,517,.035,.001)*.147+noise_hit(t,619,2231,.036,.009)*.113
            return w*skin(t,.004,.83)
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
        breeze=noise(span,65,244)*.0068+noise(span,371,1023)*.0033+noise(span,1681,5739)*.00094
        # The rush in the gateway falls away on the reverse angle.
        # The two halves of the sky have independent eddies.
        sec=span
        def sweep(a,b):
            q=np.clip((sec-a)/(b-a),0,1)
            return q*q*(3-2*q)
        gate=1-sweep(1.783,3.46)
        hiss=noise(sec,58,204)*.022+noise(sec,501,1387)*.01+noise(sec,1873,7469)*.0041
        breeze+=hiss*(gate+.743*(sweep(28.86,29.3)-sweep(30.177,32.372)))
        distant=noise(sec,79,87)*.012+noise(sec,142,156)*.008+noise(sec,457,501)*.0032
        breeze+=distant*(.31*gate+sweep(3.7,6.8)-sweep(9.8,12.34)+.627*sweep(23.21,25.93))
        sky=noise(sec,72,266)*.0074+noise(sec,117,761)*.0037+noise(sec,2314,7512)*.00146
        breeze+=sky*(1-.821*(sweep(12,14.44)-sweep(20.111,22.7)))
        breeze+=(noise(sec,261,368)*.002+noise(sec,644,661)*.001666)*sweep(27.482,32.74)
        # A handful of long reflections from the other bank.
        for delay,level in [(0.438,.083),(0.841,.045),(1.381,.026)]:
            n=round(delay*sr)
            track[n:,i]+=direct[:-n,1-i]*level
        track[:,i]+=breeze*(1+.17*noise(span,.22,.69))
    track=signal.sosfilt(signal.butter(2,45,'highpass',fs=sr,output='sos'),track,axis=0)
    track*=skin(np.arange(samples)/sr,.082,.721)[:,None]
    # A gentle, linked peak limiter. Keep transient headroom for AAC.
    peak=np.max(np.abs(track))
    track=np.tanh(track*1.452/peak)
    true_peak=np.max(np.abs(signal.resample_poly(track,4,1,axis=0)))
    track*=.795/true_peak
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
