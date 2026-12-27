import pathlib,subprocess,re,zlib,base64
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
js=''.join(f'<script>\n{safe(squeeze(p(f)))}\n</script>\n' for f in ['src/i18n.js','src/i18n-dict.js','src/q-ru.js','src/q-en.js','models.js',*sorted(str(x.relative_to(os_dir)) for x in os_dir.glob('packs/*.js')),'src/q.js','src/arms.js','src/profile.js','src/sounds.js','src/audio.js','src/ui.js','src/cloud.js','src/screens.js','src/screens-profile.js','src/screens-map.js','bundle.js'])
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
</style></head><body><canvas id="cv"></canvas><div id="fx"></div><div id="ui"></div><div id="loading">Жүктелуде…</div>
{js}</body></html>'''
bad=sorted(set(re.findall(r'data:(?:image/(?!png|jpeg|gif|webp)|audio/(?!mpeg|mp3|wav)|video/(?!mp4|webm))[a-z0-9.+-]+',html))); assert not bad,f'бөлісуге жарамайтын формат: {bad}'
(os_dir/'game.html').write_text(html); print(len(html)//1024,'KB')
