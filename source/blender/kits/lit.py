# Математикалық сауаттылық: сағат, пайыз, калькулятор, сызғыш, таразы, диаграмма. Ортақ көмекшілерді басқа жинақтар да алады
from prims import *
D='#2a2230';BR='#c98f2c';G='#e8bc52';W='#f4ead2';RD='#c4472f';BL='#3f74a8';GR='#4f9a68';IR='#5a5560'
H='*#ffb43a';E='*#fff0c0'
# ---------- көмекшілер ----------
# үшбұрыш үнемдеу: ұсақ бөліктің қиығы жоқ, дөңгелектің қыры аз
import prims as _P
def box(c,s,m,M=None,bev=0,taper=1):_P.box(c,s,m,M,bev if min(s)>.065 else 0,taper)
def ball(c,r,m,n=8,k=6,s=(1,1,1),M=None):_P.ball(c,r,m,min(n,6),min(k,3),s,M)
def disc(c,r,d,m,n=16,bev=.012,M=None):   # алдыға қараған дөңгелек (осі Z)
    n=min(n,12) if r>.06 else 6;bev=bev if r>.12 else 0
    lathe([(r-bev,-d/2),(r,-d/2+bev),(r,d/2-bev),(r-bev,d/2)] if bev else [(r,-d/2),(r,d/2)],n,m,Matrix.Translation(c)@(M or Matrix()))
def ring(c,R,r,m,n=18,k=6,r_=(0,0,0),arc=2*pi,s=(1,1,1)):torus(R,r,min(n,12),4 if r>.015 else 3,m,T(c,r_,s),arc)
def rot(x=0,y=0,z=0):return Euler((radians(x),radians(y),radians(z))).to_matrix().to_4x4()
def bar(a,b,w,d,m,bev=0):   # XY жазықтығында a-дан b-ға дейінгі білеу
    a=Vector(a);b=Vector(b);v=b-a;box((a+b)/2,(v.length,w,d),m,M=rot(0,0,0)@Matrix.Rotation(__import__('math').atan2(v.y,v.x),4,'Z'),bev=bev)
def poly(pts,t,m,c=(0,0,0),M=None,ridge=None):   # XY контуры, Z бойымен қалыңдық
    prism([(x,-y) for x,y in pts],t,m,Matrix.Translation(c)@(M or Matrix())@rot(90),ridge and (ridge[0],-ridge[1]))
def neck(m=D):cyl((0,-.07,-.005),(0,.04,0),.062,.055,8,m)
def eyes(y,z,x=.06,r=.026,m=H):
    for s in (-1,1):ball((s*x,y,z),r,m,8,5,(1.25,.8,.6))
def chain(a,b,k,m,R=.035,r=.012):
    a=Vector(a);b=Vector(b);d=(b-a).normalized();q=Vector((0,0,1)).rotation_difference(d).to_matrix().to_4x4()
    for i in range(k):
        torus(R,r,7,3,m,Matrix.Translation(a.lerp(b,(i+.5)/k))@q@rot(0,0,90*(i%2))@rot(90))
# ---------- мобтар ----------
def face(y,z,r,hm=(10,8),):   # циферблат
    disc((0,y,z),r,.02,W,18,.004)
    for k in range(12):
        a=k*pi/6;big=k%3==0;bar((sin(a)*r*(.72 if big else .82),y+cos(a)*r*(.72 if big else .82),z+.014),(sin(a)*r*.93,y+cos(a)*r*.93,z+.014),.018 if big else .009,.006,D)
    bar((0,y,z+.018),(-r*.45,y+r*.3,z+.018),.022,.008,D);bar((0,y,z+.018),(r*.38,y+r*.62,z+.018),.013,.008,RD);disc((0,y,z+.022),.018,.012,BR,8,.003)
def clock():   # оятқыш бас
    neck();disc((0,.19,0),.195,.17,RD,18,.03);ring((0,.19,.085),.175,.024,G);face(.19,.085,.155)
    eyes(.135,.108,.055,.022,D)
    for s in (-1,1):
        ball((s*.14,.385,0),.075,G,10,6,(1,.75,1),rot(0,0,0));cyl((s*.1,.34,0),(s*.14,.39,0),.014,.014,5,IR)
    bar((-.06,.42,0),(.06,.42,0),.025,.025,IR);cyl((0,.37,0),(0,.43,0),.012,.012,5,IR)
def percent_sign(y,z,s,m,edge,eye=True):
    for sx,sy in ((-1,1),(1,-1)):
        ring((sx*.085*s,y+sy*.095*s,z),.062*s,.028*s,m,14,6)
        if eye:ball((sx*.085*s,y+sy*.095*s,z-.005),.026*s,H,8,5)
    bar((-.1*s,y-.17*s,z),(.1*s,y+.17*s,z),.055*s,.05*s,edge,.012)
def coin():   # пайыз тиыны бас
    neck();disc((0,.19,0),.2,.09,BR,20,.02);ring((0,.19,.045),.17,.018,G,20);ring((0,.19,-.045),.17,.018,G,20)
    percent_sign(.19,.075,.9,D,D);percent_sign(.19,-.06,.8,D,D,False)
def calc():   # калькулятор бас
    neck();box((0,.21,.01),(.31,.42,.14),IR,bev=.028);box((0,.33,.083),(.25,.12,.015),'#16241c')
    for s in (-1,1):box((s*.055,.33,.095),(.055,.04,.01),H,M=rot(0,0,s*14))
    for r in range(3):
        for c in range(4):box((-.09+c*.06,.21-r*.062,.085),(.045,.045,.025),RD if c==3 else (G if r==0 else W),bev=.006)
def rule(a,b,z,w=.075):   # белгілері бар сызғыш
    a=Vector((a[0],a[1],z));b=Vector((b[0],b[1],z));bar(a,b,w,.022,G,.004);d=(b-a).normalized();n=Vector((-d.y,d.x,0));L=(b-a).length
    for k in range(1,int(L/.055)):
        p=a+d*(k*.055);h=w*(.6 if k%4==0 else .34)
        for f in (.014,-.014):bar(p+n*(w/2)+Vector((0,0,f)),p+n*(w/2-h)+Vector((0,0,f)),.009,.004,D)
def rulers():   # арқадағы айқас сызғыштар
    rule((-.3,-.3),(.3,.42),-.19);rule((.3,-.3),(-.3,.42),-.22)
    disc((0,.06,-.245),.07,.03,RD,10)
def ruler_blade():   # қолдағы сызғыш-семсер
    cyl((0,0,-.1),(0,0,.08),.025,.025,8,D);box((0,0,.09),(.13,.05,.035),BR,bev=.008)
    box((0,0,.4),(.022,.1,.58),G,bev=.004);poly([(.69,.05),(.83,-.05),(.69,-.05)],.022,G,M=rot(0,-90,0))
    for k in range(9):box((0,.038 if k%2 else .03,.15+k*.06),(.03,.025 if k%2 else .042,.009),D)
def abacus():   # бас: есепшот (бақсы)
    neck();
    for s in (-1,1):box((s*.19,.2,0),(.035,.34,.06),BR,bev=.008)
    for y in (.05,.36):box((0,y,0),(.41,.035,.06),BR,bev=.008)
    for r,y in enumerate((.11,.18,.25,.31)):
        cyl((-.18,y,0),(.18,y,0),.006,.006,4,IR)
        for k in range(4):
            x=-.14+k*.062+(.09 if k>=(r+1)%4 else 0);ball((x,y,0),.031,H if r==2 else (RD,W,BL)[r%3],8,5,(.85,1,1.25))
def pbadge():   # арқадағы үлкен пайыз
    disc((0,.05,-.2),.19,.05,D,16);ring((0,.05,-.228),.19,.022,BR,18)
    percent_sign(.05,-.245,1,H,G,False)
def stacks():   # иықтағы тиын бағанасы
    for j in range(4):disc((.012*(j%2),.05+j*.042,0),.095-j*.006,.038,(BR,G)[j%2],12,.006,rot(90))
def bighead_coin():   # дүлей: ауыр тиын бас, қабақты
    neck();disc((0,.17,0),.2,.19,BR,20,.035);ring((0,.17,.095),.165,.022,G,20);disc((0,.17,.095),.14,.02,D,18,.004)
    eyes(.2,.11,.062,.028)
    for s in (-1,1):bar((s*.025,.215,.125),(s*.12,.265,.125),.03,.03,BR)
    percent_sign(.095,.11,.42,G,G,False)
    for k in range(8):a=2*pi*k/8;box((sin(a)*.21,.17+cos(a)*.21,0),(.045,.045,.12),G,M=rot(0,0,-a*180/pi))
# ---------- боссар ----------
def stopwatch():   # Секунд аңдушы: секундомер бас
    neck();disc((0,.23,0),.24,.17,IR,22,.035);ring((0,.23,.085),.215,.028,G,22);disc((0,.23,.087),.19,.02,W,22,.004)
    for k in range(12):
        a=2*pi*k/12;bar((sin(a)*.15,.23+cos(a)*.15,.103),(sin(a)*.182,.23+cos(a)*.182,.103),.02 if k%3==0 else .009,.006,D)
    poly([(-.012,-.03),(.012,-.03),(0,.17)],.01,RD,(0,.23,.112),rot(0,0,-35));disc((0,.23,.118),.025,.012,G,8,.003)
    eyes(.19,.115,.07,.03)
    for s in (-1,1):bar((s*.025,.215,.125),(s*.13,.265,.125),.025,.012,D)
    cyl((0,.46,0),(0,.53,0),.035,.035,8,IR);disc((0,.55,0),.065,.045,G,12,.01,rot(90));ring((0,.56,0),.09,.016,G,16,5,arc=pi)
    for s in (-1,1):cyl((s*.155,.41,0),(s*.205,.47,0),.026,.026,7,IR);ball((s*.215,.48,0),.04,RD,8,5)
def hand_blade():   # сағат тілі — семсер
    cyl((0,0,-.14),(0,0,.1),.028,.028,8,D);disc((0,0,-.17),.055,.03,G,10,.008,rot(0,90,0))
    poly([(.08,.035),(.55,.06),(.6,.13),(.95,0),(.6,-.13),(.55,-.06),(.08,-.035)],.03,IR,M=rot(0,-90,0),ridge=(.5,0))
    box((0,0,.45),(.04,.022,.6),H)
    disc((0,0,.1),.06,.05,G,12,.01,rot(0,90,0))
def dial():   # иықтағы кішкене циферблат
    disc((0,.07,0),.12,.06,G,14,.01,rot(-90));disc((0,.105,0),.095,.012,W,14,.003,rot(-90))
    box((0,.116,-.03),(.015,.008,.07),D);box((.03,.116,0),(.07,.008,.015),RD)
def gears():   # арқадағы тісті дөңгелектер
    for x,y,r,n in ((-.1,.08,.19,10),(.17,-.13,.13,7)):
        ring((x,y,-.2),r*.8,r*.17,BR,18,5)
        for k in range(n):a=2*pi*k/n;box((x+sin(a)*r*.98,y+cos(a)*r*.98,-.2),(r*.25,r*.25,.045),BR,M=rot(0,0,-a*180/pi))
        for k in range(3):a=pi*k/3;bar((x-sin(a)*r*.75,y-cos(a)*r*.75,-.2),(x+sin(a)*r*.75,y+cos(a)*r*.75,-.2),r*.13,.03,G)
        disc((x,y,-.22),r*.22,.05,D,10)
def bigpercent():   # Пайыз бақсысы: үлкен % бас
    neck();percent_sign(.24,.02,1.45,W,W)
    for sx,sy in ((-1,1),(1,-1)):ring((sx*.119,.24+sy*.133,-.03),.09,.018,H,14,4)
    cyl((0,0,-.03),(0,.24,-.04),.04,.03,8,D)
def coin_fan():   # арқадағы тиындар желпуіші
    for k in range(4):
        a=radians((-115,-72,72,115)[k]);x,y=sin(a)*.44,.04+cos(a)*.44
        bar((0,.0,-.2),(x,y,-.2),.035,.03,D);disc((x,y,-.2),.1,.04,BR,14,.008)
        bar((x-.032,y-.045,-.228),(x+.032,y+.045,-.228),.018,.012,H)
        for s in (-1,1):disc((x-s*.035,y+s*.03,-.228),.017,.012,H,6,.003)
def weight_head():   # Таразы ұста: гир тасы бас
    neck(IR);lathe([(.13,0),(.17,.03),(.17,.22),(.12,.28),(.05,.3)],14,IR,T((0,-.02,0),(-90,0,0)))
    ring((0,.29,0),.085,.028,D,16,6,arc=pi)
    box((0,.17,.155),(.24,.055,.04),D,bev=.008);eyes(.17,.175,.055,.024)
    box((0,.07,.165),(.14,.07,.02),BR,bev=.008)
    for k in range(3):box((-.035+k*.035,.07,.179),(.014,.045,.008),D)
def scales():   # иықтағы таразы: ағашы арқада, табақтары екі жақта
    cyl((0,-.1,-.24),(0,.5,-.24),.035,.03,8,IR);ball((0,.54,-.24),.06,H,10,6)
    box((0,.42,-.24),(1.36,.05,.05),BR,bev=.012)
    for s in (-1,1):
        x=s*.66;ball((x,.42,-.24),.045,G,8,5)
        for q in (-1,0,1):cyl((x,.42,-.24),(x+q*.115,.12,-.24+(.1 if q==0 else -.05)),.007,.007,4,IR)
        lathe([(.02,0),(.11,.025),(.15,.065),(.135,.07),(.1,.045)],14,G,T((x,.05,-.24),(-90,0,0)))
        for j in range(3):disc((x,.125+j*.035,-.24),.07-j*.012,.03,(BR,G)[j%2],10,.005,rot(90))
def gir():   # қолдағы гір-шоқпар
    cyl((0,0,-.18),(0,0,.55),.028,.028,8,D);disc((0,0,-.2),.045,.04,BR,10)
    lathe([(.1,0),(.17,.04),(.18,.2),(.14,.28),(.07,.31)],14,IR,T((0,0,.55)))
    ring((0,0,.88),.075,.03,BR,14,6,(0,90,0));ring((0,0,.63),.175,.022,BR,18,5);ring((0,0,.76),.178,.022,H,18,4)
def pie():   # Диаграмма дәуі: дөңгелек диаграмма бет
    neck();disc((0,.2,-.04),.235,.1,D,22,.02)
    a0=0
    for k,(f,col) in enumerate(((.4,BL),(.3,G),(.18,RD),(.12,GR))):
        a1=a0+f*2*pi;n=max(3,int(f*24));q=(a0+a1)/2;off=.035 if k==2 else 0
        poly([(0,0)]+[(sin(a0+(a1-a0)*i/n)*.22,cos(a0+(a1-a0)*i/n)*.22) for i in range(n+1)],.07+off,col,(sin(q)*off,.2+cos(q)*off,.03+off/2));a0=a1
    disc((0,.2,.085),.085,.04,D,14);disc((0,.2,.11),.048,.02,H,12,.004);box((0,.2,.124),(.018,.062,.008),D)
def columns():   # иықтан өскен бағаналы диаграмма (оң жаққа айнадай қайталанады)
    box((.06,.05,0),(.42,.07,.24),D,bev=.015)
    for k,(h,col) in enumerate(((.17,GR),(.3,G),(.45,RD))):
        x=-.07+k*.125;box((x,.08+h/2,0),(.1,h,.14),col,bev=.012);box((x,.09+h,0),(.104,.022,.144),W)
def back_chart():   # арқадағы өсу сызығы
    box((0,0,-.25),(.6,.56,.05),D,bev=.012)
    pts=[(-.24,-.18),(-.1,-.02),(0,-.1),(.12,.1),(.23,.22)]
    for a,b in zip(pts,pts[1:]):bar((*a,-.285),(*b,-.285),.035,.02,H)
    for x,y in pts:disc((x,y,-.29),.028,.02,W,8,.004)
    for k in range(4):box((0,-.2+k*.13,-.277),(.56,.008,.005),IR)
def arrow_club():   # қолдағы өсу жебесі
    cyl((0,0,-.2),(0,0,.45),.04,.04,8,D)
    for k,(z,h,col) in enumerate(((.42,.14,GR),(.58,.21,G),(.74,.29,RD))):box((0,0,z),(h*.6,h,.14),col,bev=.02)
    poly([(.82,.11),(1.05,0),(.82,-.11)],.08,H,M=rot(0,-90,0))
PIECES={f.__name__:f for f in (clock,coin,calc,rulers,ruler_blade,abacus,pbadge,stacks,bighead_coin,stopwatch,hand_blade,dial,gears,bigpercent,coin_fan,weight_head,scales,gir,pie,columns,back_chart,arrow_club)}
