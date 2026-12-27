// Үш тіл: қазақша, орысша, ағылшынша. T('қазақша мәтін',…мәндер): кілт — қазақша түпнұсқа, аударма жоқ болса, сол қалады.
// {0} — мән; {0:бір|екі|бес} — {0} санына сай сөз формасы (орыс), {0:one|many} (ағылшын).
// Дерек кілттері (пән, сұрақ, есім) ешқашан аударылмайды: аударма тек экранға шығарғанда.
const LANG=(()=>{
  const KEY='batyr-lang-v1',LIST=['kk','ru','en'],subs=new Set(),maps={};let lang='kk';
  try{const s=localStorage.getItem(KEY);if(LIST.includes(s))lang=s}catch(_){}
  function apply(){
    document.documentElement.lang=lang;
    const l=document.getElementById('loading');if(l)l.textContent=T('Жүктелуде…');
  }
  // сұрақтың бөліктерін (мәтіні мен нұсқалары) аударатын функция; іздеу — қазақша жол бойынша
  function q(raw){
    if(lang!=='kk'&&!maps[lang]){
      const tr=lang==='ru'?BANK_RU:BANK_EN,m=maps[lang]=new Map();
      for(const s in BANK)BANK[s].forEach((r,i)=>{const a=r.split('|'),b=tr[s]?.[i]?.split('|');if(b?.length===a.length)m.set(r,new Map(a.map((x,j)=>[x,b[j]])))});
    }
    const m=maps[lang]?.get(raw);return part=>m?.get(part)??part;
  }
  return {LIST,q,apply,get:()=>lang,on(f){subs.add(f);return ()=>subs.delete(f)},
    set(v){
      if(v===lang||!LIST.includes(v))return;lang=v;
      try{localStorage.setItem(KEY,v)}catch(_){}
      apply();for(const f of subs)try{f(v)}catch(e){console.error(e)}
    }};
})();
function T(s,...args){
  const l=LANG.get(),t=l==='kk'?s:I18N[s]?.[l==='ru'?0:1]??s;
  return t.replace(/\{(\d)(?::([^}]*))?\}/g,(_,i,forms)=>{
    if(!forms)return args[i];
    const f=forms.split('|'),n=Math.abs(args[i]),a=n%10,b=n%100;
    const k=l==='ru'?(a===1&&b!==11?0:a>=2&&a<=4&&(b<12||b>14)?1:2):n===1?0:1;
    return f[Math.min(k,f.length-1)];
  });
}
