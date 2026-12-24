// How every sound of the hundred gates is put together from real recordings (section 14).
// A layer: [file (a part of its name), from s, length s, {at: s, g: dB, r: speed and pitch, hp, lp: Hz, fi, fo: fades s, rev: backwards, pan}]
// Sources live outside the repository (SOUND_SRC): the Sonniss GDC bundles, OpenGameArt, the game's own bank.
const L=(f,s,d,o={})=>({f,s,d,...o});
const STEPS=(f,list,gap,o={})=>list.map(([s,d],i)=>L(f,s,d,{at:.05+i*gap,fo:.05,...o}));
const BOOT='BOOT_CONC',RUNB='015_Foley',BOLT='Barrel_Bolt',GARAGE='garagedoor',IMPACT='factory_door_vibrating',HULL='bulkhead hit',GROAN='low groan 13',SUB='submarine deformation';
/** the chalk is two short strokes: writing is made of them, never the same twice */
const chalk=(n,gap,o={})=>Array.from({length:n},(_,i)=>{const k=(i*7+3)%5,j=(i*3)%4;return L(i%2?'chalk_drawing_01':'chalk_drawing_02',.02+k*.04,.20+j*.09,{at:.05+i*gap+(k-2)*.02,g:-j*1.5-(k===2?4:0),r:.80+k*.055,fi:.01,fo:.05,...o});});
const crumbs=(at,g=-20)=>L('stones small multiple',1.75,.5,{at,g,r:1.5,hp:1800,fo:.3});
export const RECIPES={
 s_gate_open:{title:'Ворота открываются',where:'Каждые ворота',len:5.2,echo:'hall',v:[
  ['Засов, мотор, скрежет петель',[L('Lock03_',3.89,.37,{r:.8}),L(BOLT,0,1.4,{at:.35,r:.72,g:-3}),L(GARAGE,1,3.6,{at:1.25,g:-2,lp:3200,fi:.2,fo:.5}),L('Metal_Door_Squeak',.21,2.65,{at:1.5,r:.62,g:-9,fo:.6}),L(HULL,.1,2,{at:4.05,g:-7,r:.9,fo:1})]],
  ['Глухая и очень тяжёлая',[L('Latchlocker_steel',.4,.5,{r:.55}),L(GROAN,.11,5,{at:.7,g:-4,r:1.05,fi:.1,fo:.8}),L('MetalPipe_Scraping',3.97,3.6,{at:1.0,g:-13,r:.8,lp:4000,fi:.3,fo:.8}),L(IMPACT,0,2,{at:4.0,g:-5,r:.8,fo:1})]],
  ['Скрипучая, ржавая',[L('Lock04_',6.03,1.2,{r:.8}),L('BasementDoor_04',2.03,2.48,{at:1.0,r:.66,fo:.4}),L('Grinding_old_spring',2.03,1.8,{at:2.4,r:.6,g:-7,fo:.6}),L('Metal_Door_Medium_Impact',.16,1.1,{at:4.1,r:.8,g:-3,fo:.4})]],
  ['Медленный гул корпуса',[L(BOLT,0,1.4,{r:.6}),L(SUB,3,4.2,{at:.8,g:-3,fi:.3,fo:.8}),L('Slow Creak_03',2,3.5,{at:1.0,r:.8,g:-10,fi:.2,fo:.7}),L('Lock03_',9.68,.68,{at:4.3,r:.7,g:-2})]]]},
 s_gate_close:{title:'Ворота захлопываются',where:'За спиной игрока',len:3.4,echo:'hall',v:[
  ['Удар и засов',[L(IMPACT,0,3,{fo:1.4}),L('Lock03_',3.89,.37,{at:1.05,r:.75,g:-3})]],
  ['Глухой удар корпуса',[L(HULL,.1,3,{fo:1.2}),L('soviet_elevator',.07,1.2,{at:0,g:-8,r:.8,fo:.3}),L('Latchlocker_steel',.42,.4,{at:1.0,r:.5,g:-2})]],
  ['Железная створка дребезжит',[L('Metal_Door_Medium_Impact',.16,1.1,{r:.72,fo:.3}),L('Metal Light Rattle',.4,1.8,{at:.12,g:-14,r:.8,fo:.9}),L(BOLT,0,1.3,{at:1.1,r:.65,g:-4})]]]},
 s_caught:{title:'Поимка: плёнку зажевало',where:'Когда монстр поймал игрока',len:3,v:[
  ['Плёнка мнётся и встаёт',[L('rewind_ button',6,.7,{g:4}),L('rewind_ button',7,.5,{at:.65,r:.75,g:4}),L('rewind_ button',7.6,.4,{at:1.2,r:.5,g:4,fo:.2}),L('PVCpipe',.6,1.2,{at:.3,r:1.5,g:4,hp:700}),L('Crumpling an A4',.3,1.4,{at:.4,r:1.5,g:-2}),L('TONE_Buttons',34.9,.4,{at:1.85,g:-13})]],
  ['Рывок и обрыв',[L('Scratch_Abrupt',.09,.5,{r:.7}),L('rewind_ button',8,.6,{at:.3,r:.6,g:5}),L('halina',4.19,.43,{at:.45,r:.6,g:-10}),L('Scratch_Abrupt',.2,.36,{at:.95,r:.42,g:-3,fo:.2}),L('TONE_Buttons',34.9,.4,{at:1.7,g:-8})]],
  ['С тяжёлым ударом',[L(HULL,.1,1.4,{r:.7,g:-3,fo:.8}),L('PVCpipe',3.7,1.5,{at:.1,r:1.3,g:2,hp:600}),L('rewind_ button',9,.8,{at:.2,r:.55,g:5,fo:.3}),L('TONE_Buttons',34.9,.4,{at:1.5,g:-1})]]]},
 s_lever_hold:{title:'Тугой рубильник',where:'Пока игрок держит рычаг',len:3,v:[
  ['Пружина и растущий гул',[L('Levers_Sliders',.34,.38,{r:.6,g:-3}),L('Grinding_old_spring',2.03,1.6,{at:.25,r:.6,g:-9,fo:.4}),L('Electric_Hum_Buzz_Beeps',20,2.7,{at:.3,g:-12,lp:900,fi:2.4,fo:.05})]],
  ['Сухой металл',[L('Latchlocker_steel',.07,.6,{r:.6}),L('Doorknob_Creaking',5.14,1.24,{at:.4,r:.55,g:-7,fo:.3}),L('Hum_Buzz_Noisy',30,2.6,{at:.4,g:-14,lp:700,fi:2.3,fo:.05})]],
  ['Щелчок автомата и гул',[L('ElectricalPanelBreaker',0,.45,{r:.7}),L('LeatherGlove_01',.14,2.2,{at:.3,r:.8,g:-8}),L('hispeed_mechanical',10,2.6,{at:.4,g:-14,r:.7,lp:800,fi:2.3,fo:.05})]]]},
 s_steps:{title:'Шаги героя по бетону',where:'Всю игру',len:4,v:[
  ['Ботинок, чистый бетон',STEPS(BOOT,[[.55,.35],[1.07,.35],[1.59,.35],[2.09,.35],[2.59,.35],[3.08,.35],[3.56,.35]],.54)],
  ['Мягкий осторожный шаг',STEPS('FS Concrete Soldier Crouch N02',[[0,.58],[0,.58],[0,.58]],1.08).concat(STEPS('FS Concrete Soldier Crouch N05',[[0,.55],[0,.55],[0,.55]],1.08,{g:2}).map(l=>({...l,at:l.at+.54})))],
  ['Песок под подошвой',STEPS(RUNB,[[1.87,.45],[2.81,.45],[4.64,.45],[5.96,.45],[7.80,.45],[9.05,.45],[10.25,.45]],.54,{r:.92})],
  ['Как в игре сейчас',STEPS('bank-1',[[.05,.35],[.46,.34],[.864,.32],[1.244,.31],[1.614,.32],[1.996,.33]],.54)]]},
 s_echo_drift:{title:'Эхо: шаг, которого не было',where:'Ворота 1–10, конец каждого отражения',len:3.6,v:[
  ['Шаг плывёт вниз',[L(BOOT,1.59,.35,{lp:2600}),L(BOOT,2.59,.35,{at:.56,lp:2200,r:.94}),L(BOOT,2.59,.35,{at:.62,rev:1,lp:1500,r:.55,g:-6,fi:.2,fo:.2}),L(SUB,6,2.6,{at:.8,g:-15,r:1.4,lp:900,fi:.6,fo:1.2})],'drift'],
  ['Шаг и вдох наоборот',[L(BOOT,3.08,.35,{lp:2400}),L(BOOT,3.56,.35,{at:.56,lp:2000,r:.92}),L('ASMR_loop_breathing',12.08,2.3,{at:.8,rev:1,r:.95,g:1,fi:.3,fo:.3})],'drift'],
  ['Шаг, размазанный по коридору',[L(BOOT,.55,.35,{lp:3000}),L(BOOT,1.07,.35,{at:.56,lp:2400,r:.95}),L('Scratch_Abrupt',.09,.47,{at:.9,rev:1,r:.35,g:-15,lp:1400,fi:.3,fo:.4})],'driftlong']]},
 s_mon_step:{title:'Монтёр: сапог и инструменты',where:'Ворота 11–20',len:4.4,echo:'room',v:[
  ['Резиновый сапог, ключи на поясе',[0,1.05,2.1,3.15].flatMap((t,i)=>[L(BOOT,[.55,2.59,3.56,10.02][i],.4,{at:t,r:.62,lp:2600}),L('LeatherGlove_01',.2+i*.5,.45,{at:t+.08,r:.75,g:-13}),L('METAL CHAIN',.38,.6,{at:t+.22,r:.8,g:-15,fo:.3})])],
  ['Тяжелее, звяканье громче',[0,1.1,2.2,3.3].flatMap((t,i)=>[L('237_Foley',[0,1.42,3.01,4.51][i],.4,{at:t,r:.6,lp:1500,g:-1}),L(BOOT,[.55,2.59,3.56,10.02][i],.4,{at:t,r:.55,lp:1800,g:-2}),L('Chain Movement',[9.86,11.57,13.36,14.49][i],.7,{at:t+.18,g:-15,fo:.4})])],
  ['Скрип резины на каждом шаге',[0,1.05,2.1,3.15].flatMap((t,i)=>[L(BOOT,[1.07,2.09,4.07,6.05][i],.4,{at:t,r:.6,lp:2200}),L('Doorknob_Creaking',[0,2.45,5.14,7.87][i],.9,{at:t+.14,r:.8,g:-16,lp:3000,fi:.05,fo:.3}),L('Lock01_',[2.29,2.84,5.35,7.43][i],.4,{at:t+.25,r:.9,g:-17})])]]},
 s_lec_chalk:{title:'Лектор: мел по доске',where:'Ворота 21–30. Пишет, ломает, слушает',len:5,echo:'room',v:[
  ['Быстро пишет, мел ломается',[...chalk(13,.27),L('Wood_Creak_Basket',19.25,.04,{at:3.75,g:-2,hp:900}),L('chalk_drawing_01',0,.12,{at:3.75,g:2,r:1.4}),crumbs(3.85)]],
  ['Медленно и с нажимом',[...chalk(9,.40,{r:.72}),L('nails_on_ceramic',.3,.4,{at:2.2,g:-24}),L('stones small multiple',4.25,.6,{at:3.9,g:-14,r:1.3,hp:1200,fo:.3})]],
  ['Торопливо, со стуком',[...chalk(18,.20,{hp:300}),...[.4,1.1,1.75,2.5,3.2].map((t,i)=>L('stones small multiple',9.8+i*.02,.05,{at:t,g:-10,r:1.25,hp:700,fo:.03})),crumbs(3.9,-14)]]]},
 s_pop_step:{title:'Попутчик: мокрый шаг и плащ',where:'Ворота 31–40',len:4.6,v:[
  ['Плащ скрипит, капает',[...[0,1.2,2.4].flatMap((t,i)=>[L('bank-1',[12.798,13.12,13.44][i],.26,{at:t+.1,r:.75,g:-2}),L(BOOT,[2.09,4.07,8.05][i],.35,{at:t+.1,r:.75,lp:1500,g:-7}),L('Compact_Movement_Fabric',i*.6,.9,{at:t+.2,r:.7,g:-5,fi:.1,fo:.3})]),L('BloodDrips',8.82,.32,{at:3.6,g:-18,r:.8}),L('BloodDrips',13.75,.32,{at:4.1,g:-20,r:.85})]],
  ['Хлюпает вода в сапогах',[...[0,1.25,2.5].flatMap((t,i)=>[L('bank-1',[13.76,14.05,12.798][i],.24,{at:t+.1,r:.62}),L('Squeeze_Drip',.2+i*.3,.4,{at:t+.2,r:.55,g:-14,lp:2500,fo:.2}),L('LeatherGlove_01',.3+i*.6,.7,{at:t+.3,r:.55,g:-12,fi:.1,fo:.3})]),L('BloodDrips',10.47,.21,{at:3.9,g:-18})]],
  ['Плащ на ветру, шаг далеко',[...[0,1.2,2.4].map((t,i)=>L('bank-1',[13.12,13.44,14.05][i],.26,{at:t+.1,r:.8,g:-5,lp:2400})),L('Plastic_Flutter',5.68,2.07,{at:.2,g:-8,r:.8,fi:.3,fo:.5}),L('Plastic_Flutter',1,1.8,{at:2.4,g:-6,r:.8,fi:.3,fo:.5})]]]},
 s_zat_joint:{title:'Затейник: суставы куклы',where:'Ворота 41–50',len:3.6,v:[
  ['Картон и плетёная корзина',[L('Cardboard_Box_2',1.1,1.24,{r:.85}),L('Creak_Basket',2.97,1.05,{at:.5,r:.7,g:-6}),L('Cardboard_Box_2',9.48,1,{at:1.7,r:.8,g:-2}),L('Creak_Basket',14.9,1.2,{at:2.1,r:.7,g:-7}),L('Spring_47',.2,1.4,{at:2.0,g:-16,fo:.8})]],
  ['Проволока и пружина',[L('Sculpture_Springs',2,1.6,{g:-3,fi:.05,fo:.5}),L('Cardboard_Box_2',3.68,.85,{at:.2,g:-4}),L('Cardboard_Box_2',15.5,1.3,{at:1.7,r:.9,g:-3}),L('Sculpture_Springs',7,1.5,{at:1.9,g:-4,fi:.1,fo:.6})]],
  ['Сухой хруст папье-маше',[L('Cardboard Gnarl',0,.44,{r:.7,g:-3}),L('cardboard box manip',3.9,1.2,{at:.4,r:.8,g:-5,fo:.3}),L('Cardboard Gnarl',0,.44,{at:1.8,r:.55,g:-4}),L('Creak_Basket',21.58,1.15,{at:2.1,r:.65,g:-6})]]]},
 s_neg_film:{title:'Негатив: шорох плёночных лент',where:'Ворота 51–60',len:4.6,v:[
  ['Ленты скользят друг по другу',[L('PVCpipe',.52,2.96,{r:.95,g:6,fi:.2,fo:.4}),L('Pergament',0,.93,{at:.8,r:1.2,g:0,fi:.1,fo:.2}),L('PVCpipe',3.68,1.57,{at:2.6,g:4,r:1.05,fi:.1,fo:.4}),L('Pergament',0,.93,{at:3.2,r:1.0,rev:1,g:-2,fi:.1,fo:.2})]],
  ['Быстрый шелест',[L('Compact_Movement_Fabric',0,2.3,{r:1.35,hp:1500}),L('Crumpling an A4',.3,1.6,{at:1.0,r:1.6,g:-10,hp:2000,fi:.2,fo:.4}),L('Compact_Movement_Fabric',.2,2,{at:2.1,r:1.25,rev:1,hp:1500,fi:.2,fo:.4})]],
  ['С треском протяжки',[L('PVCpipe',.52,2.96,{r:1.1,g:5,fi:.2,fo:.3}),...[.3,.62,.90,2.3,2.55,2.95,3.5].map((t,i)=>L('halina',[.97,3.04,3.63,6.07,6.49,8.29,9.92][i],.17,{at:t,g:-20,r:.9,fo:.05})),L('PVCpipe',3.7,1.5,{at:2.8,g:4,fi:.2,fo:.4})]]]},
 s_smo_servo:{title:'Смотрящий: камера поворачивается',where:'Ворота 61–70',len:3.2,v:[
  ['Маленький мотор',[L('Servo_Motor_Craftsman',0,.8,{r:.6}),L('Servo_Motor_Craftsman',0,.8,{at:1.9,r:.52,g:-2})]],
  ['Старый привод камеры',[L('ST Servo',40.6,1.5,{r:.7,g:-3,lp:4500,fi:.08,fo:.12}),L('Levers_Sliders',2.1,.3,{at:2.12,r:.8,g:-14}),L('ST Servo',52.4,.6,{at:2.3,r:.75,g:-4,lp:4500,fi:.06,fo:.1})]],
  ['Мотор и натянутая кожа шеи',[L('ST Servo',33.2,1.3,{r:.6,g:-9,lp:3500,fi:.1,fo:.15}),L('LeatherGlove_01',.14,2.4,{at:.4,r:.8,g:-2,fo:.4}),L('Doorknob_Creaking',14.8,1.6,{at:1.0,r:.5,g:-14,fo:.5})]]]},
 s_vod_breath:{title:'Водолаз: дыхание в шлеме',where:'Ворота 71–80',len:6,v:[
  ['Вдох, выдох, пузыри',[L('ASMR_loop_breathing',17.06,2.43,{r:.9,g:2}),L('ASMR_loop_breathing',21.31,3.0,{at:2.8,r:.9,g:0,fo:.5}),L('Bubbles_regulator',28,2.6,{at:3.0,r:.8,g:-24,lp:2600,fi:.2,fo:.6})],'helmet'],
  ['Медленно, в меди',[L('ASMR_loop_breathing',8.91,1.93,{r:.72,g:4}),L('Latchlocker_steel',.44,.2,{at:2.75,r:.6,g:-32}),L('ASMR_loop_breathing',12.08,2.3,{at:2.85,r:.72,g:0,fo:.7}),L(SUB,8,5,{g:-34,r:1.1,lp:900,fi:.8,fo:1})],'helmet'],
  ['Глубоко под водой',[L('breathing_approach',19.2,5.8,{g:-2,fi:.1,fo:.5}),L(SUB,8,5,{g:-20,r:1.1,lp:700,fi:.8,fo:1})]]]},
 s_sme_tear:{title:'Сменщик: рвётся фотография',where:'Ворота 81–90',len:2.8,v:[
  ['Медленно, плотная бумага',[L('Paper_Rip',1.47,1.43,{r:.62,g:6}),L('Pergament',0,.6,{at:2.0,r:.8,g:-8,fo:.3})]],
  ['Рывками',[L('Tearing 05',0,.35,{r:.7}),L('Tearing 05',.3,.4,{at:.8,r:.62,g:-1}),L('out of Checkbook',.2,.22,{at:1.7,r:.6,g:-2})]],
  ['Долгий надрыв',[L('Pineapple_2',.13,.43,{r:.4,g:-3}),L('Paper_Rip',1.47,1.43,{at:.7,r:.75,g:4,fo:.3})]]]},
 s_gk_step:{title:'Привратник: шаг из дверей',where:'Ворота 91–100',len:4.8,echo:'hall',v:[
  ['Шесть дверей вразнобой',[0,2.3].flatMap((t,i)=>[L('door_close_003',0,.6,{at:t+.1,r:.7}),L('soviet_elevator',.07+i,1.2,{at:t+.13,r:.8,g:-7,fo:.3}),L('Metal_Door_Medium_Impact',i?3.46:.16,.9,{at:t+.16,r:.75,g:-3,fo:.3}),L('sliding 02',i?20.48:15.64,.9,{at:t+.05,r:.8,g:-9}),L('Closet_rattle',i?46.66:40.46,1.4,{at:t+.12,r:.8,g:-6,fo:.4}),L(IMPACT,0,1.6,{at:t+.18,r:.7,g:-6,fo:.8}),L('WindChimeKeys',i?3.28:.3,.7,{at:t+.6,g:-24,fo:.4})])],
  ['Тяжёлый, земля дрожит',[0,2.4].flatMap((t,i)=>[L(HULL,.1,2.2,{at:t+.1,r:.62,g:-1,fo:1}),L('door_close_003',0,.6,{at:t+.14,r:.55,g:-3}),L('Buildings_Rumble',i*2,1.4,{at:t+.2,r:.8,g:-8,fo:.6}),L('Metal_Door_Medium_Impact',i?6.49:.16,.9,{at:t+.08,r:.65,g:-6,fo:.3}),L('BlockedDoor_01',i?2.28:.29,1.3,{at:t+.7,r:.6,g:-15,fo:.5}),L('Closet_rattle',i?58.74:50.25,1.6,{at:t+.16,r:.75,g:-8,fo:.5})])],
  ['Скрип сотни петель, потом удар',[0,2.4].flatMap((t,i)=>[L('Fast Metal Creak',0,1.1,{at:t,r:.8,g:-12,fi:.2,fo:.3}),L('BasementDoor_04',2.1,1,{at:t+.1,r:.8,g:-10,fi:.1,fo:.3}),L('door_close_003',0,.6,{at:t+.95,r:.65}),L(IMPACT,0,1.3,{at:t+1.0,r:.75,g:-4,fo:.7}),L('Closet_rattle',i?7.18:27.84,1.2,{at:t+.98,r:.8,g:-7,fo:.4}),L('sliding 02',26.99,1.2,{at:t+.92,r:.75,g:-8,fo:.4})])]]},
};
