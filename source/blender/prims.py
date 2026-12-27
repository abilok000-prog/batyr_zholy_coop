# prims.py: ортақ пішіндер (arms.py-дан). Осьтер ойындікі: +X сол қол жағы, +Y жоғары, +Z алды
import bpy,bmesh,sys,os,base64,random
import numpy as np
from math import sin,cos,pi,radians,sqrt,exp
from mathutils import Vector,Matrix,Euler,noise as mn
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
