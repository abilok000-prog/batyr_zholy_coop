# glyphs.py: әріп пішіндері -> src/glyphs.js (fontTools + shapely керек; ойынға тек дайын нәтиже кіреді)
# Inter Black (SIL OFL) — әріптер, DejaVu Serif Bold — цифрлар мен §. Бас әріптің биіктігі 1, ортасы 0,0
import sys
from fontTools.ttLib import TTFont
from fontTools.pens.recordingPen import DecomposingRecordingPen
from shapely.geometry import Polygon,box
from shapely.ops import unary_union
INTER,SERIF='/usr/share/fonts/opentype/inter/Inter-Black.otf','/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf'
def poly(f,ch,cap,tol):
    gs=f.getGlyphSet();pen=DecomposingRecordingPen(gs);gs[f.getBestCmap()[ord(ch)]].draw(pen);C=[];c=[]
    for op,a in pen.value:
        if op=='moveTo':c=[a[0]]
        elif op=='lineTo':c.append(a[0])
        elif op=='curveTo':
            p=[c[-1],*a];n=10;c+=[tuple(sum(w*q[k] for w,q in zip([(1-t)**3,3*(1-t)**2*t,3*(1-t)*t*t,t**3],p)) for k in (0,1)) for t in [i/n for i in range(1,n+1)]]
        elif op=='qCurveTo':
            pts=list(a);s=c[-1]
            for i in range(len(pts)-1):
                m=pts[i];e=pts[i+1] if i==len(pts)-2 else tuple((pts[i][k]+pts[i+1][k])/2 for k in (0,1));n=6
                c+=[tuple((1-t)**2*s[k]+2*(1-t)*t*m[k]+t*t*e[k] for k in (0,1)) for t in [j/n for j in range(1,n+1)]];s=e
        elif op in('closePath','endPath'):C.append(c)
    P=sorted((Polygon(c).buffer(0) for c in C if len(c)>2),key=lambda p:-p.area);g=None
    for p in P:g=p if g is None else (g.difference(p) if g.contains(p.representative_point()) else g.union(p))
    x0,y0,x1,y1=g.bounds
    from shapely.affinity import affine_transform
    k=1/cap;g=affine_transform(g,[k,0,0,k,-(x0+x1)/2*k,-(y0+y1)/2*k]);return g.simplify(tol)
def enc(g):
    L=[]
    for p in (g.geoms if hasattr(g,'geoms') else [g]):
        if p.area<.004:continue
        r=lambda c:[int(round(v*250)) for q in list(c)[:-1] for v in q]
        L.append([r(p.exterior.coords),*[r(h.coords) for h in p.interiors]])
    return L
a,b=TTFont(INTER),TTFont(SERIF);out={}
ca,cb=a['OS/2'].sCapHeight,b['OS/2'].sCapHeight if getattr(b['OS/2'],'sCapHeight',0) else 1493
for ch in 'ABCDEFGHIJKLMNOPQRSTUVWXYZП':out[ch]=poly(a,ch,ca,.006)
for ch in '0123456789§':out[ch]=poly(b,ch,cb,.008)
# бас болатын әріптер екіге бөлінеді: '^' — жоғарғы жақ, '_' — төменгі жақ
for ch,y in dict(A=-.3,B=.02,C=-.02,D=-.05,E=-.1,F=-.14,G=.0).items():
    out[ch+'^']=out[ch].intersection(box(-9,y,9,9));out[ch+'_']=out[ch].intersection(box(-9,-9,9,y))
s=out['§'];out['§^']=s.intersection(box(-9,0,9,9));out['§_']=s.intersection(box(-9,-9,9,0))
import json
open('src/glyphs.js','w').write('// glyphs.js: әріптер мен цифрлардың контуры (blender/glyphs.py жасайды; Inter — SIL OFL, DejaVu). Бірлік 1/250, [сыртқы,тесіктер...]\nexport const GLYPHS='+json.dumps({k:enc(v) for k,v in out.items()},separators=(',',':'),ensure_ascii=False)+';\n')
for k,v in out.items():print(k,[round(x,2) for x in v.bounds],end=' | ')
