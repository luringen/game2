import {stormMage} from "./combat-rules.js";
import {elementArt} from "./elemental.js";
import {compass} from "./compass-ring.js";
import {bowLight} from "./sovereign-colors.js";
import {stunBadge,stunLeft} from "./stun-badge.js";
import {healthPlate} from "./campaign-feedback.js";
import {profiles} from "./captain-motion.js";
import {shadeWake} from "./dark-matter.js";
import {dizzyStars} from "./dragon-breath.js";
import {contact} from "./model-art.js";
import {drawMonk} from "./monk.js";
import {legendModels,drawAmora,drawSiren,drawRogue,drawKing,drawCorsair,drawEmber,drawRift,drawWick} from "./rift.js";
import {tempest,windTrail} from "./storm-weather.js";
import {stormFrame} from "./storm-assets.js";
import {stormRenderer,tempestReady} from "./graphics.js";
import {releaseTime} from "./sovereign.js";
import {paintTemple} from "./temple.js";
import {nightInlay,paintFittings} from "./night-deck.js";
import {embroidery} from "./nocturne.js";
import {flagship,shipLife,hullPath,kraken,hookWall,shipRig,shipAxes} from "./flagship.js";
import {muzzle,barrelLift,arcCore} from "./shot-art.js";
import {shuriken} from "./spell-art.js";
import {signatureGun,signatureEdge} from "./armory.js";
import {oak,rose,bulwark,lantern,mast,standard} from "./shipyard.js";
import {firearm,cutlass,weapon} from "./arsenal.js";
import {DM_PLATFORMS,DM_HOOK_WALLS,DM_CENTER,DM_X,DM_W,DM_H,DM_EDGE,DM_PACKS,DM_TIMBER,DM_PAD,DM_LAGOONS} from "./map.js";
import {saloonLife} from "./grounded.js";
import {cabinOutline,quarters} from "./quarters.js";
import {rankCrest} from "./rank-crest.js";
import {winter} from "./winter.js";
import { skull,deckProps,launcherArt,bombArt } from "./pirate.js";
import { drawCrystal, levelBar, POWER_WAIT } from "./power.js";
import { rug, furnishClub, arcadeScreens, clubFloor } from "./lounge.js";
import {kits,beamDuration} from "./heroes.js";
import { crew, pirateBody } from "./crew.js";
import { wash, glow, crown, sand, motes } from "./scenery.js";
import { WORLD_W, WORLD_H, WALL, terrain, wideDeck, FORT_WIDTH, PACK_SPOTS, PLATEAUS, itemPoint, SAND, ARENA, LAGOONS, LAMPS, sealWalls, HUB_W, HUB_H, INNER_X, INNER_W, HUB_DUMMY } from "./map.js";

const INK = "#242238";


export const LOOKS = crew;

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

// Spare effects and fittings stay on disk until a mode actually needs them.
for(const key of ["oak","compass","kraken","lantern","crystal","platform","stairs",
  "portrait","score","clock","panel","xp","blade","ward","flintlock","bullet","shield","dash","border"]){
  SPRITE_SRC[key]="img/combat/"+key+".png";
}
const templeArt=["guard","rose","dais","paving"];
for(const key of templeArt)SPRITE_SRC[key]="img/temple/"+key+".webp";
export function loadSprites(onReady) {
  const keys = Object.keys(SPRITE_SRC);
  let left = keys.length;
  for (const key of keys) {
    const img = new Image();
    img.onload = img.onerror = () => {
      if (img.naturalWidth) SPRITES[key] = img;
      if (--left <= 0)onReady?.();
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

import {battlefield,banner,stronghold} from "./forts.js";

export function deckFloor(ctx,w,h,zones){
    oak(ctx,w,h);
    ctx.save();
    for(const [x,y,name,hue] of zones){
      glow(ctx,x,y,340,hue+"36");
      ctx.textAlign="center";ctx.fillStyle=hue+"92";ctx.font="bold 23px Georgia";
      ctx.fillText(name,x,y);
      for(const d of [-1,1])ctx.fillRect(x+150*d-20,y-9,40,2);
    }
    ctx.restore();
}

export function deckCover(ctx,b,ghost=false){
  drawTimber(ctx,b);
  const x=b.x+b.w/2,y=b.y+b.h/2;
  lantern(ctx,x,y,ghost);
  glow(ctx,x,y,112,ghost?"#36b59b28":"#ffa23855");
}

export function flagshipFloor(ctx,w,h){
    oak(ctx,w,h,true);
    // Stain only the bare boards. Keep the lanterns and embroidered gold bright.
    ctx.save();ctx.globalCompositeOperation="multiply";
    ctx.fillStyle=wash(ctx,0,h,"#505574","#847e92","#9e939e","#847e92","#505574");
    ctx.fillRect(0,0,w,h);ctx.restore();
}

// Worn pigment baked into the boards, beneath the rug.
// Bake the engraving once at deck resolution. Use the small painted source
// for patina inside the metal, never as the enlarged silhouette.
function deckCompass(ctx,x,y){
  const stamp=document.createElement("canvas");
  stamp.width=stamp.height=1024;
  const c=stamp.getContext("2d"),tau=Math.PI*2;
  c.translate(512,512);c.lineJoin="round";
  function trace(path,ink,width){
    c.strokeStyle=ink;c.lineWidth=width;c.stroke(path);
  }
  function inlay(path,fill){
    trace(path,"#100e16",6);
    c.fillStyle=fill;c.fill(path);
    trace(path,"#f0c77e",1.7);
  }
  function band(radius,width,color){
    const ring=new Path2D();ring.arc(0,0,radius,0,tau);
    trace(ring,color,width);
  }
  band(342,19,"#15121b");band(342,14,"#7f5329");
  for(const r of [335,349,423])band(r,1.8,"#edc27a");
  for(let i=0;i<192;i++){
    c.rotate(tau/192);
    c.fillStyle=i%4?"#fbe4a0":"#fff2bf";
    c.fillRect(-1,339,2,i%4?5:9);
  }
  const short=new Path2D("M-34 -103 L0 -296 L34 -103Z");
  const point=new Path2D("M-61 -90 L0 -452 L61 -90Z");
  const jewel=new Path2D("M0 -501 L28 -449 L0 -411 L-28 -449Z");
  for(let i=0;i<8;i++){
    c.rotate(tau/8);
    c.save();c.rotate(tau/16);
    inlay(short,"#61381f");
    c.fillStyle="#a96c31";c.fill(new Path2D("M-32 -103L0 -288V-103Z"));c.restore();
  }
  for(let i=0;i<8;i++){
    c.save();c.rotate(i*tau/8);
    if(i%2)c.scale(.86,.87);
    const gold=c.createLinearGradient(-55,0,9,0);
    ["#603414","#af7636","#eac277","#805023"].forEach((v,j)=>gold.addColorStop(j/3,v));
    inlay(point,gold);
    const teal=c.createLinearGradient(0,0,46,0);
    teal.addColorStop(0,"#0a3436");teal.addColorStop(.68,"#247375");teal.addColorStop(1,"#112c33");
    c.fillStyle=teal;c.fill(new Path2D("M0 -90V-442L59 -90Z"));
    trace(new Path2D("M0 -91V-440"),"#ffdf94",2);
    inlay(jewel,"#10272e");
    c.fillStyle="#389d99";c.fill(new Path2D("M0 -490L20 -449L0 -422L-20 -449Z"));
    c.fillStyle="#9ae6d8";c.fill(new Path2D("M0 -490V-449H-20Z"));
    c.fillStyle="#155259";c.fill(new Path2D("M0 -422V-449H20Z"));
    c.restore();
  }
  if(SPRITES.compass){
    c.globalCompositeOperation="source-atop";c.globalAlpha=.27;
    c.drawImage(SPRITES.compass,-512,-512,1024,1024);c.globalAlpha=1;
  }
  let seed=97;
  const rand=()=> (seed=seed*16807%2147483647)/2147483647;
  c.rotate(-.114);c.globalCompositeOperation="destination-out";
  c.fillStyle="#0004";
  for(let i=0;i<7200;i++)c.fillRect(rand()*1024-512,rand()*1024-512,1+rand()*8,.6+rand()*1.5);
  ctx.save();ctx.globalAlpha=.64;ctx.drawImage(stamp,x-512,y-512);ctx.restore();
}

function shipRug(c,x,y,w,h){
  c.save();c.translate(x,y);
  const a=w/2,b=h/2,center=w===h;
  c.fillStyle=wash(c,-b,b,"#190e25","#391d42","#301637","#190d23");
  c.shadowColor="#12091999";c.shadowBlur=4;c.shadowOffsetY=2;
  c.fillRect(-a,-b,w,h);c.shadowColor="transparent";
  for(let i=-b;i<b;i+=3){c.fillStyle="#11062330";c.fillRect(-a,i,w,1)}
  for(let i=-a+3;i<a;i+=4){
    c.fillStyle=i%3?"#c89551":"#80512f";
    for(const d of [-1,1])c.fillRect(i,d*b,2,d*(4+Math.abs(i%4)));
  }
  c.strokeStyle="#ba9056";c.lineWidth=1.6;
  c.strokeRect(-a+4,-b+4,w-8,h-8);
  if(center){
    for(const inset of [25,29]){
      c.beginPath();c.roundRect(-a+inset,-b+inset,w-2*inset,h-2*inset,16);
      c.strokeStyle=inset===25?"#af7845":"#eec483";
      c.setLineDash(inset===25?[]:[3,2]);c.stroke();
    }
  }else c.strokeRect(-a+17,-b+17,w-34,h-34);
  for(const d of [-1,1]){
    c.fillStyle="#cc995e";
    for(let i=-a+11;i<a;i+=16)c.fillRect(i,d*(b-10),7,1.7);
    for(let i=-b+11;i<b;i+=16)c.fillRect(d*(a-10),i,1.7,7);
    for(const e of [-1,1]){
      if(center){glow(c,d*(a-21),e*(b-14),100,"#ff973644");continue}
      c.save();c.scale(d,e);c.translate(a-17,b-17);
      c.fill(new Path2D("M0 0H-32L-14 -7L-19 -19L-7 -14L0 -32Z"));c.restore();
    }
  }
  c.restore();
}
// Place the lanterns just inside the two horizontal beams, in ship-local axes.
const deckLights=DM_HOOK_WALLS.filter(b=>b.angle===0).map(b=>({
  x:DM_H-b.cy+Math.sign(b.cy-DM_CENTER[1])*44,y:b.cx-DM_PAD
}));

function battleFloor(c,w,h,harbor){
  const wood=SPRITES.oak;
  if(!wood)return flagshipFloor(c,w,h);
  c.save();
  // Fit the repeating boards to the deck in world units, independent of zoom.
  const tile=c.createPattern(wood,"repeat");
  tile.setTransform(new DOMMatrix().rotate(-6.5).scale(.49));
  c.fillStyle=tile;c.fillRect(0,0,w,h);
  c.fillStyle=harbor?"#101c3230":wash(c,0,h,"#03081992","#0b102b60","#100b2040","#0b102b60","#03081992");
  c.fillRect(0,0,w,h);
  c.globalCompositeOperation="screen";
  for(const p of DM_PLATFORMS){
    for(const d of [-1,1]){
      c.save();c.translate(p.cx-DM_X+d*(harbor?162:224),p.cy);c.scale(.34,1);
      glow(c,0,0,335,"#1389b63b");c.restore();
    }
  }
  c.restore();
}

function deckLamp(c,w,h){
  if(!SPRITES.lantern)return lantern(c,0,0);
  glow(c,0,8,h*1.35,"#ff882c72");
  c.drawImage(SPRITES.lantern,-w/2,-h/2,w,h);
}

export function buildRoomCanvas(mode = "dm", mapId = "beach") {
  const canvas = document.createElement("canvas");
  canvas.width = mode==="dm"?DM_W:wideDeck(mode)?FORT_WIDTH:WORLD_W;
  const dm=mode==="dm";
  canvas.height = dm?DM_H:WORLD_H;
  const ctx = canvas.getContext("2d");

  const harbor=dm&&mapId==="harbor";
  const club = dm||mapId === "riviera";
  if(dm&&!harbor&&SPRITES.kraken&&SPRITES.lantern&&templeArt.every(k=>SPRITES[k])){
    paintTemple(ctx,SPRITES,hullPath);
    return canvas;
  }
  if(dm){ctx.translate(-DM_X,0);ctx.save();ctx.clip(hullPath);shipAxes(ctx)}
  if(dm)ctx.translate(0,DM_PAD);
  if(wideDeck(mode)){battlefield(ctx,mode,drawTimber,drawPierRail);return canvas}
  const CRATES=terrain(mode);
  if (dm && club) {
    ctx.save();ctx.resetTransform();
    // Use the cabin's plank direction, oak stain and embroidered furnishings.
    battleFloor(ctx,DM_W,DM_H,harbor);
    ctx.translate(-DM_X,0);
    const [cx,cy]=DM_CENTER;
    if(harbor){
      for(const p of DM_PLATFORMS){
        ctx.save();ctx.translate(p.cx,p.cy+19);ctx.scale(.72,1.22);
        glow(ctx,0,0,249,"#02051cda");ctx.restore();
      }
    }else nightInlay(ctx);
    embroidery(ctx,cx,cy,true);
    deckCompass(ctx,cx,cy);
    if(SPRITES.kraken)ctx.drawImage(SPRITES.kraken,cx-176,cy-176,352,352);
    else shipRug(ctx,cx,cy,342,342);
    for(const {x,y} of DM_PACKS.slice(0,4)){
      ctx.save();ctx.translate(x,y);
      if(x===cx)ctx.rotate(Math.PI/2);
      shipRug(ctx,0,0,136,206);ctx.restore();
    }
    if(harbor){for(const wall of DM_HOOK_WALLS)hookWall(ctx,wall)}
    else paintFittings(ctx,SPRITES);
    ctx.restore();

    if(!SPRITES.kraken)kraken(ctx,1220,672);
  } else if (club) clubFloor(ctx);
  else {
    drawGrass(ctx);
    drawGrassDecor(ctx);
    drawFacilityFloor(ctx);
    drawArena(ctx);
  }
  if(!dm){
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
  }
  ctx.save();
  ctx.shadowColor = "#42234670";
  ctx.shadowBlur = 14;
  ctx.shadowOffsetX = 7;
  ctx.shadowOffsetY = 12;
  ctx.fillStyle = "#51244244";
  for (const box of CRATES) {
    ctx.fillRect(box.x, box.y, box.w, box.h);
  }
  ctx.restore();

  ctx.save();
  if(dm)ctx.translate(0,-DM_PAD);
  for (const spot of dm?[]:PACK_SPOTS) {
    ctx.fillStyle = "#f4e7c8";
    ctx.beginPath();
    ctx.arc(spot.x, spot.y, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = "#2f6f4a";
    ctx.stroke();
  }


  ctx.restore();
  for (const crate of CRATES) drawFurniture(ctx, crate);
  if(!dm)for (const lagoon of LAGOONS) drawLagoonBase(ctx, lagoon);
  if(club&&!dm)deckProps(ctx,dm?DM_PAD:0);
  if (!club) for (const wall of sealWalls()) {
    const x = wall.x < WORLD_W/2 ? wall.x + wall.w : wall.x - 12;
    for (let y = WALL; y < WORLD_H-WALL; y += 104) {
      drawTimber(ctx,{x,y,w:12,h:104});
    }
  }
  for(const lamp of dm?deckLights:LAMPS){
    if(!dm){drawLampPost(ctx,lamp);continue}
    ctx.save();ctx.translate(lamp.x,lamp.y);ctx.rotate(Math.PI/2);
    deckLamp(ctx,23,48);ctx.restore();
  }

  if (club) {
    ctx.save();
    if(dm){
      ctx.translate(0,-DM_PAD);
      for(const b of DM_TIMBER){
        ctx.save();ctx.translate(b.x+b.w/2,b.y+b.h/2);ctx.rotate(Math.PI/2);
        deckLamp(ctx,b.h+2,b.w);ctx.restore();
      }
    }
    else {
      ctx.translate(INNER_X,0);
      drawPierRail(ctx,INNER_W,WORLD_H);
      winter(ctx,false);
    }
    ctx.restore();
  } else {
    drawWalls(ctx);
    drawPosters(ctx);
  }
  if(dm)ctx.translate(0,-DM_PAD);
  if(dm){ctx.restore();ctx.save();shipAxes(ctx);flagship(ctx,!harbor);ctx.restore();return canvas}
  ctx.fillStyle = wash(ctx,0,canvas.height,"#744d9133","#ffd06d12","#3b266a42");
  ctx.fillRect(0,0,WORLD_W,canvas.height);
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

function drawPlateauArt(ctx, p, escape) {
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
    for (const x of [p.x,p.x+p.w-28]){
      if(escape){
        for(const y of [p.y,p.y+p.h-36])drawTimber(ctx,{x,y,w:28,h:36});
        ctx.fillStyle="#54323a";ctx.fillRect(x-9,p.y+36,46,88);
        for(let i=0;i<8;i++){
          ctx.fillStyle=i%2?"#bb794d":"#dc9e60";
          ctx.fillRect(x-8,p.y+37+11*i,44,9);
        }
        ctx.fillStyle="#79ffec";ctx.fillRect(x+11,p.y+43,5,74);
      }else drawTimber(ctx,{x,y:p.y,w:28,h:p.h});
    }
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

export function drawTimber(ctx, {x,y,w,h}) {
  ctx.save();
  ctx.translate(x,y);
  if (h>w) {
    ctx.translate(w,0);
    ctx.rotate(Math.PI/2);
    [w,h] = [h,w];
  }
  ctx.fillStyle = wash(ctx,0,h,"#bf915e","#785039","#4b3025","#21191a");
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

const deckTiles=new Map();
export function drawRoomLife(ctx, time, alarm, escape=false) {
  const { x, y, w, h } = ARENA;
  const pulse = 0.5 + 0.5 * Math.sin(time * (alarm ? 5.5 : 1.5));
  ctx.save();
  ctx.strokeStyle = alarm
    ? `rgba(255, 236, 170, ${0.35 + pulse * 0.45})`
    : `rgba(255, 241, 194, ${0.25 + pulse * 0.35})`;
  ctx.lineWidth = 6;
  ctx.beginPath();
  if(escape)ctx.roundRect(x + 8, y + 8, w - 16, h - 16, 12);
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

  if(!escape)return;
  for(const p of PLATEAUS){
    const padX=70,padY=90;
    if(!deckTiles.has(p)){
      const tile=document.createElement("canvas");
      tile.width=p.w+2*padX;tile.height=p.h+2*padY;
      const c=tile.getContext("2d");
      c.translate(padX-p.x,padY-p.y);
      drawPlateauArt(c,p,true);
      deckTiles.set(p,tile);
    }
    ctx.save();ctx.translate(p.x+p.w/2,p.y+p.h/2);
    if(p.vertical)ctx.rotate(Math.PI/2);
    ctx.drawImage(deckTiles.get(p),-p.w/2-padX,-p.h/2-padY);
    ctx.restore();
    drawPennant(ctx, p, time, alarm, "top");
    drawPennant(ctx, p, time, alarm, "bottom");
  }
}

export function drawPennant(ctx, p, time, alarm, side) {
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

export function drawPack(ctx, pack, time) {
  const bob = pack.ready ? Math.sin(time * 3 + pack.x * 0.01) * 3 : 0;
  ctx.save();
  ctx.translate(pack.x, pack.y + bob);
  if(pack.wait===18){
    glow(ctx,0,0,46,pack.ready?"#55ffbf88":"#150f2b88");
    if(!pack.ready){
      ctx.font="bold 14px sans-serif";ctx.textAlign="center";ctx.fillStyle="#fff";
      ctx.fillText(Math.ceil(pack.timer)+"s",0,-21);
    }
  }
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
  weapon(ctx,"knife",-18,0);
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
  weapon(ctx,kind==="bubble"?"arc":"grenade",-22,0);
  beachRound(ctx,kind,8);
  ctx.restore();
}

export function drawPickup(ctx, item, time, level = 1) {
  if (item.holder) return;
  if ((item.wait || 0) > 0) {
    ctx.save();
    ctx.translate(item.x, item.y);
    ctx.fillStyle="#071a30e0";ctx.beginPath();ctx.arc(0,0,18,0,Math.PI*2);ctx.fill();
    ctx.strokeStyle = item.wait<2?"#63ffde":"#ffd279";
    ctx.lineWidth = 3;
    ctx.beginPath();
    const left = Math.min(0.999, Math.max(0.04, item.wait / POWER_WAIT));
    ctx.arc(0, 0, 16, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * left);
    ctx.stroke();
    ctx.font = "700 13px Fredoka, Trebuchet MS, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#fff4d9";
    ctx.fillText(String(Math.ceil(item.wait)), 0, 1);
    ctx.restore();
    return;
  }
  drawCrystal(ctx,item,time,level,SPRITES.crystal);
}

export function drawBullet(ctx, b) {
  if(b.color && b.vx!=null){
    ctx.save();ctx.translate(b.x,b.y);ctx.rotate(Math.atan2(b.vy,b.vx));
    const length=b.weapon==="sniper"?132:b.weapon==="shell"?44:63;
    const wake=ctx.createLinearGradient(-length,0,0,0);
    wake.addColorStop(0,"#00000000");wake.addColorStop(.8,b.color);wake.addColorStop(1,"white");
    ctx.globalCompositeOperation="screen";ctx.globalAlpha*=.78;ctx.fillStyle=wake;
    ctx.beginPath();ctx.moveTo(-length,0);ctx.lineTo(0,-5);ctx.lineTo(0,5);ctx.fill();
    for(let i=1;i<6;i++)ctx.fillRect(-i*length/6,Math.sin(i*13+b.life*8)*7,4,1.3);
    ctx.restore();
  }
  if(b.weapon==="sniper" || b.weapon==="ak"){
    const heavy=b.weapon==="sniper", length=heavy?115:44;
    ctx.save();ctx.translate(b.x,b.y);ctx.rotate(Math.atan2(b.vy,b.vx));
    ctx.lineCap="round";
    for(const [color,w] of [[b.color+"60",heavy?22:10],[heavy?"#c472ff":"#41fbed",heavy?10:4],["white",heavy?4:1.6]]){
      ctx.beginPath();ctx.moveTo(-length,0);ctx.lineTo(0,0);ctx.lineWidth=w;ctx.strokeStyle=color;ctx.stroke();
    }
    glow(ctx,0,0,heavy?30:14,"#dffaffbe");
    ctx.restore();return;
  }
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
  if (b.weapon === "grenade")return bombArt(ctx,b);
  const mag = Math.hypot(b.vx, b.vy) || 1;
  const nx = b.vx / mag;
  const ny = b.vy / mag;
  ctx.save();
  ctx.lineCap = "round";
  const trail=ctx.createLinearGradient(b.x-nx*37,b.y-ny*37,b.x,b.y);
  trail.addColorStop(0,"transparent");trail.addColorStop(1,b.color||"#ffe482");
  ctx.strokeStyle=trail;ctx.lineWidth=9;
  ctx.beginPath();ctx.moveTo(b.x-nx*37,b.y-ny*37);ctx.lineTo(b.x,b.y);ctx.stroke();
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
  ctx.strokeStyle = fl.outline||"#fffaf0";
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

function heldKind(f) {
  const kind = f.slots?.[f.slot]?.kind;
  if (kind==="arc"||beachColors[kind]) return kind;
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

function bladeSwing(ctx,swing,phantom){
  drawSlash(ctx,34,6,swing);
  cutlass(ctx,swing,phantom);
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

function stormCloud(c,time,breath){
  c.save();
  c.translate(0,8-2*breath);
  const curl=Math.sin(time*3);
  for(let i=0;i<8;i++){
    const x=[-11,11,-7,7,0,3,-2,-6][i]+curl*(i>4?2:.6);
    const y=[0,0,3,3,4,8,11,10][i]+Math.sin(time*4+i);
    const r=[4,4,6,6,7,5,3,2][i];
    const mist=c.createRadialGradient(x-1,y-r*.45,0,x,y,r);
    mist.addColorStop(0,"#a9cbff");mist.addColorStop(.4,"#646fc7");
    mist.addColorStop(.85,"#30245f");mist.addColorStop(1,"#495fd800");
    c.fillStyle=mist;c.fillRect(x-r,y-r,2*r,2*r);
  }
  c.globalAlpha*=.55+.4*Math.sin(time*8);
  c.beginPath();c.moveTo(-14,0);c.lineTo(-8,5+curl);c.lineTo(-9,2);
  c.lineTo(-3,6);c.lineTo(3,5);c.lineTo(7,8+curl);c.lineTo(6,5);c.lineTo(14,1);
  c.strokeStyle="#429fff";c.lineWidth=1.6;c.stroke();
  c.strokeStyle="#daffff";c.lineWidth=.65;c.stroke();
  c.restore();
}

// All boots and gauntlets share the crew foot and grip pivots.
// Leather highlight, base, trim, seam, scale, fitting.
const kitTrim={
  echo:["#a26394","#352235","#ffcc65","#c498aa",1,"buckle"],
  rook:["#6d3543","#211824","#ffd264","#fc4361",1.08,"buckle"],
  pearl:["#8083c8","#181d43","#fff2dc","#b4edff",.94,"lace"],
  riptide:["#27b3cb","#142447","#fbc462","#89fdff",1,"gem"],
  hex:["#b75dda","#411755","#ffb962","#db90fa",1,"gem"],
  brine:["#86daff","#213676","#a1faff","#b8bdff",.95,"gem"],
  astra:["#beda6b","#23514a","#ffda93","#ffecca",1.14,"talon"],
  tick:["#bb7743","#38231d","#ffbf59","#5affd8",.95,"buckle"],
  jet:["#879839","#242931","#b6ff36","#acca62",.92,"lace"],
  dredge:["#d79953","#473032","#fbd683","#66e0d3",1.13,"plate"],
  jarl:["#61bcff","#0b214c","#b0c9df","#a2eeff",1.1,"gem"],
  wick:["#1ff795","#122224","#c39e68","#baffd9",.96,"gem"]
};
const highBoot=new Path2D("M-4 -5 Q-1 -6 3 -5 L4 -2 Q7 -1 6 2 Q5 5 -4 4 Q-6 3 -5 0Z");
const platedBoot=new Path2D("M-5 -5 L4 -5 4 -2 6 0 6 3 4 4 -5 4 -6 2Z");
const palm=new Path2D("M-5 -2 L-2 -3 Q1 -5 3 -3 Q5 0 3 3 Q1 4 -2 3 L-5 2Z");
const inset=new Path2D("M0 -4 L2 -2 0 0 -2 -2Z");
function drawBoot(c,key,toe,back,flash){
  const [shine,base,metal,seam,size,type]=kitTrim[key];
  c.translate(toe,0);c.scale(size,size);
  if(type==="talon"){
    c.rotate(-.43*toe);
    c.lineWidth=.85;c.strokeStyle="#162735";
    c.fillStyle=wash(c,-5,4,"#bad663","#56974f","#1b453f");
    c.beginPath();c.ellipse(0,-.7,5.6,4.7,-.08,0,Math.PI*2);c.fill();c.stroke();
    for(let i=-1;i<=1;i++){
      c.fillStyle="#266b5a";c.beginPath();c.ellipse(i*2.7,-1.7,1.1,1.3,0,0,7);c.fill();
      c.save();c.translate(i*3,1-back);c.rotate(-i*.26);c.scale(.79,.74*(1-.79*back));
      c.fillStyle=wash(c,-2,4,"#f7be76","#fff6ca","#925039");
      c.beginPath();c.moveTo(-1.6,0);c.quadraticCurveTo(0,-3,1.6,0);
      c.quadraticCurveTo(1.7,2,.5,4-back*2);c.quadraticCurveTo(-1.5,2,-1.6,0);c.fill();c.stroke();c.restore();
    }
    return;
  }
  const path=type==="plate"?platedBoot:highBoot;
  c.fillStyle=wash(c,-5,4,shine,tint(base,flash),"#120e20");
  c.strokeStyle=INK;c.lineWidth=1.3;c.fill(path);c.stroke(path);
  c.strokeStyle=wash(c,-4,2,"#ffe494",base,metal);c.lineWidth=.85;
  c.beginPath();c.moveTo(-4,-3);c.quadraticCurveTo(0,-1,3,-3);c.stroke();
  c.strokeStyle=shine;c.beginPath();c.moveTo(-4,2);c.quadraticCurveTo(2,4,5,2);c.stroke();
  c.globalAlpha*=1-back;
  c.globalAlpha*=.78;
  c.strokeStyle=metal;
  if(type==="gem"){
    c.fillStyle=seam;c.fill(inset);c.stroke(inset);
  }else if(type==="lace"){
    c.beginPath();c.moveTo(-2,-3);c.lineTo(2,0);c.moveTo(2,-3);c.lineTo(-2,0);c.stroke();
  }else if(type==="plate"){
    c.fillStyle=wash(c,-1,3,metal,shine,base);c.fillRect(-4,-1,9,3);
    c.fillStyle=seam;for(let i=-1;i<=1;i++)c.fillRect(3*i,0,1,1);
  }else c.strokeRect(-1.5,-3,2.4,2);
  c.strokeStyle=seam;c.beginPath();c.moveTo(1,0);c.lineTo(3,.3);c.stroke();
}

function wickMist(c,t,breath,walk){
  c.save();c.translate(0,6-2*breath);
  glow(c,0,5,16,"#00de8075");
  for(let i=-2;i<=2;i++){
    const x=i*4,tip=x+Math.sin(t*4+i)*4-6*walk,y=10-Math.abs(i)*1.4+Math.sin(t*5+i*3)*2;
    c.fillStyle=wash(c,-1,y,"#061a17","#075043","#00ec83a3","#6dffb800");
    c.beginPath();c.moveTo(x-4,-3);
    c.bezierCurveTo(x-5,4,tip+3,y-3,tip-3,y);
    c.bezierCurveTo(tip+6,y-2,x+1,2,x+4,-3);c.fill();
  }
  c.restore();
}

function drawCrewMember(ctx,look,f,angle,step,breath,flash,time,sky) {
  const xAim=Math.cos(angle),yAim=Math.sin(angle);
  const run=f.runWeight??(f.moving?1:0);
  const gait=look.key==="astra"&&f.hero?.storm>0?0:f.gait??(f.moving?1:0);
  const idle=1-gait;
  const cast=f.castAge==null?0:Math.sin(Math.PI*f.castAge/.38);
  const brace=f.brace??(f.wall?1:0);
  const walkX=f.walkX??(f.moving?xAim:0),walkY=f.walkY??(f.moving?yAim:0);
  const lunge=f.lunge??(f.dodgeT>0?1:0);
  const kick=f.kick??Math.min(1,(f.recoil||0)/7);
  const slashTime=f.saber?time-f.swingAt:f.knifeT;
  const slash=slashTime>0&&slashTime<.34?Math.sin(Math.PI*slashTime/.34):0;
  const stride=step*(1-lunge*.65)*(f.airborne?.12:1);
  const reach=slash*3-kick*2.7+cast*2.2;
  ctx.save();
  ctx.scale(1.27,1.27);
  const back=Math.max(0,Math.min(1,-yAim*2));
  if(look.key!=="wick"&&!look.floating){
    // Plant the supporting foot while the other boot lifts and passes it.
    for(const d of [-1,1]){
      const swing=d*stride;
      const lift=Math.max(0,d*Math.cos(f.stride??time*10))*gait;
      const travel=6+run*3.5;
      const tuck=f.airborne?3+d:0;
      const x=d*(6+brace-2*Math.abs(walkX))+swing*walkX*travel-walkX*lunge*6;
      const y=13+swing*walkY*travel*.76-lift*(3+run*2.5)-lunge*3+tuck;
      const kneeX=(x+d*5)*.5+walkX*lift*3;
      limb(ctx,d*5,5,kneeX,8-lift*2,tint(look.cloth,flash),6);
      limb(ctx,kneeX,8-lift*2,x,y,tint(look.cloth,flash),5);
      ctx.save();ctx.translate(x,y);ctx.rotate(-swing*walkX*.32);
      const toe=xAim*idle+walkX*gait;
      ctx.scale(1-.2*back,1);
      if(kitTrim[look.key]){
        ctx.scale(d,1);
        drawBoot(ctx,look.key,d*toe,back,flash);
        ctx.restore();
        continue;
      }
      blob(ctx,toe,0,6,4.2,0,tint(look.boot,flash),1.6);
      ctx.globalAlpha*=1-back;
      blob(ctx,0,-1,4,1.3,0,"#a46132",.6);
      blob(ctx,toe,-1,1.5,1.5,0,"#ffcc65",.5);
      ctx.restore();
    }
  }
  ctx.translate((f.strafe||0)*1.3,brace*3+(f.land||0)*5);
  ctx.scale(1+.045*brace,1-.09*brace-.1*(f.land||0));
  ctx.translate(xAim*reach+walkX*(1.4+lunge*3),yAim*reach+walkY*1.3+lunge*2-cast*2+brace*1.4);
  ctx.rotate(walkX*(.04+run*.055+lunge*.14)+breath*idle*.019-kick*xAim*.1+(f.turnLean||0)*.09+slash*xAim*.12);
  ctx.scale(1+breath*idle*.017+lunge*.06+cast*.035,1-breath*idle*.014-lunge*.13-brace*.035);
  if(look.key==="tick"){
    ctx.save();ctx.translate(-xAim*7,6);
    ctx.scale(-xAim+.2*yAim,1);ctx.rotate(.2*Math.sin(time*5)+step*.18);
    ctx.fillStyle=wash(ctx,-9,9,"#f9be51","#d45c19","#672331");
    ctx.strokeStyle=INK;ctx.lineWidth=.9;
    ctx.beginPath();ctx.moveTo(0,0);ctx.bezierCurveTo(8,3,14,-13,28,-5);
    ctx.quadraticCurveTo(25,-5,22,1);ctx.lineTo(22,-1);
    ctx.bezierCurveTo(17,8,7,9,0,4);ctx.closePath();ctx.fill();ctx.stroke();
    ctx.save();ctx.clip();ctx.fillStyle=wash(ctx,-8,4,"#fffdf2","#ffe6b7","#bd855b");
    ctx.beginPath();ctx.moveTo(12,-10);ctx.lineTo(16,-4);ctx.lineTo(11,-5);
    ctx.lineTo(17,0);ctx.lineTo(13,-1);ctx.lineTo(19,5);ctx.lineTo(30,4);ctx.lineTo(30,-10);ctx.fill();
    ctx.strokeStyle="#fff6c77a";ctx.lineWidth=.6;
    for(let j=0;j<4;j++){
      ctx.beginPath();ctx.moveTo(4+j*2,3+j*.6);ctx.quadraticCurveTo(12,2+j,20+j,-6+j*.4);ctx.stroke();
    }
    ctx.restore();
    ctx.restore();
  }
  if(look.floating)stormCloud(ctx,time,breath);
  if(look.key==="wick")wickMist(ctx,time,breath,walkX);
  pirateBody(ctx,look,stride,breath,flash,time,sky,angle,f.viewIndex);
  if(look.key==="jet"&&yAim>-.2){
    for(const d of [-1,1]){
      if(d*xAim<-.65)continue;
      const x=xAim*6+d*5,y=-14+step*.5;
      glow(ctx,x,y,5,"#12fff9df");
      blob(ctx,x,y,2,1.1,d*.31,"#73fffa",.25);
    }
  }
  if(look.key==="riptide"){
    const wave=f.spell==="e"&&cast>0?cast:0;
    for(const d of [-1,1]){
      const x=d*(11+3*Math.abs(yAim))+xAim*wave*9,y=wave*yAim*8;
      glow(ctx,x,y,10+wave*11,"#31faffaa");
      for(let j=0;j<3;j++){
        const a=time*4+j*2.094+d,r=5+wave*4;
        blob(ctx,x+Math.cos(a)*r,y+Math.sin(a)*r,1.7,.75,a+1.57,"#afffff",.1);
      }
    }
  }
  ctx.restore();
}

// The glow follows the casting focus while the shaft stays fixed in the grip.
const fork=new Path2D("M-12 0 Q-6 -10 5 -8 L10 -11 Q7 -4 -5 -3 L-8 0Z");
const crescent=new Path2D("M-11 0 Q-5 -14 10 -7 Q-2 -8 -4 0Z");
function castFocus(c,hex,kick,t,age){
  const light=hex?"#dd98ff":"#81fff5", trim=hex?"#bd8446":"#7bbada";
  c.translate(36-kick,9);
  c.fillStyle="#10152b";c.fillRect(-28,-3,20,6);
  c.fillStyle=trim;c.fillRect(-27,-2,18,2);
  for(let x=-19;x<-10;x+=4)c.fillRect(x,-3,2,6);
  for(let i=0;i<2;i++){
    c.scale(1,-1);c.lineWidth=2;c.strokeStyle="#151222";
    c.stroke(hex?crescent:fork);
    c.fillStyle=wash(c,-9,0,"#ffffd3",trim,"#4c3241");c.fill(hex?crescent:fork);
  }
  c.translate(2+1.4*Math.sin(t*4),0);
  glow(c,0,0,16+18*Math.max(0,1-(age??1)*4),light+"ac");
  c.beginPath();c.arc(0,0,4.7,0,Math.PI*2);
  c.fillStyle=wash(c,-5,5,"#fff",light,hex?"#601393":"#046393");c.fill();
  if(hex){c.fillStyle="#23103b";c.fillRect(-1,-3,2,6)}
  c.fillStyle="white";c.fillRect(-2,-3,1.8,1.8);
  c.rotate(t*3);c.fillStyle=light;
  for(let i=0;i<3;i++){c.rotate(Math.PI*2/3);c.fillRect(7,-1,2,2)}
}

const styles={
  riptide:["#43e4ff",1,1.05],wick:["#1ff795",1,.7],rook:["#ff596a",-1,1.3],hex:["#d07aff",1,1.1],
  pearl:["#b5caff",-1,.6],brine:["#6df4ff",-1,1],dredge:["#ff612e",1,1.4]
};
// Joint and weapon share one local coordinate system. The forehand
// tracks the sliding action while the trigger hand stays on the grip.
function glove(c,x,y,look){
  if(kitTrim[look.key]){
    const [shine,base,metal,seam,size,type]=kitTrim[look.key];
    c.save();c.translate(x,y);c.scale(size,size);
    c.fillStyle=wash(c,-4,3,shine,base,"#191324");
    c.strokeStyle=INK;c.lineWidth=1.2;c.fill(palm);c.stroke(palm);
    c.fillStyle=wash(c,-3,3,"#ffe5a7",shine,metal);
    c.fillRect(-4,-3,1.8,6);
    if(type==="gem"||type==="plate"){
      c.fillStyle=seam;c.fillRect(-3.9,-1,1.6,2);
    }
    c.strokeStyle=seam;c.lineWidth=type==="plate"?1:.6;c.lineCap="round";
    c.beginPath();
    for(let i=-1;i<=1;i++){c.moveTo(.6,i*1.65);c.lineTo(2.8,i*1.5)}
    c.stroke();c.restore();return;
  }
  blob(c,x,y,3.8,3.4,0,look.cloth,1.3);
  c.fillStyle=look.accent;c.fillRect(x-2,y-2,1,4);
  c.fillStyle="#ffffff78";c.fillRect(x,y-2,2,1);
}

function recordMuzzle(c,f){
  const matrix=f.shotView.multiply(c.getTransform());
  f.muzzle={at:f.firedAt,x:matrix.e,y:matrix.f,id:f.shotId,count:f.pellets};
  f.shotView=null;
}

function equipped(c,f,look,t,col,weight,grip){
  const sniper=f.gunSlot==="r"&&t-f.voidAt<1.55&&!(f.swapAt>f.voidAt);
  const kind=sniper?"sniper":f.hero.weapon===2?"shell":"pistol";
  const elapsed=Math.max(0,t-(f.firedAt??-10));
  const duration=sniper?1.55:kind==="shell"?.95:.5;
  const phase=Math.min(1,Math.max(0,elapsed/duration));
  const cycle=Math.sin(phase*Math.PI);
  const kick=weight*({sniper:7,shell:6,ak:2.6,arc:4,pistol:3.5}[kind])*
    Math.pow(Math.max(0,1-elapsed/Math.min(.2,duration)),2);
  const swap=Math.sin(Math.PI*Math.min(1,Math.max(0,(t-(f.swapAt??-1))/.21)));
  const dir=f.gripSide??(Math.cos(f.angle)<0?-1:1);
  const size=kind==="pistol"?.9:1;
  const themed=kind==="shell"||kind==="arc";
  const throwing=look.key==="jet"&&!sniper&&kind!=="arc";
  if(throwing){
    const extension=12*Math.max(0,1-elapsed/.14)-cycle*5;
    c.translate(extension,dir*cycle*4);
    limb(c,-11-extension,6*dir,7,0,look.cloth,5);
    glove(c,7,0,look);
    if(phase>.35)shuriken(c,t*.13+cycle,Math.min(.78,(phase-.35)*2));
    c.translate(10,0);
    if(themed&&elapsed<.105)muzzle(c,look.key,false,elapsed);
    if(f.shotView&&f.muzzle?.at!==f.firedAt)recordMuzzle(c,f);
    return;
  }
  c.scale(1,dir);
  c.translate(10-kick*.7-swap*4,-2*Math.abs(Math.cos(f.angle))+swap*3);
  const lift=themed?barrelLift(look.key,kind==="arc",kick,cycle):-kick*.018+cycle*(sniper?.16:.044);
  c.rotate(lift+swap*.52);
  const hand=12*size-cycle*(kind==="shell"?6:2);
  if(!grip){
    limb(c,-11,6,0,4,look.cloth,5);
    limb(c,0,5,hand,4,look.cloth,4);
  }
  let tip;
  c.save();
  if(look.key==="pearl"){
    tip=moonStaff(c,kind,cycle,t);
  }else if(look.fleet!=null||look.key==="wick"||look.key==="riptide"){
    tip=signatureGun(c,look.key,kind,cycle,t);
  }else if(sniper||kind==="arc"){
    tip=sniper?55:44;
    c.translate(-12,-7);
    if(sniper)firearm(c,kind,0,t,col);
    else weapon(c,kind,5,7); // arcCore supplies the captain's own glow.
    c.fillStyle=col;c.fillRect(22,4,16,2);
    // Match the shared long guns to the captain's original weapon.
    if(look.key!=="brine"){
      c.translate(25-cycle*6,7);
      if(look.key==="hex"){
        c.rotate(-Math.PI/2);
        c.fillStyle=col;c.fill(crescent);
      }else if(look.key==="rook"){
        for(let i=0;i<3;i++)blob(c,i*4,-1,2.1,4,0,"#da9747",1);
      }else if(look.key==="wick"){
        glow(c,5,0,13,"#1ff79599");c.fillStyle=col;c.fillRect(-6,-3,20,2);
      }else{
        blob(c,1,-1,5,5,0,"#ab6532",1);blob(c,1,-1,3,3,0,col,1);
      }
    }
  }else if(look.key==="hex"||look.key==="brine"){
    tip=29+1.4*Math.sin(t*4);
    c.translate(-9,-9);castFocus(c,look.key==="hex",0,t,elapsed);
  }else if(look.key==="dredge"){
    tip=44;weapon(c,"grenade",-12,0);
  }else{
    const type=kind;
    tip=({pistol:39,shell:47,ak:52}[type])-7;
    c.translate(-12,-7);firearm(c,type,0,t,col);
    if(look.key==="rook"){
      const brass=wash(c,2,12,"#fff4ad","#ad5423","#ffe57c");
      for(const x of [18,tip+6]){
        c.fillStyle=brass;c.fillRect(x,2,2.4,10);
      }
      blob(c,19,7,5,4,0,"#f8bf56",.9);
      blob(c,19,7,3.4,2.8,0,"#b4103c",.7);
      c.fillStyle="#ffdfdb";c.fillRect(17,5,2,1.4);
    }

  }
  c.restore();
  const support=kind!=="pistol"||look.key==="pearl";
  if(grip){
    grip(c,1,4);
    if(support)grip(c,hand,3,-1);
  }else{
    glove(c,1,4,look);
    if(support)glove(c,hand,4,look);
  }
  if(kind==="arc"&&look.key!=="pearl")arcCore(c,look.key,look.fleet!=null||["wick","riptide"].includes(look.key)?23:35,phase,t);
  if(sniper){
    drawSlash(c,22,-6,phase);
    c.fillStyle="#f2dfff";c.fillRect(22-10*cycle,-3,7,3);
  }
  if(elapsed>=0&&elapsed<(themed?.105:.085)){
    const light=look.fleet!=null?look.body:col;

    c.translate(tip,0);
    // Convert the actual barrel tip back to deck coordinates once per shot.
    if(f.shotView&&f.muzzle?.at!==f.firedAt){
      recordMuzzle(c,f);
    }
    if(themed)return muzzle(c,look.key,kind==="arc",elapsed);
    c.globalAlpha*=1-elapsed/.085;
    glow(c,0,0,20,light+"cb");
    const length=({sniper:36,ak:13,pistol:18})[kind];
    c.beginPath();c.moveTo(-2,0);c.lineTo(6,-6);c.lineTo(length,0);c.lineTo(6,6);c.fillStyle=light;c.fill();
    c.fillStyle="#fffbe7";c.fillRect(0,-1.3,length*.74,2.6);
  }
}

function heroGrip(c,f,look,t,grip){
  const [col,dir,weight]=styles[look.key]??[look.body,look.fleet%2?1:-1,.78+(look.fleet%8)*.063],age=f.castAge??1;
  const u=Math.min(1,age/(.26*weight)),kick=(f.recoil||0)*weight;
  const aim=f.visualAim??f.angle;
  const shotDelta=(f.fireAngle??aim)-aim;
  const release=Math.max(0,1-(t-(f.firedAt??-1))/.052);
  c.save();c.rotate(aim+Math.atan2(Math.sin(shotDelta),Math.cos(shotDelta))*release**2);
  c.translate(8,0);
  if(f.spell==="q"&&u<1&&!(f.firedAt>f.swingAt)){
    const cast=Math.sin(u*Math.PI),x=21+cast*12;
    if(!grip)limb(c,-5,4,x,7,look.cloth,5);
    if(grip)grip(c,x,7);else glove(c,x,7,look);
    glow(c,x+10,4,36,col+"99");
    c.translate(x+13,4);c.rotate(u*2*dir);
    c.strokeStyle=col;c.lineWidth=2;c.strokeRect(-8,-8,16,16);
    c.fillStyle="#efffff";c.fillRect(-3,-3,6,6);
  }else{
    if(look.key==="tick"||look.key==="astra")c.scale(.87,.87);
    if(look.key==="wick"){c.translate(-1,-2);c.scale(.88,.88)}
    if(look.key==="pearl"){
      const cast=f.spell==="e"&&f.castAge!=null?Math.sin(f.castAge*Math.PI/.38):0;
      c.translate(2+cast*5,Math.sin(t*3)*1.3+(f.gait||0)*Math.sin(f.stride||0));
      c.rotate(cast*-.35);
    }
    equipped(c,f,look,t,col,weight,grip);
  }
  c.restore();
}

function drawGrip(ctx,f,look,time,flash,facing,pitch,side,behind,opacity){
    if(opacity<=0)return;
    if(f.hero&&(styles[look.key]||look.fleet!=null))return heroGrip(ctx,f,look,time);
    ctx.save();ctx.globalAlpha*=opacity;
    ctx.rotate(f.angle);
    if(!f.knifeT){
      // Keep the muzzle on the aim axis while the grip changes hands.
      const offset=7*side+(pitch<0?14*pitch**4:-5*side*pitch*pitch);
      if(behind)limb(ctx,1,7*side,9,offset+3*side,tint(look.cloth,flash),6);
      ctx.translate(0,offset);
      ctx.scale(1,facing);
      ctx.translate(0,-7);
    }
    ctx.translate(-Math.min(3,(f.recoil||0)*.45),(f.strafe||0)*1.2);
    limb(ctx, 7, 9, 14, 11, tint(look.cloth, flash), 5);
    blob(ctx, 14, 11, 4.8, 4.8, 0, tint(look.skin, flash), 2);
    const age=f.launch?time-f.launch.start:Infinity;
    if(age>=0&&age<.35&&!(f.knifeT>0)){
      ctx.save();
      ctx.rotate(facing*(f.launch.angle-f.angle));
      ctx.translate(14,7);
      launcherArt(ctx,age,look.gunTrim);
      ctx.restore();
    }else if ((f.knifeT || 0) > 0) {
      const swing = 1 - f.knifeT / 0.34;
      bladeSwing(ctx,swing,f.level>=10);
    } else {
      const kind=f.gold?"golden":heldKind(f), kick=f.recoil||0;
      if(f.hero&&look.key==="pearl"){
        ctx.translate(14-kick,9);ctx.fillStyle="#ffba59";ctx.fillRect(2,-6,3,12);
        ctx.beginPath();ctx.moveTo(5,-3);ctx.lineTo(27,0);ctx.lineTo(5,4);ctx.closePath();
        ctx.fillStyle=wash(ctx,-3,4,"#fff","#ffdeef","#923657");ctx.fill();
      }else if(f.hero&&look.key==="hex")castFocus(ctx,true,kick,time,f.castAge);
      else if(kind==="fire"){weapon(ctx,"pistol",6-kick,7);drawHeldFlame(ctx,44-kick,8)}
      else if(kind==="board") drawHeldBoard(ctx,16-kick*.3,10);
      else if(kind==="grenade"){
        ctx.translate(16-kick,11);launcherArt(ctx,.22,look.gunTrim);
      }else if(beachColors[kind] && kind!=="shell") beachGun(ctx,kind,27-kick,10);
      else {
        firearm(ctx,kind==="laser"?"ak":kind,kick,time,look.gunTrim);
        if(kind==="sniper" && f.cooldown>0 && f.sniperTime){
          const progress=1-f.cooldown/f.sniperTime;
          drawSlash(ctx,32,1,progress);
          ctx.fillStyle="#f2dfff";ctx.fillRect(32-10*Math.sin(Math.PI*progress),4,7,3);
        }
      }
    }
    ctx.restore();
}

const wing=new Image();
wing.src="img/turns/wing.webp";
function stormArt(c,f,t,left){
  const key=f.look.key;
  if(key==="echo"){
    glow(c,0,0,56+6*Math.sin(t*8),"#280333eb");
    for(let i=0;i<5;i++){
      const a=i*1.257+t*2;
      c.beginPath();c.ellipse(0,13,35,13,0,a,a+.78);
      c.strokeStyle="#db67ffb5";c.lineWidth=2;c.stroke();
      glow(c,33*Math.cos(a),12*Math.sin(a)-12*Math.sin(t*5+i),9,"#d858ffac");
    }
    return;
  }
  const ramp=Math.min(1,left*5,Math.max(0,({astra:2,jarl:6,jet:1}[key]-left)*5));
  const open=Math.sin(ramp*Math.PI/2);
  if(key==="astra"){
    c.save();c.globalAlpha*=open;
    for(let i=0;i<3;i++){
      const a=t*7+i*2.1,r=30+i*6;
      c.beginPath();c.ellipse(0,14-i*4,r,r*.32,0,a,a+1.6);
      c.strokeStyle=i===1?"#ffeca1":"#61fff9";c.lineWidth=1.6;c.stroke();
      glow(c,r*Math.cos(a),14-i*4+r*.32*Math.sin(a),7,"#54ffe9cc");
    }
    c.restore();
    c.translate(0,-open*(32+3*Math.sin(t*7)));
    glow(c,0,0,52,"#32ffe750");
    const side=Math.cos(f.visualAim??f.angle),beat=Math.sin(t*12);
    if(wing.naturalWidth)for(const d of [-1,1]){
      c.save();c.translate(d*17-8*side,-8);
      c.scale(d*open*(1-.23*d*side),open*(1+.1*beat));
      c.rotate(.92*(1-open)+.22*beat-.1);
      c.drawImage(wing,-6,-27,66,33);
      c.restore();
    }
  }else if(key==="jarl"){
    c.scale(1+.2*open,1+.2*open);
    glow(c,0,0,53,"#18ccff9a");
    c.save();c.rotate(t*2);c.shadowColor="#12dbff";c.shadowBlur=6;c.strokeStyle="#bbffff";c.lineWidth=1.6;
    for(let i=0;i<3;i++){
      c.rotate(2*Math.PI/3);c.beginPath();
      for(let j=0;j<14;j++){
        const a=j*.115,r=32+4*Math.sin(j*21+t*28+i*9);
        c.lineTo(Math.cos(a)*r,Math.sin(a)*r);
      }
      c.stroke();
    }
    c.restore();
  }else if(key==="jet"){
    for(const d of [-1,1]){
      c.save();c.translate(d*9,19);c.rotate(Math.atan2(f.walkY||0,f.walkX||0));
      for(let i=0;i<3;i++){
        const w=(85-i*21+10*Math.sin(t*36+d))*open;
        c.fillStyle=["#04f46768","#83ff27","#edffcb"][i];c.beginPath();c.moveTo(0,-7+i*2);
        c.quadraticCurveTo(-w*.5,-9+i*3,-w,Math.sin(t*35)*4);
        c.quadraticCurveTo(-w*.45,11-i*3,0,7-i*2);c.fill();
      }
      glow(c,0,0,21,"#71ff20cf");c.restore();
    }
  }
}

function clawStrike(c,f,t){
  const u=Math.min(1,(t-(f.clawAt??-1))/.31),sweep=Math.sin(u*Math.PI);
  c.save();c.rotate(u<1?f.clawAim:f.visualAim??f.angle);
  for(const d of [-1,1]){
    c.save();
    const attack=d===f.clawSide?sweep:0;
    c.rotate(d*(.66-attack*1.2));
    const x=18+attack*15;
    limb(c,3,d*7,x,d*6,"#391843",5);
    limb(c,x-6,d*6,x-4,d*6,"#edb554",5.5);
    glove(c,x,d*6,f.look);
    glow(c,x+3,d*6,16,"#ee4fff9f");
    for(let i=-1;i<=1;i++){
      const y=d*6+i*3;
      c.beginPath();c.moveTo(x+2,y-1.6);
      c.quadraticCurveTo(x+10,y-3,x+15-Math.abs(i)*3,y+i*2+2);
      c.quadraticCurveTo(x+8,y,x+2,y+1);
      c.fillStyle=wash(c,y-2,y+2,"#fff","#eb9cff","#9635ce");c.fill();
      if(attack){
        c.save();c.rotate(d*(u-.5)*1.8);
        const r=46+i*6+19*attack;
        c.globalAlpha*=attack;
        c.beginPath();c.arc(0,0,r,-1,1);
        c.quadraticCurveTo(r*1.2,0,r*Math.cos(1),-r*Math.sin(1));
        c.fillStyle="#e457ff73";c.fill();
        c.beginPath();c.arc(0,0,r,-.72,.72);
        c.strokeStyle="#ffccff";c.lineWidth=1.5;c.stroke();c.restore();
      }
    }
    c.restore();
  }
  c.restore();
}

function moonStaff(c,kind,cycle,t){
  const size=kind==="sniper"?48:kind==="pistol"?31:38;
  const pulse=1+Math.sin(t*5)*.12+cycle*.45;
  c.fillStyle=wash(c,-3,3,"#fbf2ff","#736294","#201633","#dfcfff");
  c.fillRect(-18,-2.5,size+12,5);
  for(const x of [-18,-11,8,size-12,size-8]){
    c.fillStyle="#f1ca83";c.fillRect(x,-3.5,2,7);
  }
  glow(c,size,0,18*pulse,"#a974ffb5");
  c.fillStyle=wash(c,-11,11,"#fff","#9f85ff","#f6dbff");
  c.beginPath();c.arc(size,0,11,1.04,5.24);c.arc(size+4,0,9.6,4.87,1.41,true);c.fill();
  blob(c,size,0,4*pulse,4*pulse,0,"#ce96ff",.8);
  blob(c,size,-1,2,2,0,"#fff",.4);
  for(let i=0;i<3;i++){
    const a=t*3+i*2.094;
    blob(c,size+12*Math.cos(a),12*Math.sin(a),1,1,0,"#e1ddff",.4);
  }
  return size;
}

export function drawCharacter(ctx, f, time, sky=null, zoom=null, plates=null, actor=f) {
  if (f.respawn > 0) return;
  // World passes supply camera zoom. Keep portraits and menu previews at native size.
  const worldScale=zoom==null?1:1.32;
  zoom??=1;
  const casting=stormMage(f.look.key)&&(f.hero?.wrath||time-f.firedAt<.22||time-f.galeAt<.22);
  const socketView=(f.look.key==="rogue"||f.look.key==="wick"||f.look.key==="king"||casting)&&!f.unarmed?ctx.getTransform().inverse():null;
  if(f.look.key!=="king"&&time-f.firedAt<.085&&f.muzzle?.at!==f.firedAt)f.shotView=socketView??ctx.getTransform().inverse();
  ctx.save();
  const grounded=stormMage(f.look.key)||f.look.key==="monk"||f.look.key==="rogue"||f.look.key==="king"||f.look.key==="corsair"||f.look.key==="rift"||f.look.key==="ember";
  const groundY=f.y+(grounded?25:31)*worldScale;
  const bodyScale=f.look.key==="rift"?profiles.moonclaw.bodyScale:1;
  const shadowScale=worldScale*bodyScale;
  contact(ctx,f.x+6*bodyScale,groundY,42*shadowScale,17*shadowScale,grounded?.58:.48);
  contact(ctx,f.x,groundY,28*shadowScale,10*shadowScale,grounded?.4:.25);
  if(f.shadeTrail?.length>1)shadeWake(ctx,f,time,groundY);
  const dashAngle=Math.atan2(f.y-(f.frameY??f.y),f.x-(f.frameX??f.x));
  if(f.dodgeT>0&&f.look.key==="jarl")windTrail(ctx,f,time,dashAngle,true);
  if(f.dodgeT>0&&!(f.look.key==="jarl"&&stormFrame(ctx,"space",(.17-f.dodgeT)*.2/.17,f.x,f.y,.83,dashAngle))){
    ctx.translate(f.x,f.y);
    ctx.rotate(dashAngle);
    const tint=f.skin==="suncoil"?"#ffab25":bowLight(f.skin)??kits[f.look.key]?.color??"#62eaff";
    const trail=ctx.createLinearGradient(-94,0,-8,0);
    trail.addColorStop(0,"transparent");trail.addColorStop(.67,tint);trail.addColorStop(1,f.skin==="suncoil"||f.look.key==="rift"?"#ffe4a0":"#e3fffd");
    ctx.globalCompositeOperation="lighter";
    for(const d of [-1,1]){
      const curl=3*Math.sin(time*29+d);
      ctx.fillStyle=trail;ctx.globalAlpha*=.55;
      ctx.beginPath();ctx.moveTo(-92,8*d);
      ctx.bezierCurveTo(-54,(9+curl)*d,-46,26*d,0,20*d);
      ctx.quadraticCurveTo(-33,13*d,-92,8*d);ctx.fill();
      ctx.globalAlpha/=.55;ctx.strokeStyle=trail;ctx.lineWidth=1.35;
      ctx.beginPath();ctx.moveTo(-80,18*d);ctx.quadraticCurveTo(-30,(33+curl)*d,0,20*d);ctx.stroke();
    }
  }
  ctx.restore();
  glow(ctx,f.x+5,f.y+10,33,"#301c46aa");
  drawAuras(ctx, f, time);
  if(f.brine>0){
    ctx.save();ctx.translate(f.x,f.y+14);
    glow(ctx,0,0,42,"#77eaff88");
    for(let i=0;i<7;i++){
      const a=i*2*Math.PI/7+time*1.7,x=29*Math.cos(a),y=14*Math.sin(a);
      ctx.beginPath();ctx.moveTo(x-3,y);ctx.lineTo(x+2,y-11-3*Math.sin(time*5+i));
      ctx.lineTo(x+4,y);ctx.fillStyle="#a5faff";ctx.fill();
    }
    ctx.restore();
  }
  const look=f.look;
  const flash = f.hitFlash || 0;
  const gait=f.gait??(f.moving?1:0),phase=f.stride??time*10;
  const personality=((look.key?.charCodeAt(0)||0)*13+(look.key?.length||0)*17)%11;
  const breath=Math.sin(time*(2.25+personality*.085)+personality);
  const wrath=f.hero?.wrath?Math.max(0,f.hero.wrath-Math.min(.08,Math.max(0,time-(f.heroAt??time)))):0;
  const liftOff=Math.min(1,wrath*5,Math.max(0,beamDuration-wrath)*6);
  if(f.hero?.flight>0&&elementArt[look.key]){
    const a=f.walkX||f.walkY?Math.atan2(f.walkY,f.walkX):f.angle;
    elementArt[look.key].rush(ctx,f.x,f.y+12,a,time,!time);
  }
  if(wrath&&time&&look.key==="jarl")tempest(ctx,f,time,liftOff);
  if(liftOff){
    const fire=look.key==="ember";
    ctx.save();ctx.translate(f.x,f.y+12);ctx.globalAlpha*=liftOff*.49;
    const rose=look.key==="amora";
    glow(ctx,0,0,44,rose?"#ff397b77":fire?"#ff631577":"#53bcff77");
    ctx.scale(1,.42);
    for(let i=0;i<3;i++){
      const a=time*7+i*2.094;
      ctx.beginPath();ctx.arc(0,0,30+3*Math.sin(a),a,a+1.5);
      ctx.strokeStyle=i?(rose?"#ff8eaf":fire?"#ff8431":"#7edaff"):"#fff2b7";ctx.lineWidth=3;ctx.stroke();
    }
    ctx.restore();
  }
  const bob=-liftOff*(14+2*Math.sin(time*8))+(look.key==="jarl"||look.key==="wick"||grounded?0:
    (1-gait)*breath*.95+gait*Math.cos(phase*2)*(.8+(f.runWeight??1)*.95));
  const step=Math.sin(phase)*gait;


  ctx.save();
  if (f.invuln > 0) ctx.globalAlpha = 0.4 + 0.6 * (0.5 + 0.5 * Math.sin(time * 26));

  const ringY=grounded?groundY:f.y+16;
  if(f.trialHidden)ctx.globalAlpha=0;
  if(plates)compass(ctx,f.x,ringY,f.isPlayer,plates.calm?0:time,look.key);
  else{
    ctx.fillStyle = "rgba(50,35,20,0.2)";
    ctx.beginPath();
    ctx.ellipse(f.x, ringY, 18, 8, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = f.isPlayer ? "#fffaf0" : look.body;
    ctx.globalAlpha *= f.isPlayer ? 0.95 : 0.4;
    ctx.lineWidth = f.isPlayer ? 3 : 2;
    ctx.beginPath();
    ctx.ellipse(f.x, ringY, 22, 9, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();

  ctx.save();
  if (f.invuln > 0&&!f.hero?.stepLeft&&!f.hero?.diveLeft) ctx.globalAlpha = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(time * 26));
  const impact=f.hitDirection!=null?Math.sin(flash*Math.PI)*6:0;
  ctx.translate(f.x+impact*Math.cos(f.hitDirection||0),f.y+bob+impact*Math.sin(f.hitDirection||0));
  if(impact)ctx.rotate(Math.sin(f.hitDirection-f.angle)*impact*.017);
  if(look.key!=="ember"&&f.hero?.storm>0)stormArt(ctx,f,time,f.hero.storm);
  if(look.key==="tick"&&time-f.rewindAt<.07)ctx.globalAlpha*=.18+.82*Math.min(1,Math.max(0,time-f.rewindAt)/.07);
  if(f.hero?.hidden)ctx.globalAlpha*=.38;
  if(f.hero?.drain){
    glow(ctx,0,0,65,"#24ff808c");
    ctx.strokeStyle="#75ff99";ctx.lineWidth=2;ctx.beginPath();
    ctx.ellipse(0,14,34+4*Math.sin(time*8),13,0,0,7);ctx.stroke();
  }
  const dance=f.hero?.buff[3]>0;
  if(dance){ctx.translate(0,-8*Math.abs(Math.sin(time*8)));ctx.rotate(.22*Math.sin(time*8))}
  if(f.hero?.buff[2]&&f.root){ctx.globalAlpha*=.68;glow(ctx,0,0,54,"#3dfbefc9")}
  const lift=62*Math.sin(Math.PI*(f.hero?.buff[1]||f.air||0)/.75);
  if(lift>0){
    ctx.strokeStyle="#88ffffaf";ctx.lineWidth=2;
    for(let i=0;i<3;i++){
      ctx.beginPath();ctx.ellipse(0,14-lift*i/3,23-i*4,6,0,time*11+i*2,time*11+i*2+4);
      ctx.stroke();
    }
    ctx.translate(0,-lift);
  }
  const angle=f.visualAim??f.angle;
  const pitch=Math.sin(angle),side=Math.cos(angle);
  const behind=pitch<-.44 && !(f.knifeT>0||f.saber&&time-f.swingAt<.56);
  // Grow around the feet so the models stay planted over their shadows.
  const modelScale=(zoom<1 ? 1.15 : 1)*worldScale;
  const footOffset=32*(worldScale-1);
  ctx.translate(0,-footOffset);
  ctx.scale(1.22*modelScale,1.22*modelScale);
  const armed=!f.unarmed || (f.gold&&!f.wall);
  if(look.key==="jarl"&&!stormRenderer)tempestReady?.();
  const tip=legendModels[look.key]?.draw(ctx,f,time,flash)??(look.key==="monk"?drawMonk(ctx,f,time,flash,1.22*modelScale):look.key==="amora"?drawAmora(ctx,f,time,flash):look.key==="siren"?drawSiren(ctx,f,time,flash):look.key==="rogue"?drawRogue(ctx,f,time,flash):look.key==="king"?drawKing(ctx,f,time,flash):look.key==="corsair"?drawCorsair(ctx,f,time,flash):look.key==="ember"?drawEmber(ctx,f,time,flash):look.key==="wick"?drawWick(ctx,f,time,flash):look.key==="rift"?drawRift(ctx,f,time,flash,1.22*modelScale):look.key==="jarl"&&stormRenderer?.(ctx,f,time,sky,flash));
  if(tip){
    if(socketView&&look.key==="rogue"){
      const m=socketView.multiply(ctx.getTransform());
      f.veilPalm={x:m.e+m.a*tip.x+m.c*tip.y,y:m.f+m.b*tip.x+m.d*tip.y};
    }
    if(socketView&&tip.hands){
      // Invert the camera transform only. Keep zoom, bob and all joint rotations.
      const m=socketView.multiply(ctx.getTransform());
      const previous=f.palms,dt=time-f.palmsAt;
      f.palms=tip.hands.map(({x,y})=>({
        x:m.e+1.2*(m.a*x+m.c*y),y:m.f+1.2*(m.b*x+m.d*y)
      }));
      f.palmsAt=time;
      for(const cast of f.launches||[]){
        const age=time-cast.at;
        if(!cast.origin&&age>=releaseTime[cast.slot]&&age<.22){
          // Resolve the release between two sampled hand poses, including
          // locomotion. A gap or a teleport invalidates the previous socket.
          const late=age-releaseTime[cast.slot];
          const k=previous&&dt>late&&dt<.065?late/dt:0;
          const [right,left]=k?f.palms.map((p,i)=>({
            x:p.x+(previous[i].x-p.x)*k,y:p.y+(previous[i].y-p.y)*k
          })):f.palms;
          cast.origin=cast.hand==null?{x:(right.x+left.x)/2,y:(right.y+left.y)/2}:cast.hand?left:right;
          cast.releasedAt=time-late;
        }
      }
    }
    if(socketView&&tip.crescent){
      const matrix=socketView.multiply(ctx.getTransform());
      const x=matrix.a*tip.x+matrix.c*tip.y+matrix.e;
      const y=matrix.b*tip.x+matrix.d*tip.y+matrix.f;
      f.glaive={x,y,at:time,crescent:tip.crescent};
      for(const launch of f.launches||[]){
        const age=time-launch.at;
        if(!launch.origin&&age>=.045&&age<.16)launch.origin={x,y};
      }
    }
    if(socketView&&look.key==="king"&&tip.offhand&&time-f.undertowAt<.25){
      const m=socketView.multiply(ctx.getTransform());
      const palm=p=>[m.e+(m.a*p.x+m.c*p.y)/1.2,m.f+(m.b*p.x+m.d*p.y)/1.2];
      f.undertowHands={at:time,right:palm(tip.hand),left:palm(tip.offhand)};
    }
    if(socketView&&tip.hand&&!tip.hands&&f.launches){
      // A hand cast and a burst round can share a frame. Cache each origin
      // independently, using the posed skeleton and actual camera scale.
      for(const cast of f.launches){
        if(cast.origin||time-cast.at<.033||time-cast.at>.2)continue;
        const m=socketView.multiply(ctx.getTransform()),p=cast.slot==="r"?tip.hand:tip;
        cast.origin={x:m.e+m.a*p.x+m.c*p.y,y:m.f+m.b*p.x+m.d*p.y};
      }
    }
    if(f.shotView&&f.muzzle?.at!==f.firedAt&&(look.key!=="ember"||time-f.firedAt>=.033)){
      ctx.save();ctx.translate(tip.x,tip.y);recordMuzzle(ctx,f);ctx.restore();
    }
  }else{
    // Mirrors the WebGL dive for captains rendered without a 3D context.
    if(f.trialDepth)ctx.translate(0,207*f.trialDepth/(1.22*modelScale));
    if(f.hero?.stepLeft||f.hero?.diveLeft)ctx.filter="brightness(0)";
    if(!behind) drawCrewMember(ctx,look,f,angle,step,breath,flash,time,sky);
    if(look.key==="echo"&&f.hero?.storm>0)clawStrike(ctx,f,time);
    else if(armed){
      if(f.hero?.buff[0]){
        ctx.save();ctx.translate(-Math.sin(f.angle)*15,Math.cos(f.angle)*15);
        drawGrip(ctx,f,look,time,flash,-1,pitch,side,behind,1);
        ctx.restore();
      }
      drawGrip(ctx,f,look,time,flash,1,pitch,side,behind,1);
    }
    if(behind) drawCrewMember(ctx,look,f,angle,step,breath,flash,time,sky);
  }
  ctx.restore();

  // A short spray on the incoming side, using the existing hit flash.
  // Never emit another event or retain particles with the fighter.
  if(time&&impact>0&&f.name){
    const u=1-flash;
    ctx.save();ctx.translate(f.x,f.y+bob-4);
    ctx.rotate(f.hitDirection+Math.PI);
    ctx.translate(23*shadowScale,0);
    ctx.globalAlpha*=flash;
    ctx.globalCompositeOperation="lighter";
    glow(ctx,0,0,18*flash,"#ffab5788");
    for(let i=0;i<7;i++){
      ctx.rotate(i===0?-1.27:.42);
      const x=u*(i%2?34:20)+3;
      ctx.fillStyle=i%2?"#ffbd69":"#ffedc1";
      ctx.fillRect(x,-.75,(4+i%3*3)*flash,1.5);
    }
    ctx.restore();
  }
  if (!f.name||f.trialHidden) return;
  const headroom=(tip?.headroom||0)+(tip?14:0)+(f.isPlayer?68:64)+(f.hero?.storm>0?(look.key==="astra"?37:look.key==="jarl"?10:0):0);
  const plateY=f.y-lift-14*liftOff-(headroom-85*(1-bodyScale))*modelScale-footOffset-(f.hero?.disoriented?24/zoom:0);
  if(plates){
    // Clear the model silhouette, not the old two-row name and XP strip.
    const inset=look.key==="ember"?30:look.key==="rift"?22:look.key==="wick"?12:17;
    plates.project(ctx,actor,plateY+(inset+6)*worldScale/1.32,time);
    return;
  }
  // Preserve label, health and shield sizes around the projected head anchor.
  ctx.save();
  ctx.translate(f.x,plateY);
  ctx.scale(1/zoom,1/zoom);
  ctx.translate(-f.x,-plateY);
  drawStatus(ctx,f,time,plateY);
  ctx.save();
  ctx.textAlign="center";ctx.textBaseline="middle";
  const tint=kits[look.key]?.color||look.body;
  const campaign=f.hero?.harbor;
  const tag=!campaign&&f.level>1?"LV "+f.level+"  "+f.name:f.name;
  ctx.font=campaign?"bold 13px Arial,sans-serif":"bold 14px Georgia, serif";
  ctx.lineJoin="round";ctx.lineWidth=4;ctx.strokeStyle="#091720";
  if(Number.isFinite(f.rating)){
    rankCrest(ctx,f.x-Math.min(164,ctx.measureText(tag).width)/2-14,plateY-4,f.rating);
  }
  ctx.strokeText(tag,f.x,plateY,164);
  ctx.fillStyle=campaign?"#fffdf7":f.isPlayer?"#ffe680":tint;
  ctx.fillText(tag,f.x,plateY,164);

  const bw=campaign?124:f.isPlayer?82:62,bh=campaign?18:f.isPlayer?7:4;
  const bx=f.x-bw/2,by=plateY+(campaign?12:9);
  if(campaign){
    healthPlate(ctx,f,time,f.x,by,bw,f.hp,f.maxHp);
    f.plateBottom=plateY+(by-plateY+bh+(f.shield?6:0))/zoom;
  }else{
    const pct=Math.max(0,Math.min(1,f.hp/f.maxHp));
    ctx.fillStyle="#091720";ctx.fillRect(bx-2,by-2,bw+4,bh+4);
    ctx.fillStyle=f.isPlayer?(pct<=.3?"#ff5257":pct<=.55?"#ffc04c":"#40f4ad"):tint;
    if(pct>0)ctx.fillRect(bx,by,Math.max(1,bw*pct),bh);
    if(f.isPlayer){
      ctx.fillStyle="#09172099";
      for(let i=1;i<4;i++)ctx.fillRect(bx+Math.round(bw*i/4),by,1,bh);
    }
  }
  ctx.restore();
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
  stunBadge(ctx,f,time,stunLeft(f,time),bx+bw+5,by+bh/2,30);
  drawSay(ctx,f,plateY-((f.bounty||f.brine)?47:20));
  ctx.restore();
}

function drawStatus(ctx,f,time,plateY,starsY=plateY+34){
  if(f.hero?.disoriented)dizzyStars(ctx,f.x,starsY,time);
  if(f.hero?.stepLeft||f.hero?.diveLeft||f.hero?.shade){
    ctx.save();ctx.textAlign="center";ctx.font="bold 13px sans-serif";
    ctx.lineWidth=4;ctx.strokeStyle="#070611";ctx.fillStyle="#dedfff";
    const y=plateY-(f.brine?35:17);
    const text=f.hero.stepLeft||f.hero.diveLeft?"IMMUNE":"SHADOWFORM";
    ctx.strokeText(text,f.x,y);ctx.fillText(text,f.x,y);ctx.restore();
  }
  if(f.brine>0){
    ctx.save();ctx.textAlign="center";ctx.font="bold 14px sans-serif";
    ctx.fillStyle="#8affff";ctx.fillText("SLOW",f.x,plateY-17);ctx.restore();
  }
  if (f.bounty) {
    ctx.save();
    ctx.translate(f.x,plateY-21);
    glow(ctx,0,0,26,"#ffac29aa");
    ctx.beginPath();
    ctx.moveTo(-12,7);
    ctx.lineTo(-16,-7);
    ctx.lineTo(-6,0);
    ctx.lineTo(0,-11);
    ctx.lineTo(6,0);
    ctx.lineTo(16,-7);
    ctx.lineTo(12,7);
    ctx.closePath();
    ctx.fillStyle = wash(ctx,-10,8,"#fffde0","#ffdc4a","#f18c23");
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.stroke();
    blob(ctx,0,2,2.5,3,0,"#ec354b",1);
    ctx.restore();
  }
}

export function plateExtras(ctx,f,time,top){
  drawStatus(ctx,f,time,top,29);
  drawSay(ctx,f,top-((f.bounty||f.brine||f.hero?.shade)?48:8));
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

function drawSay(ctx,f,bottom) {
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
  const y = bottom - height;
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

// Reserve the health globe's maximum height for both drawing and hit testing.
// The two bottom frames span 1154 design pixels. Preserve a small gap on narrow screens.
export function dockScale(w,h,ui=1){return Math.min(w/1190,Math.min(1.22,h/865,w/1200)*ui)}
export function musicPanelY(w,h,ui){return h-38-180*dockScale(w,h,ui)}
export function musicButtonRect(h,ui) { return {x:12,y:musicPanelY(window.innerWidth,h,ui),w:34,h:32}; }
export function musicVolumeRect(h,ui) { return {x:51,y:musicPanelY(window.innerWidth,h,ui),w:83,h:32}; }

function drawChatLog(ctx, hud, cssW, cssH) {
  const lines = hud.chat || [];
  if (!lines.length) return;
  const x = 18;
  const w = Math.min(490,cssW-36);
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
  ctx.fillStyle = "#021320df";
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
    ctx.fillStyle = name.startsWith("[Party]")?"#87f792":name.startsWith("[")?"#edb6ff":"#5affdf";
    ctx.fillText(name, x + 10, ly);
    const nameW = ctx.measureText(name).width;
    ctx.fillStyle = "#effffe";
    ctx.fillText(line.text, x + 10 + nameW, ly, Math.max(20, w - 20 - nameW));
  });
}

import {controlPrefs} from "./controls.js";
export function compassSight(c,{x,y},golden,hit,finisher,prefs=controlPrefs.sight){
  c.save();c.translate(x,y);
  c.scale(prefs.size/12,prefs.size/12);
  c.globalAlpha*=prefs.opacity/100;
  c.lineCap="round";
  const tint=hit?(finisher?"#ff7666":"#fff1aa"):golden?"#ffe567":prefs.color;
  if(prefs.shape==="Circle"){
    c.beginPath();c.arc(0,0,8,0,Math.PI*2);
    if(prefs.edge){c.strokeStyle="#04101f";c.lineWidth=3.3;c.stroke()}
    c.strokeStyle=tint;c.lineWidth=1.5;c.stroke();
  }
  for(let i=0;i<4;i++){
    c.rotate(Math.PI/2);
    if(prefs.shape!=="Dot"){
    c.beginPath();c.moveTo(0,hit?4:6);c.lineTo(0,11);
    if(prefs.edge){c.strokeStyle="#04101f";c.lineWidth=4;c.stroke()}
    c.strokeStyle=tint;c.lineWidth=1.8;c.stroke();
    }
    if(hit){
      c.beginPath();c.moveTo(6,6);c.lineTo(10,10);
      c.strokeStyle="#04101f";c.lineWidth=3.5;c.stroke();
      c.strokeStyle=tint;c.lineWidth=1.6;c.stroke();
    }
  }
  if(prefs.dot||prefs.shape==="Dot"){
    c.beginPath();c.arc(0,0,prefs.shape==="Dot"?2.5:1.45,0,Math.PI*2);
    if(prefs.edge){c.strokeStyle="#071424";c.lineWidth=2.6;c.stroke()}
    c.fillStyle=tint;c.fill();
  }
  c.restore();
}

// Let the system move the reticle independently of WebGL presentation.
// Bake all four variants together, so even the first hit needs no readback.
export function desktopSight(canvas){
  let settings,variants,last;
  return g=>{
    const active=!g.input.touch&&g.phase==="play"&&(g.phaseName==="hub"||!!g.model);
    let style="";
    if(active&&!g.menuOpen&&!g.consoleOpen&&!g.victory&&!canvas.inert){
      style="none";
      if(g.player&&!g.frozen&&!g.loading&&!g.score&&!g.model?.overview&&!g.port?.locked&&
         !(g.port&&!g.chatOpen&&!g.port.stage&&g.input.keys.has("KeyM"))){
        if(settings!==controlPrefs.sight){
          settings=controlPrefs.sight;
          const center=Math.ceil(settings.size*13/12)+1;
          const tile=document.createElement("canvas");
          tile.width=tile.height=2*center+1;
          const c=tile.getContext("2d",{willReadFrequently:true});
          const pos={x:center+.5,y:center+.5};
          variants=[0,1,2,3].map(i=>{
            c.clearRect(0,0,tile.width,tile.height);
            compassSight(c,pos,i===1,i>=2,i===3,settings);
            return 'url("'+tile.toDataURL()+'") '+center+' '+center+', crosshair';
          });
        }
        style=variants[g.hitUntil>g.time?(g.finisher?3:2):g.player.gold?1:0];
      }
    }else if(!active&&g.phase==="play"&&!g.menuOpen&&!g.consoleOpen)style="none";
    if(style!==last){
      canvas.style.cursor=style;
      last=style;
    }
    return active;
  };
}

export function drawHud(ctx, hud, cssW, cssH) {
  const { player, feed, rows, time } = hud;

  if (hud.vignette > 0.02) {
    const g = ctx.createRadialGradient(cssW / 2, cssH / 2, cssW * 0.28, cssW / 2, cssH / 2, cssW * 0.62);
    g.addColorStop(0, "rgba(255,40,40,0)");
    g.addColorStop(1, `rgba(170,24,24,${0.5 * hud.vignette})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, cssW, cssH);
  }

  ctx.textAlign="right";
  ctx.textBaseline="middle";
  ctx.font="bold 16px Georgia,serif";
  feed.slice(0,2).forEach((item,i)=>{
    ctx.save();ctx.globalAlpha=Math.min(1,item.life);
    const width=Math.min(360,cssW*.39),tw=Math.min(width,ctx.measureText(item.text).width);
    const boxW=tw+30,rowH=37;
    const bx=hud.touch?cssW/2-boxW/2:cssW-12-boxW;
    const by=(hud.touch?(cssW*hud.scale<521?138:91)/hud.scale:hud.lounge&&cssW>970?14:70)+i*43;
    ctx.fillStyle="#030912e0";roundBox(ctx,bx,by,boxW,rowH,9);ctx.fill();
    ctx.lineWidth=1;ctx.strokeStyle="#b18c52";ctx.stroke();
    ctx.fillStyle="#fffbec";ctx.fillText(item.text,bx+boxW-15,by+19,tw);
    ctx.restore();
  });
  ctx.globalAlpha=1;

  if (hud.port && hud.linked && hud.banner) {
    // Keep the fallen captain and the last-hit flare readable on the field.
    ctx.save();
    ctx.translate(cssW/2, Math.max(100, cssH*.22));
    ctx.fillStyle="#091421de";ctx.strokeStyle="#bd9150";ctx.lineWidth=1;
    roundBox(ctx,-88,-26,176,52,7);ctx.fill();ctx.stroke();
    ctx.textAlign="center";ctx.textBaseline="middle";
    ctx.font="700 18px Fredoka, Trebuchet MS, sans-serif";
    ctx.fillStyle="#ffb098";ctx.fillText(hud.banner,0,-10);
    ctx.font="700 14px Fredoka, Trebuchet MS, sans-serif";
    ctx.fillStyle="#fff4dd";ctx.fillText(hud.bannerSub,0,11);
    ctx.restore();
  } else if (hud.banner) {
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


  if (!hud.touch) drawChatLog(ctx, hud, cssW, cssH);

  if(hud.touch&&hud.crosshair&&!hud.frozen)
    compassSight(ctx,hud.crosshair,hud.player.gold,hud.hit,hud.finisher);

  ctx.save();
  ctx.globalAlpha = 0.22;
  ctx.globalCompositeOperation = "multiply";
  ctx.fillStyle = grain(ctx);
  ctx.fillRect(0, 0, cssW, cssH);
  ctx.restore();
}

// Local coordinates are relative to the cabin bulkhead.
function drawLounge(ctx) {
  rug(ctx,780,646,602,464);
  rose(ctx,780,717,108);
  for(const x of [376,1184]){
    rug(ctx,x,508,168,256);
    for(const y of [416,600])glow(ctx,x,y,98,"#ffaf493d");
  }
  for(const x of [226,1334]){
    glow(ctx,x,503,242,"#ffc27550");
    mast(ctx,x,580);
    glow(ctx,x,478,127,"#ff972862");
    lantern(ctx,x,474);
  }
  for(const x of [496,1064])for(const y of [411,881]){
    glow(ctx,x,y,148,"#ff92277a");
    lantern(ctx,x,y);
  }
}

// The rail sits on the existing 36px collision strip. Bake it once with the deck.
function drawPierRail(c,w=HUB_W,h=HUB_H) {
  c.save();
  c.lineCap = "round";
  for (const [x,y,length,bays,turn] of [[0,0,w,10,0],[w,0,h,6,1],
                                         [w,h,w,10,2],[0,h,h,6,3]]) {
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
  for (const [length,bays,vertical] of [[w,10,false],[h,6,true]]) {
    for (let i=vertical?1:0;i<=(vertical?bays-1:bays);i++) {
      const pos = 18+i*(length-36)/bays;
      for (const side of [18,(vertical?w:h)-18]) {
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
  c.translate(380,185);
  glow(c,0,0,118,"#ffa72c6a");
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
  panel(84,-74,65,[42,42,8,8],wash(c,-74,65,"#ffce70","#995130","#441e21"));
  panel(74,-68,58,[37,37,5,5],"#ffbf57");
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

}

export function drawBeachLife(ctx, scene) {
  const time = scene.time || 0;
  if (scene.place === "hub") {
    if (!scene.calm) motes(ctx,HUB_W,HUB_H,time);
    saloonLife(ctx,scene);
    return;
  }
  const calm = !!scene.calm;
  const alarm = !!scene.alarm;
  ctx.save();
  const alarmFlash = alarm && !calm ? 0.34 + 0.3 * (0.5 + 0.5 * Math.sin(time * 15)) : 0.18;
  ctx.fillStyle = alarm ? `rgba(170, 8, 16, ${alarmFlash})` : "rgba(43, 38, 91, 0.10)";
  if(scene.danger)ctx.fillStyle="#040b38a8";
  const dm=scene.mode==="dm";
  ctx.fillRect(dm?DM_X:0,0,dm?DM_W:wideDeck(scene.mode)?FORT_WIDTH:WORLD_W,dm?DM_H:WORLD_H);
  if(scene.danger){
    // Cool pools of moonlight across the planks leave combat silhouettes readable.
    const tide=calm?0:Math.sin(time*.49)*18;
    ctx.globalCompositeOperation="lighter";
    for(const pool of dm?DM_LAGOONS:LAGOONS){
      glow(ctx,pool.x+tide,pool.y,245,"#289cdd49");
    }
    const p=scene.player;
    if(p)glow(ctx,p.x,p.y,174,p.monster?"#f4432540":"#4edcea32");
  }
  if(dm){
    shipAxes(ctx);
    shipLife(ctx,calm?0:time,scene.sky,scene);
    ctx.save();ctx.globalCompositeOperation="screen";
    // Grazing light along the grain, below characters and incoming shots.
    for(const {cx,cy} of DM_PLATFORMS){
      if(cx<scene.left-430||cx>scene.right+430||cy<scene.top-390||cy>scene.bottom+390)continue;
      for(const d of [-1,1]){
        const phase=calm?0:time*.91+cx+d;
        ctx.save();ctx.translate(DM_H-cy,cx+d*216+10*Math.sin(phase));
        ctx.scale(1,.32);glow(ctx,0,0,258+36*Math.sin(phase),"#24c8ed26");
        ctx.restore();
      }
    }
    for(const b of DM_TIMBER){
      const x=b.x+b.w/2,y=b.y+b.h/2;
      const flicker=calm?0:Math.sin(time*3+y)*7+Math.sin(time*7+x)*3;
      glow(ctx,x-8,y,28+flicker*.6,"#ffac3470");
      ctx.save();ctx.translate(x,y);ctx.scale(.56,1);
      glow(ctx,0,0,134+flicker,"#ffbb5823");ctx.restore();
    }
    ctx.restore();
    ctx.translate(0,DM_PAD);
  }
  ctx.globalCompositeOperation = "lighter";
  if(!wideDeck(scene.mode))(dm?deckLights:LAMPS).forEach((lamp, i) => {
    const pulse = alarm && !calm ? 0.55 + Math.sin(time * 6 + i) * 0.45 : 0.85 + Math.sin(time * 1.4 + i) * 0.08;
    const color = dm ? `rgba(255,176,69,${.105*pulse})` : alarm ? `rgba(255, 64, 48, ${0.22 * pulse})` : `rgba(255, 196, 90, ${0.28 * pulse})`;
    const g = ctx.createRadialGradient(lamp.x, lamp.y, 4, lamp.x, lamp.y, 150);
    g.addColorStop(0, color);
    g.addColorStop(1, dm?"#ffb44a00":"rgba(255,180,60,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(lamp.x, lamp.y, 150, 0, Math.PI * 2);
    ctx.fill();
    if(!calm){
      ctx.fillStyle=dm?"#ffdb98":"#ffdb8d";
      for(let j=0;j<5;j++){
        const age=(time*.48+j*.21+i*.33)%1;
        ctx.globalAlpha=(1-age)*.72;
        const drift=Math.sin(j*12+time)*age*25,up=24+age*58;
        ctx.fillRect(lamp.x+(dm?up:drift),lamp.y+(dm?drift:-up),2,2);
      }
      ctx.globalAlpha=1;
    }
  });
  ctx.restore();
  if (!calm) motes(ctx,WORLD_W,WORLD_H,time);

  if(!wideDeck(scene.mode))for(const lagoon of dm?DM_LAGOONS:LAGOONS)drawWater(ctx,calm?0:time,lagoon);
  if(scene.mode==="hill")stronghold(ctx,calm?0:time,scene.tint,calm?0:scene.pulse,scene.rush);
  for(const flag of scene.flags||[])if(flag.state!=="carried")banner(ctx,flag,calm?0:time);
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
  // A soft moving caustic net under the surface.
  ctx.strokeStyle="#b6fff531";ctx.lineWidth=1.5;
  for(let i=-5;i<=5;i++){
    ctx.beginPath();
    for(let j=-5;j<=5;j++){
      const u=x+i*19+Math.sin(j*.92+time)*8;
      const v=y+j*13+Math.cos(i*.9+time)*5;
      ctx.lineTo(u,v);
      if(i<5&&j<5){
        ctx.lineTo(u+14,v+5);
        ctx.moveTo(u,v);
      }
    }
    ctx.stroke();
  }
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

// Place the live arena artwork on a world map, bow east by default.
// Pass the cached Deathmatch room canvas. Markers use the same local transform.
export function drawWorldFlagship(ctx,deck,x,y,length,time=0,markers=null,heading=0){
  ctx.save();
  ctx.translate(x,y);
  ctx.rotate(heading);
  ctx.scale(length/DM_W,length/DM_W);
  ctx.translate(-DM_X-DM_W/2,-DM_H/2);
  ctx.drawImage(deck,DM_X,0);
  shipRig(ctx,time);
  ctx.save();shipAxes(ctx);ctx.translate(0,DM_PAD);
  drawRoomLife(ctx,time,false,false);
  ctx.restore();
  ctx.save();shipAxes(ctx);shipLife(ctx,time);ctx.restore();
  if(markers)markers(ctx);
  ctx.restore();
}
