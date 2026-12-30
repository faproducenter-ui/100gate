import voices from './voices.json';
/** What is said in the opening, shown as it is heard: the moments come from the mix itself (scripts/audio/trailer.py). */
const TEXT:Record<string,string>={
  v_tr_01_tape:'Если ты это смотришь… не приезжай. Я тоже не послушал.',v_tr_03_age:'Мне тридцать один. Плёнке почти сорок. И голос на ней… мой.',v_tr_04_radio:'Сверни! Илья… сейчас же сверни!',
  v_pa_01:'Внимание. Смена принята. Проходите.',v_tr_07_wake:'Сон… Это был просто сон.',v_tr_06_steps:'Следы… Мой размер.'};
const SAY=voices.say as [string,number,number][];
export const spoken=(t:number):string=>{const s=SAY.find(([,a,b])=>t>=a&&t<b+.15);return s?TEXT[s[0]]??'':'';};
