import json,struct,glob
for f in glob.glob('dl/**/Characters/gltf/*.glb',recursive=True):
    d=open(f,'rb').read(); n=struct.unpack('<I',d[12:16])[0]; j=json.loads(d[20:20+n])
    N=j['nodes']; par={c:i for i,x in enumerate(N) for c in x.get('children',[])}
    print(f.split('/')[-1],[(x['name'],N[par[i]]['name'] if i in par else None) for i,x in enumerate(N) if 'mesh' in x])
    if 'Knight' in f: print([x['name'] for x in N if 'mesh' not in x][:40])
