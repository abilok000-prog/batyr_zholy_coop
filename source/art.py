# ElevenLabs суреттері: 16 медаль (дөңгелек, мөлдір фон) және карта -> packs/art.js
from PIL import Image,ImageDraw,ImageFilter
import numpy as np,io,base64,cv2
P='/mnt/project-files/ent-boss-game/'
a=Image.open(P+'medals-sheet.png').convert('RGB');g=(np.asarray(a).max(2)>60).astype(np.uint8)
g=cv2.morphologyEx(g,cv2.MORPH_CLOSE,np.ones((2,2)));n,_,s,_=cv2.connectedComponentsWithStats(g)
B=sorted([tuple(int(v) for v in s[i][:4]) for i in range(1,n) if s[i][4]>9000],key=lambda b:(round((b[1]+b[3]/2-90)/174),b[0]))
B[4]=(233,182,170,168)   # қара жасыл жиегі қара фонға сіңіп кеткен
print(len(B))
u=lambda im,q:(lambda o:(im.save(o,'webp',quality=q,method=6),'data:image/webp;base64,'+base64.b64encode(o.getvalue()).decode())[1])(io.BytesIO())
out=[]
for x,y,w,h in B:
    c=a.crop((x,y,x+w,y+h)).resize((160,160),3);m=Image.new('L',(640,640));ImageDraw.Draw(m).ellipse((8,8,631,631),fill=255);c.putalpha(m.resize((160,160),3));out.append(u(c,80))
mp=u(Image.open(P+'map-3d.png').convert('RGB'),74)
open('packs/art.js','w').write('const ART={medals:['+','.join(f'"{x}"' for x in out)+f'],map:"{mp}"}};\n')
print(sum(map(len,out))//1024,len(mp)//1024,'KB')
