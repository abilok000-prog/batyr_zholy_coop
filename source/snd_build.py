#!/usr/bin/env python3
# Дыбыстарды жинау: Kenney (CC0) файлдары мен numpy синтезі -> mono mp3 -> src/sounds.js
# Іске қосу: python3 -I snd_build.py
import base64, json, pathlib, subprocess
import numpy as np
from scipy.signal import butter, sosfilt

SR = 32000
ROOT = pathlib.Path(__file__).resolve().parent
Q = pathlib.Path('/home/user/q')
IMP = Q / 'snd/kenney_impact-sounds/Audio'
UIS = Q / 'snd/kenney_interface-sounds/Audio'
DIG = Q / 'snd/kenney_digital-audio/Audio'
RPG = Q / 'kenney-rpg-audio-for-godot/addons/kenney rpg audio'
rng = np.random.default_rng(7)


def load(path, rate=1.0):
    """файлды оқу; rate<1 — төмен әрі ұзын"""
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(path), '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'],
                         check=True, capture_output=True).stdout
    x = np.frombuffer(raw, np.float32).astype(np.float64)
    x = x / (np.abs(x).max() or 1)
    loud = np.nonzero(np.abs(x) > .012)[0]
    x = x[max(0, loud[0] - 32): loud[-1] + 1]
    if rate != 1:
        x = np.interp(np.arange(0, len(x) - 1, rate), np.arange(len(x)), x)
    return x


def imp(n, rate=1.0): return load(IMP / (n + '.ogg'), rate)
def rpg(n, rate=1.0): return load(RPG / (n + '.ogg'), rate)
def uis(n, rate=1.0): return load(UIS / (n + '.ogg'), rate)
def dig(n, rate=1.0): return load(DIG / (n + '.ogg'), rate)


def mix(*parts):
    """(сигнал, күш, кешігу сек)"""
    n = max(int(at * SR) + len(x) for x, g, at in parts)
    out = np.zeros(n)
    for x, g, at in parts:
        i = int(at * SR)
        out[i:i + len(x)] += x * g
    return out


def filt(x, kind, f, order=2):
    return sosfilt(butter(order, f, kind, fs=SR, output='sos'), x)


def t_(dur): return np.arange(int(dur * SR)) / SR


def env(dur, attack, decay):
    t = t_(dur)
    return np.minimum(1, t / attack) * np.exp(-np.maximum(0, t - attack) / decay)


def unit(x): return x / (np.abs(x).max() or 1)
def noise(dur): return rng.uniform(-1, 1, int(dur * SR))


def sweep(dur, f0, f1, width=.6):
    """жолағы жылжитын шу: ысқырық, жел"""
    x = noise(dur)
    n = len(x)
    out = np.zeros(n)
    hop = 256
    zi = None
    for i in range(0, n, hop):
        f = f0 * (f1 / f0) ** (i / n)
        sos = butter(2, [f * (1 - width / 2), min(f * (1 + width / 2), SR * .46)], 'bandpass', fs=SR, output='sos')
        if zi is None:
            zi = np.zeros((sos.shape[0], 2))
        out[i:i + hop], zi = sosfilt(sos, x[i:i + hop], zi=zi)
    return unit(out)


def tone(dur, f0, f1, shape='sine'):
    t = t_(dur)
    ph = 2 * np.pi * np.cumsum(f0 * (f1 / f0) ** (t / dur)) / SR
    if shape == 'saw':
        return 2 * ((ph / (2 * np.pi)) % 1) - 1
    return np.sin(ph)


def roar(dur, f0, seed):
    """айбарлы ырыл: дірілді ара тісті үн + формант + шу"""
    r = np.random.default_rng(seed)
    t = t_(dur)
    jitter = filt(r.uniform(-1, 1, len(t)), 'lowpass', 25)
    f = f0 * (1 + .35 * np.sin(np.pi * t / dur) - .25 * t / dur + jitter * 1.6)
    ph = np.cumsum(f) / SR
    v = (2 * (ph % 1) - 1) + .5 * (2 * ((ph * 1.51) % 1) - 1) + r.uniform(-1, 1, len(t)) * .7
    v = v * (1 + .6 * np.sin(2 * np.pi * np.cumsum(27 + jitter * 60) / SR))
    y = filt(v, 'bandpass', [220, 700]) * 1.0 + filt(v, 'bandpass', [800, 1500]) * .55 + filt(v, 'lowpass', 180) * .8
    y = np.tanh(unit(y) * 2.6)
    a = np.minimum(1, t / .09) * np.minimum(1, (dur - t) / (dur * .45))
    return unit(y * a)


def crackle(dur, rate):
    x = np.zeros(int(dur * SR))
    idx = rng.integers(0, len(x) - 200, int(dur * rate))
    for i in idx:
        x[i:i + 120] += rng.uniform(-1, 1, 120) * np.exp(-np.arange(120) / 22) * rng.uniform(.3, 1)
    return unit(filt(x, 'highpass', 900))


def master(x, rms_db, maxdur=None, fade=.02):
    """ұзындығын кесу, ең қатты 50 мс бойынша деңгейлеу, шыңды -2 dB-ге дейін жұмсарту"""
    if maxdur:
        x = x[:int(maxdur * SR)]
    x = filt(x, 'highpass', 35)
    n = min(len(x), int(.05 * SR))
    peak_rms = np.sqrt(np.convolve(x * x, np.ones(n) / n, 'valid').max())
    x = x * (10 ** (rms_db / 20) / peak_rms)
    ceil, knee = 10 ** (-2.5 / 20), .5
    a = np.abs(x)
    over = a > knee
    x[over] = np.sign(x[over]) * (knee + (ceil - knee) * np.tanh((a[over] - knee) / (ceil - knee)))
    f = min(len(x), int(fade * SR))
    x[-f:] *= np.linspace(1, 0, f)
    x[:32] *= np.linspace(0, 1, 32)
    return x


def mp3(x):
    out = subprocess.run(['ffmpeg', '-v', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-',
                          '-c:a', 'libmp3lame', '-b:a', '56k', '-id3v2_version', '0', '-f', 'mp3', '-'],
                         input=x.astype(np.float32).tobytes(), check=True, capture_output=True).stdout
    return base64.b64encode(out).decode()


# атауы: (нұсқалар, rms dB, макс ұзындық, ойнату күші g, биіктік шашырауы r)
S = {}


def add(name, clips, rms=-14, maxdur=None, g=.8, r=.06, fade=.03):
    S[name] = {'g': g, 'r': r, 'b': [mp3(master(c, rms, maxdur, fade)) for c in clips]}


i3 = lambda i: f'_{i:03d}'
# қадам, қозғалыс
add('step', [imp('footstep_grass' + i3(i)) for i in range(5)], -17, .22, .3, .1)
add('jump', [mix((rpg('cloth_1'), .8, 0), (sweep(.18, 300, 1100) * env(.18, .05, .07), .5, 0)),
             mix((rpg('cloth_2'), .8, 0), (sweep(.18, 350, 1300) * env(.18, .05, .07), .5, 0))], -17, .3, .5)
add('land', [mix((imp('impactSoft_medium' + i3(i)), .8, 0), (imp('footstep_grass' + i3(i)), .6, 0)) for i in range(3)], -15, .3, .6)
add('dash', [mix((rpg(f'cloth_{i}'), .6, 0), (sweep(.3, 500, 2600) * env(.3, .1, .09), .9, 0)) for i in (1, 3)], -15, .32, .6)
# қылыш
for k, (src, rate, f0, f1, dur) in enumerate([('knife_slice', 1.0, 1200, 4200, .22), ('knife_slice_2', .92, 3800, 1100, .24),
                                              ('draw_knife_3', .8, 700, 3400, .32)], 1):
    add(f'swing{k}', [mix((sweep(dur, f0, f1) * env(dur, dur * .4, dur * .2), 1, 0), (rpg(src, rate * v), .45, .02)) for v in (1, 1.07)],
        -15, dur + .1, .6)
add('slash', [mix((sweep(.2, a, b) * env(.2, .07, .05), .9, 0), (rpg(n, p), .7, .01))
              for n, p, a, b in [('knife_slice', 1.1, 4500, 1200), ('knife_slice_2', 1.0, 3800, 900), ('knife_slice', .9, 1500, 5000)]],
    -15, .34, .65)
# соққы тиюі
add('hit', [mix((imp('impactPunch_medium' + i3(i)), 1, 0), (imp('impactMetal_light' + i3(i)), .25, 0)) for i in range(4)], -12, .28, .7, .08)
add('hitflesh', [mix((imp('impactPunch_medium' + i3(i)), 1, 0), (imp('impactSoft_medium' + i3(i), .9), .5, 0)) for i in range(1, 5)], -12, .28, .75, .08)
add('hitbone', [mix((imp('impactWood_medium' + i3(i), 1.5), 1, 0), (imp('impactPlank_medium' + i3(i), 1.3), .5, .012)) for i in range(4)], -13, .22, .7, .1)
add('hitmetal', [imp('impactMetal_medium' + i3(i)) for i in range(4)], -14, .35, .65, .07)
add('shield', [mix((imp('impactPlate_heavy' + i3(i)), .7, 0), (imp('impactBell_heavy' + i3(i), 1.6), .6, 0)) for i in range(3)], -14, .5, .65, .04, .15)
add('break', [mix((imp('impactGlass_heavy' + i3(i)), 1, 0), (imp('impactGlass_medium' + i3(i), .85), .7, .05),
                  (imp('impactPlate_heavy' + i3(i), .8), .6, 0), (imp('impactGlass_light' + i3(i), 1.2), .5, .14)) for i in range(2)], -12, .6, .85, .05, .12)
add('wood', [mix((imp('impactWood_heavy' + i3(i)), 1, 0), (imp('impactPlank_medium' + i3(i)), .5, .03)) for i in range(3)], -13, .35, .75, .08)
add('rock', [mix((imp('impactMining' + i3(i), .8), 1, 0), (imp('impactSoft_heavy' + i3(i), .7), .7, 0),
                 (filt(noise(.4), 'lowpass', 500) * env(.4, .01, .1), 1.2, .02)) for i in range(3)], -12, .6, .8, .08, .15)
add('stomp', [mix((imp('impactSoft_heavy' + i3(i), .65), 1, 0), (tone(.4, 110, 38) * env(.4, .005, .12), .9, 0),
                  (imp('impactMining' + i3(i), .7), .35, 0)) for i in range(3)], -12, .5, .8, .08, .12)
add('hurt', [mix((imp('impactPunch_heavy' + i3(i), .85), 1, 0), (tone(.25, 230, 80, 'saw') * env(.25, .01, .08), .18, 0)) for i in range(3)],
    -12, .4, .85, .06)
# сиқыр
chime = lambda notes, step, dur: mix(*[((tone(dur, f, f) + .3 * tone(dur, f * 2.01, f * 2.01)) * env(dur, .008, dur * .3), 1, i * step)
                                       for i, f in enumerate(notes)])
add('magic', [mix((dig(n, p), .25, 0), (sweep(.45, 900, 4200, .5) * env(.45, .2, .12), .6, 0), (chime([660, 990, 1320], .05, .3), .25, 0))
              for n, p in [('phaserUp3', .8), ('phaserUp5', .75)]], -16, .5, .6, .05, .1)
add('fire', [mix((sweep(.65, 350, 1400, 1.2) * env(.65, .12, .2), 1, 0), (filt(noise(.65), 'lowpass', 400) * env(.65, .1, .22), 1.4, 0),
                 (crackle(.65, 70) * env(.65, .05, .3), .45, 0)) for _ in range(2)], -14, .65, .75, .06, .15)
add('fireHit', [mix((filt(noise(.8), 'lowpass', 900) * env(.8, .004, .17), 1.4, 0), (imp('impactSoft_heavy' + i3(i), .6), .8, 0),
                    (tone(.5, 120, 40) * env(.5, .004, .14), .8, 0), (crackle(.8, 90) * env(.8, .02, .28), .5, .05)) for i in range(2)],
    -11, .8, .85, .06, .2)
add('heal', [mix((chime([523, 659, 784, 1047, 1319], .08, .6), .6, 0), (uis('glass_002', .8), .25, 0),
                 (sweep(.8, 2000, 5000, .3) * env(.8, .3, .2), .12, 0))], -17, .9, .7, .02, .25)


def thunder():
    rumble = unit(filt(noise(1.3), 'lowpass', 220, 4)) * env(1.3, .03, .42) * (1 + .5 * np.sin(2 * np.pi * 9 * t_(1.3)))
    crack = filt(noise(.25), 'highpass', 1500) * env(.25, .002, .045)
    return mix((crack, .9, 0), (dig('zap1', .6), .35, 0), (rumble, 1.1, .02), (imp('impactMining_000', .55), .6, 0))


add('bolt', [thunder(), thunder()], -11, 1.3, .9, .05, .35)


def gust(dur, seed):
    a = sweep(dur, 250, 900, .9)
    b = sweep(dur, 900, 350, .7)
    t = t_(dur)
    return (a + .7 * b) * np.sin(np.pi * t / dur) ** 1.3 * (1 + .35 * np.sin(2 * np.pi * (7 + seed) * t))


add('wind', [gust(1.2, 0), gust(1.2, 2)], -15, 1.2, .8, .05, .2)
add('roar', [mix((roar(1.5, 85, 1), 1, 0), (imp('impactMining_002', .4), .3, 0)),
             mix((roar(1.3, 105, 2), 1, 0), (rpg('creak_1', .5), .2, .1))], -11, 1.5, .9, .05, .2)
add('boss', [mix((imp('impactBell_heavy_000', .45), .9, 0), (roar(1.4, 62, 3), .8, .12), (tone(.8, 70, 34) * env(.8, .01, .25), .9, 0))],
    -12, 1.6, .85, .02, .4)
add('spawn', [mix((rpg(f'creak_{i}', .55), .5, 0), (filt(noise(.7), 'lowpass', 300) * env(.7, .25, .2), 1.3, 0),
                  (sweep(.7, 200, 900) * env(.7, .4, .12), .5, 0), (imp('impactMining' + i3(i), .6), .4, .25)) for i in (1, 2)],
    -15, .9, .65, .08, .2)
# заттар, мәзір
add('orb', [mix((chime([f, f * 1.5], .045, .16), 1, 0)) for f in (880, 988, 1175)], -19, .22, .45, .03)
add('pickup', [mix((rpg(n), .5, 0), (chime([880, 1320], .07, .2), .5, 0)) for n in ('handle_coins', 'handle_coins_2')], -16, .45, .6, .03, .08)
add('scroll', [mix((rpg(f'book_flip_{i}'), .9, 0), (chime([660, 880, 1320], .07, .25), .35, .04)) for i in (1, 2, 3)], -16, .55, .65, .02, .1)
add('click', [uis('click_001'), uis('click_003')], -19, .09, .55, .03, .01)
add('wrong', [mix((uis('error_004', .8), 1, 0), (uis('error_004', .6), .8, .15))], -16, .55, .6, 0, .08)
add('win', [mix((chime([523, 659, 784], .13, .35), .8, 0), (chime([1047, 1319, 1568], .012, .9), .5, .4),
                (imp('impactBell_heavy_001', 1.05), .3, .4))], -15, 1.5, .8, 0, .4)

# ---------- дауыстар: OpenGameArt "RPG Sound Pack" т.б., CC0 (zuujis-cc0 айнасы) ----------
OGA = Q / 'oga12/r'
NPC = OGA / 'rpg-sound-pack/rpg_sound_pack/RPG Sound Pack/NPC'


def npc(d, n, rate=1.0): return load(NPC / d / (n + '.wav'), rate)
beast = lambda i, r=1.0: npc('gutteral beast', f'mnstr{i}', r)
giant = lambda i, r=1.0: npc('giant', f'giant{i}', r)
ogre = lambda i, r=1.0: npc('ogre', f'ogre{i}', r)
shade = lambda i, r=1.0: npc('shade', f'shade{i}', r)
man = lambda i, r=1.0: load(OGA / f'15-vocal-male-strainhurtpainjump-sounds/slightscreams/slightscream-{i:02d}.flac', r)
growl = lambda r=1.0: load(OGA / 'growl/growl_0.flac', r)
shriek = lambda r=1.0: load(OGA / 'girly-scream/wscream_2_0.wav', r)


def big(x, wet=.3, tail=.7, drive=1.6, low=0.0):
    """үлкен мақұлық: төменгі қабат, қанықтыру, дала жаңғырығы"""
    x = unit(x)
    if low:
        y = np.interp(np.arange(0, len(x) - 1, .5), np.arange(len(x)), x)
        x = mix((x, 1, 0), (filt(y, 'lowpass', 900), low, 0))
    x = np.tanh(unit(x) * drive)
    n = int(tail * SR)
    ir = np.random.default_rng(5).normal(0, 1, n) * np.exp(-np.arange(n) / (tail * .22 * SR))
    ir = filt(ir, 'lowpass', 2600)
    ir /= np.sqrt((ir ** 2).sum())
    from scipy.signal import fftconvolve
    w = fftconvolve(x, ir)
    out = w * wet
    out[:len(x)] += x
    return unit(out)


def voice(i, roar_, atk, hurt, idle, die):
    add(f'b{i}roar', roar_, -10, 2.3, 1, .03, .35)
    add(f'b{i}atk', atk, -12, 1.1, .85, .07, .12)
    add(f'b{i}hurt', hurt, -12, 1.0, .85, .07, .12)
    add(f'b{i}idle', idle, -16, 1.6, .7, .06, .25)
    add(f'b{i}die', die, -10, 3.0, 1, .02, .6)


# Жезтырнақ: ащы шыңғырық, астында аң ырылы
voice(0, [big(mix((shriek(.8), 1, 0), (shade(8, 1.1), .7, .05), (beast(14, .9), .6, 0)), .35, .9)],
      [big(mix((shade(a, 1.25), 1, 0), (beast(b, 1.15), .55, 0)), .15, .5) for a, b in ((1, 3), (3, 9), (5, 7))],
      [big(mix((shriek(1.05), .8, 0), (beast(12, 1.1), .6, 0)), .2, .5), big(shade(14, 1.2), .2, .5), big(shade(15, 1.15), .2, .5)],
      [big(shade(10, 1.1), .25, .6), big(beast(11, 1.2), .25, .6)],
      [big(mix((shriek(.62), 1, 0), (shade(9, .8), .8, .25), (beast(14, .62), .7, .5)), .5, 1.4)])
# Мыстан: қарлыққан елес дауыс
voice(1, [big(mix((shade(9, .95), 1, 0), (shade(7, .8), .7, .1)), .45, 1.1)],
      [big(shade(k, .95), .25, .6) for k in (2, 4, 6)],
      [big(shade(14, .95), .25, .6), big(shade(3, .9), .25, .6)],
      [big(shade(11, .9), .35, .8), big(shade(13, .9), .35, .8)],
      [big(mix((shade(12, .75), 1, 0), (shade(8, .7), .8, .4)), .55, 1.6)])
# Шойынқұлақ: темір кеуделі өгіз дауыс
voice(2, [big(mix((ogre(3, .62), 1, 0), (giant(2, .8), .8, .08), (growl(.8), .4, 0)), .35, 1.0, 2.2, .3)],
      [big(ogre(k, .82), .2, .5, 2.0, .3) for k in (1, 2, 5)],
      [big(ogre(4, .85), .2, .5, 1.8), big(giant(3, .9), .2, .5, 1.8)],
      [big(ogre(3, .75), .25, .6, 1.6), big(ogre(4, .7), .25, .6, 1.6)],
      [big(mix((ogre(4, .5), 1, 0), (giant(2, .55), .9, .35), (growl(.6), .4, .2)), .45, 1.4, 2.0, .3)])
# Дәу: алып, баяу, жуан
voice(3, [big(mix((giant(2, .58), 1, 0), (giant(5, .62), .7, .15), (beast(5, .5), .5, 0)), .4, 1.2, 2.2, .4)],
      [big(giant(k, .7), .22, .6, 1.9, .35) for k in (1, 4, 5)],
      [big(giant(3, .7), .22, .6, 1.8, .2), big(giant(1, .62), .22, .6, 1.8, .2)],
      [big(giant(2, .7), .3, .7, 1.6), big(giant(5, .6), .3, .7, 1.6)],
      [big(mix((giant(2, .45), 1, 0), (giant(4, .45), .8, .7), (beast(5, .42), .5, .2)), .5, 1.6, 2.0, .4)])
# Айдаһар: бірнеше тамақтан шыққан ырыл
voice(4, [big(mix((growl(.62), 1, 0), (beast(14, .5), .9, .05), (beast(5, .55), .7, .3), (beast(9, .6), .5, .12)), .45, 1.4, 2.4, .5)],
      [big(mix((beast(a, .6), 1, 0), (beast(b, .75), .6, .06)), .28, .7, 2.0, .35) for a, b in ((4, 1), (6, 10), (11, 7))],
      [big(mix((beast(13, .65), 1, 0), (beast(2, .8), .6, .04)), .28, .7, 1.8), big(mix((beast(3, .6), 1, 0), (beast(12, .7), .6, .05)), .28, .7, 1.8)],
      [big(growl(.8), .35, .9, 1.8, .3), big(beast(5, .6), .35, .9, 1.8, .3)],
      [big(mix((growl(.45), 1, 0), (beast(14, .4), .9, .1), (beast(9, .45), .7, .8), (beast(4, .4), .7, 1.4)), .55, 1.8, 2.2, .5)])
# жаулар: қысқа ырыл, айқай
add('mobatk', [beast(k, .95) for k in (1, 8, 15)] + [npc('misc', 'wolfman', .95)], -15, .6, .6, .1, .08)
add('mobhurt', [beast(k, 1.05) for k in (2, 3, 12)], -16, .4, .5, .1, .08)
add('mobdie', [big(beast(k, .85), .2, .5) for k in (4, 9, 7)], -14, 1.1, .7, .09, .2)
# батыр
add('heroatk', [man(k, .84) for k in (1, 3, 6, 8, 11)], -17, .45, .5, .06, .06)
add('herohurt', [man(k, .82) for k in (4, 9, 10)], -14, .6, .75, .05, .08)
add('herodie', [big(man(15, .72), .3, .8, 1.3), big(man(5, .72), .3, .8, 1.3)], -13, 1.4, .85, .03, .3)
# жалмауыз құлағанда: ауыр гүрсіл, жер дірілі, тас шашырауы. Сыңғыр жоқ
add('bossfall', [mix((tone(1.5, 95, 26) * env(1.5, .004, .38), 1.3, 0), (imp('impactMining_001', .38), 1, 0), (imp('impactSoft_heavy_002', .45), 1, .02),
                     (filt(noise(2.2), 'lowpass', 260, 4) * env(2.2, .05, .6), 2.2, .03), (imp('impactWood_heavy_001', .5), .5, .28),
                     (imp('impactMining_003', .6), .5, .42), (imp('impactMining_000', .7), .35, .66))], -9, 2.6, 1, .02, .6)

# ---------- пән қарулары: бәрі Kenney (CC0) + өз синтезіміз ----------
add('shot', [mix((filt(noise(.1), 'highpass', 900) * env(.1, .001, .016), 1, 0), (tone(.12, 420, 70) * env(.12, .001, .03), .9, 0),
                 (imp('impactMetal_light' + i3(i), 1.5), .4, .008), (dig('laser' + str(i + 4), 1.7)[:int(.09 * SR)], .16, 0)) for i in range(3)], -16, .15, .5, .06)
add('zap', [mix((dig(n, p), .5, 0), (filt(noise(.3), 'highpass', 2200) * env(.3, .002, .07) * (np.sin(2 * np.pi * 61 * t_(.3)) > -.2), .8, 0),
                (crackle(.3, 160) * env(.3, .01, .12), .7, .02)) for n, p in [('zap1', .9), ('zap2', .8)]], -15, .34, .6, .08)
add('flask', [mix((imp('impactGlass_light' + i3(i), .95), 1, 0), (imp('impactGlass_medium' + i3(i), 1.2), .5, .02),
                  (filt(noise(.5), 'bandpass', [300, 1400]) * env(.5, .02, .16) * (1 + .7 * np.sin(2 * np.pi * 17 * t_(.5))), .8, .05)) for i in range(2)], -14, .55, .7, .07, .1)
add('vine', [mix((rpg(f'creak_{i}', 1.9), .5, 0), (rpg(f'cloth_{i}', .9), .8, 0), (crackle(.4, 80) * env(.4, .03, .14), .6, .03),
                 (imp('impactPlank_medium' + i3(i), .8), .5, .05)) for i in (1, 2)], -15, .5, .7, .08, .1)
add('blade', [sweep(.5, 700, 2100, .5) * env(.5, .12, .2) * (1 + .8 * np.sin(2 * np.pi * 21 * t_(.5)))], -16, .5, .55, .05, .1)
add('star', [mix((sweep(.2, 2500, 6500, .6) * env(.2, .03, .06), .8, 0), (chime([f, f * 1.34], .03, .16), .4, 0)) for f in (1760, 1980)], -18, .24, .5, .05)
add('ink', [mix((rpg(f'book_flip_{i}', .8), .8, 0), (sweep(.35, 350, 1500, .8) * env(.35, .07, .1), .9, 0)) for i in (1, 3)], -15, .4, .6, .07, .08)


def horn(f, seed):
    """дауыс зорайтқыш: "эй" деген қысқа айқай, тар жолақты күшейткіш арқылы"""
    r = np.random.default_rng(seed)
    t = t_(.42)
    ph = np.cumsum(f * (1 + .1 * np.sin(np.pi * t / .42) + .012 * np.sin(2 * np.pi * 6 * t))) / SR
    v = 2 * (ph % 1) - 1 + r.uniform(-1, 1, len(t)) * .12
    k = np.minimum(1, t / .16)
    y = (filt(v, 'bandpass', [480, 760]) * (1 - .5 * k) + filt(v, 'bandpass', [1500, 2000]) * .8 + filt(v, 'bandpass', [2100, 2700]) * (.3 + .6 * k))
    return np.tanh(unit(y) * 3.2) * np.minimum(1, t / .015) * np.minimum(1, (.42 - t) / .14)


add('horn', [horn(196, 1), horn(233, 2)], -15, .44, .55, .04, .08)
add('gavel', [mix((imp('impactWood_heavy' + i3(i), .7), 1, 0), (tone(.6, 95, 32) * env(.6, .004, .17), 1, 0), (imp('impactMining' + i3(i), .55), .7, .01),
                  (imp('impactBell_heavy_002', .7), .16, 0)) for i in range(2)], -11, .7, .9, .05, .2)

data = 'window.SOUND_DATA=' + json.dumps(S, separators=(',', ':')) + ';\n'
(ROOT / 'src/sounds.js').write_text(
    '// snd_build.py жасаған, қолмен өзгертпе. Дереккөз: kenney.nl (CC0), OpenGameArt RPG Sound Pack (CC0) және өз синтезіміз.\n'
    '// g — күші, r — биіктік шашырауы, b — mp3 нұсқалары (base64)\n' + data)
total = sum(len(b) for s in S.values() for b in s['b'])
print('names', len(S), 'clips', sum(len(s['b']) for s in S.values()), 'base64 KB', total // 1024)
