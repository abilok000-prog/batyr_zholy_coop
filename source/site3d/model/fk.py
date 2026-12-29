# FK по клипам игры: проверка пропорций (руки против головы и туловища)
import base64,json,os,re,struct,numpy as np
def clips():
    # клипы игры лежат в models.js (MODELS.anim)
    b=base64.b64decode(re.search(r'MODELS\.anim="([^"]+)"',open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../models.js')).read())[1]); n=struct.unpack('<I',b[:4])[0]; h=json.loads(b[4:4+n]); o=4+n; R={}
    def rd(w,k,D,F):
        nonlocal o
        c=b[o];o+=1; t=np.frombuffer(b,np.uint8,c,o)/(F-1)*D;o+=c; v=np.frombuffer(b[o:o+c*w*2],'<i2').reshape(c,w)/k;o+=c*w*2; return t,v
    for name,D,F,*_ in h['clips']:
        T={bn:rd(4,32767,D,F) for bn in h['bones']}; T['pos']=rd(3,8000,D,F); R[name]=(D,F,T)
    return R
def samp(tv,t,q=True):
    T,v=tv; i=np.clip(np.searchsorted(T,t,'right')-1,0,len(T)-1); j=min(i+1,len(T)-1)
    if i==j: r=v[i].copy()
    else:
        k=(t-T[i])/(T[j]-T[i]); a,b=v[i],v[j]
        if q and a@b<0:b=-b
        r=a+(b-a)*k
    return r/np.linalg.norm(r) if q else r
def qm(q):
    x,y,z,w=q; return np.array([[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w)],[2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w)],[2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)]])
def fk(J,par,T,t):
    W={}
    for n,p in J.items():
        q=par[n]; R=qm(samp(T[n],t)) if n in T else np.eye(3)
        if q is None: W[n]=(R,samp(T['pos'],t,False)); continue
        PR,PP=W[q]; W[n]=(PR@R,PP+PR@(np.array(p)-np.array(J[q])))
    return W
PAR=dict(hips=None,spine1='hips',xspine='spine1',spine2='xspine',spine3='spine2',xneck='spine3',neck='xneck',head='neck',shl='spine3',armupl='shl',armlol='armupl',handl='armlol',shr='spine3',armupr='shr',armlor='armupr',handr='armlor',legupl='hips',leglol='legupl',footl='leglol',legupr='hips',leglor='legupr',footr='leglor',cape1='spine3',cape2='cape1',cape3='cape2')
def skel(sx=.19,sy=1.335,up=.155,lo=.185,lx=.13,sp=(.966,1.105,1.27),nk=(1.40,1.455)):
    J=dict(hips=(0,.917,-.05),spine1=(0,sp[0],0),xspine=(0,sp[1],-.005),spine2=(0,sp[1],-.005),spine3=(0,sp[2],-.004),xneck=(0,nk[0],0),neck=(0,nk[0],0),head=(0,nk[1],0))
    for s,S in(('l',1),('r',-1)):
        J['sh'+s]=(S*.1*sx/.154,sy-.03,.012); J['armup'+s]=(S*sx,sy,.008); J['armlo'+s]=(S*(sx+up),sy,.005); J['hand'+s]=(S*(sx+up+lo),sy,.028)
        J['legup'+s]=(S*lx,.932,0); J['leglo'+s]=(S*lx,.516,.0409); J['foot'+s]=(S*lx,.1,-.02)
    J['cape1']=(0,1.36,-.15);J['cape2']=(0,1.0,-.15);J['cape3']=(0,.64,-.15)
    return J
if __name__=='__main__':
    C=clips(); J=skel()
    HC=np.array([0,.265,.0]); HR=np.array([.30,.30,.29])   # центр и полуоси головы относительно сустава head
    for n in 'idle guard run walk h1 h2 h3 cast roll jump cheer'.split():
        D,F,T=C[n]; worst=9;info=None; low=9; xs=[]
        for f in range(F):
            t=f/(F-1)*D; W=fk(J,PAR,T,t); hR,hP=W['head']
            for s in 'lr':
                A,B=W['armlo'+s][1],W['hand'+s][1]; tip=B+W['hand'+s][0]@np.array([.09*(1 if s=='l' else -1),0,0])
                for k,p in enumerate([A*(1-u)+B*u for u in(.25,.5,.75,1)]+[tip]):
                    d=np.linalg.norm((hR.T@(p-hP)-HC)/HR); 
                    if d<worst: worst=d;info=(f,s,k)
                low=min(low,W['foot'+s][1][1])
            q=W['handl'][1]; xs.append(q)
        print(n,F,'head',round(worst,2),info,'foot',round(low,3),'handl0',np.round(xs[0],2),'handr0',np.round(W['handr'][1],2))
