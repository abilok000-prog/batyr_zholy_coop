# kit.py: пән киімі мен бастары -> packs/kit_<кілт>.js
# іске қосу: /tmp/bv/bin/python blender/kit.py inf  (kits/inf.py ішіндегі PIECES оқылады)
# Әр бөлік БУЫНҒА қатысты салынады (буын 0,0,0-де, T-қалып). Түс: '#rrggbb' немесе жарқырайтын '*#rrggbb'
import os,sys,importlib.util,subprocess
HERE=os.path.dirname(os.path.abspath(__file__));sys.path[:0]=[HERE,os.path.join(HERE,'kits')]
import prims as K
from prims import *
key=sys.argv[1];sp=importlib.util.spec_from_file_location('kit_'+key,os.path.join(HERE,'kits',key+'.py'));mod=importlib.util.module_from_spec(sp);sp.loader.exec_module(mod)   # math сияқты аттар Python модулімен шатаспасын
OUT=os.path.join(HERE,'out');os.makedirs(OUT,exist_ok=True);obs=[];total=0
for name,fn in mod.PIECES.items():
    P.clear();fn()
    for glow in (0,1):
        L=[(v,f,m[1:] if glow else m) for v,f,m in P if m.startswith('*')==bool(glow)]
        if not L:continue
        ob,_=mesh(name+('_g' if glow else ''),L,mats=False,smooth=getattr(mod,'SMOOTH',{}).get(name,40));col=[]
        lo=min(p.y for v,_,_ in L for p in v);hi=max(p.y for v,_,_ in L for p in v)
        for v,f,m in L:
            b=lin(m)
            for p in v:
                k=1 if glow else (.80+.22*(p.y-lo)/(hi-lo+1e-6))*(1+.12*mn.noise(p*26))   # асты көлеңкелі, сәл ала
                col+=[*(min(1,c*k) for c in b),1]
        a=ob.data.color_attributes.new('c','FLOAT_COLOR','POINT');a.data.foreach_set('color',col)
        mt=bpy.data.materials.get('v')
        if not mt:
            mt=bpy.data.materials.new('v');mt.use_nodes=True;c=mt.node_tree.nodes.new('ShaderNodeVertexColor');c.layer_name='c';mt.node_tree.links.new(c.outputs[0],mt.node_tree.nodes['Principled BSDF'].inputs['Base Color'])
        ob.data.materials.append(mt);obs.append(ob);n=tris(ob);total+=n;print('  %-14s %d үшбұрыш'%(ob.name,n))
print('барлығы',total)
active(*obs);glb=os.path.join(OUT,'kit_%s.glb'%key)
bpy.ops.export_scene.gltf(filepath=glb,export_format='GLB',use_selection=True,export_yup=True,export_animations=False,export_texcoords=False,export_vertex_color='ACTIVE')
subprocess.run(['node','opt.mjs','packs/kit_%s.js'%key,'kit_%s=%s'%(key,glb)],cwd=os.path.dirname(HERE),check=True)
