"""Original mechanical effects for The First Tick.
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
    rng=np.random.default_rng(694277)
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
            b=np.maximum(0,t-(.0094 if k=='tooth' else .0191))
            w+=noise_hit(b,864,4322,.003)*.17+resonances(b,[(443*p,.132,.023),(1982*p,.1,.014)])
            return w*s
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
        t=seconds(span if span else (4.72 if kind=='strike' else .768))
        if kind in ('heel','toe','wood','hand'):
            r={'heel':.836,'toe':1.212,'wood':.68,'hand':1.457}[kind]
            w=noise_hit(t,51*r,286*r,.035)*.257+noise_hit(t,498*r,1874*r,.014)*.103
            w+=resonances(t,[(89*r,.175,.082),(138*r,.215,.049),(277*r,.112,.038),(463*r,.053,.026)],.077)
            if kind=='hand':
                w+=noise_hit(t,1367,4322,.016)*.114
            return w*.972
        if kind in ('cloth','leather','seat'):
            u=t/span
            flutter=.67+.13*noise(t,6,22)
            w=noise(t,236,937)*.094+noise(t,1155,4125)*.036
            if kind=='cloth':return w*skin(t,span*.48,span*.52)*flutter
            f=(171+112*u+28*np.sin(u*7.84))*(1+.046*noise(t,9,34))
            p=2*np.pi*np.cumsum(f)/sr
            w+=.12*np.tanh(1.27*np.sin(p)+.37*np.sin(2.27*p))+.045*noise(t,77,286)
            return w*skin(t,.1*span,span*.735)*flutter
        if kind=='slide':
            v=np.sin(np.pi*t/span)**1.3
            p=2*np.pi*np.cumsum(938+294*v+75*noise(t,8,52))/sr
            w=noise(t,543,1873)*.067+noise(t,2932,7329)*.027+.061*np.sin(p)
            return w*v*(.79+.16*noise(t,7,29))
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
            return w*v*skin(t,.094*span,.21*span)*1.37
        if kind=='whirr':
            # An air valve opens in the brass beak. Let the whistle
            # slip while the cams chatter against it.
            u=t/span
            f=(2017+911*np.sin(1.31+u*4.4)+71*np.sin(u*23))*(1+.024*noise(t,20,106))
            p=2*np.pi*np.cumsum(f)/sr
            w=.193*np.sin(p)+.063*np.sin(2.04*p)+.054*noise(t,1566,7153)
            return w*skin(t,.038,.17)*(.715+.19*np.sin(t*112))
        if kind=='strike':
            modes=[(171,.125,.884),(337,.194,.856),(419.4,.168,1.053),(518.6,.467,1.137),
                (520.56,.151,1.13),(780.2,.134,.798),(1022.1,.141,.941),(1393,.093,.635),
                (2148,.104,.457),(2622,.069,.34),(3661,.074,.134),(6071,.047,.066)]
            w=resonances(t,modes,.00093)*(1-np.exp(-t/.0096))
            w+=noise_hit(t,333,4471,.0111)*.136+resonances(t,[(312,.216,.049),(161,.194,.11)])
            return w*skin(t,.001,.581)*.892
        return detent(kind,t)
    for e in plan['events']:
        add(mechanical(e['kind'],e['seconds']),e['frame'],e['gain'],e['pan'])
    # Early reflections off the window, floor and case.
    direct=track.copy()
    for j,duration in enumerate([.0181,.0277,.0446,.0576,.0784,.1246]):
        n=round(duration*sr)
        track[n:]+=direct[:-n,::(-1 if j%2 else 1)]*(.177*.772**j)
    t=seconds(.807)
    room=np.mean(direct,axis=1)
    for i in range(2):
        air=noise(t,143,4542)*np.exp(-t/.179)*skin(t,.048,.041)
        impulse=air/np.linalg.norm(air)
        track[:,i]+=.146*signal.fftconvolve(room,impulse)[:samples]
        span=np.arange(samples)/sr
        breeze=noise(span,65,244)*.0059+noise(span,371,1023)*.0035+noise(span,1681,5739)*.0011
        track[:,i]+=breeze*(1+.17*noise(span,.22,.69))
    track=signal.sosfilt(signal.butter(2,45,'highpass',fs=sr,output='sos'),track,axis=0)
    track*=skin(np.arange(samples)/sr,.173,.429)[:,None]
    # A gentle, linked peak limiter. Keep transient headroom for AAC.
    peak=np.max(np.abs(track))
    track=np.tanh(track*1.687/peak)
    true_peak=np.max(np.abs(signal.resample_poly(track,4,1,axis=0)))
    track*=.681/true_peak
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
