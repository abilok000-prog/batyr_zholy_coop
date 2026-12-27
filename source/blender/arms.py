# arms.py: батырдың 12 қаруы мен қалқаны (бір атлас × AO) және бас киім, шаш, сақал (төбе түстері)
# іске қосу: /tmp/bv/bin/python blender/arms.py [view] -> blender/out/arms.glb, looks.glb
# кейін: TEX=512 node opt.mjs packs/arms.js arms=blender/out/arms.glb
#        node opt.mjs packs/look.js looks=blender/out/looks.glb
# Осьтер ойындікі (қол ішінде): +Z — қарудың алды, +X — үсті, ұсталатын жері (0,0,0). Бас киім: бас буынына қатысты, +Y жоғары, +Z алды
import bpy,bmesh,sys,os,base64,random
import numpy as np
from math import sin,cos,pi,radians,sqrt,exp
from mathutils import Vector,Matrix,Euler,noise as mn
OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'out');os.makedirs(OUT,exist_ok=True)
random.seed(3)
bpy.ops.wm.read_factory_settings(use_empty=True)
V=lambda *a:Vector(a)
B=lambda p:Vector((p[0],-p[2],p[1]))   # ойын -> Blender
def lin(h):
    c=[int(h[i:i+2],16)/255 for i in (1,3,5)];return [x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4 for x in c]

# ---------- пішіндер: (төбелер, беттер, түс аты) ----------
P=[]
def part(v,f,m):
    P.append(([Vector(x) for x in v],[tuple(q) for q in f],m))
def T(p=(0,0,0),r=(0,0,0),s=(1,1,1)):return Matrix.Translation(p)@Euler([radians(a) for a in r]).to_matrix().to_4x4()@Matrix.Diagonal((*s,1))
def xf(v,M):return [M@Vector(x) for x in v]
# айналу денесі: prof=[(r,h)], осі Z
def lathe(prof,n,m,M=None):
    v=[(cos(2*pi*j/n)*r,sin(2*pi*j/n)*r,h) for r,h in prof for j in range(n)]
    f=[(i*n+j,i*n+(j+1)%n,(i+1)*n+(j+1)%n,(i+1)*n+j) for i in range(len(prof)-1) for j in range(n)]
    f.append(tuple(reversed(range(n))));f.append(tuple((len(prof)-1)*n+j for j in range(n)))
    part(xf(v,M or Matrix()),f,m)
def cyl(a,b,r0,r1,n,m):
    a=Vector(a);b=Vector(b);tube([a,b],[r0,r1],n,m)
def tube(pts,r,n,m,flat=1.0):
    pts=[Vector(p) for p in pts];k=len(pts);R=r if isinstance(r,(list,tuple)) else [r]*k;v=[];up=None
    for i,p in enumerate(pts):
        t=(pts[min(i+1,k-1)]-pts[max(i-1,0)]).normalized()
        if up is None:up=Vector((0,1,0)) if abs(t.y)<.9 else Vector((1,0,0))
        a=t.cross(up).normalized();b=a.cross(t).normalized();up=b
        for j in range(n):q=2*pi*j/n;v.append(p+a*cos(q)*R[i]+b*sin(q)*R[i]*flat)
    f=[(i*n+j,i*n+(j+1)%n,(i+1)*n+(j+1)%n,(i+1)*n+j) for i in range(k-1) for j in range(n)]
    f.append(tuple(range(n)));f.append(tuple(reversed([(k-1)*n+j for j in range(n)])))
    part(v,f,m)
def box(c,s,m,M=None,bev=0,taper=1):
    bm=bmesh.new();bmesh.ops.create_cube(bm,size=1)
    for x in bm.verts:
        t=1+(taper-1)*(x.co.z+.5);x.co=Vector((x.co.x*s[0]*t,x.co.y*s[1]*t,x.co.z*s[2]))
    if bev:bmesh.ops.bevel(bm,geom=bm.edges[:],offset=bev,segments=1,affect='EDGES',profile=.5)
    bm.verts.ensure_lookup_table();bm.verts.index_update()
    v=[x.co.copy() for x in bm.verts];f=[[x.index for x in q.verts] for q in bm.faces];bm.free()
    part(xf(v,Matrix.Translation(c)@(M or Matrix())),f,m)
def ball(c,r,m,n=8,k=6,s=(1,1,1),M=None):
    v=[];f=[]
    for i in range(k+1):
        a=pi*i/k-pi/2
        for j in range(n):q=2*pi*j/n;v.append((cos(a)*cos(q)*r*s[0],cos(a)*sin(q)*r*s[1],sin(a)*r*s[2]))
    for i in range(k):
        for j in range(n):f.append((i*n+j,i*n+(j+1)%n,(i+1)*n+(j+1)%n,(i+1)*n+j))
    part(xf(v,Matrix.Translation(c)@(M or Matrix())),f,m)
def torus(R,r,n,k,m,M=None,arc=2*pi):
    full=arc>=2*pi-1e-6;N=n if full else n+1
    v=[((R+r*cos(2*pi*j/k))*cos(arc*i/n),(R+r*cos(2*pi*j/k))*sin(arc*i/n),r*sin(2*pi*j/k)) for i in range(N) for j in range(k)]
    f=[(i*k+j,((i+1)%N)*k+j,((i+1)%N)*k+(j+1)%k,i*k+(j+1)%k) for i in range(n) for j in range(k)]
    if not full:f.append(tuple(range(k)));f.append(tuple(reversed([n*k+j for j in range(k)])))
    part(xf(v,M or Matrix()),f,m)
# XZ жазықтығындағы контур, Y бойымен қалыңдық; ortha — ортасын қалыңдатып, жиегін үшкірлеу
def prism(out,t,m,M=None,ridge=None):
    n=len(out)
    if ridge is None:
        v=[(x,t/2,z) for x,z in out]+[(x,-t/2,z) for x,z in out]
        f=[tuple(range(n)),tuple(reversed(range(n,2*n)))]+[(i,i+n,(i+1)%n+n,(i+1)%n) for i in range(n)]
    else:
        v=[(x,0,z) for x,z in out]+[(ridge[0],t/2,ridge[1]),(ridge[0],-t/2,ridge[1])]
        f=[(i,(i+1)%n,n) for i in range(n)]+[((i+1)%n,i,n+1) for i in range(n)]
    part(xf(v,M or Matrix()),f,m)

# ---------- 12 қару + қалқан ----------
ARMS={};TIP={}
def arm(i,tip):
    def d(fn):ARMS[i]=fn;TIP[i]=tip;return fn
    return d

@arm('sabre',(.135,0,1.06))
def sabre():
    n=13;L=.98
    at=lambda t:(.16*t*t-.03*t)*.92
    sec=[]
    for i in range(n+1):
        t=i/n;x=at(t);W=.036*(1 if t<.7 else 1-((t-.7)/.3)**1.5*.95)*(1+.16*sin(t*3.0));z=.085+t*L
        sec.append([(x+W,0,z),(x,.010*(1-t*.6),z),(x-W*1.1,0,z),(x,-.010*(1-t*.6),z)])
    v=[p for s in sec for p in s];f=[(i*4+k,i*4+(k+1)%4,(i+1)*4+(k+1)%4,(i+1)*4+k) for i in range(n) for k in range(4)]
    f.append((3,2,1,0));f.append(tuple(n*4+k for k in range(4)));part(v,f,'steel')
    tube([(at(t/8)+.012,0,.10+t/8*.62) for t in range(9)],.006,4,'dsteel',flat=1.6)   # жүз арығы
    cyl((0,0,-.085),(0,0,.072),.021,.023,8,'leather')
    for z in (-.055,-.015,.025):torus(.023,.005,8,4,'gold',T((0,0,z)))
    tube([(-.012,0,-.09),(-.03,0,-.125),(-.052,0,-.135)],[.028,.03,.016],8,'gold')
    box((0,0,.083),(.19,.032,.028),'gold',bev=.007)
    for s in (-1,1):ball((s*.098,0,.083),.022,'gold',6,4)
    ball((0,.02,.083),.014,'ruby',6,4)

@arm('spear',(0,0,1.42))
def spear():
    cyl((0,0,-.72),(0,0,1.02),.024,.022,8,'wood')
    cyl((0,0,-.80),(0,0,-.72),.004,.030,8,'dsteel')
    for z in (-.09,-.045,0,.045,.09):torus(.026,.008,8,4,'leather',T((0,0,z)))
    lathe([(.028,.98),(.04,1.01),(.03,1.05),(.036,1.08)],8,'gold')
    prism([(0,1.07),(.075,1.17),(.052,1.25),(0,1.43),(-.052,1.25),(-.075,1.17)],.04,'steel',ridge=(0,1.19))
    for k in range(7):   # шашақ
        a=2*pi*k/7;tube([(cos(a)*.03,sin(a)*.03,1.0),(cos(a)*.065,sin(a)*.065,.93),(cos(a)*.072,sin(a)*.072,.83)],[.016,.014,.003],4,'red')

@arm('shield',(0,.1,0))
def shield():   # беті +Y
    R=T((0,0,0),(-90,0,0))
    lathe([(.335,-.012),(.335,.018),(.29,.034),(.20,.052),(.10,.064),(.02,.068)],12,'shwood',R)
    torus(.335,.026,14,4,'dsteel',R@T((0,0,.006)))
    torus(.21,.012,14,3,'gold',R@T((0,0,.05)))
    lathe([(.095,.055),(.085,.09),(.055,.11),(.01,.122)],9,'gold',R)
    for k in range(8):a=2*pi*k/8;ball((cos(a)*.27,.045,sin(a)*.27),.021,'gold',5,3)
    box((0,-.035,0),(.05,.045,.17),'leather',bev=.01)

@arm('rifle',(0,0,.74))
def rifle():
    box((.075,0,.09),(.095,.07,.34),'poly',bev=.012)
    box((.135,0,.10),(.035,.045,.30),'wmetal',bev=.008)
    box((.078,0,.34),(.078,.078,.18),'wmetal',bev=.014,taper=.82)
    cyl((.085,0,.43),(.085,0,.71),.021,.019,8,'dsteel')
    for z in (.47,.55,.63):torus(.031,.010,7,3,'glowB',T((.085,0,z)))
    lathe([(.022,.68),(.037,.70),(.037,.74),(.024,.745)],6,'poly',T((.085,0,0)))
    box((-.012,0,-.005),(.11,.042,.05),'poly',T(r=(0,18,0)))
    box((-.04,0,.16),(.16,.038,.075),'wmetal',T(r=(0,-14,0)),bev=.01)
    for s in (-1,1):box((.075,s*.037,.09),(.018,.008,.26),'glowB')
    for s in (-1,1):box((-.045,s*.021,.165),(.09,.006,.022),'glowB',T(r=(0,-14,0)))
    box((.075,0,-.13),(.07,.045,.12),'poly',bev=.012)
    box((.055,0,-.215),(.14,.055,.065),'poly',bev=.014)
    cyl((.185,0,.03),(.185,0,.19),.028,.028,8,'poly');ball((.185,0,.195),.022,'glowB',6,3)
    box((.155,0,.07),(.025,.02,.03),'dsteel');box((.155,0,.15),(.025,.02,.03),'dsteel')

@arm('tesla',(0,0,.80))
def tesla():
    cyl((0,0,-.17),(0,0,.20),.024,.028,6,'poly')
    for z in (-.08,0):torus(.028,.008,8,3,'leather',T((0,0,z)))
    lathe([(.02,-.22),(.045,-.19),(.03,-.16)],8,'brass')
    lathe([(.035,.18),(.085,.205),(.085,.235),(.045,.25)],8,'brass')
    cyl((0,0,.24),(0,0,.64),.034,.028,8,'glowB')
    n=28;tube([(cos(i/6*2*pi)*.062,sin(i/6*2*pi)*.062,.27+.34*i/n) for i in range(n+1)],.012,3,'copper')
    for k in range(3):a=2*pi*k/3;cyl((cos(a)*.078,sin(a)*.078,.23),(cos(a)*.072,sin(a)*.072,.64),.009,.009,4,'brass')
    lathe([(.05,.62),(.082,.64),(.082,.67),(.03,.69)],8,'brass')
    ball((0,0,.755),.068,'glowW',8,4)
    torus(.092,.012,10,3,'brass',T((0,0,.755),(0,90,0)));torus(.092,.012,10,3,'brass',T((0,0,.755),(90,0,0)))

@arm('poison',(0,0,.37))
def poison():
    lathe([(.028,-.09),(.034,-.07),(.033,.03),(.042,.07),(.085,.10),(.135,.165),(.14,.21),(.13,.235)],9,'liquid')   # мойын мен сұйық
    lathe([(.129,.234),(.115,.275),(.075,.31),(.025,.325)],9,'glass')
    torus(.133,.008,8,3,'foam',T((0,0,.232)))
    lathe([(.042,-.155),(.05,-.105),(.038,-.09)],8,'cork')
    torus(.040,.013,8,3,'brass',T((0,0,-.082)))
    torus(.048,.011,8,3,'leather',T((0,0,.075)));torus(.14,.01,8,3,'leather',T((0,0,.19)))
    for s in (-1,1):tube([(s*.046,0,.072),(s*.10,0,.11),(s*.143,0,.19),(s*.10,0,.29),(0,0,.335)],.008,4,'leather')
    ball((0,0,.343),.026,'brass',6,3)
    for x,y,z,r in ((.05,.125,.18,.022),(-.06,.115,.21,.015),(.11,-.07,.16,.018),(-.04,-.125,.19,.024),(-.12,.05,.16,.014)):ball((x,y,z),r,'bubble',4,3)

def leaf(p,d,side,s,m='leaf'):
    p=Vector(p);d=Vector(d).normalized();a=d.cross(Vector(side)).normalized();b=a.cross(d).normalized()
    v=[p,p+d*s*.45+a*s*.33,p+d*s,p+d*s*.45-a*s*.33,p+d*s*.48+b*s*.09,p+d*s*.48-b*s*.02]
    part(v,[(0,1,4),(1,2,4),(2,3,4),(3,0,4),(1,0,5),(2,1,5),(3,2,5),(0,3,5)],m)

@arm('vine',(0,0,1.12))
def vine():
    main=[(sin(i*.9)*.02,cos(i*.7)*.02,-.66+i*.133) for i in range(13)]
    tube(main,[.02+.009*sin(i*.6) for i in range(13)],5,'vine')
    for ph,m in ((0,'vine2'),(pi,'vine')):
        tube([(cos(i*.9+ph)*.043,sin(i*.9+ph)*.043,-.45+i*.0755) for i in range(19)],[.015]*16+[.012,.008,.003],3,m)
    # ұшындағы шиыршық бас
    head=[(0,0,.93),(.06,0,1.02),(.13,0,1.10),(.15,0,1.19),(.09,0,1.27),(0,0,1.26),(-.05,0,1.19),(-.02,0,1.12),(.04,0,1.13)]
    tube(head,[.028,.026,.024,.022,.019,.016,.013,.01,.004],5,'vine')
    ball((0,0,1.11),.052,'glowG',7,4)
    for k in range(3):
        a=2*pi*k/3+.5;tube([(0,0,.9),(cos(a)*.1,sin(a)*.1,.99),(cos(a)*.11,sin(a)*.11,1.1),(cos(a)*.045,sin(a)*.045,1.2)],[.018,.015,.01,.003],4,'vine2')
    for i,z in enumerate((-.5,-.3,-.14,.16,.32,.48,.66,.80)):
        a=i*2.4;d=Vector((cos(a),sin(a),.5)).normalized();p=Vector((cos(a)*.035,sin(a)*.035,z));cyl(p,p+d*.085,.016,.001,3,'thorn')
    for i in (1,4,6):
        p=Vector(head[i]);cyl(p,p+Vector((p.x,0,p.z-1.14)).normalized()*.08,.014,.001,3,'thorn')
    leaf((.02,.02,.72),(1,.6,.7),(0,1,0),.21);leaf((-.02,-.02,.84),(-1,-.5,.6),(0,1,0),.19);leaf((0,.03,.43),(-.4,1,.6),(1,0,0),.15)

def crystal(p,d,L,r,m='glowY'):
    p=Vector(p);d=Vector(d).normalized();q=d.to_track_quat('Z','Y').to_matrix().to_4x4()
    lathe([(r*.7,0),(r,L*.62),(.004,L)],6,m,Matrix.Translation(p)@q)

def rock(c,r,m='stone',s=(1,1,1)):
    n,k=6,4;v=[];f=[]
    for i in range(k+1):
        a=pi*i/k-pi/2
        for j in range(n):
            q=2*pi*j/n+i*.4;rr=r*(.78+random.random()*.4);v.append((c[0]+cos(a)*cos(q)*rr*s[0],c[1]+cos(a)*sin(q)*rr*s[1],c[2]+sin(a)*rr*s[2]))
    for i in range(k):
        for j in range(n):f.append((i*n+j,i*n+(j+1)%n,(i+1)*n+(j+1)%n,(i+1)*n+j))
    part(v,f,m)

@arm('earth',(0,0,1.12))
def earth():
    tube([(sin(i*1.7)*.012,cos(i*2.3)*.012,-.62+i*.17) for i in range(9)],[.022,.024,.025,.024,.026,.027,.028,.03,.034],6,'wood')
    for z in (-.05,.02):torus(.029,.01,8,3,'leather',T((0,0,z)))
    lathe([(.025,-.70),(.045,-.64),(.028,-.60)],6,'stone')
    rock((0,0,.76),.095,s=(1.1,1,.85))
    for k in range(4):
        a=2*pi*k/4+.4;d=(cos(a),sin(a));rock((d[0]*.085,d[1]*.085,.80),.052)
        crystal((d[0]*.06,d[1]*.06,.80),(d[0]*.75,d[1]*.75,1),.21,.040)
    crystal((0,0,.80),(0,0,1),.34,.066)
    torus(.05,.016,8,3,'gold',T((0,0,.66)))

@arm('blade',(0,0,.60))
def blade():
    torus(.085,.022,16,6,'gold',T(r=(90,0,0)))   # ұстайтын шеңбер (XZ жазықтығы)
    cyl((0,0,.08),(0,0,.14),.028,.034,8,'leather')
    a,b,c=Vector((-.19,0,.14)),Vector((.19,0,.14)),Vector((0,0,.66));m=(a+b+c)/3
    out=[a,b,c];inn=[m+(p-m)*.44 for p in out];mid=[m+(p-m)*.74 for p in out]
    v=[(p.x,0,p.z) for p in out]+[(p.x,.02,p.z) for p in mid]+[(p.x,-.02,p.z) for p in mid]+[(p.x,.014,p.z) for p in inn]+[(p.x,-.014,p.z) for p in inn]
    f=[]
    for i in range(3):
        j=(i+1)%3;f+=[(i,j,3+j,3+i),(j,i,6+i,6+j),(3+i,3+j,9+j,9+i),(6+j,6+i,12+i,12+j),(9+i,9+j,12+j,12+i)]
    part(v,f,'steel')
    for p in mid:ball((p.x,.022,p.z),.019,'glowP',6,4);ball((p.x,-.022,p.z),.019,'glowP',6,4)
    tube([(p.x,0,p.z) for p in (inn[0],inn[1],inn[2],inn[0])],.012,5,'gold')

def star(c,r,m='steel',rot=0,M=None):
    out=[]
    for i in range(8):
        a=rot+i*pi/4;rr=r if i%2==0 else r*.34;out.append((cos(a)*rr,sin(a)*rr))
    # XY жазықтығы
    N=Matrix.Translation(c)@T(r=(90,0,0))
    prism(out,.036,m,N,ridge=(0,0))
    torus(r*.2,.012,8,3,'gold',Matrix.Translation(c)@T((0,0,-.014)));torus(r*.2,.012,8,3,'gold',Matrix.Translation(c)@T((0,0,.014)))
    ball((c[0],c[1],c[2]),r*.09,'glowP',6,4)

@arm('stars',(0,0,.14))
def stars():
    star((.205,0,.11),.165,rot=.35);star((0,0,.14),.19,rot=0);star((-.205,0,.08),.165,rot=-.35)
    for x,z in ((.205,.11),(0,.14),(-.205,.08)):tube([(0,0,-.02),(x*.55,0,z*.5),(x,0,z)],.008,4,'leather')
    torus(.042,.012,8,3,'gold',T((0,0,-.045),(90,0,0)))

@arm('quill',(0,0,1.10))
def quill():
    tube([(0,0,-.13),(0,0,.15),(.008,0,.45),(.03,0,.75),(.07,0,1.10)],[.019,.017,.012,.008,.002],6,'quillS')
    prism([(0,-.27),(.022,-.19),(.022,-.12),(-.022,-.12),(-.022,-.19)],.016,'gold',ridge=(0,-.16))
    cyl((0,0,-.13),(0,0,-.075),.028,.024,8,'gold');torus(.024,.007,8,4,'gold',T((0,0,.09)))
    mid=lambda t:(.008+.064*t*t,.19+.91*t)
    W=lambda t,s:(.165 if s>0 else .125)*sin(pi*min(1,.08+t*.92))**.6*(1-t*.15)
    n=16
    for s in (1,-1):
        v=[];f=[]
        for i in range(n+1):
            t=i/n;x,z=mid(t);w=W(t,s)*(1 if i not in ((5,11) if s>0 else (8,)) else .55)+.004
            v+=[(x,.007,z),(x,-.007,z),(x+s*w,0,z+.075*(1-t*.6)*(w/.16))]
        for i in range(n):
            a,b=i*3,(i+1)*3;f+=[(a,a+2,b+2,b),(a+2,a+1,b+1,b+2),(a+1,a,b,b+1)]
        f+=[(0,1,2),(n*3+2,n*3+1,n*3)]
        if s<0:f=[tuple(reversed(q)) for q in f]
        part(v,f,'feather')
    for y in (-.009,.009):tube([(mid(i/8)[0],y,mid(i/8)[1]) for i in range(9)],.006,4,'quillS')

@arm('voice',(0,0,.56))
def voice():
    lathe([(.028,-.02),(.032,.12),(.055,.25),(.095,.36),(.155,.46),(.215,.53),(.222,.555)],12,'brass',T((.075,0,0)))
    lathe([(.20,.556),(.12,.50),(.05,.41),(.008,.40)],12,'inner',T((.075,0,0)))
    torus(.22,.016,14,3,'gold',T((.075,0,.552)));torus(.06,.012,8,3,'gold',T((.075,0,.26)))
    cyl((.075,0,-.11),(.075,0,-.02),.072,.066,8,'red');torus(.07,.012,8,3,'gold',T((.075,0,-.07)))
    cyl((.075,0,-.145),(.075,0,-.11),.035,.072,8,'brass')
    box((-.035,0,-.02),(.16,.034,.046),'poly',T(r=(0,10,0)),bev=.01)
    box((.0,0,.06),(.05,.018,.014),'gold')
    tube([(-.1,0,-.005),(-.09,0,.08),(.0,0,.11),(.05,0,.10)],.008,4,'brass')

@arm('gavel',(0,0,1.0))
def gavel():
    cyl((0,0,-.22),(0,0,.82),.028,.032,8,'wood')
    lathe([(.02,-.29),(.048,-.25),(.033,-.20)],8,'gold')
    for z in (-.05,.02):torus(.033,.01,8,3,'leather',T((0,0,z)))
    lathe([(.04,.66),(.05,.70),(.036,.74)],8,'gold')
    Mx=T((0,0,.89),(0,90,0))   # бас осі X: соғу бағыты
    lathe([(.11,-.245),(.135,-.22),(.135,-.18),(.115,-.16),(.128,-.05),(.132,0),(.128,.05),(.115,.16),(.135,.18),(.135,.22),(.11,.245)],10,'gwood',Mx)
    for s in (-1,1):
        torus(.137,.016,10,3,'gold',Mx@T((0,0,s*.20)));lathe([(.07,0),(.055,.02),(.01,.032)],8,'gold',Mx@T((0,0,s*.243),(0 if s>0 else 180,0,0)))
    torus(.133,.012,10,3,'gold',Mx)

# түс: (негіз, дақ, дақ жиілігі (x,y,z), жылтыр жиек)
COL={'steel':('#c4d0da','#eef4f8',(30,30,6),.5),'dsteel':('#59636e','#77828e',(20,20,8),.6),'wmetal':('#b9c3cf','#d8e0e8',(10,10,10),.7),'poly':('#2b303a','#3b4250',(14,14,14),.45),
 'gold':('#c98f2c','#f4cb5e',(14,14,14),.6),'brass':('#b87f2a','#eec05a',(8,8,8),.6),'copper':('#b25d2c','#e8945a',(20,20,20),.5),'wood':('#6a4125','#9a6a3e',(40,40,4),.35),'gwood':('#6b351c','#a4602f',(5,45,45),.4),
 'shwood':('#6e4426','#96633a',(28,4,3),.35),'leather':('#4a2a1a','#6d4028',(30,30,30),.3),'red':('#a82e24','#d24a32',(30,30,8),.2),'ruby':('#b0182c','#ff5a60',(20,20,20),0),
 'liquid':('#0b6e12','#2fc01c',(9,9,9),0),'glass':('#5fa89a','#a8dccc',(6,6,3),0),'foam':('#b8ff8a','#e8ffd0',(20,20,20),0),'bubble':('#c8ff90','#f0ffd8',(20,20,20),0),'cork':('#a87a48','#c9a06a',(50,50,50),.2),
 'vine':('#3f6a22','#6f9a34',(26,26,8),.3),'vine2':('#5a7a2a','#8fb040',(20,20,8),.3),'leaf':('#3f9a2a','#86d848',(14,14,14),0),'thorn':('#d9c07a','#f4e6b0',(10,10,10),0),
 'stone':('#6e6258','#a8998a',(12,12,12),.45),'feather':('#1c2434','#3a5a86',(60,10,5),.0),'quillS':('#d8d0bc','#f4eee0',(20,20,6),0),'inner':('#4a2e14','#7a5220',(10,10,10),0),
 'glowB':('#0a7cff','#38d0ff',(18,18,18),0),'glowW':('#2aa8ff','#c8f4ff',(16,16,16),0),'glowG':('#4ed81a','#c0ff60',(14,14,14),0),'glowY':('#f08a08','#ffd048',(9,9,9),0),'glowP':('#b66cff','#f0d8ff',(16,16,16),0)}
GLOW=('glowB','glowW','glowG','glowY','glowP','liquid','foam','bubble')
def material(name):
    if name in bpy.data.materials:return bpy.data.materials[name]
    a,b,sc,wear=COL[name];m=bpy.data.materials.new(name);m.use_nodes=True;t=m.node_tree;t.nodes.clear()
    N=lambda k,**kw:t.nodes.new(k)
    L=t.links.new
    geo=N('ShaderNodeNewGeometry');mul=N('ShaderNodeVectorMath');mul.operation='MULTIPLY';L(geo.outputs['Position'],mul.inputs[0]);mul.inputs[1].default_value=(sc[0],sc[2],sc[1])  # Blender осьтері
    no=N('ShaderNodeTexNoise');no.inputs['Scale'].default_value=1;no.inputs['Detail'].default_value=3;L(mul.outputs[0],no.inputs['Vector'])
    rg=N('ShaderNodeMapRange');rg.inputs['From Min'].default_value=.35;rg.inputs['From Max'].default_value=.65;L(no.outputs[0],rg.inputs['Value'])
    mix=N('ShaderNodeMix');mix.data_type='RGBA';L(rg.outputs[0],mix.inputs[0]);mix.inputs[6].default_value=(*lin(a),1);mix.inputs[7].default_value=(*lin(b),1);col=mix.outputs[2]
    if wear:   # жиектері ағарып тұрады, пішін алыстан оқылады
        bv=N('ShaderNodeBevel');bv.samples=4;bv.inputs['Radius'].default_value=.012
        dt=N('ShaderNodeVectorMath');dt.operation='DOT_PRODUCT';L(bv.outputs[0],dt.inputs[0]);L(geo.outputs['Normal'],dt.inputs[1])
        r2=N('ShaderNodeMapRange');r2.inputs['From Min'].default_value=.995;r2.inputs['From Max'].default_value=.9;r2.inputs['To Max'].default_value=wear;L(dt.outputs['Value'],r2.inputs['Value'])
        m2=N('ShaderNodeMix');m2.data_type='RGBA';m2.blend_type='ADD';L(r2.outputs[0],m2.inputs[0]);L(col,m2.inputs[6]);m2.inputs[7].default_value=(*[c*.5 for c in lin(b)],1);col=m2.outputs[2]
    e=N('ShaderNodeEmission');o=N('ShaderNodeOutputMaterial');L(col,e.inputs[0]);L(e.outputs[0],o.inputs[0]);return m

def mesh(name,parts,off=(0,0,0),mats=True,smooth=42):
    V_=[];F=[];mi=[];names=[]
    for v,f,m in parts:
        o=len(V_);V_+=[B(p+Vector(off)) for p in v]
        if m not in names:names.append(m)
        for q in f:F.append([i+o for i in q]);mi.append(names.index(m))
    me=bpy.data.meshes.new(name);me.from_pydata(V_,[],F);me.update()
    ob=bpy.data.objects.new(name,me);bpy.context.collection.objects.link(ob)
    if mats:
        for n in names:me.materials.append(material(n))
        me.polygons.foreach_set('material_index',mi)
    # әр жабық бөліктің нормалін сыртқа қарату
    bm=bmesh.new();bm.from_mesh(me);bmesh.ops.recalc_face_normals(bm,faces=bm.faces[:]);bm.to_mesh(me);bm.free()
    me.polygons.foreach_set('use_smooth',[True]*len(me.polygons));me.set_sharp_from_angle(angle=radians(smooth))
    return ob,names
def active(*obs):
    bpy.ops.object.select_all(action='DESELECT')
    for o in obs:o.select_set(True)
    bpy.context.view_layer.objects.active=obs[0]
tris=lambda ob:sum(len(p.vertices)-2 for p in ob.data.polygons)

# ---------- қарулар: бір атлас ----------
def build_arms():
    obs=[];info={};over=[]
    for k,(i,fn) in enumerate(ARMS.items()):
        P.clear();fn();off=Vector((k%5*2.2,0,k//5*3.0))
        ob,names=mesh('arm_'+i,P,off);obs.append(ob);info[i]=off
        n=tris(ob);print('  %-7s %d үшбұрыш'%(i,n));over.append((i,n)) if n>700 else None
    assert not over,over
    for o in obs:o.select_set(True)
    active(*obs);bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT')
    for o in obs:o.data.uv_layers.active or o.data.uv_layers.new(name='UVMap')
    bpy.ops.uv.smart_project(angle_limit=radians(62),island_margin=.003);bpy.ops.uv.select_all(action='SELECT');bpy.ops.uv.average_islands_scale()
    bpy.ops.uv.pack_islands(rotate=True,margin_method='FRACTION',margin=.0045);bpy.ops.object.mode_set(mode='OBJECT')
    sc=bpy.context.scene;sc.render.engine='CYCLES';sc.cycles.device='CPU';sc.cycles.use_denoising=False
    R=512;im=bpy.data.images.new('c',R*2,R*2);am=bpy.data.images.new('ao',R,R);am.colorspace_settings.name='Non-Color'
    def run(img,typ,n):
        nodes=[]
        for m in bpy.data.materials:
            nd=m.node_tree.nodes.new('ShaderNodeTexImage');nd.image=img;m.node_tree.nodes.active=nd;nodes.append((m,nd))
        sc.cycles.samples=n;active(*obs);bpy.ops.object.bake(type=typ,margin=8 if img is im else 4,margin_type='EXTEND')
        for m,nd in nodes:m.node_tree.nodes.remove(nd)
    run(im,'EMIT',2)
    sc.world=bpy.data.worlds.new('w');sc.world.light_settings.distance=.25
    run(am,'AO',48)
    px=lambda i,n:(lambda a:(i.pixels.foreach_get(a),a.reshape(n,n,4))[1])(np.empty(n*n*4,np.float32))
    c=px(im,R*2).reshape(R,2,R,2,4).mean((1,3));a=px(am,R)[...,:1]
    # жарық беретін беттерге AO түспейді
    gm=np.zeros((R,R,1),bool)
    for o in obs:
        uv=o.data.uv_layers.active.data
        for p in o.data.polygons:
            if o.data.materials[p.material_index].name in GLOW:
                q=np.array([uv[l].uv for l in p.loop_indices])*R;x0,y0=np.maximum(q.min(0).astype(int)-2,0);x1,y1=q.max(0).astype(int)+3;gm[y0:y1,x0:x1]=True
    c[...,:3]=np.clip(c[...,:3]*np.where(gm,1,.42+.62*np.clip(a*1.08,0,1)),0,1);c[...,3]=1
    atlas=bpy.data.images.new('arms',R,R);atlas.pixels.foreach_set(c.astype(np.float32).ravel());atlas.filepath_raw=os.path.join(OUT,'arms.png');atlas.file_format='PNG';atlas.save();atlas.pack()
    def pbr(n):
        m=bpy.data.materials.new(n);m.use_nodes=True;b=m.node_tree.nodes['Principled BSDF'];t=m.node_tree.nodes.new('ShaderNodeTexImage');t.image=atlas
        m.node_tree.links.new(t.outputs[0],b.inputs['Base Color']);b.inputs['Roughness'].default_value=1;b.inputs['Metallic'].default_value=0;m.use_backface_culling=True;return m
    A,G=pbr('arms'),pbr('glow');out=[]
    for o,(i,off) in zip(obs,info.items()):
        o.data.transform(Matrix.Translation(-B(off)))
        g={p.index for p in o.data.polygons if o.data.materials[p.material_index].name in GLOW}
        sub=None
        if g:
            sub=o.copy();sub.data=o.data.copy();sub.name=sub.data.name='glow_'+i;bpy.context.collection.objects.link(sub)
            for ob,keep in ((sub,True),(o,False)):
                bm=bmesh.new();bm.from_mesh(ob.data);bm.faces.ensure_lookup_table()
                bmesh.ops.delete(bm,geom=[f for f in bm.faces if (f.index in g)!=keep],context='FACES');bm.to_mesh(ob.data);bm.free()
            sub.parent=o
        for ob,m in ((o,A),(sub,G)):
            if ob:ob.data.materials.clear();ob.data.materials.append(m);ob.data.polygons.foreach_set('material_index',[0]*len(ob.data.polygons));out.append(ob)
        # ұш нүктесі: кішкентай үшбұрыш (opt.mjs бос түйінді өшіріп тастайды)
        tm=bpy.data.meshes.new('tip_'+i);tm.from_pydata([(0,0,0),(.001,0,0),(0,.001,0)],[],[(0,1,2)]);tm.materials.append(A);tm.uv_layers.new(name='UVMap')
        e=bpy.data.objects.new('tip_'+i,tm);bpy.context.collection.objects.link(e);e.location=B(TIP[i]);e.parent=o;out.append(e)
    active(*out)
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT,'arms.glb'),export_format='GLB',use_selection=True,export_yup=True,export_animations=False,export_image_format='AUTO',export_vertex_color='NONE')

# ---------- бас киім, шаш, сақал (бас буынына қатысты; бастың беті: x ±.099, y .03..221, z -.097..121) ----------
HD={}
def hd(fn):HD[fn.__name__]=fn;return fn
C=(0,.128,.010)
def shell(rx,ry,rz,low,n,k,m,c=C,bump=0,top=pi/2,rim=.93,a0=0,a1=2*pi):
    # қалпақ: low(q) — q азимутындағы (0=алды) төменгі жиек биіктігі
    v=[];f=[];closed=a1-a0>=2*pi-1e-6;N=n if closed else n+1
    for i in range(k+1):
        for j in range(N):
            q=a0+(a1-a0)*j/n;lo=low(q);el0=np.arcsin(max(-1,min(1,(lo-c[1])/ry)));el=el0+(top-el0)*i/k
            b=1+bump*mn.noise(Vector((q*3.1,i*1.7,.5)))
            v.append((c[0]+sin(q)*cos(el)*rx*b,c[1]+sin(el)*ry*b,c[2]+cos(q)*cos(el)*rz*b))
    for i in range(k):
        for j in range(n):f.append((i*N+j,i*N+(j+1)%N,(i+1)*N+(j+1)%N,(i+1)*N+j))
    # жиегі ішке қайырылады
    o=len(v)
    for j in range(N):x,y,z=v[j];v.append((c[0]+(x-c[0])*rim,y+.004,c[2]+(z-c[2])*rim))
    for j in range(n):f.append((o+j,o+(j+1)%N,(j+1)%N,j))
    part(v,f,m)
front=lambda q:(1+cos(q))/2   # 1 алдында, 0 артында
@hd
def hair_short():
    low=lambda q:.055+.135*front(q)**2.2+.03*max(0,abs(sin(q))-.8)*3
    shell(.112,.108,.124,low,24,6,'hair',bump=.07)
    for i in range(7):   # маңдайдағы тұтамдар
        x=-.075+i*.025;tube([(x*.7,.228,.05),(x,.212,.11),(x*1.12+.012,.180,.125)],[.018,.015,.003],5,'hair',flat=.55)
@hd
def hair_braid():
    hair_short()
    p=[(0,.10,-.115),(0,.04,-.135),(0,-.035,-.155),(0,-.11,-.180),(0,-.185,-.195),(0,-.26,-.205),(0,-.33,-.21)]
    for i in range(len(p)-1):
        a,b=Vector(p[i]),Vector(p[i+1])
        for s in (0,.5):
            c=a.lerp(b,s+.25);ball((c.x+(.012 if s else -.012),c.y,c.z),.043-.0033*i,'hair',6,4,s=(1,.8,1.0))
    torus(.022,.008,8,4,'#d9a03c',T((0,-.34,-.21),(90,0,0)))
    tube([(0,-.34,-.21),(0,-.40,-.212),(0,-.45,-.208)],[.020,.024,.002],6,'hair')
def jaw(q0,n,drop,m,thick):
    # бет астын айнала: q=-q0..q0
    v=[];f=[];k=4
    for i in range(k+1):
        t=i/k
        for j in range(n+1):
            q=-q0+2*q0*j/n;fr=max(0,cos(q*pi/2/q0))
            ytop=.052+.045*(1-fr)**1.5; ybot=.022-drop*fr**2
            y=ytop+(ybot-ytop)*t;r=1+thick*sin(pi*min(1,t*.85+.1))
            v.append((sin(q)*.094*r*(1-.45*max(0,t-.5)*fr*(drop>.05)),y,.018+cos(q)*.104*r))
    for i in range(k):
        for j in range(n):f.append((i*(n+1)+j,(i+1)*(n+1)+j,(i+1)*(n+1)+j+1,i*(n+1)+j+1))
    # артқы бет
    o=len(v);v+=[(x*.86,y+.004,.012+(z-.018)*.86) for x,y,z in v]
    f+=[tuple(o+a for a in reversed(q)) for q in f]
    for j in range(n):
        f.append((j,j+1,o+j+1,o+j));a=k*(n+1)+j;f.append((a+1,a,o+a,o+a+1))
    for i in range(k):
        a,b=i*(n+1),(i+1)*(n+1);f.append((b,a,o+a,o+b));f.append((a+n,b+n,o+b+n,o+a+n))
    part(v,f,m)
@hd
def beard_short():jaw(1.75,14,.012,'hair',.10)
@hd
def beard_long():
    jaw(1.75,14,.035,'hair',.14)
    tube([(0,.03,.108),(0,-.035,.122),(0,-.095,.118),(0,-.15,.105)],[.05,.046,.030,.002],9,'hair',flat=.55)

FUR='#6b4326';FUR2='#8a5c34'
@hd
def hat_bork():
    torus(.121,.038,20,7,FUR,T((0,.168,.006),(-90,0,0),(1,1.08,1)))
    for i in range(26):
        a=2*pi*i/26;ball((sin(a)*.14,.168+(i%2)*.016-.008,.006+cos(a)*.15),.024,FUR2 if i%3 else FUR,5,3)
    shell(.125,.135,.132,lambda q:.19,16,4,'#1f6f7c',c=(0,.165,.006))
    for k in range(4):
        a=k*pi/2;tube([(sin(a)*.12*cos(e),.165+sin(e)*.138,.006+cos(a)*.127*cos(e)) for e in (.25,.6,1.0,1.35,pi/2)],.007,4,'#d9a03c')
    ball((0,.305,.006),.018,'#d9a03c',8,4)
    for x,l in ((0,.13),(-.02,.10),(.02,.11)):tube([(0,.305,.006),(x,.305+l*.75,-.03),(x*2,.305+l*.7,-.10)],[.008,.022,.002],6,'#e9e0cc')
@hd
def hat_tymak():
    shell(.130,.13,.138,lambda q:.150,18,5,'#7a2f28',c=(0,.152,.004))
    ball((0,.283,.004),.02,FUR2,8,5)
    torus(.125,.030,20,6,FUR,T((0,.172,.008),(-90,0,0),(1,1.08,1)))
    for i in range(22):
        a=2*pi*i/22
        ball((sin(a)*.14,.172+(i%2)*.014-.007,.008+cos(a)*.15),.022,FUR2 if i%3 else FUR,5,3)
    # құлақ пен желке қалқаны
    shell(.137,.17,.140,lambda q:-.005+.04*max(0,-cos(q))*0+.05*max(0,abs(sin(q))-.0)*0+(-.02 if cos(q)<-.8 else 0),16,4,FUR,c=(0,.155,.0),top=.12,a0=.98,a1=2*pi-.98,bump=.08,rim=.88)
@hd
def hat_crown():
    hair_short();first=len(P)
    n=30;v=[];f=[]
    for i in range(n):
        a=2*pi*i/n;h=(.078,.03,.045)[i%3] if i%3==0 else .022
        for r,y in ((.128,.178),(.138,.200),(.144,.200+h),(.130,.200+h),(.124,.200),(.116,.180)):v.append((sin(a)*r,y,.008+cos(a)*r*1.06))
    for i in range(n):
        j=(i+1)%n
        for k in range(6):f.append((i*6+k,j*6+k,j*6+(k+1)%6,i*6+(k+1)%6))
    part(v,f,'#e9b23c')
    torus(.133,.009,24,3,'#f6d06a',T((0,.182,.008),(-90,0,0),(1,1.06,1)))
    for i in range(0,30,3):
        a=2*pi*i/n;ball((sin(a)*.146,.279,.008+cos(a)*.153),.010,'#f6d06a',5,3);ball((sin(a)*.140,.202,.008+cos(a)*.147),.015,'#2fd0e0' if i%2 else '#d8303e',5,3)
    # шашқа жанасып отыруы үшін тарылтып, сәл түсіру
    for k in range(first,len(P)):v,f,m=P[k];P[k]=([Vector((q.x*.88,q.y-.008,.008+(q.z-.008)*.9)) for q in v],f,m)

def build_heads():
    out=[]
    def vmat():
        if 'v' in bpy.data.materials:return bpy.data.materials['v']
        m=bpy.data.materials.new('v');m.use_nodes=True;b=m.node_tree.nodes['Principled BSDF'];c=m.node_tree.nodes.new('ShaderNodeVertexColor');c.layer_name='c'
        m.node_tree.links.new(c.outputs[0],b.inputs['Base Color']);m.use_backface_culling=True;return m
    for name,fn in HD.items():
        P.clear();fn()
        ob,_=mesh(name,P,mats=False,smooth=55)
        col=[]
        for v,f,m in P:
            base=lin('#ffffff' if m=='hair' else m)
            for p in v:
                k=1+.22*mn.noise(p*60) if m=='hair' or m in (FUR,FUR2) else 1
                col+=[*(min(1,c*k) for c in base),1]
        a=ob.data.color_attributes.new('c','FLOAT_COLOR','POINT');a.data.foreach_set('color',col)
        ob.data.materials.append(vmat());out.append(ob);print('  %-12s %d үшбұрыш'%(name,tris(ob)))
    active(*out)
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT,'looks.glb'),export_format='GLB',use_selection=True,export_yup=True,export_animations=False,export_texcoords=False,export_vertex_color='ACTIVE',export_all_vertex_colors=False)
    for o in out:bpy.data.objects.remove(o)

build_heads()
build_arms()
print('дайын')
