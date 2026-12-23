/** The language of the interface. Every text is written in Russian in the code; `tr` gives its English twin (en.ts) when the player's
 * language is not one of those that read Russian. Lettering inside the world (doors, boards, tapes) stays as it is: the place is what it is. */
import {EN,PATTERNS} from './en';
export type Lang='ru'|'en';
const RUSSIAN=['ru','be','kk','uk','uz','ky','tg','hy','az','ka','tk','mo','ab','os'];
export const pickLang=(code:string|undefined|null):Lang=>!code||RUSSIAN.includes(code.toLowerCase().slice(0,2))?'ru':'en';
let lang:Lang='ru';
export const getLang=()=>lang;
export function setLang(l:Lang){lang=l;if(typeof document!=='undefined')document.documentElement.lang=l;}
export function tr(s:string):string{
  if(lang==='ru'||!s)return s;
  const e=EN[s];if(e!==undefined)return e;
  for(const [re,f] of PATTERNS){const m=re.exec(s);if(m)return f(...m.slice(1));}
  return s;
}
