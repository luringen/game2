// Four-way beach layout with side terraces reserved for capture the flag.
import {hall} from "./grand-hall.js";
import {pit} from "./pit.js";
import {cabin} from "./cabin.js";
import {matchDeck} from "./lobby-plan.js";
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
export const DM_SCREEN_X=[730,2070];
export const DM_LANDING={width:296,height:240,lip:36,gap:208,stairs:102};
// Equal offsets of 700 and 420 from the central rug.
export const DM_PLATFORMS=[[700,800],[2100,800],[700,1640],[2100,1640]]
  .map(([cx,cy])=>({cx,cy}));
const deckPoint=([x,y])=>({x:y,y:DM_H-x});
const deckBox=({x,y,w,h,...rest})=>({...rest,x:y,y:DM_H-x-w,w:h,h:w});
export const DM_SPAWNS=[[780,1900],[2020,540],[2020,1900],[780,540],[940,1220],
  [1860,1220],[1400,1860],[1400,580],[305,1220],[2460,1220]].map(outerPoint);
export const DM_PACKS=[[32,1220],[2859,1220],[1400,415],[1400,2025],[190,470],[2610,470],[190,1970],[2610,1970]].map(([x,y])=>({x,y}));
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
function beam(cx,cy,degrees,length=192,depth=24){
  const angle=degrees*Math.PI/180,cos=Math.cos(angle),sin=Math.sin(angle);
  const w=Math.abs(cos)*length+Math.abs(sin)*depth,h=Math.abs(sin)*length+Math.abs(cos)*depth;
  return {x:cx-w/2,y:cy-h/2,w,h,kind:"timber",cx,cy,angle,cos,sin,
    local:{x:-length/2,y:-depth/2,w:length,h:depth}};
}
export const DM_HOOK_WALLS=[
  beam(180,1220,90),beam(2706,1220,90),beam(1400,566,0),beam(1400,1874,0),
  beam(280,560,-45),beam(2520,560,45),beam(280,1880,45),beam(2520,1880,-45)
];
// Angled cover off the main axes, leaving the central duelling lanes open.
export const DM_BASTIONS=[-1,1].flatMap(sx=>[-1,1].flatMap(sy=>[
  beam(1400+sx*356,1220+sy*414,-sx*sy*49,216,48),
  beam(1400+sx*1080,1220+sy*320,sx*sy*32,224,48)
]));
export const CARGO=[[480,445],[1199,358],[2320,445],[480,1995],[1613,2100],[2320,1995]]
  .map(([x,y],cargo)=>({x:x-30,y:y-30,w:60,h:60,cargo}));

function platformWalls(){
  const {width:w,height:h,gap,lip}=DM_LANDING;
  const local=plateauBoxes(false,[{x:-w/2,y:-h/2,w,h}],gap,lip);
  return DM_PLATFORMS.flatMap(({cx,cy})=>local.map(({x,y,w,h})=>({x:cx+x,y:cy+y,w,h})));
}

export const HUB_W = 4320;
export const HUB_H = 1340;
export const HUB_MAPS = [
  { id:"riviera",label:"Enter Portal",x:2206,y:292,w:188,h:64,light:"#58ffec",dark:"#006857" }
];
export function overGate(point,pad){
  return point.x>=pad.x && point.x<=pad.x+pad.w && point.y>=105 && point.y<=pad.y+pad.h;
}
export function nearbyMap(player) {
  return HUB_MAPS.find(b => Math.hypot(player.x-b.x-b.w/2,player.y-b.y-b.h/2) < 140);
}
export const HUB_SEATS = [
  { x:514, y:452, w:214, h:100 }, { x:832, y:452, w:214, h:100 },
  { x:324, y:456, w:104, h:104, turn:1 }, { x:1132, y:456, w:104, h:104, turn:-1 },
];
export const HUB_ARCADES = ["SURF","ORBIT","RUSH"].map((name,i)=>({
  name, x:2154+i*131, y:117, w:112, h:165, color:["#49ffde","#ff78be","#ffcd55"][i],
}));
export const HUB_DUMMY = { x: 1360, y: 820, r: 26 };

export function itemPoint(plateau) {
  return { x: plateau.x + plateau.w / 2, y: plateau.y + plateau.h / 2 };
}

function plateauBoxes(escape=false,plats=PLATEAUS,GAP=110,LIP=28) {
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
  if(mode==="pit")return pit.walls.map(w=>beam(...w));
  if(mode==="deck")return hubBlocks(matchDeck);
  if(mode==="dm2"){
    const {width:w,height:h}=hall;
    return [[0,0,w,WALL],[0,h-WALL,w,WALL],[0,0,WALL,h],[w-WALL,0,WALL,h],
      hall.kraken,...hall.walls,...hall.sofas,...hall.tables,...hall.trees].map(([x,y,w,h])=>({x,y,w,h}));
  }
  if(mode==="dm")return [
    {x:0,y:DM_X,w:WORLD_W,h:WALL},{x:0,y:DM_X+DM_W-WALL,w:WORLD_W,h:WALL},
    {x:0,y:DM_X,w:DM_EDGE,h:DM_W},{x:WORLD_W-DM_EDGE,y:DM_X,w:DM_EDGE,h:DM_W},
    ...DM_TIMBER
  ].map(deckBox).concat(DM_HOOK_WALLS,DM_BASTIONS,platformWalls(),CARGO);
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

import {shipBounds,deckGuns,deckBases} from "./ship.js";
const rect=([x,y,w,h])=>({x,y,w,h});
export const REFIT_TV=rect(cabin.quarter.display);
export const inPractice=(x,y)=>x>=cabin.range.north[0]&&x<=cabin.range.east[0]&&
  y>=cabin.range.north[1]+cabin.range.north[3]&&y<=cabin.range.south[1];
export const deckSofas=cabin.sofas;
const [tableX,tableY,tableW,tableH]=cabin.tables[0];
export const deckSeats=deckSofas.flatMap(({x,y,w,h,turn,faceY,places})=>
  (places===3?[-79,0,79]:[0]).map(offset=>{
    if(faceY)return {x:x+w/2+offset,y:y+h/2+15*faceY,angle:faceY*Math.PI/2};
    const sx=x+w/2+15*turn,sy=y+h/2+offset;
    return {x:sx,y:sy,angle:Math.atan2(tableY+tableH/2-sy,tableX+tableW/2-sx)};
  }));
export function freeSeat(f,players){
  let nearest=-1,distance=108;
  for(const [i,s] of deckSeats.entries()){
    const d=Math.hypot(s.x-f.x,s.y-f.y);
    if(d<distance&&!players.some(other=>other!==f&&other.seat===i)){
      nearest=i;distance=d;
    }
  }
  return nearest;
}
export function hubBlocks(plan=cabin){
  // Only the competitive deck restricts anchor points.
  const noGrapple=plan!==cabin;
  const rangeWalls=Object.values(plan.range).map(box=>({...rect(box),noGrapple}));
  const guns=plan.gunCover?
    plan.battery.flatMap(([x,y])=>plan.gunCover.map(([u,v,w,h])=>[x+u,y+v,w,h])):
    deckGuns.map(([x,y])=>[x-36,y-57,72,114]);
  const rise=plan.freightRise??0;
  return [
    ...(plan===cabin?HUB_MAPS:[]),...plan.sofas.map(s=>({...s,noGrapple:noGrapple&&!!s.faceY})),
    ...plan.tables.map(([x,y,w,h,rise])=>({x,y:y-rise,w,h:h+rise,noGrapple:noGrapple&&x>=plan.range.north[0]})),
    ...plan.walls.map(rect),
    ...Object.values(plan.quarter).map(rect),...rangeWalls,
    ...(plan.freight??plan.ship.cargo).map(([x,y,w,h])=>({x,y:y-rise,w,h:h+rise})),
    {...rect(plan.ship.vault),noGrapple},
    ...guns.map(b=>({...rect(b),noGrapple})),
    ...deckBases.map(base=>({x:base.x-base.r,y:base.y-base.r,w:2*base.r,h:2*base.r,base,noGrapple}))
  ];
}

export function boundsFor(place, mode) {
  if (place === "hub" || mode==="deck") return {w:HUB_W,h:HUB_H,...shipBounds};
  if(mode==="pit")return {w:pit.width,h:pit.height,minX:0,minY:0,maxX:pit.width,maxY:pit.height};
  if(mode==="dm2")return {w:hall.width,h:hall.height,minX:WALL,minY:WALL,maxX:hall.width-WALL,maxY:hall.height-WALL};
  if(mode==="dm")return {w:DM_W,h:DM_H,minX:DM_X+WALL,minY:DM_EDGE,maxX:DM_X+DM_W-WALL,maxY:DM_H-DM_EDGE};
  if (wideDeck(mode)) return { w: FORT_WIDTH, h: WORLD_H, minX: WALL, minY: WALL, maxX: FORT_WIDTH - WALL, maxY: WORLD_H - WALL };
  return { w: WORLD_W, h: WORLD_H, minX: INNER_X, minY: WALL, maxX: INNER_R, maxY: WORLD_H - WALL };
}
