import pathlib,subprocess,re,zlib,base64,sys,os,hashlib,json
ARGS=sys.argv[1:]; EDU='edu' in ARGS   # python3 build.py edu [kids.glb] → lesson.html: сайтқа арналған сабақ режимі
os_dir=pathlib.Path(__file__).resolve().parent
p=lambda f:(os_dir/f).read_text()
if EDU:
    # сабақ жинағы: фаталити мен бірлескен ойынсыз (edu-lite.js), сығылған, ескі браузерлерге де түсінікті
    subprocess.run(['node','--input-type=module','-e','''import {build} from 'esbuild';import path from 'path';
await build({entryPoints:['src/main.js'],bundle:true,format:'iife',outfile:'bundle.js',minify:true,target:'es2019',legalComments:'none',logLevel:'warning',
  plugins:[{name:'lite',setup(b){b.onResolve({filter:/^\\.\\/(fatality|coop)\\.js$/},()=>({path:path.resolve('src/edu-lite.js')}))}}]})'''],cwd=os_dir,check=True)
else: subprocess.run(['npx','esbuild','src/main.js','--bundle','--format=iife','--outfile=bundle.js','--log-level=warning'],cwd=os_dir,check=True)
# claude.ai AVIF сияқты форматты сыртқа бөлісу алдында тексере алмайды, сонда бет жұртқа ашылмайды:
# three.js-тің AVIF қолдауын сынайтын суретін алып тастаймыз (біздің модельдерде AVIF жоқ)
bun=os_dir/'bundle.js'; bun.write_text(re.sub(r'data:image/avif;base64,[A-Za-z0-9+/=]+','data:,',bun.read_text()))
# модельдерді сығу: жүктегенде core.js ашады, бет екі есе жеңіл
def squeeze(s):
    def f(m):
        if m[2][0] in '~!':return m[0]   # lite.mjs сығып қойған
        z='~'+base64.b64encode(zlib.compress(base64.b64decode(m[2]),9)).decode();return m[1]+'="'+(z if len(z)<len(m[2])*.95 else m[2])+'"'
    return re.sub(r'(MODELS\.\w+)="([^"]+)"',f,s)
safe=lambda s:s.replace('</script','<\\/script')
TEXT=['src/i18n.js','src/i18n-dict.js','src/q-ru.js','src/q-en.js']
EARLY=['src/q.js','src/arms.js','src/profile.js']
LATE=['src/sounds.js','src/audio.js','src/ui.js','src/cloud.js','src/screens.js','src/screens-profile.js','src/screens-map.js','bundle.js']
packs=[f for f in sorted(str(x.relative_to(os_dir)) for x in os_dir.glob('packs/*.js')) if f!='packs/kids.js']   # балалар моделі тек сабақта
CSS=['src/font.css','src/ui.css','src/extra.css','src/screens.css','src/magic.css','src/coop.css']

if not EDU: js=''.join(f'<script>\n{safe(squeeze(p(f)))}\n</script>\n' for f in [*TEXT,'models.js',*packs,*EARLY,*LATE])
else:
    has=lambda f:(os_dir/f).exists()
    def lite(out,srcs,*cmd):   # түпнұсқа өзгерсе ғана жеңіл нұсқаны қайта жасайды
        key=hashlib.sha1(b''.join(pathlib.Path(os_dir/f).read_bytes() for f in ['lite.mjs',*srcs])).hexdigest()[:12]
        if not all(has(f) and key in p(f)[:120] for f in out):subprocess.run(['node','--no-warnings','lite.mjs',*cmd,key],cwd=os_dir,check=True)
    lite([f'edu/{n}.js' for n in ('models','kits','trees','grain','sounds')],['models.js','src/sounds.js','src/kits-a.js','src/kits-b.js',*packs],'base')
    # кейіпкер: аргумент не KIDS_GLB, әйтпесе site3d/kids.glb; файл жоқ болса, бұрын жиналған packs/kids.js қалады
    kids=pathlib.Path(next((a for a in ARGS if a.endswith('.glb')),os.environ.get('KIDS_GLB') or os_dir/'site3d/kids.glb')).resolve()
    if kids.exists():lite(['packs/kids.js'],[str(kids)],'kids',str(kids))
    assert has('packs/kids.js'),f'кейіпкер моделі жоқ: {kids}'
    # медальдар: информатика белгісі сайттікі (автомат емес), карта суреті керек емес
    art=re.findall(r'"(data:image/[^"]+)"',p('packs/art.js').split('map:')[0]); assert len(art)==16,len(art)
    code=os_dir/'site3d/medal-02-code.webp'
    if code.exists():art[2]='data:image/webp;base64,'+base64.b64encode(code.read_bytes()).decode()
    elif has('src/edu-medals.js') and (m:=re.search(r'code:"(data:image/[^"]+)"',p('src/edu-medals.js'))):art[2]=m[1]
    else:print('ЕСКЕРТУ: site3d/medal-02-code.webp жоқ, информатика белгісінде ойынның суреті қалды')
    # сабақта қару-жарақ жоқ пән: код планшеті
    ARM="{const a=ARMS['Информатика'];a.id='code';a.name='Код планшеті';a.text='Экраннан ұшқан код бөліктері жауға өзі бағытталады';I18N[a.name]=['Кодовый планшет','Code tablet'];I18N[a.text]=['Биты кода сами летят в цель','Bits of code fly at the target']}"
    # қаріп пен конспект беті модельдерден бұрын ашылады: оқушы оқып отырғанда 3D жүктеледі
    z3d=next((f for f in (os.environ.get('ZHOL3D'),os_dir/'site3d/zhol3d.js') if f and pathlib.Path(f).exists()),None)
    FIRST=[*TEXT,*EARLY,'src/q-why.js',*[f for f in ['src/edu-medals.js'] if has(f)],'src/edu.js']
    REST=['edu/models.js','packs/kids.js','packs/magicfx.js','packs/sky.js','edu/grain.js','edu/trees.js','edu/kits.js','edu/sounds.js',*[f for f in LATE if f not in('src/sounds.js','src/cloud.js','src/screens-profile.js')]]
    def mini(s):return subprocess.run(['npx','esbuild','--minify','--target=es2019','--legal-comments=none','--log-level=error'],input=s,text=True,capture_output=True,check=True,cwd=os_dir).stdout
    def part(f):s=p(f);return s if f=='bundle.js' or len(s)>200000 and 'src/' not in f else mini(s)
    head=[part(f) for f in FIRST]; i=len(TEXT)+len(EARLY)
    head[i:i]=['const ART={medals:'+json.dumps(art)+'};',ARM]
    twin=''
    if z3d:   # беттегі 3D кейіпкер мен практика бір модельді ортақ пайдаланады: файлда екі рет жатпайды
        z=pathlib.Path(z3d).read_text(); m=re.search(r'"([A-Za-z0-9+/=]{100000,})"',z)
        try:same=bool(m) and kids.exists() and zlib.decompress(base64.b64decode(m[1]))==kids.read_bytes()
        except zlib.error:same=False
        if same:head.append(f'const KIDS_GLB="{m[1]}";');z=z.replace(m[0],'KIDS_GLB');twin="MODELS.kids='~'+KIDS_GLB;"
        else:print('ЕСКЕРТУ: zhol3d.js ішіндегі модель kids.glb-ден басқа, екеуі бөлек салынды')
        head.append(z)
    rest=['const CLOUD={push(){}};',*[twin if twin and f=='packs/kids.js' else part(f) for f in REST]]; total=sum(map(len,rest)); done=0; tail=[]
    for s in rest:   # әр бөліктен кейін жүктелу жолағы жылжиды (желі баяу болса көрінеді)
        done+=len(s);tail.append(s+(f';window.EDU?.progress?.({done/total*.6:.2f})'.replace('window.EDU?.progress?.','window.EDU&&EDU.progress&&EDU.progress') if len(s)>60000 else ''))
    js=''.join(f'<script>\n{safe(s)}\n</script>\n' for s in head+tail)
    CSS=[c for c in CSS if c!='src/coop.css']+['src/edu.css']
nl='\n'
html=f'''<!DOCTYPE html>
<html lang="kk"><head><meta charset="utf-8"><title>Батыр жолы 3D — ЕНТ ойыны</title>
<meta name="claude:search" content="ЕНТ-ға дайындалуға арналған үшінші жақтан көрінетін 3D экшен-ойын. Батыр дала жолымен жүріп, жауларды қылышпен және сиқырмен жеңеді, аңыздағы бес жалмауыздың қалқанын пән сұрақтарына жауап беріп сындырады.">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover,user-scalable=no"><style>
{nl.join(map(p,CSS))}{'' if EDU else nl}</style></head><body><canvas id="cv"></canvas><div id="fx"></div><div id="ui"></div><div id="loading">Жүктелуде…</div>{'<div id="edu" class="page"></div>' if EDU else ''}
{js}</body></html>'''
if EDU:
    html=html.replace('<html lang="kk">','<html lang="kk" class="edu-mode">').replace('<title>Батыр жолы 3D — ЕНТ ойыны</title>','<title>ЕНТ: 3D жаттығу</title>')
    html=re.sub(r'(<meta name="claude:search" content=")[^"]*',r'\1ЕНТ-ға дайындалуға арналған сабақ тренажёры: 12 пән, 60 қысқа сабақ. Оқушы алдымен конспект оқиды, сосын 3D практикада немесе қарапайым тестте сол сұрақтарға жауап береді, соңында қателерін талдайды. Қою графит түсті, қазақша, орысша, ағылшынша.',html)
bad=sorted(set(re.findall(r'data:(?:image/(?!png|jpeg|gif|webp)|audio/(?!mpeg|mp3|wav)|video/(?!mp4|webm))[a-z0-9.+-]+',html))); assert not bad,f'бөлісуге жарамайтын формат: {bad}'
(os_dir/('lesson.html' if EDU else 'game.html')).write_text(html); print(len(html)//1024,'KB')
