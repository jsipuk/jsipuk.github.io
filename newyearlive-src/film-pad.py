# The film's opening and closing bed: a slow E major pad, a bell as each part of the world turns over, and the rush of the dive.
import numpy as np, wave
from scipy.signal import butter, sosfilt, fftconvolve
SR=48000; N=SR*231; t=np.arange(N)/SR; rng=np.random.default_rng(27)
def env(a,b,c,d): return np.interp(t,[a,b,c,d],[0,1,1,0])**1.5
out=np.zeros((N,2))
def pad(e,notes,g):
    m=np.nonzero(e)[0]; i=slice(m[0],m[-1]+1); tt=t[i]
    for k,f in enumerate(notes):
        for ch in (0,1):
            v=sum(np.sin(2*np.pi*f*h*(1+d)*tt+rng.uniform(0,6.28))*a for h,a in ((1,1),(2,.32),(3,.12),(4,.05)) for d in (-.0016,.0011+.0004*ch))
            out[i,ch]+=v*e[i]*g/(1+k*.35)*(1+.25*np.sin(2*np.pi*(.07+.013*k)*tt+k+ch))
E=[82.41,123.47,164.81,246.94,329.63,415.30]
pad(env(0,5,14,17.6),E,.030); pad(env(216,221.5,226,230.8),[82.41,123.47,207.65,246.94,329.63,493.88],.030)
def bell(at,f,g,pan):
    n=int(SR*3.6); s=int(at*SR); n=min(n,N-s); x=np.arange(n)/SR
    v=sum(a*np.sin(2*np.pi*f*r*x)*np.exp(-x*k) for r,a,k in ((1,1,1.2),(2.0,.5,1.8),(3.01,.25,2.8),(5.4,.1,5)))*np.minimum(1,x/.004)
    out[s:s+n,0]+=v*g*(1-pan); out[s:s+n,1]+=v*g*pan
for k,(at,f) in enumerate([(1.0,659.26),(2.2,987.77),(3.3,830.61),(4.2,1318.5),(5.2,987.77),(6.1,1661.2),(7.0,1318.5),(8.0,987.77),(8.9,1661.2),(9.8,1975.5),(10.7,1318.5),(11.5,2637)]): bell(at,f,.030,.7-.4*k/11)
for at,f in ((221.6,1318.5),(222.2,1661.2),(222.8,1975.5),(223.6,2637),(226.0,1318.5)): bell(at,f,.030,.5)
# the dive: wind that opens up, then drops away as the city appears
m=slice(int(11.8*SR),int(18.6*SR)); x=t[m]; w=rng.standard_normal((len(x),2)); lo=sosfilt(butter(2,420,fs=SR,output='sos'),w,axis=0); hi=sosfilt(butter(2,[700,3800],'band',fs=SR,output='sos'),w,axis=0)
g=np.interp(x,[11.8,14.5,16.5,17.0,18.6],[0,.35,1,.7,0])**1.7; out[m]+=(lo*.55+hi*.13*g[:,None])*g[:,None]
m=slice(int(218.2*SR),int(222.8*SR)); x=t[m]; w=sosfilt(butter(2,900,fs=SR,output='sos'),rng.standard_normal((len(x),2)),axis=0); out[m]+=w*(np.interp(x,[218.2,219.8,220.4,222.8],[0,.6,.6,0])**1.6)[:,None]*.32
ir=rng.standard_normal((int(SR*2.6),2))*np.exp(-np.arange(int(SR*2.6))/SR*2.3)[:,None]; ir/=np.sqrt((ir**2).sum(0))
wet=np.stack([fftconvolve(out[:,c],ir[:,c])[:N] for c in (0,1)],1); out=(out*.75+wet*.35)*2.3
w=wave.open('film/show.wav'); s=np.frombuffer(w.readframes(w.getnframes()),'<i2').reshape(-1,2)/32768; L=min(len(s),N); mix=out[:L]+s[:L]; mix[-int(SR*1.2):]*=np.linspace(1,0,int(SR*1.2))[:,None]
print('pad peak',np.abs(out).max().round(3),'mix peak',np.abs(mix).max().round(3)); 
for a,b in ((0,6),(6,12),(12,16),(16,18),(20,30),(40,49),(49.8,60),(100,120),(150,165),(203,215),(216,221),(222,230)): print(a,b,round(20*np.log10(np.sqrt((mix[a*SR if isinstance(a,int) else int(a*SR):int(b*SR)]**2).mean())+1e-9),1),end=' | ')
mix=np.clip(mix/max(1,np.abs(mix).max()/.97),-1,1); o=wave.open('film/mix.wav','wb'); o.setnchannels(2); o.setsampwidth(2); o.setframerate(SR); o.writeframes((mix*32767).astype('<i2').tobytes()); o.close()
