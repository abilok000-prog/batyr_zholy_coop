# аспан суреті: R,G — жалғасатын бұлт шуы (екі ауқым), B — жұлдыздар -> packs/sky.js
import numpy as np,io,base64
from PIL import Image
N=512;rng=np.random.default_rng(7)
def fbm(beta,seed,lo):
    r=np.random.default_rng(seed);f=np.hypot(*np.meshgrid(np.fft.fftfreq(N)*N,np.fft.fftfreq(N)*N));f[0,0]=1
    a=np.where(f<lo,0,f**-beta)*np.exp(2j*np.pi*r.random((N,N)));a[0,0]=0;x=np.fft.ifft2(a).real;x/=x.std();return x
# үйінді бұлт: |шу| қосындысы дөңгелек шеттер береді
def billow(seed):
    s=0
    for o,(w,lo) in enumerate([(1,2),(.5,6),(.26,14),(.13,30)]):
        r=np.random.default_rng(seed+o);f=np.hypot(*np.meshgrid(np.fft.fftfreq(N)*N,np.fft.fftfreq(N)*N))
        x=np.fft.ifft2(np.exp(-((f-lo*1.6)/(lo*.7))**2)*np.exp(2j*np.pi*r.random((N,N)))).real;x/=x.std();s=s+w*(.8-np.abs(x))
    return s
a=billow(3)*.75+fbm(1.9,11,2)*.75;b=billow(23)*.6+fbm(1.7,31,3)*.5
nrm=lambda x:np.clip((x-x.mean())/x.std()*46+128,0,255).astype(np.uint8)
st=np.zeros((N,N),np.float32);p=rng.integers(1,N-1,(420,2));st[p[:,0],p[:,1]]=rng.random(420)**2*220+35;st[p[:40,0],p[:40,1]+1]=st[p[:40,0],p[:40,1]]*.6
im=Image.fromarray(np.dstack([nrm(a),nrm(b),st.astype(np.uint8)]));o=io.BytesIO();im.save(o,'webp',quality=86,method=6)
s=Image.fromarray(st.astype(np.uint8));q=io.BytesIO();s.save(q,'png')
c=Image.fromarray(np.dstack([nrm(a),nrm(b),nrm(b)]));o=io.BytesIO();c.save(o,'webp',quality=72,method=6)
u=lambda x,t:f'data:image/{t};base64,'+base64.b64encode(x.getvalue()).decode()
open('packs/sky.js','w').write(f'const SKY={{cloud:"{u(o,"webp")}",star:"{u(q,"png")}"}};\n');print(len(o.getvalue())//1024,len(q.getvalue())//1024,'KB')
