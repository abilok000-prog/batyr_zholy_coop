// themes.js: әр пәннің өз жаулары. theme — қазіргі ойынның тақырыбы (newGame басында setTheme шақырылады)
import {THREE} from './core.js';
// names: бес жалмауыз (соңғысы — ерекше пішінді ақырғы босс), hot: шабуыл мен жарық түсі, cold: оның қоюы, gore: моб сынығының екі түсі
export const THEMES={
  'Қазақстан тарихы':{key:'kaz',names:['Жезтырнақ','Мыстан кемпір','Шойынқұлақ','Жалғыз көзді дәу','Жеті басты айдаһар'],legend:true},
  'Дүниежүзі тарихы':{key:'world',names:['Анубис сақшысы','Друид бақсы','Рим гладиаторы','Минотавр','Медуза Горгона'],hot:0xffc23a,cold:0x8a5a10,gore:[0xe8d6a8,0xb08a48]},
  'Информатика':{key:'inf',names:['Қызыл баг','Троян вирусы','Темір файрвол','Бір көзді сервер','Киберядро'],hot:0x30e8ff,cold:0x0a5a9a,gore:[0x39465c,0x38e8ff]},
  'Физика':{key:'phys',names:['Жылдам импульс','Магнит бақсысы','Ауыр инерция','Гравитация дәуі','Атом әміршісі'],hot:0x6a8cff,cold:0x2a1a9a,gore:[0x8a94b0,0x6a8cff]},
  'Химия':{key:'chem',names:['Қышқыл тырнақ','Уытты алхимик','Сынап балғашы','Кристалл дәу','Молекула құбыжығы'],hot:0x9cff3a,cold:0x2a7a10,gore:[0x9adf6a,0xd8f0ff]},
  'Биология':{key:'bio',names:['Шырмауық аңшы','Саңырауқұлақ бақсы','Сүйек сақшы','Мутант дәу','Вирус патшасы'],hot:0xff5a9a,cold:0x8a1050,gore:[0x7aa84a,0xd86a8a]},
  'География':{key:'geo',names:['Құм дауылы','Мұз бақсысы','Гранит ұста','Тау дәуі','Жанартау титаны'],hot:0xff7a2a,cold:0xa02a08,gore:[0x8a7a68,0x5a4a40]},
  'Математика':{key:'math',names:['Өткір бұрыш','Белгісіз икс','Ауыр бөлшек','Шексіздік дәуі','Алып көпжақ'],hot:0xffd23a,cold:0x9a6a08,gore:[0xf2f4fa,0x4a7aff]},
  'Математикалық сауаттылық':{key:'lit',names:['Секунд аңдушы','Пайыз бақсысы','Таразы ұста','Диаграмма дәуі','Алып сағат'],hot:0xffa63a,cold:0x8a4210,gore:[0xc98f2c,0x6a4a2a]},
  'Оқу сауаттылығы':{key:'read',names:['Сия тырнақ','Ертегі бақсысы','Қате баспагер','Ұмытылған том','Тірі кітап'],hot:0xb06aff,cold:0x3a1a7a,gore:[0xf0e4c8,0x2a2440]},
  'Ағылшын тілі':{key:'eng',names:['Грамматика тыңшысы','Miss Spell','Irregular Verb','Биг-Бен дәуі','Алфавит айдаһары'],hot:0xff4a5a,cold:0x8a1020,gore:[0xf4f4f8,0x2a4a9a]},
  'Құқық негіздері':{key:'law',names:['Алаяқ','Жала бақсысы','Темір тор','Парақор дәу','Қара таразы'],hot:0xffcf5a,cold:0x7a4a10,gore:[0x4a5060,0xd8b050]}};
export let theme=THEMES['Қазақстан тарихы'];
const hooks=[],tones=new Map(),A={},B={},C=new THREE.Color();
export const onTheme=f=>hooks.push(f);
export function setTheme(subject){const t=THEMES[subject]||THEMES['Қазақстан тарихы'];if(t===theme)return;theme=t;tones.clear();for(const f of hooks)f(t)}
// шабуыл түсін тақырыпқа келтіру: реңкі ауысады, ашық-қоюлығы сақталады; ақ, сұр және қалқан көгі өзгермейді
export function tn(hex){
  if(theme.legend)return hex; let v=tones.get(hex); if(v!==undefined)return v;
  C.setHex(hex).getHSL(A); if(A.s<.35)v=hex; else{new THREE.Color(theme.hot).getHSL(B);v=C.setHSL(B.h,Math.min(1,A.s*.4+B.s*.6),A.l).getHex()}
  tones.set(hex,v); return v;
}
