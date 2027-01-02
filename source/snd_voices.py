#!/usr/bin/env python3
# Тірі дауыстар: жалмауыздар, жаулар және батыр. Бәрі нағыз аң мен адамның жазбасы, айқай жоқ.
# src/sounds.js ішіндегі осы дауыстарды ғана ауыстырады, қалған дыбыстарға тимейді.
# Іске қосу: python3 snd_voices.py [жазбалар жататын бума]   (жоқ жазбаны өзі жүктейді; numpy, scipy, ffmpeg керек)
import base64, json, pathlib, subprocess, sys, urllib.parse, urllib.request
import numpy as np
from scipy.signal import butter, sosfilt

SR = 32000
ROOT = pathlib.Path(__file__).resolve().parent
DIR = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else ROOT / 'snd_src')
NPS, BSB, OGA = 'https://www.nps.gov/', 'https://bigsoundbank.com/UPLOAD/ogg/', 'https://opengameart.org/sites/default/files/'
# NPS — АҚШ ұлттық саябақтар қызметі (қоғамдық игілік); BSB — BigSoundBank, Joseph Sardin (CC0); OGA — OpenGameArt (CC0)
SRC = {
    'gator': NPS + 'nps-audiovideo/legacy/mp3/nri/avElement/nri-AlligatorEVER1.mp3',       # Эверглейдс, аллигатор
    'grizzly': NPS + 'nps-audiovideo/legacy/mp3/imr/avElement/yell-YELLGrizzlyBearVocalizations20160520Android1.mp3',   # Йеллоустон, гризли
    'bison1': NPS + 'nps-audiovideo/legacy/mp3/imr/avElement/yell-YELLMM8K2005914Bison.mp3',     # Йеллоустон, бизон
    'bison2': NPS + 'nps-audiovideo/legacy/mp3/imr/avElement/yell-YELLMM8K2005918Bison.mp3',
    'bear1': OGA + 'bear_01.ogg', 'bear2': OGA + 'bear_02.ogg',                                  # АҚШ балық және аң қызметі
    'cat1': BSB + '1881.ogg', 'cat2': BSB + '1882.ogg', 'cat3': BSB + '1883.ogg', 'cat4': BSB + '1884.ogg', 'purr': BSB + '1887.ogg',
    'laugh': BSB + '0490.ogg', 'witch': OGA + 'evil_cackle_laugh_1.ogg', 'woman': BSB + '1345.ogg',
    'horse1': BSB + '0285.ogg', 'horse3': BSB + '0287.ogg', 'horse4': BSB + '1543.ogg',
    'z1': BSB + '2106.ogg', 'z2': BSB + '2107.ogg', 'z3': BSB + '2108.ogg', 'z5': BSB + '2110.ogg', 'z6': BSB + '2111.ogg', 'z7': BSB + '2112.ogg',
    'flame': BSB + '1341.ogg', 'flame2': BSB + '1342.ogg', 'thunder3': BSB + '3114.ogg', 'thunder4': BSB + '3115.ogg',
    'tomb': BSB + '0580.ogg', 'bones': BSB + '0596.ogg', 'gong': BSB + '1482.ogg',
}
WILD = ('gator', 'grizzly', 'bison1', 'bison2')   # далада жазылған: жел шуы азайтылады


def filt(x, kind, f, order=2): return sosfilt(butter(order, f, kind, fs=SR, output='sos'), x)


memo = {}
def src(k):
    if k not in memo:
        f = DIR / (k + pathlib.Path(urllib.parse.urlparse(SRC[k]).path).suffix)
        if not f.exists():
            DIR.mkdir(parents=True, exist_ok=True)
            f.write_bytes(urllib.request.urlopen(urllib.request.Request(SRC[k], headers={'User-Agent': 'Mozilla/5.0'}), timeout=60).read())
        af = 'highpass=f=55' + (',afftdn=nr=16:nt=w' if k in WILD else '')
        raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(f), '-af', af, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], check=True, capture_output=True).stdout
        memo[k] = np.frombuffer(raw, np.float32).astype(np.float64)
    return memo[k]


def power(x, win=.02):
    w = int(SR * win)
    return np.array([np.sqrt((x[i:i + w] ** 2).mean()) for i in range(0, max(1, len(x) - w), w)])


def take(k, a, b, dur, rate=1.0, skip=0, lift=0.0):
    """k жазбасының [a,b] аралығынан ең толық естілетін dur секунд; rate<1 — төмен, ірі; lift — телефонға естілетін орта жиілік"""
    x = src(k)[int(a * SR):int(b * SR)]
    need = int(dur * rate * SR)
    if len(x) > need:
        hop = int(.02 * SR)
        e = power(x)
        n = max(1, need // hop)
        score = np.convolve(e, np.ones(n), 'valid')
        for _ in range(skip + 1):
            i = int(score.argmax())
            score[max(0, i - int(n * .8)):i + int(n * .8)] = 0
        j = i - int(np.argmin(e[max(0, i - 6):i + 1][::-1]))   # үннің басынан кесеміз, ортасынан емес
        x = x[max(0, j) * hop:][:need]
    x = np.interp(np.arange(0, len(x) - 1, rate), np.arange(len(x)), x)
    if lift:
        x = x + filt(filt(x, 'highpass', 350), 'lowpass', 2600) * lift
    m = np.abs(x).max() or 1
    return fade(x / m)


def fade(x, a=.012, r=.3):
    n, i, o = len(x), int(a * SR), max(1, int(len(x) * r))
    y = x.copy()
    y[:i] *= np.linspace(0, 1, i)
    y[n - o:] *= np.cos(np.linspace(0, np.pi / 2, o)) ** 2
    return y


def mix(*parts):
    n = max(int(at * SR) + len(x) for x, g, at in parts)
    out = np.zeros(n)
    for x, g, at in parts:
        i = int(at * SR)
        out[i:i + len(x)] += x * g
    return out


def trim(x):
    """басындағы тыныштықты алып тастау: дауыс қимылмен бірге шығуы керек"""
    e = power(x)
    i = int(np.argmax(e > e.max() * .12)) * int(.02 * SR)
    x = x[max(0, i - 320):].copy()
    x[:320] *= np.linspace(0, 1, 320)
    return x


OUT = {}
def add(name, clips, level, g, r):
    """level — телефон динамигінде естілетін жолақтағы (200 Гц-тен жоғары) ең қатты сәттің деңгейі, дБ"""
    b = []
    for x in clips:
        x = trim(filt(filt(x, 'highpass', 90 if name[0] == 'b' else 140), 'lowpass', 9000))
        x *= 10 ** (level / 20) / (power(filt(x, 'highpass', 200), .15).max() or 1)
        p = np.abs(x).max()
        if p > .82:
            x *= .82 / p
        mp3 = subprocess.run(['ffmpeg', '-v', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '56k', '-id3v2_version', '0', '-f', 'mp3', '-'],
                             input=x.astype(np.float32).tobytes(), check=True, capture_output=True).stdout
        b.append(base64.b64encode(mp3).decode())
    OUT[name] = {'g': g, 'r': r, 'b': b}


def boss(i, roar, atk, hurt, idle, die):
    add(f'b{i}roar', roar, -17, 1, .03)
    add(f'b{i}atk', atk, -19, .85, .05)
    add(f'b{i}hurt', hurt, -20, .8, .06)
    add(f'b{i}idle', idle, -23, .7, .05)
    add(f'b{i}die', die, -18, 1, .02)


# Жезтырнақ — жыртқыш мысық: ысылдау мен ыңырану
boss(0, [mix((take('purr', .1, 4.5, 1.6, .9, lift=.8), 1, 0), (take('cat1', 0, 1.1, 1, .86), .7, .75))],
     [take(k, 0, 1, .85, .88) for k in ('cat2', 'cat3', 'cat4')],
     [take(k, 0, 1, .36, 1) for k in ('cat1', 'cat3', 'cat4')],
     [take('purr', .1, 4.5, 1.2, .95, s, .8) for s in (0, 1)],
     [mix((take('cat4', 0, .9, 1.2, .7), 1, 0), (take('purr', .1, 4.5, 1.5, .72, 1, .8), .7, .5))])
# Мыстан кемпір — кәрі әйелдің бәсең күлкісі мен күрсінуі
boss(1, [take('laugh', 6.1, 7.85, 1.7, .95)],
     [take('witch', .2, 3.8, .6, .95, s) for s in (0, 1)] + [take('laugh', 6.1, 7.85, .55, 1)],
     [take('woman', 2, 40, .4, .95, s) for s in (0, 2)],
     [take('witch', 4.9, 8.95, 1.3, .95), take('woman', 2, 40, 1.3, .9, 4)],
     [take('z5', 0, 3.96, 1.9, 1.05)])
# Шойынқұлақ — гризли
boss(2, [take('grizzly', 79.9, 88.9, 1.9, .9, lift=.8)],
     [take('bear1', 0, 1.1, .8, .84), take('bear2', 0, 1.1, .8, .84), take('bear2', 0, 1.1, .9, .7)],
     [take('bear1', .1, 1.1, .36, .95, 1), take('bear2', .1, 1.1, .36, .95, 1)],
     [take('grizzly', 41.2, 46.8, 1.3, 1, s, 1.5) for s in (0, 1)],
     [take('grizzly', 79.9, 88.9, 2.1, .74, lift=.8)])
# Дәу — бизон: ауыр, кең кеуделі ыңыранулар
boss(3, [take('bison1', 1.55, 3, 1.7, .84)],
     [take('bison1', 4.85, 6.45, .9, .84), take('bison2', 9.6, 10.9, .9, .84, lift=.5), take('bison2', 6, 7.4, .9, .84)],
     [take('bison1', 0, .44, .4, .95, lift=.5), take('bison1', 9.25, 9.98, .45, .95, lift=.5)],
     [take('bison2', 23, 25, 1.4, .9, lift=.8), take('bison2', 26.1, 28.2, 1.4, .9, lift=.8)],
     [take('bison1', 1.55, 3, 2.1, .68)])
# Айдаһар — аллигатордың күркірі мен ыстық деміне ұқсас пысылдау
steam = lambda d, s=0: take('grizzly', 33, 36.2, d, .8, s)
boss(4, [mix((take('horse4', 0, .65, .9, .62), .8, 0), (take('gator', 14.9, 18.7, 2, 1.2, lift=4), 1, .35), (take('bear1', 0, 1.1, 1.3, .6), .6, .5))],
     [mix((take('gator', 3.5, 4.6, .8, 1.3, lift=3), .9, 0), (take('horse4', 0, .65, .85, .72), .5, .05)),
      mix((take('gator', 21.9, 25, .9, 1.5, lift=3), .9, 0), (take('horse3', 0, .6, .8, .72), .5, .05)),
      mix((take('gator', 6.9, 12.8, .9, 1.5, lift=3), .9, 0), (steam(.7, 1), .08, .1))],
     [mix((take('gator', 18.9, 20.1, .45, 1.6, lift=3), 1, 0), (take('horse1', 0, .55, .4, .9), .4, 0)), take('gator', 14.9, 18.7, .5, 1.8, 1, 3)],
     [take('gator', 6.9, 12.8, 1.7, 1.5, s, 3) for s in (0, 1)],
     [mix((take('bear2', 0, 1.1, 1.6, .55), .8, 0), (take('gator', 6.9, 12.8, 2.1, 1.15, lift=4), .9, .25), (take('horse3', 0, .6, 1, .55), .5, 1.3))])
# жаулар: қысқа ыңырану
add('mobatk', [take('z3', 2.7, 3.5, .5, 1), take('z7', 0, 1.5, .5, 1), take('z6', 0, 1, .5, 1), take('z2', 11.1, 11.7, .5, 1)], -22, .55, .08)
add('mobhurt', [take('z2', 7.9, 10.9, .28, 1.05), take('z1', 4, 10.3, .28, 1.05), take('z3', 8.5, 9.6, .28, 1.05)], -23, .5, .08)
add('mobdie', [take('z7', 0, 1.5, 1, .95), take('z5', 0, 3.96, 1, 1.1, 1), take('z2', 0, 7.6, 1, 1)], -22, .6, .07)
# батыр: ұл да, қыз да болуы мүмкін, сондықтан дауыс емес, дем
add('heroatk', [take('woman', 2, 40, .22, 1.12, s) for s in (6, 7, 8, 9)], -27, .45, .08)
add('herohurt', [take('woman', 2, 40, .38, 1.05, s) for s in (1, 3, 5)], -23, .65, .06)
add('herodie', [take('woman', 2, 40, 1.1, .92, 1)], -23, .65, .04)

# ---------- басқа жасанды дыбыстардың орнына нағыз жазбалар ----------
add('fire', [take('flame', 0, .85, .75, .95, lift=2), take('flame2', 0, 1.1, .8, 1.15, lift=2)], -19, .75, .06)
add('fireHit', [mix((take('flame', 0, .85, .9, .75, lift=2), 1, 0), (take('thunder3', .4, 3, .6, 1.3, lift=1), .5, 0)),
                mix((take('flame2', 0, 1.1, .9, .8, lift=2), 1, 0), (take('thunder4', .4, 3, .6, 1.3, lift=1), .5, 0))], -16, .8, .06)
add('bolt', [take('thunder3', .4, 10, 1.4, 1.1, lift=2), take('thunder4', .4, 11, 1.4, 1.1, lift=2)], -16, .85, .05)
add('spawn', [mix((take('tomb', .2, 3.9, .85, 1.1, s, 1), 1, 0), (take('bones', 0, 15, .4, .8, s), .7, .4)) for s in (0, 1)], -21, .65, .08)
add('boss', [mix((take('gong', .05, 5.3, 1.7, .5, lift=1), 1, 0), (take('thunder4', .4, 3, 1.1, 1, lift=1), .5, 0))], -18, .8, .02)
add('horn', [take('gong', .05, 5.3, .5, k, lift=1) for k in (.9, 1.1)], -21, .5, .04)

if __name__ == '__main__':
    f = ROOT / 'src/sounds.js'
    s = f.read_text()
    i = s.index('window.SOUND_DATA=') + len('window.SOUND_DATA=')
    data = json.loads(s[i:s.rstrip().rstrip(';').rindex('}') + 1])
    miss = set(OUT) - set(data)
    assert not miss, miss
    data.update(OUT)
    f.write_text('// snd_build.py мен snd_voices.py жасаған, қолмен өзгертпе. Дереккөз: kenney.nl (CC0), OpenGameArt (CC0), BigSoundBank (CC0), National Park Service (қоғамдық игілік) және өз синтезіміз.\n'
                 '// g — күші, r — биіктік шашырауы, b — mp3 нұсқалары (base64)\n' + 'window.SOUND_DATA=' + json.dumps(data, separators=(',', ':')) + ';\n')
    print('ауысты', len(OUT), 'дауыс,', sum(len(v['b']) for v in OUT.values()), 'жазба,', sum(len(b) for v in OUT.values() for b in v['b']) // 1024, 'KB; файл', f.stat().st_size // 1024, 'KB')
