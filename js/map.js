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
// The deck texture starts west of world zero. Only perimeter anchors expand.
export const DM_PAD=728, DM_X=-203, DM_W=3292, DM_H=WORLD_W, DM_EDGE=231;
export const DM_CENTER=[WORLD_H/2+DM_PAD,DM_H/2];
// Map transverse/longitudinal art coordinates into the east-facing arena.
export const outerX=x=>Math.round(DM_CENTER[0]+(x-DM_CENTER[0])*1.15);
export const outerY=y=>Math.round(DM_CENTER[1]+(y-DM_CENTER[1])*1.15);
const outerPoint=([x,y])=>({x:outerX(x),y:outerY(y)});
// Equal offsets of 700 and 420 from the central rug.
export const DM_PLATFORMS=[[700,800,true],[2100,800,true],[700,1640,true],[2100,1640,true]]
  .map(([cx,cy,vertical])=>({cx,cy,vertical,x:DM_H-cy-90,y:cx-DM_PAD-80,w:180,h:160}));
const deckPoint=([x,y])=>({x:y,y:DM_H-x});
const deckBox=({x,y,w,h,...rest})=>({...rest,x:y,y:DM_H-x-w,w:h,h:w});
export const DM_SPAWNS=[[780,1900],[2020,540],[2020,1900],[780,540],[940,1220],
  [1860,1220],[1400,1860],[1400,580],[305,1220],[2460,1220]].map(outerPoint);
export const DM_PACKS=[[32,1220],[2859,1220],[1400,415],[1400,2025]].map(([x,y])=>({x,y}));
export const DM_LAGOONS=[];
// Keep the shoulders broad until the last bend. Coordinates match server.DM_SIDE.
const portSide=[[662,-155],[421,32],[231,434],[231,2424],[275,2650],[477,2830],[820,2980],[1080,3041]];
export const deckOutline=[...portSide,...portSide.map(([x,y])=>[WORLD_W-x,y]).reverse()];
// Inward normals of the convex hull. Resolve circular bodies along the normal
// so running diagonally along the bow never catches on a stair-step collider.
export const hullPlanes=deckOutline.map(([x,y],i)=>{
  const [u,v]=deckOutline[(i+1)%deckOutline.length],length=Math.hypot(u-x,v-y);
  return {...deckPoint([x,y]),nx:(x-u)/length,ny:(y-v)/length};
});
export function hullContact(x,y,r,body=null){
  let hit=false;
  for(const p of hullPlanes){
    const depth=r-(x-p.x)*p.nx-(y-p.y)*p.ny;
    if(depth<=1e-6)continue;
    if(!body)return true;
    hit=true;x+=p.nx*depth;y+=p.ny*depth;
  }
  if(body){body.x=x;body.y=y}
  return hit;
}

function mirroredDeck(parts){
  return parts.flatMap(([x,y,w,h])=>[x,WORLD_W-x-w].flatMap(x=>
    [y,WORLD_H+2*DM_PAD-y-h].map(y=>({x,y,w,h,kind:"timber"}))));
}
export const DM_TIMBER=mirroredDeck([[1030,1234,80,32]]);
// Use the enclosing rectangle for broad-phase tests only.
function beam(cx,cy,degrees){
  const angle=degrees*Math.PI/180,cos=Math.cos(angle),sin=Math.sin(angle);
  const w=Math.abs(cos)*192+Math.abs(sin)*24,h=Math.abs(sin)*192+Math.abs(cos)*24;
  return {x:cx-w/2,y:cy-h/2,w,h,kind:"timber",cx,cy,angle,cos,sin,
    local:{x:-96,y:-12,w:192,h:24}};
}
export const DM_HOOK_WALLS=[
  beam(180,1220,90),beam(2706,1220,90),beam(1400,566,0),beam(1400,1874,0),
  beam(280,560,-45),beam(2520,560,45),beam(280,1880,45),beam(2520,1880,-45)
];
export const CARGO=[[480,445],[1199,358],[2320,445],[480,1995],[1613,2100],[2320,1995]]
  .map(([x,y],cargo)=>({x:x-30,y:y-30,w:60,h:60,cargo}));

function platformWalls(){
  const local=plateauBoxes(false,[{x:-90,y:-80,w:180,h:160}]);
  return DM_PLATFORMS.flatMap(({cx,cy,vertical})=>local.map(({x,y,w,h})=>vertical
    ? {x:cx+x,y:cy+y,w,h}
    : {x:cx-y-h,y:cy+x,w:h,h:w}));
}

export const HUB_W = 4320;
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
 ].map(p=>({...p,x:p.x+1040}));
export const HUB_MAPS = [
  { id:"riviera", label:"START GAME", x:1726, y:292, w:188, h:64, light:"#58ffec", dark:"#006857" },
];
export const REFIT_GATE={...HUB_MAPS[0],x:1296};
export const REFIT_TV={x:1520,y:50,w:620,h:266};
export function overGate(point,pad){
  const top=pad===REFIT_GATE?105:pad.y;
  return point.x>=pad.x && point.x<=pad.x+pad.w && point.y>=top && point.y<=pad.y+pad.h;
}
export function nearbyMap(player,refit=false) {
  return (refit?[REFIT_GATE]:HUB_MAPS).find(b => Math.hypot(player.x-b.x-b.w/2,player.y-b.y-b.h/2) < 140);
}
export const HUB_SEATS = [
  { x:514, y:452, w:214, h:100 }, { x:832, y:452, w:214, h:100 },
  { x:324, y:456, w:104, h:104, turn:1 }, { x:1132, y:456, w:104, h:104, turn:-1 },
];
export const HUB_ARCADES = ["SURF","ORBIT","RUSH"].map((name,i)=>({
  name, x:2154+i*131, y:117, w:112, h:165, color:["#49ffde","#ff78be","#ffcd55"][i],
}));
export const HUB_TV = { x: 1540, y: 48, w: 560, h: 210 };
export const HUB_DUMMY = { x: 1360, y: 820, r: 26 };
export const HUB_HOOK = { x: 1240, y: 690 };

export function itemPoint(plateau) {
  return { x: plateau.x + plateau.w / 2, y: plateau.y + plateau.h / 2 };
}

const LIP = 28;
const GAP = 110;

function plateauBoxes(escape=false,plats=PLATEAUS) {
  const boxes = [];
  const add = (x, y, w, h) => {
    if (w > 2 && h > 2) boxes.push({ x, y, w, h });
  };
  for (const p of plats) {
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
    {x:0,y:DM_X,w:WORLD_W,h:WALL},{x:0,y:DM_X+DM_W-WALL,w:WORLD_W,h:WALL},
    {x:0,y:DM_X,w:DM_EDGE,h:DM_W},{x:WORLD_W-DM_EDGE,y:DM_X,w:DM_EDGE,h:DM_W},
    ...DM_TIMBER
  ].map(deckBox).concat(DM_HOOK_WALLS,platformWalls(),CARGO);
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

export const RANGE_COVER=[{x:2840,y:434,w:26,h:132},{x:3930,y:434,w:26,h:132}];
// Furniture footprints in the painted lounge. The middle lane connects both decks.
const saloonFurniture = [
  {x:1030,y:0,w:60,h:1000},
  {x:1090,y:0,w:1520,h:281},
  {x:1090,y:815,w:120,h:85}, {x:2440,y:815,w:155,h:85},
  {x:1240,y:338,w:160,h:135}, {x:1160,y:473,w:320,h:198},
  {x:1195,y:735,w:250,h:98}, {x:2155,y:535,w:250,h:98},
  {x:2084,y:725,w:112,h:102}, {x:2368,y:725,w:112,h:102},
  {x:2595,y:0,w:30,h:374}, {x:2595,y:626,w:30,h:374},
  {x:2610,y:0,w:1710,h:145}, {x:4248,y:145,w:72,h:755},
  {x:1030,y:900,w:3290,h:100},
];
export const REFIT_WALL={x:3652,y:147,w:26,h:110};
export function hubBlocks(grounded=false,refit=false) {
  if(grounded)return [...saloonFurniture, ...HUB_MAPS, ...RANGE_COVER];
  const t = 36;
  return [
    { x: 0, y: 0, w: HUB_W, h: t },
    { x: 0, y: HUB_H - t, w: HUB_W, h: t },
    { x: 0, y: 0, w: t, h: HUB_H },
    { x: HUB_W - t, y: 0, w: t, h: HUB_H },
    refit?REFIT_TV:{ x: 1540, y: 36, w: 560, h: 215 },
    { x: refit?1117:1377, y: 110, w: 86, h: 150 },
    ...HUB_ARCADES,
    ...[0,1].flatMap(side=>[
      {x:976,y:side?626:36,w:54,h:338},
      ...Array.from({length:24},(_,i)=>{
        const h=46+Math.pow(i/24,2)*350;
        return {x:936-i*40,y:side?HUB_H-h:0,w:40,h};
      }),
    ]),
    ...(refit?[REFIT_GATE,REFIT_WALL,{x:1272,y:100,w:236,h:210}]:HUB_MAPS), ...RANGE_COVER,
  ];
}

export function boundsFor(place, mode) {
  if (place === "hub") return { w: HUB_W, h: HUB_H, minX: 36, minY: 36, maxX: HUB_W - 36, maxY: HUB_H - 36 };
  if(mode==="dm")return {w:DM_W,h:DM_H,minX:DM_X+WALL,minY:DM_EDGE,maxX:DM_X+DM_W-WALL,maxY:DM_H-DM_EDGE};
  if (wideDeck(mode)) return { w: FORT_WIDTH, h: WORLD_H, minX: WALL, minY: WALL, maxX: FORT_WIDTH - WALL, maxY: WORLD_H - WALL };
  return { w: WORLD_W, h: WORLD_H, minX: INNER_X, minY: WALL, maxX: INNER_R, maxY: WORLD_H - WALL };
}
