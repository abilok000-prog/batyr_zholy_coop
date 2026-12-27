import pathlib
p=lambda f:pathlib.Path(str(pathlib.Path(__file__).parent/f)).read_text()
css=p('ui.css'); js=''.join(f'<script>\n{p(f)}\n</script>\n' for f in ['assets.js','q.js','physics.js','render.js','ui.js','main.js'])
html=f'''<!DOCTYPE html>
<html lang="kk"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover,user-scalable=no">
<title>Батыр жолы — ЕНТ ойыны</title><meta name="claude:search" content="ЕНТ-ға дайындалуға арналған 2D платформер ойыны. Батыр далада жүгіріп, аңыз кейіпкерлерімен пән сұрақтарына жауап беріп шайқасады."><style>
{css}
</style></head><body><canvas id="cv"></canvas><div id="ui"></div>
{js}</body></html>'''
pathlib.Path(str(pathlib.Path(__file__).parent/'game.html')).write_text(html); print(len(html)//1024,'KB')
