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
export const PALMS = [{x:660,y:611,r:13},{x:1780,y:733,r:13}];
export const LAMPS = [...corners(545,168), ...corners(906,512), {x:1220,y:260}, {x:1220,y:1084}];

export const CRATES = [
  ...cover(1000,514,114,28,"timber"),
  ...cover(1000,542,28,68,"timber"),
  ...cover(966,202,36,118,"timber"),
  {x:1158,y:342,w:124,h:48,kind:"bench"},
  {x:1158,y:954,w:124,h:48,kind:"bench"},
];

export const PACK_SPOTS = corners(322,148);
export const SPAWNS = [
  ...corners(420,330),
  {x:1220,y:152}, {x:1220,y:1192}, {x:320,y:672}, {x:2120,y:672},
];

export const PLATEAUS = corners(720,300).map(({x,y},i) => ({
  id: "p"+i, kind: "deck", name: "Däck", x:x-122, y:y-80, w:244, h:160, ramp:"both",
}));

export const CLOWN_SPOTS = [
  ...corners(510,410), ...corners(930,412), ...corners(810,521),
  ...corners(380,780), ...corners(1120,600), ...corners(1090,335),
].map(({x,y}) => [x,y]);

export const TERRACES = {
  teal: { x: 52, y: 462, w: 120, h: 420, team: "teal" },
  coral: { x: INNER_R + 16, y: 462, w: 140, h: 420, team: "coral" },
};

export const FLAG_HOME = {
  teal: { x: TERRACES.teal.x + TERRACES.teal.w / 2, y: TERRACES.teal.y + TERRACES.teal.h / 2 },
  coral: { x: TERRACES.coral.x + TERRACES.coral.w / 2, y: TERRACES.coral.y + TERRACES.coral.h / 2 },
};

export const TEAM_SPAWNS = {
  teal: [{x:320,y:612}, {x:320,y:732}, {x:370,y:672}, {x:320,y:550}],
  coral: [{x:2120,y:612}, {x:2120,y:732}, {x:2070,y:672}, {x:2120,y:550}],
};

export const HUB_W = 1560;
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
  { id:"beach", label:"Beach", x:546, y:292, w:188, h:64, light:"#55ffef", dark:"#00646e" },
  { id:"riviera", label:"Riviera", x:826, y:292, w:188, h:64, light:"#ff98da", dark:"#87236f" },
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

function plateauBoxes(list = PLATEAUS) {
  const boxes = [];
  const add = (x, y, w, h) => {
    if (w > 2 && h > 2) boxes.push({ x, y, w, h });
  };
  for (const p of list) {
    const { x, y, w, h } = p;
    const gx = x + (w - GAP) / 2;
    add(x, y, LIP, h);
    add(x + w - LIP, y, LIP, h);
    add(x, y, gx - x, LIP);
    add(gx + GAP, y, x + w - (gx + GAP), LIP);
    add(x, y + h - LIP, gx - x, LIP);
    add(gx + GAP, y + h - LIP, x + w - (gx + GAP), LIP);
  }
  return boxes;
}

function terraceBoxes(t) {
  const lip = 20;
  const stair = 108;
  const side = 86;
  const boxes = [];
  const add = (x, y, w, h) => {
    if (w > 2 && h > 2) boxes.push({ x, y, w, h });
  };
  const innerLeft = t.team === "teal";
  add(t.x, t.y, t.w, lip);
  add(t.x, t.y + t.h - lip, (t.w - side) / 2, lip);
  add(t.x + (t.w + side) / 2, t.y + t.h - lip, (t.w - side) / 2, lip);
  if (innerLeft) {
    add(t.x, t.y, lip, t.h);
    const gy = t.y + (t.h - stair) / 2;
    add(t.x + t.w - lip, t.y, lip, gy - t.y);
    add(t.x + t.w - lip, gy + stair, lip, t.y + t.h - (gy + stair));
  } else {
    add(t.x + t.w - lip, t.y, lip, t.h);
    const gy = t.y + (t.h - stair) / 2;
    add(t.x, t.y, lip, gy - t.y);
    add(t.x, gy + stair, lip, t.y + t.h - (gy + stair));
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
  const boxes = [...outerWalls(), ...crateBoxes(), ...plateauBoxes()];
  if (mode !== "ctf") boxes.push(...sealWalls());
  else boxes.push(...terraceBoxes(TERRACES.teal), ...terraceBoxes(TERRACES.coral));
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
    ...HUB_MAPS, ...HUB_SEATS, ...HUB_ARCADES,
  ];
}

export function boundsFor(place, mode) {
  if (place === "hub") return { w: HUB_W, h: HUB_H, minX: 36, minY: 36, maxX: HUB_W - 36, maxY: HUB_H - 36 };
  if (mode === "ctf") return { w: WORLD_W, h: WORLD_H, minX: WALL, minY: WALL, maxX: WORLD_W - WALL, maxY: WORLD_H - WALL };
  return { w: WORLD_W, h: WORLD_H, minX: INNER_X, minY: WALL, maxX: INNER_R, maxY: WORLD_H - WALL };
}
