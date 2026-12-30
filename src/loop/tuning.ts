/** Every number of the shifts that may want turning, in one place (docs/specs/GATE-100-HORROR.md, sections 5-8). Seconds, metres, points of 100. */
export const FEAR={
  oddity:8,event:15,seen:25,near:6,nearAt:10,chase:5,dark:1,darkTop:50,sharp:35,
  calm:-1,duty:-5,lock:-12,breath:-15,tea:-35,friend:-20,
  wary:25,scared:50,panic:75,stupor:2.5,stuporTo:70,caughtTo:40,heard:[0,0,6,12],soft:.5,
};
export const PULSE={rest:72,fear:.9,run:25};
export const BREATH={in:2,out:2.5,stay:.45,hold:6,holdFast:3,fast:130};
export const STRENGTH={run:14,door:20,heavy:3,restAfter:1.2,walk:16,stand:25,tired:.6,empty:3,lift:25};
export const SPEED={spent:1.3,heavy:1.2};
/** a small thing held by a frightened hand takes longer */
export const SHAKE={hold:1.3,slip:.45};
export const IDLE={sign:45,order:90,phone:150};
export const SCARE={rest:45,start:300,caught:4};
export const TEA=3;
/** how far the evening has gone, 0 a dull day .. 1 only what the lamp shows */
export const DUSK=1;
/** he wakes at the tree in the last light; how light it still is then and when he gets up, and in how many seconds the night comes down */
export const EVENING={wake:.06,up:.30,seconds:80};
/** which of the three laughs the ghost has, 0-2: the user's choice */
export const LAUGH=0;
