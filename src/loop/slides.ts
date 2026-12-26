/** The story before the menu. Pictures are taken from the game (scripts/loop/slides.mjs, slides.py): s1.webp is the slide, s1h.webp what is hidden in it and where it lies, in percent of the picture. */
export type Slide={title:string;text:string;at:readonly [number,number,number,number];/** the second time the light comes, it is not there any more */once?:boolean};
export const SLIDES:readonly Slide[]=[
  {title:'ЗАРНИЦА',text:'Город закрыли в декабре 1987 года. На картах его нет. Автобусы сюда не ходят.',at:[45.94,68.70,3.80,23.61],once:true},
  {title:'ВОРОТА',text:'Институт «Горизонт» научил Ворота записывать человека целиком: шаги, голос, привычки.',at:[52.97,65.74,5.00,6.67]},
  {title:'СМЕНА НЕ ОКОНЧЕНА',text:'Девять записей оборвались. Эти люди до сих пор на своих местах.',at:[34.74,48.52,7.19,23.24]},
  {title:'ПОСЫЛКА',text:'Тебе прислали кассеты без имени отправителя. Ты приехал узнать, кто их записал.',at:[41.61,19.07,21.35,22.13]},
  {title:'СТО ВОРОТ',text:'Сто ворот, десять хозяев. У каждого своё правило. Поймёшь правило, пройдёшь.',at:[40.21,42.50,4.90,28.89]},
  {title:'ПОМНИ',text:'Камера видит то, чего не видишь ты. Телефон чует то, чего не видит камера. Услышишь свои шаги, остановись.',at:[75.73,46.94,12.81,17.96]},
];
