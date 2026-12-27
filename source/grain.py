# жер мен тасқа арналған сұр бедер: R — шөп, G — топырақ (орташасы 0.5)
from PIL import Image,ImageFilter
import numpy as np,io,base64
S='/home/user/q/eztree/package/src/app/public/'
def ch(f,gain):
    a=np.asarray(Image.open(S+f).convert('L').resize((512,512),3)).astype(np.float32)
    lo=np.asarray(Image.fromarray(a.astype(np.uint8)).filter(ImageFilter.GaussianBlur(60))).astype(np.float32)
    a=a-lo;return np.clip(127+a/a.std()*gain,0,255).astype(np.uint8)
g,d=ch('grass.jpg',30),ch('dirt_color.jpg',34)
im=Image.fromarray(np.dstack([g,d,d]));b=io.BytesIO();im.save(b,'webp',quality=62)
gr=Image.fromarray(np.dstack([np.clip(d.astype(int)+70,0,255).astype(np.uint8)]*3)).resize((256,256));c=io.BytesIO();gr.save(c,'webp',quality=60)
u=lambda x:'data:image/webp;base64,'+base64.b64encode(x.getvalue()).decode()
open('packs/grain.js','w').write(f'const GRAIN="{u(b)}",STONE="{u(c)}";\n');print(len(b.getvalue())//1024,len(c.getvalue())//1024,'KB')
