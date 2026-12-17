// Beach arena. The inner beach is 30% larger than the old courtyard.
// Narrow side pockets hold the CTF terraces and stay walled off in deathmatch.
export const SIDE = 220;
export const INNER_W = 3328;
export const WORLD_W = INNER_W + SIDE * 2;
export const WORLD_H = 2080;
export const WALL = 48;
export const INNER_X = SIDE;
export const INNER_R = SIDE + INNER_W;

const OX = INNER_X + 384;
const OY = 240;

export const SAND = { x: INNER_X + 36, y: 64, w: INNER_W - 72, h: WORLD_H - 128 };
export const ARENA = { x: 980 + OX, y: 590 + OY, w: 600, h: 400 };

export const LAGOONS = [
  { x: 2100, y: 1540, rx: 115, ry: 68 },
  { x: 1000, y: 640, rx: 120, ry: 70 },
  { x: 900, y: 1100, rx: 115, ry: 68 },
  { x: 2860, y: 980, rx: 120, ry: 70 },
  { x: 3240, y: 1360, rx: 108, ry: 62 },
];
export const PALMS = [
  { x: 1960, y: 1488, r: 16 },
  { x: 860, y: 560, r: 16 },
  { x: 760, y: 1020, r: 16 },
  { x: 2740, y: 900, r: 16 },
  { x: 3360, y: 1280, r: 16 },
];

export const LAMPS = [
  { x: INNER_X + 520, y: 430 },
  { x: 2520, y: 360 },
  { x: INNER_X + 640, y: 1280 },
  { x: INNER_X + 2680, y: 1260 },
  { x: ARENA.x + ARENA.w / 2, y: ARENA.y - 70 },
  { x: ARENA.x + ARENA.w / 2, y: ARENA.y + ARENA.h + 70 },
  { x: 1080, y: 560 },
  { x: 3300, y: 360 },
  { x: 740, y: 1360 },
  { x: 2700, y: 1400 },
];

export const CRATES = [
  { x: 760 + OX, y: 340 + OY, w: 150, h: 96, kind: "sofa" },
  { x: 1640 + OX, y: 320 + OY, w: 160, h: 100, kind: "taped" },
  { x: 1140 + OX, y: 700 + OY, w: 240, h: 170, kind: "table" },
  { x: 720 + OX, y: 1080 + OY, w: 170, h: 100, kind: "planter" },
  { x: 1660 + OX, y: 1100 + OY, w: 180, h: 110, kind: "barrels" },
  { x: 640 + OX, y: 640 + OY, w: 78, h: 200, kind: "shelf" },
  { x: 1840 + OX, y: 620 + OY, w: 78, h: 210, kind: "locker" },
  { x: 1160 + OX, y: 430 + OY, w: 180, h: 78, kind: "bench" },
  { x: 1180 + OX, y: 1120 + OY, w: 190, h: 78, kind: "bench" },
  { x: 980, y: 860, w: 140, h: 90, kind: "barrels" },
  { x: 2500, y: 1180, w: 170, h: 72, kind: "bench" },
  { x: 700, y: 760, w: 150, h: 88, kind: "planter" },
  { x: 1480, y: 1500, w: 140, h: 90, kind: "taped" },
  { x: 2620, y: 500, w: 72, h: 160, kind: "shelf" },
  { x: 1180, y: 1620, w: 150, h: 90, kind: "barrels" },
  { x: 2040, y: 520, w: 170, h: 70, kind: "bench" },
  { x: 3300, y: 620, w: 150, h: 88, kind: "planter" },
  { x: 420, y: 1240, w: 150, h: 88, kind: "planter" },
  { x: 1680, y: 400, w: 150, h: 88, kind: "planter" },
  { x: 1100, y: 1760, w: 150, h: 88, kind: "planter" },
  { x: 1980, y: 1760, w: 150, h: 88, kind: "planter" },
  { x: 3100, y: 1120, w: 140, h: 90, kind: "barrels" },
  { x: 1500, y: 160, w: 140, h: 90, kind: "barrels" },
];

export const PACK_SPOTS = [
  { x: 400, y: 180 },
  { x: 3360, y: 180 },
  { x: 400, y: 1900 },
  { x: 3360, y: 1900 },
];

export const SPAWNS = [
  { x: 980 + OX, y: 560 + OY },
  { x: 1580 + OX, y: 540 + OY },
  { x: 980 + OX, y: 1040 + OY },
  { x: 1580 + OX, y: 1060 + OY },
  { x: 1280 + OX, y: 560 + OY },
  { x: 1280 + OX, y: 1040 + OY },
  { x: 760 + OX, y: 800 + OY },
  { x: 1800 + OX, y: 800 + OY },
];

export const PLATEAUS = [
  { id: "p0", kind: "deck", name: "Däck", x: 900, y: 200, w: 360, h: 250, ramp: "both" },
  { id: "p1", kind: "deck", name: "Däck", x: 2780, y: 180, w: 360, h: 250, ramp: "both" },
  { id: "p2", kind: "deck", name: "Däck", x: 560, y: 1480, w: 360, h: 250, ramp: "both" },
  { id: "p3", kind: "deck", name: "Däck", x: 2520, y: 1520, w: 360, h: 250, ramp: "both" },
];

export const CLOWN_SPOTS = [
  [INNER_X + 1664, 800],
  [INNER_X + 1200, 700], [INNER_X + 2100, 720], [INNER_X + 1664, 1100],
  [INNER_X + 860, 640], [INNER_X + 2500, 660], [INNER_X + 900, 1240], [INNER_X + 2460, 1220],
  [INNER_X + 1400, 520], [INNER_X + 1960, 540], [INNER_X + 1360, 1320], [INNER_X + 1980, 1340],
  [INNER_X + 700, 980], [INNER_X + 2620, 980], [INNER_X + 1664, 900], [INNER_X + 1500, 1180],
  [INNER_X + 1100, 1500], [INNER_X + 2300, 1480], [INNER_X + 1760, 420], [INNER_X + 600, 1500],
];

export const TERRACES = {
  teal: { x: 52, y: 830, w: 120, h: 420, team: "teal" },
  coral: { x: INNER_R + 16, y: 830, w: 140, h: 420, team: "coral" },
};

export const FLAG_HOME = {
  teal: { x: TERRACES.teal.x + TERRACES.teal.w / 2, y: TERRACES.teal.y + TERRACES.teal.h / 2 },
  coral: { x: TERRACES.coral.x + TERRACES.coral.w / 2, y: TERRACES.coral.y + TERRACES.coral.h / 2 },
};

export const TEAM_SPAWNS = {
  teal: [
    { x: INNER_X + 120, y: 980 },
    { x: INNER_X + 120, y: 1120 },
    { x: INNER_X + 200, y: 1040 },
    { x: INNER_X + 160, y: 900 },
  ],
  coral: [
    { x: INNER_R - 120, y: 980 },
    { x: INNER_R - 120, y: 1120 },
    { x: INNER_R - 200, y: 1040 },
    { x: INNER_R - 160, y: 900 },
  ],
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
export const HUB_START = { x: 720, y: 492, w: 120, h: 56, label: "START" };
export const HUB_WOOD = [
  { x: 628, y: 428, w: 117, h: 28 },
  { x: 815, y: 428, w: 117, h: 28 },
  { x: 628, y: 584, w: 117, h: 28 },
  { x: 815, y: 584, w: 117, h: 28 },
  { x: 628, y: 456, w: 28, h: 29 },
  { x: 628, y: 555, w: 28, h: 29 },
  { x: 904, y: 456, w: 28, h: 29 },
  { x: 904, y: 555, w: 28, h: 29 },
];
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
    { x: 500, y: 36, w: 560, h: 168 },
    { x: 48, y: 180, w: 86, h: 150 },
    { x: 1228, y: 678, w: 24, h: 24 },
    { x: HUB_START.x, y: HUB_START.y, w: HUB_START.w, h: HUB_START.h },
    ...HUB_WOOD,
  ];
}

export function boundsFor(place, mode) {
  if (place === "hub") return { w: HUB_W, h: HUB_H, minX: 36, minY: 36, maxX: HUB_W - 36, maxY: HUB_H - 36 };
  if (mode === "ctf") return { w: WORLD_W, h: WORLD_H, minX: WALL, minY: WALL, maxX: WORLD_W - WALL, maxY: WORLD_H - WALL };
  return { w: WORLD_W, h: WORLD_H, minX: INNER_X, minY: WALL, maxX: INNER_R, maxY: WORLD_H - WALL };
}
