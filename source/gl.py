import json,struct,sys
for f in sys.argv[1:]:
    d=open(f,'rb').read(); n=struct.unpack('<I',d[12:16])[0]; j=json.loads(d[20:20+n])
    print(f.split('/')[-1],len(d)//1024,'KB anims',len(j.get('animations',[])),'meshes',[m.get('name') for m in j['meshes']], 'images',len(j.get('images',[])))
    if 'Knight' in f or 'Warrior' in f: print([a['name'] for a in j['animations']])
