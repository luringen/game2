// Four-way beach layout with side terraces reserved for capture the flag.
export const SIDE = 220;
export const INNER_W = 2000;
export const WORLD_W = INNER_W + SIDE * 2;
export const WORLD_H = 1344;
export const WALL = 48;
export const INNER_X = SIDE;
export const INNER_R = SIDE + INNER_W;

export const SAND = { x: 236, y: 58, w: 1968, h: 1228 };
export const ARENA = { x: 990, y: 504, w: 460, h: 336 };

// Opposite corners first so two-player starts are diagonal.
function corners(x,y) {
  return [{x,y}, {x:WORLD_W-x,y:WORLD_H-y}, {x:WORLD_W-x,y}, {x,y:WORLD_H-y}];
}

function cover(x,y,w,h,kind) {
  return corners(x+w/2,y+h/2).map(p => ({x:p.x-w/2,y:p.y-h/2,w,h,kind}));
}

export const LAGOONS = [740,1700].map(x => ({x,y:672,rx:88,ry:52}));
export const PALMS = []; // Decorative flags have no collision.
export const LAMPS = [...corners(545,168), ...corners(906,512), {x:1220,y:1084}];

export const CRATES = [
  ...cover(1000,514,114,28,"timber"),
  ...cover(1000,542,28,68,"timber"),
  ...cover(966,202,36,118,"timber"),
  {x:472,y:660,w:96,h:24,kind:"timber"},
  {x:1872,y:660,w:96,h:24,kind:"timber"},
  {x:1158,y:342,w:124,h:48,kind:"bench"},
  {x:1158,y:954,w:124,h:48,kind:"bench"},
];

// Side decks are open on objective maps. Each lane is mirrored across both axes.
export const FORT_WIDTH=2800;
const lanes = {
  ctf: [
    [940,48,140,130],
    [940,394,140,166],
    [438,404,36,166],
    [246,390,116,32],
    [130,515,58,40],
    [553,343,210,32],
    [628,521,51,86],
    [1158,365,136,35],
    [1230,529,40,67],
    [765,438,48,80],
    [1300,160,50,53]
  ],
  hill: [
    [758,227,166,210],
    [940,212,230,38],
    [940,250,38,215],
    [1080,415,56,56],
    [515,280,42,110],
    [590,558,105,38],
    [290,480,44,88],
    [1248,114,52,54]
  ]
};
const decks=Object.fromEntries(Object.entries(lanes).map(([mode,list])=>[
  mode,list.flatMap(([x,y,w,h],i)=>{
    const kind=i<(mode==="hill"?1:2)?"channel":"timber";
    return [x,FORT_WIDTH-x-w].flatMap(x=>[y,WORLD_H-y-h].map(y=>({x,y,w,h,kind})));
  })
]));
export function terrain(mode){ return mode==="dm" ? [] : decks[mode] ?? CRATES; }
export const wideDeck=mode=>mode==="ctf"||mode==="hill";
export const PACK_SPOTS = corners(322,148);
export const SPAWNS = [
  ...corners(420,330),
  {x:1220,y:152}, {x:1220,y:1192}, {x:320,y:672}, {x:2120,y:672},
];

export const PLATEAUS = corners(720,300).map(({x,y},i) => ({
  id: "p"+i, kind: "deck", name: "Deck", x:x-122, y:y-80, w:244, h:160, ramp:"both",
}));

// The Deathmatch finale uses the same extended deck as the gunfight.
export const DM_PAD=467, DM_H=WORLD_H+2*DM_PAD, DM_EDGE=20;
export const DM_SPAWNS=[[186,326],[2254,1152],[2254,326],[186,1152],[1220,170],[1220,1308],[270,739],[2170,739],[1220,-55],[1220,1533]].map(([x,y])=>({x,y:y+400}));
export const DM_PACKS=[[130,150],[2310,1328],[2310,150],[130,1328]].map(([x,y])=>({x,y}));
export const DM_LAGOONS=LAGOONS.map(p=>({...p,y:p.y+DM_PAD}));
function mirroredDeck(parts){
  return parts.flatMap(([x,y,w,h])=>[x,WORLD_W-x-w].flatMap(x=>
    [y,DM_H-y-h].map(y=>({x,y,w,h,kind:"timber"}))));
}
export const DM_TIMBER=[
  ...mirroredDeck([[316,653,36,128],[1000,981,114,28],[545,330,160,40],[745,474,38,124],[1050,428,110,34],[920,165,36,96],[222,908,130,38]]),
  ...[472,1872].map(x=>({x,y:1127,w:96,h:24,kind:"timber"}))
];
export const CARGO=mirroredDeck([[507,707,58,58],[410,321,58,58],[960,500,58,58]])
  .map((b,cargo)=>({...b,cargo}));

export const HUB_W = 3680;
export const HUB_H = 1000;
export const HUB_SPAWNS = [
  { x: 780, y: 640 },
  { x: 680, y: 720 },
  { x: 900, y: 700 },
  { x: 740, y: 800 },
  { x: 980, y: 760 },
  { x: 620, y: 640 },
  { x: 1040, y: 660 },
  { x: 860, y: 840 },
];
export const HUB_MAPS = [
  { id:"riviera", label:"START GAME", x:686, y:292, w:188, h:64, light:"#58ffec", dark:"#006857" },
];
export function nearbyMap(player) {
  return HUB_MAPS.find(b => Math.hypot(player.x-b.x-b.w/2,player.y-b.y-b.h/2) < 140);
}
export const HUB_SEATS = [
  { x:526, y:472, w:204, h:100 }, { x:830, y:472, w:204, h:100 },
  { x:372, y:414, w:92, h:94, turn:1 }, { x:1096, y:414, w:92, h:94, turn:-1 },
];
export const HUB_ARCADES = ["SURF","ORBIT","RUSH"].map((name,i)=>({
  name, x:1114+i*131, y:117, w:112, h:165, color:["#49ffde","#ff78be","#ffcd55"][i],
}));
export const HUB_TV = { x: 500, y: 48, w: 560, h: 210 };
export const HUB_DUMMY = { x: 1360, y: 820, r: 26 };
export const HUB_HOOK = { x: 1240, y: 690 };

export function itemPoint(plateau) {
  return { x: plateau.x + plateau.w / 2, y: plateau.y + plateau.h / 2 };
}

const LIP = 28;
const GAP = 110;

function plateauBoxes(escape=false) {
  const boxes = [];
  const add = (x, y, w, h) => {
    if (w > 2 && h > 2) boxes.push({ x, y, w, h });
  };
  for (const p of PLATEAUS) {
    const { x, y, w, h } = p;
    const gx = x + (w - GAP) / 2;
    for(const edge of [x,x+w-LIP]){
      if(escape)for(const base of [y,y+h-36])add(edge,base,LIP,36);
      else add(edge,y,LIP,h);
    }
    add(x, y, gx - x, LIP);
    add(gx + GAP, y, x + w - (gx + GAP), LIP);
    add(x, y + h - LIP, gx - x, LIP);
    add(gx + GAP, y + h - LIP, x + w - (gx + GAP), LIP);
  }
  return boxes;
}

export function outerWalls(w = WORLD_W, h = WORLD_H) {
  const t = WALL;
  return [
    { x: 0, y: 0, w, h: t },
    { x: 0, y: h - t, w, h: t },
    { x: 0, y: 0, w: t, h },
    { x: w - t, y: 0, w: t, h },
  ];
}

export function sealWalls() {
  return [
    { x: INNER_X - 40, y: 0, w: 40, h: WORLD_H },
    { x: INNER_R, y: 0, w: 40, h: WORLD_H },
  ];
}

export function crateBoxes() {
  return CRATES.map((c) => ({ x: c.x, y: c.y, w: c.w, h: c.h }));
}

export function shotBlocks(mode) {
  if(mode==="dm")return [
    {x:0,y:0,w:WORLD_W,h:WALL},{x:0,y:DM_H-WALL,w:WORLD_W,h:WALL},
    {x:0,y:0,w:DM_EDGE,h:DM_H},{x:WORLD_W-DM_EDGE,y:0,w:DM_EDGE,h:DM_H},
    ...DM_TIMBER,...plateauBoxes().map(b=>({...b,y:b.y+DM_PAD})),...CARGO
  ];
  const boxes = [...outerWalls(wideDeck(mode)?FORT_WIDTH:WORLD_W), ...terrain(mode), ...(wideDeck(mode)?[]:plateauBoxes(mode==="monster").map(b=>({...b,platform:true})))];
  if (!wideDeck(mode)) boxes.push(...sealWalls());
  return boxes;
}

export function allBlockers() {
  return shotBlocks("dm");
}

export function inLagoon(x, y, r = 0) {
  return LAGOONS.some((lagoon) => {
    const dx = (x - lagoon.x) / (lagoon.rx + r * 0.65);
    const dy = (y - lagoon.y) / (lagoon.ry + r * 0.65);
    return dx * dx + dy * dy < 1;
  });
}

export function inPalm(x, y, r = 0) {
  return PALMS.some((palm) => Math.hypot(x - palm.x, y - palm.y) < palm.r + r);
}

export const RANGE_COVER=[{x:1850,y:500,w:26,h:132},{x:2340,y:480,w:26,h:132}];
export function hubBlocks() {
  const t = 36;
  return [
    { x: 0, y: 0, w: HUB_W, h: t },
    { x: 0, y: HUB_H - t, w: HUB_W, h: t },
    { x: 0, y: 0, w: t, h: HUB_H },
    { x: HUB_W - t, y: 0, w: t, h: HUB_H },
    { x: 500, y: 36, w: 560, h: 215 },
    { x: 48, y: 180, w: 86, h: 150 },
    { x: 1228, y: 678, w: 24, h: 24 },
    ...[0,1].flatMap(side=>[
      {x:2650,y:side?626:36,w:54,h:338},
      ...Array.from({length:24},(_,i)=>{
        const h=46+Math.pow(i/24,2)*350;
        return {x:2704+i*40,y:side?HUB_H-h:0,w:40,h};
      }),
    ]),
    ...HUB_MAPS, ...HUB_ARCADES, ...RANGE_COVER,
  ];
}

export function boundsFor(place, mode) {
  if (place === "hub") return { w: HUB_W, h: HUB_H, minX: 36, minY: 36, maxX: HUB_W - 36, maxY: HUB_H - 36 };
  if(mode==="dm")return {w:WORLD_W,h:DM_H,minX:DM_EDGE,minY:WALL,maxX:WORLD_W-DM_EDGE,maxY:DM_H-WALL};
  if (wideDeck(mode)) return { w: FORT_WIDTH, h: WORLD_H, minX: WALL, minY: WALL, maxX: FORT_WIDTH - WALL, maxY: WORLD_H - WALL };
  return { w: WORLD_W, h: WORLD_H, minX: INNER_X, minY: WALL, maxX: INNER_R, maxY: WORLD_H - WALL };
}
