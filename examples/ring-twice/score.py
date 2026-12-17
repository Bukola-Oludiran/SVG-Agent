"""Ring Twice. Original procedural Foley and score. No external samples."""
from pathlib import Path
import numpy as np
from scipy.signal import butter,sosfilt
import base64,hashlib,io,json,wave
rng=np.random.default_rng(1081)
S=48000
out=Path('audio')
out.mkdir(exist_ok=True)
sounds={}
def time(seconds):return np.arange(round(S*seconds))/S
def note(t,f):
 return np.sin(2*np.pi*(t*f if np.isscalar(f) else np.cumsum(f)/S))
def noise(t,a,b):
 y=sosfilt(butter(2,[a,b],fs=S,btype='band',output='sos'),rng.normal(size=len(t)))
 return y/y.std()
def put(name,x,level,attack=.002,release=.03):
 t=np.arange(len(x))/S
 y=x*level/max(1e-6,abs(x).max())*np.minimum(1,t/attack)*np.minimum(1,t[::-1]/release)
 data=io.BytesIO()
 with wave.open(data,'wb') as w:
  w.setparams((1,2,S,0,'NONE','NONE'))
  w.writeframes((y*32760).astype('<i2').tobytes())
 raw=data.getvalue()
 sounds[name]={'hash':hashlib.sha256(raw).hexdigest(),'wav':base64.b64encode(raw).decode()}
def bells(name,f,span,level):
 t=time(span)
 x=sum(v*note(t,f*k)*np.exp(-t*d/span) for k,v,d in [(1,.8,4),(1.003,.35,4.1),(2.61,.51,8),(4.82,.18,15),(6.6,.1,24),(.5,.26,11)])
 x+=.35*noise(t,470,6900)*np.exp(-t*65)+.52*note(t,185)*np.exp(-t*50)
 if f<250:
  x+=1.3*note(t,73+36*np.exp(-t*13))*np.exp(-t*4)+.38*noise(t,36,190)*np.exp(-t*4)
 put(name,x,level,.0007,.21)
bells('bell',1234,1.54,.46)
bells('brass',154,2.62,.74)
bells('floor',668,1.17,.34)
t=time(22)
put('sea',(1+.35*note(t,.25))*noise(t,96,660)+.29*noise(t,800,2260)+.45*note(t,63),.088,.32,.44)
t=time(.98)
freq=75+24*t+2*note(t,5)
zz=sum(note(t,k*freq)/k for k in range(1,11))+.47*noise(t,230,820)
put('snore',zz*(.71+.29*note(t,19+6*t))*np.sin(t*3.2)**.9,.229,.08,.09)
t=time(.73)
put('whistle',note(t,677+143*np.exp(-t*10)-150*t+5*note(t,5))+.15*noise(t,400,990),.085,.12,.28)
t=time(.44)
put('swish',noise(t,310,2000)*np.sin(np.pi*t/.44)**2,.4)
t=time(.47)
put('smack',(.6*noise(t,500,7100)+note(t,86+200*np.exp(-t*18)))*np.exp(-t*16),.69)
t=time(.22)
put('click',(note(t,202)+noise(t,1310,4100)*.5)*np.exp(-t*53),.18)
t=time(.64)
put('rubber',note(t,270+212*np.sin(6*t)+18*note(t,7))+.28*note(t,590+430*np.sin(6*t)),.092,.17,.27)
t=time(1.65)
put('drag',noise(t,55,570)*(.43+.14*note(t,13))+.49*note(t,122+21*t+4*note(t,19))+.15*note(t,377+22*t),.34,.26,.05)
t=time(1.46)
put('whizz',note(t,420+590*np.sin(t*2.15)+17*note(t,11))+.19*noise(t,330,3090),.115,.07,.12)
t=time(1.42)
for i,f in enumerate([98,146.83,196,246.94,293.66,349.23,369.99,440,587.33]):
 x=note(t,f)+.45*note(t,2*f)*np.exp(-t*3)+.29*note(t,f*3.005)+.08*note(t,f*5)
 put('pluck'+str(i),x*np.exp(-t*(4+i*.24)),.14)
events=[]
def cue(frame,sound,gain=1,pan=0):
 name='cue-'+str(len(events))
 events.append(({'id':name,'frame':frame},{'id':'sound-'+str(len(events)),'cue':name,'source':sound,'gain':gain,'pan':pan}))
cue(0,'sea')
for f in [3,323]:cue(f,'snore',1,-.38);cue(f+25,'whistle',1,-.38)
for f in [49,378]:cue(f,'snore',.67,-.33)
for f,i in [(0,0),(14,1),(26,2),(42,4),(56,3),(75,0),(84,2),(96,1),(217,0),(227,1),(239,3),(251,5),(304,2),(314,1),(325,0),(381,0),(392,1),(400,2),(414,3),(422,5),(431,6),(441,7)]:
 cue(f,'pluck'+str(i),.86)
cue(31,'rubber',.6,.45)
for i,f in enumerate([68,108,121,133,143,151,159,174,188,201,208,215,230,246,254]):
 cue(f,'bell',.85 if i<7 else .61,.36)
 cue(f+2,'click',.79,.42)
cue(250,'swish',.45)
cue(264,'swish',.77)
cue(270,'smack',.92,.18)
cue(270,'floor',.92,.44)
cue(280,'smack',.78,.89)
for f,v in [(280,1),(286,.66),(290,.44),(293,.25)]:cue(f,'floor',v,.81)
cue(366,'drag',.8,.5)
cue(405,'smack',.75,.46)
cue(411,'rubber',.7,.51)
cue(461,'brass',1,.13)
cue(461,'smack',.49,.2)
cue(466,'whizz',.72,-.4)
for f,v in [(463,.8),(465,.56),(468,.48),(472,.23)]:cue(f,'floor',v,-.1)
for i in [0,2,3,4,7]:cue(486,'pluck'+str(i),.93)
cue(502,'smack',.55,-.38)
cue(511,'click',1,-.36)
cue(513,'pluck8',.98)
for name,delay in [('original',0),('revised',4)]:
 data={'version':1,'sampleRate':S,'cues':[dict(c,frame=c['frame']+(delay if c['frame']>=461 else 0)) for c,s in events],
  'clips':[s for c,s in events],'sources':[{'id':n,'hash':v['hash'],'terms':'Original synthesis for Ring Twice'} for n,v in sounds.items()],'media':list(sounds.values())}
 (out/(name+'.json')).write_text(json.dumps(data))
