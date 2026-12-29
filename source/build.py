import pathlib,subprocess,re,zlib,base64,sys
EDU='edu' in sys.argv[1:]   # python3 build.py edu → lesson.html: сайтқа арналған сабақ режимі
os_dir=pathlib.Path(__file__).parent
p=lambda f:(os_dir/f).read_text()
subprocess.run(['npx','esbuild','src/main.js','--bundle','--format=iife','--outfile=bundle.js','--log-level=warning'],cwd=os_dir,check=True)
# claude.ai AVIF сияқты форматты сыртқа бөлісу алдында тексере алмайды, сонда бет жұртқа ашылмайды:
# three.js-тің AVIF қолдауын сынайтын суретін алып тастаймыз (біздің модельдерде AVIF жоқ)
bun=os_dir/'bundle.js'; bun.write_text(re.sub(r'data:image/avif;base64,[A-Za-z0-9+/=]+','data:,',bun.read_text()))
# модельдерді сығу: жүктегенде core.js ашады, бет екі есе жеңіл
def squeeze(s):
    def f(m):
        z='~'+base64.b64encode(zlib.compress(base64.b64decode(m[2]),9)).decode();return m[1]+'="'+(z if len(z)<len(m[2])*.95 else m[2])+'"'
    return re.sub(r'(MODELS\.\w+)="([^"]+)"',f,s)
safe=lambda s:s.replace('</script','<\\/script')
# сабақта беттің өзі модельдерден бұрын ашылады: оқушы конспект оқып отырғанда 3D жүктеледі
TEXT=['src/i18n.js','src/i18n-dict.js','src/q-ru.js','src/q-en.js']
EARLY=['src/q.js','src/arms.js','src/profile.js']
FIRST=TEXT+EARLY+['src/q-why.js','src/edu.js'] if EDU else TEXT
js=''.join(f'<script>\n{safe(squeeze(p(f)))}\n</script>\n' for f in [*FIRST,'models.js',*sorted(str(x.relative_to(os_dir)) for x in os_dir.glob('packs/*.js')),*([] if EDU else EARLY),'src/sounds.js','src/audio.js','src/ui.js','src/cloud.js','src/screens.js','src/screens-profile.js','src/screens-map.js','bundle.js'])
html=f'''<!DOCTYPE html>
<html lang="kk"><head><meta charset="utf-8"><title>Батыр жолы 3D — ЕНТ ойыны</title>
<meta name="claude:search" content="ЕНТ-ға дайындалуға арналған үшінші жақтан көрінетін 3D экшен-ойын. Батыр дала жолымен жүріп, жауларды қылышпен және сиқырмен жеңеді, аңыздағы бес жалмауыздың қалқанын пән сұрақтарына жауап беріп сындырады.">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover,user-scalable=no"><style>
{p('src/font.css')}
{p('src/ui.css')}
{p('src/extra.css')}
{p('src/screens.css')}
{p('src/magic.css')}
{p('src/coop.css')}
{p('src/edu.css') if EDU else ''}</style></head><body><canvas id="cv"></canvas><div id="fx"></div><div id="ui"></div><div id="loading">Жүктелуде…</div>{'<div id="edu" class="page"></div>' if EDU else ''}
{js}</body></html>'''
if EDU:
    html=html.replace('<html lang="kk">','<html lang="kk" class="edu-mode">').replace('<title>Батыр жолы 3D — ЕНТ ойыны</title>','<title>ЕНТ: 3D жаттығу</title>')
    html=re.sub(r'(<meta name="claude:search" content=")[^"]*',r'\1ЕНТ-ға дайындалуға арналған сабақ тренажёры: 12 пән, 60 қысқа сабақ. Оқушы алдымен конспект оқиды, сосын 3D практикада немесе қарапайым тестте сол сұрақтарға жауап береді, соңында қателерін талдайды. Қою графит түсті, қазақша, орысша, ағылшынша.',html)
bad=sorted(set(re.findall(r'data:(?:image/(?!png|jpeg|gif|webp)|audio/(?!mpeg|mp3|wav)|video/(?!mp4|webm))[a-z0-9.+-]+',html))); assert not bad,f'бөлісуге жарамайтын формат: {bad}'
(os_dir/('lesson.html' if EDU else 'game.html')).write_text(html); print(len(html)//1024,'KB')
