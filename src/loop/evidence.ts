/** What a photograph can prove. Five marks in every shift: three are seen by the eyes, two only by the camera. No three.js, no DOM: where they are is marks.ts. */
import {marksOf,shiftOf,type Photo} from './photos';

export type Mark={id:string;/** only the camera sees it */hidden:boolean;/** what he writes under the print, by pencil */line:string};
export type Case={title:string;marks:readonly Mark[];story:readonly string[]};
export const CASES:Readonly<Record<number,Case>>={
  1:{title:'Эхо',marks:[
    {id:'soles',hidden:false,line:'Мокрые следы у двери. Носками к выходу. Размер мой.'},
    {id:'roll',hidden:false,line:'Десять подписей в табеле. Дни разные, рука одна.'},
    {id:'glass',hidden:false,line:'Ладонь на окне столовой. Снаружи. Между стеклом и решёткой.'},
    {id:'shape',hidden:true,line:'Тёплое пятно на стене. Мой рост, мой рюкзак.'},
    {id:'palm',hidden:true,line:'Дверь ещё помнит руку. Её толкали за минуту до меня.'},
  ],story:[
    'Проход № 1. Записан 3 декабря в 03:12. Шаг, рост и голос сняты полностью. Лицо не прочиталось.',
    'Лента кончилась, а запись нет. Она ходит по коридору и повторяет, что услышит, на секунду позже. Своего у неё ничего нет.',
    'Проверить просто: остановиться. Она сделает лишний шаг.',
    'В графе «Чей проход» пусто. Карандашом приписано: «Спросить у того, кто это читает».',
  ]},
};
export const MARKS=Object.fromEntries(Object.values(CASES).flatMap(c=>c.marks.map(m=>[m.id,m]))) as Readonly<Record<string,Mark>>;
/** the case of this shift as far as he has it; the print that proves each mark is the first one taken of it */
export function caseOf(gate:number,photos:readonly Photo[]){
  const c=CASES[shiftOf(gate)];if(!c)return undefined;const have=marksOf(photos),found=c.marks.filter(m=>have.has(m.id)).map(m=>({mark:m,photo:photos.find(p=>p.tag==='mark:'+m.id)!})).sort((a,b)=>a.photo.n-b.photo.n);
  return{...c,n:shiftOf(gate),found,whole:found.length===c.marks.length};
}
