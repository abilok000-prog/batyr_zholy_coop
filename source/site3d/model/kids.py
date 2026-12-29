# kids.py: мальчик и девочка для учебного режима, модель с нуля -> ../kids.glb
# нужно: pip install bpy pillow numpy ; запуск: python kids.py [--fast]
import bpy, sys, os, io, json, math, struct, time, hashlib
import numpy as np
from mathutils.bvhtree import BVHTree
from PIL import Image, ImageDraw, ImageFilter, ImageChops
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from fk import clips,samp,PAR
FAST='--fast' in sys.argv; HERE=os.path.dirname(os.path.abspath(__file__)); OUT=os.path.join(HERE,'../kids.glb'); T0=time.time()
A=np.array; pi=math.pi
def ss(a,b,x): t=np.clip((np.asarray(x,float)-a)/(b-a),0,1); return t*t*(3-2*t)
def hx(h): return A([int(h[i:i+2],16) for i in(1,3,5)])/255.
def lin(c): c=np.asarray(c,float); return np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4)
def nrm(v): return v/np.maximum(np.linalg.norm(v,axis=-1,keepdims=True),1e-12)

# ---------- скелет: имена и иерархия как у героя игры, повороты покоя нулевые ----------
SX,SY,UP,LO,LX=.272,1.306,.188,.212,.1164   # суставы ног ровно как у героя игры
LM=.163   # ось самой ноги (сетка) чуть шире сустава
J=dict(hips=(0,.917,-.05),spine1=(0,.966,0),xspine=(0,1.10,-.005),spine2=(0,1.10,-.005),spine3=(0,1.26,-.004),xneck=(0,1.385,0),neck=(0,1.385,0),head=(0,1.45,0))
for s,S in(('l',1),('r',-1)):
    J['sh'+s]=(S*.140,SY-.025,.012); J['armup'+s]=(S*SX,SY,.006); J['armlo'+s]=(S*(SX+UP),SY,.003); J['hand'+s]=(S*(SX+UP+LO),SY,.016)
    J['legup'+s]=(S*LX,.932,0); J['leglo'+s]=(S*LX,.516,.0409); J['foot'+s]=(S*LX,.1,-.02)
J.update(cape1=(0,1.36,-.16),cape2=(0,.98,-.16),cape3=(0,.60,-.16))
BONES=list(PAR)
DY,HK=.12,.22   # длиннее туловище, крупнее голова: детали строятся в базовых координатах, потом проходят через fit()
wy=lambda y:y+DY*ss(.93,1.20,y)
J={k:(x,float(wy(y)),z) for k,(x,y,z) in J.items()} if False else J

# ---------- сетка ----------
class M:
    def __init__(s,V,F,N=None,C=None,UV=None,W=None): s.V=np.asarray(V,float).reshape(-1,3); s.F=np.asarray(F,int).reshape(-1,3); s.N=N; n=len(s.V); s.C=np.ones((n,3)) if C is None else np.broadcast_to(C,(n,3)).astype(float).copy(); s.UV=np.zeros((n,2)) if UV is None else np.broadcast_to(UV,(n,2)).astype(float).copy(); s.W=W; s.crease=None
    def col(s,c): s.C=np.broadcast_to(hx(c) if isinstance(c,str) else c,s.V.shape).astype(float).copy(); return s
    def mul(s,k): s.C=s.C*np.asarray(k).reshape(-1,1) if np.ndim(k)==1 else s.C*k; return s
    def uv(s,p): s.UV=np.broadcast_to(p,(len(s.V),2)).astype(float).copy(); return s
    def w(s,f): s.W=f(s.V) if callable(f) else {f:np.ones(len(s.V))}; return s
    def at(s,p): s.V=s.V+A(p); return s
    def scale(s,k,c=(0,0,0)): s.V=(s.V-A(c))*A(k)+A(c); return s
    def rot(s,ax,deg,c=(0,0,0)): R=raxis(ax,deg); s.V=(s.V-A(c))@R.T+A(c); s.N=None if s.N is None else s.N@R.T; return s
    def copy(s): m=M(s.V.copy(),s.F.copy(),None if s.N is None else s.N.copy(),s.C.copy(),s.UV.copy(),None if s.W is None else {k:v.copy() for k,v in s.W.items()}); return m
    def mirror(s):
        m=s.copy(); m.V=m.V*A([-1,1,1]); m.F=m.F[:,::-1]; m.N=None if m.N is None else m.N*A([-1,1,1])
        if m.W: m.W={(k[:-1]+('r' if k[-1]=='l' else 'l') if k in MIR else k):v for k,v in m.W.items()}
        return m
MIR={b for b in BONES if b[:2] in('sh','ar','ha','le','fo')}
def raxis(ax,deg):
    a=math.radians(deg);c,s=math.cos(a),math.sin(a); return {'x':A([[1,0,0],[0,c,-s],[0,s,c]]),'y':A([[c,0,s],[0,1,0],[-s,0,c]]),'z':A([[c,-s,0],[s,c,0],[0,0,1.]])}[ax]
def cat(*ms):
    ms=[m for m in ms if m is not None]; o=0;V=[];F=[];C=[];U=[];N=[];K=set().union(*[set(m.W or {}) for m in ms])
    for m in ms:
        if m.N is None: m.N=normals(m.V,m.F)
        V.append(m.V);F.append(m.F+o);C.append(m.C);U.append(m.UV);N.append(m.N);o+=len(m.V)
    return M(np.vstack(V),np.vstack(F),np.vstack(N),np.vstack(C),np.vstack(U),{k:np.concatenate([(m.W or {}).get(k,np.zeros(len(m.V))) for m in ms]) for k in K} if K else None)
def normals(V,F):
    key=np.unique(np.round(V*2e4).astype(int),axis=0,return_inverse=True)[1].reshape(-1)
    a,b,c=V[F[:,0]],V[F[:,1]],V[F[:,2]]; n=np.cross(b-a,c-a); u=nrm(n); S=np.zeros((key.max()+1,3))
    for i in range(3):
        p,q,r=[V[F[:,(i+j)%3]] for j in range(3)]; ang=np.arccos(np.clip((nrm(q-p)*nrm(r-p)).sum(1),-1,1)); np.add.at(S,key[F[:,i]],u*ang[:,None]*(np.linalg.norm(n,axis=1)>1e-12)[:,None])
    return nrm(S)[key]
# параметрическая поверхность: P[nv,nu,3]; out: точка/функция внутри, от которой смотрят нормали
def grid(P,closed=False,out=None,UV=None,C=None):
    nv,nu=P.shape[:2]; i=np.arange(nu if closed else nu-1); j=np.arange(nv-1); I,Jj=np.meshgrid(i,j); I=I.ravel();Jj=Jj.ravel(); I2=(I+1)%nu
    a,b,c,d=Jj*nu+I,Jj*nu+I2,(Jj+1)*nu+I2,(Jj+1)*nu+I; V=P.reshape(-1,3)
    # диагональ по короткой стороне
    k=np.linalg.norm(V[a]-V[c],axis=1)<=np.linalg.norm(V[b]-V[d],axis=1); F=np.vstack([np.c_[a,b,c][k],np.c_[a,c,d][k],np.c_[a,b,d][~k],np.c_[b,c,d][~k]])
    ar=np.linalg.norm(np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]]),axis=1); F=F[ar>1e-10]
    m=M(V,F,None,None if C is None else C.reshape(-1,3),None if UV is None else UV.reshape(-1,2))
    ctr=V.mean(0) if out is None else (out(V) if callable(out) else A(out)); fc=V[F].mean(1); fn=np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]]); cc=ctr[F].mean(1) if np.ndim(ctr)==2 else ctr
    if (fn*(fc-cc)).sum()<0: m.F=m.F[:,::-1]
    return m
def flip(m): m.F=m.F[:,::-1]; m.N=None if m.N is None else -m.N; return m
# трубка по точкам с радиусом (rx,ry) в каждой точке; концы закруглены нулевым радиусом, если нужно
def tube(pts,rad,n=8,up=(0,1,0),closed_ends=True,flat=1.):
    pts=A(pts,float); rad=np.broadcast_to(np.asarray(rad,float),(len(pts),)).astype(float); T=nrm(np.gradient(pts,axis=0)); up=A(up,float); X=nrm(np.cross(up,T)); Y=np.cross(T,X)
    if closed_ends: pts=np.vstack([pts[:1],pts,pts[-1:]]); rad=np.r_[0,rad,0]; X=np.vstack([X[:1],X,X[-1:]]); Y=np.vstack([Y[:1],Y,Y[-1:]])
    a=np.arange(n)/n*2*pi; P=pts[:,None]+rad[:,None,None]*(X[:,None]*np.cos(a)[None,:,None]+Y[:,None]*np.sin(a)[None,:,None]*flat)
    return grid(P,True,out=lambda V:np.repeat(pts,n,0))
def crv(P,n):  # Catmull-Rom через точки
    P=A(P,float); Q=np.vstack([2*P[0]-P[1],P,2*P[-1]-P[-2]]); t=np.linspace(0,len(P)-1-1e-9,n); i=t.astype(int); u=(t-i)[:,None]; a,b,c,d=Q[i],Q[i+1],Q[i+2],Q[i+3]
    return .5*(2*b+(c-a)*u+(2*a-5*b+4*c-d)*u*u+(3*b-a-3*c+d)*u**3)
def ball(c,r,nu=10,nv=7):
    r=np.broadcast_to(A(r,float),3); v=np.linspace(0,pi,nv)[:,None]; u=(np.arange(nu)/nu*2*pi)[None]; P=np.stack([np.sin(v)*np.sin(u)*r[0],np.cos(v)*np.ones_like(u)*r[1],np.sin(v)*np.cos(u)*r[2]],-1)+A(c); return grid(P,True,out=c)

# ---------- SDF ----------
def ell(p,c,r): q=p-A(c); r=A(r,float); k0=np.linalg.norm(q/r,axis=-1); k1=np.linalg.norm(q/r**2,axis=-1); return k0*(k0-1)/np.maximum(k1,1e-9)
def cap(p,a,b,r0,r1=None): a=A(a,float);b=A(b,float);r1=r0 if r1 is None else r1; ab=b-a; t=np.clip(((p-a)@ab)/max(ab@ab,1e-12),0,1); return np.linalg.norm(p-a-t[:,None]*ab,axis=1)-(r0+(r1-r0)*t)
def rbox(p,c,h,r): q=np.abs(p-A(c))-(A(h)-r); return np.linalg.norm(np.maximum(q,0),axis=1)+np.minimum(q.max(1),0)-r
def smin(a,b,k): h=np.maximum(k-np.abs(a-b),0)/k; return np.minimum(a,b)-h*h*k/4
def smax(a,b,k): return -smin(-a,-b,k)
def grad(f,V,h=.003): return np.stack([f(V+A(e)*h)-f(V-A(e)*h) for e in np.eye(3)],1)/(2*h)
def decim(V,F,n,sym):
    me=bpy.data.meshes.new('t'); me.from_pydata(V.tolist(),[],F.tolist()); ob=bpy.data.objects.new('t',me); bpy.context.scene.collection.objects.link(ob)
    md=ob.modifiers.new('d','DECIMATE'); md.ratio=min(1,n/len(F)); md.use_collapse_triangulate=True; md.use_symmetry=sym; md.symmetry_axis='X'
    e=ob.evaluated_get(bpy.context.evaluated_depsgraph_get()); m=e.to_mesh(); m.calc_loop_triangles(); v=np.zeros(len(m.vertices)*3); m.vertices.foreach_get('co',v); f=np.zeros(len(m.loop_triangles)*3,np.int32); m.loop_triangles.foreach_get('vertices',f)
    e.to_mesh_clear(); bpy.data.objects.remove(ob); bpy.data.meshes.remove(me); return v.reshape(-1,3),f.reshape(-1,3)
def sdf(f,lo,hi,h,n,sym=False,cut=None,nh=.004):
    if FAST: h*=1.35
    ax=[np.arange(l,u+h,h)+(0 if i or not sym else 0) for i,(l,u) in enumerate(zip(lo,hi))]; G=np.stack(np.meshgrid(*ax,indexing='ij'),-1); S=np.concatenate([f(q) for q in np.array_split(G.reshape(-1,3),max(1,G.size//600000))]).reshape(G.shape[:3])
    nx,ny,nz=S.shape; acc=np.zeros((nx-1,ny-1,nz-1,3)); cnt=np.zeros((nx-1,ny-1,nz-1))
    for d in range(3):
        o=[i for i in range(3) if i!=d]
        for p in(0,1):
            for q in(0,1):
                s0=[None]*3; s0[d]=slice(0,-1); s0[o[0]]=slice(p,S.shape[o[0]]-1+p); s0[o[1]]=slice(q,S.shape[o[1]]-1+q); s1=list(s0); s1[d]=slice(1,None); a=S[tuple(s0)];b=S[tuple(s1)]; x=(a<0)!=(b<0); t=np.where(x,a/np.where(x,a-b,1),0)
                acc[...,d]+=np.where(x,t,0); acc[...,o[0]]+=x*p; acc[...,o[1]]+=x*q; cnt+=x
    on=cnt>0; idx=-np.ones(on.shape,int); idx[on]=np.arange(on.sum()); ii=np.argwhere(on); V=A([ax[0][0],ax[1][0],ax[2][0]])+(ii+acc[on]/cnt[on][:,None])*h; F=[]
    for d in range(3):
        o1,o2=(d+1)%3,(d+2)%3; s0=[slice(1,-1)]*3; s0[d]=slice(0,-1); s1=list(s0); s1[d]=slice(1,None); a=S[tuple(s0)]<0; b=S[tuple(s1)]<0; e=np.argwhere(a!=b); sg=a[a!=b]; e=e+A([0 if i==d else 1 for i in range(3)])
        def c(da,db): g=e.copy(); g[:,o1]-=da; g[:,o2]-=db; return idx[g[:,0],g[:,1],g[:,2]]
        q=np.c_[c(1,1),c(0,1),c(0,0),c(1,0)]; q[~sg]=q[~sg][:,::-1]; F+=[q[:,[0,1,2]],q[:,[0,2,3]]]
    F=np.vstack(F)
    def proj(V,k,lim):
        for _ in range(k): d=f(V); g=grad(f,V); st=d[:,None]*g/np.maximum((g*g).sum(1),.25)[:,None]; L=np.linalg.norm(st,axis=1); V=V-st*np.minimum(1,lim/np.maximum(L,1e-9))[:,None]
        return V
    V=proj(V,2,h*.7)
    if cut is not None:
        k=cut(V[F].mean(1)); F=F[~k]; u,F=np.unique(F,return_inverse=True); V=V[u]; F=F.reshape(-1,3)
    if n<len(F): V,F=decim(V,F,n,sym); V=proj(V,2,h*.5)
    return M(V,F,nrm(grad(f,V,nh)))


# ==================== текстуры ====================
# ---------- рисунок: лица и орнамент (PIL, 4x сглаживание) ----------
Q=4
def curl(x,y,a,L,d,k0,k1,p=1.6,n=90):   # завиток: кривизна растёт к концу
    o=[(x,y)]; ds=L/n
    for i in range(n): a+=d*(k0+(k1-k0)*(i/n)**p)*ds; x+=math.cos(a)*ds; y+=math.sin(a)*ds; o.append((x,y))
    return o
class Mask:
    def __init__(s,w,h): s.w,s.h=w,h; s.im=Image.new('L',(w*Q,h*Q),0); s.d=ImageDraw.Draw(s.im)
    def stroke(s,pts,w0,w1=None,dot=0):
        w1=w0 if w1 is None else w1; pts=A(pts,float); seg=np.r_[0,np.cumsum(np.linalg.norm(np.diff(pts,axis=0),axis=1))]; m=max(2,int(seg[-1]*Q/1.5)); t=np.linspace(0,seg[-1],m); X=np.interp(t,seg,pts[:,0]);Y=np.interp(t,seg,pts[:,1])
        for i in range(m): r=(w0+(w1-w0)*i/(m-1))/2; s.d.ellipse([(X[i]-r)*Q,(Y[i]-r)*Q,(X[i]+r)*Q,(Y[i]+r)*Q],fill=255)
        if dot: s.dot(X[-1],Y[-1],dot)
    def clip(s,x0,y0,x1,y1): k=Image.new('L',s.im.size,0); b=tuple(int(v*Q) for v in(x0,y0,x1,y1)); k.paste(s.im.crop(b),b[:2]); s.im=k; s.d=ImageDraw.Draw(k); return s
    def dot(s,x,y,r): s.d.ellipse([(x-r)*Q,(y-r)*Q,(x+r)*Q,(y+r)*Q],fill=255)
    def poly(s,pts): s.d.polygon([(x*Q,y*Q) for x,y in pts],fill=255)
    def rect(s,x0,y0,x1,y1): s.d.rectangle([x0*Q,y0*Q,x1*Q,y1*Q],fill=255)
    def leaf(s,x,y,a,L,w):   # лепесток
        t=np.linspace(0,1,24); up=[(x+math.cos(a)*L*u-math.sin(a)*w*math.sin(pi*u**.8)/2,y+math.sin(a)*L*u+math.cos(a)*w*math.sin(pi*u**.8)/2) for u in t]; dn=[(x+math.cos(a)*L*u+math.sin(a)*w*math.sin(pi*u**.8)/2,y+math.sin(a)*L*u-math.cos(a)*w*math.sin(pi*u**.8)/2) for u in t[::-1]]; s.poly(up+dn)
def rgb(h): return tuple(int(round(v*255)) for v in hx(h))
def paint(img,mask,color,hi,dark,k=1.):   # вышивка: тёмная кайма, цвет, блик
    m=mask.im; ed=m.filter(ImageFilter.GaussianBlur(1.6*Q*k)).point(lambda v:min(255,int(v*2.6))); img.paste(Image.new('RGB',img.size,rgb(dark)),(0,0),ed.point(lambda v:int(v*.75)))
    img.paste(Image.new('RGB',img.size,rgb(color)),(0,0),m); sh=ImageChops.offset(m,int(1.1*Q*k),int(1.4*Q*k)); h=ImageChops.subtract(m,sh).filter(ImageFilter.GaussianBlur(.5*Q)); img.paste(Image.new('RGB',img.size,rgb(hi)),(0,0),h.point(lambda v:int(v*.75)))
def horn(m,x,y,s,w,up=-1,mir=True,lo=True,axis='v'):
    # қошқар мүйіз: стебель и два рога наружу; up=-1 вверх; axis 'v' ось вертикальная
    for q in((1,-1) if mir else (1,)):
        def T(P): P=A(P,float); return [(x+q*a*s,y+up*b*s) for a,b in P] if axis=='v' else [(x+up*b*s,y+q*a*s) for a,b in P]
        m.stroke(T(curl(.02,0,pi/2,2.75,-1,.35,6.2,1.7)),w,w*.72,w*.72)
        if lo: m.stroke(T(curl(.02,.12,pi*.28,1.25,-1,-.3,8.5,1.5)),w*.85,w*.6,w*.62)
def vine(m,x,y0,y1,L,amp,w):   # бегущий побег с завитками внутри полосы
    n=int(round((y1-y0)/L)); L=(y1-y0)/n
    for i in range(n):
        s=1 if i%2 else -1; y=y0+L*i
        m.stroke([(x+s*amp*.62*math.sin(t*pi),y+L*t) for t in np.linspace(0,1,30)],w,w)
        m.stroke(curl(x+s*amp*.60,y+L*.42,pi/2+s*.45,L*1.28,s,.6/ L*2,15./L,1.35),w*.95,w*.66,w*.68)
        m.dot(x-s*amp*.72,y+L*.5,w*.62)
def robe_tex(o):
    S=512; im=Image.new('RGB',(S*Q,S*Q),rgb(o['fab'])); d=ImageDraw.Draw(im); R=lambda x0,y0,x1,y1,c:d.rectangle([x0*Q,y0*Q,x1*Q-1,y1*Q-1],fill=rgb(c)); B=66
    R(0,0,B,S,o['band'])
    if o.get('hemband'): R(0,404,S,S,o['band'])
    m=Mask(S,S)
    m.rect(0,0,6,S); m.rect(B-6,0,B-1,430); m.rect(0,S-14,S,S-5)         # кант борта и подола
    vine(m,B/2,8,400,56,25,7.6)
    # подол: крупные рога вдоль низа
    for i,x in enumerate((128,250,372,494)): horn(m,x,S-16,43 if i else 47,7.2)
    for x in(189,311,433): m.leaf(x,S-20,-pi/2,44,17); m.dot(x,S-76,4)
    horn(m,34,S-22,40,6.6,mir=False); m.stroke(curl(30,S-60,-pi*.42,64,-1,-.01,.085,1.6),6.4,4.4,4.4)
    # манжета (зеркалится по окружности), сапог, шапка, однотонные клетки
    x,y,w,h=CUFF; R(x-6,y-6,x+w+6,y+h+6,o['band']); mc=Mask(S,S); mc.rect(x-6,y-6,x+4,y+h+6); mc.rect(x+w-9,y-6,x+w-2,y+h+6); horn(mc,x+14,y+h*.5,33,7.6,up=1,axis='h'); mc.leaf(x+w-14,y,pi,44,17); mc.leaf(x+w-14,y+h,pi,44,17); mc.clip(x-6,y-6,x+w+6,y+h+6)
    x,y,w,h=BOOT; R(x-6,y-6,x+w+6,y+h+6,o['boot']); mb=Mask(S,S); horn(mb,x,y+h-10,37,7.4); horn(mb,x,y+20,30,6.4,up=1,lo=False); mb.rect(x-6,y-6,x+w+6,y+7); mb.clip(x-6,y-6,x+w+6,y+h+6)
    paint(im,m,o['orn'],o['hi'],o['dk']); paint(im,mc,o['orn'],o['hi'],o['dk']); paint(im,mb,o['born'],o['bhi'],o['bdk'])
    for k,(x,y) in PATCH.items(): R(x,y,x+24,y+24,o['p'].get(k,o['fab']))
    for f in o.get('hats',()): f(im)
    im=im.resize((S,S),Image.LANCZOS); return im
CUFF=(140,14,104,76); BOOT=(268,14,100,104); PATCH={k:(400+34*(i%3),10+34*(i//3)) for i,k in enumerate(('gold','lining','boot','sole','flap','dark','fab','cap','red'))}
HAT1=(136,140,372,102); HAT2=(136,256,372,102); HATH=(136,136,372,220)
def takiya(box,fab,band,orn,hi,dk):
    def f(im):
        x,y,w,h=box; d=ImageDraw.Draw(im); d.rectangle([(x-6)*Q,(y-6)*Q,(x+w+4)*Q,(y+h+6)*Q],fill=rgb(fab)); d.rectangle([(x-6)*Q,(y+h-14)*Q,(x+w+4)*Q,(y+h+6)*Q],fill=rgb(orn))
        m=Mask(512,512); m.rect(x-6,y+h-13,x+w+4,y+h+6); m.rect(x-6,y+4,x+w+4,y+9)
        c=y+h/2-2; m.leaf(x,c+34,-pi/2,64,25); m.leaf(x,c+4,0,30,17); m.leaf(x+2,c+30,-.35,24,10)   # цветок спереди
        for i,xx in enumerate((92,184,276,368)): horn(m,x+xx,c+34,30,6.4); m.leaf(x+xx-46,c+30,-pi/2,30,13); m.dot(x+xx-46,c-12,3.6)
        m.clip(x-6,y-6,x+w+6,y+h+6); paint(im,m,orn,hi,dk)
        q=Mask(512,512); q.leaf(x,c+18,-pi/2,30,9); q.clip(x-6,y,x+w,y+h); paint(im,q,fab,fab,fab,.4)
    return f
def highhat(box,fab,band,orn,hi,dk):
    def f(im):
        x,y,w,h=box; d=ImageDraw.Draw(im); d.rectangle([(x-6)*Q,(y-6)*Q,(x+w+4)*Q,(y+h+6)*Q],fill=rgb(fab)); b=y+h*.56; d.rectangle([(x-6)*Q,b*Q,(x+w+4)*Q,(y+h+6)*Q],fill=rgb(band))
        m=Mask(512,512); m.rect(x-6,y+h-12,x+w+4,y+h+6); m.rect(x-6,b-4,x+w+4,b+5)
        for i,xx in enumerate((62,155,248,341)): horn(m,x+xx,y+h-13,41,8); m.leaf(x+xx+46,y+h-16,-pi/2,40,15)
        m.leaf(x,y+h-16,-pi/2,60,24); horn(m,x,b-2,50,8.4); m.leaf(x,b-60,-pi/2,52,24); m.dot(x+20,b-66,4.5); m.dot(x,b-122,4)
        for xx in(150,): m.stroke([(x+xx,b),(x+xx*.62,y+30),(x+xx*.3,y-4)],5)
        m.clip(x-6,y-6,x+w+6,y+h+6); paint(im,m,orn,hi,dk)
    return f
GOLD=dict(orn='#f7b733',hi='#ffe596',dk='#4a0d08')
def textures():
    red=dict(fab='#b9141f',band='#970f1a',boot='#6a3a2a',borr='',**GOLD,born='#f0b040',bhi='#ffdf90',bdk='#2c120c',p=dict(gold='#f7b733',lining='#6d0b14',boot='#6a3a2a',sole='#3a211a',flap='#b9141f',dark='#2b1a17',cap='#24386a',red='#a5121c'),
        hats=[takiya(HAT1,'#22366b','#22366b','#f7b733','#ffe596','#0c1430'),takiya(HAT2,'#b9141f','#970f1a','#f7b733','#ffe596','#4a0d08')])
    moss=dict(fab='#2f7a3d',band='#22602f',boot='#c81e1c',orn='#f7bf3f',hi='#ffeaa0',dk='#0d2a14',born='#f9c040',bhi='#ffe9a0',bdk='#5c0a08',p=dict(gold='#f7bf3f',lining='#174522',boot='#c81e1c',sole='#7a4326',dark='#2b1a17'))
    steel=dict(fab='#878b9b',band='#2f323f',hemband=False,boot='#e3c69a',orn='#d5dae6',hi='#ffffff',dk='#22242e',born='#8a5a34',bhi='#a87444',bdk='#b8935f',p=dict(gold='#c3cad8',lining='#4a4e5e',boot='#e3c69a',sole='#b98d5c',flap='#b9141f',dark='#2b1a17',red='#b9141f'),hats=[highhat(HATH,'#c0151f','#a30f1a','#f9bb38','#ffe89a','#4f0b08')])
    return dict(red=robe_tex(red),moss=robe_tex(moss),steel=robe_tex(steel),face_boy=face_tex(False),face_girl=face_tex(True))

# лицо: квадрат 0.64 ед. вокруг (0,FY); x вправо, y вниз
FS,FY=.64,1.70; SKIN={False:'#ffbf87',True:'#ffd0a4'}
def face_tex(girl):
    N=512*Q; k=N/FS; sk=SKIN[girl]; im=Image.new('RGB',(N,N),rgb(sk)); px=lambda x,y:((x+FS/2)*k,(FY+FS/2-y)*k)
    def soft(fn,blur,color,a):
        m=Image.new('L',(N,N),0); fn(ImageDraw.Draw(m)); m=m.filter(ImageFilter.GaussianBlur(blur*k)) if blur else m; im.paste(Image.new('RGB',(N,N),rgb(color)),(0,0),m.point(lambda v:int(v*a)))
    def el(d,x,y,rx,ry,f=255): a,b=px(x-rx,y+ry); c,e=px(x+rx,y-ry); d.ellipse([a,b,c,e],fill=f)
    def blob(pts,n=80): return [px(*p) for p in crv(pts,n)]
    def line(d,pts,w0,wm,w1):   # мазок переменной толщины
        P=crv(pts,160); 
        for i,(x,y) in enumerate(P): t=i/159; w=(w0*(1-t)**2+2*wm*2*t*(1-t)*.5*2+w1*t*t) if False else np.interp(t,[0,.5,1],[w0,wm,w1]); el(d,x,y,w/2,w/2)
    ey=1.645; ex=.122
    for s in(-1,1): soft(lambda d:el(d,s*.185,1.565,.058,.036),.020,'#f4796a' if girl else '#ee8a58',.42 if girl else .26)
    soft(lambda d:el(d,0,1.565,.020,.010),.006,'#d9713f' if not girl else '#e8805c',.75)       # нос
    soft(lambda d:el(d,-.004,1.572,.007,.005),.003,'#ffe3c0',.8)
    for s in(-1,1):
        X=lambda x:s*(ex+x)      # +x наружу
        ht=.071 if girl else .064; hb=.068 if girl else .062; wo=.070 if girl else .066; wi=.060
        outline=[(X(-wi),ey-.004),(X(-wi*.72),ey+ht*.78),(X(.0),ey+ht),(X(wo*.68),ey+ht*.74),(X(wo),ey+.004),(X(wo*.74),ey-hb*.72),(X(.004),ey-hb),(X(-wi*.74),ey-hb*.74),(X(-wi),ey-.004)]
        soft(lambda d:d.polygon([(a,b) for a,b in blob([(x*1.0+s*0,y+.012) for x,y in outline])],fill=255),.010,'#d98a5a' if not girl else '#e59a78',.55)   # мягкая тень века
        eye=Image.new('L',(N,N),0); ImageDraw.Draw(eye).polygon(blob(outline),fill=255)
        w=Image.new('RGB',(N,N),rgb('#fffaf4')); wd=ImageDraw.Draw(w)
        sh=Image.new('L',(N,N),0); ImageDraw.Draw(sh).polygon([px(X(-.09),ey+.09),px(X(.09),ey+.09),px(X(.09),ey+.034),px(X(-.09),ey+.034)],fill=150); w.paste(Image.new('RGB',(N,N),rgb('#b9a9b4')),(0,0),sh.filter(ImageFilter.GaussianBlur(.010*k)))
        ix,iy=X(-.006),ey-.002; rx,ry=(.050,.061) if girl else (.047,.056)     # радужка
        iris=Image.new('L',(N,N),0); el(ImageDraw.Draw(iris),ix,iy,rx,ry)
        g=np.linspace(0,1,N)[:,None]; y0=(FY+FS/2-(iy+ry))*k/N; y1=(FY+FS/2-(iy-ry))*k/N; t=np.clip((g-y0)/(y1-y0),0,1)**1.5; c0,c1=hx('#190b08'),hx('#74391f'); grd=Image.fromarray(np.uint8(255*((c0*(1-t)+c1*t)[:,None]*np.ones((1,N,1)))))
        w.paste(grd,(0,0),iris); wd=ImageDraw.Draw(w)
        ring=Image.new('L',(N,N),0); rd=ImageDraw.Draw(ring); el(rd,ix,iy,rx,ry); el(rd,ix,iy,rx-.006,ry-.006,0); w.paste(Image.new('RGB',(N,N),rgb('#180a07')),(0,0),ring)
        el(wd,ix,iy+.004,rx*.50,ry*.50,rgb('#120705'))
        gl=Image.new('L',(N,N),0); gd=ImageDraw.Draw(gl); el(gd,ix,iy-ry*.56,rx*.50,ry*.22); w.paste(Image.new('RGB',(N,N),rgb('#b56a3c')),(0,0),gl.filter(ImageFilter.GaussianBlur(.005*k)).point(lambda v:int(v*.8)))
        el(wd,ix-.017,iy+.024,.0155,.0165,rgb('#ffffff')); el(wd,ix+.019,iy-.022,.0070,.0075,rgb('#ffe9d6'))
        im.paste(w,(0,0),eye)
        d=ImageDraw.Draw(im); lash='#1d0f0c'
        def lid(d):
            line(d,[(X(-wi-.002),ey+.006),(X(-wi*.70),ey+ht*.80),(X(0),ey+ht+.003),(X(wo*.70),ey+ht*.78),(X(wo+.006),ey+.008)],.007,.020 if girl else .019,.012)
            if girl:
                line(d,[(X(wo*.80),ey+ht*.55),(X(wo+.010),ey+.024),(X(wo+.030),ey+.034)],.016,.011,.002); line(d,[(X(wo*.60),ey+ht*.78),(X(wo*.92),ey+ht*.86),(X(wo+.014),ey+ht+.004)],.012,.008,.002)
            else: line(d,[(X(wo*.80),ey+ht*.5),(X(wo+.007),ey+.016),(X(wo+.014),ey+.012)],.013,.010,.004)
        soft(lid,0,lash,1); soft(lambda d:line(d,[(X(-wi*.6),ey-hb*.86),(X(.005),ey-hb-.002),(X(wo*.7),ey-hb*.80)],.002,.0045,.002),0,'#7a4128',.9)
        by=1.770 if girl else 1.773     # бровь
        if girl: P=[(X(-.048),by+.004),(X(-.012),by+.013),(X(.034),by+.011),(X(.076),by-.013)]; W=(.016,.025,.007)
        else: P=[(X(-.050),by+.008),(X(-.012),by+.016),(X(.036),by+.013),(X(.080),by-.012)]; W=(.021,.033,.012)
        soft(lambda d:line(d,P,*W),0,'#2a1512' if not girl else '#3a211b',1)
    mw=.050 if girl else .054; my=1.508
    soft(lambda d:line(d,[(-mw,my+.011),(-mw*.55,my-.006),(0,my-.012),(mw*.55,my-.006),(mw,my+.011)],.0065,.0095,.0065),0,'#7c2f1e',1)
    soft(lambda d:el(d,0,my-.030,.022,.006),.005,'#dd7d55',.55)
    return im.resize((512,512),Image.LANCZOS)
if '--art' in sys.argv:
    T=textures(); s=Image.new('RGB',(1536,1024)); 
    for i,(k,v) in enumerate(T.items()): s.paste(v,(512*(i%3),512*(i//3)))
    s.save(os.path.join(HERE,'art.png')); sys.exit()

# ==================== тело, волосы, одежда ====================
# ---------- веса ----------
def tors(V):   # туловище по высоте
    y=V[:,1]; a,b,c=ss(.90,1.02,y),ss(1.02,1.15,y),ss(1.16,1.31,y); sh=.35*ss(.09,.19,np.abs(V[:,0]))*ss(1.2,1.3,y); L=V[:,0]>0
    return dict(hips=1-a,spine1=a*(1-b),spine2=b*(1-c),spine3=c*(1-sh),shl=c*sh*L,shr=c*sh*~L)
def skirt(V):   # пола: таз, оба бедра, чуть голени
    w=tors(V); y=V[:,1]; l=ss(-.10,.10,V[:,0]); k=np.minimum(.93,ss(-.02,.26,.93-y)); lo=ss(.60,.32,y)*.86; h=w['hips'].copy(); w['hips']=h*(1-k); w.update(legupl=h*k*l*(1-lo),legupr=h*k*(1-l)*(1-lo),leglol=h*k*l*lo,leglor=h*k*(1-l)*lo); return w
def armw(V,wr=.03):
    x=np.abs(V[:,0]); a=ss(SX+UP-.055,SX+UP+.055,x); return dict(armupl=1-a,armlol=a)
def legw(V):
    y=V[:,1]; h=ss(.76,.93,y); lo=ss(.60,.43,y); f=ss(.17,.09,y); return dict(hips=h,legupl=(1-h)*(1-lo),leglol=(1-h)*lo*(1-f),footl=(1-h)*lo*f)
def neckw(V): y=V[:,1]; a=ss(1.34,1.40,y); b=ss(1.40,1.47,y); return dict(spine3=1-a,neck=a*(1-b),head=b)

# ---------- голова ----------
HC=A([0,1.70,0]); HR=A([.300,.280,.282])
def headf(p):
    d=ell(p,HC,HR); d=smin(d,ell(p,(0,1.580,.050),(.236,.166,.218)),.10); d=smin(d,ell(p,(0,1.567,.268),(.020,.015,.020)),.035); return d
def hdir(az,el): az,el=np.radians(az),np.radians(el); return np.stack([np.sin(az)*np.cos(el),np.sin(el),np.cos(az)*np.cos(el)],-1)
def E(az,el,off=0.): return HC+hdir(az,el)*(HR+off)
def ray(f,o,d,t0=.05,t1=.6):   # пересечение луча с поверхностью (деление пополам)
    a=np.full(len(d),t0);b=np.full(len(d),t1)
    for _ in range(26): m=(a+b)/2; i=f(o+d*m[:,None])<0; a=np.where(i,m,a); b=np.where(i,b,m)
    return o+d*((a+b)/2)[:,None]
def fuv(V): return np.c_[V[:,0]/FS+.5,(FY+FS/2-V[:,1])/FS]
def face():
    ph=np.radians(np.r_[0,6,14,24,34,44,54,64,74,84,94,106,122,142,162,180]); nu=32; a=np.arange(nu)/nu*2*pi; ti=math.radians(-24)
    D=np.stack([np.sin(ph)[:,None]*np.sin(a),np.sin(ph)[:,None]*np.cos(a),np.cos(ph)[:,None]*np.ones(nu)],-1); R=A([[1,0,0],[0,math.cos(ti),math.sin(ti)],[0,-math.sin(ti),math.cos(ti)]]); D=(D@R.T).reshape(-1,3); o=A([0,1.69,0])
    P=ray(headf,o,D); m=grid(P.reshape(len(ph),nu,3),True,out=o); m.UV=fuv(P); b=np.repeat(ph,nu)>math.radians(90); m.UV[b,0]=np.where(P[b,0]>=0,.985,.015); m.N=nrm(grad(headf,P)); return m.w('head')
def lids(girl):
    o=[]; fz=A([0,0,1.])
    for s in(-1,1):
        ex,ey=s*(.128 if girl else .124),1.650; rx,ry=(.104,.092) if girl else (.090,.084); u=A([0,.5,.88,1]); a=np.arange(12)/12*2*pi; x=ex+rx*u[:,None]*np.cos(a); y=ey+ry*u[:,None]*np.sin(a); P=np.stack([x,y,np.zeros_like(x)],-1).reshape(-1,3); Z=ray(headf,P,np.tile(fz,(len(P),1)),0,.5); n=nrm(grad(headf,Z)); r=np.repeat(u,12); Z=Z+n*(.0085-.0065*(r>.95))[:,None]
        m=grid(Z.reshape(4,12,3),True,out=(ex,ey,0)); m.N=n; m.uv((.03,.5)); o.append(m)
        t=np.linspace(0,1,8); w=.066; X=s*.122+s*(t*2-1)*w; Yy=1.618-.022*np.sin(t*pi)+(.012*(t-.5) if girl else 0); P=np.c_[X,Yy,0*X]; Z=ray(headf,P,np.tile(fz,(8,1)),0,.5)+fz*.010; o.append(tube(Z,.0098*np.sin(pi*(t*.86+.07))**.6,5,fz).uv(LASHUV))
        if girl:
            for q,l in((5,.034),(7,.036)): p=Z[q]; o.append(tube([p,p+A([s*l,-.012,-.010])],[.0065,.0015],4,fz).uv(LASHUV))
    return cat(*o).w('head')
LASHUV=fuv(A([[.116,1.647,0]]))[0]
def ears():
    C=A([.300,1.612,-.004]); I=C+A([.036,.006,.022]); R=raxis('y',-18)
    f=lambda p:smax(ell((p-C)@R.T,(0,0,0),(.052,.080,.048)),-ell(p,I,(.026,.052,.030)),.020)
    m=sdf(f,(.22,1.51,-.09),(.38,1.72,.08),.008,170,nh=.007); m.shade=ss(.016,-.004,ell(m.V,I,(.028,.054,.032))); return m.w('head')
def neck(): return tube([(0,y,z) for y,z in((1.33,-.005),(1.38,-.004),(1.42,0),(1.47,.004))],[.080,.074,.074,.076],14,(0,0,1),False).w(neckw)

# ---------- рука: полусогнутый кулачок, под рукоять вдоль Z ----------
def hand():
    k=1.46; w=A(J['handl'])
    def f(p):
        q=(p-w)/k; d=smin(cap(q,(-.045,0,-.002),(.02,0,0),.028,.028),rbox(q,(.044,-.004,.0),(.034,.021,.041),.020),.03); g=None
        for i in range(4):
            z=.031-.0208*i; L=1-.10*abs(i-1.2); P=[(.066,.004,z),(.066+.036*L,-.004,z*.96),(.066+.040*L,-.028,z*.93),(.074,-.044,z*.9)]
            c=np.minimum.reduce([cap(q,a,b,.0128,.0118) for a,b in zip(P,P[1:])]); g=c if g is None else smin(g,c,.004)
        d=smin(d,g,.012); d=smin(d,cap(q,(.086,-.020,-.024),(.086,-.020,.028),.0165,.0165),.006); t=np.minimum(cap(q,(.018,-.008,.030),(.050,-.022,.055),.0165,.0145),cap(q,(.050,-.022,.055),(.080,-.030,.046),.0145,.0125)); return smin(d,t,.010)*k
    m=sdf(f,w+A([-.075,-.10,-.09]),w+A([.185,.07,.12]),.0068,300,nh=.004,cut=lambda c:c[:,0]<w[0]-.05); return m.w(lambda V:dict(handl=ss(w[0]-.03,w[0]+.012,V[:,0]),armlol=1-ss(w[0]-.03,w[0]+.012,V[:,0])))
both=lambda m:cat(m,m.mirror())

# ---------- волосы ----------
def lock(P,r,tip=.007,n=7):   # прядь: точки (азимут, высота, внешний отступ от черепа)
    t=np.linspace(0,1,n); R=r*(.70+.30*np.sin(pi*np.minimum(t*1.25,1)))*(1-t**2.4)+tip; q=crv(P,n); p=A([E(a,e,o-x*.80) for (a,e,o),x in zip(q,R)]); return [(p[i],p[i+1],R[i],R[i+1]) for i in range(n-1)]
def lockd(l,p): return np.minimum.reduce([cap(p,a,b,r0,r1) for a,b,r0,r1 in l])
def locksf(L,k=.010):
    def f(p):
        d=None
        for l in L: c=lockd(l,p); d=c if d is None else smin(d,c,k)
        return d
    return f
def shell(off,cutc,cutr,lowb=1.455,lowf=1.70):   # шапочка волос с вырезом под лицо
    def f(p):
        d=ell(p,HC+A([0,.006,-.006]),HR+off); d=smax(d,-ell(p,cutc,cutr),.02); return smax(d,(lowb+(lowf-lowb)*ss(-.17,-.01,p[:,2]))-p[:,1],.03)
    return f
def boy_locks():
    F=[]; a=F.append
    a(lock([(-8,76,.03),(-50,54,.052),(-68,27,.072),(-80,2,.070)],.066)); a(lock([(-4,76,.03),(-34,56,.054),(-52,30,.074),(-64,5,.064)],.070))
    a(lock([(0,74,.03),(-19,56,.056),(-31,31,.074),(-42,5,.050)],.068)); a(lock([(4,74,.03),(-5,56,.056),(-12,33,.070),(-23,9,.042)],.062)); a(lock([(7,70,.03),(5,52,.050),(1,34,.058),(-8,17,.036)],.040))
    a(lock([(10,74,.03),(20,56,.056),(27,36,.068),(36,17,.048)],.056)); a(lock([(12,74,.03),(34,56,.056),(47,32,.074),(60,8,.062)],.066)); a(lock([(14,76,.03),(56,56,.054),(70,30,.072),(84,4,.072)],.064))
    for s in(-1,1):
        a(lock([(s*70,60,.03),(s*81,38,.054),(s*86,16,.064),(s*82,-12,.034)],.044)); a(lock([(s*95,62,.03),(s*101,36,.056),(s*107,12,.074),(s*113,-10,.070)],.064))
        a(lock([(s*66,20,.040),(s*76,17,.085),(s*84,11,.125),(s*90,2,.150)],.060,.008)); a(lock([(s*92,17,.040),(s*100,10,.090),(s*106,0,.125),(s*110,-10,.145)],.060,.008))
        a(lock([(s*122,58,.03),(s*126,30,.056),(s*128,0,.070),(s*131,-31,.064)],.068)); a(lock([(s*120,8,.040),(s*128,-2,.090),(s*133,-12,.115),(s*137,-22,.125)],.056,.008))
        a(lock([(s*150,56,.03),(s*152,24,.056),(s*153,-10,.066),(s*156,-43,.054)],.070)); a(lock([(s*150,4,.040),(s*156,-9,.090),(s*159,-24,.104),(s*161,-38,.106)],.054,.008))
    a(lock([(180,56,.03),(180,22,.056),(178,-14,.064),(176,-47,.052)],.070)); return F
def boy_top():   # макушка: крупные пряди от вихра к вискам, концы ложатся на нижний слой
    F=[]; a=F.append; c=(178,52,.05)
    a(lock([c,(-130,84,.105),(-34,62,.122),(-44,22,.082)],.084,.010)); a(lock([c,(-150,74,.100),(-74,56,.120),(-72,20,.105)],.084,.010)); a(lock([c,(80,88,.105),(12,60,.122),(-6,29,.070)],.072,.009)); a(lock([c,(120,80,.105),(50,58,.122),(46,21,.088)],.084,.010)); a(lock([c,(140,72,.100),(86,52,.118),(82,18,.110)],.082,.010))
    a(lock([c,(-160,62,.095),(-112,44,.112),(-104,12,.115)],.078,.010)); a(lock([c,(158,60,.095),(118,42,.112),(110,10,.115)],.078,.010)); a(lock([c,(-164,48,.095),(-146,30,.108),(-138,0,.110)],.076,.010)); a(lock([c,(164,48,.095),(146,30,.108),(138,0,.110)],.076,.010)); a(lock([(178,62,.05),(178,46,.095),(177,26,.108),(176,-2,.108)],.076,.010))
    a(lock([(178,50,.06),(-160,84,.125),(-88,80,.148),(-66,62,.180)],.046,.007)); return F
def hairshade(m,hi,lo,L,f,seed=2):   # впадины между прядями темнее, у каждой пряди свой тон, полоса блика
    rs=np.random.RandomState(seed); D=np.stack([lockd(l,m.V) for l in L]); tone=(1+rs.uniform(-.10,.12,len(L)))[D.argmin(0)]; k=ss(.45,1.0,f(m.V+m.N*.022)/.022); e=np.degrees(np.arcsin(np.clip((m.V[:,1]-HC[1])/HR[1]/1.15,-1,1))); y=np.exp(-((e-46)/13)**2)*np.clip((tone-.93)*5,0,1)
    m.C=(hx(lo)*(1-k[:,None])+hx(hi)*k[:,None])*tone[:,None]; m.C=m.C+(hx('#9c6444')-m.C)*(k*y*.60)[:,None]; return m
HAIRB=('#56301f','#2a140e'); HAIRG=('#4b2b21','#210f0d')
def boy_hair():
    global fB; L=boy_locks(); l=locksf(L); S=shell(.036,(0,1.575,.30),(.340,.272,.36)); fB=lambda p:smin(l(p),S(p),.018)
    m=sdf(fB,(-.52,1.42,-.50),(.52,2.12,.46),.0115,1950,nh=.006,cut=lambda c:(ell(c,HC,HR+.004)<-.012)|(c[:,1]>1.985)); return hairshade(m,*HAIRB,L,fB).w('head')
def boy_hairtop():
    L=boy_top(); l=locksf(L); S=lambda p:smax(ell(p,HC+A([0,.006,-.01]),HR+.058),1.875-p[:,1],.03); f=lambda p:smin(S(p),l(p),.014)
    m=sdf(f,(-.46,1.62,-.46),(.46,2.26,.46),.0115,1200,nh=.006,cut=lambda c:fB(c)<-.010); return hairshade(m,*HAIRB,L,f).w('head')
def girl_locks():
    F=[]; a=F.append
    for s in(-1,1):
        a(lock([(s*1,52,.040),(s*20,41,.058),(s*44,22,.066),(s*66,-3,.052)],.050,.009)); a(lock([(s*2,60,.040),(s*28,48,.058),(s*56,28,.070),(s*80,2,.066)],.058)); a(lock([(s*3,66,.040),(s*36,56,.056),(s*68,34,.068),(s*92,6,.070)],.062)); a(lock([(s*4,78,.040),(s*58,64,.056),(s*88,38,.068),(s*104,2,.072)],.066))
        a(lock([(s*20,86,.040),(s*94,62,.056),(s*110,32,.068),(s*118,-8,.070)],.068)); a(lock([(s*150,78,.040),(s*130,52,.056),(s*128,20,.068),(s*122,-22,.068)],.070)); a(lock([(s*170,66,.040),(s*156,42,.056),(s*147,4,.068),(s*134,-42,.062)],.072)); a(lock([(s*176,46,.040),(s*170,18,.056),(s*160,-18,.064),(s*146,-50,.056)],.070))
        a(lock([(s*60,20,.050),(s*72,6,.062),(s*77,-12,.050),(s*77,-34,.036)],.026,.005)); a(lock([(s*96,12,.05),(s*104,0,.095),(s*106,-15,.115),(s*104,-28,.135)],.022,.004))
    return F
def girl_hair():
    L=girl_locks(); l=locksf(L,.009); S=shell(.034,(0,1.592,.30),(.345,.292,.36)); f=lambda p:smin(l(p),S(p),.016)
    m=sdf(f,(-.48,1.36,-.46),(.48,2.10,.44),.0115,1650,nh=.006,cut=lambda c:ell(c,HC,HR+.004)<-.012); return hairshade(m,*HAIRG,L,f).w('head')
BR=crv([(.262,1.560,-.045),(.286,1.475,.020),(.296,1.385,.120),(.286,1.27,.184),(.274,1.16,.204),(.268,1.085,.202)],60)
def braid():
    T=nrm(np.gradient(BR,axis=0)); N=12; el=[]
    for i in range(N):
        t=(i+.5)/N; j=int(t*59); c=BR[j]; d=T[j]; out=nrm(np.cross(d,A([0,0,1.]))); fr=np.cross(out,d); s=1 if i%2 else -1; ax=nrm(d*.82-out*s*.57); sd=nrm(np.cross(ax,fr)); k=(.80+.35*math.sin(pi*min(1,t*1.15+.12)))*(1-.10*t); el.append((c+out*s*.022*k,np.stack([sd,ax,fr]),A([.036,.052,.045])*k))
    def f(p):
        d=None
        for c,R,r in el: x=ell((p-c)@R.T,(0,0,0),r); d=x if d is None else smin(d,x,.007)
        return d
    m=sdf(f,(.17,1.02,-.11),(.38,1.63,.28),.0085,440,nh=.005); g_=ss(.35,1.,f(m.V+m.N*.016)/.016)[:,None]; m.C=hx(HAIRG[1])*(1-g_)+hx('#583428')*g_
    e=BR[-1]; g=nrm(BR[-1]-BR[-4]); band=tube([e-g*.012,e+g*.004,e+g*.018],[.027,.031,.027],8).col('#f0a92c'); tuft=tube([e+g*.012,e+g*.035,e+g*.065,e+g*.10],[.019,.030,.024,.003],7).col('#3a1f1a'); m=cat(m,band,tuft)
    return m.w(lambda V:(lambda y:dict(head=ss(1.38,1.52,y),spine3=(1-ss(1.38,1.52,y))*ss(1.04,1.22,y),spine2=(1-ss(1.38,1.52,y))*(1-ss(1.04,1.22,y))))(V[:,1]))
def earring():
    c=A([.336,1.520,.012]); r=tube([c+A([0,.030*math.cos(a),.030*0+.012*math.sin(a)]) for a in np.linspace(0,2*pi,7)],.0060,4,(1,0,0),False)
    o=[ball(c+A([0,.036,0]),.012,6,4)]; d=c+A([0,-.028,0]); o.append(ball(d,(.012,.042,.030),8,5)); o.append(ball(d+A([0,-.050,0]),.010,5,4)); return cat(*o).col('#f5b52e').w('head'),ball(d+A([.008,0,0]),(.012,.024,.017),8,5).col('#c4161c').w('head')

# ---------- туловище и одежда ----------
def se(t,p): return np.sign(t)*np.abs(t)**p
def ringP(a,b,y,zc,th,p=.86): return np.stack([a*se(np.sin(th),p),np.broadcast_to(y,np.shape(th)),zc+b*se(np.cos(th),p)],-1)
TOR=A([[.866,.249,.178],[.95,.228,.164],[1.02,.222,.158],[1.10,.222,.155],[1.18,.230,.156],[1.25,.238,.152],[1.31,.235,.139],[1.348,.205,.121],[1.378,.150,.102],[1.405,.090,.090]])
TOR[:,1:]*=[1.10,1.04]
def prof(T,y): return [np.interp(y,T[:,0],T[:,i]) for i in(1,2)]
def shirt():
    n=20; th=np.arange(n)/n*2*pi; R=[(.89,.209,.130),(.862,.259,.173),(.854,.274,.185)]+[(y,a,b) for y,a,b in TOR]; P=np.stack([ringP(a,b,y,-.004,th) for y,a,b in R]); return grid(P,True,out=lambda V:np.c_[0*V[:,0],V[:,1],0*V[:,0]]).w(tors)
def placket():
    y=np.linspace(1.345,.870,9); a,b=prof(TOR,y); P=np.stack([np.stack([np.full(9,x),y,-.004+b*np.cos(np.arcsin(np.clip(abs(x)/a,0,1)))+dz],-1) for x,dz in((-.024,-.004),(-.022,.0055),(0,.007),(.022,.0055),(.024,-.004))],1); return grid(P,out=(0,1.1,0)).w(tors)
def buttons(c='#8a6a4a',ys=(1.30,1.22,1.13,1.04,.955)):
    return cat(*[ball((0,y,-.004+prof(TOR,y)[1]+.007),(.0105,.0105,.007),7,5) for y in ys]).col(c).w(tors)
def collar():   # отложной воротник с двумя уголками
    n=21; u=np.linspace(-1,1,n); th=pi+u*(pi-.20); f=ss(.62,1.,np.abs(u)); top=np.stack([.090*np.sin(th),1.418-.030*f,-.002+.088*np.cos(th)],-1); fold=np.stack([.104*np.sin(th),1.428-.030*f,-.002+.100*np.cos(th)],-1)
    lo=np.stack([.150*np.sin(th)*(1+.10*f),1.385-.072*f,-.004+.132*np.cos(th)*(1+.08*f)],-1); u2=np.stack([.138*np.sin(th),1.378-.062*f,-.004+.118*np.cos(th)],-1); return grid(np.stack([top,fold,(fold+lo)/2+A([0,.004,0]),lo,u2]),out=lambda V:np.c_[V[:,0]*.75,V[:,1]-.03,V[:,2]*.75]).w(lambda V:dict(spine3=np.ones(len(V))))
def standcollar():
    n=20; th=np.arange(n)/n*2*pi; P=np.stack([np.stack([r*np.sin(th),y+0*th-.012*np.cos(th),-.002+r*np.cos(th)],-1) for r,y in((.076,1.43),(.088,1.436),(.097,1.428),(.101,1.40),(.112,1.375))]); return grid(P,True,out=lambda V:np.c_[V[:,0]*.8,V[:,1]-.01,V[:,2]*.8]).w('spine3')
def sleeve(R,n=14,puff=0,cap_in=.62):   # R: (x от плеча, радиус); плечо закрыто сферой вокруг сустава
    r0=R[0][1]; X=[];r=[]
    for a in(90,56,26): X.append(-r0*math.sin(math.radians(a))); r.append(r0*math.cos(math.radians(a)))
    for x,q in R: X.append(x); r.append(q)
    X=A(X);r=A(r); th=np.arange(n)/n*2*pi; c=np.c_[SX+X,SY+0*X,np.interp(SX+X,[SX,SX+UP,SX+UP+LO],[.006,.003,.016])]; P=np.stack([c[:,0][:,None]+0*th,c[:,1][:,None]+r[:,None]*np.cos(th),c[:,2][:,None]+r[:,None]*np.sin(th)],-1); m=grid(P,True,out=lambda V:np.repeat(c,n,0)); m.rows=(len(X),n); return m.w(armw)
W=UP+LO
def shirt_sleeve(): return both(sleeve([(0,.086),(.06,.088),(.115,.085),(.165,.083),(.22,.081),(W-.080,.077),(W-.077,.087),(W-.048,.088),(W-.020,.086),(W-.018,.064),(W-.035,.040)]))
# брюки
def pants():
    def f(p):
        q=p.copy(); q[:,0]=np.abs(q[:,0]); y=q[:,1]; r=.004*np.sin(y*46)*ss(.36,.14,y)
        d=np.minimum(cap(q,(LM-.044,.90,-.002),(LM,.516,.022),.116,.115),cap(q,(LM,.516,.022),(LM,.15,-.012),.112,.108))-r; d=smax(d,.105-y,.02); t=smin(ell(p,(0,.880,-.004),(.244,.140,.163)),ell(p,(0,.785,.004),(.14,.080,.108)),.05); return smin(d,smax(t,y-.965,.02),.045)
    m=sdf(f,(-.34,.06,-.20),(.34,1.0,.20),.014,760,True,nh=.006)
    def w(V):
        l=legw(np.abs(V)); x=ss(-.045,.045,V[:,0]); o={}
        for k,v in l.items(): 
            if k=='hips':o[k]=v
            else:o[k]=v*x;o[k[:-1]+'r']=v*(1-x)
        return o
    return m.w(w)
# обувь: подошва и верх общие для всех образов
def sole():
    n=16; a=np.arange(n)/n*2*pi; z=.058+.176*np.cos(a); x=np.sign(np.sin(a))*np.abs(np.sin(a))**.80*.108*(1+.08*np.cos(a))+LM+.004
    R=[(0,.0),(0,.93),(.012,1.0),(.030,1.0),(.043,.965),(.046,.80)]; P=np.stack([np.stack([LM+.004+(x-LM-.004)*k,np.full(n,y),.056+(z-.056)*(k if k<.9 else 1-(1-k)*.55)],-1) for y,k in R]); return both(grid(P,True,out=(LM,.024,.05)).w('footl'))
def shoef(p):
    q=p-A([LM+.004,0,0]); d=ell(q,(0,.056,.140),(.102,.080,.086)); d=smin(d,ell(q,(0,.064,-.024),(.094,.090,.088)),.07); d=smin(d,cap(q,(0,.10,-.018),(0,.122,-.018),.096),.05); d=smin(d,cap(q,(0,.075,.085),(0,.120,.010),.068,.070),.05); return smax(smax(d,.036-p[:,1],.012),p[:,1]-.176,.02)
def upper(): return both(sdf(shoef,(.03,.02,-.15),(.31,.2,.27),.0105,270,nh=.006).w(lambda V:dict(footl=ss(.19,.12,V[:,1]),leglol=1-ss(.19,.12,V[:,1]))))
def onshoe(x,z,o=.004): p=A([[LM+.004+x,.03,z]]); return ray(shoef,p,A([[0,1.,0]]),0,.2)[0]+A([0,o,0])
def laces():
    o=[]
    for z in(.158,.128,.098): o.append(tube([onshoe(x,z+abs(x)*.10,.001) for x in(-.056,-.028,0,.028,.056)],[.007,.010,.0105,.010,.007],5,(0,0,1)))
    return both(cat(*o).col('#f7f3ea').w('footl'))
def shaft():
    n=16; a=np.arange(n)/n*2*pi; R=[(.105,.110),(.15,.123),(.22,.129),(.29,.133),(.365,.138),(.380,.139),(.384,.131),(.365,.119)]; zc=lambda y:np.interp(y,[.1,.516],[-.016,.022]); P=np.stack([np.stack([LM+r*np.sin(a),np.full(n,y),zc(y)+r*np.cos(a)*1.02],-1) for y,r in R])
    t=np.minimum(a,2*pi-a)/pi; x,y0,w,h=BOOT; v=A([1.02,.86,.62,.34,.045,-.0,-.04,-.05]); U=np.stack([np.broadcast_to(x+t*w*1.12,(8,n)),np.repeat((y0+v*h)[:,None],n,1)],-1)/512; U[...,0]=np.minimum(U[...,0],(x+w+3)/512); return both(grid(P,True,out=lambda V:np.c_[np.full(len(V),LM),V[:,1],zc(V[:,1])],UV=U).w(legw))
def patch(k): x,y=PATCH[k]; return A([x+12,y+12])/512

# чапан
ROB=A([[.375,.392,.318],[.50,.366,.294],[.65,.332,.262],[.78,.300,.230],[.90,.272,.202],[.98,.258,.188],[1.10,.252,.179],[1.20,.258,.179],[1.27,.260,.172],[1.32,.248,.157],[1.355,.212,.136],[1.385,.164,.119],[1.41,.114,.103]])
ROB[:,1:]*=[1.10,1.05]; YH,YT=.375,1.41; BAND=.110
def robe_ring(y,ss_,off=0):   # точки по длине дуги от края борта
    a,b=prof(ROB,y); a+=off;b+=off; th=np.linspace(0,pi,400); p=ringP(a,b,y,-.008,th); x0=.078+.016*ss(1.0,.45,y); i=np.searchsorted(p[:140,0],x0); p=p[i:]; L=np.r_[0,np.cumsum(np.linalg.norm(np.diff(p,axis=0),axis=1))]; S=L[-1]
    s=np.where(ss_<=BAND,ss_,BAND+(ss_-BAND)/(SH-BAND)*(S-BAND)); return np.stack([np.interp(s,L,p[:,k]) for k in range(3)],-1)
SH=1.; SH=float((lambda p:np.linalg.norm(np.diff(p,axis=0),axis=1).sum())(ringP(ROB[0,1],ROB[0,2],.375,0,np.linspace(math.asin(.18),pi,400))))
def seam(m): k=np.abs(m.V[:,0])<1e-6; m.N[k,0]=0; m.N=nrm(m.N); return m   # общий шов по центру спины
def robe():
    sc=np.r_[0,.012,.055,BAND,np.linspace(BAND,SH,9)[1:]]; ys=np.r_[.375,.388,.44,.52,.61,.70,.80,.90,1.00,1.10,1.20,1.27,1.32,1.355,1.385,1.41]; nc=len(sc)
    O=np.stack([robe_ring(y,sc) for y in ys]); nn=O.copy(); wav=.010*np.sin(sc/SH*pi*5.5)*ss(BAND,.25,sc)
    O=O+np.stack([nrm(O*A([1,0,1.]))[j]*(wav*ss(.95,.5,y))[:,None] for j,y in enumerate(ys)])
    I=np.stack([robe_ring(y,sc,-.014) for y in ys]); I[0,:,1]+=.004
    U=np.zeros(O.shape[:2]+(2,)); v=(wy(YT)-wy(ys))/(wy(YT)-wy(YH)); 
    for j in range(len(ys)): vv=np.where(sc<=BAND+1e-6,v[j],max(v[j],.785)); U[j]=np.c_[np.minimum(sc/SH*512,509),3+vv*506]/512
    iu=np.broadcast_to(patch('lining'),U.shape)
    out=lambda V:np.c_[V[:,0]*.5,V[:,1]+.03,V[:,2]*.5]
    a=grid(O,out=out,UV=U); b=flip(grid(I[:11],out=out,UV=iu[:11])); g=np.broadcast_to(patch('gold'),(2,nc,2)); r1=grid(np.stack([O[0],I[0]]),UV=np.stack([U[0]*0+patch('gold')]*2),out=(0,1.,0)); r2=grid(np.stack([O[:,0],I[:,0]],0),UV=np.full((2,len(ys),2),1.)*patch('gold'),out=(.25,1,0))
    top=grid(np.stack([O[-1],O[-1]*A([.93,1,.93])+A([0,.010,0]),I[-1]*A([.9,1,.9])]),UV=np.full((3,nc,2),1.)*patch('gold'),out=lambda V:np.c_[V[:,0]*.9,V[:,1]-.02,V[:,2]*.9])
    h=cat(a,b,r1,r2,top); return seam(cat(h,h.mirror())).w(skirt)
def robe_sleeve():
    E1=W+.004; R=[(0,.096),(.055,.101),(.115,.103),(.175,.108),(E1-.125,.118),(E1-.120,.121),(E1-.060,.130),(E1-.014,.137),(E1,.136),(E1-.004,.124),(E1-.05,.072),(E1-.06,.046)]
    m=sleeve(R,16); nr,n=m.rows; V=m.V.reshape(nr,n,3); U=np.zeros((nr,n,2)); x,y,w,h=CUFF; q=(np.arange(n)%8); q=np.where(q>4,8-q,q)/4.
    U[:]=(x-22,y+h/2)
    for j,xx in enumerate([0]*3+[a for a,_ in R]):
        if j>=3 and E1-.1201<=xx and j<=3+8: U[j]=np.c_[np.full(n,x-5+(xx-(E1-.12))/.12*(w+4)),y+q*h]
    U/=512; U[3+9:]=patch('lining'); m.UV=U.reshape(-1,2); return both(m)
def cuffshirt(): return both(tube([(SX+x,SY,z) for x,z in((W-.07,.010),(W-.010,.0145),(W+.016,.016),(W+.020,.016))],[.049,.050,.050,.044],10).w(armw)).col('#f1e6cf')
def under(P,k):   # слой под чапаном: спина и бока чуть уже, чтобы в беге не протыкал ткань
    P=P.copy(); z=P[...,2]; w=ss(.03,-.10,z)*ss(.40,.47,P[...,1])*ss(1.12,1.0,P[...,1]); P[...,2]=z*(1-k*w); P[...,0]*=1-.5*k*w; return P
def undershirt(m): m=m.copy(); m.V=under(m.V,.24); return m.w(skirt)
def dress():
    n=28; th=np.arange(n)/n*2*pi; R=[(1.02,.200,.140,0),(.95,.230,.160,0),(.85,.254,.186,0),(.70,.292,.224,0),(.54,.330,.260,0),(.425,.350,.276,0),(.417,.338,.264,0),(.395,.350,.278,.35),(.345,.366,.294,.8),(.305,.376,.304,1.),(.300,.366,.294,1.),(.345,.330,.260,.6)]
    P=np.stack([ringP(a*1.09,b*1.05,y,-.008,th)*(1+.042*k*np.cos(th*7)[:,None]*A([1,0,1])) for y,a,b,k in R]); P=under(P,.15); m=grid(P,True,out=lambda V:np.c_[0*V[:,0],V[:,1]+.02,0*V[:,0]]); f=np.concatenate([np.full(n,1.) if k==0 else 1-.20*k*(1-np.cos(th*7))/2 for *_,k in R]); return m.col('#f7ead0').mul(f).w(skirt)
def girdle(y=1.005,h=.045,off=.012):
    n=24; th=np.arange(n)/n*2*pi; P=[]
    for dy,o in((-h/2,-.004),(-h/2,off),(h/2,off),(h/2,-.004)): a,b=prof(ROB,y+dy); P.append(ringP(a+o,b+o,y+dy,-.008,th))
    P=np.stack(P); m=grid(P,True,out=lambda V:np.c_[V[:,0]*.97,0*V[:,1]+y,V[:,2]*.97]).col('#3a221b').w(skirt); z=-.008+prof(ROB,y)[1]+off; b=ball((0,y,z),(.050,.043,.014),12,5); b2=cat(ball((0,y,z+.010),(.018,.018,.009),6,5),*[ball((.034*math.cos(t),y+.028*math.sin(t),z+.007),.008,4,4) for t in np.arange(6)/6*2*pi]); return m,cat(b.col('#f2b02e'),b2.col('#ffcf5a')).w(skirt)

# куртка
JK='#403a3e'
JAC=TOR.copy(); JAC[:,1]+=A([.030,.050,.056,.056,.050,.040,.030,.026,.022,.024]); JAC[:,2]+=A([.022,.036,.038,.036,.032,.028,.026,.024,.022,.022])
def jacket():
    ys=np.r_[.842,.855,.900,.912,.98,1.055,1.065,1.12,1.18,1.19,1.24,1.30,1.345,1.375,1.40]; ring=lambda y,off,s:None; sc=np.r_[0,.001,.017,.018,np.linspace(.018,1,12)[1:]]; P=[];Pi=[]
    for y in ys:
        a,b=prof(JAC,max(y,.88)); pf=-.016 if y<.905 else .006*abs(math.sin((y-.912)/.125*pi)); a+=pf;b+=pf
        for o,L in((0,P),(-.016,Pi)):
            th=np.linspace(0,pi,300); p=ringP(a+o,b+o,y,-.006,th); i=np.searchsorted(p[:100,0],.080); p=p[i:]; l=np.r_[0,np.cumsum(np.linalg.norm(np.diff(p,axis=0),axis=1))]; s=np.where(sc<.0181,sc*1.35,sc*l[-1]); L.append(np.stack([np.interp(s,l,p[:,k]) for k in range(3)],-1))
    P=np.stack(P);Pi=np.stack(Pi); nc=len(sc); blk,org=hx(JK),hx('#f5821f'); C=np.broadcast_to(blk,P.shape).copy(); C[:,:3]=org; C[:3]*=.86; C[:3,:3]=org
    out=lambda V:np.c_[V[:,0]*.5,V[:,1]+.02,V[:,2]*.5]; a=grid(P,out=out,C=C); b=flip(grid(Pi[:,:7],out=out,C=np.broadcast_to(org*.8,Pi[:,:7].shape))); r1=grid(np.stack([P[0],Pi[0]]),out=(0,1.1,0)).col('#2c2729'); r2=grid(np.stack([P[:,0],Pi[:,0]]),out=(.25,1.1,0)).col('#f5821f')
    # косой карман и шнурок
    k=lambda x,y:(lambda aa,bb:A([x,y,-.006+bb*se(np.cos(np.arcsin(np.clip((x/aa),0,1)**(1/.86))),.86)+.006]))(*[q+.005 for q in prof(JAC,y)])
    pk=tube([k(.178,1.045),k(.190,1.000),k(.205,.955)],[.010,.011,.010],6,(0,0,1)).col('#f5821f'); st=tube([k(.128,1.32)-A([0,0,.004]),k(.130,1.27)-A([0,0,.001]),k(.130,1.215)-A([0,0,.001])],.0052,5,(1,0,0)).col('#f5821f'); en=tube([k(.130,1.215),k(.130,1.198),k(.130,1.180)],[.006,.0095,.007],6,(1,0,0)).col('#d9660f')
    h=cat(a,b,r1,r2,pk,st,en); return seam(cat(h,h.mirror())).w(tors)
def jacket_sleeve():
    E1=W-.030; m=sleeve([(0,.102),(.045,.114),(.092,.107),(.097,.107),(.15,.121),(.200,.113),(.205,.113),(.25,.123),(E1-.047,.112),(E1-.040,.084),(E1-.005,.083),(E1,.077),(E1-.02,.044)],16); m.col(JK); nr,n=m.rows; k=np.ones(nr); k[12:]=.80; m.mul(np.repeat(k,n)); 
    return both(m)
def hood():
    n=25; u=np.linspace(-1,1,n); th=pi+u*(pi-.42); bk=ss(.95,.25,np.abs(u)); S=[]
    # сечение: внутренний край у шеи -> кант -> наружу вниз
    for r,y,rb,yb in((.098,1.365,.100,1.365),(.130,1.402,.138,1.405),(.168,1.414,.190,1.436),(.184,1.408,.222,1.442),(.200,1.386,.252,1.418),(.206,1.352,.262,1.362),(.188,1.316,.232,1.300),(.140,1.300,.170,1.275)):
        R=r+(rb-r)*bk; Yy=y+(yb-y)*bk-.040*ss(.72,1,np.abs(u)); S.append(np.stack([R*np.sin(th)*1.06,Yy,-.012+R*np.cos(th)*.98],-1))
    S=np.stack(S); C=np.broadcast_to(hx(JK),S.shape).copy(); C[:4]=hx('#f5821f'); a=grid(S,out=lambda V:np.c_[V[:,0]*.86,V[:,1]*0+1.36,V[:,2]*.86],C=C); return a.w('spine3')
def belt():
    n=26; th=np.arange(n)/n*2*pi; P=np.stack([ringP(.260+o,.176+o,y,-.004,th) for y,o in((.826,-.004),(.826,.008),(.868,.008),(.868,-.004))]); m=grid(P,True,out=lambda V:np.c_[V[:,0]*.97,0*V[:,1]+.847,V[:,2]*.97]).col('#7a4020').w('hips')
    z=.187; b=sdf(lambda p:rbox(p,(0,.846,z),(.052,.036,.011),.010),(-.07,.79,.145),(.07,.90,.205),.0075,90); d=cat(*[tube([(s*(.006+.018*math.sin(t)),.846+.017*math.cos(t),z+.011) for t in np.linspace(.3,2*pi-.6,7)],.0036,4,(0,0,1)) for s in(-1,1)]); return m,cat(b.col('#f0ab2c'),d.col('#7a4a10')).w('hips')

# ---------- шапки ----------
def capdome():
    n=30; th=np.arange(n)/n*2*pi; el=A([-4,6,18,32,47,62,76,88,90]); c=A([0,1.862,-.012]); P=[];C=[]; seam=np.abs(((th/(2*pi)*6+.5)%1)-.5)*2   # 0 на шве
    for e in el:
        q=math.radians(e); g=ss(0,.22,seam); r=1-.012*(1-g)*(e<80); y=c[1]+.286*math.sin(q)*r+(-.030*(1-np.cos(th))*ss(40,-5,e)); P.append(np.stack([.352*math.cos(q)**.92*np.sin(th)*r,y+0*th,c[2]+.350*math.cos(q)**.92*np.cos(th)*r],-1)); C.append(hx('#7d8442')*(.88+.12*g)[:,None])
    P=[P[0]*A([.94,1,.94])]+P; C=[C[0]*.7]+C; m=grid(np.stack(P),True,out=c,C=np.stack(C)); b=ball((0,c[1]+.286,c[2]),(.030,.016,.030),10,5).col('#6b7238')
    # козырёк
    nu=15;u=np.linspace(-1,1,nu); a=u*math.radians(63); T=[];Bt=[]
    for k in(0,.35,.75,1.): 
        ext=.140*k*np.cos(u*pi/2)**.55; r=.346+ext; y=1.868-.020*(1-np.cos(a))-.072*u**2*(1-.1*k)-.050*k**1.7+.018*k; T.append(np.stack([r*np.sin(a),y,c[2]+r*np.cos(a)*1.02],-1)); Bt.append(T[-1]-A([0,.024*(1-.30*k),0]))
    out=lambda V:np.c_[V[:,0]*.9,0*V[:,1]+1.60,V[:,2]*.7]; t=grid(np.stack(T+[Bt[-1]]),out=out).col('#737a3b'); bo=flip(grid(np.stack(Bt),out=out)).col('#4f5528'); return cat(m,b,t,bo).w('head')
def borik():
    rs=np.random.RandomState(5); yc=lambda th:1.835+.050*np.cos(th)-.012*np.cos(2*th); B=[]
    for row,(ph,n) in enumerate(((-62,24),(-18,25),(26,24),(66,21))):
        for i in range(n):
            th=(i+.5*(row%2)+rs.uniform(-.16,.16))/n*2*pi; p=math.radians(ph+rs.uniform(-6,6)); o=A([math.sin(th),0,math.cos(th)]); c=A([0,yc(th),-.012])+o*(.322+.068*math.cos(p))+A([0,.094*math.sin(p),0]); d=nrm(o*-math.sin(p)*.7+A([0,-math.cos(p)-.15,0])+o*.05); B.append((c-d*.014,c+d*.018,.036+rs.uniform(-.004,.004),.030))
    def f(p):
        th=np.arctan2(p[:,0],p[:,2]+.012); r=np.hypot(p[:,0],p[:,2]+.012)-.322; h=p[:,1]-yc(th); d=ell(np.c_[r,h,0*r],(0,0,0),(.080,.106,1.))
        for a,b_,r0,r1 in B: d=smin(d,cap(p,a,b_,r0,r1),.020)
        return d
    m=sdf(f,(-.46,1.62,-.47),(.46,2.03,.45),.0125,1000,nh=.013,cut=lambda c:np.hypot(c[:,0],c[:,2]+.012)<.285); k=ss(.30,1.0,f(m.V+m.N*.02)/.02)[:,None]; m.C=hx('#8d4a1c')*(1-k)+hx('#e39a4c')*k
    n=24; t2=np.arange(n)/n*2*pi; el=A([0,20,40,58,74,90]); seam=np.abs(((t2/(2*pi)*6+.5)%1)-.5)*2; P=[];C=[]
    for e in el: q=math.radians(e); g=ss(0,.3,seam); r=1-.02*(1-g)*(e<80); P.append(np.stack([.322*math.cos(q)*np.sin(t2)*r,1.885+.275*math.sin(q)*r+0*t2,-.012+.322*math.cos(q)*np.cos(t2)*r],-1)); C.append(hx('#4d3732')*(.72+.28*g)[:,None])
    d=grid(np.stack(P),True,out=(0,1.8,0),C=np.stack(C)); b=ball((0,2.205,-.012),.078,12,8); v=nrm(b.V-A([0,2.205,-.012])); l=np.abs(np.sin(v[:,0]*9+v[:,1]*4)*np.sin(v[:,2]*9+1)*1.)**.6; b.V+=v*(.018*l)[:,None]; b.C=np.clip(hx('#d98a3e')*(.6+.5*l)[:,None],0,1); return cat(m,d,b).w('head')
def takiya_hat(box):
    n=32; a=np.arange(n)/n*2*pi; t=np.minimum(a,2*pi-a)/pi; c=A([0,0,-.022]); R=[(1.865,.300,1.),(1.858,.312,1.),(1.915,.315,.72),(1.98,.311,.38),(2.044,.300,.04),(2.070,.280,None),(2.094,.215,None),(2.108,.110,None),(2.112,0,None)]; P=[];U=[]; x,y0,w,h=box
    for y,r,v in R: P.append(np.stack([r*np.sin(a),y+.038*np.cos(a)*ss(2.13,1.9,y)+.0*a,c[2]+r*np.cos(a)*.98],-1)); U.append(np.stack([x+t*w*.985,np.full(n,y0+(v if v is not None else -.02)*h)],-1)/512)
    U[0][:]=A([x+20,y0+h+2])/512
    for i in(5,6,7,8): U[i][:]=A([x+150,y0+1])/512 if i>5 else U[i]
    return grid(np.stack(P),True,out=(0,1.95,-.03),UV=np.stack(U)).w('head')
def high_hat():
    n=28; a=np.arange(n)/n*2*pi; t=np.minimum(a,2*pi-a)/pi; x,y0,w,h=HATH; R=[(1.80,.322,1.01),(1.785,.345,1.0),(1.80,.350,.97),(1.90,.360,.75),(1.985,.368,.57),(1.992,.360,.55),(1.985,.338,.535),(2.06,.305,.42),(2.15,.243,.29),(2.24,.163,.16),(2.31,.085,.06),(2.352,.028,.005),(2.362,0,0)]; P=[];U=[]
    for i,(y,r,v) in enumerate(R): tilt=ss(2.3,1.8,y); P.append(np.stack([r*np.sin(a),y+tilt*(.045*np.cos(a)+(.020*np.cos(a*2)*ss(1.85,2.0,y) if y<2 else 0)),-.012+r*np.cos(a)*.97],-1)); U.append(np.stack([x+t*w*.985*min(1,r/.338),np.full(n,y0+v*h)],-1)/512)
    m=grid(np.stack(P),True,out=lambda V:np.c_[V[:,0]*.4,V[:,1]*0+1.9,V[:,2]*.4],UV=np.stack(U))
    # наушники
    fl=[]
    for s in(1,):
        y=np.linspace(1.84,1.475,7); th=A([-1,-.76,-.74,0,.74,.76,1]); L=[];In=[]
        for k,yy in enumerate(y): wd=.056+.014*k/6; bow=.362+.020*math.sin(k/6*pi)+.004*k; L.append(np.stack([bow-.012*th**2,yy+0*th,-.010+wd*th],-1)); In.append(L[-1]-A([.016,0,0]))
        O=np.stack(L);I=np.stack(In); red=patch('red');gold=A([x+30,y0+h])/512; Uo=np.zeros((7,7,2)); Uo[...,0]=(x+np.abs(th)*46)/512; Uo[...,1]=((y0+4+np.arange(7)/5.*.50*h)/512)[:,None]; Uo[-1]=gold; Uo[-2]=np.where(np.abs(th)[:,None]<9,gold,0); Uo[:,[0,1,5,6]]=gold; o1=grid(O,out=(0,1.6,0),UV=Uo); i1=flip(grid(I,out=(0,1.6,0),UV=Uo*0+red)); loop=np.r_[O[:,0],O[-1,1:],O[::-1,-1][1:]]; lp2=np.r_[I[:,0],I[-1,1:],I[::-1,-1][1:]]; e=grid(np.stack([loop,lp2]),out=(.37,1.66,-.01),UV=np.full((2,len(loop),2),1.)*gold); fl.append(cat(o1,i1,e))
    q=fl[0].rot('y',-38,(.30,1.6,-.01)).at((-.004,0,.040)); return cat(m,q,q.mirror()).w('head')
def plume():
    o=[]
    for i,(az,l,h) in enumerate(((0,.05,.16),(60,.15,.155),(-60,.15,.155),(100,.205,.12),(-100,.205,.12),(145,.13,.17),(-145,.13,.17),(180,.10,.20))):
        d=hdir(az,0); p=crv([A([0,2.33,-.012]),A([0,2.33+h*.75,-.012])+d*l*.35,A([0,2.33+h,-.012])+d*l*.85,A([0,2.33+h*.72,-.012])+d*(l*1.25)],7); t=np.linspace(0,1,7); m=tube(p,.040*np.sin(pi*(t*.80+.14))**.8*(1-.75*t**4),6,np.cross(d,A([0,1.,0])),flat=.42); k=np.concatenate([[.72],np.repeat(.72+.28*t,1),[1.]]); m.col('#fffdf6'); nn=len(m.V)//6; m.mul(np.repeat(np.linspace(.78,1,nn),6)*np.tile(1-.07*(np.arange(6)%2),nn)); o.append(m)
    return cat(*o).w('head')
def bag():
    c=A([.312,.720,.172]); f=lambda p:rbox(p,c,(.092,.086,.042),.034); m=sdf(f,c-.13,c+.13,.013,180).col('#5d6b2c'); g=sdf(lambda p:smax(rbox(p,c+A([0,.026,.006]),(.097,.064,.047),.034),(c[1]-.012)-p[:,1],.012),c-.13,c+.14,.013,140).col('#6d7c34'); b=sdf(lambda p:rbox(p,c+A([0,-.014,.056]),(.013,.020,.006),.005),c+A([-.03,-.05,.035]),c+A([.03,.03,.08]),.006,60).col('#f0b43a'); R=raxis('y',32)
    def r(m): return m.rot('y',32,c)
    m,g,b=r(m),r(g),r(b); w=lambda V:{k:np.repeat(v,len(V)) for k,v in skirt(A([[.25,.80,.12]])).items()}
    # ремень: по телу через правое плечо
    a=np.linspace(-pi,pi,41); S=[]
    for t in a:     # t=0 спереди-слева внизу; наклонная петля вокруг торса
        th=t+math.radians(72); hgt=.5-.5*math.cos(t); y=.80+(1.385-.80)*hgt**.88; aa,bb=prof(ROB,y); x=(aa+.012)*se(math.sin(th),.86); z=-.008+(bb+.012)*se(math.cos(th),.86); S.append((x,y,z))
    S=A(S); T=nrm(np.gradient(S,axis=0)); nn=nrm(S*A([1,0,1.])+A([0,.0,0])); nn=nrm(nn-T*(nn*T).sum(1)[:,None]); side=np.cross(T,nn); P=np.stack([S-side*.022,S-side*.019+nn*.008,S+side*.019+nn*.008,S+side*.022]); st=grid(P,out=lambda V:np.tile(S-nn*.05,(4,1))).col('#5d6b2c').w(skirt); return cat(m.w(w),g.w(w),st),b.w(w)

# ==================== анимации ====================
# ---------- анимации: клипы хранят мировые цели, IK переводит в повороты суставов ----------
def m2q(R):
    t=np.trace(R)
    if t>0: s=math.sqrt(t+1)*2; q=[(R[2,1]-R[1,2])/s,(R[0,2]-R[2,0])/s,(R[1,0]-R[0,1])/s,s/4]
    else:
        i=int(np.argmax(np.diag(R))); j,k=(i+1)%3,(i+2)%3; s=math.sqrt(max(1e-12,R[i,i]-R[j,j]-R[k,k]+1))*2; q=[0]*4; q[i]=s/4; q[j]=(R[j,i]+R[i,j])/s; q[k]=(R[k,i]+R[i,k])/s; q[3]=(R[k,j]-R[j,k])/s
    return nrm(A(q,float))
def eul(x=0,y=0,z=0): return raxis('y',y)@raxis('x',x)@raxis('z',z)
off=lambda b:A(J[b])-A(J[PAR[b]])
def frame(d,n): d=nrm(d); n=nrm(n-d*(n@d)); return np.stack([d,n,np.cross(d,n)],1)
def ik2(o,t,a,b,n):   # концы костей a,b (покой); n(d): нормаль плоскости сгиба; -> мировые повороты
    la,lb=np.linalg.norm(a),np.linalg.norm(b); v=t-o; L=np.clip(np.linalg.norm(v),abs(la-lb)+.004,(la+lb)*.9985); d=nrm(v); nn=nrm(n-d*(n@d)); s=np.cross(nn,d); ca=(la*la+L*L-lb*lb)/(2*la*L); e=d*ca*la+s*math.sqrt(max(0,1-ca*ca))*la; return e,d*L-e,nn
class Pose:
    def __init__(s): s.r={b:np.eye(3) for b in BONES}; s.pos=A(J['hips'],float)
    def set(s,b,x=0,y=0,z=0): s.r[b]=eul(x,y,z); return s
    def world(s,b):
        if PAR[b] is None: return s.r[b],s.pos
        R,P=s.world(PAR[b]); return R@s.r[b],P+R@off(b)
    def leg(s,q,foot,fr=np.eye(3),knee=0.):   # стопа в точке foot с мировым поворотом fr
        S=1 if q=='l' else -1; PR,_=s.world('hips'); _,o=s.world('legup'+q); a,b=off('leglo'+q),off('foot'+q); n=raxis('y',S*knee)@A([1.,0,0]); u,l,nn=ik2(o,A(foot),a,b,-n); nr=A([-1.,0,0]); Ru=frame(u,nn)@frame(a,nr).T; Rl=frame(l,nn)@frame(b,nr).T
        s.r['legup'+q]=PR.T@Ru; s.r['leglo'+q]=Ru.T@Rl; s.r['foot'+q]=Rl.T@fr; return s
    def arm(s,q,hand,pole,hr=None,twist=0,sh=(0,0,0)):   # кисть в точке hand, локоть смотрит в сторону pole
        S=1 if q=='l' else -1; s.r['sh'+q]=eul(*sh); PR,_=s.world('sh'+q); _,o=s.world('armup'+q); a,b=off('armlo'+q),off('hand'+q); hand=A(hand,float); v=nrm(hand-o); pl=A(pole,float); pl=pl-v*(pl@v); n=np.cross(v,-nrm(pl)); u,l,nn=ik2(o,hand,a,b,-n*1.)
        if (u@pl)<0: u,l,nn=ik2(o,hand,a,b,n)
        nr=nrm(np.cross(a,b)+A([0,-S*1e-6,0])); nw=nrm(np.cross(u,l)); Ru=frame(u,nw)@frame(a,nr).T; Rl=frame(l,nw)@frame(b,nr).T
        if twist: Rl=Rl
        s.r['armup'+q]=PR.T@Ru; s.r['armlo'+q]=Ru.T@Rl; s.r['hand'+q]=np.eye(3) if hr is None else Rl.T@hr; return s
def hrot(S,fing,palm):   # мировой поворот кисти: пальцы вдоль fing, ладонь смотрит в palm
    f=nrm(A(fing,float)); p=A(palm,float); p=nrm(p-f*(p@f)); X=f*S; Yy=-p; return np.stack([X,Yy,np.cross(X,Yy)],1)
FL=lambda x=.012,z=0,y=0:A(J['footl'],float)+A([x,y,z]); FR=lambda x=.012,z=0,y=0:A(J['footr'],float)+A([-x,y,z])
sn=lambda t,k=1,p=0:math.sin(2*pi*(k*t+p)); cs_=lambda t,k=1,p=0:math.cos(2*pi*(k*t+p))
def rest_arm(p,q,t,dy=0,out=0,fz=0):
    S=1 if q=='l' else -1; p.arm(q,(S*(.398+out),.945+DY+dy,.050+fz),(S*.55,.1,-1),hrot(S,(S*.10,-1,.16),(-S*1,-.1,-.25)),sh=(0,0,-S*3))
def kid_idle(t):
    p=Pose(); b=sn(t,2); p.pos=p.pos+A([.012*sn(t),-.014-.004*b,0]); p.set('hips',0,1.5*sn(t),1.2*sn(t)); p.set('spine1',.6*b+1,0,-1.2*sn(t)); p.set('spine2',-1.2*b,0,-.8*sn(t)); p.set('spine3',-1.*b,0,0); p.set('neck',.8*b,3*sn(t,1,.1),0); p.set('head',-1+1.2*sn(t,2,.1),4*sn(t,1,.12),2.2*sn(t,1,.3))
    p.leg('l',FL(.048),eul(0,14,0),12); p.leg('r',FR(.048),eul(0,-14,0),12); rest_arm(p,'l',t,.006*b,.004*b,.010*sn(t)); rest_arm(p,'r',t,.006*b,.004*b,-.010*sn(t)); return p
def kid_cheer(t):   # присел, прыжок, руки вверх
    p=Pose(); u=(t*2)%1; j=max(0,math.sin(pi*np.clip((u-.22)/.56,0,1))); c=max(0,math.cos(2*pi*u))**2; y=.150*j; p.pos=p.pos+A([0,y-.045*c-.006,0]); a=sn(t*1,1)
    p.set('hips',4*c,0,0); p.set('spine1',4*c-2*j,0,1.5*a); p.set('spine3',-5*j+3*c,0,1.5*a); p.set('neck',-3*j,0,-1.*a); p.set('head',-7*j+4*c,3*a,-3*a); fy=y*.92; k=10*j
    p.leg('l',FL(.045+.035*j,-.03*j,fy),eul(20*j,12,0),14); p.leg('r',FR(.045+.035*j,-.03*j,fy),eul(20*j,-12,0),14); h=float(p.world('spine3')[1][1]-J['spine3'][1])
    for q,S in(('l',1),('r',-1)): e=.5+.5*j; p.arm(q,(S*(.572+.010*sn(t,2,.1*S)),1.515+DY+.075*j+h*.9,.075),(S*.5,-1,-.3),hrot(S,(S*.45,1,.05),(0,.05,1)),sh=(0,0,S*8))
    return p
def kid_think(t):   # рука у щеки, вторая поддерживает локоть
    p=Pose(); b=sn(t,2); p.pos=p.pos+A([-.014,-.016-.003*b,0]); p.set('hips',0,-4,-1.5); p.set('spine1',1.5+.5*b,-2,1.); p.set('spine2',1-.9*b,-2,.6); p.set('spine3',1-.8*b,-2,.4); p.set('neck',-3,4+3*sn(t),3); p.set('head',-6+2.2*sn(t,1,.2),7+5*sn(t,1,.05),7+1.5*sn(t,1,.35))
    p.leg('l',FL(.052,.02),eul(0,18,0),14); p.leg('r',FR(.042,-.01),eul(0,-12,0),12); R,P=p.world('head')
    c=P+R@(A([-.150,-.045,.262])*(1+HK)); tap=.008*max(0,sn(t,3)); p.arm('r',c+A([-.055,-.060+tap,.055]),(-.75,-1,.25),hrot(-1,(.42,.90,-.12),(.35,.0,-1)),sh=(0,-14,6))
    p.arm('l',(.075,1.080+DY+.003*b,.262),(.9,-.5,.1),hrot(1,(-1,.10,.14),(-.1,-.35,-1)),sh=(0,-12,0)); return p
def kid_wave(t):
    p=Pose(); b=sn(t,1); w=sn(t,3); p.pos=p.pos+A([.012,-.014-.004*b,0]); p.set('hips',0,2,1.5); p.set('spine1',1,0,-1.+.6*w); p.set('spine2',-1*b,2,-1.); p.set('spine3',-1,3,-1.+.6*w); p.set('neck',0,-2,2); p.set('head',-2+1.5*b,-3+1.5*b,5+1.4*sn(t,3,.1)); p.leg('l',FL(.048),eul(0,14,0),12); p.leg('r',FR(.052),eul(0,-18,0),14); rest_arm(p,'l',t,.004*b)
    a=math.radians(20+17*w); p.arm('r',(-.592-.055*math.sin(a-.35),1.485+DY+.02*math.cos(a),.085),(-.55,-1,-.35),hrot(-1,(-math.sin(a),math.cos(a),.05),(0,0,1)),sh=(0,0,-8)); return p
def anims():
    A_={}
    for n,f,D,K in(('kid_idle',kid_idle,4.,24),('kid_cheer',kid_cheer,1.7,34),('kid_think',kid_think,4.,24),('kid_wave',kid_wave,2.,30)):
        P=[f(i/K) for i in range(K)]; P.append(P[0]); bs=[b for b in BONES if b[:4]!='cape' and b not in('xspine','xneck')]; A_[n]=(np.arange(K+1)/K*D,{b:np.stack([m2q(p.r[b]) for p in P]) for b in bs},np.stack([p.pos for p in P]))
    # ходьба: ноги из клипа игры, корпус и руки мягче
    D,F,T=clips()['walk']; K=20; ts=np.arange(K+1)/K*D; R={b:np.stack([samp(T[b],t%D if i<K else 0) for i,t in enumerate(ts)]) for b in T if b!='pos'}
    pos=np.stack([samp(T['pos'],t if i<K else 0,False) for i,t in enumerate(ts)]); W=[]
    from fk import qm
    for i in range(K+1):
        p=Pose(); p.pos=pos[i]+A([0,.0,0]); 
        for b in R: p.r[b]=qm(R[b][i])
        t=(i%K)/K; ph=float(p.world('footl')[1][2]-p.world('footr')[1][2])/.45   # + левая впереди
        W.append((p,ph))
    def lift(p):   # подошва не ниже пола: поднимаем ровно ту стопу, что уходит под пол
        for q,S in(('l',1),('r',-1)):
            for _ in range(3):
                R_,P_=p.world('foot'+q); o=A([[S*(LM+.004),.004,z] for z in np.linspace(-.105,.222,9)])-A(J['foot'+q]); low=float((P_+o@R_.T)[:,1].min())
                if low<0: p.leg(q,P_+A([0,-low,0]),R_)
    for p,ph in W:
        lift(p)
        p.set('head',-6,0,0); p.set('neck',-3,0,0)
        for q,S in(('l',1),('r',-1)):
            z=-ph*S; p.arm(q,(S*(.402-.015*abs(z)),.965+DY+.045*abs(z)+.03*max(0,z)+float(p.pos[1]-.917),.045+.155*z),(S*.55,.1,-1),hrot(S,(S*.08,-1,.15+.5*z),(-S,-.1,-.2)),sh=(0,-S*4*z,-S*3))
    bs=[b for b in BONES if b[:4]!='cape' and b not in('xspine','xneck')]; A_['kid_walk']=(ts,{b:np.stack([m2q(p.r[b]) for p,_ in W]) for b in bs},np.stack([p.pos for p,_ in W])); return A_

# ==================== сборка и запись GLB ====================
# ---------- сборка деталей ----------
OF=['shirt','coat','chapan-red','chapan-moss','chapan-steel']; CH=OF[2:]; PARTS=[]   # (имя, сетка, материал, ключ)
def add(name,m,mat,key=None): PARTS.append([name,m,mat,key or name])
def tint(m,c,base=None): m=m.copy(); m.col(c) if base is None else None; return m
print('geometry'); 
fc=face(); er=both(ears()); nk=neck(); hd=both(hand())
def skinset(g):
    e=er.copy().col(SKIN[g]); s=np.r_[er_shade,er_shade][:,None]; e.C=e.C*(1-s)+hx('#df8558' if not g else '#ee9a78')*s; h=hd.copy().col(SKIN[g]); n=nk.copy().col(SKIN[g]); return cat(e,n,h)
_e=ears(); er=both(_e); er_shade=_e.shade
for who,g in(('boy',0),('girl',1)):
    g=bool(g); add(f'{who}__any__face',fc,'face_'+who,'face'); add(f'{who}__any__skin',skinset(g),'plain','skin'); add(f'{who}__any__lids',lids(g),'face_'+who)
print('hair',round(time.time()-T0)); add('boy__any__hair',boy_hair(),'plain'); add('boy__shirt__hairtop',boy_hairtop(),'plain'); add('girl__any__hair',cat(girl_hair(),both(braid())),'plain'); g_,r_=earring(); add('girl__any__earrings',both(g_),'metal'); add('girl__any__gems',both(r_),'plain')
print('clothes',round(time.time()-T0))
tr=placket(); co=collar(); bt=buttons(); so=sole(); up=upper(); pt=pants(); sh0=shirt(); cs=cuffshirt()
W0='#f6f1e6'; add('all__shirt__top',sh0.copy().col(W0),'plain','tee'); add('all__shirt__sleeves',cat(shirt_sleeve().col(W0),tr.copy().col('#fffaf0'),co.copy().col('#fffdf6'),bt),'plain'); add('all__shirt__pants',pt.copy().col('#3a3b46'),'plain','pants')
def shoes(o,a,b): add(f'all__{o}__shoes',up.copy().col(a),'plain','upper'); add(f'all__{o}__soles',so.copy().col(b),'plain','sole')
shoes('shirt','#5a3626','#2f1c16'); shoes('coat','#75747d','#f7f4ec'); add('all__coat__top',sh0.copy().col('#f3eee2'),'plain','tee'); add('all__coat__pants',pt.copy().col('#423d42'),'plain','pants')
add('all__coat__laces',laces(),'plain')
add('all__coat__jacket',cat(jacket(),jacket_sleeve(),hood()),'plain'); bl,bk=belt(); add('all__coat__belt',bl,'plain'); add('all__coat__buckle',bk,'metal'); add('all__coat__cap',capdome(),'plain')
def tuck(m): m=m.copy(); k=ss(.02,-.06,m.V[:,2]); m.V[:,2]*=1-.24*k; m.V[:,0]*=1-.10*k; return m   # воротник сзади спрятан под чапан
rb=cat(robe(),robe_sleeve()); bs=shaft(); dr=dress(); sc_=standcollar(); gm,gb=girdle(); RC={'chapan-red':'red','chapan-moss':'moss','chapan-steel':'steel'}
for o in CH:
    add(f'all__{o}__robe',rb,RC[o],'robe'); add(f'all__{o}__boots',bs,RC[o],'boots'); add(f'all__{o}__top',undershirt(sh0).col('#f1e6cf'),'plain','teer'); add(f'all__{o}__cuffs',cs,'plain','cuffs'); shoes(o,*dict(red=('#6a3a2a','#3a211a'),moss=('#c81e1c','#7a4326'),steel=('#e3c69a','#b98d5c'))[RC[o]])
    add(f'boy__{o}__pants',pt.copy().col('#3a3640'),'plain','pantsr'); add(f'boy__{o}__collar',cat(tuck(co).col('#fbf3df'),tr.copy().col('#f7ecd4'),bt),'plain','collar'); add(f'girl__{o}__dress',cat(dr,sc_.copy().col('#fbf0d8'),bt.copy().col('#e0b45a')),'plain','dress')
    if o!='chapan-red': add(f'girl__{o}__belt',gm,'plain','girdle'); add(f'girl__{o}__buckle',gb,'metal','gbuckle')
add('boy__chapan-red__hat',takiya_hat(HAT1),'red','tak1'); add('girl__chapan-red__hat',takiya_hat(HAT2),'red','tak1'); add('all__chapan-moss__hat',borik(),'plain'); add('all__chapan-steel__hat',high_hat(),'steel'); add('boy__chapan-steel__plume',plume(),'plain'); b1,b2=bag(); add('all__chapan-steel__bag',b1,'plain'); add('all__chapan-steel__clasp',b2,'metal')

# ---------- чистка вершин, затенение ----------
def finish(m):
    N=m.N if m.N is not None else normals(m.V,m.F); K=np.c_[np.round(m.V*1e5),np.round(N*120),np.round(m.UV*8192),np.round(m.C*255)].astype(np.int64); _,i,inv=np.unique(K,axis=0,return_index=True,return_inverse=True); inv=inv.reshape(-1)
    F=inv[m.F]; F=F[(F[:,0]!=F[:,1])&(F[:,1]!=F[:,2])&(F[:,0]!=F[:,2])]; r=M(m.V[i],F,N[i],m.C[i],m.UV[i],{k:v[i] for k,v in m.W.items()})
    # порядок вершин по первому появлению: лучше для кэша
    o=np.full(len(r.V),-1); u,first=np.unique(r.F.reshape(-1),return_index=True); s=u[np.argsort(first)]; o[s]=np.arange(len(s)); r.F=o[r.F]
    for k in('V','N','C','UV'): setattr(r,k,getattr(r,k)[s])
    r.W={k:v[s] for k,v in r.W.items()}; return r
def fit(m):
    y=m.V[:,1]; k=(wy(y+.002)-wy(y-.002))/.004; h=np.asarray(m.W.get('head',0*y))[:,None]; V=np.c_[m.V[:,0],wy(y),m.V[:,2]]; c=A([0,wy(1.42),0]); m.V=V+(V-c)*HK*h; m.N=nrm(m.N/np.c_[np.ones(len(y)),k,np.ones(len(y))]); return m
for p in PARTS: p[1]=fit(finish(p[1]))
for b_ in BONES: x,y,z=J[b_]; J[b_]=(x,float(wy(y)),z)
def vis(who,out,n): a,b,c=n.split('__'); return a in('all',who) and b in('any',out) and c!='lids'
AO={}
def bake():
    rs=np.random.RandomState(1); k=24 if FAST else 64; u=rs.rand(k,2); g=np.arange(k); u=np.c_[(g+.5)/k,(g*.6180339)%1]; r=np.sqrt(u[:,0]); D=np.c_[r*np.cos(2*pi*u[:,1]),r*np.sin(2*pi*u[:,1]),np.sqrt(1-u[:,0])]; trees={}
    def tree(who,out,anyonly):
        q=(who,out,anyonly)
        if q not in trees:
            V=[];F=[];o=0
            for n,m,_,_ in PARTS:
                if vis(who,out,n) and (not anyonly or '__any__' in n): V.append(m.V);F.append(m.F+o);o+=len(m.V)
            trees[q]=BVHTree.FromPolygons(np.vstack(V).tolist(),np.vstack(F).tolist())
        return trees[q]
    for n,m,mat,key in PARTS:
        who,out,part=n.split('__'); 
        if part=='lids': m.ao=np.ones(len(m.V)); continue
        if key in AO and len(AO[key])==len(m.V): m.ao=AO[key]; continue
        w='boy' if who=='all' else who; t=tree(w,'shirt' if out=='any' else out,out=='any'); X=nrm(np.cross(m.N,np.where(np.abs(m.N[:,1:2])<.9,A([[0,1.,0]]),A([[1.,0,0]])))); Yy=np.cross(m.N,X); a=np.zeros(len(m.V))
        for i in range(len(m.V)):
            d=D[:,:1]*X[i]+D[:,1:2]*Yy[i]+D[:,2:]*m.N[i]; o=(m.V[i]+m.N[i]*.006); h=0.
            for q in d:
                l=t.ray_cast(o,q,.32)[3]
                if l is not None: h+=1-(l/.32)**1.2*.75
            a[i]=1-h/k
        # вершины, спрятанные внутри другой детали, берут тень у соседей: иначе на стыках тёмные пятна
        k_=np.unique(np.round(m.V*2e4).astype(int),axis=0,return_inverse=True)[1].reshape(-1); nk_=k_.max()+1; cnt=np.bincount(k_,minlength=nk_); q=np.bincount(k_,a,nk_)/cnt; bad=q<.30; E_=np.vstack([m.F[:,[0,1]],m.F[:,[1,2]],m.F[:,[2,0]]]); E_=k_[E_]; E_=np.vstack([E_,E_[:,::-1]])
        for _ in range(12):
            if not bad.any(): break
            ok=~bad[E_[:,1]]; s_=np.bincount(E_[ok,0],q[E_[ok,1]],nk_); c_=np.bincount(E_[ok,0],minlength=nk_); fx=bad&(c_>0); q[fx]=np.maximum(.45,s_[fx]/c_[fx]); bad&=~fx
        m.ao=AO[key]=np.maximum(q[k_],.35)
print('ao',round(time.time()-T0)); bake()
ANT={'plain':A([.62,.55,.58]),'metal':A([.8,.75,.7])}
def softface(m):   # лицо освещается ровнее, как на рисунке: нормали мягко повёрнуты вперёд и вверх
    n=m.N.copy(); n[:,1]=np.where(n[:,1]<0,n[:,1]*.45,n[:,1]); w=.75*ss(-.15,.55,m.N[:,2])[:,None]; m.N=nrm(n+w*A([0,.22,1.]))
for p in PARTS:
    if p[0].split('__')[2] in('face','lids'): softface(p[1])
def shade(m,mat,part):   # тёплая тень в складках; у рукавов слабее: тень снята в Т-позе
    ar=sum(np.asarray(m.W.get(k,0.)) for k in('armupl','armupr','armlol','armlor'))*np.ones(len(m.V)); a=(1-(1-np.clip(m.ao,0,1))*(1-.72*ar))[:,None]**(1.15 if part not in('face','skin') else .7); lo=A([.86,.66,.56]) if part in('face','skin') else A([.36,.32,.40]); return lin(m.C)*(lo+(1-lo)*a)

# ---------- запись GLB ----------
class GLB:
    def __init__(s): s.b=bytearray(); s.j=dict(asset=dict(version='2.0',generator='kids.py'),scene=0,scenes=[dict(nodes=[])],nodes=[],meshes=[],materials=[],textures=[],images=[],samplers=[dict(magFilter=9729,minFilter=9987,wrapS=33071,wrapT=33071)],accessors=[],bufferViews=[],skins=[],animations=[]); s.h={}; s.pool={}
    def view(s,d):
        while len(s.b)%4: s.b.append(0)
        s.j['bufferViews'].append(dict(buffer=0,byteOffset=len(s.b),byteLength=len(d))); s.b+=d; return len(s.j['bufferViews'])-1
    def acc(s,a,typ,norm=False,target=None,mm=False):   # одинаковые массивы хранятся один раз; данные одного вида лежат в общем bufferView
        a=np.ascontiguousarray(a); ct={'f4':5126,'u2':5123,'u1':5121,'i2':5122}[a.dtype.str[1:]]; d=a.tobytes(); d+=bytes(-len(d)%4); k=(hashlib.md5(d).digest(),typ,ct,norm,target)
        if k in s.h: return s.h[k]
        p=s.pool.setdefault((typ,ct,target),[bytearray(),[]]); x=dict(byteOffset=len(p[0]),componentType=ct,count=len(a),type=typ); p[0]+=d; p[1].append(x)
        if norm: x['normalized']=True
        if mm: f=a.reshape(len(a),-1); x['min']=[float(str(v)) for v in f.min(0)]; x['max']=[float(str(v)) for v in f.max(0)]
        s.j['accessors'].append(x); s.h[k]=len(s.j['accessors'])-1; return s.h[k]
    def flush(s):
        for (typ,ct,target),(d,xs) in s.pool.items():
            v=s.view(bytes(d)); 
            if target: s.j['bufferViews'][v]['target']=target
            if target==34962: s.j['bufferViews'][v]['byteStride']={'VEC2':4,'VEC3':12,'VEC4':4}[typ]
            for x in xs: x['bufferView']=v
def write(path,anims,tex):
    g=GLB(); j=g.j; ids={}
    for i,b in enumerate(BONES): p=J[PAR[b]] if PAR[b] else (0,0,0); j['nodes'].append(dict(name=b,translation=[round(float(x-y),5) for x,y in zip(J[b],p)]))
    for b in BONES:
        if PAR[b]: j['nodes'][BONES.index(PAR[b])].setdefault('children',[]).append(BONES.index(b))
    j['scenes'][0]['nodes'].append(0); ib=np.tile(np.eye(4,dtype='f4'),(len(BONES),1,1)); ib[:,3,:3]=[-A(J[b]) for b in BONES]; j['skins'].append(dict(name='kid',joints=list(range(len(BONES))),skeleton=0,inverseBindMatrices=g.acc(ib.reshape(len(BONES),16).astype('f4'),'MAT4')))
    mats={}
    def mat(n):
        if n in mats: return mats[n]
        m=dict(name='kid_'+n,pbrMetallicRoughness=dict(roughnessFactor=.85,metallicFactor=0))
        if n=='metal': m['pbrMetallicRoughness']=dict(roughnessFactor=.38,metallicFactor=.55)
        if n in tex:
            bio=io.BytesIO(); tex[n].save(bio,'WEBP',quality=90,method=6); j['images'].append(dict(name=n,mimeType='image/webp',bufferView=g.view(bio.getvalue()))); j['textures'].append(dict(sampler=0,extensions=dict(EXT_texture_webp=dict(source=len(j['images'])-1)))); m['pbrMetallicRoughness']['baseColorTexture']=dict(index=len(j['textures'])-1); j['extensionsUsed']=j['extensionsRequired']=['EXT_texture_webp']
        j['materials'].append(m); mats[n]=len(j['materials'])-1; return mats[n]
    for n,m,mt,_ in PARTS:
        part=n.split('__')[2]; w=np.stack([np.asarray(m.W.get(b,np.zeros(len(m.V))),float) for b in BONES],1); o=np.argsort(-w,1)[:,:4]; q=np.take_along_axis(w,o,1); q[q<.02]=0; q/=q.sum(1,keepdims=True); u=np.floor(q*255+.5).astype(int); u[:,0]+=255-u.sum(1); o=np.where(u>0,o,0)
        at=dict(POSITION=g.acc(m.V.astype('f4'),'VEC3',target=34962,mm=True),NORMAL=g.acc(nrm(m.N).astype('f4'),'VEC3',target=34962),COLOR_0=g.acc(np.c_[np.round(np.clip(shade(m,mt,part),0,1)*255),np.full(len(m.V),255)].astype('u1'),'VEC4',True,34962),JOINTS_0=g.acc(o.astype('u1'),'VEC4',target=34962),WEIGHTS_0=g.acc(u.astype('u1'),'VEC4',True,34962))
        if mt in tex: at['TEXCOORD_0']=g.acc(np.round(np.clip(m.UV,0,1)*65535).astype('u2'),'VEC2',True,34962)
        k=(tuple(sorted(at.items())),mt)
        j['meshes'].append(dict(primitives=[dict(attributes=at,indices=g.acc(m.F.reshape(-1).astype('u2'),'SCALAR',target=34963),material=mat(mt))])); j['nodes'].append(dict(name=n,mesh=len(j['meshes'])-1,skin=0)); j['scenes'][0]['nodes'].append(len(j['nodes'])-1)
    for n,(t,rot,pos) in anims.items():
        a=dict(name=n,channels=[],samplers=[])
        def ch(b,path,tt,v,norm): a['samplers'].append(dict(input=g.acc(A(tt,'f4'),'SCALAR',mm=True),output=g.acc(v,'VEC4' if path=='rotation' else 'VEC3',norm),interpolation='LINEAR')); a['channels'].append(dict(sampler=len(a['samplers'])-1,target=dict(node=BONES.index(b),path=path)))
        for b,q in rot.items():
            q=q.copy()
            for i in range(1,len(q)):
                if q[i]@q[i-1]<0:q[i]*=-1
            if np.abs(q-q[0]).max()<2e-4: ch(b,'rotation',[t[0],t[-1]],np.round(q[[0,0]]*32767).astype('i2'),True)
            else: ch(b,'rotation',t,np.round(q*32767).astype('i2'),True)
        ch('hips','translation',t,pos.astype('f4'),False); j['animations'].append(a)
    g.flush()
    while len(g.b)%4: g.b.append(0)
    j['buffers']=[dict(byteLength=len(g.b))]; js=json.dumps(j,separators=(',',':')).encode(); js+=b' '*(-len(js)%4); d=struct.pack('<III',0x46546C67,2,28+len(js)+len(g.b))+struct.pack('<II',len(js),0x4E4F534A)+js+struct.pack('<II',len(g.b),0x004E4942)+bytes(g.b)
    open(path+'.tmp','wb').write(d); os.replace(path+'.tmp',path); return len(d)
print('textures',round(time.time()-T0)); n=write(OUT if '--test' not in sys.argv else os.path.join(HERE,'test.glb'),anims(),textures())
print('GLB',n,'bytes =',round(n/1024),'KB; всего треугольников',sum(len(m.F) for _,m,_,_ in PARTS),'время',round(time.time()-T0),'с')
for w in('boy','girl'): print(w,{o:sum(len(m.F) for n,m,_,_ in PARTS if vis(w,o,n)) for o in OF})
if '-v' in sys.argv:
    for n,m,_,_ in PARTS: print(f'{n:34s}{len(m.F):6d}{len(m.V):6d}')

