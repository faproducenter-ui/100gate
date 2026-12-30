/** The orders: what the paper of every gate says, what the loudspeaker says, and by which two ways at least a frightened player saves himself. No three.js, no DOM. */
export type Line={/** what has to be done for the stamp */id:string;text:string;/** the thing the game winks at when he stands about: a spot */at:string};
export type Order={/** a scene of its own: neither the ghost nor the thin one comes */star?:boolean;lines:readonly Line[];say:{voice:string;text:string};/** the man on the telephone, when he has stood about for long */call:{voice:string;text:string};rescue:readonly [string,string,...string[]]};

/** what is meant by the names of the rooms is written on their doors with the same words */
export const PLACES={guard:'ДЕЖУРКА',canteen:'СТОЛОВАЯ',workshop:'МАСТЕРСКАЯ',switch:'ЩИТОВАЯ'} as const;
export const ORDERS:Readonly<Record<number,Order>>={
  2:{lines:[{id:'lamps',text:'Включить свет в коридоре',at:'hallSwitch'},{id:'walk',text:'Дойти до ворот',at:'gateB'},{id:'gate',text:'Открыть, держать E',at:'gateB'}],
    say:{voice:'v_pa_g2',text:'Ворота два. Дойдите до конца коридора.'},call:{voice:'v_hint_2',text:'Щиток на стене, у коридора. Подними рычаг… и иди по жёлтой линии.'},
    rescue:['вернуться к щитку: у него светло','постоять и отдышаться (V)','включить лампу камеры']},
  3:{lines:[{id:'cabinet',text:'Ключница в дежурке',at:'keyBox'},{id:'key',text:'Ключ № 3 в столовой',at:'key3'},{id:'gate',text:'Ворота. Открыть ключом',at:'gateB'}],
    say:{voice:'v_pa_g3',text:'Ворота три. Ключ в столовой.'},call:{voice:'v_hint_3',text:'Ключ в столовой. Иди по синей линии. Она не врёт… пока.'},
    rescue:['отдышаться в столовой (V): свет вернётся','не останавливаться и дойти до ворот','сесть в тёмной комнате и задержать дыхание (V)']},
};
/** before the first order there is no paper: the way is shown by what he sees, and this line repeats it */
export const GOALS:Readonly<Record<string,string>>={
  light:'Дойти до света в окне',note:'Прочитать записку над полкой',car:'Взять аккумулятор из машины на площади',carry:'Отнести аккумулятор к звонку у двери',wire:'Надеть две клеммы',ring:'Держать звонок',enter:'Войти в институт',
  order:'Взять наряд в шлюзе',end:'Ворота 4',
};
export const LAST=3;
