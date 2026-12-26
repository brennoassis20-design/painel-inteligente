import subprocess,glob,os,re,sys,numpy as np
from scipy.signal import fftconvolve,butter,sosfilt
SR=44100; B=os.path.dirname(os.path.abspath(__file__))+'/banco/'; OUT=os.path.dirname(B[:-1])+'/novos/'; os.makedirs(OUT,exist_ok=True)
idx={os.path.basename(p):p for p in glob.glob(B+'**/*.*',recursive=True) if p.endswith(('.ogg','.wav'))}
cache={}
def le(nome):
    if nome not in cache:
        x=np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',idx[nome],'-ac','1','-ar',str(SR),'-f','f32le','-'],capture_output=True).stdout,np.float32).astype(float)
        pk=abs(x).max(); on=np.argmax(abs(x)>pk*.06); x=x[max(0,on-60):]/pk; cache[nome]=x
    return cache[nome]
def tom(x,r):
    if abs(r-1)<1e-4: return x
    return np.interp(np.arange(0,len(x)-1,r),np.arange(len(x)),x)
class Mix:
    def __init__(s,dur): s.n=int(SR*dur); s.d=np.zeros((s.n,2)); s.r=np.zeros((s.n,2))
    def por(s,x,t,v=1,pan=0,rev=.15,dur=None,fade=.05,ataque=0,hp=0,lp=0):
        x=x.copy()
        if dur: x=x[:int(SR*dur)]
        f=min(len(x),int(SR*fade)); x[-f:]*=np.linspace(1,0,f)**1.5
        if ataque: a=min(len(x),int(SR*ataque)); x[:a]*=np.linspace(0,1,a)**1.6
        if hp: x=sosfilt(butter(2,hp,'hp',fs=SR,output='sos'),x)
        if lp: x=sosfilt(butter(2,lp,'lp',fs=SR,output='sos'),x)
        i=int(SR*t); m=min(len(x),s.n-i)
        if m<=0: return
        a=(pan+1)*np.pi/4; st=np.stack([x[:m]*np.cos(a),x[:m]*np.sin(a)],1)*v*1.2
        s.d[i:i+m]+=st; s.r[i:i+m]+=st*rev
    def s(s,nome,t,v=1,r=1,**k): s.por(tom(le(nome),r),t,v,**k)
    def fim(s,nome,pico=.9,cauda=.25,drive=1.3):
        g=np.random.default_rng(7); n=int(SR*1.3); e=np.exp(-np.arange(n)/SR*4.6)
        ir=np.stack([sosfilt(butter(1,[250,6500],'bp',fs=SR,output='sos'),g.standard_normal(n)*e) for _ in 'lr'],1); ir[:int(.012*SR)]=0; ir/=np.sqrt((ir**2).sum(0))
        w=np.stack([fftconvolve(s.r[:,c],ir[:,c])[:s.n] for c in (0,1)],1)
        y=s.d+w*1.6; y=sosfilt(butter(2,55,'hp',fs=SR,output='sos'),y,axis=0)
        y/=abs(y).max(); y=np.tanh(y*drive)/np.tanh(drive); f=int(SR*cauda); y[-f:]*=np.linspace(1,0,f)[:,None]**1.5; y*=pico/abs(y).max()
        subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ar',str(SR),'-ac','2','-i','-','-c:a','pcm_s16le',OUT+nome+'.wav'],input=y.astype(np.float32).tobytes())
N={'C':0,'D':2,'E':4,'F':5,'G':7,'A':9,'B':11}
def banco(rx,off):
    d={}
    for k in idx:
        m=re.match(rx,k)
        if m: d[N[m[1][0]]+(1 if 's' in m[1] else 0)+12*int(m[2])+off]=k
    return d
I={'harpa':banco(r'KSHarp_([A-G])(\d)_m?f',12),'glock':banco(r'glock_medium_([A-G])(\d)',24),'xilo':banco(r'Xylo_Medium_([A-G])(\d)',24),'marimba':banco(r'Marimba_hit_Outrigger_([A-G])(\d)',24),
'tst':banco(r'Sum_SHTrumpet_stac_([A-G])(\d)',24),'tsu':banco(r'Sum_SHTrumpet_susvib_([A-G])(\d)',24),
'vsu':banco(r'VlnEns_susVib_([A-G]s?)(\d)_v1',24),'vpz':banco(r'VlnEns_Pizz_([A-G]s?)(\d)_v2_rr1',24)}
OFFS={}
def nota(m,inst,midi,t,v=.3,dur=1.5,**k):
    d=I[inst]; b=min(d,key=lambda q:abs(q-midi)); k.setdefault('fade',min(.3,dur*.5)); k.setdefault('rev',.3)
    m.s(d[b],t,v,2**((midi-b)/12),dur=dur,**k)
def timp(m,midi,t,v,dur=1.2,f=4):
    b={48:('Timpani3_Hit_v%d_rr1_Sum.wav'%f,49.5),43:('Timpani2_Hit_v%d_rr1_Sum.wav'%f,46.8),55:('Timpani5_Hit_v%d_rr1_Sum.wav'%f,55)}[midi]
    m.s(b[0],t,v,2**((midi-b[1])/12),dur=dur,fade=.6,rev=.25)
def corre(m,inst,notas,t,passo,v,dur=1.2,pan=.5,cresc=.5,**k):
    for i,q in enumerate(notas):
        u=i/max(1,len(notas)-1); nota(m,inst,q,t+i*passo,v*(1-cresc+cresc*u),dur,pan=(u*2-1)*pan,**k)
W=lambda a,n:f'{a}_{n:02d}.ogg'
