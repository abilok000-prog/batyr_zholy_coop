# Батыр жолы 3D — ЕНТ ойыны

Үшінші жақтан көрінетін 3D экшен-ойын: дала жолымен жүріп, жауларды қылышпен және сиқырмен жеңіп, пән сұрақтарына жауап беріп боссты құлатасыз. 4 ойыншыға дейін бірге ойнауға болады. Сұрақтар — үлгі ретінде құрастырылған, ЕНТ-нің ресми базасы емес.

## Іске қосу
```
npm install
npm start        # http://localhost:8080
```
Бірге ойнамайтын болсаңыз, `game.html` файлын браузерде ашсаңыз жеткілікті.

## Құрылымы
| Қалта / файл | Не бар |
|---|---|
| `game.html` | дайын ойын (бір файл) |
| `server.js` | бірге ойнауға арналған WebSocket сервері |
| `source/` | бастапқы код, тесттер, Blender скрипттері |
| `archive/` | ерте 2D нұсқалар |

## Қайта жинау
```
cd source
npm install
python3 build.py      # source/game.html шығады
cp game.html ../game.html
```

### Сабақ режимі
Оқу сайтына арналған нұсқа: ұл не қыз кейіпкер, конспект → 3D практика → қателерді талдау, әр сабақ үшін белгінің бір бөлігі.
```
python3 build.py edu                                      # source/lesson.html шығады
NODE_PATH=$(npm root -g) node lesson_test.cjs             # бот 5 сабақты екі рет өтеді
node site3d/scene/build.mjs                               # беттегі 3D кейіпкер мен медаль: site3d/zhol3d.js, .mjs
python3 site3d/model/kids.py                              # модельді қайта жасау (pip install bpy pillow numpy)
```

## Интернетке шығару (Render, тегін)
Web Service → Public Git Repository → осы репоның сілтемесі. Build: `npm ci --omit=dev`, Start: `node server.js`, Health check: `/health`.

## Ресурстар
3D модельдер мен анимациялар: Quaternius, KayKit; соққы мен заттардың дыбыстары: Kenney (барлығы CC0).

Жалмауыздардың, жаулардың және батырдың дауыстары — нағыз жазбалар (`source/snd_voices.py` ішінде әрқайсысының сілтемесі бар): BigSoundBank, Joseph Sardin (CC0); OpenGameArt (CC0); National Park Service, Йеллоустон мен Эверглейдс саябақтары (қоғамдық игілік).
