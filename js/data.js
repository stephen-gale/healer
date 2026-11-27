// Game content: spells, party members and rooms.
// Add new spells or rooms here — the game logic reads these tables.
const SPELLS={
 mend:{name:'Mend',cost:110,cast:1.5,heal:280,desc:'Big heal · 1.5s'},
 rejuv:{name:'Rejuvenate',cost:70,cast:0,hot:250,dur:10,desc:'Heal over 10s'},
 ward:{name:'Ward',cost:90,cast:0,absorb:320,cd:8,desc:'Shield · 8s cd'}
};
const ORDER=['mend','rejuv','ward'];
const PARTY=[
 {name:'Brom',role:'Tank',cls:'tank',max:1000,dps:10,melee:1,x:122,y:112,col:'#c69b6d'},
 {name:'Kestrel',role:'Rogue',cls:'rogue',max:520,dps:36,melee:1,x:104,y:96,col:'#fff468'},
 {name:'Ysolde',role:'Mage',cls:'mage',max:460,dps:40,x:78,y:124,col:'#3fc7eb'},
 {name:'Fenn',role:'Hunter',cls:'hunter',max:500,dps:34,x:72,y:94,col:'#aad372'},
 {name:'You',role:'Healer',cls:'healer',max:480,dps:0,x:40,y:110,col:'#ffffff'}
];
const ROOMS=[
 {name:'Room 1 · Goblin Warren',tip:'Tap Brom to cast Mend. Wait until he has taken real damage — healing a nearly full bar wastes mana.',
  enemies:[{k:'gob',hp:520,hit:[28,42],every:2,x:168,y:112},{k:'gob',hp:520,hit:[28,42],every:2.1,x:192,y:96},{k:'gob',hp:520,hit:[28,42],every:1.9,x:200,y:124}]},
 {name:'Room 2 · Fungal Hollow',unlock:'rejuv',tip:'Spore Burst hits everyone. Rejuvenate is cheap and instant, so put it on people before the burst.',
  aoe:{every:7,dmg:[55,80],name:'Spore Burst'},
  enemies:[{k:'shroom',hp:760,hit:[34,50],every:2.2,x:168,y:112},{k:'shroom',hp:760,hit:[34,50],every:2.3,x:192,y:96},{k:'shroom',hp:760,hit:[34,50],every:2.1,x:202,y:124}]},
 {name:'Boss · Gorvak the Crusher',unlock:'ward',boss:1,tip:'Watch the cast bar. Ward Brom just before Crushing Blow lands, not after.',
  enemies:[{k:'ogre',hp:3600,hit:[85,115],every:2,x:186,y:116,
   big:{name:'Crushing Blow',every:13,cast:2.5,dmg:520,first:8},bolt:{name:'Shadow Bolt',every:6.5,dmg:[150,200]}}]}
];
const MAXMANA=1000;

