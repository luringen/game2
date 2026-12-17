import { crew, costume } from "./crew.js";
import { wash, glow, crown, sand, boards, motes } from "./scenery.js";
import { WORLD_W, WORLD_H, WALL, CRATES, PACK_SPOTS, PLATEAUS, itemPoint, SAND, ARENA, LAGOONS, PALMS, LAMPS, TERRACES, sealWalls, HUB_W, HUB_H, HUB_TV, HUB_START, HUB_WOOD, HUB_DUMMY, HUB_HOOK } from "./map.js";

const INK = "#242238";

export const LOOKS = {
  ...crew,
  ember: {
    name: "Krabban",
    key: "ember",
    body: "#f0843a",
    shade: "#d86a28",
    accent: "#ffe08a",
    cloth: "#5a382c",
    boot: "#2c2622",
    visor: "#9ad7ff",
    hair: "#f2c14e",
    costume: "crab",
    gun: "#4a4e57",
    gunTrim: "#ffd56a",
    skin: "#f3c2a3",
    pack: "#c45c28",
  },
  tusch: {
    name: "Hajen",
    key: "tusch",
    body: "#3d8bfd",
    shade: "#2a62c4",
    accent: "#d7ecff",
    cloth: "#24324a",
    boot: "#1d2430",
    visor: "#ffd0e4",
    hair: "#2a3a55",
    costume: "shark",
    gun: "#3c4250",
    gunTrim: "#8fd0ff",
    skin: "#8d5a3c",
    pack: "#24507a",
  },
  pastell: {
    name: "Flamingo",
    key: "pastell",
    body: "#ee5a8a",
    shade: "#d43d72",
    accent: "#ffe0ef",
    cloth: "#6a3048",
    boot: "#3a2430",
    visor: "#fff3a8",
    hair: "#f7d27a",
    costume: "flamingo",
    gun: "#5a4450",
    gunTrim: "#ffd0e4",
    skin: "#f0c0b0",
    pack: "#c45b86",
  },
  skiss: {
    name: "Ananas",
    key: "skiss",
    body: "#3cbf8e",
    shade: "#24906a",
    accent: "#e4ffe8",
    cloth: "#214838",
    boot: "#1c2a24",
    visor: "#c8fff4",
    hair: "#2f6b4a",
    costume: "pineapple",
    gun: "#3e4a44",
    gunTrim: "#d6ff7a",
    skin: "#e8b896",
    pack: "#2f6b45",
  },
};

export const SPRITES = {};

const SPRITE_SRC = {
  sofa: "img/sofa.png",
  taped: "img/taped.png",
  table: "img/table.png",
  planter: "img/planter.png",
  barrels: "img/barrels.png",
  shelf: "img/shelf.png",
  locker: "img/locker.png",
  bench: "img/bench.png",
  grass: "img/grass.png",
  court: "img/court.png",
  floor: "img/floor.png",
  floorBlue: "img/floor-blue.png",
  floorGreen: "img/floor-green.png",
  floorPink: "img/floor-pink.png",
  floorPale: "img/floor-pale.png",
  arena: "img/floor-arena.png",
};

export function loadSprites(onReady) {
  const keys = Object.keys(SPRITE_SRC);
  let left = keys.length;
  for (const key of keys) {
    const img = new Image();
    img.onload = img.onerror = () => {
      if (img.naturalWidth) SPRITES[key] = img;
      if (--left <= 0) onReady?.();
    };
    img.src = SPRITE_SRC[key];
  }
}

function spriteOf(key) {
  const img = SPRITES[key];
  return img && img.naturalWidth ? img : null;
}

function fillRepeat(ctx, key, x, y, w, h) {
  const img = spriteOf(key);
  if (!img) return false;
  ctx.fillStyle = ctx.createPattern(img, "repeat");
  ctx.fillRect(x, y, w, h);
  return true;
}

const PLATEAU_FLOOR = {
  sniper: "floorBlue",
  grenade: "floorGreen",
  fire: "floorPink",
  shield: "floorPale",
};

function hash(n) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

export function tint(hex, t) {
  if (!t) return hex;
  const n = parseInt(hex.slice(1), 16);
  const k = Math.max(0, Math.min(1, t));
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return `rgb(${Math.round(r + (255 - r) * k)},${Math.round(g + (255 - g) * k)},${Math.round(b + (255 - b) * k)})`;
}

function chalkLine(ctx, x1, y1, x2, y2, seed, amp = 2.4) {
  const steps = 4;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  for (let i = 1; i <= steps; i++) {
    const t0 = (i - 1) / steps;
    const t1 = i / steps;
    const sx = x1 + (x2 - x1) * t0;
    const sy = y1 + (y2 - y1) * t0;
    const ex = x1 + (x2 - x1) * t1;
    const ey = y1 + (y2 - y1) * t1;
    const mx = (sx + ex) / 2 + (hash(seed + i) * 2 - 1) * amp;
    const my = (sy + ey) / 2 + (hash(seed + i + 9) * 2 - 1) * amp;
    ctx.quadraticCurveTo(mx, my, ex, ey);
  }
  ctx.stroke();
}

function star(ctx, x, y, points, inner, outer) {
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = -Math.PI / 2 + (i * Math.PI) / points;
    const px = x + Math.cos(a) * r;
    const py = y + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function blob(ctx, x, y, rx, ry, rot, fill, line = 3) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
  if (rx >= 4) {
    ctx.fillStyle = wash(ctx, y-ry, y+ry, "#fff2ac8a", "#ffffff00", "#37184b66");
    ctx.fill();
  }
  ctx.lineWidth = line;
  ctx.strokeStyle = INK;
  ctx.stroke();
}

export function buildRoomCanvas(mode = "dm") {
  const canvas = document.createElement("canvas");
  canvas.width = WORLD_W;
  canvas.height = WORLD_H;
  const ctx = canvas.getContext("2d");

  drawGrass(ctx);
  drawGrassDecor(ctx);
  drawFacilityFloor(ctx);
  drawArena(ctx);
  // Compass rose keeps the open centre legible during close fights.
  ctx.save();
  ctx.translate(WORLD_W/2,WORLD_H/2);
  ctx.strokeStyle = "#ffda8b88";
  ctx.lineWidth = 3;
  for (const r of [78,86]) {
    ctx.beginPath();
    ctx.arc(0,0,r,0,Math.PI*2);
    ctx.stroke();
  }
  for (let i=0;i<8;i++) {
    ctx.rotate(Math.PI/4);
    for (const side of [-1,1]) {
      ctx.fillStyle = side < 0 ? "#ffc55a99" : "#ffeabbaa";
      ctx.beginPath();
      ctx.moveTo(0,0);
      ctx.lineTo(side*13,29);
      ctx.lineTo(0,i%2 ? 103 : 64);
      ctx.fill();
    }
  }
  ctx.restore();
  ctx.save();
  ctx.shadowColor = "#42234670";
  ctx.shadowBlur = 14;
  ctx.shadowOffsetX = 7;
  ctx.shadowOffsetY = 12;
  ctx.fillStyle = "#51244244";
  for (const box of [...PLATEAUS, ...CRATES]) {
    ctx.fillRect(box.x, box.y, box.w, box.h);
  }
  ctx.restore();

  for (const spot of PACK_SPOTS) {
    ctx.fillStyle = "#f4e7c8";
    ctx.beginPath();
    ctx.arc(spot.x, spot.y, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = "#2f6f4a";
    ctx.stroke();
  }

  for (const plateau of PLATEAUS) drawPlateauArt(ctx, plateau);
  for (const crate of CRATES) drawFurniture(ctx, crate);
  for (const lagoon of LAGOONS) drawLagoonBase(ctx, lagoon);
  for (const palm of PALMS) drawPalmTrunk(ctx, palm);
  if (mode === "ctf") drawTerraces(ctx);
  else for (const wall of sealWalls()) {
    const x = wall.x < WORLD_W/2 ? wall.x + wall.w : wall.x - 12;
    for (let y = WALL; y < WORLD_H-WALL; y += 104) {
      drawTimber(ctx,{x,y,w:12,h:104});
    }
  }
  for (const lamp of LAMPS) drawLampPost(ctx, lamp);

  drawWalls(ctx);
  drawPosters(ctx);
  ctx.fillStyle = wash(ctx, 0, WORLD_H, "#744d9133", "#ffd06d12", "#3b266a42");
  ctx.fillRect(0,0,WORLD_W,WORLD_H);
  return canvas;
}

const RUG = {
  sniper: "#6eb6ef",
  grenade: "#7dcb86",
  fire: "#f3a07a",
  shield: "#d7ecff",
  deck: "#e0b15a",
};

function drawLagoonBase(ctx, lagoon) {
  const { x, y, rx, ry } = lagoon;
  ctx.save();
  ctx.translate(x,y);
  ctx.scale(1,ry/rx);
  const water = ctx.createRadialGradient(-12,10,5,0,0,rx);
  ["#174976","#067e92","#14bfba","#91eed0","#fffac4"].forEach((color,i) =>
    water.addColorStop([0,.55,.79,.94,1][i],color));
  ctx.fillStyle = water;
  ctx.shadowColor = "#a26a43";
  ctx.shadowBlur = 8;
  ctx.beginPath();
  ctx.arc(0,0,rx,0,Math.PI*2);
  ctx.fill();
  ctx.shadowBlur = 0;
  for (let i=0;i<80;i++) {
    const a = i * 2.4, r = rx * (.72 + hash(i)*.23);
    ctx.fillStyle = i%2 ? "#ffffff49" : "#12647833";
    ctx.beginPath();
    ctx.ellipse(Math.cos(a)*r,Math.sin(a)*r,2+hash(i+1)*6,2,a+1.57,0,Math.PI*2);
    ctx.fill();
  }
  ctx.restore();
}

function drawPalmTrunk(ctx, palm) {
  ctx.save();
  ctx.translate(palm.x, palm.y);
  ctx.fillStyle = "#6a4428";
  ctx.beginPath();
  ctx.moveTo(-10, 28);
  ctx.quadraticCurveTo(-4, -10, 2, -46);
  ctx.quadraticCurveTo(8, -10, 12, 30);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.restore();
}

function drawTerraces(ctx) {
  for (const t of [TERRACES.teal, TERRACES.coral]) {
    ctx.fillStyle = t.team === "teal" ? "#2aa7a0" : "#ef6b4a";
    ctx.fillRect(t.x, t.y, t.w, t.h);
    ctx.fillStyle = "#c4925a";
    ctx.fillRect(t.x + 8, t.y + 8, t.w - 16, t.h - 16);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4;
    ctx.strokeRect(t.x, t.y, t.w, t.h);
    ctx.fillStyle = "rgba(90, 50, 24, 0.35)";
    for (let y = t.y + 14; y < t.y + t.h; y += 14) ctx.fillRect(t.x + 8, y, t.w - 16, 2);
  }
}

function drawLampPost(ctx, lamp) {
  ctx.save();
  ctx.translate(lamp.x, lamp.y);
  ctx.fillStyle = "#3a342c";
  ctx.fillRect(-4, -8, 8, 28);
  ctx.fillStyle = "#f2c14e";
  ctx.beginPath();
  ctx.arc(0, -16, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
}

function drawGrass(ctx) {
  if (fillRepeat(ctx, "grass", 0, 0, WORLD_W, WORLD_H)) return;
  ctx.fillStyle = "#2f8a45";
  ctx.fillRect(0, 0, WORLD_W, WORLD_H);
  ctx.fillStyle = "#27783b";
  for (let i = 0; i < 18; i++) {
    const x = hash(i * 5) * WORLD_W;
    const y = hash(i * 5 + 2) * WORLD_H;
    const rx = 80 + hash(i + 8) * 160;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, rx * 0.55, hash(i) * 2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = "#3c9a52";
  for (let i = 0; i < 14; i++) {
    ctx.beginPath();
    ctx.ellipse(hash(i + 40) * WORLD_W, hash(i + 41) * WORLD_H, 40 + hash(i) * 70, 24, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawGrassDecor(ctx) {
  const rocks = [
    [860, 180], [1500, 200], [700, 250],
    [260, 720], [430, 940], [200, 1080],
    [2140, 780], [2320, 980], [2080, 1100],
    [860, 1460], [1500, 1480], [1180, 1510],
  ];
  for (const [x, y] of rocks) drawRock(ctx, x, y, 16 + hash(x + y) * 10);
  const bushes = [[980, 220], [360, 860], [2240, 900], [1320, 1490]];
  for (const [x, y] of bushes) drawBush(ctx, x, y);
}

function drawRock(ctx, x, y, r) {
  ctx.fillStyle = "#5c656e";
  ctx.beginPath();
  ctx.ellipse(x, y, r, r * 0.72, 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = "#1b2430";
  ctx.stroke();
  ctx.fillStyle = "#8b949e";
  ctx.beginPath();
  ctx.ellipse(x - r * 0.2, y - r * 0.15, r * 0.35, r * 0.22, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawBush(ctx, x, y) {
  ctx.fillStyle = "#1f6b34";
  ctx.lineWidth = 3;
  ctx.strokeStyle = "#143820";
  for (const [dx, dy, r] of [[0, 0, 16], [-14, 4, 12], [14, 6, 11], [0, -10, 10]]) {
    ctx.beginPath();
    ctx.arc(x + dx, y + dy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
}

function drawFacilityFloor(ctx) {
  const { x, y, w, h } = SAND;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 80);
  ctx.clip();
  ctx.fillStyle = "#e6c48a";
  ctx.fillRect(x, y, w, h);
  for (let i = 0; i < 90; i++) {
    const px = x + hash(i + 3) * w;
    const py = y + hash(i + 9) * h;
    const tone = hash(i + 1) > 0.5 ? "#f0d7a4" : "#d7b07a";
    ctx.fillStyle = tone;
    ctx.beginPath();
    ctx.ellipse(px, py, 28 + hash(i + 4) * 70, 16 + hash(i + 6) * 28, hash(i) * 3, 0, Math.PI * 2);
    ctx.fill();
  }
  sand(ctx, SAND);
  ctx.fillStyle = "rgba(90, 70, 40, 0.18)";
  for (let i = 0; i < 140; i++) {
    ctx.fillRect(x + hash(i + 20) * w, y + hash(i + 21) * h, 2 + hash(i) * 3, 1.5);
  }
  ctx.fillStyle = "#8d8f86";
  for (let i = 0; i < 28; i++) {
    ctx.beginPath();
    ctx.ellipse(x + hash(i + 50) * w, y + hash(i + 51) * h, 4 + hash(i) * 5, 3, hash(i) * 2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = "#3f8f4e";
  for (let i = 0; i < 36; i++) {
    const gx = x + 24 + hash(i + 70) * (w - 48);
    const gy = y + 20 + hash(i + 71) * (h - 40);
    ctx.beginPath();
    ctx.moveTo(gx, gy);
    ctx.lineTo(gx - 4, gy - 10);
    ctx.lineTo(gx + 5, gy - 8);
    ctx.fill();
  }
  ctx.restore();
  ctx.fillStyle = "rgba(196, 164, 110, 0.9)";
  for (const wet of LAGOONS) {
    ctx.beginPath();
    ctx.ellipse(wet.x, wet.y, wet.rx + 28, wet.ry + 18, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

const FLAG = {
  deck: "#16b9ad",
  sniper: "#3d8bfd",
  grenade: "#3cbf8e",
  fire: "#f0843a",
  shield: "#e2b43a",
};

function drawArena(ctx) {
  const { x, y, w, h } = ARENA;
  ctx.save();
  ctx.fillStyle = "rgba(90, 28, 24, 0.28)";
  ctx.beginPath();
  ctx.roundRect(x + 12, y + 16, w, h, 18);
  ctx.fill();
  ctx.fillStyle = "#8f2424";
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 16);
  ctx.fill();
  ctx.fillStyle = "#c23b3b";
  ctx.beginPath();
  ctx.roundRect(x + 22, y + 22, w - 44, h - 44, 10);
  ctx.fill();
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x + 22, y + 22, w - 44, h - 44, 10);
  ctx.clip();
  ctx.strokeStyle = "rgba(255, 226, 170, 0.22)";
  ctx.lineWidth = 2;
  for (let i = -h; i < w + h; i += 42) {
    ctx.beginPath();
    ctx.moveTo(x + i, y);
    ctx.lineTo(x + i + h, y + h);
    ctx.moveTo(x + i, y + h);
    ctx.lineTo(x + i - h, y);
    ctx.stroke();
  }
  ctx.restore();
  ctx.lineWidth = 12;
  ctx.strokeStyle = "#e2b43a";
  ctx.beginPath();
  ctx.roundRect(x + 8, y + 8, w - 16, h - 16, 12);
  ctx.stroke();
  ctx.lineWidth = 3;
  ctx.strokeStyle = "#fff1c2";
  ctx.beginPath();
  ctx.roundRect(x + 20, y + 20, w - 40, h - 40, 8);
  ctx.stroke();
  ctx.fillStyle = "#fff1c2";
  for (const [cx, cy] of [
    [x + 28, y + 28],
    [x + w - 28, y + 28],
    [x + 28, y + h - 28],
    [x + w - 28, y + h - 28],
  ]) {
    ctx.beginPath();
    ctx.arc(cx, cy, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = "#a97820";
    ctx.stroke();
  }
  ctx.restore();
}

function drawPlateauPattern(ctx, p) {
  if (p.kind === "sniper") {
    ctx.fillStyle = "rgba(255,255,255,0.16)";
    for (let y = p.y + 8; y < p.y + p.h; y += 18) ctx.fillRect(p.x, y, p.w, 6);
  } else if (p.kind === "grenade") {
    ctx.strokeStyle = "rgba(255,255,255,0.2)";
    ctx.lineWidth = 2;
    for (let x = p.x + 16; x < p.x + p.w; x += 28) {
      for (let y = p.y + 16; y < p.y + p.h; y += 28) {
        ctx.strokeRect(x, y, 12, 12);
      }
    }
  } else if (p.kind === "fire") {
    ctx.fillStyle = "rgba(255,255,255,0.18)";
    for (let y = p.y; y < p.y + p.h; y += 24) {
      for (let x = p.x + ((y / 24) % 2) * 12; x < p.x + p.w; x += 24) {
        ctx.fillRect(x, y, 12, 12);
      }
    }
  } else if (p.kind === "deck") {
    ctx.fillStyle = "rgba(120, 72, 32, 0.18)";
    for (let y = p.y + 6; y < p.y + p.h; y += 16) ctx.fillRect(p.x, y, p.w, 2);
  } else if (p.kind === "shield") {
    ctx.strokeStyle = "rgba(226, 180, 58, 0.45)";
    ctx.lineWidth = 2;
    for (let y = p.y + 18; y < p.y + p.h; y += 36) {
      for (let x = p.x + 18; x < p.x + p.w; x += 36) {
        ctx.beginPath();
        ctx.arc(x, y, 8, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  } else {
    ctx.strokeStyle = "rgba(60,70,80,0.35)";
    ctx.lineWidth = 2;
    for (let y = p.y + 8; y < p.y + p.h; y += 22) {
      for (let x = p.x + 8; x < p.x + p.w; x += 26) {
        ctx.beginPath();
        ctx.arc(x, y, 8, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  }
}

function drawDeckRamp(ctx, p, side) {
  const gap = 110;
  const gx = p.x + (p.w - gap) / 2;
  const top = side === "top";
  ctx.fillStyle = "#e7c48a";
  ctx.beginPath();
  if (top) {
    ctx.moveTo(gx + 10, p.y + 4);
    ctx.lineTo(gx + gap - 10, p.y + 4);
    ctx.lineTo(gx + gap - 22, p.y - 58);
    ctx.lineTo(gx + 22, p.y - 58);
  } else {
    ctx.moveTo(gx + 10, p.y + p.h - 4);
    ctx.lineTo(gx + gap - 10, p.y + p.h - 4);
    ctx.lineTo(gx + gap - 22, p.y + p.h + 58);
    ctx.lineTo(gx + 22, p.y + p.h + 58);
  }
  ctx.closePath();
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = "#1b2430";
  ctx.stroke();
  ctx.strokeStyle = "#e2b43a";
  ctx.lineWidth = 3;
  ctx.beginPath();
  if (top) {
    ctx.moveTo(gx + 28, p.y - 8);
    ctx.lineTo(gx + 36, p.y - 50);
    ctx.moveTo(gx + gap - 28, p.y - 8);
    ctx.lineTo(gx + gap - 36, p.y - 50);
  } else {
    ctx.moveTo(gx + 28, p.y + p.h + 8);
    ctx.lineTo(gx + 36, p.y + p.h + 50);
    ctx.moveTo(gx + gap - 28, p.y + p.h + 8);
    ctx.lineTo(gx + gap - 36, p.y + p.h + 50);
  }
  ctx.stroke();
}

function drawPlateauArt(ctx, p) {
  ctx.fillStyle = "rgba(12, 18, 24, 0.35)";
  ctx.beginPath();
  ctx.roundRect(p.x + 8, p.y + 10, p.w, p.h, 16);
  ctx.fill();
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(p.x, p.y, p.w, p.h, 14);
  ctx.clip();
  ctx.fillStyle = RUG[p.kind] || "#f0ddb8";
  ctx.fillRect(p.x, p.y, p.w, p.h);
  drawPlateauPattern(ctx, p);
  ctx.restore();
  ctx.lineWidth = 6;
  ctx.strokeStyle = "#2f6f4a";
  ctx.beginPath();
  ctx.roundRect(p.x, p.y, p.w, p.h, 14);
  ctx.stroke();
  ctx.fillStyle = "#f6e7c1";
  ctx.fillRect(p.x + 10, p.y + 4, p.w - 20, 6);
  ctx.fillRect(p.x + 10, p.y + p.h - 10, p.w - 20, 6);
  drawDeckRamp(ctx, p, "top");
  drawDeckRamp(ctx, p, "bottom");

  if (p.kind === "deck") {
    for (const x of [p.x,p.x+p.w-28]) drawTimber(ctx,{x,y:p.y,w:28,h:p.h});
    const rail = (p.w-110)/2-28;
    for (const y of [p.y,p.y+p.h-28]) {
      for (const x of [p.x+28,p.x+p.w-28-rail]) drawTimber(ctx,{x,y,w:rail,h:28});
    }
    const {x,y} = itemPoint(p);
    for (const r of [38,32]) {
      ctx.strokeStyle = r===38 ? "#704135" : "#fff3bc";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(x,y,r,0,Math.PI*2);
      ctx.stroke();
    }
  }
  const spot = itemPoint(p);
  if (p.kind === "fire") {
    const glow = ctx.createRadialGradient(spot.x, spot.y, 6, spot.x, spot.y, 92);
    glow.addColorStop(0, "rgba(255, 120, 40, 0.5)");
    glow.addColorStop(1, "rgba(255, 120, 40, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(spot.x, spot.y, 92, 0, Math.PI * 2);
    ctx.fill();
  }
  if (p.kind === "shield") {
    ctx.strokeStyle = "rgba(226, 180, 58, 0.7)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(spot.x, spot.y, 28, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(spot.x, spot.y, 44, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = "rgba(90,60,40,0.18)";
  ctx.beginPath();
  ctx.arc(spot.x, spot.y, 16, 0, Math.PI * 2);
  ctx.fill();
}

function drawTimber(ctx, {x,y,w,h}) {
  ctx.save();
  ctx.translate(x,y);
  if (h>w) {
    ctx.translate(w,0);
    ctx.rotate(Math.PI/2);
    [w,h] = [h,w];
  }
  ctx.fillStyle = wash(ctx,0,h,"#ffd591","#cd8047","#86402b","#522837");
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(0,0,w,h,4);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#ffe4a8";
  ctx.fillRect(4,2,w-8,2);
  for (let i=0;i<7;i++) {
    ctx.fillStyle = i%2 ? "#74322266" : "#ffda834d";
    ctx.fillRect(6+hash(i)*w*.45,5+hash(i+3)*(h-8),w*.36,1.3);
  }
  for (const a of [9,w-9]) {
    ctx.fillStyle = "#294054";
    ctx.fillRect(a-4,0,8,h);
    ctx.fillStyle = "#82adae";
    ctx.fillRect(a-3,2,6,h*.5);
    ctx.fillStyle = "#fff6bf";
    ctx.beginPath();
    ctx.arc(a,h*.4,2,0,Math.PI*2);
    ctx.fill();
  }
  ctx.restore();
}

function drawFurniture(ctx, crate) {
  const {x,y,w,h,kind} = crate;
  if (kind === "timber") return drawTimber(ctx,crate);
  if (kind === "bench") {
    for (let j=0;j<3;j++) drawTimber(ctx,{x,y:y+j*16,w,h:16});
    return;
  }
  // A low plinth follows the full hitbox even with transparent sprite margins.
  if (kind === "barrels" || kind === "planter") {
    ctx.fillStyle = wash(ctx,y,y+h,"#fad389","#965238","#562b33");
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(x,y,w,h,10);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#493039";
    ctx.fillRect(x+6,y+6,w-12,h-14);
    for (const dx of [6,w-10]) {
      ctx.fillStyle = "#ffd775";
      ctx.fillRect(x+dx,y+h-7,4,3);
    }
  }
  const img = spriteOf(crate.kind);
  if (img) {
    const pad = 1.08;
    const s = Math.min((crate.w * pad) / img.width, (crate.h * pad) / img.height);
    const dw = img.width * s;
    const dh = img.height * s;
    ctx.drawImage(img, crate.x + (crate.w - dw) / 2, crate.y + (crate.h - dh) / 2, dw, dh);
    return;
  }
  const painters = {
    sofa: drawSofa,
    taped: drawTaped,
    table: drawTable,
    planter: drawPlanter,
    barrels: drawBarrels,
    shelf: drawShelf,
    locker: drawLocker,
    bench: drawBench,
  };
  (painters[crate.kind] || drawCrate)(ctx, crate);
}

function dropShadow(ctx, x, y, w, h) {
  ctx.fillStyle = "rgba(70, 48, 30, 0.28)";
  ctx.beginPath();
  ctx.roundRect(x + 6, y + 7, w, h, 10);
  ctx.fill();
}

function drawSofa(ctx, c) {
  const { x, y, w, h } = c;
  dropShadow(ctx, x, y, w, h);
  ctx.fillStyle = "#f0843a";
  ctx.beginPath();
  ctx.roundRect(x, y + 18, w, h - 18, 12);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.fillStyle = "#d86a28";
  ctx.beginPath();
  ctx.roundRect(x, y, w, 28, 10);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#ffd7a8";
  ctx.beginPath();
  ctx.roundRect(x + 16, y + 34, w * 0.42, h - 48, 8);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.roundRect(x + w * 0.5, y + 34, w * 0.42, h - 48, 8);
  ctx.fill();
  ctx.stroke();
}

function drawTaped(ctx, c) {
  const { x, y, w, h } = c;
  dropShadow(ctx, x, y, w, h);
  ctx.fillStyle = "#e7c08a";
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.strokeStyle = "#f4e2b0";
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(x + w * 0.5, y + 6);
  ctx.lineTo(x + w * 0.5, y + h - 6);
  ctx.moveTo(x + 8, y + h * 0.55);
  ctx.lineTo(x + w - 8, y + h * 0.55);
  ctx.stroke();
  ctx.fillStyle = "#fffaf0";
  ctx.beginPath();
  ctx.roundRect(x + w - 28, y - 10, 26, 22, 3);
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.fillStyle = "rgba(90,60,40,0.45)";
  ctx.fillRect(x + w - 22, y - 4, 14, 2);
  ctx.fillRect(x + w - 22, y + 1, 10, 2);
}

function drawTable(ctx, c) {
  const { x, y, w, h } = c;
  dropShadow(ctx, x, y, w, h);
  ctx.fillStyle = "#8a6a30";
  for (const [lx, ly] of [[16, 16], [w - 28, 16], [16, h - 28], [w - 28, h - 28]]) {
    ctx.fillRect(x + lx, y + ly, 12, 12);
  }
  ctx.fillStyle = "#efc56e";
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 12);
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.fillStyle = "#fffaf0";
  ctx.beginPath();
  ctx.ellipse(x + w * 0.72, y + h * 0.38, 16, 11, 0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#6d5344";
  ctx.beginPath();
  ctx.arc(x + w * 0.32, y + h * 0.62, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.stroke();
}

function drawPlanter(ctx, c) {
  const { x, y, w, h } = c;
  dropShadow(ctx, x, y, w, h);
  ctx.fillStyle = "#c46b4a";
  ctx.beginPath();
  ctx.roundRect(x, y + h * 0.42, w, h * 0.58, 10);
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.fillStyle = "#6a3a28";
  ctx.fillRect(x + 8, y + h * 0.42, w - 16, 8);
  const leaves = ["#3cbf8e", "#7dce4a", "#2f8f5b"];
  for (let i = 0; i < 3; i++) {
    const lx = x + w * (0.22 + i * 0.28);
    const ly = y + h * 0.36;
    ctx.fillStyle = leaves[i];
    ctx.beginPath();
    ctx.ellipse(lx, ly, 16, 22, -0.4 + i * 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
}

function drawBarrels(ctx, c) {
  const { x, y, w, h } = c;
  dropShadow(ctx, x, y, w, h);
  const spots = [0.22, 0.5, 0.78];
  for (const t of spots) {
    const cx = x + w * t;
    const cy = y + h * 0.55;
    ctx.fillStyle = "#c9844a";
    ctx.beginPath();
    ctx.ellipse(cx, cy, w * 0.16, h * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.strokeStyle = "#6e5138";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(cx, cy - 8, w * 0.16, h * 0.12, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(cx, cy + 10, w * 0.16, h * 0.12, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawShelf(ctx, c) {
  const { x, y, w, h } = c;
  dropShadow(ctx, x, y, w, h);
  ctx.fillStyle = "#e7d3b0";
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 6);
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = INK;
  ctx.stroke();
  const colors = ["#f0843a", "#3d8bfd", "#3cbf8e", "#ee5a8a", "#efc56e", "#9ad7ff"];
  for (let row = 0; row < 4; row++) {
    const by = y + 12 + row * ((h - 20) / 4);
    for (let col = 0; col < 3; col++) {
      ctx.fillStyle = colors[(row + col) % colors.length];
      ctx.fillRect(x + 8 + col * 18, by, 14, (h - 28) / 4);
    }
  }
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  for (let row = 1; row < 4; row++) {
    const ly = y + 8 + row * ((h - 16) / 4);
    ctx.beginPath();
    ctx.moveTo(x + 6, ly);
    ctx.lineTo(x + w - 6, ly);
    ctx.stroke();
  }
}

function drawLocker(ctx, c) {
  const { x, y, w, h } = c;
  dropShadow(ctx, x, y, w, h);
  ctx.fillStyle = "#b7d0de";
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 6);
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x + 6, y + h * 0.5);
  ctx.lineTo(x + w - 6, y + h * 0.5);
  ctx.stroke();
  ctx.fillStyle = "#4e3b30";
  ctx.fillRect(x + w * 0.28, y + 16, w * 0.44, 8);
  ctx.fillRect(x + w * 0.28, y + h * 0.5 + 16, w * 0.44, 8);
  ctx.fillStyle = "#efc56e";
  ctx.beginPath();
  ctx.arc(x + w - 16, y + h * 0.28, 4, 0, Math.PI * 2);
  ctx.arc(x + w - 16, y + h * 0.72, 4, 0, Math.PI * 2);
  ctx.fill();
}

function drawBench(ctx, c) {
  const { x, y, w, h } = c;
  dropShadow(ctx, x, y, w, h);
  ctx.fillStyle = "#8a5a32";
  ctx.fillRect(x + 10, y + 8, 10, h - 10);
  ctx.fillRect(x + w - 20, y + 8, 10, h - 10);
  ctx.fillStyle = "#e0b56a";
  ctx.beginPath();
  ctx.roundRect(x, y + h * 0.28, w, h * 0.42, 8);
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = INK;
  ctx.stroke();
}

function drawCrate(ctx, crate) {
  const { x, y, w, h, fill, edge } = crate;
  ctx.fillStyle = edge;
  ctx.beginPath();
  ctx.roundRect(x + 5, y + 6, w, h, 8);
  ctx.fill();
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.strokeStyle = "rgba(255,248,235,0.35)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x + 10, y + 12);
  ctx.lineTo(x + w - 12, y + h - 10);
  ctx.moveTo(x + w - 12, y + 12);
  ctx.lineTo(x + 10, y + h - 10);
  ctx.stroke();
  ctx.fillStyle = INK;
  for (const [nx, ny] of [[8, 8], [w - 8, 8], [8, h - 8], [w - 8, h - 8]]) {
    ctx.beginPath();
    ctx.arc(x + nx, y + ny, 1.6, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawWalls(ctx) {
  const t = WALL;
  ctx.fillStyle = "#234233";
  ctx.fillRect(0, 0, WORLD_W, t);
  ctx.fillRect(0, WORLD_H - t, WORLD_W, t);
  ctx.fillRect(0, 0, t, WORLD_H);
  ctx.fillRect(WORLD_W - t, 0, t, WORLD_H);

  ctx.fillStyle = "#f6e7c1";
  ctx.fillRect(t, t - 10, WORLD_W - t * 2, 8);
  ctx.fillStyle = "#7dcb86";
  ctx.fillRect(t, WORLD_H - t + 2, WORLD_W - t * 2, 8);
  ctx.fillStyle = "#f6e7c1";
  ctx.fillRect(t - 10, t, 8, WORLD_H - t * 2);
  ctx.fillStyle = "#7dcb86";
  ctx.fillRect(WORLD_W - t + 2, t, 8, WORLD_H - t * 2);

  ctx.strokeStyle = "#173026";
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, WORLD_W - 8, WORLD_H - 8);
  ctx.strokeStyle = "#314052";
  ctx.lineWidth = 3;
  ctx.strokeRect(t - 2, t - 2, WORLD_W - (t - 2) * 2, WORLD_H - (t - 2) * 2);
}

function drawPosters(ctx) {
  const posters = [
    [640, 8, "#f7d0dc", "star"],
    [1480, 8, "#c5dff5", "face"],
    [80, 420, "#ffe08a", "bolt"],
    [WORLD_W - 118, 980, "#ffd0a6", "heart"],
    [860, WORLD_H - 52, "#d7efcf", "face"],
    [1900, WORLD_H - 52, "#f6c39a", "star"],
  ];
  for (const [x, y, paper, motif] of posters) {
    const wide = y < 40 || y > WORLD_H - 80;
    const w = wide ? 78 : 40;
    const h = wide ? 40 : 70;
    ctx.fillStyle = "rgba(70,48,30,0.25)";
    ctx.fillRect(x + 3, y + 3, w, h);
    ctx.fillStyle = paper;
    ctx.fillRect(x, y, w, h);
    ctx.lineWidth = 3;
    ctx.strokeStyle = INK;
    ctx.strokeRect(x, y, w, h);
    ctx.save();
    ctx.translate(x + w / 2, y + h / 2);
    ctx.fillStyle = INK;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    if (motif === "star") {
      star(ctx, 0, 0, 5, 4, 10);
      ctx.fill();
    } else if (motif === "heart") {
      ctx.beginPath();
      ctx.moveTo(0, 6);
      ctx.quadraticCurveTo(-12, -2, -6, -8);
      ctx.quadraticCurveTo(0, -4, 0, 0);
      ctx.quadraticCurveTo(0, -4, 6, -8);
      ctx.quadraticCurveTo(12, -2, 0, 6);
      ctx.fill();
    } else if (motif === "bolt") {
      ctx.beginPath();
      ctx.moveTo(4, -14);
      ctx.lineTo(-6, 2);
      ctx.lineTo(1, 2);
      ctx.lineTo(-4, 14);
      ctx.lineTo(8, -2);
      ctx.lineTo(1, -2);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.arc(0, 0, 10, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillRect(-4, -2, 2, 2);
      ctx.fillRect(2, -2, 2, 2);
      ctx.beginPath();
      ctx.arc(0, 3, 4, 0.2, Math.PI - 0.2);
      ctx.stroke();
    }
    ctx.restore();
  }
}

function drawPowerPad(ctx, p) {
  const { x, y, w, h } = p;
  ctx.fillStyle = "rgba(8, 10, 14, 0.4)";
  ctx.fillRect(x + 5, y + 6, w, h);
  ctx.fillStyle = RUG[p.kind] || "#8b939e";
  ctx.fillRect(x, y, w, h);
  ctx.lineWidth = 4;
  ctx.strokeStyle = "#1b2430";
  ctx.strokeRect(x, y, w, h);
  ctx.strokeStyle = "rgba(255,255,255,0.4)";
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 6, y + 6, w - 12, h - 12);
  ctx.fillStyle = "#e2b43a";
  ctx.fillRect(x + 6, y + 6, w - 12, 4);
}

function drawMetalBlock(ctx, c) {
  const { x, y, w, h } = c;
  ctx.fillStyle = "rgba(8, 10, 14, 0.45)";
  ctx.fillRect(x + 6, y + 8, w, h);
  ctx.fillStyle = "#3e4650";
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = "#5c656e";
  ctx.fillRect(x + 4, y + 4, w - 8, h - 8);
  ctx.lineWidth = 4;
  ctx.strokeStyle = "#1b2430";
  ctx.strokeRect(x, y, w, h);
  ctx.strokeStyle = "#2c343e";
  ctx.lineWidth = 2;
  if (w > 24 && h > 24) ctx.strokeRect(x + 7, y + 7, w - 14, h - 14);
  ctx.fillStyle = "#d5dde4";
  const inset = Math.min(8, Math.floor(Math.min(w, h) / 4));
  for (const [bx, by] of [[inset, inset], [w - inset, inset], [inset, h - inset], [w - inset, h - inset]]) {
    ctx.beginPath();
    ctx.arc(x + bx, y + by, 2.4, 0, Math.PI * 2);
    ctx.fill();
  }
  if (w > 90 && h > 70) {
    const vw = Math.min(48, w - 30);
    const vh = Math.min(26, h - 30);
    const vx = x + (w - vw) / 2;
    const vy = y + (h - vh) / 2;
    ctx.fillStyle = "#1b2430";
    ctx.fillRect(vx, vy, vw, vh);
    ctx.strokeStyle = "#8b939e";
    ctx.lineWidth = 2;
    for (let i = 1; i <= 3; i++) {
      const ly = vy + (vh / 4) * i;
      ctx.beginPath();
      ctx.moveTo(vx + 3, ly);
      ctx.lineTo(vx + vw - 3, ly);
      ctx.stroke();
    }
  }
  ctx.fillStyle = "#e2b43a";
  ctx.fillRect(x + 4, y + 4, Math.max(8, w - 8), 4);
}

export function drawRoomLife(ctx, time, alarm) {
  const { x, y, w, h } = ARENA;
  const pulse = 0.5 + 0.5 * Math.sin(time * (alarm ? 5.5 : 1.5));
  ctx.save();
  ctx.strokeStyle = alarm
    ? `rgba(255, 236, 170, ${0.35 + pulse * 0.45})`
    : `rgba(255, 241, 194, ${0.25 + pulse * 0.35})`;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.roundRect(x + 8, y + 8, w - 16, h - 16, 12);
  ctx.stroke();
  ctx.restore();

  ctx.save();
  for (let i = 0; i < 24; i++) {
    const speed = alarm ? 46 : 18;
    const px = (hash(i) * WORLD_W + time * speed * (0.35 + hash(i + 4))) % WORLD_W;
    const py = (hash(i + 1) * (WORLD_H - 120) + 60 + Math.sin(time * 0.6 + i) * 16);
    ctx.globalAlpha = 0.18 + hash(i + 3) * 0.28;
    ctx.fillStyle = "#fffaf0";
    ctx.beginPath();
    ctx.ellipse(px, py, 2.4, 1.3, time * 0.3 + i, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  for (const p of PLATEAUS) {
    drawPennant(ctx, p, time, alarm, "top");
    drawPennant(ctx, p, time, alarm, "bottom");
  }
}

function drawPennant(ctx, p, time, alarm, side) {
  const gap = 110;
  const gx = p.x + (p.w - gap) / 2;
  const x = gx - 18;
  const y = side === "bottom" ? p.y + p.h + 4 : p.y - 46;
  const wave = Math.sin(time * (alarm ? 8 : 3) + p.x * 0.01) * (alarm ? 0.55 : 0.35);
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = "#6d5344";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, 36);
  ctx.stroke();
  ctx.translate(0, 4);
  ctx.rotate(wave);
  ctx.fillStyle = alarm ? "#e23b3b" : FLAG[p.kind];
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(28, 8);
  ctx.lineTo(0, 16);
  ctx.closePath();
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.restore();
}

export function drawHangings(ctx, time, alarm) {
  const sway = Math.sin(time * (alarm ? 6 : 1.2)) * (alarm ? 0.28 : 0.16);
  ctx.save();
  ctx.translate(WORLD_W/2, 60);
  ctx.rotate(sway);
  ctx.strokeStyle = "#1b2430";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, -80);
  ctx.lineTo(0, 6);
  ctx.stroke();
  ctx.fillStyle = "#8b949e";
  ctx.beginPath();
  ctx.ellipse(0, 8, 18, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = alarm ? "#e23b3b" : "#7ec8f0";
  ctx.beginPath();
  ctx.ellipse(0, 4, 10, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#1b2430";
  ctx.stroke();
  ctx.restore();
}

export function drawPack(ctx, pack, time) {
  const bob = pack.ready ? Math.sin(time * 3 + pack.x * 0.01) * 3 : 0;
  ctx.save();
  ctx.translate(pack.x, pack.y + bob);
  if (!pack.ready) ctx.globalAlpha = 0.32;
  ctx.fillStyle = "rgba(50,30,20,0.16)";
  ctx.beginPath();
  ctx.ellipse(0, 16, 12, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#fffaf0";
  ctx.beginPath();
  ctx.roundRect(-13, -13, 26, 26, 6);
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.fillStyle = "#ef4d4d";
  ctx.fillRect(-3.2, -9, 6.4, 18);
  ctx.fillRect(-9, -3.2, 18, 6.4);
  ctx.restore();

  if (!pack.ready) {
    const pct = 1 - pack.timer / pack.wait;
    ctx.strokeStyle = "#67b85a";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(pack.x, pack.y, 20, -Math.PI / 2, -Math.PI / 2 + Math.max(0, pct) * Math.PI * 2);
    ctx.stroke();
  } else {
    const pulse = (time * 0.75 + pack.x * 0.01) % 1;
    ctx.save();
    ctx.globalAlpha = 1 - pulse;
    ctx.strokeStyle = "#ef4d4d";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(pack.x, pack.y, 16 + pulse * 18, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

// Paint the detailed mask once at double resolution for the whole horde.
let clownMask;
function makeClownMask() {
  const canvas = document.createElement("canvas");
  canvas.width = 144;
  canvas.height = 144;
  const c = canvas.getContext("2d");
  c.scale(2,2);
  c.translate(36,44);
  const oval = (x,y,w,h,color,angle=0) => {
    c.fillStyle = color;
    c.beginPath();
    c.ellipse(x,y,w,h,angle,0,Math.PI*2);
    c.fill();
  };
  for (const side of [-1,1]) {
    for (let i=0;i<7;i++) {
      const x = side*(18+Math.sin(i*.65)*7), y = -16+i*4;
      blob(c,x,y,7,6,0,i%2 ? "#b51736" : "#791333",1.6);
      oval(x-2,y-2,2.7,1.3,"#fb643f",-.5);
    }
  }
  blob(c,0,-1,20,21,0,"#efe6cb",2.4);
  // Bent striped party hat with a tarnished brass bell.
  c.save();
  c.translate(-5,-17);
  c.rotate(-.29);
  c.beginPath();
  c.moveTo(-11,1);
  c.lineTo(1,-21);
  c.lineTo(11,1);
  c.closePath();
  c.fillStyle = "#392345";
  c.fill();
  c.clip();
  c.fillStyle = "#ea3b43";
  for (let y=-19;y<2;y+=8) c.fillRect(-12,y,24,4);
  c.restore();
  blob(c,-10,-37,4,4,0,"#ffbe49",1.4);
  for (const side of [-1,1]) {
    c.save();
    c.scale(side,1);
    c.fillStyle = "#a51d41";
    c.beginPath();
    c.moveTo(5,-5);
    c.lineTo(13,-17);
    c.lineTo(11,-5);
    c.lineTo(13,6);
    c.closePath();
    c.fill();
    oval(8,-5,6.6,4.7,"#251627",-.42);
    glow(c,7,-5,7,"#ff381bbf");
    oval(7,-5,2.4,2.1,"#ffb326");
    oval(7,-5,.8,1.8,"#340e29");
    oval(6,-6,.7,.7,"#fffceb");
    oval(14,3,2,1.4,"#bf3050");
    c.restore();
  }
  c.beginPath();
  c.moveTo(-15,4);
  c.quadraticCurveTo(0,11,15,4);
  c.bezierCurveTo(11,21,-11,21,-15,4);
  c.fillStyle = "#240f21";
  c.fill();
  c.strokeStyle = "#ad1231";
  c.lineWidth = 3;
  c.stroke();
  for (let i=-3;i<=3;i++) {
    const x=i*3.1,y=8-i*i*.22;
    c.fillStyle = "#fff4d9";
    c.beginPath();
    c.moveTo(x-1.4,y);
    c.lineTo(x+.3,y+3.3+(i%2));
    c.lineTo(x+1.4,y);
    c.fill();
  }
  blob(c,0,1,5,4.5,0,"#e0193d",1.3);
  oval(-1,-1,1.7,1,"#ffe3bd");
  return canvas;
}

export function drawClown(ctx, c, time) {
  if (c.hp <= 0) return;
  clownMask ??= makeClownMask();
  const phase = time*10 + hash(String(c.id).charCodeAt(String(c.id).length-1))*6;
  const stride = Math.sin(phase);
  ctx.save();
  ctx.translate(c.x,c.y);
  ctx.fillStyle = "#27122e55";
  ctx.beginPath();
  ctx.ellipse(0,27,22,7,0,0,Math.PI*2);
  ctx.fill();
  for (const side of [-1,1]) {
    const step = side*stride;
    blob(ctx,side*10,23+step*4,9,5,side*.18,"#841537",2);
    limb(ctx,side*9,8,side*20,13-step*6,"#452849",8);
    blob(ctx,side*21,13-step*6,5,5,0,"#fff1c8",1.6);
  }
  ctx.translate(0,Math.cos(phase*2)*1.5);
  blob(ctx,0,10,14,13,0,c.tint || "#a52744",2);
  for (const x of [-10,-5,0,5,10]) blob(ctx,x,6-Math.abs(x)*.25,4,5,x*.06,"#ffe6b9",1);
  blob(ctx,0,16,3,3,0,"#412241",1);
  ctx.rotate(stride*.1+.12*Math.sin(phase*.31));
  ctx.drawImage(clownMask,-36,-54,72,72);
  ctx.restore();
}

export function drawCoin(ctx, coin, time) {
  if (coin.holder) return;
  const bob = Math.sin(time * 4 + coin.x) * 4;
  ctx.save();
  ctx.translate(coin.x, coin.y + bob);
  ctx.fillStyle = "rgba(90,60,20,0.28)";
  ctx.beginPath();
  ctx.ellipse(0, 24, 18, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#e2b43a";
  ctx.beginPath();
  ctx.arc(0, 0, 22, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.strokeStyle = "#fff1c2";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, 13, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = "#fff6d0";
  star(ctx, 0, 0, 5, 4, 8.5);
  ctx.fill();
  ctx.restore();
}

function groundShadow(ctx) {
  ctx.fillStyle = "rgba(50,30,20,0.22)";
  ctx.beginPath();
  ctx.ellipse(0, 18, 22, 7, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawGroundScout(ctx) {
  ctx.rotate(-0.55);
  ctx.fillStyle = "#6a3d24";
  ctx.beginPath();
  ctx.roundRect(-34, 2, 22, 14, 4);
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.fillStyle = "#3d6ea8";
  ctx.beginPath();
  ctx.roundRect(-28, -6, 62, 12, 4);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#1c2836";
  ctx.beginPath();
  ctx.roundRect(28, -4, 22, 8, 3);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#d7ecff";
  ctx.beginPath();
  ctx.roundRect(2, -14, 18, 8, 3);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#e2b43a";
  ctx.fillRect(-8, -5, 6, 10);
}

function drawGroundLauncher(ctx) {
  ctx.rotate(-0.4);
  ctx.fillStyle = "#6a3d24";
  ctx.beginPath();
  ctx.roundRect(-30, 4, 18, 16, 4);
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.fillStyle = "#6d8f4e";
  ctx.beginPath();
  ctx.roundRect(-18, -10, 48, 20, 8);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#3d4a32";
  ctx.beginPath();
  ctx.roundRect(22, -7, 16, 14, 6);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#f0843a";
  ctx.beginPath();
  ctx.arc(40, 0, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#e2b43a";
  ctx.fillRect(-4, -9, 8, 18);
}

function drawGroundFire(ctx, time) {
  const flicker = 0.85 + Math.sin(time * 10) * 0.15;
  ctx.fillStyle = "#f0843a";
  ctx.beginPath();
  ctx.moveTo(0, 18);
  ctx.quadraticCurveTo(-18, 4, -10, -8);
  ctx.quadraticCurveTo(-16, -20, 0, -26 * flicker);
  ctx.quadraticCurveTo(16, -20, 10, -8);
  ctx.quadraticCurveTo(18, 4, 0, 18);
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.fillStyle = "#ffb03a";
  ctx.beginPath();
  ctx.moveTo(-8, 10);
  ctx.quadraticCurveTo(-12, -2, 0, -14);
  ctx.quadraticCurveTo(12, -2, 8, 10);
  ctx.fill();
  ctx.fillStyle = "#fff4c2";
  ctx.beginPath();
  ctx.ellipse(0, 2, 4, 7, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawGroundShield(ctx) {
  ctx.fillStyle = "#e2b43a";
  ctx.beginPath();
  ctx.arc(0, 0, 20, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.fillStyle = "#7ec8ef";
  ctx.beginPath();
  ctx.arc(0, 0, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#fffaf0";
  ctx.beginPath();
  ctx.moveTo(0, -8);
  ctx.lineTo(3, -1);
  ctx.lineTo(10, 0);
  ctx.lineTo(3, 2);
  ctx.lineTo(0, 9);
  ctx.lineTo(-3, 2);
  ctx.lineTo(-10, 0);
  ctx.lineTo(-3, -1);
  ctx.closePath();
  ctx.fill();
}

function drawGroundBoard(ctx) {
  ctx.rotate(-0.4);
  ctx.fillStyle = "#f4d27a";
  ctx.beginPath();
  ctx.ellipse(0, 0, 22, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.fillStyle = "#ef6b4a";
  ctx.fillRect(-6, -2, 12, 4);
}

function drawGroundAk(ctx) {
  ctx.rotate(-0.5);
  ctx.fillStyle = "#8a5a32";
  ctx.beginPath();
  ctx.roundRect(-38, -3, 18, 12, 3);
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.fillStyle = "#2a3128";
  ctx.beginPath();
  ctx.roundRect(-22, -5, 46, 10, 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#171b1e";
  ctx.fillRect(20, -2.4, 20, 5);
  ctx.strokeRect(20, -2.4, 20, 5);
  ctx.fillStyle = "#c45c26";
  ctx.fillRect(8, -6.5, 5, 3);
  ctx.fillStyle = "#6a3d24";
  ctx.beginPath();
  ctx.roundRect(-18, 4, 8, 12, 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#3a342c";
  ctx.beginPath();
  ctx.moveTo(-4, 5);
  ctx.quadraticCurveTo(2, 20, 12, 16);
  ctx.quadraticCurveTo(6, 11, 3, 5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

function drawHeldAk(ctx, x, y, flash) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = tint("#8a5a32", flash);
  ctx.beginPath();
  ctx.roundRect(-10, -2, 12, 8, 2);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = tint("#2a3128", flash);
  ctx.beginPath();
  ctx.roundRect(-2, -3.4, 30, 7, 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = tint("#171b1e", flash);
  ctx.fillRect(26, -1.6, 16, 3.4);
  ctx.strokeRect(26, -1.6, 16, 3.4);
  ctx.fillStyle = tint("#c45c26", flash);
  ctx.fillRect(10, -5, 4, 2.4);
  ctx.fillStyle = tint("#4a4034", flash);
  ctx.beginPath();
  ctx.moveTo(4, 3.2);
  ctx.quadraticCurveTo(8, 15, 16, 12);
  ctx.lineTo(11, 3.2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawGroundLaser(ctx) {
  ctx.fillStyle = "#243044";
  ctx.beginPath();
  ctx.roundRect(-16, -6, 28, 12, 3);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = "#7ef0ff";
  ctx.beginPath();
  ctx.arc(14, 0, 4, 0, Math.PI * 2);
  ctx.fill();
}

function drawHeldBoard(ctx, x, y) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.6);
  drawGroundBoard(ctx);
  ctx.restore();
}

function drawHeldLaser(ctx, x, y) {
  ctx.save();
  ctx.translate(x, y);
  drawGroundLaser(ctx);
  ctx.restore();
}

const beachColors = {
  coconut:"#b86935", ball:"#ff5656", starfish:"#ff993c", shell:"#ff92bf", bubble:"#62dbff",
};

function beachRound(ctx,kind,r) {
  ctx.save();
  ctx.scale(r/10,r/10);
  const color = beachColors[kind];
  if (kind === "starfish") {
    star(ctx,0,0,5,5,11);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.stroke();
    blob(ctx,0,0,2,2,0,"#ffec93",1);
  } else if (kind === "shell") {
    for (let i=-2;i<=2;i++) blob(ctx,0,i*3,9,3,i*.29,i%2 ? color : "#ffe5cb",1);
  } else {
    blob(ctx,0,0,10,10,0,kind==="bubble" ? "#66dcff70" : color,1.5);
    if (kind==="ball") {
      for (let i=0;i<6;i++) {
        ctx.rotate(Math.PI/3);
        ctx.beginPath();
        ctx.moveTo(0,0);
        ctx.arc(0,0,9.5,0,Math.PI/3);
        ctx.fillStyle = ["#fff7dd","#20c2cf","#ffda59","#ff5443","#fff7dd","#ff5443"][i];
        ctx.fill();
      }
      blob(ctx,0,0,2,2,0,"#fff9ef",.6);
    } else if (kind==="coconut") {
      for (const [x,y] of [[-2,-2],[3,-2],[1,3]]) blob(ctx,x,y,1.6,1.6,0,"#502a29",.7);
    } else {
      ctx.strokeStyle = "#b8fbff";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(0,0,9,0,Math.PI*2);
      ctx.stroke();
    }
    ctx.fillStyle="#ffffffcc";
    ctx.beginPath();
    ctx.ellipse(-4,-5,3,1.3,-.65,0,Math.PI*2);
    ctx.fill();
  }
  ctx.restore();
}

function beachGun(ctx,kind,x,y) {
  ctx.save();
  ctx.translate(x,y);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  const barrel = (a,b,w,h,color) => {
    ctx.fillStyle=color;
    ctx.beginPath();
    ctx.roundRect(a,b,w,h,2);
    ctx.fill();
    ctx.stroke();
  };
  barrel(-7,1,6,9,"#594054");
  barrel(-13,-5,25,10,beachColors[kind]);
  if (kind==="shell") {
    for (const dy of [-5,0,5]) barrel(6,dy-2,12,4,"#ffe4b2");
  } else if (kind==="bubble") {
    blob(ctx,13,0,4,9,0,"#adfaff",1.8);
    blob(ctx,13,0,2,6,0,"#196088",1);
  } else {
    barrel(7,-4,10,8,"#33415c");
    barrel(14,-6,4,12,"#ffd76c");
  }
  beachRound(ctx,kind,8);
  ctx.restore();
}

export function drawPickup(ctx, item, time) {
  if (item.holder) return;
  if ((item.wait || 0) > 0) {
    ctx.save();
    ctx.translate(item.x, item.y);
    ctx.strokeStyle = "#e2b43a";
    ctx.lineWidth = 3;
    ctx.beginPath();
    const left = Math.min(0.999, Math.max(0.04, item.wait / 30));
    ctx.arc(0, 0, 16, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * left);
    ctx.stroke();
    ctx.font = "700 13px Fredoka, Trebuchet MS, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = INK;
    ctx.fillText(String(Math.ceil(item.wait)), 0, 1);
    ctx.restore();
    return;
  }
  const bob = Math.sin(time * 3 + item.x) * 4;
  ctx.save();
  ctx.translate(item.x, item.y + bob);
  glow(ctx,0,0,38,"#ffef9da8");
  groundShadow(ctx);
  if (beachColors[item.kind]) beachGun(ctx,item.kind,0,0);
  else if (item.kind === "sniper") drawGroundScout(ctx);
  else if (item.kind === "grenade") drawGroundLauncher(ctx);
  else if (item.kind === "fire") drawGroundFire(ctx, time);
  else if (item.kind === "board") drawGroundBoard(ctx);
  else if (item.kind === "laser") drawGroundLaser(ctx);
  else if (item.kind === "ak") drawGroundAk(ctx);
  else if (item.kind === "armor") drawGroundShield(ctx);
  else if (item.kind === "shield") drawGroundShield(ctx);
  else {
    ctx.fillStyle = "#fffaf0";
    ctx.beginPath();
    ctx.roundRect(-16, -16, 32, 32, 8);
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.fillStyle = item.color || "#e2b43a";
    ctx.beginPath();
    ctx.arc(0, 0, 7, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  ctx.font = "700 13px Fredoka, Trebuchet MS, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  ctx.lineWidth = 3;
  ctx.strokeStyle = "#fffaf0";
  ctx.strokeText(item.name, item.x, item.y - 34);
  ctx.fillStyle = INK;
  ctx.fillText(item.name, item.x, item.y - 34);
}

export function drawBullet(ctx, b) {
  if (b.color) {
    ctx.save();
    glow(ctx,b.x,b.y,19,b.color+"ad");
    if (beachColors[b.weapon] || ["fire","board","grenade"].includes(b.weapon)) {
      const length = 20/(Math.hypot(b.vx,b.vy)||1);
      ctx.strokeStyle = b.color;
      ctx.lineWidth = 5;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(b.x,b.y);
      ctx.lineTo(b.x-b.vx*length,b.y-b.vy*length);
      ctx.stroke();
    }
    ctx.restore();
  }
  if (beachColors[b.weapon]) {
    ctx.save();
    ctx.translate(b.x,b.y);
    ctx.rotate(b.weapon==="shell" ? Math.atan2(b.vy,b.vx) : b.life*10);
    beachRound(ctx,b.weapon,Math.max(7,b.r));
    ctx.restore();
    return;
  }
  if (b.weapon === "board") {
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate((b.spin || 0));
    ctx.fillStyle = "#f4d27a";
    ctx.beginPath();
    ctx.ellipse(0, 0, 16, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = "#ef6b4a";
    ctx.fillRect(-4, -2, 8, 4);
    ctx.restore();
    return;
  }
  if (b.weapon === "fire") {
    const mag = Math.hypot(b.vx, b.vy) || 1;
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.fillStyle = "rgba(255, 120, 40, 0.45)";
    ctx.beginPath();
    ctx.arc((-b.vx / mag) * 10, (-b.vy / mag) * 10, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ff7a22";
    ctx.beginPath();
    ctx.arc(0, 0, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#fff4c2";
    ctx.beginPath();
    ctx.arc(-2, -2, 3.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }
  if (b.weapon === "grenade") {
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.fillStyle = "#6d7a52";
    ctx.beginPath();
    ctx.arc(0, 0, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
    return;
  }
  if (b.weapon === "sniper") {
    const mag = Math.hypot(b.vx, b.vy) || 1;
    ctx.save();
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(b.x - (b.vx / mag) * 22, b.y - (b.vy / mag) * 22);
    ctx.lineTo(b.x, b.y);
    ctx.strokeStyle = b.color;
    ctx.lineWidth = 6;
    ctx.stroke();
    ctx.strokeStyle = "#fffaf0";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
    return;
  }
  const mag = Math.hypot(b.vx, b.vy) || 1;
  const nx = b.vx / mag;
  const ny = b.vy / mag;
  ctx.save();
  ctx.lineCap = "round";
  ctx.strokeStyle = b.color;
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(b.x - nx * 16, b.y - ny * 16);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();
  ctx.strokeStyle = "#fffaf0";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(b.x - nx * 8, b.y - ny * 8);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();
  ctx.restore();
}

export function drawParticle(ctx, p) {
  ctx.save();
  ctx.globalAlpha = Math.max(0, p.life / p.max);
  ctx.translate(p.x, p.y);
  ctx.rotate(p.rot || 0);
  ctx.fillStyle = p.color;
  if (p.kind === "spark") ctx.fillRect(-p.s / 2, -1.2, p.s, 2.4);
  else {
    ctx.beginPath();
    ctx.arc(0, 0, p.s, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function drawFloater(ctx, fl) {
  ctx.save();
  ctx.globalAlpha = Math.max(0, fl.life / fl.max);
  ctx.font = `700 ${fl.size || 16}px Fredoka, Trebuchet MS, sans-serif`;
  ctx.textAlign = "center";
  ctx.lineWidth = 3;
  ctx.strokeStyle = "#fffaf0";
  ctx.strokeText(fl.text, fl.x, fl.y);
  ctx.fillStyle = fl.color;
  ctx.fillText(fl.text, fl.x, fl.y);
  ctx.restore();
}

function limb(ctx, x1, y1, x2, y2, color, width) {
  ctx.lineCap = "round";
  ctx.strokeStyle = INK;
  ctx.lineWidth = width + 3;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

// Local +X follows the aim direction. Only the costume sways.
function drawBeachHead(ctx, look, flash, sway, recoil) {
  ctx.save();
  ctx.translate(-1 - recoil * .18, 0);
  ctx.rotate(sway * .065);
  ctx.lineJoin = "round";
  const suit = tint(look.body,flash);
  const trim = tint(look.accent,flash);
  const style = look.costume;
  function patch(color, ...points) {
    ctx.beginPath();
    ctx.moveTo(...points[0]);
    for (const point of points.slice(1)) ctx.lineTo(...point);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = INK;
    ctx.stroke();
  }
  function dot(x,y,r,color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x,y,r,0,Math.PI*2);
    ctx.fill();
  }
  if (style === "pineapple") {
    // Layered leaves follow the runner a fraction behind each stride.
    for (const i of [-2,2,-1,1,0]) {
      const tip = i*6 + sway*3;
      patch(i%2 ? "#32bd78" : "#91df57",[-7,-4],[-20,tip-4],[-27+Math.abs(i)*3,tip],[-16,tip+4],[-7,4]);
    }
  }
  if (style === "crab") {
    for (const side of [-1,1]) {
      ctx.save();
      ctx.scale(1,side);
      ctx.translate(-9,13);
      ctx.rotate(.18*side*sway);
      blob(ctx,0,3,6,6,0,"#ff5136",1.8);
      patch("#ff9851",[-5,4],[-5,10],[0,6],[5,10],[5,3]);
      ctx.restore();
    }
  }
  if (style === "flamingo") {
    for (let i=-1;i<=1;i++) {
      blob(ctx,-14,i*6+sway*2,9,4,-i*.48,i ? "#ff85b4" : "#fa376f",1.6);
    }
  }
  blob(ctx,0,0,15,14,0,suit,2.4);
  if (style === "shark") {
    blob(ctx,5,0,10,12,0,"#d4f7ff",1.4);
    patch("#3574db",[-3,-5],[-21,-4+sway*2],[-12,5],[0,5]);
    patch("#84dfff",[-4,-3],[-15,-2],[-8,1]);
    for (const side of [-1,1]) {
      dot(-2,side*10,2.5,INK);
      dot(-1,side*9.5,.9,"white");
      for (let i=0;i<3;i++) {
        const y=side*(2+i*3);
        patch("#fffcea",[11,y-1.6],[16-i*.6,y],[11,y+1.6]);
      }
    }
  } else if (style === "crab") {
    for (const side of [-1,1]) {
      const y = side*(10.5+sway);
      blob(ctx,-3,y,4.7,4.7,0,"#fff9db",1.6);
      dot(-1.6,y,2.2,INK);
      dot(-1,y-1,.8,"white");
    }
    blob(ctx,-7,-2,4,2,-.4,"#ffcf64",1);
  } else if (style === "flamingo") {
    blob(ctx,12,0,7,4,0,"#ffbb51",1.7);
    blob(ctx,18,0,3,3.8,0,INK,1);
    const y = -11+sway;
    for (let i=0;i<5;i++) {
      const a=i*Math.PI*.4;
      blob(ctx,-7+Math.cos(a)*4,y+Math.sin(a)*4,3.7,2.6,a,"#fff2d6",1);
    }
    dot(-7,y,2.6,"#ff9b14");
  } else if (crew[style]) {
    costume(ctx,style,suit,trim,sway,blob,patch,dot);
  } else {
    blob(ctx,-2,0,11,11,0,"#ffbf35",1.6);
    for (const x of [-7,-2]) for (const y of [-5,1,7]) {
      ctx.fillStyle = "#b7641e";
      ctx.beginPath();
      ctx.moveTo(x-2,y);
      ctx.lineTo(x,y-2);
      ctx.lineTo(x+2,y);
      ctx.lineTo(x,y+2);
      ctx.fill();
    }
  }
  // Mirrored sunglasses with a bright horizon and dark lower rim.
  ctx.fillStyle = INK;
  ctx.fillRect(5,-9,4,18);
  for (const side of [-1,1]) {
    const y = side*5.7;
    blob(ctx,7,y,5.2,5.6,side*.1,trim,1.8);
    blob(ctx,7,y,4.3,4.6,0,wash(ctx,y-5,y+5,look.visor,"#257a97","#141839"),1);
    ctx.strokeStyle = "#ffffffdb";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(4,y+.2);
    ctx.lineTo(7,y-2.8);
    ctx.stroke();
  }
  ctx.restore();
}

function drawGun(ctx, x, y, look, flash) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = tint("#2c3038", flash);
  ctx.beginPath();
  ctx.roundRect(1, 3.5, 7, 9, 2);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = tint(look.gun, flash);
  ctx.beginPath();
  ctx.roundRect(0, -4.5, 16, 9, 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = tint(look.gunTrim, flash);
  ctx.fillRect(6, -4.5, 3, 9);
  ctx.fillStyle = tint("#1c2026", flash);
  ctx.beginPath();
  ctx.roundRect(14, -2.4, 7, 5, 1.5);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawRifle(ctx, x, y, look, flash) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = tint("#6a3d24", flash);
  ctx.beginPath();
  ctx.roundRect(-2, 2, 9, 8, 2);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = tint(look.gun, flash);
  ctx.beginPath();
  ctx.roundRect(-6, -3.2, 34, 6.5, 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = tint("#1c2026", flash);
  ctx.fillRect(24, -2, 16, 4);
  ctx.strokeRect(24, -2, 16, 4);
  ctx.fillStyle = tint(look.gunTrim, flash);
  ctx.fillRect(8, -4.4, 10, 2.2);
  ctx.restore();
}

function drawLauncher(ctx, x, y, look, flash) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = tint("#3d4a38", flash);
  ctx.beginPath();
  ctx.roundRect(-2, 3, 8, 8, 2);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = tint("#6d7a52", flash);
  ctx.beginPath();
  ctx.roundRect(2, -5, 20, 10, 4);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = tint(look.gunTrim, flash);
  ctx.beginPath();
  ctx.arc(22, 0, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function heldKind(f) {
  const kind = f.slots?.[f.slot]?.kind;
  if (beachColors[kind]) return kind;
  if (kind === "sniper" || kind === "grenade" || kind === "fire" || kind === "board" || kind === "laser" || kind === "ak") return kind;
  return "pistol";
}

function drawHeldFlame(ctx, x, y) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = "#f0843a";
  ctx.beginPath();
  ctx.moveTo(0, 8);
  ctx.quadraticCurveTo(-8, 2, -4, -6);
  ctx.quadraticCurveTo(-7, -12, 0, -16);
  ctx.quadraticCurveTo(7, -12, 4, -6);
  ctx.quadraticCurveTo(8, 2, 0, 8);
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.fillStyle = "#fff4c2";
  ctx.beginPath();
  ctx.ellipse(0, 0, 2.4, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawKnife(ctx, x, y, swing) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-1.1 + swing * 2.1);
  ctx.fillStyle = "#e7eef6";
  ctx.beginPath();
  ctx.moveTo(0, -3);
  ctx.lineTo(26, -1.2);
  ctx.lineTo(28, 0.4);
  ctx.lineTo(0, 3.4);
  ctx.closePath();
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.fillStyle = "#c5d0dc";
  ctx.fillRect(8, -1.1, 12, 2);
  ctx.fillStyle = "#6a3d24";
  ctx.beginPath();
  ctx.roundRect(-9, -3.4, 11, 7, 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#f0c14e";
  ctx.fillRect(-1.5, -3.6, 2.4, 7.2);
  ctx.restore();
}

function drawSlash(ctx, x, y, swing) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.9 + swing * 1.5);
  ctx.strokeStyle = `rgba(255,250,240,${0.35 + swing * 0.55})`;
  ctx.lineWidth = 4;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.arc(0, 0, 16, -0.9, 0.8);
  ctx.stroke();
  ctx.restore();
}

function drawMuzzle(ctx, x, y) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = "#fff4c2";
  star(ctx, 0, 0, 6, 3, 9);
  ctx.fill();
  ctx.fillStyle = "#ffb03a";
  ctx.beginPath();
  ctx.arc(0, 0, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawAuras(ctx, f, time) {
  const coins = f.coins || 0;
  if (coins > 0) {
    const pulse = 0.82 + 0.18 * Math.sin(time * 4 + f.x);
    const radius = 18 + coins * 7;
    ctx.save();
    ctx.translate(f.x, f.y + 6);
    const glow = ctx.createRadialGradient(0, 0, 4, 0, 0, radius);
    glow.addColorStop(0, `rgba(255, 214, 90, ${0.16 + coins * 0.1})`);
    glow.addColorStop(1, "rgba(255, 214, 90, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = `rgba(226, 180, 58, ${(0.28 + coins * 0.16) * pulse})`;
    ctx.lineWidth = 1.5 + coins * 0.7;
    ctx.beginPath();
    ctx.ellipse(0, 6, 12 + coins * 5, 6 + coins * 1.6, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  if ((f.shield || 0) > 0) {
    const pulse = 0.72 + 0.28 * Math.sin(time * 3);
    ctx.save();
    ctx.translate(f.x, f.y);
    const glow = ctx.createRadialGradient(0, 0, 6, 0, 0, 42);
    glow.addColorStop(0, `rgba(110, 196, 255, ${0.34 * pulse})`);
    glow.addColorStop(1, "rgba(110, 196, 255, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 2, 42, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = `rgba(150, 214, 255, ${0.9 * pulse})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, 4, 30, 22, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

export function drawCharacter(ctx, f, time) {
  if (f.respawn > 0) return;
  glow(ctx,f.x+5,f.y+10,33,"#301c46aa");
  drawAuras(ctx, f, time);
  if (f.guard > 0) {
    ctx.save();
    ctx.translate(f.x,f.y);
    ctx.rotate(time*3);
    ctx.fillStyle = "#68ffff42";
    ctx.strokeStyle = "#bfffff";
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let i=0;i<6;i++) ctx.lineTo(39*Math.cos(i*Math.PI/3),39*Math.sin(i*Math.PI/3));
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  const look = f.look;
  const flash = f.hitFlash || 0;
  const dance = f.emote ? Math.sin(time*8) : 0;
  const bob = f.emote ? -Math.abs(dance)*3 : f.moving ? Math.cos(time * 20) * 1.35 : Math.sin(time * 2.4) * 0.65;
  const step = f.moving ? Math.sin(time * 10) : 0;

  ctx.save();
  if (f.invuln > 0) ctx.globalAlpha = 0.4 + 0.6 * (0.5 + 0.5 * Math.sin(time * 26));

  ctx.fillStyle = "rgba(50,35,20,0.2)";
  ctx.beginPath();
  ctx.ellipse(f.x, f.y + 16, 18, 8, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = f.isPlayer ? "#fffaf0" : look.body;
  ctx.globalAlpha *= f.isPlayer ? 0.95 : 0.4;
  ctx.lineWidth = f.isPlayer ? 3 : 2;
  ctx.beginPath();
  ctx.ellipse(f.x, f.y + 16, 22, 9, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  ctx.save();
  if (f.invuln > 0) ctx.globalAlpha = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(time * 26));
  ctx.translate(f.x, f.y + bob);
  ctx.rotate(f.angle + dance*.17);
  ctx.scale(1.22 * ((f.dodgeT || 0) > 0 ? 1.16 : 1), 1.22 * ((f.dodgeT || 0) > 0 ? 0.86 : 1));

  // Striped rescue float strapped across the back.
  ctx.save();
  ctx.translate(-15, step*1.3);
  ctx.rotate(step*.12);
  blob(ctx,0,0,6,12,0,tint(look.pack,flash),2);
  for (const side of [-1,1]) {
    blob(ctx,0,side*6,5.4,2.4,side*.22,"#fff5ce",1);
  }
  ctx.restore();

  const footA = step * 6;
  blob(ctx, -6 + footA, -12, 7, 4.6, 0.2, tint(look.boot, flash), 2);
  blob(ctx, -6 - footA, 12, 7, 4.6, -0.2, tint(look.boot, flash), 2);
  limb(ctx, -2, -7, -6 + footA, -12, tint(look.cloth, flash), 5);
  limb(ctx, -2, 7, -6 - footA, 12, tint(look.cloth, flash), 5);

  if (!f.emote) {
    limb(ctx, 0, -8, 12, -18, tint(look.cloth, flash), 5);
    blob(ctx, 14, -18, 4.6, 4.6, 0, tint(look.skin, flash), 2);
  }

  blob(ctx, 0, 0, 16, 13.5, 0, tint(look.body, flash), 3);
  blob(ctx, 3, 0, 8, 7.2, 0, tint(look.shade, flash), 2);

  ctx.fillStyle = "#fffaf0";
  ctx.beginPath();
  ctx.arc(4, 0, 4.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.fillStyle = tint(look.accent, flash);
  star(ctx, 4, 0, 5, 1.5, 3.1);
  ctx.fill();

  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.roundRect(1, -12, 5, 5, 1);
  ctx.roundRect(1, 7, 5, 5, 1);
  ctx.fill();

  blob(ctx, 2, -15, 9, 5.6, -0.35, tint(look.shade, flash), 2.5);
  blob(ctx, 2, 15, 9, 5.6, 0.35, tint(look.shade, flash), 2.5);
  ctx.fillStyle = tint(look.accent, flash);
  ctx.fillRect(-1, -16.2, 6, 2.2);
  ctx.fillRect(-1, 14, 6, 2.2);

  const sway = f.moving ? Math.sin(time*10-.55) : Math.sin(time*2.4)*.36;
  drawBeachHead(ctx, look, flash, sway, f.recoil || 0);

  if (f.emote) {
    for (const side of [-1,1]) {
      const x = -10+side*dance*8;
      const y = side*(25+Math.cos(time*8)*3);
      limb(ctx,0,side*15,x,y,tint(look.cloth,flash),5);
      blob(ctx,x,y,4.7,4.7,0,tint(look.skin,flash),2);
    }
  } else {
    limb(ctx, 4, 7, 14, 11, tint(look.cloth, flash), 5);
    blob(ctx, 14, 11, 4.8, 4.8, 0, tint(look.skin, flash), 2);
    if ((f.knifeT || 0) > 0) {
      const swing = 1 - f.knifeT / 0.34;
      drawSlash(ctx, 34, 6, swing);
      drawKnife(ctx, 16, 12, swing);
    } else {
      const kind = heldKind(f);
      const kick = f.recoil || 0;
      if (beachColors[kind]) {
        beachGun(ctx,kind,27-kick,10);
        if (kick>3) drawMuzzle(ctx,46-kick,10);
      } else if (kind === "sniper") {
        drawRifle(ctx, 16 - kick, 11, look, flash);
        if (kick > 3.2) drawMuzzle(ctx, 62 - kick, 11);
      } else if (kind === "grenade") {
        drawLauncher(ctx, 16 - kick, 11, look, flash);
      } else if (kind === "fire") {
        drawHeldFlame(ctx, 18 - kick * 0.4, 8);
      } else if (kind === "board") {
        drawHeldBoard(ctx, 16 - kick * 0.3, 10);
      } else if (kind === "laser") {
        drawHeldLaser(ctx, 16 - kick, 11);
      } else if (kind === "ak") {
        drawHeldAk(ctx, 14 - kick, 11, flash);
        if (kick > 2) drawMuzzle(ctx, 48 - kick, 11);
      } else {
        drawGun(ctx, 16 - kick, 11, look, flash);
        if (kick > 3.2) drawMuzzle(ctx, 40 - kick, 11);
      }
    }
  }

  ctx.restore();

  if (!f.name) return;
  const plateY = f.y - 50;
  ctx.font = "700 14px Fredoka, Trebuchet MS, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineWidth = 3;
  ctx.strokeStyle = "#fffaf0";
  ctx.strokeStyle = "#17233b";
  ctx.lineWidth = 4;
  ctx.strokeText(f.name, f.x, plateY);
  ctx.fillStyle = f.isPlayer ? "#ffe680" : "#ffffff";
  ctx.fillText(f.name, f.x, plateY);

  const bw = 48;
  const bh = 6;
  const pct = Math.max(0, f.hp / f.maxHp);
  const bx = f.x - bw / 2;
  const by = plateY + 12;
  ctx.fillStyle = "rgba(42,36,28,0.2)";
  ctx.beginPath();
  ctx.roundRect(bx, by, bw, bh, 3);
  ctx.fill();
  ctx.fillStyle = pct > 0.35 ? wash(ctx,by,by+bh,"#a4ff99","#14ba84") : "#ff535b";
  ctx.beginPath();
  ctx.roundRect(bx, by, Math.max(3, bw * pct), bh, 3);
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = INK;
  ctx.beginPath();
  ctx.roundRect(bx, by, bw, bh, 3);
  ctx.stroke();
  if ((f.shield || 0) > 0) {
    const sp = Math.max(0, Math.min(1, f.shield / 50));
    const ay = by + bh + 3;
    ctx.fillStyle = "rgba(47, 111, 191, 0.28)";
    ctx.beginPath();
    ctx.roundRect(bx, ay, bw, 3, 1.5);
    ctx.fill();
    ctx.fillStyle = "#7ec8ef";
    ctx.beginPath();
    ctx.roundRect(bx, ay, Math.max(3, bw * sp), 3, 1.5);
    ctx.fill();
  }
  if ((f.coins || 0) > 0) {
    ctx.font = "700 13px Fredoka, Trebuchet MS, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const label = `${f.coins}/4`;
    const lw = ctx.measureText(label).width + 16;
    const lx = f.x - lw / 2;
    const ly = by + 12;
    ctx.fillStyle = "#f4d56a";
    roundBox(ctx, lx, ly, lw, 16, 8);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.fillStyle = INK;
    ctx.fillText(label, f.x, ly + 8);
  }
  drawSay(ctx, f);
}

function wrapLines(ctx, text, maxW) {
  const words = String(text).split(" ");
  const lines = [];
  let line = "";
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (line && ctx.measureText(next).width > maxW) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
    if (ctx.measureText(line).width > maxW) {
      let chunk = "";
      for (const char of line) {
        if (ctx.measureText(chunk+char).width > maxW) {
          lines.push(chunk);
          chunk = "";
        }
        chunk += char;
      }
      line = chunk;
    }
  }
  if (line) lines.push(line);
  return lines.slice(0, 3);
}

function drawSay(ctx, f) {
  if (!f.say || f.say.life <= 0) return;
  ctx.save();
  ctx.globalAlpha = f.say.life < 0.45 ? Math.max(0, f.say.life / 0.45) : 1;
  ctx.font = "700 13px Fredoka, Trebuchet MS, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const lines = wrapLines(ctx, f.say.text, 168);
  const width = Math.min(220, Math.max(36, ...lines.map((line) => ctx.measureText(line).width)) + 16);
  const height = lines.length * 16 + 10;
  const x = f.x - width / 2;
  const y = f.y - 68 - height;
  ctx.fillStyle = "rgba(255,248,235,0.96)";
  roundBox(ctx, x, y, width, height, 10);
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(f.x - 6, y + height - 1);
  ctx.lineTo(f.x + 6, y + height - 1);
  ctx.lineTo(f.x, y + height + 7);
  ctx.closePath();
  ctx.fillStyle = "rgba(255,248,235,0.96)";
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = INK;
  lines.forEach((line, i) => {
    ctx.fillText(line, f.x, y + 12 + i * 16, width - 12);
  });
  ctx.restore();
}

let grainPattern = null;
function grain(ctx) {
  if (grainPattern) return grainPattern;
  const c = document.createElement("canvas");
  c.width = 140;
  c.height = 140;
  const g = c.getContext("2d");
  for (let i = 0; i < 700; i++) {
    const v = 70 + Math.random() * 150;
    g.fillStyle = `rgba(${v},${v},${v},${Math.random() * 0.16})`;
    g.fillRect(Math.random() * 140, Math.random() * 140, 1.3, 1.3);
  }
  grainPattern = ctx.createPattern(c, "repeat");
  return grainPattern;
}

function roundBox(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

export function musicButtonRect(cssH) {
  return { x: 276, y: cssH - 108, w: 78, h: 34 };
}

export function musicVolumeRect(cssH) {
  return { x: 360, y: cssH - 108, w: 110, h: 34 };
}

function drawMusicButton(ctx, cssH, muted, volume = 0.4) {
  const box = musicButtonRect(cssH);
  ctx.fillStyle = muted ? "rgba(255,248,235,0.88)" : "#fff4d2";
  roundBox(ctx, box.x, box.y, box.w, box.h, 12);
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.font = "700 13px Fredoka, Trebuchet MS, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = INK;
  ctx.fillText(muted ? "TYST" : "MUSIK", box.x + box.w / 2, box.y + box.h / 2);

  const bar = musicVolumeRect(cssH);
  const level = Math.max(0, Math.min(1, volume));
  ctx.fillStyle = "rgba(255,248,235,0.9)";
  roundBox(ctx, bar.x, bar.y, bar.w, bar.h, 12);
  ctx.fill();
  ctx.save();
  ctx.beginPath();
  ctx.rect(bar.x, bar.y, Math.max(8, bar.w * level), bar.h);
  ctx.clip();
  ctx.fillStyle = "#ffe08a";
  roundBox(ctx, bar.x, bar.y, bar.w, bar.h, 12);
  ctx.fill();
  ctx.restore();
  ctx.lineWidth = 3;
  ctx.strokeStyle = INK;
  roundBox(ctx, bar.x, bar.y, bar.w, bar.h, 12);
  ctx.stroke();
}

function abilityChip(ctx, x, y, label, ready, charged, w = 108) {
  const h = 28;
  ctx.fillStyle = ready ? "#fff4d2" : "rgba(255,248,235,0.82)";
  roundBox(ctx, x, y, w, h, 10);
  ctx.fill();
  if (!ready) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w * Math.max(0, Math.min(1, charged)), h);
    ctx.clip();
    ctx.fillStyle = "#ffe08a";
    roundBox(ctx, x, y, w, h, 10);
    ctx.fill();
    ctx.restore();
  }
  ctx.lineWidth = 2;
  ctx.strokeStyle = INK;
  roundBox(ctx, x, y, w, h, 10);
  ctx.stroke();
  ctx.font = "700 13px Fredoka, Trebuchet MS, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = INK;
  ctx.fillText(label, x + w / 2, y + h / 2);
}

function drawMatchHud(ctx, hud, cssW, cssH) {
  const phase = hud.phase || "play";
  if (phase === "hub" || phase === "result") {
    if (hud.prompt) {
      ctx.font = "700 20px Fredoka, Trebuchet MS, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.lineWidth = 4;
      ctx.strokeStyle = INK;
      ctx.strokeText(hud.prompt, cssW / 2, 120);
      ctx.fillStyle = "#fffaf0";
      ctx.fillText(hud.prompt, cssW / 2, 120);
    }
    return;
  }
  const left = Math.max(0, hud.matchLeft ?? 0);
  const m = Math.floor(left / 60);
  const s = Math.floor(left % 60);
  const clock = `${m}:${String(s).padStart(2, "0")}`;
  const label = phase === "alarm" ? `CLOWN ${clock}` : phase === "podium" ? `NYTT GAME ${clock}` : clock;
  ctx.font = "700 22px Fredoka, Trebuchet MS, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const w = ctx.measureText(label).width + 28;
  ctx.fillStyle = phase === "alarm" ? "rgba(255, 214, 214, 0.94)" : "rgba(255,248,235,0.92)";
  roundBox(ctx, cssW / 2 - w / 2, 54, w, 32, 12);
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.fillStyle = phase === "alarm" ? "#a32020" : INK;
  ctx.fillText(label, cssW / 2, 70);
  if (phase === "alarm") {
    const you = hud.clownYou || 0;
    const lead = hud.clownLead || 0;
    ctx.font = "700 46px Fredoka, Trebuchet MS, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const line = `DU ${you}    LEDAREN ${lead}`;
    const tw = ctx.measureText(line).width + 56;
    const by = cssH * 0.4;
    ctx.fillStyle = "rgba(255, 236, 236, 0.94)";
    roundBox(ctx, cssW / 2 - tw / 2, by - 36, tw, 72, 18);
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.strokeStyle = "#9a1414";
    ctx.stroke();
    ctx.fillStyle = "#7a1010";
    ctx.fillText(line, cssW / 2, by);
  }
  if ((hud.surf || 0) > 0) {
    ctx.font = "700 18px Fredoka, Trebuchet MS, sans-serif";
    ctx.fillStyle = "#ef6b4a";
    ctx.fillText(`SURF RUSH · ${Math.ceil(hud.surf)} s`, cssW / 2, 128);
  }
  if (hud.prompt) {
    ctx.font = "700 18px Fredoka, Trebuchet MS, sans-serif";
    ctx.fillStyle = "#fffaf0";
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4;
    ctx.strokeText(hud.prompt, cssW / 2, 150);
    ctx.fillText(hud.prompt, cssW / 2, 150);
  }
  if (hud.ctf) {
    ctx.font = "700 16px Fredoka, Trebuchet MS, sans-serif";
    ctx.fillStyle = "#166e6a";
    ctx.fillText(`${hud.ctf.teal || 0}`, cssW / 2 - 36, 96);
    ctx.fillStyle = "#a33b32";
    ctx.fillText(`${hud.ctf.coral || 0}`, cssW / 2 + 36, 96);
  }

  const slots = hud.slots || [];
  if (slots.length) {
    const chipW = 92;
    const gap = 8;
    const columns = Math.max(1,Math.floor((cssW-304)/(chipW+gap)));
    const width = Math.min(columns,slots.length)*(chipW+gap)-gap;
    const left = Math.max(285,(cssW-width)/2);
    const rows = Math.ceil(slots.length/columns);
    slots.forEach((slot, i) => {
      const x = left+(i%columns)*(chipW+gap);
      const y = cssH-56-(rows-1-Math.floor(i/columns))*43;
      const on = (slot.key ? slot.key - 1 : i) === hud.slot;
      ctx.fillStyle = on ? "#ffe08a" : "rgba(255,248,235,0.9)";
      roundBox(ctx, x, y, chipW, 36, 10);
      ctx.fill();
      ctx.lineWidth = on ? 3 : 2;
      ctx.strokeStyle = INK;
      ctx.stroke();
      ctx.fillStyle = INK;
      ctx.font = "700 12px Fredoka, Trebuchet MS, sans-serif";
      ctx.textAlign = "left";
      ctx.fillText(String(slot.label || slot.key || i + 1), x + 8, y + 18);
      ctx.textAlign = "center";
      ctx.font = "700 13px Fredoka, Trebuchet MS, sans-serif";
      ctx.fillText(slot.name, x + chipW / 2 + 4, y + 14, chipW - 28);
      if (slot.detail) {
        ctx.font = "600 11px Fredoka, Trebuchet MS, sans-serif";
        ctx.fillStyle = "#6b5844";
        ctx.fillText(slot.detail, x + chipW / 2 + 4, y + 28, chipW - 16);
      }
    });
  }

  if (hud.board && hud.rows?.length) {
    const board = [...hud.rows].sort((a, b) => b.frags - a.frags || (b.clowns || 0) - (a.clowns || 0) || a.deaths - b.deaths);
    const rowH = 36;
    const bh = 64 + board.length * rowH;
    const bw = 460;
    const bx = cssW / 2 - bw / 2;
    const by = cssH / 2 - bh / 2;
    ctx.fillStyle = "rgba(255,248,235,0.96)";
    roundBox(ctx, bx, by, bw, bh, 18);
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.fillStyle = INK;
    ctx.font = "700 22px Fredoka, Trebuchet MS, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(phase === "podium" ? "Slutresultat" : "Tavla", cssW / 2, by + 28);
    ctx.font = "700 14px Fredoka, Trebuchet MS, sans-serif";
    ctx.textAlign = "left";
    ctx.fillStyle = "#6b5844";
    ctx.fillText("Plats", bx + 18, by + 52);
    ctx.fillText("Namn", bx + 78, by + 52);
    ctx.textAlign = "right";
    ctx.fillText("Fraggar", bx + bw - 150, by + 52);
    ctx.fillText("Clowns", bx + bw - 70, by + 52);
    ctx.fillText("Död", bx + bw - 18, by + 52);
    board.forEach((row, i) => {
      const y = by + 64 + i * rowH + 16;
      if (row.isPlayer) {
        ctx.fillStyle = "rgba(255, 224, 138, 0.7)";
        roundBox(ctx, bx + 10, y - 14, bw - 20, 30, 8);
        ctx.fill();
      }
      ctx.fillStyle = INK;
      ctx.textAlign = "left";
      ctx.font = "700 16px Fredoka, Trebuchet MS, sans-serif";
      ctx.fillText(String(i + 1), bx + 24, y);
      ctx.fillStyle = row.color || INK;
      ctx.beginPath();
      ctx.arc(bx + 58, y, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = INK;
      ctx.fillText(row.name, bx + 74, y, 160);
      ctx.textAlign = "right";
      ctx.fillText(String(row.frags), bx + bw - 150, y);
      ctx.fillText(String(row.clowns || 0), bx + bw - 70, y);
      ctx.fillText(String(row.deaths), bx + bw - 18, y);
    });
  }

  if (phase === "podium" && hud.podium?.length) {
    const titles = ["Vinnare", "Andra", "Tredje"];
    hud.podium.slice(0, 3).forEach((row, i) => {
      ctx.save();
      ctx.translate(cssW / 2, cssH * 0.28 + i * 64);
      ctx.font = i === 0 ? "400 48px 'Lilita One', Fredoka, sans-serif" : "700 28px Fredoka, Trebuchet MS, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.lineWidth = 6;
      ctx.strokeStyle = INK;
      ctx.strokeText(`${titles[i]}  ${row.name}`, 0, 0);
      ctx.fillStyle = i === 0 ? "#ffcf4a" : "#fffaf0";
      ctx.fillText(`${titles[i]}  ${row.name}`, 0, 0);
      ctx.restore();
    });
  }
}

function drawChatLog(ctx, hud, cssW, cssH) {
  const lines = hud.chat || [];
  if (!lines.length) return;
  const x = 18;
  const w = 280;
  const rowH = 22;
  const pad = 8;
  let bottom = hud.touch ? 190 : cssH - 200;
  if (hud.roomCode) {
    const boxH = hud.shareLink ? 46 : 30;
    bottom = Math.min(bottom, cssH - 174 - boxH);
  }
  if (hud.chatOpen) bottom -= 48;
  const h = lines.length * rowH + pad;
  const y = bottom - h;
  ctx.fillStyle = "rgba(255,248,235,0.92)";
  roundBox(ctx, x, y, w, h, 12);
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.font = "700 13px Fredoka, Trebuchet MS, sans-serif";
  lines.forEach((line, i) => {
    const ly = y + pad / 2 + i * rowH + rowH / 2;
    const name = `${line.name}: `;
    ctx.fillStyle = "#c45c12";
    ctx.fillText(name, x + 10, ly);
    const nameW = ctx.measureText(name).width;
    ctx.fillStyle = INK;
    ctx.fillText(line.text, x + 10 + nameW, ly, Math.max(20, w - 20 - nameW));
  });
}

export function drawHud(ctx, hud, cssW, cssH) {
  const { player, feed, rows, time } = hud;

  if (hud.phase === "alarm" && !hud.calm) {
    const wave = 0.5 + 0.5 * Math.sin(time * 15);
    ctx.fillStyle = `rgba(190, 6, 14, ${0.2 + 0.48 * wave})`;
    ctx.fillRect(0, 0, cssW, cssH);
  }

  if (hud.vignette > 0.02) {
    const g = ctx.createRadialGradient(cssW / 2, cssH / 2, cssW * 0.28, cssW / 2, cssH / 2, cssW * 0.62);
    g.addColorStop(0, "rgba(255,40,40,0)");
    g.addColorStop(1, `rgba(170,24,24,${0.5 * hud.vignette})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, cssW, cssH);
  }

  if (player && !hud.touch) {
    const x = 18;
    const y = cssH - 118;
    ctx.fillStyle = "#191e3f59";
    roundBox(ctx,x,y+5,250,100,16);
    ctx.fill();
    ctx.fillStyle = wash(ctx,y,y+100,"#fffdf1f7","#ffe7bdf5");
    roundBox(ctx, x, y, 250, 100, 16);
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = INK;
    ctx.stroke();

    const dodgeCharges = player.dodgeCharges ?? 2;
    const dodgeFill = dodgeCharges >= 2 ? 1 : 1 - (player.dodgeCd || 0) / (player.dodgeCdMax || 2);
    abilityChip(ctx, x, y - 40, `SPACE ${dodgeCharges}`, dodgeCharges > 0 && dodgeFill >= 1, dodgeFill);
    abilityChip(ctx, x + 116, y - 40, "Q KNIV", true, 1);
    abilityChip(ctx, x, y - 74, "HÖGER KROK", (player.grappleCd || 0) <= 0, 1 - (player.grappleCd || 0) / 7.5, 132);
    abilityChip(ctx,x+140,y-74,"F PARAD",!player.guardCd,1-(player.guardCd || 0)/8,92);
    drawMusicButton(ctx, cssH, !!hud.musicMuted, hud.musicVolume);

    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.font = "700 20px Fredoka, Trebuchet MS, sans-serif";
    ctx.fillStyle = INK;
    ctx.fillText(player.name, x + 16, y + 16, player.streak > 0 ? 140 : 210);
    if (player.streak > 0) {
      ctx.textAlign = "right";
      ctx.font = "700 13px Fredoka, Trebuchet MS, sans-serif";
      ctx.fillStyle = player.streak >= 3 ? "#c45c12" : "#6b5844";
      ctx.fillText(`${player.streak} i rad`, x + 232, y + 16);
    }

    const pct = Math.max(0, player.hp / player.maxHp);
    const low = pct <= 0.3;
    const pulse = low ? 0.75 + 0.25 * Math.sin(time * 8) : 1;
    const shieldPct = Math.max(0, Math.min(1, (player.shield || 0) / 50));
    if (shieldPct > 0) {
      ctx.fillStyle = "rgba(42,36,28,0.12)";
      roundBox(ctx, x + 16, y + 34, 180, 8, 4);
      ctx.fill();
      ctx.fillStyle = "#7ec8ef";
      roundBox(ctx, x + 16, y + 34, Math.max(8, 180 * shieldPct), 8, 4);
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = "#2f6fbf";
      roundBox(ctx, x + 16, y + 34, 180, 8, 4);
      ctx.stroke();
    }
    ctx.fillStyle = "rgba(42,36,28,0.12)";
    roundBox(ctx, x + 16, y + 46, 180, 14, 7);
    ctx.fill();
    ctx.fillStyle = low ? `rgba(239,91,76,${pulse})` : hud.healFlash > 0 ? "#b6f27a" : "#7dce4a";
    roundBox(ctx, x + 16, y + 46, Math.max(8, 180 * pct), 14, 7);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = INK;
    roundBox(ctx, x + 16, y + 46, 180, 14, 7);
    ctx.stroke();

    ctx.font = "700 13px Fredoka, Trebuchet MS, sans-serif";
    ctx.fillStyle = INK;
    ctx.textAlign = "right";
    ctx.fillText(String(Math.ceil(player.hp)), x + 218, y + 53);
    ctx.textAlign = "left";
    ctx.fillStyle = "#6b5844";
    ctx.font = "600 15px Fredoka, Trebuchet MS, sans-serif";
    ctx.fillText(`Fraggar ${player.frags}   ·   Dödsfall ${player.deaths}`, x + 16, y + 78);

    if (hud.showCoins !== false) {
    const coins = player.coins || 0;
    const badge = `${coins}/4`;
    ctx.font = "700 28px Fredoka, Trebuchet MS, sans-serif";
    const badgeW = ctx.measureText(badge).width + 48;
    const bx = x + 262;
    const by = y + 22;
    ctx.fillStyle = coins > 0 ? "#f4d56a" : "rgba(255,248,235,0.96)";
    roundBox(ctx, bx, by, badgeW, 52, 14);
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = coins > 0 ? "#a97820" : INK;
    ctx.stroke();
    ctx.fillStyle = "#e2b43a";
    ctx.beginPath();
    ctx.arc(bx + 22, by + 26, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.fillStyle = "#fff6d0";
    star(ctx, bx + 22, by + 26, 5, 3, 6);
    ctx.fill();
    ctx.fillStyle = INK;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(badge, bx + 40, by + 26);
    }
  }

  if (hud.roomCode) {
    const line1 = "RUM " + hud.roomCode;
    const line2 = (hud.shareLink || "").replace(/^https?:\/\//, "");
    ctx.font = "700 15px Fredoka, Trebuchet MS, sans-serif";
    const w1 = ctx.measureText(line1).width;
    ctx.font = "600 13px Fredoka, Trebuchet MS, sans-serif";
    const w2 = line2 ? ctx.measureText(line2).width : 0;
    const w = Math.max(w1, w2) + 24;
    const h = line2 ? 46 : 30;
    const x = 18;
    const y = cssH - 166 - h;
    ctx.fillStyle = "rgba(255,248,235,0.92)";
    roundBox(ctx, x, y, w, h, 12);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.font = "700 15px Fredoka, Trebuchet MS, sans-serif";
    ctx.fillStyle = INK;
    ctx.fillText(line1, x + 12, y + 15);
    if (line2) {
      ctx.font = "600 13px Fredoka, Trebuchet MS, sans-serif";
      ctx.fillStyle = "#6b5844";
      ctx.fillText(line2, x + 12, y + 33);
    }
  }

  if (!hud.touch && rows?.length && !hud.lounge) {
    ctx.font = "700 14px Fredoka, Trebuchet MS, sans-serif";
    const w = 124;
    const h = 30;
    const gap = 8;
    const total = rows.length * (w + gap) - gap;
    let rx = cssW / 2 - total / 2;
    for (const row of rows) {
      ctx.fillStyle = row.isPlayer ? "#ffe08a" : "rgba(255,248,235,0.9)";
      roundBox(ctx, rx, 18, w, h, 12);
      ctx.fill();
      ctx.lineWidth = row.isPlayer ? 3 : 2;
      ctx.strokeStyle = INK;
      ctx.stroke();
      ctx.fillStyle = row.color;
      ctx.beginPath();
      ctx.arc(rx + 16, 33, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = INK;
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText(row.name, rx + 28, 33, 68);
      ctx.textAlign = "right";
      ctx.fillText(String(row.frags), rx + w - 10, 33);
      rx += w + gap;
    }
  }

  ctx.textAlign = "right";
  ctx.textBaseline = "middle";
  ctx.font = "700 22px Fredoka, Trebuchet MS, sans-serif";
  feed.forEach((item, i) => {
    ctx.globalAlpha = Math.min(1, item.life);
    const textW = Math.min(360, ctx.measureText(item.text).width);
    const rowH = 36;
    const pad = 14;
    const boxW = textW + pad * 2;
    const bx = cssW - 16 - boxW;
    const by = (hud.touch ? 104 : 70) + i * 44;
    ctx.fillStyle = "rgba(255,248,235,0.95)";
    roundBox(ctx, bx, by, boxW, rowH, 12);
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.fillStyle = item.color;
    ctx.fillText(item.text, cssW - 16 - pad, by + rowH / 2, textW);
  });
  ctx.globalAlpha = 1;

  if (hud.calloutT > 0 && hud.callout) {
    ctx.save();
    ctx.translate(cssW / 2, cssH * 0.24);
    ctx.globalAlpha = Math.min(1, hud.calloutT * 1.5);
    ctx.font = "400 46px 'Lilita One', Fredoka, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineWidth = 7;
    ctx.strokeStyle = INK;
    ctx.strokeText(hud.callout, 0, 0);
    ctx.fillStyle = hud.callout === "MONSTER KILL" ? "#ffcf4a" : "#ff7a62";
    ctx.fillText(hud.callout, 0, 0);
    ctx.restore();
  }

  if (hud.fragPop > 0) {
    const t = hud.fragPop;
    ctx.save();
    ctx.translate(cssW / 2, cssH * 0.22);
    ctx.globalAlpha = Math.min(1, t * 1.6);
    ctx.font = "400 64px 'Lilita One', Fredoka, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineWidth = 6;
    ctx.strokeStyle = INK;
    ctx.strokeText("FRAG", 0, 0);
    ctx.fillStyle = "#ffe08a";
    ctx.fillText("FRAG", 0, 0);
    ctx.restore();
  }

  if (hud.banner) {
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "400 58px 'Lilita One', Fredoka, sans-serif";
    ctx.lineWidth = 6;
    ctx.strokeStyle = "#fffaf0";
    ctx.strokeText(hud.banner, cssW / 2, cssH / 2 - 10);
    ctx.fillStyle = "#ef5b4c";
    ctx.fillText(hud.banner, cssW / 2, cssH / 2 - 10);
    ctx.font = "700 22px Fredoka, Trebuchet MS, sans-serif";
    ctx.fillStyle = INK;
    ctx.fillText(hud.bannerSub, cssW / 2, cssH / 2 + 36);
  }

  drawMatchHud(ctx, hud, cssW, cssH);
  if (!hud.touch) drawChatLog(ctx, hud, cssW, cssH);

  if (!hud.touch) {
    const hint = hud.phase === "hub" || hud.phase === "result" ? "WASD rör  ·  R dansa  ·  E starta  ·  Enter chatt" : "WASD rör  ·  1 pistol  ·  Högerklick krok  ·  Tab tavla  ·  Enter chatt";
    ctx.font = "600 15px Fredoka, Trebuchet MS, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const hintW = ctx.measureText(hint).width;
    ctx.globalAlpha = hud.hintStrong ? 0.96 : 0.78;
    ctx.fillStyle = "rgba(255,248,235,0.92)";
    roundBox(ctx, cssW / 2 - hintW / 2 - 14, cssH - 40, hintW + 28, 28, 14);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.fillStyle = INK;
    ctx.fillText(hint, cssW / 2, cssH - 26);
  }

  if (hud.crosshair) {
    const { x, y } = hud.crosshair;
    ctx.save();
    ctx.translate(x, y);
    ctx.strokeStyle = "#fffaf0";
    ctx.lineWidth = 4;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-11, 0); ctx.lineTo(-5, 0);
    ctx.moveTo(5, 0); ctx.lineTo(11, 0);
    ctx.moveTo(0, -11); ctx.lineTo(0, -5);
    ctx.moveTo(0, 5); ctx.lineTo(0, 11);
    ctx.stroke();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, 2, 0, Math.PI * 2);
    ctx.fillStyle = INK;
    ctx.fill();
    ctx.restore();
  }

  ctx.save();
  ctx.globalAlpha = 0.22;
  ctx.globalCompositeOperation = "multiply";
  ctx.fillStyle = grain(ctx);
  ctx.fillRect(0, 0, cssW, cssH);
  ctx.restore();
}

// Two woven lounge mats with sunset stripes and a fringe of tropical leaves.
function drawLounge(ctx) {
  ctx.save();
  for (const x of [345,1215]) {
    ctx.save();
    ctx.translate(x,520);
    ctx.rotate(x<780 ? -.14 : .14);
    glow(ctx,0,0,310,"#ffaf5455");
    for (let i=0;i<42;i++) {
      ctx.fillStyle = i%2 ? "#f6d5a5" : "#c49461";
      ctx.fillRect(-123+6*i,-167,3,334);
    }
    ctx.fillStyle = wash(ctx,-155,155,"#185560","#157f80","#174556");
    ctx.fillRect(-130,-155,260,310);
    for (const side of [-1,1]) {
      for (let i=0;i<4;i++) {
        ctx.fillStyle = ["#fff1c1","#ef8364","#f6bb62","#fff1c1"][i];
        ctx.fillRect(-130,side*(146-i*10)-2,260,i===1?8:3);
      }
    }
    ctx.fillStyle = "#ffb761";
    ctx.beginPath();
    ctx.arc(0,0,65,Math.PI,Math.PI*2);
    ctx.fill();
    for (let j=0;j<5;j++) {
      ctx.fillStyle = j%2 ? "#ff9472" : "#ffeab0";
      ctx.fillRect(-66+j*7,6+j*11,132-j*14,6);
    }
    ctx.restore();
    for (const y of [265,780]) {
      glow(ctx,x,y,125,"#ffb35777");
      blob(ctx,x,y,38,34,0,"#ce704d",3);
      blob(ctx,x,y,31,27,0,"#523747",2);
      for (let j=0;j<11;j++) {
        const a = j*2.4;
        const dx = Math.cos(a), dy = Math.sin(a);
        blob(ctx,x+dx*27,y+dy*27,28,10,a,["#1bb390","#64cf83","#267961"][j%3],1.6);
      }
      for (let j=0;j<5;j++) blob(ctx,x+Math.cos(j*1.257)*10,y+Math.sin(j*1.257)*10,10,7,j*1.257,"#ff6377",1);
      blob(ctx,x,y,6,6,0,"#ffe885",1);
    }
  }
  for (const x of [540,1020]) {
    ctx.beginPath();
    ctx.moveTo(x,205);
    ctx.quadraticCurveTo(x+(x<780?-90:90),465,x,724);
    ctx.strokeStyle = "#44263d";
    ctx.lineWidth = 3;
    ctx.stroke();
    for (let i=1;i<10;i++) {
      const k=i/10, a=x+(x<780?-180:180)*k*(1-k), b=205+519*k;
      const color = ["#ff907a","#ffda68","#7debd1"][i%3];
      glow(ctx,a,b,59,color+"85");
      blob(ctx,a,b,7,10,0,color,1.5);
      ctx.fillStyle="#fff6c1";
      ctx.fillRect(a-5,b-2,10,3);
    }
  }
  ctx.restore();
}

// The rail sits on the existing 36px collision strip. Bake it once with the deck.
function drawPierRail(c) {
  c.save();
  c.lineCap = "round";
  for (const [x,y,length,bays,turn] of [[0,0,HUB_W,10,0],[HUB_W,0,HUB_H,6,1],
                                         [HUB_W,HUB_H,HUB_W,10,2],[0,HUB_H,HUB_H,6,3]]) {
    c.save();
    c.translate(x,y);
    c.rotate(turn*Math.PI/2);
    const step = (length-36)/bays;
    c.fillStyle = wash(c,31,56,"#210f25ac","#26152a00");
    c.fillRect(0,31,length,25);
    c.fillStyle = wash(c,0,36,"#172337","#483038","#613431","#311d2c");
    c.fillRect(0,0,length,36);
    for (let i=0;i<bays;i++) {
      const u = 18+i*step;
      c.fillStyle = wash(c,5,26,"#ffe09b","#df9251","#a25435","#70382d");
      c.fillRect(u,5,step-2,21);
      c.fillStyle = "#ffc27388";
      c.fillRect(u,27,step,2);
      for (let j=0;j<7;j++) {
        c.fillStyle = j%2 ? "#5d242854" : "#ffd38066";
        c.fillRect(u+12+((i*33+j*17)%65),7+j*3,24+j*6,1);
      }
      c.beginPath();
      c.moveTo(u,14);
      c.quadraticCurveTo(u+step/2,36,u+step,14);
      for (const [width,color] of [[7,"#391e29"],[4,"#d18b50"],[2,"#ffe7a7"]]) {
        c.lineWidth = width;
        c.strokeStyle = color;
        if (width===2) c.setLineDash([3,5]);
        c.stroke();
      }
      c.setLineDash([]);
    }
    c.restore();
  }
  for (const [length,bays,vertical] of [[HUB_W,10,false],[HUB_H,6,true]]) {
    for (let i=vertical?1:0;i<=(vertical?bays-1:bays);i++) {
      const pos = 18+i*(length-36)/bays;
      for (const side of [18,(vertical?HUB_W:HUB_H)-18]) {
        const x=vertical?side:pos, y=vertical?pos:side;
        blob(c,x,y+4,17,14,0,"#492131",2);
        blob(c,x,y,17,15,0,"#bc693e",2);
        blob(c,x,y,13,11,0,"#ffc277",1.5);
        if (i%2===0) {
          blob(c,x,y,10,10,0,"#13666a",2);
          glow(c,x,y,70,"#ff973ca6");
          blob(c,x,y,7,7,0,"#ffed91",1);
          blob(c,x,y-1,4,4,0,"#fffde3",0);
        } else {
          blob(c,x,y,7,6,0,"#a45737",1);
          blob(c,x,y,4,4,0,"#7598a4",1);
        }
      }
    }
  }
  c.restore();
}

function drawRecordCorner(c) {
  c.save();
  c.translate(91,255);
  glow(c,0,0,118,"#25fdea65");
  function panel(w,top,bottom,r,fill) {
    roundBox(c,-w/2,top,w,bottom-top,r);
    c.fillStyle=fill;
    c.fill();
    c.lineWidth=2;
    c.strokeStyle=INK;
    c.stroke();
  }
  panel(90,-59,82,12,"#311b32aa");
  panel(88,49,74,7,"#803b38");
  panel(84,-74,65,[42,42,8,8],wash(c,-74,65,"#ffce70","#d64c50","#672349"));
  panel(74,-68,58,[37,37,5,5],"#62ffea");
  panel(61,-61,56,[30,30,4,4],"#252248");
  for (const r of [25,21,17,13,9]) blob(c,0,-31,r,r,0,r===9?"#ff537c":"#34325c",1);
  blob(c,0,-31,3,3,0,"#ffeda1",0);
  panel(64,-5,9,6,"#ffae43");
  for (let j=-3;j<=3;j++) {
    c.fillStyle="#fff6c1";
    c.fillRect(j*8-2,-2,4,7);
  }
  for (const x of [-15,15]) {
    blob(c,x,34,14,17,0,"#db7653",2);
    blob(c,x,34,11,14,0,"#352345",2);
    blob(c,x,34,6,7,0,"#eeae58",1);
  }
  c.restore();

  // Brass and enamel compass inlay, flush with the walkable boards.
  c.save();
  c.translate(121,512);
  for (const [r,color] of [[65,"#603340"],[61,"#dea257"],[56,"#163d51"],[42,"#288481"]])
    blob(c,0,0,r,r,0,color,1.5);
  for (let i=0;i<32;i++) {
    c.rotate(Math.PI/16);
    c.fillStyle="#ffdb8d";
    c.fillRect(-1,-53,2,i%4?5:10);
  }
  for (let i=0;i<8;i++) {
    c.rotate(Math.PI/4);
    for (const side of [-1,1]) {
      c.beginPath();
      c.moveTo(0,0);
      c.lineTo(side*10,-10);
      c.lineTo(0,i%2?48:31);
      c.closePath();
      c.fillStyle=side<0?"#ffe09c":i===3?"#ff5e58":"#b97040";
      c.fill();
      c.strokeStyle="#552e36";
      c.lineWidth=1;
      c.stroke();
    }
  }
  blob(c,0,0,9,9,0,"#ffc056",2);
  blob(c,0,0,5,5,0,"#32eada",1);
  c.restore();
}

export function buildHubCanvas() {
  const canvas = document.createElement("canvas");
  canvas.width = HUB_W;
  canvas.height = HUB_H;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#6a4630";
  ctx.fillRect(0, 0, HUB_W, HUB_H);
  boards(ctx,HUB_W,HUB_H);
  drawLounge(ctx);
  ctx.fillStyle = wash(ctx,648,848,"#782442","#be4051","#6f193e");
  ctx.fillRect(560, 648, 440, 200);
  ctx.strokeStyle = "#e2b43a";
  ctx.lineWidth = 8;
  ctx.strokeRect(572, 660, 416, 176);
  ctx.strokeStyle = "#ffe298";
  ctx.lineWidth = 2;
  ctx.setLineDash([6,5]);
  ctx.strokeRect(582,670,396,156);
  ctx.setLineDash([]);
  for (let i=0;i<8;i++) {
    ctx.save();
    ctx.translate(780,748);
    ctx.rotate(i*Math.PI/4);
    ctx.fillStyle = i%2 ? "#e78152" : "#ffd17c";
    ctx.beginPath();
    ctx.moveTo(-10,0);
    ctx.lineTo(0,i%2 ? 40 : 64);
    ctx.lineTo(10,0);
    ctx.fill();
    ctx.restore();
  }
  glow(ctx,780,210,345,"#59deff66");
  ctx.fillStyle = "#5c4030";
  ctx.fillRect(HUB_TV.x, HUB_TV.y + 150, HUB_TV.w, 54);
  ctx.fillStyle = "#2a241c";
  ctx.fillRect(HUB_TV.x + 20, HUB_TV.y, HUB_TV.w - 40, 150);
  ctx.strokeStyle = "#c4925a";
  ctx.lineWidth = 8;
  ctx.strokeRect(HUB_TV.x + 20, HUB_TV.y, HUB_TV.w - 40, 150);
  for (const beam of HUB_WOOD) {
    ctx.fillStyle = "#6b3a22";
    ctx.fillRect(beam.x, beam.y, beam.w, beam.h);
    ctx.fillStyle = "#c4925a";
    const lip = Math.max(4, Math.min(beam.w, beam.h) * 0.28);
    if (beam.w >= beam.h) ctx.fillRect(beam.x + 4, beam.y + 4, beam.w - 8, lip);
    else ctx.fillRect(beam.x + 4, beam.y + 4, lip, beam.h - 8);
    ctx.lineWidth = 3;
    ctx.strokeStyle = INK;
    ctx.strokeRect(beam.x, beam.y, beam.w, beam.h);
  }
  for (const y of [65,887]) {
    ctx.beginPath();
    ctx.moveTo(36,y);
    ctx.quadraticCurveTo(780,y+90,1524,y);
    ctx.strokeStyle = "#33253b";
    ctx.lineWidth = 3;
    ctx.stroke();
    for (let i=0;i<=18;i++) {
      if (y === 65 && i>=6 && i<=12) continue;
      const k=i/18, x=36+k*1488, py=y+180*k*(1-k);
      glow(ctx,x,py,104,"#ffab3899");
      ctx.fillStyle="#fff6bb";
      ctx.beginPath();
      ctx.arc(x,py+5,6,0,Math.PI*2);
      ctx.fill();
    }
  }
  const b = HUB_START;
  glow(ctx,b.x+b.w/2,b.y+b.h/2,120,"#ff713889");
  ctx.fillStyle = "#9a1e24";
  ctx.beginPath();
  ctx.roundRect(b.x, b.y, b.w, b.h, 14);
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.fillStyle = "#e23b3b";
  ctx.beginPath();
  ctx.roundRect(b.x + 4, b.y + 4, b.w - 8, b.h - 14, 12);
  ctx.fill();
  ctx.fillStyle = "#ffb4b0";
  ctx.beginPath();
  ctx.roundRect(b.x + 10, b.y + 6, b.w - 20, 12, 6);
  ctx.fill();
  ctx.fillStyle = "#fffaf0";
  ctx.font = "700 18px Fredoka, Trebuchet MS, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(b.label, b.x + b.w / 2, b.y + b.h / 2 - 2);
  drawPierRail(ctx);
  ctx.save();
  ctx.globalCompositeOperation = "destination-in";
  roundBox(ctx,0,0,HUB_W,HUB_H,17);
  ctx.fillStyle = "#fff";
  ctx.fill();
  ctx.restore();
  drawRecordCorner(ctx);
  ctx.fillStyle = "#f2c14e";
  ctx.beginPath();
  ctx.arc(1180, 160, 28, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#f0843a";
  ctx.beginPath();
  ctx.arc(HUB_DUMMY.x, HUB_DUMMY.y, HUB_DUMMY.r, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.fillStyle = "#fffaf0";
  ctx.beginPath();
  ctx.arc(HUB_DUMMY.x, HUB_DUMMY.y, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#3a342c";
  ctx.fillRect(HUB_HOOK.x - 6, HUB_HOOK.y - 6, 12, 28);
  return canvas;
}

export function drawBeachLife(ctx, scene) {
  const time = scene.time || 0;
  if (scene.place === "hub") {
    if (!scene.calm) motes(ctx,HUB_W,HUB_H,time);
    drawHubLife(ctx, scene);
    return;
  }
  const calm = !!scene.calm;
  const alarm = !!scene.alarm;
  ctx.save();
  const alarmFlash = alarm && !calm ? 0.34 + 0.3 * (0.5 + 0.5 * Math.sin(time * 15)) : 0.18;
  ctx.fillStyle = alarm ? `rgba(170, 8, 16, ${alarmFlash})` : "rgba(43, 38, 91, 0.10)";
  ctx.fillRect(0, 0, WORLD_W, WORLD_H);
  ctx.globalCompositeOperation = "lighter";
  LAMPS.forEach((lamp, i) => {
    const pulse = alarm && !calm ? 0.55 + Math.sin(time * 6 + i) * 0.45 : 0.85 + Math.sin(time * 1.4 + i) * 0.08;
    const color = alarm ? `rgba(255, 64, 48, ${0.22 * pulse})` : `rgba(255, 196, 90, ${0.28 * pulse})`;
    const g = ctx.createRadialGradient(lamp.x, lamp.y, 4, lamp.x, lamp.y, 150);
    g.addColorStop(0, color);
    g.addColorStop(1, "rgba(255,180,60,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(lamp.x, lamp.y, 150, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.restore();
  if (!calm) motes(ctx,WORLD_W,WORLD_H,time);
  for (const palm of PALMS) drawPalmFronds(ctx, calm ? 0 : time, scene.player, palm);
  for (const lagoon of LAGOONS) drawWater(ctx, calm ? 0 : time, lagoon);
  for (const cloud of scene.smokes || []) drawSmoke(ctx, cloud, time);
  for (const flag of scene.flags || []) drawFlag(ctx, flag, time);
  if (scene.beams?.length) {
    ctx.save();
    ctx.strokeStyle = "rgba(126, 240, 255, 0.9)";
    ctx.lineWidth = 4;
    for (const beam of scene.beams) {
      ctx.beginPath();
      ctx.moveTo(beam.x1, beam.y1);
      ctx.lineTo(beam.x2, beam.y2);
      ctx.stroke();
    }
    ctx.restore();
  }
}

function drawWater(ctx, time, lagoon) {
  const { x, y, rx, ry } = lagoon;
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.clip();
  ctx.lineCap = "round";
  for (let i=0;i<38;i++) {
    const a = x + (hash(i)*2-1)*rx + Math.sin(time+i)*6;
    const b = y + (hash(i+44)*2-1)*ry + Math.sin(time*1.6+i)*3;
    ctx.globalAlpha = .32+.27*Math.sin(time*2+i);
    ctx.strokeStyle = "#caffff";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(a,b);
    ctx.quadraticCurveTo(a+7,b+3,a+10+hash(i+9)*18,b);
    ctx.stroke();
  }
  ctx.restore();
}

function drawPalmFronds(ctx, time, player, palm) {
  const under = player && Math.hypot(player.x - palm.x, player.y - (palm.y - 20)) < 70;
  ctx.save();
  ctx.translate(palm.x, palm.y - 40);
  ctx.globalAlpha = under ? 0.35 : 1;
  ctx.fillStyle = "#45294c35";
  ctx.beginPath();
  ctx.ellipse(17,52,55,23,.22,0,Math.PI*2);
  ctx.fill();
  crown(ctx,time+palm.x);
  ctx.restore();
}

function drawSmoke(ctx, cloud, time) {
  const a = Math.max(0, Math.min(1, cloud.life / 4));
  ctx.save();
  ctx.globalAlpha = 0.55 * a;
  for (let i = 0; i < 7; i++) {
    const ox = Math.sin(time * 0.8 + i) * 18;
    const oy = Math.cos(time * 0.6 + i * 1.3) * 12;
    ctx.fillStyle = i % 2 ? "#d9dde2" : "#bfc6cc";
    ctx.beginPath();
    ctx.ellipse(cloud.x + ox, cloud.y + oy, 46 + i * 4, 32 + i * 2, i, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawFlag(ctx, flag, time) {
  ctx.save();
  ctx.translate(flag.x, flag.y);
  ctx.fillStyle = flag.team === "teal" ? "#2aa7a0" : "#ef6b4a";
  ctx.fillRect(-3, -28, 5, 36);
  ctx.beginPath();
  const wave = Math.sin(time * 4) * 3;
  ctx.moveTo(2, -28);
  ctx.lineTo(22, -20 + wave);
  ctx.lineTo(2, -12);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.stroke();
  if (flag.state === "dropped" && flag.left > 0) {
    ctx.strokeStyle = "#fffaf0";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 18, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0.04, flag.left / 5));
    ctx.stroke();
  }
  ctx.restore();
}

function drawHubLife(ctx, scene) {
  const time = scene.time || 0;
  if (!scene.calm) {
    ctx.save();
    ctx.translate(91,224);
    ctx.rotate(time*2.6);
    ctx.strokeStyle="#8ffbffab";
    ctx.lineWidth=3;
    for (const angle of [0,Math.PI]) {
      ctx.beginPath();
      ctx.arc(0,0,19,angle,angle+.65);
      ctx.stroke();
    }
    ctx.restore();
  }
  ctx.save();
  ctx.translate(1320, 180);
  ctx.rotate(time * 3);
  ctx.strokeStyle = "#5c4030";
  ctx.lineWidth = 4;
  for (let i = 0; i < 3; i++) {
    ctx.rotate((Math.PI * 2) / 3);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(26, 6);
    ctx.stroke();
  }
  ctx.restore();
  const tv = HUB_TV;
  ctx.save();
  const cx = tv.x+tv.w/2;
  ctx.fillStyle = wash(ctx,tv.y,tv.y+150,"#182348","#351e4d","#131b39");
  ctx.fillRect(tv.x+36,tv.y+16,tv.w-72,118);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const result = scene.result;
  if (result?.rows) {
    ctx.fillStyle = "#ffdb66";
    ctx.font = "700 24px Fredoka, sans-serif";
    ctx.fillText("★  VINNARE   "+result.title+"  ★",cx,tv.y+36,scene.tvWidth);
    ctx.font = "600 15px Fredoka, sans-serif";
    result.rows.forEach((row,i) => {
      ctx.fillStyle = i === 0 ? "#fff2b0" : "#e4faff";
      ctx.fillText((i+1)+".  "+row.name+"     "+row.frags+" fraggar   ·   "+row.deaths+" dödsfall",
        cx,tv.y+61+i*19,scene.tvWidth);
    });
  } else {
    ctx.fillStyle = "#ffda79";
    ctx.font = "38px 'Lilita One', Fredoka, sans-serif";
    ctx.fillText("BEACH CLUB",cx,tv.y+58,scene.tvWidth);
    ctx.fillStyle = "#9ceede";
    ctx.font = "600 17px Fredoka, sans-serif";
    ctx.fillText("Välkommen till stranden!",cx,tv.y+101,scene.tvWidth);
  }
  ctx.font = "700 16px Fredoka, sans-serif";
  ctx.fillStyle = "#fff1bd";
  ctx.fillText(scene.waiting ? "Väntar på "+scene.waiting+" vid vinstpallen" :
    (scene.touch ? "Tryck på Dansa för att fira!" : "Tryck R för att dansa!"),cx,tv.y+175,scene.tvWidth);
  ctx.restore();
  if (scene.prompt) {
    ctx.font = "700 16px Fredoka, Trebuchet MS, sans-serif";
    ctx.textAlign = "center";
    ctx.fillStyle = "#fffaf0";
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4;
    ctx.strokeText(scene.prompt, HUB_W / 2, HUB_H - 80);
    ctx.fillText(scene.prompt, HUB_W / 2, HUB_H - 80);
  }
}
