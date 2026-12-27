# houses.py: киіз үй, дала үйі, ұстахана, айдаһар қақпасы — процедуралық модельдер
# іске қосу: /tmp/bv/bin/python blender/houses.py [yurt house smithy gate] -> blender/out/*.glb және *_view.png
# Blender осьтері: Z жоғары, алды -Y (ойында +Z). Бір модель = бір 1024 атлас (түс × AO) + "low" (алыс көрініс) + "glow" (жанып тұрған беттер)
import bpy,bmesh,sys,os,random
import numpy as np
from math import sin,cos,pi,radians,atan2,hypot,exp
from mathutils import Vector,Matrix,Euler,noise as mn
OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'out');os.makedirs(OUT,exist_ok=True)
clamp=lambda v,a=0,b=1:max(a,min(b,v))
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(clamp((x-a)/(b-a)))
nz=lambda x,y=0,z=0:mn.noise(Vector((x,y,z)))
def lin(h):
    c=[int(h[i:i+2],16)/255 for i in (1,3,5)];return [x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4 for x in c]

# ---------- түйіндерге арналған шағын тіл ----------
class S:
    def __init__(s,g,k):s.g=g;s.k=k
    def __add__(s,o):return s.g.op('ADD',s,o)
    def __radd__(s,o):return s.g.op('ADD',s,o)
    def __sub__(s,o):return s.g.op('SUBTRACT',s,o)
    def __rsub__(s,o):return s.g.op('SUBTRACT',o,s)
    def __mul__(s,o):return s.g.op('MULTIPLY',s,o)
    __rmul__=__mul__
    def __truediv__(s,o):return s.g.op('DIVIDE',s,o)
class G:
    def __init__(s,mat):s.t=mat.node_tree;s.t.nodes.clear();s.sep={}
    def n(s,typ,ins={},**kw):
        n=s.t.nodes.new(typ)
        for k,v in kw.items():setattr(n,k,v)
        for k,v in ins.items():s.put(n.inputs[k],v)
        return n
    def put(s,sock,v):
        if isinstance(v,S):s.t.links.new(v.k,sock)
        elif isinstance(v,str):sock.default_value=(*lin(v),1)
        else:sock.default_value=v
    def op(s,o,a,b=0,c=None):
        n=s.n('ShaderNodeMath',operation=o);s.put(n.inputs[0],a);s.put(n.inputs[1],b)
        if c is not None:s.put(n.inputs[2],c)
        return S(s,n.outputs[0])
    def floor(s,a):return s.op('FLOOR',a)
    def fract(s,a):return s.op('FRACT',a)
    def abs(s,a):return s.op('ABSOLUTE',a)
    def sin(s,a):return s.op('SINE',a)
    def max(s,a,b):return s.op('MAXIMUM',a,b)
    def min(s,a,b):return s.op('MINIMUM',a,b)
    def attr(s,name,vec=False):n=s.n('ShaderNodeAttribute',attribute_name=name);return S(s,n.outputs['Vector' if vec else 'Fac'])
    @property
    def pos(s):return S(s,s.n('ShaderNodeNewGeometry').outputs['Position'])
    @property
    def nor(s):return S(s,s.n('ShaderNodeNewGeometry').outputs['Normal'])
    @property
    def lc(s):return s.attr('lc',True)
    @property
    def rv(s):return s.attr('rv')
    def xyz(s,v):n=s.n('ShaderNodeSeparateXYZ',{0:v});return [S(s,o) for o in n.outputs]
    def vec(s,x,y,z):return S(s,s.n('ShaderNodeCombineXYZ',{0:x,1:y,2:z}).outputs[0])
    def sc(s,v,x,y,z):n=s.n('ShaderNodeVectorMath',{0:v,1:(x,y,z)},operation='MULTIPLY');return S(s,n.outputs[0])
    def vadd(s,a,b):return S(s,s.n('ShaderNodeVectorMath',{0:a,1:b},operation='ADD').outputs[0])
    def dot(s,a,b):return S(s,s.n('ShaderNodeVectorMath',{0:a,1:b},operation='DOT_PRODUCT').outputs['Value'])
    def noise(s,v,scale=1,detail=3,rough=.55):return S(s,s.n('ShaderNodeTexNoise',{'Vector':v,'Scale':scale,'Detail':detail,'Roughness':rough}).outputs[0])
    def warp(s,v,scale,amt):
        n=s.n('ShaderNodeTexNoise',{'Vector':v,'Scale':scale,'Detail':2.});c=S(s,n.outputs['Color'])
        return s.vadd(v,S(s,s.n('ShaderNodeVectorMath',{0:s.vadd(c,(-.5,-.5,-.5)),1:(amt,amt,amt)},operation='MULTIPLY').outputs[0]))
    def cell(s,v,scale=1):n=s.n('ShaderNodeTexVoronoi',{'Vector':v,'Scale':scale});return s.xyz(S(s,n.outputs['Color']))[0]
    def edge(s,v,scale=1):return S(s,s.n('ShaderNodeTexVoronoi',{'Vector':v,'Scale':scale},feature='DISTANCE_TO_EDGE').outputs['Distance'])
    def white(s,a):return S(s,s.n('ShaderNodeTexWhiteNoise',{'W':a},noise_dimensions='1D').outputs['Value'])
    def step(s,a,b,x):
        if a>b:return 1-s.step(b,a,x)
        return S(s,s.n('ShaderNodeMapRange',{'Value':x,'From Min':a,'From Max':b},interpolation_type='SMOOTHSTEP').outputs[0])
    def mix(s,a,b,f):
        n=s.t.nodes.new('ShaderNodeMix');n.data_type='RGBA';s.put(n.inputs[0],f);s.put(n.inputs[6],a);s.put(n.inputs[7],b);return S(s,n.outputs[2])
    def mul(s,c,f):
        if not isinstance(f,S):f=s.op('ADD',f,0)
        n=s.t.nodes.new('ShaderNodeMix');n.data_type='RGBA';n.blend_type='MULTIPLY';n.inputs[0].default_value=1;s.put(n.inputs[6],c);s.t.links.new(f.k,n.inputs[7]);return S(s,n.outputs[2])

MATS={}
DIRT=['#6b5438',.55]   # төмендегі шаң-балшық: түсі мен биіктігі
def material(name,fn,wear=0,wearcol='#d8c7a0',relief=1,dirt=1,wr=.02):
    m=bpy.data.materials.new(name);m.use_nodes=True;g=G(m);c,h=fn(g)
    z=g.xyz(g.pos)[2];nn=g.nor
    if h is not None:
        # бедер: жоғары қараған қыр сәл ашық, ойық сәл күңгірт (тікелей жарық емес)
        b=g.n('ShaderNodeBump',{'Height':h,'Distance':.02*relief,'Strength':1.});L=(.25,-.35,.9)
        c=g.mul(c,g.op('ADD',1,(g.dot(S(g,b.outputs[0]),L)-g.dot(nn,L))*.55))
    if wear:
        bv=S(g,g.n('ShaderNodeBevel',{'Radius':wr},samples=4).outputs[0]);e=g.step(.004,.09,1-g.dot(bv,nn))*g.step(.35,.6,g.noise(g.pos,6,4))
        c=g.mix(c,wearcol,e*wear)
    if dirt:
        d=g.step(DIRT[1],0,z-(g.noise(g.pos,3.5,4)-.5)*.7)*.62*dirt
        c=g.mix(c,DIRT[0],d)
    c=g.mul(c,.92+.0*z)
    e=g.n('ShaderNodeEmission',{0:c});o=g.n('ShaderNodeOutputMaterial');g.t.links.new(e.outputs[0],o.inputs[0])
    MATS[name]=m

# ---------- бөлшектер ----------
PARTS=[]
class Part:pass
KIT=9   # қосымша заттар (kit) пісіру кезінде үйден осынша метр оңға қойылады
GRP=['']
def part(v,f,mat,lc=None,w=1,low=True,rv=None):
    p=Part();p.v=[Vector(x) for x in v];p.f=f;p.mat=mat;off=Vector((random.uniform(-40,40),random.uniform(-40,40),random.uniform(-40,40)))
    p.lc=[Vector(x) for x in lc] if lc else [x+off for x in p.v];p.w=w;p.low=low;p.grp=GRP[0];p.rv=random.random() if rv is None else rv;PARTS.append(p);return p
def xf(p,M):
    p.v=[M@x for x in p.v]
    if M.determinant()<0:p.f=[tuple(reversed(f)) for f in p.f]
    return p
def T(x=0,y=0,z=0,rx=0,ry=0,rz=0):return Matrix.Translation((x,y,z))@Euler((radians(rx),radians(ry),radians(rz))).to_matrix().to_4x4()
# қорап: c ортасы, s өлшемі, bev фаска, jit қисаюы, taper үстіңгі жағының кішіреюі, skip: '-z' сияқты көрінбейтін беттер
def box(c,s,mat,M=None,bev=0,jit=0,taper=(1,1),skip='',w=1,low=True,**k):
    bm=bmesh.new();bmesh.ops.create_cube(bm,size=1)
    for v in bm.verts:
        t=v.co.z+.5;v.co=Vector((v.co.x*s[0]*(1+(taper[0]-1)*t),v.co.y*s[1]*(1+(taper[1]-1)*t),v.co.z*s[2]))
        if jit:v.co+=Vector([random.uniform(-jit,jit) for _ in '123'])
    ax={'x':0,'y':1,'z':2};bm.normal_update();dead=[]
    for q in skip.split():
        i=ax[q[1]];sg=-1 if q[0]=='-' else 1
        dead+=[f for f in bm.faces if f.normal[i]*sg>.7]
    if dead:bmesh.ops.delete(bm,geom=list(set(dead)),context='FACES')
    if bev:bmesh.ops.bevel(bm,geom=[e for e in bm.edges if len(e.link_faces)==2],offset=bev,segments=1,affect='EDGES',profile=.5)
    bm.verts.ensure_lookup_table();vs=[v.co.copy() for v in bm.verts];fs=[tuple(v.index for v in f.verts) for f in bm.faces]
    # талшық бағыты: ең ұзын ось -> lc.z
    a=max(range(3),key=lambda i:s[i]);o=[random.uniform(-40,40) for _ in '123'];lc=[]
    for v in vs:q=[v[(a+1)%3],v[(a+2)%3],v[a]];lc.append([q[i]+o[i] for i in range(3)])
    bm.free();p=part(vs,fs,mat,lc,w,low,**k);xf(p,Matrix.Translation(c)@(M or Matrix()));return p
# тор бет: f(u,v)->(x,y,z), lc=(ені, 0, ұзындығы) lcf арқылы
def grid(f,nu,nv,mat,lcf=None,flip=False,w=1,low=True,closed=False,**k):
    v=[f(i/nu,j/nv) for j in range(nv+1) for i in range(nu if closed else nu+1)];W=nu if closed else nu+1;fs=[]
    for j in range(nv):
        for i in range(nu):
            q=(j*W+i,j*W+(i+1)%W,(j+1)*W+(i+1)%W,(j+1)*W+i);fs.append(tuple(reversed(q)) if flip else q)
    lc=[lcf(i/nu,j/nv) for j in range(nv+1) for i in range(W)] if lcf else None
    return part(v,fs,mat,lc,w,low,**k)
# түтік: нүктелер бойымен, қимасы n қырлы; r сан не f(t)
def tube(pts,r,n,mat,caps=(False,False),up=None,phase=0,arc=None,w=1,low=True,flat=1,**k):
    pts=[Vector(p) for p in pts];R=r if callable(r) else (lambda t:r);v=[];lc=[];L=0;m=len(pts);o=random.uniform(-40,40)
    ang=[phase+2*pi*i/n for i in range(n)] if arc is None else [arc[0]+(arc[1]-arc[0])*i/(n-1) for i in range(n)]
    for i,p in enumerate(pts):
        t=(pts[min(i+1,m-1)]-pts[max(i-1,0)]).normalized();U=Vector(up(p) if callable(up) else (up or ((0,0,1) if abs(t.z)<.9 else (0,1,0))))
        a=t.cross(U).normalized();b=a.cross(t)
        if i:L+=(p-pts[i-1]).length
        for q in ang:rr=R(i/(m-1));v.append(p+a*cos(q)*rr+b*sin(q)*rr*flat);lc.append((q*rr+o,o,L+o))
    f=[]
    for i in range(m-1):
        for j in range(n if arc is None else n-1):f.append(((i+1)*n+j,(i+1)*n+(j+1)%n,i*n+(j+1)%n,i*n+j))
    if caps[0]:f.append(tuple(range(n)))
    if caps[1]:f.append(tuple(reversed([(m-1)*n+j for j in range(n)])))
    return part(v,f,mat,lc,w,low,**k)
def lathe(prof,n,mat,M=None,wob=0,w=1,low=True,cap=False,**k):
    v=[];lc=[];o=random.uniform(-40,40);L=0
    for i,(r,z) in enumerate(prof):
        if i:L+=hypot(r-prof[i-1][0],z-prof[i-1][1])
        for j in range(n):q=2*pi*j/n;rr=r*(1+wob*nz(j*1.7,i*2.3,o));v.append((sin(q)*rr,-cos(q)*rr,z));lc.append((q*max(r,.05)+o,o,L+o))
    f=[(i*n+j,i*n+(j+1)%n,(i+1)*n+(j+1)%n,(i+1)*n+j) for i in range(len(prof)-1) for j in range(n)]
    if cap:f.append(tuple((len(prof)-1)*n+j for j in range(n)))
    p=part(v,f,mat,lc,w,low,**k);return xf(p,M) if M else p

# ---------- материалдар ----------
def define():
    def wood(a,b,grey=.35):
        def f(g):
            x,y,z=g.xyz(g.lc);v=g.warp(g.lc,1.5,.12)
            gr=g.noise(g.sc(v,16,16,1.1),1,4,.6);fine=g.noise(g.sc(g.lc,55,55,3),1,3);crack=g.step(.62,.7,g.noise(g.sc(v,26,26,.9),1,2))
            c=g.mix(a,b,g.step(.3,.7,gr*.75+g.rv*.35-.05));c=g.mix(c,'#8d8474',g.step(.45,.75,g.noise(g.lc,2.3,4))*grey);c=g.mul(c,.72+fine*.55);c=g.mix(c,'#1d130c',crack*.75)
            return c,gr*.6+fine*.3-crack
        return f
    material('wood',wood('#7a5030','#bb8450'),.55,'#caa273')
    material('woodD',wood('#4a3022','#7d5636'),.5,'#a07c54')
    material('woodG',wood('#6d5d4a','#a08a6c',.55),.5,'#c4b594')
    def felt(cols,seams=0):
        def f(g):
            p=g.pos;x,y,z=g.xyz(p);n1=g.noise(p,1.6,5);n2=g.noise(p,7,5,.65);fib=g.noise(g.sc(g.warp(p,5,.25),60,60,22),1,3,.7)
            c=g.mix(cols[0],cols[1],g.step(.36,.66,n1*.6+n2*.4));c=g.mix(c,cols[2],g.step(.56,.74,g.noise(p,2.7,4))*.55)
            run=g.noise(g.sc(p,9,9,.7),1,3);c=g.mix(c,cols[2],g.step(.55,.75,run)*.35);c=g.mul(c,.76+fib*.46)
            h=fib*.5+n2*.8
            if seams:
                a=g.op('ARCTAN2',x,0-y)*(seams/(2*pi))+(g.noise(p,2,2)-.5)*.02+.62;d=g.abs(g.fract(a)-.5)*(2*pi*2.5/seams)
                line=g.step(.022,.004,d);side=g.step(.0,.22,d)*g.step(.24,.22,d);st=g.step(.032,.024,g.abs(d-.045))*g.step(-.1,.1,g.sin(z*110))
                c=g.mul(c,1-line*.34);c=g.mix(c,'#77624a',st*.38);c=g.mul(c,.95+.07*side);h=h-line*1.2
            soot=g.step(2.55,3.05,z)*g.step(.35,.7,n2)*.35
            c=g.mix(c,'#6d6152',soot);return c,h
        return f
    material('felt',felt(['#cfc0a2','#e9dfc8','#a8977a'],4),relief=1.3,dirt=1.25)
    material('feltR',felt(['#d6c9ae','#efe7d3','#b09f82'],4),relief=1.3)
    material('feltB',felt(['#8b7356','#a98f6d','#5f4b36']),relief=1.2)
    def band(g):
        x,y,z=g.xyz(g.lc);v=x;t=g.sin(z*150);k=g.abs(v)
        c=g.mix('#7d3326','#96432f',g.noise(g.lc,9,3));c=g.mix(c,'#d9b98a',g.step(.047,.05,k)*g.step(.062,.059,k));c=g.mix(c,'#3f2418',g.step(.016,.012,k))
        w=t*g.sin(v*400);return g.mul(c,.86+.18*g.noise(g.lc,40,2)+w*.07),w*.5
    material('band',band,dirt=.6)
    def rope(g):
        x,y,z=g.xyz(g.lc);t=g.sin(z*105+x*70);c=g.mix('#4c3620','#8f6d42',g.step(-.8,.7,t));return g.mul(c,.75+.5*g.noise(g.sc(g.lc,70,70,14),1,2)),t*.6
    material('rope',rope,dirt=.4)
    material('dark',lambda g:(g.mix('#0f0a08','#1f1610',g.noise(g.pos,4,2)),None),dirt=0)
    material('inner',lambda g:(g.mix('#3b2c20','#5d4732',g.noise(g.pos,4,2)),None),dirt=0)
    material('woodL',wood('#a67c4e','#d9b27c'),.4,'#ecd3a8',dirt=.5)
    def rubble(cols,sc=2.6,mort='#4b4038',sq=1.5):
        def f(g):
            v=g.sc(g.warp(g.pos,3,.14),1,1,sq);e=g.edge(v,sc);k=g.cell(v,sc);n=g.noise(g.pos,11,5,.65);n2=g.noise(g.pos,2,3)
            c=g.mix(cols[0],cols[1],k);c=g.mix(c,cols[2],g.step(.62,.8,g.fract(k*7.3)));c=g.mul(c,.7+n*.62);m=g.step(.075,.03,e+(n-.5)*.03)
            c=g.mix(c,'#6f7a4a',g.step(.58,.72,n2)*.28);c=g.mix(c,mort,m*.9)
            return c,g.step(0,.2,e)*1.8+n*.7
        return f
    material('rubble',rubble(['#7d7468','#a89c89','#8f6f58']),.25,'#cfc4ae',relief=1.6)
    material('rubbleD',rubble(['#57504c','#7f756c','#6b4a3c'],2.2,'#2f2825'),.3,'#a89a8a',relief=1.6)
    def clay(g):
        p=g.pos;n1=g.noise(p,1.3,5);n2=g.noise(p,6,5,.6);x,y,z=g.xyz(p);st=g.noise(g.sc(g.warp(p,7,.3),34,34,34),1,2)
        c=g.mix('#d8c29a','#efe0bf',g.step(.35,.65,n1));c=g.mix(c,'#b08f62',g.step(.52,.72,n2)*.45);c=g.mul(c,.8+n2*.36);c=g.mix(c,'#8a6a3e',g.step(.66,.72,st)*.5)
        # сылағы түскен жерлер: саман кірпіш көрінеді
        w=n1*.7+g.noise(p,3.1,5)*.5+g.step(1.4,.3,z)*.10;pt=g.step(.70,.715,w);rim=g.step(.685,.70,w)*(1-pt)
        s=x+y;row=g.floor(z*6.2);bx=g.abs(g.fract(s*2.4+row*.5)-.5);bz=g.abs(g.fract(z*6.2)-.5);j=g.max(g.step(.455,.485,bx),g.step(.38,.45,bz))
        b=g.mix('#9c7146','#b98d5c',g.white(row*7.1+g.floor(s*2.4+row*.5)));b=g.mul(b,.75+n2*.5);b=g.mix(b,'#5f452d',j*.8)
        ck=g.step(.018,.005,g.edge(g.warp(p,2.2,.5),1.15))*g.step(.45,.6,g.noise(p,.9,2));c=g.mix(c,'#7a6040',ck*.75)
        c=g.mix(c,b,pt);c=g.mix(c,'#f4e8cc',rim*.6);return c,(1-pt)*1.6+n2*.9-ck-pt*j
    material('clay',clay,.3,'#a98a5e',relief=1.4,wr=.05)
    def thatch(g):
        x,y,z=g.xyz(g.lc);v=g.warp(g.lc,2,.10);a=g.noise(g.sc(v,42,42,1.6),1,3,.6);b=g.noise(g.sc(v,110,110,4),1,2);n=g.noise(g.pos,1.1,4);cl=g.noise(g.sc(v,9,9,1.),1,3)
        c=g.mix('#735628','#ddb868',g.step(.36,.62,a));c=g.mix(c,'#efd592',g.step(.62,.78,b)*.55);c=g.mix(c,'#4f3a1e',g.step(.56,.72,g.noise(g.sc(v,60,60,2.2),1,2))*.7)
        c=g.mix(c,'#8a7c62',g.step(.45,.7,n)*.45);c=g.mix(c,'#6c7440',g.step(.6,.78,g.noise(g.pos,1.9,4))*.4);c=g.mul(c,.68+cl*.6)
        k=y;c=g.mul(c,.62+.42*g.step(0,.35,k)) # y: қатардың төменгі шетінен қашықтық
        return c,a*1.4+b*.5+cl
    material('thatch',thatch,relief=1.5,dirt=0)
    def iron(g):
        n=g.noise(g.pos,9,5,.65);c=g.mix('#2f3236','#4d5359',n);c=g.mix(c,'#7a4426',g.step(.55,.72,g.noise(g.pos,6,5))*.6);return g.mul(c,.75+n*.5),n
    material('iron',iron,.8,'#a9b0b6',dirt=.3)
    def coal(g):
        v=g.pos;e=g.edge(v,9);k=g.cell(v,9);return g.mul(g.mix('#17151a','#3a363c',k),.35+g.step(0,.12,e)),g.step(0,.2,e)*2
    material('coal',coal,dirt=.2)
    def pane(g): # терезе: май шам жарығы, ортасы ашық
        x,y,z=g.xyz(g.lc);r=g.op('SQRT',x*x*5+(z+.12)*(z+.12)*4);n=g.noise(g.pos,5,3);c=g.mix('#ffd98a','#e2701c',g.step(.0,1.,r+(n-.5)*.5));c=g.mix(c,'#7a2f10',g.step(.75,1.5,r));return c,None
    material('pane',pane,dirt=0)
    def fire(g):  # пеш аузы: шоқ пен жалын
        x,y,z=g.xyz(g.lc);v=g.warp(g.lc,3,.3);n=g.noise(g.sc(v,4.5,4.5,1.8),1,4,.6);e=g.edge(v,7);c=g.mix('#ff5a08','#ffd24a',g.step(.42,.70,n+(.45-z)*.35));c=g.mix(c,'#a51f08',g.step(.45,1.15,z+(n-.5)*.9)*.85)
        co=g.step(.34,.2,z+(n-.5)*.2);b=g.mix('#ffd05a','#5a1206',g.step(.03,.16,e));c=g.mix(c,b,co*.85);return c,None
    material('fire',fire,dirt=0)
    def stone(ca,cb,cc,ck_):return lambda g:gstone(g,ca,cb,cc,ck_)
    def gstone(g,ca,cb,cc,ck_):
        p=g.pos;v=g.warp(p,1.1,.35);n=g.noise(p,3.2,6,.62);f=g.noise(p,16,4,.65);r=g.rv
        c=g.mix(ca,cb,g.step(.3,.7,n*.7+r*.4));c=g.mix(c,cc,g.step(.55,.75,g.noise(p,1.1,4))*.5);c=g.mul(c,.66+f*.68)
        ck=g.step(.022,.006,g.edge(v,.95))*g.step(.44,.56,g.noise(p,.55,2));ck2=g.step(.03,.01,g.edge(g.warp(p,3,.25),2.4))*g.step(.55,.66,g.noise(p,.8,2));ck=g.max(ck,ck2*.7)
        c=g.mix(c,'#57663f',g.step(.55,.72,g.noise(p,1.7,5))*.4*g.step(-.4,.9,g.xyz(g.nor)[2]+n-.4));c=g.mix(c,ck_,ck*.9)
        return c,n*1.6+f*.8-ck*2
    material('sstone',stone('#7a7064','#aca08e','#8a6c54','#2a231d'),.5,'#cfc4ae',relief=1.8,wr=.03)
    material('gstone',stone('#6a5c70','#a3929f','#86706a','#1e1722'),.6,'#c6b7bd',relief=1.8,wr=.06)
    def bone(g):
        x,y,z=g.xyz(g.lc);n=g.noise(g.sc(g.lc,14,14,3),1,4);return g.mul(g.mix('#7d4a52','#c9a08c',g.step(.3,.7,n)),.7+g.noise(g.pos,12,4)*.6),n
    material('bone',bone,.5,'#efd9c0',relief=1.5)
    material('eye',lambda g:(g.mix('#f7b0ff','#a030ff',g.step(.3,.7,g.noise(g.pos,5,3))),None),dirt=0)

# ---------- жинау, UV, пісіру, экспорт ----------
def joined(name,ps):
    me=bpy.data.meshes.new(name);V=[];F=[];lc=[];rv=[];mi=[];w=[];lo=[];names=[]
    for p in ps:
        o=len(V);V+=p.v;lc+=p.lc;rv+=[p.rv]*len(p.v)
        if p.mat not in names:names.append(p.mat)
        for f in p.f:F.append([i+o for i in f]);mi.append(names.index(p.mat));w.append(p.w);lo.append(int(p.low)+(2 if p.grp else 0))
    me.from_pydata(V,[],F)
    for n in names:me.materials.append(MATS[n])
    me.polygons.foreach_set('material_index',mi)
    a=me.attributes.new('lc','FLOAT_VECTOR','POINT');a.data.foreach_set('vector',[c for v in lc for c in v])
    a=me.attributes.new('rv','FLOAT','POINT');a.data.foreach_set('value',rv)
    a=me.attributes.new('w','FLOAT','FACE');a.data.foreach_set('value',w)
    a=me.attributes.new('low','INT','FACE');a.data.foreach_set('value',lo)
    me.update();ob=bpy.data.objects.new(name,me);bpy.context.collection.objects.link(ob);return ob
def active(ob):
    bpy.ops.object.select_all(action='DESELECT');ob.select_set(True);bpy.context.view_layer.objects.active=ob
def tris(ob):return sum(len(p.vertices)-2 for p in ob.data.polygons)
def shade(ob,ang=48):
    ob.data.polygons.foreach_set('use_smooth',[True]*len(ob.data.polygons));ob.data.set_sharp_from_angle(angle=radians(ang))
    active(ob);m=ob.modifiers.new('wn','WEIGHTED_NORMAL');m.keep_sharp=True;m.weight=60;bpy.ops.object.modifier_apply(modifier='wn')
def unwrap(ob):
    active(ob);ob.data.uv_layers.new(name='UVMap');bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.uv.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=radians(66),island_margin=.002,scale_to_bounds=False);bpy.ops.uv.select_all(action='SELECT');bpy.ops.uv.average_islands_scale();bpy.ops.object.mode_set(mode='OBJECT')
    from bpy_extras import mesh_utils
    uv=ob.data.uv_layers.active.data;W=ob.data.attributes['w'].data
    for isl in mesh_utils.mesh_linked_uv_islands(ob.data):
        k=W[isl[0]].value
        if k!=1:
            for i in isl:
                for l in ob.data.polygons[i].loop_indices:uv[l].uv=uv[l].uv*k
    bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.uv.select_all(action='SELECT')
    bpy.ops.uv.pack_islands(rotate=True,scale=True,margin_method='FRACTION',margin=.0035,shape_method='CONCAVE');bpy.ops.object.mode_set(mode='OBJECT')
    a=0;uv=ob.data.uv_layers.active.data
    for p in ob.data.polygons:
        q=[uv[l].uv for l in p.loop_indices]
        a+=abs(sum(q[i].x*q[(i+1)%len(q)].y-q[(i+1)%len(q)].x*q[i].y for i in range(len(q))))/2
    print('  UV толуы %.0f%%'%(a*100))
RES=int(os.environ.get('RES',1024))
def bake(ob,name,glowfaces,occl=(),aodist=1.6,ao=.68):
    sc=bpy.context.scene;sc.render.engine='CYCLES';sc.cycles.device='CPU';sc.cycles.use_denoising=False
    B=RES*2;im=bpy.data.images.new(name+'_c',B,B,float_buffer=False);am=bpy.data.images.new(name+'_ao',RES,RES);am.colorspace_settings.name='Non-Color'
    def run(img,typ,n):
        for m in ob.data.materials:
            nd=m.node_tree.nodes.new('ShaderNodeTexImage');nd.image=img;nd.name='T';m.node_tree.nodes.active=nd
        sc.cycles.samples=n;active(ob);bpy.ops.object.bake(type=typ,margin=16 if img is im else 8,margin_type='EXTEND')
        for m in ob.data.materials:m.node_tree.nodes.remove(m.node_tree.nodes['T'])
    run(im,'EMIT',2)
    if not sc.world:sc.world=bpy.data.worlds.new('w')
    sc.world.light_settings.distance=aodist
    bpy.ops.mesh.primitive_plane_add(size=60,location=(0,0,-.005));gr=bpy.context.object
    run(am,'AO',int(os.environ.get('AO',72)));bpy.data.objects.remove(gr)
    get=lambda i,n:(lambda a:(i.pixels.foreach_get(a),a.reshape(n,n,4))[1])(np.empty(n*n*4,np.float32))
    c=get(im,B).reshape(RES,2,RES,2,4).mean((1,3));a=get(am,RES)[...,:1]
    gm=glowmask(ob,glowfaces);c[...,:3]=np.where(gm,c[...,:3],np.clip(c[...,:3],0,1)**.80*1.06)
    # AO: жарқыраған беттерден басқасына көбейтіледі
    c[...,:3]*=np.where(gm,1,(1-ao)+ao*np.clip(a*1.08,0,1)**.9);c[...,3]=1
    o=bpy.data.images.new(name,RES,RES);o.pixels.foreach_set(np.clip(c,0,1).astype(np.float32).ravel());o.filepath_raw=os.path.join(OUT,name+'.png');o.file_format='PNG';o.save();o.pack();return o
def glowmask(ob,faces):
    m=np.zeros((RES,RES,1),bool);uv=ob.data.uv_layers.active.data
    for i in faces:
        q=np.array([uv[l].uv for l in ob.data.polygons[i].loop_indices])*RES;x0,y0=np.maximum(q.min(0).astype(int)-4,0);x1,y1=q.max(0).astype(int)+5;m[y0:y1,x0:x1]=True
    return m
def split(ob,name,keep):
    o=ob.copy();o.data=ob.data.copy();o.name=o.data.name=name;bpy.context.collection.objects.link(o);bm=bmesh.new();bm.from_mesh(o.data);bm.faces.ensure_lookup_table()
    bmesh.ops.delete(bm,geom=[f for f in bm.faces if not keep(f.index)],context='FACES');bm.to_mesh(o.data);bm.free();return o
def build(name,fn,lowtris,mirror=False,seed=1,**bk):
    random.seed(seed);PARTS.clear();fn();print(name)
    ob=joined(name,PARTS);bm=bmesh.new();bm.from_mesh(ob.data);bmesh.ops.triangulate(bm,faces=[f for f in bm.faces if len(f.verts)>4]);bm.to_mesh(ob.data);bm.free()
    gm=[i for i,m in enumerate(ob.data.materials) if m.name in ('pane','fire','eye')];gl=[p.index for p in ob.data.polygons if p.material_index in gm];low=[a.value for a in ob.data.attributes['low'].data]
    unwrap(ob);occ=None
    if mirror:
        occ=ob.copy();occ.scale.x=-1;bpy.context.collection.objects.link(occ);bpy.context.view_layer.update()
    im=bake(ob,name,gl,**bk)
    if occ:bpy.data.objects.remove(occ)
    def mat(n):
        m=bpy.data.materials.new(n);m.use_nodes=True;b=m.node_tree.nodes['Principled BSDF'];t=m.node_tree.nodes.new('ShaderNodeTexImage');t.image=im;m.node_tree.links.new(t.outputs[0],b.inputs['Base Color']);b.inputs['Roughness'].default_value=1;b.inputs['Metallic'].default_value=0;return m
    A,Gm=mat(name),mat('glow');g=set(gl);res=[split(ob,name,lambda i:i not in g and low[i]<2),split(ob,'low',lambda i:i not in g and low[i]==1)]
    if g:res.append(split(ob,'glow',lambda i:i in g))
    if max(low)>1:res.append(split(ob,'kit',lambda i:low[i]>1));res[-1].data.transform(Matrix.Translation((-KIT,0,0)))
    m0=ob.data;bpy.data.objects.remove(ob);bpy.data.meshes.remove(m0);res[0].name=res[0].data.name=name
    for o in res:
        for a in ('lc','rv','w','low'):o.data.attributes.remove(o.data.attributes[a])
        o.data.materials.clear();o.data.materials.append(Gm if o.name.startswith('glow') else A);o.data.polygons.foreach_set('material_index',[0]*len(o.data.polygons))
        if o.name.startswith('low') and tris(o)>lowtris/(2 if mirror else 1):
            active(o);m=o.modifiers.new('d','DECIMATE');m.ratio=lowtris/(2 if mirror else 1)/tris(o);bpy.ops.object.modifier_apply(modifier='d')
        if mirror:
            bm=bmesh.new();bm.from_mesh(o.data);geo=bm.verts[:]+bm.edges[:]+bm.faces[:];d=bmesh.ops.duplicate(bm,geom=geo)['geom'];vs=[x for x in d if isinstance(x,bmesh.types.BMVert)]
            for v in vs:v.co.x*=-1
            bmesh.ops.reverse_faces(bm,faces=[x for x in d if isinstance(x,bmesh.types.BMFace)]);bmesh.ops.remove_doubles(bm,verts=[v for v in bm.verts if abs(v.co.x)<1e-4],dist=1e-4);bm.to_mesh(o.data);bm.free()
        shade(o);print('  %s %d үшбұрыш'%(o.name,tris(o)))
    active(res[0])
    for o in res:o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT,name+'.glb'),export_format='GLB',use_selection=True,export_yup=True,export_animations=False,export_image_format='AUTO',export_vertex_color='NONE')
    return res
# батыр көзімен қарау: 640x360 кадрлар бір суретке
def view(name,res,cams):
    sc=bpy.context.scene;sc.cycles.samples=20;sc.cycles.use_denoising=True;sc.render.resolution_x=640;sc.render.resolution_y=360;sc.view_settings.view_transform='AgX'
    for o in res:
        o.hide_render=o.name.startswith('low')
        if o.name=='kit':o.location.x=4
    for o in res:
        if o.name.startswith('glow'):
            m=o.data.materials[0];b=m.node_tree.nodes['Principled BSDF'];t=[n for n in m.node_tree.nodes if n.type=='TEX_IMAGE'][0];m.node_tree.links.new(t.outputs[0],b.inputs['Emission Color']);b.inputs['Emission Strength'].default_value=2
    w=sc.world;w.use_nodes=True;w.node_tree.nodes['Background'].inputs[0].default_value=(.55,.68,.95,1);w.node_tree.nodes['Background'].inputs[1].default_value=.75
    bpy.ops.object.light_add(type='SUN',rotation=(radians(48),0,radians(-35)));sun=bpy.context.object;sun.data.energy=3.6;sun.data.color=(1,.82,.6);sun.data.angle=.02
    bpy.ops.mesh.primitive_plane_add(size=300);gr=bpy.context.object;m=bpy.data.materials.new('gr');m.use_nodes=True;m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value=(.16,.24,.07,1);gr.data.materials.append(m)
    cd=bpy.data.cameras.new('c');cam=bpy.data.objects.new('c',cd);sc.collection.objects.link(cam);sc.camera=cam;cd.angle=radians(75);ims=[]
    for (p,t) in cams:
        cam.location=p;cam.rotation_euler=(Vector(t)-Vector(p)).to_track_quat('-Z','Y').to_euler();f=os.path.join(OUT,'_t.png');sc.render.filepath=f;bpy.ops.render.render(write_still=True)
        i=bpy.data.images.load(f,check_existing=False);a=np.empty(640*360*4,np.float32);i.pixels.foreach_get(a);ims.append(a.reshape(360,640,4));bpy.data.images.remove(i)
    while len(ims)%2:ims.append(np.zeros_like(ims[0]))
    rows=[np.concatenate(ims[i:i+2],1) for i in range(0,len(ims),2)][::-1];a=np.concatenate(rows,0);h,w=a.shape[:2];o=bpy.data.images.new('v',w,h);o.pixels.foreach_set(a.ravel());o.filepath_raw=os.path.join(OUT,name+'_view.png');o.file_format='PNG';o.save();os.remove(f)

# ---------- 1. киіз үй ----------
def yurt():
    at=lambda q,r,z:(sin(q)*r,-cos(q)*r,z);D=radians(14.5);N=40
    # есіктің екі жағында киіз түрілген: кереге көрінеді
    lift=lambda q:.46*max(ss(.26,.44,q)*ss(1.08,.80,q),ss(.26,.44,2*pi-q)*ss(1.08,.80,2*pi-q))
    def wr(q,z):return 2.50-.02*z+.016*sin(q*21)+.02*nz(q*4,z*2)+.024*sin((z-.78)*pi/.36)**2*(1 if z>.7 else .5)
    Q=[D+(1.12-D)*i/10 for i in range(10)];Q=Q+[1.12+(2*pi-2.24)*i/20 for i in range(20)]+[2*pi-x for x in ([1.12]+Q[::-1])]
    def wall(u,v):
        q=Q[round(u*N)];zb=lift(q)+.012*nz(q*9,3);j=round(v*7)
        if j==0:return at(q,2.50,zb+.06)
        if j==1:return at(q,2.57+.03*nz(q*7,9),zb+.01)
        if j==2:return at(q,2.62+.03*nz(q*7,1),zb+.10)
        if j==3:return at(q,2.53,zb+.21)
        z=[.72,.94,1.14,1.74][j-4]
        return at(q,wr(q,z)-(.02 if j==6 else 0),z)
    grid(wall,N,7,'felt')
    prof=[(2.48,1.64),(2.70,1.66),(2.66,1.82),(2.36,2.12),(1.90,2.45),(1.34,2.76),(.64,3.05)]
    def rz(v):i=min(int(v*6),5);f=v*6-i;a,b=prof[i],prof[i+1];return a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f
    def roof(u,v):
        q=u*2*pi;r,z=rz(v);j=round(v*6);k=sin(pi*clamp((j-1)/5))**.7 if j>1 else 0
        z+=.022*k*(1 if round(u*N)%2 else -1)+.03*k*nz(q*2,v*4)+(.035*nz(q*3,5) if j in(1,2) else 0)+(.06*exp(-(min(q,2*pi-q)/.3)**2) if j<3 else 0);return at(q,r+(.03*nz(q*6,2) if j==1 else 0),z)
    grid(roof,N,6,'feltR',closed=True)
    # арқандар мен басқұр
    z=1.14;tube([at(D+u*(2*pi-2*D),wr(D+u*(2*pi-2*D),z)+.0,z+.012*sin(u*31)) for u in [i/N for i in range(N+1)]],.034,3,'rope',arc=(-pi/2,pi/2),up=(0,0,1))
    def bnd(u,v):q=D+u*(2*pi-2*D);return at(q,wr(q,1.45)+.012+.022*(1 if v==.5 else 0),1.36+.15*v+.012*sin(u*27))
    L=2*pi*2.5;grid(bnd,N,2,'band',lcf=lambda u,v:(v*.15-.075,0,u*L))
    n=7
    for i in range(n):
        for s in(1,-1):
            q0=(i+.5)/n*2*pi;pts=[at(q0-s*.02,2.55,1.44)]
            for k in range(6):
                v=(1+k)/6;r,z=rz(v);q=q0+s*v**1.3*.72;pts.append(at(q,r+.012,z+.035))
            tube(pts,.026,3,'rope',arc=(0,pi),up=lambda p:(p.x*.3,p.y*.3,1),w=.8)
    # шаңырақ: шеңбер, күлдіреуіш, түндік
    tube([at(i/16*2*pi,.66,3.10) for i in range(17)],.085,4,'woodD',up=(0,0,1))
    lathe([(.58,3.02),(.05,2.97)],10,'dark',w=.35)
    for a in(0,1):
        for d in(-.17,0,.17):
            L=(.42-d*d)**.5;pts=[((d,t*L,3.12+.36*(1-t*t)) if a else (t*L,d,3.14+.36*(1-t*t))) for t in(-1,-.42,.42,1)];tube(pts,.034,3,'wood',phase=pi/2,low=d==0)
    def tun(u,v): # ашық түндік: артқа қайырылған киіз
        x=(u-.5)*1.5;y=.16+v*1.35;r=hypot(x,y)
        h=3.44-.75*x*x-.25*y*y if r<.68 else 3.13-(r-.66)*.44;return (x*(1+.1*v),y,h+.06+.04*nz(x*5,y*4))
    grid(tun,6,5,'feltB');grid(lambda u,v:(Vector(tun(u,v))-Vector((0,0,.05))),6,1,'feltB',flip=True,low=False,w=.5)
    for s in(-1,1):tube([at(pi-s*(.42+.30*t),rz(1-t*.83)[0]+.01,rz(1-t*.83)[1]+.04) for t in(.28,.46,.64,.82,1)],.022,3,'rope',arc=(0,pi),up=(0,.3,1),low=False,w=.8)
    # кереге: айқасқан талдар
    for s in(1,-1):
        grid(lambda u,v:at(s*(D+u*.84),2.40,v*.95),6,1,'inner',flip=s<0,w=.5)
        for k in range(7):
            for d in(-1,1):
                q0=.29+k*.095;pts=[]
                for t in(0,1):q=q0+d*(t-.5)*.20;q=clamp(q,.26,1.0);pts.append(at(s*q,2.475+d*.014,.02+t*.50))
                tube(pts,.030,3,'woodL',arc=(-pi/2,pi/2) if s>0 else (pi/2,-pi/2),up=(0,1,0),low=k%2==0,w=.8)
    # есік: жақтау, табалдырық, екі жарма, үстінде оралған киіз
    y=-2.60;box((-.56,y+.02,.82),(.15,.34,1.58),'woodD',skip='+y -z');box((.56,y+.02,.82),(.15,.34,1.58),'woodD',skip='+y -z')
    box((0,y-.0,1.62),(1.42,.38,.15),'woodD',bev=.022,skip='+y');box((0,y-.03,.07),(1.30,.44,.15),'woodD',bev=.022,skip='-z +y')
    for s in(-1,1):
        box((s*.245,y+.05,.84),(.475,.06,1.42),'wood',bev=.01,skip='+y -z')
        for z,h in((.47,.50),(1.13,.62)):
            box((s*.245,y+.012,z),(.33,.03,h),'woodD',skip='+y',low=False)
        for z in(1.36,):box((s*.36,y+.008,z),(.24,.02,.045),'iron',skip='+y',low=False)
    box((.035,y+.005,.92),(.03,.05,.16),'iron',skip='+y',low=False)
    tube([(x,y-.13+.02*nz(x*9),1.80+.018*nz(x*7,4)) for x in(-.60,-.2,.2,.60)],lambda t:.115,8,'feltB',caps=(True,True))
    for x in(-.36,.36):tube([(x+cos(a)*0,y-.13-cos(a)*.13,1.80+sin(a)*.13) for a in(-1.2,-.4,.4,1.2,2)],.02,4,'rope',low=False,w=.8)

    # қазан: үш аяқ, от орны
    GRP[0]='kit';c=Vector((KIT,0,0))
    for a in(.4,2.5,4.6):tube([c+Vector((cos(a)*.72,sin(a)*.72,0)),c+Vector((-cos(a)*.05,-sin(a)*.05,1.62))],.035,4,'woodD',w=.8)
    tube([c+Vector((0,0,1.55)),c+Vector((0,0,.95))],.018,3,'iron',w=.6)
    M=Matrix.Translation(c+Vector((0,0,.42)));lathe([(.10,0),(.27,.06),(.37,.20),(.38,.33),(.43,.36)],10,'iron',M);lathe([(.38,.34),(.02,.27)],10,'dark',M,w=.5)
    tube([c+Vector((sin(a)*.40,0,.78+cos(a)*.24)) for a in(-1.5,-.75,0,.75,1.5)],.016,3,'iron',w=.6)
    for i in range(8):a=i*.785;box(c+Vector((cos(a)*.48,sin(a)*.48,.07)),(.24,.2,.2),'rubble',T(rz=i*45+20,rx=8),jit=.03,skip='-z')
    for a in(.2,1.9,3.7):tube([c+Vector((cos(a)*.42,sin(a)*.42,.05)),c+Vector((-cos(a)*.1,-sin(a)*.1,.16))],.05,5,'woodD',caps=(True,False),w=.8)
    GRP[0]=''

# тақтайлар қатары: x0..x1, төменгі және жоғарғы шекара — функция; y — сырт жағы
def planks(x0,x1,lo,hi,n,mat,y=0,M=None,gap=.012,dep=.05,low=True,w=1):
    X=[x0]
    for i in range(n):X.append(X[-1]+(.75+.5*random.random()))
    X=[x0+(x-x0)*(x1-x0)/(X[-1]-x0) for x in X]
    for a,b in zip(X,X[1:]):
        a+=gap/2;b-=gap/2;d=y-random.random()*.03;A=(lo(a),hi(a));B=(lo(b),hi(b));o=[random.uniform(-40,40) for _ in '123']
        v=[(a,d,A[0]),(b,d,B[0]),(b,d,B[1]),(a,d,A[1]),(a,d+dep,A[0]),(b,d+dep,B[0]),(b,d+dep,B[1]),(a,d+dep,A[1])]
        p=part(v,[(0,1,2,3),(4,0,3,7),(1,5,6,2)],mat,[(q[0]+o[0],q[1]+o[1],q[2]+o[2]) for q in v],w,low)
        if M:xf(p,M)
# ойығы бар қабырға (алды -Y): holes=[(x0,x1,z0,z1)], ойықтың қалыңдығы dep
def holed(x0,x1,z0,z1,holes,mat,M,dep=.3,bump=.035,nx=4,nz_=2):
    xs=sorted({x0,x1,*[x0+(x1-x0)*i/nx for i in range(1,nx)]});zs=sorted({z0,z1,*[z0+(z1-z0)*i/nz_ for i in range(1,nz_)]})
    for h in holes:xs=[x for x in xs if not(h[0]-.25<x<h[1]+.25)]+[h[0],h[1]];zs=[z for z in zs if z in(z0,z1) or not(h[2]-.2<z<h[3]+.2)]+[h[2],h[3]]
    xs=sorted(set(xs));zs=sorted(set(zs));v=[];f=[];W=len(xs)
    for z in zs:
        for x in xs:e=min(1,min(x-x0,x1-x)*3);v.append((x,-.03-bump*e*(1+nz(x*1.7,z*1.9,x0)*1.2)+.05*(z-z0)/(z1-z0),z))
    ins=lambda x,z:any(h[0]<x<h[1] and h[2]<z<h[3] for h in holes)
    for j in range(len(zs)-1):
        for i in range(W-1):
            if not ins((xs[i]+xs[i+1])/2,(zs[j]+zs[j+1])/2):f.append((j*W+i,j*W+i+1,(j+1)*W+i+1,(j+1)*W+i))
    xf(part(v,f,mat),M)
    for h in holes:
        q=[(h[0],h[2]),(h[1],h[2]),(h[1],h[3]),(h[0],h[3])];v=[(x,-.06,z) for x,z in q]+[(x,dep,z) for x,z in q]
        xf(part(v,[(i+4,(i+1)%4+4,(i+1)%4,i) for i in range(4)],mat,w=.8),M)
def window(x0,x1,z0,z1,M,shut=True,dep=.17):
    w=x1-x0;h=z1-z0;cx=(x0+x1)/2;cz=(z0+z1)/2
    xf(part([(x0,dep,z0),(x1,dep,z0),(x1,dep,z1),(x0,dep,z1)],[(0,1,2,3)],'pane',[(-w/2,0,-h/2),(w/2,0,-h/2),(w/2,0,h/2),(-w/2,0,h/2)],w=1.3),M)
    B=lambda c,s,**k:xf(box(c,s,'woodD',skip='+y',**k),M)
    B((x0+.03,dep-.06,cz),(.07,.13,h));B((x1-.03,dep-.06,cz),(.07,.13,h));B((cx,dep-.03,cz),(.045,.06,h),low=False);B((cx,dep-.03,cz+h*.12),(w,.05,.045),low=False)
    B((cx,-.10,z1+.07),(w+.42,.16,.17),bev=.02);B((cx,-.12,z0-.04),(w+.24,.24,.09),bev=.02)
    if shut:
        for s in(-1,1):
            X=(x0 if s<0 else x1)+s*(w*.27+.05);xf(box((X,-.13,cz),(w*.5,.045,h+.04),'wood',T(rz=s*-9),skip='+y'),M)
            for z in(-.28,.28):xf(box((X,-.165,cz+z*h),(w*.44,.03,.07),'woodD',T(rz=s*-9),skip='+y',low=False),M)
def barrel(x,y,h,r,lid=True,z=0):
    M=Matrix.Translation((x,y,z));lathe([(r*.82,0),(r,h*.33),(r,h*.67),(r*.84,h)],10,'wood',M)
    for t in(.16,.84):lathe([(r*.925,h*t-.035),(r*.945,h*t+.035)],10,'iron',M,low=False)
    lathe([(r*.84,h),(r*.76,h),(r*.74,h-.05),(.01,h-.05)],10,'woodG' if lid else 'dark',M,w=.8)
def logs(x,y,z,n,rows,r,L,axis,mat='wood'):  # поленница: бөренелер axis бойымен
    for j in range(rows):
        for i in range(n-j):
            u=(i-(n-j-1)/2)*r*2.05;rr=r*random.uniform(.86,1.06);k=random.uniform(-.06,.06);h=z+r+j*r*1.76
            a,b=((x+k-L/2,y+u,h),(x+k+L/2,y+u,h)) if axis=='x' else ((x+u,y+k-L/2,h),(x+u,y+k+L/2,h));tube([a,b],rr,6,mat,caps=(True,True),phase=random.random()*3,w=.8,low=j<2 or i==0)

# ---------- 2. дала үйі ----------
def house():
    zb,zt=.42,2.80;S=lambda a:Matrix.Rotation(radians(a),4,'Z')
    box((0,0,-.10),(6.42,5.42,1.1),'rubble',bev=.07,taper=(.985,.985),skip='-z')
    F=T(0,-2.5,0);R=S(90)@T(0,-3,0);B=S(180)@T(0,-2.5,0);Lf=S(-90)@T(0,-3,0)
    door=(-1.55,-.55,zb,2.42);w1=(.75,1.85,1.22,2.17);w2=(-.45,.45,1.25,2.12)
    holed(-3,3,zb,zt,[door,w1],'clay',F);window(*w1,F)
    holed(-2.5,2.5,zb,zt,[w2],'clay',R);window(*w2,R)
    holed(-3,3,zb,zt,[w2],'clay',B,nx=3);window(*w2,B,shut=False)
    holed(-2.5,2.5,zb,zt,[],'clay',Lf,nx=3)
    # есік: қалың тақтай, темір топса, жақтау
    planks(-1.55,-.55,lambda x:zb,lambda x:2.42,4,'wood',y=.17,M=F)
    for z in(.80,1.95):xf(box((-1.05,.135,z),(.92,.05,.13),'woodD',skip='+y',low=False),F);xf(box((-1.28,.10,z),(.46,.02,.05),'iron',skip='+y',low=False),F)
    xf(tube([(-.72,.08,1.42+.07*cos(a)) if 0 else (-.72+.06*sin(a),.08,1.38+.07*cos(a)) for a in(0,1.57,3.14,4.71,6.28)],.014,3,'iron',low=False,w=.6),F)
    for x in(-1.60,-.50):xf(box((x,-.05,1.42),(.16,.34,2.0),'woodD',bev=.02,skip='+y -z'),F)
    xf(box((-1.05,-.07,2.50),(1.50,.36,.19),'woodD',bev=.025,skip='+y'),F)
    # бұрыш бағаналар, жоғарғы бөренелер
    for x in(-3,3):
        for y in(-2.5,2.5):tube([(x,y,zb-.05),(x*1.0,y,zt)],.15,6,'woodD',phase=.5)
    for y in(-2.5,2.5):tube([(-3.42,y,zt+.05),(3.42,y,zt+.05)],.145,6,'woodD',caps=(True,True))
    for x in(-3,3):tube([(x,-2.35,zt+.20),(x,2.35,zt+.20)],.135,6,'woodD',caps=(True,True))
    # шатыр: астыңғы сызық (y,z)
    und=[(-3.98,2.42),(-2.5,3.02),(0,4.86),(2.5,3.02),(3.12,2.56)];X=3.62
    def uz(y):
        for a,b in zip(und,und[1:]):
            if a[0]<=y<=b[0]:return a[1]+(b[1]-a[1])*(y-a[0])/(b[0]-a[0])
        return und[0][1] if y<0 else und[-1][1]
    sag=lambda x:-.11*(1-(x/X)**2)+.05*nz(x*.9,3)
    for s in(1,-1):
        g=S(90 if s>0 else -90)@T(0,-2.98,0);planks(-2.5,2.5,lambda x:zt+.12,lambda x:uz(-x if s<0 else x)-.02,11,'woodG',M=g)
        xf(box((0,-.10,3.66),(.62,.10,.10),'woodD',skip='+y'),g);xf(part([(-.24,-.055,3.70),(.24,-.055,3.70),(.24,-.055,4.12),(-.24,-.055,4.12)],[(0,1,2,3)],'dark',w=.6),g)
        for x in(-.27,.27):xf(box((x,-.10,3.90),(.08,.10,.5),'woodD',skip='+y',low=False),g)
        xf(box((0,-.10,4.15),(.62,.10,.09),'woodD',skip='+y',low=False),g)
        for y,z in((0,4.66),(-1.35,3.70),(1.35,3.70)):tube([(s*2.9,y,z),(s*3.52,y,z+.0)],.115,6,'woodD',caps=(s<0,s>0) if s>0 else (False,True),w=.8)
    part([(x,y,z+sag(x)*.6) for y,z in und for x in(-X,X)],[(2*i+1,2*i,2*i+2,2*i+3) for i in range(4)],'woodD',w=.5)
    rows=[];th=.27   # сабан қатарлары: (y,z,төменгі шеттен қашықтық)
    def course(ys,first):
        for i,(a,b) in enumerate(zip(ys,ys[1:])):
            for y,k in((a,0),(b,1)):rows.append((y-(.07 if a<0 else -.07)*(1-k),uz(clamp(y,und[0][0],und[-1][0]))+th+(.075 if k==0 else -.0)-(.05 if i==0 and k==0 else 0),k,abs(y)))
    rows.append((-3.95,2.40,0,4.2));rows.append((-4.08,2.47,0,4.1));course([-4.0,-3.05,-2.1,-1.15,-.0],0);back=len(rows)
    r2=rows[:];rows.clear();course([3.14,2.15,1.15,.0],0);rows=r2+rows[::-1][1:]+[(3.22,2.62,0,3.3),(3.10,2.54,0,3.4)]
    nu=12;v=[];lc=[];f=[];W=nu+1
    for j,(y,z,k,l) in enumerate(rows):
        for i in range(W):
            x=(i/nu*2-1)*X;e=.055*nz(i*3.1,j*1.7)*(1 if k==0 else .35);v.append((x+.05*nz(j*2.1,i)*(i in(0,nu)),y+e*.8,z+sag(x)+e-.06*(k==0 and j<2 and i%2)));lc.append((x,k,l))
    for j in range(len(rows)-1):
        for i in range(nu):f.append((j*W+i,j*W+i+1,(j+1)*W+i+1,(j+1)*W+i))
    part(v,f,'thatch',lc)
    for s in(0,1): # шеттері
        v2=[];l2=[];f2=[];n=len(rows)
        for j,(y,z,k,l) in enumerate(rows):
            i=nu if s else 0;p=v[j*W+i];yy=clamp(y,und[0][0],und[-1][0]);v2+=[p,((X if s else -X)*.985,yy,uz(yy)+sag(X)*.6)];l2+=[(y*1.3,.5,p[2]*.6),(y*1.3,.2,p[2]*.6-.3)]
        for j in range(n-1):q=(2*j,2*j+1,2*j+3,2*j+2);f2.append(q if s else q[::-1])
        part(v2,f2,'thatch',l2)
    zr=4.86+th;cp=[(-.62,-.40),(-.56,-.30),(-.20,.03),(0,.11),(.20,.03),(.56,-.30),(.62,-.40)]
    grid(lambda u,t:(lambda x,q:(x,q[0]*(1+.14*nz(x*3,q[0])),zr+q[1]+sag(x)+(.05*nz(x*4,9) if abs(q[0])>.5 else .02*nz(x*2,1))))((u*2-1)*(X+.06),cp[round(t*6)]),nu,6,'thatch',lcf=lambda u,t:((u*2-1)*X,min(1,3*min(t,1-t)),abs(t-.5)*1.5+7))
    for i in range(6):
        x=-3.1+i*1.24
        for s in(-1,1):tube([(x+s*.16,-.52,zr-.24+sag(x)),(x+s*.03,-.0,zr+.15+sag(x)),(x-s*.16,.52,zr-.24+sag(x))],.032,3,'woodG',low=False,w=.7)
    # алдыңғы қалқа: еден, бағаналар, қоршау, баспалдақ
    for i in range(5):box((.0,-2.66-i*.255,.36),(6.1+random.uniform(-.08,.08),.24,.07),'woodG',T(rz=random.uniform(-.3,.3)),skip='-z' if i else '-z +y')
    box((0,-3.66,.17),(6.0,.12,.32),'woodD',skip='-z +y')
    PX=[-2.92,-1.98,-.1,2.92]
    for x in PX:
        box((x,-3.62,1.40),(.17,.17,2.05),'wood',T(rz=random.uniform(-4,4)),bev=.022,skip='-z +z')
        for s in(-1,1):
            if abs(x+s*.4)<3.1:tube([(x,-3.62,1.85),(x+s*.46,-3.62,2.30)],.045,4,'wood',phase=pi/4,low=False,w=.8)
    tube([(-3.35,-3.62,2.42),(3.35,-3.62,2.42)],.10,6,'wood',caps=(True,True))
    for i in range(8):x=-3.3+i*.943;tube([(x,-2.4,2.98),(x,-3.9,2.385)],.05,4,'woodD',caps=(False,True),phase=pi/4,w=.7,low=False)
    for a,b in((0,1),(2,3)):
        for z in(.72,1.18):box(((PX[a]+PX[b])/2,-3.62,z),(PX[b]-PX[a]-.1,.07,.10),'wood',T(ry=random.uniform(-1,1)))
        n=2 if b==1 else 6
        for i in range(n):x=PX[a]+(i+.5)/n*(PX[b]-PX[a]);box((x,-3.625,.93),(.07,.05,.86),'woodG',T(ry=random.uniform(-3,3)),skip='-z',low=False,w=.8)
    box((-1.04,-3.98,.12),(1.5,.52,.26),'rubble',bev=.05,skip='-z',jit=.02);box((-1.04,-4.36,.03),(1.8,.46,.16),'rubble',bev=.045,skip='-z',jit=.02)
    # мұржа: сол жақ қабырғаға жапсарлас
    box((-3.42,.95,1.35),(.92,1.45,3.7),'rubble',bev=.07,taper=(.85,.72),skip='-z +z');box((-3.42,.95,4.35),(.72,.88,2.5),'rubble',bev=.06,taper=(.92,.92),skip='-z',jit=.02)
    box((-3.42,.95,5.62),(.92,1.06,.16),'rubble',bev=.04,jit=.015);box((-3.42,.95,5.72),(.5,.6,.10),'dark',skip='-z',w=.6)
    # қабырға түбіндегі заттар
    logs(3.62,.9,-.05,5,4,.145,.62,'x')
    for y in(.06,1.74):box((3.58,y,.62),(.09,.08,1.35),'woodG',skip='-z',w=.8)
    barrel(3.55,-1.62,.95,.36)
    lathe([(.16,0),(.21,.30)],8,'wood',T(2.55,-4.02,0));lathe([(.20,.25),(.01,.25)],8,'dark',T(2.55,-4.02,0),w=.5);tube([(2.55+sin(a)*.21,-4.02,.29+cos(a)*.22) for a in(-1.57,-.6,.6,1.57)],.012,3,'iron',low=False,w=.5)
    # ат байлайтын керме мен астау
    GRP[0]='kit'
    for x in(-1.2,1.2):tube([(KIT+x,0,-.2),(KIT+x*1.02,0,1.22)],.085,6,'wood',caps=(False,True))
    tube([(KIT-1.6,0,1.02),(KIT,0,.985),(KIT+1.6,0,1.03)],.06,6,'woodG',caps=(True,True))
    tube([(KIT+.35,-.07,1.05),(KIT+.38,-.10,.62),(KIT+.45,-.08,.45),(KIT+.52,-.09,.70),(KIT+.5,-.07,1.03)],.018,3,'rope',w=.7)
    box((KIT-.1,.75,.24),(1.7,.50,.46),'woodG',taper=(1.08,1.12),skip='-z');box((KIT-.1,.75,.49),(1.62,.42,.03),'dark',skip='-z',w=.6)
    GRP[0]=''

# ---------- 3. ұстахана ----------
def anvil(ax,ay):  # төс пен дөңбек
    lathe([(.40,0),(.37,.12),(.36,.62)],9,'woodD',T(ax,ay,0),wob=.12);lathe([(.36,.62),(.01,.63)],9,'woodG',T(ax,ay,0),w=.8)
    box((ax,ay,.68),(.46,.30,.12),'iron',bev=.02,skip='-z');box((ax,ay,.80),(.24,.18,.16),'iron',skip='-z +z');box((ax-.04,ay,.96),(.62,.24,.19),'iron',bev=.025)
    tube([(ax+.25,ay,.97),(ax+.45,ay,.99),(ax+.66,ay,1.02)],lambda t:.10*(1-.8*t),6,'iron',caps=(False,True))
    box((ax-.12,ay+.02,1.10),(.12,.10,.10),'iron',T(rz=25),w=.8,low=False);tube([(ax-.12,ay+.02,1.10),(ax-.50,ay-.18,1.12)],.018,4,'wood',caps=(False,True),low=False,w=.8)
def smithy():
    # пеш: күмбезді аузы бар тас мұнара; артқы жағы төбеге кіреді
    fx,fy=-1.75,-.55;box((0,-.85,.03),(8.7,4.3,.22),'rubbleD',bev=.05,skip='-z')
    n=12;hw,hh,sp=.98,1.05,.95;arch=[(-hw,.14)]+[(-hw*cos(pi*i/(n-2)),hh+sp*sin(pi*i/(n-2))) for i in range(n-1)]+[(hw,.14)];W,Z=1.92,3.35
    def out(x,z):
        if z<.2:return (-W if x<0 else W,.10)
        a=atan2(z-1.05,x);k=min(W/max(abs(cos(a)),1e-3),(Z-1.05)/max(sin(a),1e-3));return (cos(a)*k,1.05+sin(a)*k)
    v=[];f=[]
    O=[out(x,z) for x,z in arch]
    for (x,z),(X,Y) in zip(arch,O):v+=[(fx+x,fy,z),(fx+X*(1-.05*Y/Z),fy+.10*Y/Z,Y)]
    m=len(arch)
    for i in range(m-1):f.append((2*i,2*i+2,2*i+3,2*i+1))
    # төрт бұрышын толтыру
    part(v,f,'rubble');
    for s in(-1,1):
        k=[i for i in range(m) if s*O[i][0]>0 and abs(abs(O[i][0])-W)<1e-3 and O[i][1]>.2];t=[i for i in range(m) if s*O[i][0]>0 and abs(O[i][1]-Z)<1e-3]
        a=max(k,key=lambda i:O[i][1]);b=max(t,key=lambda i:abs(O[i][0]));P=[v[2*a+1],(fx+s*W*.95,fy+.10,Z),v[2*b+1]];part(P,[(0,1,2) if s>0 else (2,1,0)],'rubble')
    for s in(-1,1):q=[(fx+s*W,fy,.10),(fx+s*W,1.7,.10),(fx+s*W*.95,1.6,Z),(fx+s*W*.95,fy+.10,Z)];part(q,[(0,1,2,3) if s>0 else (3,2,1,0)],'rubble')
    d=.62;part([(fx+x*(1-.12*(j>0)),fy+d*j,z*(1-.05*(j>0)*(z>.2))) for j in(0,1) for x,z in arch],[(i,m+i,m+i+1,i+1) for i in range(m-1)],'coal')
    av=[(fx+x*.90,fy+d*.98,z*.96) for x,z in arch];part(av,[tuple(range(m-1,-1,-1))[::-1]],'fire',[(x,0,(z-.14)/1.9) for x,z in arch],w=1.4)
    part([(fx-hw,fy-.02,.26),(fx+hw,fy-.02,.26),(fx+hw*.9,fy+d,.52),(fx-hw*.9,fy+d,.52)],[(0,1,2,3)],'fire',[(-hw,0,0),(hw,0,0),(hw,.7,.02),(-hw,.7,.02)],w=1.2)
    box((fx,fy-.12,.20),(2.5,.42,.22),'rubble',bev=.04,skip='-z +y')
    for i in range(9): # сына тастар
        a=pi*(i+.5)/9;r=1.20;box((fx-cos(a)*r*1.0,fy-.08,hh+sin(a)*r*.98),(.40,.36,.43),'sstone',T(ry=-(a*180/pi)+0),bev=.035,jit=.02,skip='+y')
    for s in(-1,1):
        for z,h in((.42,.36),(.80,.36)):box((fx+s*1.20,fy-.08,z),(.44+.06*(z<.5),.36,h),'sstone',bev=.035,jit=.015,skip='+y')
    # түтін жинағыш пен мұржа
    box((fx,.62,4.35),(3.65,2.15,2.1),'rubble',bev=.08,taper=(.42,.62),skip='-z +z');box((fx,.62,6.35),(1.42,1.28,2.3),'rubble',bev=.07,taper=(.86,.88),skip='-z',jit=.02)
    box((fx,.62,7.52),(1.5,1.4,.24),'sstone',bev=.05,jit=.02);box((fx,.62,7.68),(.85,.75,.12),'dark',skip='-z',w=.6)
    # артқы және бүйір қабырға
    box((2.35,.98,1.0),(4.5,.5,2.3),'rubble',bev=.06,skip='-z +y');planks(.1,4.45,lambda x:2.1,lambda x:3.9,12,'woodG',y=.86)
    box((4.35,-.10,.62),(.42,2.0,1.35),'rubble',bev=.06,skip='-z +y')
    # шатыр: тақтай екі қабат
    ry,rz,e0,z0,e1,z1=.10,4.72,-3.25,2.95,1.9,3.55
    for s,(ye,ze) in((1,(e0,z0)),(-1,(e1,z1))):
        L=hypot(ye-ry,ze-rz);dy,dz=(ye-ry)/L,(ze-rz)/L;N=Vector((0,dz*(1 if ye>ry else -1),abs(dy))).normalized();N=Vector((0,-dz if ye>ry else dz,abs(dy)));N.normalize()
        cs=(19,2) if s>0 else (13,1);xs=[-4.45+8.95*i/cs[0] for i in range(cs[0]+1)]
        for lay in range(cs[1]):
            a0,a1=((-.06,L*.56),(L*.50,L+.05))[lay] if cs[1]==2 else (-.06,L)
            for i in range(cs[0]):
                l0=a0;l1=a1+random.uniform(-.10,.08);h=(.12 if lay==0 else .05)+(.035 if i%2 else 0)+random.uniform(0,.015);xa,xb=xs[i]-.02,xs[i+1]+.02;tl=random.uniform(-.02,.02)
                P=lambda x,l,h:Vector((x,ry+dy*l,rz+dz*l-.05*(1-(x/4.4)**2)))+N*(h+.02*nz(x,l))
                q=[P(xa,l0,h),P(xb,l0,h),P(xb,l1,h+tl),P(xa,l1,h-tl)];q+=[p-N*.055 for p in q];o=random.uniform(-30,30)
                F=[(0,3,2,1),(3,7,6,2),(0,4,7,3),(1,2,6,5)]
                if s<0:F=[f[::-1] for f in F]
                part(q,F,'woodG',[(x+o,o+(3 if j>3 else 0),l+o) for j,(x,l) in enumerate([(xa,l0),(xb,l0),(xb,l1),(xa,l1)]*2)],w=1 if s>0 else .7)
        q=[(-4.4,ry,rz-.03),(4.45,ry,rz-.03),(4.45,ye,ze-.03),(-4.4,ye,ze-.03)];part(q,[(0,1,2,3) if s>0 else (3,2,1,0)],'woodD',w=.5)
    tube([(-4.6,ry,rz+.16),(4.65,ry,rz+.16)],.10,6,'woodD',caps=(True,True))
    for i in range(9):x=-4.2+i*1.06;tube([(x,ry,rz-.10),(x,e0-.02,z0-.10)],.055,4,'woodD',caps=(False,True),phase=pi/4,low=False,w=.6)
    PX=[-4.15,-.05,2.1,4.2]
    for x in PX:
        tube([(x,-2.72,-.2),(x+.03*random.uniform(-1,1),-2.72,3.12)],.125,6,'wood',phase=.3);box((x,-2.72,.16),(.44,.44,.30),'sstone',bev=.04,skip='-z',jit=.02)
        for s in(-1,1):
            if abs(x+s*.6)<4.4:tube([(x,-2.72,2.35),(x+s*.62,-2.72,2.98)],.055,4,'wood',phase=pi/4,low=False,w=.8)
    tube([(-4.55,-2.72,3.08),(4.6,-2.72,3.08)],.12,6,'woodD',caps=(True,True))
    # екі жақ маңдайшасы
    for s in(-1,1):tube([(s*4.25,-2.75,3.05),(s*4.25,1.0,3.35)],.10,5,'woodD',w=.7);tube([(s*4.25,ry,3.3),(s*4.25,ry,rz)],.08,5,'woodD',w=.7,low=False)
    anvil(1.25,-2.05);GRP[0]='kit';anvil(KIT,0);GRP[0]=''
    # суытатын бөшке, көмір, көрік
    barrel(.35,-1.35,.92,.38,lid=False)
    lathe([(.78,.10),(.60,.34),(.30,.56),(.02,.66)],9,'coal',T(-3.55,-1.75,0),wob=.35)
    # жұмыс үстелі мен қабырғадағы құралдар
    box((3.0,.40,1.02),(2.3,.72,.10),'wood',bev=.015,skip='');[box((x,.25,.52),(.13,.13,.95),'woodD',skip='-z +z',w=.8) for x in(2.0,4.0)]
    box((2.6,.60,1.95),(3.3,.07,.14),'woodD',skip='+y')
    def hammer(x,z,l,h):tube([(x,.54,z),(x+.02,.54,z-l)],.02,4,'wood',caps=(False,True),w=.8,low=False);box((x,.53,z),(h,.11,.13),'iron',bev=.012,w=.8,low=False)
    hammer(1.35,2.05,.62,.30);hammer(1.72,2.04,.50,.22);hammer(3.85,2.05,.70,.34)
    for x in(2.12,2.48): # қысқыш
        for s in(-1,1):tube([(x+s*.03,.53,2.02),(x+s*.05,.53,1.72),(x-s*.05,.53,1.42),(x+s*.02,.53,1.26)],.016,3,'iron',w=.7,low=False)
    for x in(2.85,3.18): # орақ, жүз
        q=[(x-.05,.55,1.35),(x+.05,.55,1.35),(x+.04,.55,1.98),(x,.55,2.10)];part(q,[(0,1,2,3)],'iron',w=.9);tube([(x,.54,1.36),(x,.54,1.18)],.022,4,'woodD',caps=(False,True),w=.8,low=False)
    lathe([(.02,.10),(.20,.07),(.34,0)],12,'iron',T(3.55,-2.62,.62,rx=78,rz=0));lathe([(.34,0),(.37,-.02)],12,'woodD',T(3.55,-2.62,.62,rx=78),w=.8,low=False)
    box((2.55,.32,1.13),(.55,.14,.05),'iron',T(rz=12),skip='-z',low=False);box((3.35,.36,1.16),(.34,.28,.16),'woodG',T(rz=-14),skip='-z',low=False)
    logs(3.3,-1.35,.12,4,3,.15,.9,'x')
    # көрік: пештің оң жағында
    bx=.62
    for z,a in((.72,0),(1.12,10)):box((bx,-.30,z),(.62,.95,.06),'wood',T(rx=a),w=.8)
    box((bx,-.28,.93),(.52,.80,.36),'feltB',taper=(.95,.9),w=.8);tube([(bx-.1,-.2,.72),(-.02,-.2,.60)],.05,5,'iron',w=.7,low=False);box((bx,-.2,.40),(.5,.5,.62),'woodD',skip='-z +z',w=.7)

# ---------- 4. айдаһар қақпасы: оң жартысы, сол жағы айна ----------
def loft(R,mat,capa=False,capb=False,w=1,low=True):
    n=len(R[0]);v=[p for r in R for p in r];f=[((i+1)*n+j,(i+1)*n+j+1,i*n+j+1,i*n+j) for i in range(len(R)-1) for j in range(n-1)]
    if capa:f.append(tuple(range(n)))
    if capb:f.append(tuple(reversed([(len(R)-1)*n+j for j in range(n)])))
    return part(v,f,mat,w=w,low=low)
def horn(pts,r,n,mat='bone',**k):return tube(pts,lambda t:r*(1-t)**.8+.01,n,mat,**k)
def gate():
    cx=8.1;box((cx,0,.20),(3.9,3.7,.95),'gstone',bev=.12,jit=.05,skip='-z')
    box((cx,0,2.3),(2.6,2.5,4.0),'dark',skip='-z +z',w=.15)
    z=.66;H=[.98,.86,.92,.84]
    for i,h in enumerate(H): # қатарлар: тігісі кезектеседі
        k=1-.022*i;W,D=3.05*k,2.95*k;c=random.uniform(-.35,.35);j=lambda:random.uniform(-.06,.06);a=-W/2;m=c;b=W/2
        if i%2:
            for (p,q,s) in((a,m,'+x'),(m,b,'-x')):box((cx+(p+q)/2+j()*.5,j(),z+h/2),(q-p-.02,D,h-.02),'gstone',T(rz=j()*20),bev=.075,jit=.03,skip='-z '+s)
        else:
            for (p,q,s) in((-D/2,m,'+y'),(m,D/2,'-y')):box((cx+j(),(p+q)/2+j()*.5,z+h/2),(W,q-p-.02,h-.02),'gstone',T(rz=j()*20),bev=.075,jit=.03,skip='-z '+s)
        z+=h
    box((cx-.05,0,z+.22),(3.55,3.3,.46),'gstone',bev=.10,jit=.04);z+=.45
    # арка: сына тастар, эллипс
    A,Bz,zs=8.05,4.3,z-.05;n=15;E=lambda t,o:Vector(((A+o)*sin(t),0,zs+(Bz+o)*cos(t)))
    for i in range(8): # t: 0 — кілт тас, pi/2 — тіреу
        t0=(i-.5)/(n/2)*pi/2;t1=(i+.5)/(n/2)*pi/2;t0=max(t0,0);t1=min(t1,pi/2+.02);g=.002;y=1.12+random.uniform(-.05,.09);o0,o1=-.98+random.uniform(-.06,.06),.95+random.uniform(-.10,.12)
        if i==0:o0,o1,y=-1.25,1.2,1.28
        q=[E(t0+g*(i>0),o0),E(t1-g,o0),E(t1-g,o1),E(t0+g*(i>0),o1)];bm=bmesh.new();V=[bm.verts.new(p+Vector((0,s*y,0))) for s in(-1,1) for p in q]
        for F in((0,1,2,3),(7,6,5,4),(0,4,5,1),(3,2,6,7),(1,5,6,2))+(((4,0,3,7),) if i else ()):bm.faces.new([V[x] for x in F])
        bmesh.ops.recalc_face_normals(bm,faces=bm.faces) if i else None
        bmesh.ops.bevel(bm,geom=[e for e in bm.edges if len(e.link_faces)==2],offset=.065,segments=1,affect='EDGES');bm.verts.ensure_lookup_table()
        ce=sum((x.co for x in bm.verts),Vector())/len(bm.verts);fs=[]
        for F in bm.faces:F.normal_update();fs.append(tuple(x.index for x in F.verts) if F.normal.dot(F.calc_center_median()-ce)>0 else tuple(x.index for x in reversed(F.verts)))
        part([x.co.copy() for x in bm.verts],fs,'gstone');bm.free()
    part([E(t,0)+Vector((0,s*.95,0)) for t in(0,.4,.8,1.2,1.56) for s in(-1,1)]+[E(t,.75)+Vector((0,s*.95,0)) for t in(0,.4,.8,1.2,1.56) for s in(-1,1)],[(2*i,2*i+2,2*i+12,2*i+10) for i in range(4)]+[(2*i+11,2*i+13,2*i+3,2*i+1) for i in range(4)],'dark',w=.1)
    # жон қырлары
    for i in range(1,8):
        t=(i-.02)/(n/2)*pi/2;h=1.45-.12*i;p=E(t,.80);u=(E(t,2)-p).normalized();s=Vector((u.z,0,-u.x));tip=p+u*(h+.2)+s*h*.65
        part([p-s*.52,p+s*.34,p+Vector((0,-.26,0)),p+Vector((0,.26,0)),tip,(p-s*.1+tip)/2+u*.10+Vector((0,-.10,0)),(p-s*.1+tip)/2+u*.10+Vector((0,.10,0))],[(0,2,5),(2,4,5),(0,5,6),(5,4,6),(6,3,0),(4,3,6),(2,1,4),(1,3,4)],'bone')
    # тіреуді қысқан тырнақтар
    for x,l in((-.95,1),(-.1,1.15),(.78,.95)):
        X=cx+x;box((X,-1.62,z-.42),(.46,.5,.62),'gstone',T(rx=-14),bev=.09,jit=.03,skip='+y',w=.9);horn([(X,-1.66,z-.55),(X-.02,-1.98,z-.86),(X-.02,-2.02,z-1.28*l),(X,-1.80,z-1.72*l)],.20,5)
    # тіреу үстіндегі мүйіз
    horn([(cx+.95,-.2,z-.05),(cx+1.55,-.3,z+.75),(cx+1.75,-.35,z+1.75),(cx+1.35,-.4,z+2.75)],.42,6)
    # бас: алға шығып тұрған тұмсық
    hz=zs+Bz+.25
    def ring(y,zc,wd,up,dn):return [(0,y,zc-dn),(wd*.72,y,zc-dn*.8),(wd,y,zc-.05),(wd*.80,y,zc+up*.66),(wd*.30,y,zc+up*.98),(0,y,zc+up)]
    U=[ring(-.9,hz+.35,1.30,1.15,.8),ring(-1.7,hz+.40,1.36,1.05,.62),ring(-2.3,hz+.22,1.02,.80,.42),ring(-3.0,hz-.02,.72,.52,.32),ring(-3.7,hz-.16,.62,.46,.32),ring(-4.05,hz-.24,.44,.30,.24)]
    loft(U[::-1],'gstone',capa=True)
    J=[[(0,y,zc-d),(wd*.8,y,zc-d*.7),(wd,y,zc),(wd*.7,y,zc+.06),(0,y,zc+.02)] for y,zc,wd,d in((-3.55,hz-1.42,.34,.16),(-3.0,hz-1.34,.52,.30),(-2.1,hz-1.0,.78,.42),(-1.0,hz-.50,.95,.5))];loft(J,'gstone',capa=True)
    part([(0,-2.9,hz-.38),(.6,-2.6,hz-.34),(.75,-1.3,hz-.45),(0,-1.3,hz-.5),(.7,-1.3,hz-.6),(.55,-2.6,hz-1.1),(0,-2.8,hz-1.2)],[(0,1,2,3),(3,2,4),(3,4,5,6)],'dark',w=.3)
    for y,x,l,zz in((-3.85,.40,.52,-.42),(-3.35,.60,.34,-.30),(-2.85,.70,.30,-.32),(-2.35,.86,.26,-.22)):horn([(x,y,hz+zz+.10),(x*1.02,y-.03,hz+zz-l*.6),(x*.94,y+.05,hz+zz-l)],.10,4,low=False)
    for y,x,l,zz in((-3.42,.34,.42,-1.40),(-2.9,.50,.26,-1.30),(-2.4,.64,.24,-1.10)):horn([(x,y,hz+zz-.04),(x,y,hz+zz+l)],.085,4,low=False)
    part([(.70,-2.62,hz+.50),(1.10,-2.10,hz+.52),(1.17,-2.05,hz+.76),(.72,-2.58,hz+.86)],[(0,1,2,3)],'eye',w=2)
    horn([(1.25,-1.55,hz+.62),(1.10,-2.35,hz+1.02),(.62,-2.95,hz+.86),(.30,-3.25,hz+.52)],.24,5,'gstone')  # қабақ
    part([(.18,-4.08,hz-.08),(.36,-3.98,hz-.10),(.33,-3.86,hz+.14),(.18,-3.94,hz+.16)],[(0,1,2,3)],'dark',w=.5)
    horn([(.62,-1.35,hz+1.20),(1.15,-1.0,hz+2.0),(1.75,-.2,hz+2.65),(1.75,.7,hz+3.45),(1.35,1.2,hz+4.1)],.34,6)
    horn([(1.15,-1.2,hz+.55),(1.85,-.9,hz+.95),(2.35,-.4,hz+1.65)],.24,5);horn([(1.15,-1.2,hz-.05),(1.75,-1.1,hz-.15),(2.2,-.7,hz+.25)],.19,5)
    for i,(x,y,s) in enumerate(((cx-2.3,-1.4,.7),(cx+2.1,-1.7,.95),(cx+1.2,-2.4,.55))):box((x,y,s*.22),(s,s*.8,s*.6),'gstone',T(rz=i*50+15,rx=9),bev=.08,jit=.07,skip='-z')

MODELS={'yurt':(yurt,dict(lowtris=1150),[((2.2,-6.2,1.8),(.2,0,1.6)),((-6,-13.5,2.4),(0,0,1.7)),((-4.2,-4.2,1.8),(-.4,-1,1.3)),((5,5,3),(0,0,1.6))]),
  'house':(house,dict(lowtris=1100,aodist=1.0),[((2.6,-8.6,1.9),(.1,0,2.0)),((-7,-14.5,2.6),(0,0,2.2)),((7.5,-5.5,1.9),(1,0,2.0)),((-6.5,6.5,3),(0,0,2.2))]),
  'smithy':(smithy,dict(lowtris=1300),[((1.5,-9.0,1.9),(0,0,2.6)),((-6,-15,2.6),(0,0,3)),((4.4,-5.6,1.9),(0,0,1.6)),((-1.8,-4.6,1.7),(-1.2,0,1.5))]),
  'gate':(gate,dict(lowtris=1200,mirror=True,aodist=2.5),[((0,-26,2.2),(0,0,5)),((3,-13,2),(3.5,0,6)),((9,-7,2),(8,0,3.6)),((4,-10,8),(0,-1,11.5))])}
if __name__=='__main__':
    for n in (sys.argv[1:] or list(MODELS)):
        bpy.ops.wm.read_factory_settings(use_empty=True);MATS.clear();bpy.context.scene.world=bpy.data.worlds.new('w');define()
        fn,kw,cams=MODELS[n];view(n,build(n,fn,**kw),cams)
