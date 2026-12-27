import json,struct,sys
for f in sys.argv[1:]:
    b=open(f,'rb').read(); n=struct.unpack('<I',b[12:16])[0]; j=json.loads(b[20:20+n])
    print(f.split('glb/')[-1],len(b)//1024,'KB mats',[m.get('name') for m in j.get('materials',[])][:12],'joints',[len(s['joints']) for s in j.get('skins',[])][:2],'anims',[a['name'] for a in j.get('animations',[])])
