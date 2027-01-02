import {legendary} from "./legendary.js";
import {bowLight} from "./sovereign-colors.js";
import {isVoyage} from "./challenges.js";
import {syncLoading,loadingFrame} from "./voyage-loading.js";
import {movement} from "./movement.js";
import {stormFrame} from "./storm-assets.js";
import {crewLighting} from "./combat-light.js";
import {seaBeast} from "./stern.js";
import {outerHall} from "./temple.js";
import {deckDisplays} from "./night-deck.js";
import {hullPath,wake,shipRig,shipAxes} from "./flagship.js";
import {fireCast,stairShadow} from "./nocturne.js";
import {matchDeck} from "./lobby-plan.js";
import {shipContact} from "./ship.js";
import {byVault,vaultX,vaultY} from "./captains-vault.js";
import {shiftLocked} from "./build.js";
import {combat} from "./combat-rules.js";
import {buildPort,dry,portArt} from "./harbor.js";
import {wakeGates} from "./harbor-shrines.js";
import {portSync,harborView,portObjects,liftPirate,championAura,backpack,watchMark} from "./harbor-match.js";
import {travelOffset} from "./veil-state.js";
import {kits,controls,heroEvent,syncHero} from "./heroes.js";
import {prepareActorLight} from "./captain-light.js";
import {carryTreasure} from "./satchel.js";
import {CaptainHUD} from "./captain-hud.js";
import {campaign} from "./campaign-rules.js";
import {battleText,trailDamage,hitNumber} from "./campaign-feedback.js";
import {battleArt,weaponArt,prepareBattle} from "./battle.js";
import {matterLight} from "./matter-vfx.js";
import {grip} from "./undertow.js";
import {voyage,tideSky,tideWater} from "./voyage.js";
import {animateCrew,lightDeck,floorFX,finishFrame} from "./lighting.js";
import {cameraView} from "./combat-camera.js";
import {diagnostics} from "./diagnostics.js";
import {follow,run,sampleRemote,interpolate,updateLeap,advanceMonkFlight,brakeWeight} from "./helm.js";
import {forecast,atmosphere,seaSpray,stormDeck,lift,warning,finalScore} from "./tempest.js";
import {huntHud,huntWorld,huntUpdate,huntEvent,drawBoss} from "./hunt.js";
import {hall} from "./grand-hall.js";
import {pit} from "./pit.js";
import {buildHall,drawHall,hallFire} from "./hall-art.js";
import {hullContact,DM_X,DM_EDGE,DM_PAD,DM_PACKS,DM_LAGOONS,DM_SPAWNS,CARGO} from "./map.js";
import {drawDoubloon,finishDeck,harbour,motion,rigging,signals} from "./tide.js";
import {playOfGame,startReplay,treasureArt} from "./highlights.js";
import {drawCargo,pirateWake} from "./pirate.js";
import {drawEnergy,drawJumps} from "./energy.js";
import {pullPosition,practiceHit,practiceSpecial,effects,specialFx} from "./winter.js";
import { seaMenu, hull, barrier, bombArt, shockwave } from "./pirate.js";
import { arenaHud } from "./hud.js";
import { rewards, unlocks, drawOrbits, WALL_TIME, WALL_CD, CHASE_HOOK_CD, POWER_WAIT } from "./power.js";
import { drawVictory, lobbyParty } from "./celebration.js";
import { drawOffshore } from "./scenery.js";
import {banner,crews,vaultFoam,tideMark} from "./forts.js";
import {portalSign} from "./portal-sign.js";
import { deckSeats, freeSeat, wideDeck, WORLD_W, WORLD_H, WALL, PACK_SPOTS, SPAWNS, HUB_ARCADES, PLATEAUS, itemPoint, crateBoxes, shotBlocks, hubBlocks, boundsFor, inLagoon, inPalm, LAGOONS, PALMS, HUB_W, HUB_H, HUB_MAPS, nearbyMap, HUB_DUMMY, INNER_X, INNER_R } from "./map.js";
import { sfx } from "./audio.js";
import {
  LOOKS,
  buildRoomCanvas,
  loadSprites,
  drawPack,
  drawPickup,
  drawBullet,
  drawParticle,
  drawFloater,
  drawCharacter,
  plateExtras,
  drawCoin,
  drawHud,
  drawRoomLife,
  SPRITES,
  drawBeachLife,
} from "./draw.js";

const atArcade=(f,grounded)=>!grounded&&HUB_ARCADES.some(b=>Math.abs(f.x-b.x-b.w/2)<66 && f.y>=b.y+b.h-5 && f.y<=b.y+b.h+115);
const PLAYER_SPEED = movement.player.speed;
const isFlying = f => f.look?.key==="astra"&&f.hero?.storm>0&&f.hero.storm<=1.8;
const BOT_SPEED = movement.bot.offline;
const BULLET_SPEED = 830;
const HEAL_AMOUNT = 40;
const PACK_WAIT = 8;
const RESPAWN_DELAY = 0.5;
const isDeathmatch = mode => ["dm","dm2","deck","pit"].includes(mode);

function pitContact(x,y,r,actor){
  const [cx,cy,rx,ry]=pit.rim;
  const d=Math.hypot((x-cx)/(rx-r),(y-cy)/(ry-r));
  if(d<=1)return false;
  if(actor){actor.x=cx+(x-cx)/d;actor.y=cy+(y-cy)/d}
  return true;
}
const respawnDelay = mode => isVoyage(mode) ? campaign.rift.respawn : mode === "hill" ? 5 : RESPAWN_DELAY;
const CAMERA_HEIGHT = 620;
const dashSpeed = f => f.hero ? movement.bot.dodge : f.level>=5 ? 815 : 740;
const DODGE_TIME = movement.player.dodgeTime;
function dashDistance(f,dt){
  // Integrate a front-loaded speed curve. Its area is exactly the original dash.
  const remaining=Math.max(0,f.dodgeT),span=Math.min(dt,remaining);
  return dashSpeed(f)*span*(1+.18*((2*remaining-span)/DODGE_TIME-1));
}
const DODGE_CD = 2;
const THROW_SPEED=710, BOMB_FUSE=1.5;
const GRAPPLE_CD = 7.5;
const GRAPPLE_RANGE = 780;
const GRAPPLE_SPEED = 1120;
const MATCH_LEN = 300;
const PODIUM_LEN = 8;
const ULT_TIME = 8;
const COINS_ON = false;
const PISTOL_RATE = 0.42;
const VOID_RATE = 1.55;
const FIRE_GAP = 0.22;
const FIRE_MAG = 6;
const FIRE_RELOAD = 1.7;
const FIRE_DAMAGE = 35;
const BEACH = {
  arc: {name:"Arc Cannon", color:"#50edff", speed:690, life:1.32, r:8, damage:58, rate:.59},
  coconut: {name:"Coconut", color:"#cc864e", speed:650, life:1.24, r:10, damage:54, rate:.76},
  ball: {name:"Beach Ball", color:"#ff5959", speed:690, life:1.65, r:11, damage:36, rate:.5},
  starfish: {name:"Starfish", color:"#ff9455", speed:1000, life:.55, r:5, damage:13, rate:.13},
  shell: {name:"Shotgun", color:"#ffa7cc", speed:850, life:1, r:5, damage:16, rate:.7},
  bubble: {name:"Bubbles", color:"#6ce7ff", speed:480, life:1.05, r:17, damage:28, rate:.39},
};
const GUNS = new Set(["sniper", "grenade", "fire", "board", "laser", "ak", ...Object.keys(BEACH)]);

const SLOT_CODES = ["Digit1","Digit2","Digit3","Digit4","Digit5","Digit6","Digit7","Digit8","Digit9","Digit0","KeyZ","KeyX","KeyC"];


const LASER_RANGE = 380;
const LASER_DAMAGE = 13;
const AK_RATE = 0.14;
const AK_DAMAGE = 15;
const BOARD_DAMAGE = 55;
const GRENADE_RADIUS = 160;

const KIND = {
  ...BEACH,
  pistol: { name: "Pistol", detail: "" },
  sniper: { name: "Thunderpiercer", detail: "∞", color: "#d7ecff" },
  grenade: { name: "Grenade", detail: "∞", color: "#d6ff7a" },
  fire: { name: "Fire", detail: "6", color: "#ffb03a" },
  shield: { name: "Shield", detail: "1 use", ammo: 1, color: "#f4d56a" },
  armor: { name: "Armor", detail: "50", color: "#7ec8ef" },
  board: { name: "Board", detail: "∞", color: "#f4d27a" },
  laser: { name: "Laser", detail: "hold", color: "#7ef0ff" },
  ak: { name: "Pulse Laser", detail: "∞", color: "#c45c26" },
  ultimate: { name: "ULT", detail: "fast" },
  empty: { name: "—", detail: "" },
};

function clamp(v, a, b) {
  return Math.max(a, Math.min(b, v));
}

function cleanName(raw) {
  const chars = Array.from(String(raw || "").replace(/\s+/g, " ").trim());
  return chars.slice(0, 16).join("") || "Player";
}

function angleDelta(a, b) {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

function lerpAngle(a, b, t) {
  return a + angleDelta(a, b) * t;
}

function beamPoint(b,x,y){
  const u=x-b.cx,v=y-b.cy;
  return {x:u*b.cos+v*b.sin,y:v*b.cos-u*b.sin};
}
function circleHitsBox(x, y, r, box) {
  if(box.base)return Math.hypot(x-box.base.x,y-box.base.y)<r+box.base.r;
  if(box.local){
    if(x+r<=box.x||x-r>=box.x+box.w||y+r<=box.y||y-r>=box.y+box.h)return false;
    const p=beamPoint(box,x,y);
    return circleHitsBox(p.x,p.y,r,box.local);
  }
  const cx = clamp(x, box.x, box.x + box.w);
  const cy = clamp(y, box.y, box.y + box.h);
  const dx = x - cx;
  const dy = y - cy;
  return dx * dx + dy * dy < r * r;
}

function pushOutEllipse(ent, e) {
  let dx = ent.x - e.x;
  let dy = ent.y - e.y;
  const nx = dx / e.rx;
  const ny = dy / e.ry;
  const dist = Math.hypot(nx, ny) || 0.0001;
  const limit = 1 + (ent.r * 0.65) / Math.min(e.rx, e.ry);
  if (dist >= limit) return;
  const scale = limit / dist;
  ent.x = e.x + dx * scale;
  ent.y = e.y + dy * scale;
}

function pushOutCircle(ent, spot) {
  let dx = ent.x - spot.x;
  let dy = ent.y - spot.y;
  const dist = Math.hypot(dx, dy) || 0.0001;
  const need = spot.r + ent.r;
  if (dist >= need) return;
  ent.x = spot.x + (dx / dist) * need;
  ent.y = spot.y + (dy / dist) * need;
}

function pushOut(ent, box) {
  if(box.base)return pushOutCircle(ent,box.base);
  if(box.local){
    const p=beamPoint(box,ent.x,ent.y);
    p.r=ent.r;
    pushOut(p,box.local);
    ent.x=box.cx+p.x*box.cos-p.y*box.sin;
    ent.y=box.cy+p.x*box.sin+p.y*box.cos;
    return;
  }
  const closestX = clamp(ent.x, box.x, box.x + box.w);
  const closestY = clamp(ent.y, box.y, box.y + box.h);
  let dx = ent.x - closestX;
  let dy = ent.y - closestY;
  const d2 = dx * dx + dy * dy;
  if (d2 >= ent.r * ent.r) return;
  if (d2 === 0) {
    const left = ent.x - box.x;
    const right = box.x + box.w - ent.x;
    const top = ent.y - box.y;
    const bottom = box.y + box.h - ent.y;
    const min = Math.min(left, right, top, bottom);
    if (min === left) ent.x = box.x - ent.r;
    else if (min === right) ent.x = box.x + box.w + ent.r;
    else if (min === top) ent.y = box.y - ent.r;
    else ent.y = box.y + box.h + ent.r;
    return;
  }
  const d = Math.sqrt(d2);
  const overlap = ent.r - d;
  ent.x += (dx / d) * overlap;
  ent.y += (dy / d) * overlap;
}

function segmentHitsBox(x1, y1, x2, y2, box) {
  if(box.local){
    const a=beamPoint(box,x1,y1),b=beamPoint(box,x2,y2);
    return segmentHitsBox(a.x,a.y,b.x,b.y,box.local);
  }
  let t0 = 0;
  let t1 = 1;
  const dx = x2 - x1;
  const dy = y2 - y1;
  const p = [-dx, dx, -dy, dy];
  const q = [x1 - box.x, box.x + box.w - x1, y1 - box.y, box.y + box.h - y1];
  for (let i = 0; i < 4; i++) {
    if (p[i] === 0) {
      if (q[i] < 0) return false;
    } else {
      const r = q[i] / p[i];
      if (p[i] < 0) {
        if (r > t1) return false;
        if (r > t0) t0 = r;
      } else {
        if (r < t0) return false;
        if (r < t1) t1 = r;
      }
    }
  }
  return true;
}

function pushOnly(a, b) {
  let dx = a.x - b.x;
  let dy = a.y - b.y;
  let dist = Math.hypot(dx, dy);
  const min = a.r + b.r;
  if (dist >= min) return;
  if (dist === 0) {
    dx = 1;
    dy = 0;
    dist = 1;
  }
  const push = min - dist;
  a.x += (dx / dist) * push;
  a.y += (dy / dist) * push;
}

function separate(a, b) {
  let dx = b.x - a.x;
  let dy = b.y - a.y;
  let dist = Math.hypot(dx, dy);
  const min = a.r + b.r;
  if (dist >= min) return;
  if (dist === 0) {
    dx = 1;
    dy = 0;
    dist = 1;
  }
  const push = (min - dist) / 2;
  const nx = dx / dist;
  const ny = dy / dist;
  a.x -= nx * push;
  a.y -= ny * push;
  b.x += nx * push;
  b.y += ny * push;
}

export class Game {
  constructor(canvas, input) {
    this.canvas = canvas;
    this.captainHUD=new CaptainHUD();
    this.input = input;
    this.ctx = canvas.getContext("2d");
    this.phase = "title";
    this.place = "hub";
    this.mode = "dm";
    this.time = 0;
    this.playTime = 0;
    this.cssW = 1;
    this.cssH = 1;
    this.dpr = 1;
    this.room = null;
    this.bounds = boundsFor("hub", "dm");
    this.prepareSprites=()=>{
      this.prepareSprites=()=>{};
      loadSprites(()=>{
        // Only rebuild a deck that was actually entered before sprites loaded.
        const warm=()=>{
          // A fast join can precede the last sprite when the browser cache is cold.
          const late=this.arenaKey==="dm:riviera"&&!this.arenaArt?.temple;
          if(!late)return;
          const deck=buildRoomCanvas("dm","riviera");
          finishDeck(deck,"dm");
          this.arenaKey="dm:riviera";
          if(this.room===this.arenaArt)this.room=deck;
          this.cacheArena(deck);
        };
        if(window.requestIdleCallback)requestIdleCallback(warm,{timeout:1500});
        else setTimeout(warm,100);
      });
    };
    this.blocks = hubBlocks();
    this.crates = crateBoxes();
    this.fighters = [];
    this.player = null;
    this.bullets = [];
    this.particles = [];
    this.floaters = [];
    this.campaignText=null;
    this.feed = [];
    this.chat = [];
    this.chatOpen = false;
    this.packs = [];
    this.vignette = 0;
    this.healFlash = 0;
    this.shots = 0;
    this.grenades = [];
    this.blasts = [];
    this.echoes = [];
    this.hooks = [];
    this.coins = [];
    this.bombs = [];
    this.flags = [];
    this.prompt = "";
    this.result = null;
    this.victory = null;
    this.partyUntil = 0;
    this.calm = false;
    this.beam = null;
    this.items = [];
    this.matchTime = 0;
    this.phaseName = "play";
    this.podiumRows = [];
    this.online = false;
    this.net = null;
    this.netId = "";
    this.roomCode = "";
    this.shareLink = "";
    this.linkLost = false;
    this.spawnWait = 0;
    this.stateAcc = 0;
    this.sentStates=[];this.sequence=0;
    this.resetPacks();
  }

  resize() {
    this.detail??=2;
    // Give desktop actors and the HUD subpixel coverage even at native
    // 1x. Bound the extra samples on large displays and leave touch alone.
    const native=Math.min(window.devicePixelRatio||1,[1,1.3,1.65,2][this.detail]);
    const budget=Math.sqrt(4608000/(window.innerWidth*window.innerHeight));
    this.dpr=this.input.touch?native:Math.max(native,Math.min(budget,[1,1,1.35,1.65][this.detail]));
    this.cssW = window.innerWidth;
    this.cssH = window.innerHeight;
    this.canvas.width = Math.floor(this.cssW * this.dpr);
    this.canvas.height = Math.floor(this.cssH * this.dpr);
  }

  get uiScale(){
    return (this.uiScalePreview??this.combatCamera?.scale??100)/100;
  }

  get combatZoom(){
    return this.phase==="play"&&!(this.port&&this.phaseName==="ready") ? .8 : 1;
  }

  view() {
    // Keep landscape framing. Reserve enough lateral visibility in portrait.
    const spanW = this.grounded||this.port ? HUB_W : wideDeck(this.mode) ? this.bounds.w : INNER_R - INNER_X;
    const spanH = this.bounds.h;
    const originX = this.grounded || wideDeck(this.mode) ? 0 : INNER_X;
    if (this.phase !== "play") {
      const scale = Math.min(this.cssW / spanW, this.cssH / spanH);
      return { scale, camX: originX + spanW / 2, camY: spanH / 2 };
    }
    // Aim and rendering share the same centre, even during a dash or respawn.
    const heightScale=this.cssH/CAMERA_HEIGHT;
    const baseScale = this.input.touch ? Math.max(this.cssW/spanW,Math.min(heightScale,this.cssW/480))
      : Math.max(heightScale,this.cssW/spanW)*.85;
    // World-only zoom. Campaign and both Trial entry points share one lens.
    const framing=this.place==="hub"||this.port ? .8 : 1;
    const scale=baseScale*this.combatZoom*framing*1.15;
    if(this.port&&this.player){
      const special=harborView(this,scale);
      if(special)return special;
    }
    const focus=this.phaseName==="triumph"?this.fighters.find(f=>f.monster):
      (this.chase&&this.watching)||this.player;
    const cam=this.camera;
    if(this.model&&this.player)return this.model.follow(cam?cameraView(this,cam,scale):{scale,camX:focus.x,camY:focus.y});
    if(cam)return cameraView(this,cam,scale);
    return {scale,camX:focus?.x??originX+spanW/2,camY:focus?.y??spanH/2};
  }

  get pitchScale(){
    return !this.input.touch&&(this.grounded||this.port||isDeathmatch(this.mode)&&!this.chase) ? .91 : 1;
  }

  screenToWorld(cssX, cssY) {
    const { scale, camX, camY } = this.view();
    const x=(cssX-this.cssW/2)/scale+camX;
    const y=(cssY-this.cssH/2)/(scale*this.pitchScale)+camY;
    return {x,y:this.model?this.model.aim(x,y):y};
  }

  resetPacks() {
    this.packs = PACK_SPOTS.map((spot, i) => ({
      i,
      x: spot.x,
      y: spot.y,
      r: 16,
      ready: true,
      timer: 0,
      wait: PACK_WAIT,
      pending: 0,
    }));
  }

  start(name) {
    this.leaveNet();
    this.linkLost = false;
    this.spawnWait = 0;
    this.input.clear();
    this.phase = "play";
    this.time = 0;
    this.blood?.clear();
    this.playTime = 0;
    this.bullets = [];
    this.particles = [];
    this.floaters = [];
    this.campaignText=null;
    this.feed = [];
    this.chat = [];
    this.chatOpen = false;
    this.vignette = 0;
    this.healFlash = 0;
    this.shots = 0;
    this.resetPacks();
    const bots = [
      ["Brine", "brine"],
      ["Soulkeeper", "wick"],
      ["Pinch", "pinch"],
    ];
    this.fighters = [
      this.makeFighter({
        id: "player",
        name: cleanName(name),
        spawn: SPAWNS[0],
        look: LOOKS.rook,
        isPlayer: true,
      }),
    ];
    bots.forEach(([botName, look], i) => {
      this.fighters.push(this.makeFighter({
        id: "bot" + i,
        name: botName,
        spawn: SPAWNS[i + 1],
        look: LOOKS[look],
        isPlayer: false,
      }));
    });
    this.player = this.fighters[0];
    this.beginRound();
  }

  makeFighter({ id, name, spawn, look, isPlayer }) {
    return {
      id,
      name,
      look,
      isPlayer,
      x: spawn.x,
      y: spawn.y,
      r: 20,
      angle: Math.atan2(WORLD_H / 2 - spawn.y, WORLD_W / 2 - spawn.x),
      hp: 100,
      maxHp: 100,
      coins: 0,
      frags: 0,
      deaths: 0,
      cooldown: 0,
      fireRate: isPlayer ? 0.2 : 0.85 + Math.random() * 0.25,
      respawn: 0,
      invuln: isPlayer ? 2 : 0.6,
      hitFlash: 0,
      recoil: 0,
      moving: false,
      dodgeCharges: 2,
      dodgeCd: 0,
      dodgeCdMax: 2,
      dodgeT: 0,
      dodgeVx: 1,
      dodgeVy: 0,
      spaceLock: false,
      knifeT: 0,
      grappleCd: 0,
      grapple: null,
      hookLock: false,
      castLock: false,
      slots: [{ kind: "pistol" }],
      slot: 0,
      shield: 0,
      fireMag: FIRE_MAG,
      fireReload: 0,
      spent: {},
      bounties: 0,
      powerups: 0,
      level: 1,
      ultUntil: 0,
      streak: 0,
      strafe: Math.random() < 0.5 ? -1 : 1,
      think: 0.4,
      wander: null,
    };
  }

  update(dt) {
    const realDt=dt;
    if(this.phaseName==="score"){
      this.remaining=Math.max(0,(this.phaseEnd-performance.now())/1000);
      return;
    }
    if(this.slow || (this.phaseName==="play"&&this.place==="arena"&&!this.port&&!this.overtime&&this.phaseEnd&&performance.now()>=this.phaseEnd))dt*=.25;
    this.time += dt;
    if (this.phase !== "play" || this.victory) return;
    this.playTime += dt;
    this.shake=Math.max(0,(this.shake||0)-dt*28);
    this.remaining=Math.max(0,((this.phaseEnd||0)-performance.now())/1000);

    if(this.chase)huntUpdate(this);
    for(const f of this.fighters)if(f.leap)updateLeap(f,this.time,performance.now());

    if(this.player?.wall && this.time>(this.nextHum||0)){
      this.nextHum=this.time+.32;
      sfx.pulse(150,.3,.04);
    }
    for(const g of this.bombs){
      const step=Math.min(dt,Math.max(0,g.life));
      if(step>0)this.advanceBomb(g,step);
      g.life-=step;
      const decay=Math.exp(-dt*21);
      g.offsetX=(g.offsetX||0)*decay;
      g.offsetY=(g.offsetY||0)*decay;
      if(g.owner===this.player?.id && g.life>0 && this.time>(this.beep||0)){
        this.beep=this.time+.06+g.life*.2;
        sfx.pulse(1200-g.life*300,.06,.06);
      }
    }
    if(this.phaseName==="hub"&&this.bombs.length){
      for(const g of this.bombs)if(g.life<=0)this.explode({...g,cosmetic:true});
      this.bombs=this.bombs.filter(g=>g.life>0);
    }

    if(this.frozen||this.port?.locked||this.loading){
      if(this.phaseName==="versus"){
        this.particles=this.particles.filter(p=>{
          p.x+=p.vx*dt;p.y+=p.vy*dt;p.life-=dt;
          return p.life>0;
        });
      }

      return;
    }
    this.vignette = Math.max(0, this.vignette - dt * 1.4);
    this.healFlash = Math.max(0, this.healFlash - dt);

    for (const item of this.items) {
      if (item.wait <= 0) continue;
      item.wait = Math.max(0, item.wait - dt);
    }

    for (const pack of this.packs) {
      if (pack.pending > 0) pack.pending = Math.max(0, pack.pending - dt);
      if (pack.ready) continue;
      pack.timer -= dt;
      if (pack.timer <= 0) {
        pack.timer = 0;
        if (!this.online) pack.ready = true;
      }
    }

    this.cameraStep=realDt;
    this.pendingControls=null;
    for (const f of this.fighters) {
      f.frameX=f.x;f.frameY=f.y;
      this.updateFighter(f, dt);
    }

    const living = this.fighters.filter((f) => f.respawn <= 0&&(f.isPlayer||!f.hero?.hidden));
    if (this.online) {
      const me = this.player;
      if (me && me.respawn <= 0 && !me.monkFlight && !me.hero?.scope && !me.hero?.wrath && !me.hero?.shade && !me.hero?.disoriented) {
        const beforePush=this.port?[me.x,me.y]:null;
        for (const other of living) {
          if (other !== me && !this.chase&&!me.root&&!other.root) pushOnly(me, other);
        }
        this.solve(me,beforePush);
      }
    } else {
      for (let i = 0; i < living.length; i++) {
        for (let j = i + 1; j < living.length; j++) separate(living[i], living[j]);
      }
      for (const f of living) this.solve(f);
    }

    // Resolve contact before choosing the aim origin. Movement skills which
    // need the cursor earlier in this tick have already sampled the same view.
    this.advanceCamera();
    if(this.pendingControls){
      const f=this.player,{mouse,touch}=this.input;
      this.aimPlayer(f);
      controls(this,f,this.pendingControls,this.pendingFire,touch,mouse,
        this.phaseName==="hub"&&(atArcade(f,this.grounded)||nearbyMap(f)));
      this.pendingControls=null;
    }
    for(const f of this.fighters){
      const previous=f.gait;
      animateCrew(f,dt,this.time,this.combatZoom);
      if(f.isPlayer&&f.skin==="netherwing"&&previous<.7&&f.gait>=.7&&
          !f.dodgeT&&!f.down&&!f.respawn&&this.time>=(f.wingBeatAt??0)){
        sfx.playEffect("slipstream",.2,{rate:.93,fadeAt:.26});
        f.wingBeatAt=this.time+2.6;
      }
    }
    this.updateBullets(dt);
    this.updateGrenades(dt);
    this.updateFx(dt);
    if (!this.online && !this.chase && !this.player?.wall) { this.collectPacks(); this.collectCoins(); this.updatePickups(); }
    if (!this.online) {
      this.matchTime += dt;
      this.advanceMatch();
    } else if (this.matchSyncAt) {
      this.matchTime = this.matchSync + (performance.now() - this.matchSyncAt) / (this.slow?4000:1000);
    }

    for (const fighter of this.fighters) {
      for(const key of ["active","root","specialCd","bombCd","wallCd","wall","impact","bite","biteCd","unlocked"])
        fighter[key]=Math.max(0,(fighter[key]||0)-dt);
      if (fighter.surfUntil) fighter.surf = Math.max(0, fighter.surfUntil - this.matchTime);
      else fighter.surf = 0;
    }
    this.prompt = this.promptText();
    this.expireUlt();
    const damping=Math.pow(.9,60*dt);
    let aliveParticles=0;
    for (const p of this.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= damping;
      p.vy *= damping;
      p.life -= dt;
      if(p.life>0)this.particles[aliveParticles++]=p;
    }
    this.particles.length=aliveParticles;
    if(aliveParticles>90)this.particles.splice(0,aliveParticles-90);

    for (const fl of this.floaters) {
      fl.y += fl.vy * dt;
      fl.life -= dt;
    }
    this.floaters = this.floaters.filter((fl) => fl.life > 0).slice(-24);

    for (const item of this.feed) item.life -= dt;
    this.feed = this.feed.filter((item) => item.life > 0);
    this.sendState(realDt);
  }

  updateFighter(f, dt) {
    if (f.say) {
      f.say.life -= dt;
      if (f.say.life <= 0) f.say = null;
    }
    f.cooldown = Math.max(0, f.cooldown - dt);
    if(!f.cooldown)f.sniperTime=0;
    const maxCharges=f.hero?1:2;
    if (!this.port && (f.dodgeCharges ?? maxCharges) < maxCharges) {
      f.dodgeCd = Math.max(0, (f.dodgeCd || 0) - dt);
      if (f.dodgeCd <= 0) {
        f.dodgeCharges = Math.min(maxCharges, (f.dodgeCharges ?? 0) + 1);
        f.dodgeCd = f.dodgeCharges < maxCharges ? (f.dodgeCdMax || DODGE_CD) : 0;
      }
    } else if(!this.port) {
      f.dodgeCd = 0;
    }
    if (!f.isPlayer) f.dodgeT = Math.max(0, f.dodgeT - dt);
    f.grappleCd = Math.max(0, (f.grappleCd || 0) - dt);
    if (f.fireReload && f.fireReload <= this.matchTime && (f.fireMag || 0) <= 0) {
      f.fireMag = FIRE_MAG;
      f.fireReload = 0;
    }
    f.knifeT = Math.max(0, f.knifeT - dt);
    f.hitFlash = Math.max(0, f.hitFlash - dt * 4.5);
    f.recoil = Math.max(0, f.recoil - dt * 32);
    f.invuln = Math.max(0, f.invuln - dt);
    if(f.tow){
      f.segment=null;
      if(pullPosition(f,f.tow,this.time))return;
      f.tow=null;
      f.tx=f.x;f.ty=f.y;
    }
    if (this.chase && f.eaten) { f.moving=false; return; }
    if (f.isRemote) {
      this.updateRemote(f, dt);
      return;
    }
    if (f.respawn > 0) {
      if(this.port){
        f.moving=false;
        f.respawn=Math.max(.01,f.respawn-dt);
        return;
      }
      if (f.isPlayer) {
        f.spaceLock = this.input.keys.has("Space");
      }
      f.respawn -= dt;
      f.moving = false;
      if (f.respawn <= 0) this.respawn(f);
      return;
    }
    const prevX = f.x;
    const prevY = f.y;
    if (f.isPlayer) {
      this.updatePlayer(f, dt);
      f.dodgeT=Math.max(0,f.dodgeT-dt);
    } else this.updateBot(f, dt);
    f.moving = Math.hypot(f.x - prevX, f.y - prevY) > 18*dt;
    if (f.moving && Math.random() < dt * 10) {
      this.particles.push({
        x: f.x + (Math.random() - 0.5) * 8,
        y: f.y + 12,
        vx: (Math.random() - 0.5) * 16,
        vy: 10,
        life: 0.28,
        max: 0.28,
        s: 2,
        color: "rgba(120,90,50,0.35)",
        kind: "dust",
        rot: 0,
      });
    }
  }

  setWall(up) {
    const f=this.player;
    if(!f || !["play","hub"].includes(this.phaseName) || this.victory ||
       this.chatOpen || this.consoleOpen || this.menuOpen || f.down || f.respawn>0 || f.root>0)return;
    if(up){
      if(f.wall || f.wallCd || f.wallPending!=null||f.hero?.buff[0])return;
      // The shield overlays the held weapon. Never replace the inventory slot.
      f.wall=WALL_TIME;
      f.grapple=null;
      f.dodgeT=f.knifeT=f.dashIntent=f.hookIntent=0;
      sfx.pulse(810,.25,.13);
    }else{
      if(!f.wall)return;
      f.wall=0;
      f.wallCd=WALL_CD;
    }
    if(this.net){
      f.wallPending=up;
      this.net.send({t:"wall",up,a:f.angle});
    }
  }

  advanceCamera(){
    if(this.cameraStep==null)return;
    follow(this,this.cameraStep);
    this.cameraStep=null;
  }

  aimPlayer(f){
    if(this.input.touch)return;
    const mouse=this.input.mouse;
    const target=this.screenToWorld(mouse.cssX,mouse.cssY);
    f.angle=Math.atan2(target.y-f.y,target.x-f.x);
  }

  updatePlayer(f, dt) {
    if(f.hero?.disoriented||f.hero?.legendTravel){
      // Use the validated kick path when available, otherwise follow snapshots.
      const keys=this.input.keys;
      f.spaceLock=keys.has("Space");
      f.hookLock=keys.has("ShiftLeft")||keys.has("ShiftRight");
      for(const slot of "qer")f["held"+slot]=keys.has("Key"+slot.toUpperCase());
      if(f.monkFlight)advanceMonkFlight(f,this.time);
      else this.updateRemote(f,dt);
      return;
    }
    // Clamp the final step to the fraction of dash time still available.
    const dashStep = dashDistance(f,dt);
    if (this.chatOpen || this.consoleOpen || this.menuOpen) {
      f.vector=null;
      f.spaceLock = true;
      f.hookLock = true;
      if (f.grapple) this.pullGrapple(f, dt);
      else if (f.dodgeT > 0) this.moveEntity(f, f.dodgeVx * dashStep, f.dodgeVy * dashStep);
      return;
    }
    const {keys, touch, mouse} = this.input;
    const pressed = code => keys.has(code) || this.input.buffer?.has(code) || touch?.taps.has(code);
    const monk=f.look.key==="monk";
    const modifier=pressed("ShiftLeft")||pressed("ShiftRight");
    const space=pressed("Space");
    const hook = !shiftLocked(f)&&modifier;
    const dash = space;
    const secondaryTap=mouse.secondaryTap||touch?.taps.has("Mouse2");
    const firing = mouse.shotTap || ((monk||!f.hero||!combat.kits[f.look.key]) &&
      (mouse.down || touch?.firing));
    if(f.hero?.diveLeft){
      f.spaceLock=!!dash;f.hookLock=!!hook;
      return;
    }
    let mx = touch?.x || 0;
    let my = touch?.y || 0;
    if (touch) {
      if (touch.angle != null) f.angle = touch.angle;
      else if (mx || my) f.angle = Math.atan2(my,mx);
    }
    if (pressed("KeyW")) my -= 1;
    if (pressed("KeyS")) my += 1;
    if (pressed("KeyA")) mx -= 1;
    if (pressed("KeyD")) mx += 1;
    if(this.phaseName==="hub"){
      if(this.input.buffer?.has("KeyF")&&!f.root&&byVault(f)){
        if(this.online)this.vaultRequest=!this.vaultOpen;
        else this.vaultOpen=!this.vaultOpen;
      }else if(!this.online&&!byVault(f))this.vaultOpen=false;
      if(mx||my||hook||secondaryTap||dash||firing||f.wall||f.grapple||f.dodgeT||
         (f.hero?.qReady&&pressed("KeyQ"))||(f.hero?.eReady&&pressed("KeyE"))||
         (!f.hero?.skillsPaused&&(pressed("KeyQ")||pressed("KeyE")||pressed("KeyR"))))f.seat=null;
      else if(this.input.buffer?.has("KeyF")&&!f.root&&!byVault(f)){
        const index=freeSeat(f,this.fighters);
        f.seat=f.seat!=null||index<0?null:index;
      }
    }

    if(!this.online||hook||dash||f.hookIntent>this.time||f.dashIntent>this.time||
       f.root>0||f.wall>0||this.chase||f.hero?.scope||f.hero?.wrath||f.hero?.shade){
      this.advanceCamera();
      this.aimPlayer(f);
    }
    if(f.root>0){
      if(f.hero?.vortex){
        if(hook&&!f.hookLock&&!f.grappleCd&&!f.grapple)this.fireGrapple(f,mx,my);
        f.hookLock=!!hook;
        if(f.grapple)this.pullGrapple(f,dt);
      }
      return;
    }
    if(f.hero?.scope||f.hero?.wrath||f.hero?.shade){
      f.spaceLock=!!dash;f.hookLock=!!hook;
      controls(this,f,pressed,firing,touch,mouse,false);
      return;
    }
    let speed = f.hero?PLAYER_SPEED*(f.hero.move??1)*(f.brine>0?.63:1):PLAYER_SPEED * (f.brine>0?.63:1) * (this.chase&&f.haste>0?1.24:1) * (f.tide>0 ? .64 : 1) * (f.active&&f.special==="boots"?2:1) * (this.hasUlt(f) ? 2.2 : 1) * (f.level >= 11 ? 1.2 : 1);
    if(this.model&&!isFlying(f))speed*=this.model.walkFactor(f.x,f.y);
    if(f.wall>0){
      run(this,f,mx,my,speed,dt);
      return;
    }
    if(this.chase && f.monster) {
      if(pressed("Space")&&!f.spaceLock&&!f.boostCd)this.net?.send({t:"boost"});
      f.spaceLock=keys.has("Space");
      const step=movement.bot.chaseBaseSpeed*this.monsterSpeed*(f.tired>0?.48:f.boost>0?1.65:1)*dt;
      run(this,f,mx,my,step/(dt||1),dt);
      if(pressed("KeyE")&&!f.scanLock)this.net?.send({t:"vision"});
      f.scanLock=keys.has("KeyE");
      if(touch?.taps.has("Devour"))this.net?.send({t:"bite"});
      if(touch?.taps.has("Slam"))this.net?.send({t:"slam"});
      return;
    }
    // Buffer a fresh press for 110 ms. Holding a key never repeats it.
    if(dash&&!f.spaceLock&&this.port?.phase!=="gate")f.dashIntent=this.time+.11;
    if(hook&&!f.hookLock){
      // Recasts use a fresh press and the cursor at that instant. Never
      // queue an early press to teleport when the initial half-second ends.
      if(f.hero?.stepLeft){
        f.hookIntent=0;
        if(!f.grapple&&this.phaseName!=="podium")this.fireGrapple(f,mx,my);
      }else f.hookIntent=this.time+.11;
    }
    if(f.dashIntent>this.time&&!f.grapple&&!f.dodgeT&&(f.dodgeCharges??2)>0){
      f.dashIntent=0;
      this.startDodge(f,mx,my);
      this.stateAcc=.05;
    }
    f.spaceLock = space;
    if(f.hookIntent>this.time&&!f.grappleCd&&!f.grapple&&this.phaseName!=="podium"&&!(f.look.key==="rift"&&f.dodgeT>0)){
      f.hookIntent=0;
      this.fireGrapple(f,mx,my);
    }
    f.hookLock = !!hook;
    if(this.online){
      if(f.grapple)this.pullGrapple(f,dt);
      else if(f.dodgeT>0){
        const step=dashStep||dashDistance(f,dt);
        this.moveEntity(f,f.dodgeVx*step,f.dodgeVy*step);
      }else if(!f.hero?.monkAction||f.hero.monkAction==="q")run(this,f,mx,my,speed,dt);
      this.pendingControls=pressed;
      this.pendingFire=firing;
      return;
    }
    // V remains available when E is reserved for an arcade or the map table.
    if(this.phaseName==="hub"&&pressed("KeyV")&&!f.practiceLock)practiceSpecial(this);
    f.practiceLock=keys.has("KeyV");
    if (!this.chase && pressed("KeyE") && !f.useLock) this.tryUse(f);
    f.useLock = keys.has("KeyE");
    const bomb=pressed("ControlLeft")||pressed("ControlRight");
    if(bomb && !f.bombHeld && !f.bombCd && ["play","hub"].includes(this.phaseName)
       && !this.bombs.some(g=>g.owner===f.id)){
      this.startLaunch(f,f.angle);
      const g={owner:f.id,x:f.x,y:f.y,vx:THROW_SPEED*Math.cos(f.angle),
        vy:THROW_SPEED*Math.sin(f.angle),life:BOMB_FUSE,pendingUntil:this.time+.8};
      this.advanceBomb(g,64/THROW_SPEED);
      this.bombs.push(g);
      this.net?.send({t:"bomb",a:f.angle});
      f.bombCd=10;
    }
    f.bombHeld=bomb;
    if (!firing) f.castLock = false;
    if (!f.digitWas) f.digitWas = new Set();
    for (let i = 0; i < SLOT_CODES.length; i++) {
      const code = SLOT_CODES[i];
      const down = pressed(code);
      const slot = f.slots[i];
      if (down && !f.digitWas.has(code) && slot && slot.kind !== "empty") {
        f.slot = i;
        if (slot.kind === "shield" && this.phaseName !== "podium") this.castShield(f);
      }
      if (down) f.digitWas.add(code);
      else f.digitWas.delete(code);
    }

    if (f.grapple) this.pullGrapple(f, dt);
    else if (f.dodgeT > 0) {
      const step=dashStep||dashDistance(f,dt);
      this.moveEntity(f,f.dodgeVx*step,f.dodgeVy*step);
    } else {
      run(this,f,mx,my,speed,dt);
    }

    if (!touch) {
      const cursor = this.screenToWorld(mouse.cssX,mouse.cssY);
      f.angle = Math.atan2(cursor.y-f.y,cursor.x-f.x);
    }
    const held = f.slots[f.slot]?.kind;
    if (!firing || held !== "laser") {
      this.beam = null;
      if (f.laserOn) sfx.laserStop();
      f.beaming = false;
      f.laserOn = false;
    }
    if (firing && !this.chase) this.shoot(f);
    if(firing && this.chase && !f.cooldown){
      f.cooldown=f.charge>0?.14:.225;
      this.net?.send({t:"pulse",a:f.angle});
    }
  }

  startDodge(f, mx, my) {
    const len = Math.hypot(mx, my);
    if (len > 0) {
      f.dodgeVx = mx / len;
      f.dodgeVy = my / len;
    } else {
      f.dodgeVx = Math.cos(f.angle);
      f.dodgeVy = Math.sin(f.angle);
    }
    f.dodgeT = DODGE_TIME;
    if(f.look?.key==="shadowgem"||f.look?.key==="amora")f.rangerRoll={at:this.time,a:Math.atan2(f.dodgeVy,f.dodgeVx),dash:true,duration:DODGE_TIME+.055};
    if(f.isPlayer)this.net?.send({t:"cast",slot:"dash",
      a:f.look?.key==="monk"?Math.atan2(f.dodgeVy,f.dodgeVx):f.angle});
    if (f.hero || this.place !== "hub") {
      f.dodgeCharges = Math.max(0, (f.dodgeCharges ?? 2) - 1);
      if ((f.dodgeCd || 0) <= 0) {
        f.dodgeCdMax = this.chase ? .78 : (f.hero?.dashMax??DODGE_CD);
        f.dodgeCd = f.dodgeCdMax;
      }
    }
    if (f.surf > 0) {
      this.particles.push({
        x: f.x, y: f.y, vx: -f.dodgeVx * 30, vy: -f.dodgeVy * 30,
        life: 0.35, max: 0.35, s: 10, color: "#ef6b4a", kind: "spark", rot: 0,
      });
    }
    if(f.isPlayer){
      if(f.skin==="netherwing"){
        sfx.playEffect("veil-step",.53,{rate:1.28,fadeAt:.26});
        sfx.playEffect("slipstream",.34,{delay:DODGE_TIME*.84,rate:1.18,fadeAt:.32});
        f.wingBeatAt=this.time+2.6;
      }else sfx.dodge(f.look?.key);
    }
    for (let i = 0; i < 7; i++) {
      this.particles.push({
        x: f.x,
        y: f.y,
        vx: -f.dodgeVx * (40 + Math.random() * 80) + (Math.random() - 0.5) * 40,
        vy: -f.dodgeVy * (40 + Math.random() * 80) + (Math.random() - 0.5) * 40,
        life: 0.22,
        max: 0.22,
        s: 3 + Math.random() * 3,
        color: i % 2 ? "#fffaf0" : f.skin==="suncoil"?"#ffb637":legendary(f.skin)?.accent??bowLight(f.skin)??f.look.accent,
        kind: "spark",
        rot: Math.random() * 6,
      });
    }
  }

  blade({id,x,y,a}) {
    if(id===this.player?.id)sfx.cue(24);
    for(const angle of [a-.31,a,a+.31]){
      this.bullets.push({weapon:"blade",owner:id,x,y,vx:620*Math.cos(angle),vy:620*Math.sin(angle),
        r:26,life:.48,damage:36,cosmetic:this.place!=="hub"||id!==this.netId,hits:new Set()});
    }
  }

  updateBot(bot, dt) {
    const living = this.fighters.filter((f) => f !== bot && f.respawn <= 0);
    let target = null;
    let best = 460;
    for (const other of living) {
      const dist = Math.hypot(other.x - bot.x, other.y - bot.y);
      if (dist < best) {
        best = dist;
        target = other;
      }
    }

    let pack = null;
    if (bot.hp < 62) {
      let packDist = Infinity;
      for (const item of this.packs) {
        if (!item.ready) continue;
        const dist = Math.hypot(item.x - bot.x, item.y - bot.y);
        if (dist < packDist) {
          packDist = dist;
          pack = item;
        }
      }
    }

    let dx = 0;
    let dy = 0;
    let face = bot.angle;
    if (pack && (bot.hp < 42 || !target || best > 260)) {
      dx = pack.x - bot.x;
      dy = pack.y - bot.y;
      face = Math.atan2(dy, dx);
    } else if (target) {
      const ang = Math.atan2(target.y - bot.y, target.x - bot.x);
      face = ang;
      const los = this.hasLos(bot.x, bot.y, target.x, target.y);
      if (los && best < 540) {
        dx = -Math.sin(ang) * bot.strafe;
        dy = Math.cos(ang) * bot.strafe;
        if (best > 280) {
          dx += Math.cos(ang) * 0.85;
          dy += Math.sin(ang) * 0.85;
        } else if (best < 130) {
          dx -= Math.cos(ang) * 0.95;
          dy -= Math.sin(ang) * 0.95;
        }
      } else {
        dx = target.x - bot.x;
        dy = target.y - bot.y;
      }
    } else {
      if (!bot.wander || Math.hypot(bot.wander.x - bot.x, bot.wander.y - bot.y) < 26) {
        bot.wander = this.randomOpenPoint();
      }
      dx = bot.wander.x - bot.x;
      dy = bot.wander.y - bot.y;
      face = Math.atan2(dy, dx);
    }

    const len = Math.hypot(dx, dy);
    if (len > 0.001) this.moveEntity(bot, (dx / len) * BOT_SPEED * dt, (dy / len) * BOT_SPEED * dt);
    bot.angle = lerpAngle(bot.angle,face,1-Math.exp(-movement.bot.acceleration*dt));

    if (target && best < 360 && this.hasLos(bot.x, bot.y, target.x, target.y)) {
      const aim = Math.atan2(target.y - bot.y, target.x - bot.x);
      if (Math.abs(angleDelta(bot.angle, aim)) < 0.28) {
        this.shoot(bot, aim + (Math.random() - 0.5) * 0.42);
      }
    }

    bot.think -= dt;
    if (bot.think <= 0) {
      bot.think = 0.55 + Math.random() * 0.9;
      bot.strafe = Math.random() < 0.5 ? -1 : 1;
      if (Math.random() < 0.35) bot.wander = this.randomOpenPoint();
    }
  }

  shoot(f, angle = f.angle) {
    if(this.chase || f.wall || this.frozen) return;
    if (f.suppressShot) {
      f.suppressShot = false;
      return;
    }
    if (this.phaseName === "podium") return;
    if (f.respawn > 0 || f.cooldown > 0) return;
    if(f.gold){
      if(this.place==="hub")practiceSpecial(this,true);
      else this.net.send({t:"gold",a:angle});
      f.gold=false;f.cooldown=.5;return;
    }
    if (f.isPlayer) {
      const selected = f.slots[f.slot]?.kind || "pistol";
      if (selected === "shield" && !f.castLock) {
        f.castLock = true;
        this.castShield(f);
      }
      if (selected === "shield") return;
      if (selected === "fire") {
        this.launchFire(f, angle);
        return;
      }
      if (selected === "laser") {
        this.holdLaser(f);
        return;
      }
      if (selected === "board") {
        this.launchBoard(f, angle);
        return;
      }
      const kind = selected === "ultimate" || selected === "empty" ? "pistol" : selected;
      const slot = kind === "pistol" ? null : f.slots[f.slot];
      if (slot && slot.ammo != null && slot.ammo <= 0) return;
      const ult = this.hasUlt(f) ? 0.32 : 1;
      if (BEACH[kind]) {
        const spec = BEACH[kind];
        f.cooldown = f.reloadTime = (kind === "shell" && f.level >= 6 ? .35 : spec.rate) * (this.hasUlt(f) ? .55 : 1);
        this.shots += 1;
        f.recoil = kind === "starfish" ? 2 : 6;
        this.spawnShot(f, angle, {...spec, weapon:kind});
        if(kind==="arc")sfx.cue(25);
        else if(kind==="shell")sfx.shotgun();
        else sfx.shoot(kind === "starfish" ? .2 : .55);
        return;
      }
      const rate = kind === "sniper" ? VOID_RATE : kind === "ak" ? (f.level >= 14 ? .12 : AK_RATE)
        : kind === "grenade" ? .75 : (f.level >= 2 ? .34 : PISTOL_RATE);
      f.cooldown = f.reloadTime = rate * ult;
      f.recoil = kind === "sniper" ? 8 : kind === "ak" ? 3.2 : 5.5;
      if (kind === "grenade") {
        this.launchGrenade(f, angle, false);
        return;
      }
      const speed = kind === "sniper" ? 1500 : kind === "ak" ? 880 : BULLET_SPEED;
      const life = kind === "sniper" ? 0.85 : kind === "ak" ? 1.2 : 1.5;
      const damage = kind === "sniper" ? 150 : kind === "ak" ? AK_DAMAGE : 34;
      this.spawnShot(f, angle, { speed, life, damage, r: kind === "sniper" ? 3 : kind === "ak" ? 3.5 : 5, weapon: kind });
      if (slot && slot.ammo != null) this.spendAmmo(f, slot);
      this.shots += 1;
      if (kind === "sniper") { this.sniperShot(f,f.reloadTime); this.shake=4; }
      else if (kind === "ak") sfx.laserShot(false);
      else sfx.shoot(1);
      return;
    }
    f.cooldown = f.reloadTime = f.fireRate;
    f.recoil = 5.5;
    const spawn = f.angle;
    const bullet = {
      x: f.x + Math.cos(spawn) * 58,
      y: f.y + Math.sin(spawn) * 58,
      vx: Math.cos(angle) * BULLET_SPEED,
      vy: Math.sin(angle) * BULLET_SPEED,
      r: 5,
      owner: f.id,
      color: f.look.body,
      life: 0.62,
      damage: 18,
      weapon: "pistol",
    };
    this.bullets.push(bullet);
    if (this.online && f.isPlayer && this.net) {
      this.net.send({
        t: "shoot",
        x: Math.round(bullet.x),
        y: Math.round(bullet.y),
        a: Math.round(angle * 1000) / 1000,
      });
    }
    for (let i = 0; i < 4; i++) {
      const spread = angle + (Math.random() - 0.5) * 0.7;
      const speed = 40 + Math.random() * 90;
      this.particles.push({
        x: f.x + Math.cos(spawn) * 52,
        y: f.y + Math.sin(spawn) * 52,
        vx: Math.cos(spread) * speed,
        vy: Math.sin(spread) * speed,
        life: 0.12 + Math.random() * 0.08,
        max: 0.2,
        s: 4 + Math.random() * 4,
        color: i % 2 ? "#fff4c2" : f.look.gunTrim,
        kind: "spark",
        rot: spread,
      });
    }
    if (f.isPlayer) {
      this.shots += 1;
      sfx.shoot(1);
    }
  }

  updateBullets(dt) {
    const next = [];
    for (const b of this.bullets) {
      // Sweep the muzzle span on the first frame too, preserving full range.
      const extra=b.catchup?Math.min(dt*.5,b.catchup):0;
      if(extra)b.catchup-=extra;
      const travel=Math.min(dt+extra,b.life)+(b.muzzleTravel||0);
      b.muzzleTravel=0;
      b.life -= dt+extra;
      if (b.life <= 0 && b.weapon==="board") {
        const owner = this.fighters.find((f) => f.id === b.owner);
        if (owner) owner.board = false;
        continue;
      }

      if (b.weapon === "board") {
        b.spin = (b.spin || 0) + dt * 14;
        b.age = (b.age || 0) + dt;
        const owner = this.fighters.find((f) => f.id === b.owner);
        if (b.age > 1.05) b.returning = true;
        if (b.returning) {
          if (!b.returnSound) {
            b.returnSound = true;
            if(owner?.isPlayer)sfx.whoosh();
          }
          if (owner) {
            const ang = Math.atan2(owner.y - b.y, owner.x - b.x);
            const nx = Math.cos(ang);
            const ny = Math.sin(ang);
            const homeBlocked = this.blocks.some((box) => circleHitsBox(b.x + nx * 22, b.y + ny * 22, b.r, box));
            if (!homeBlocked) {
              b.vx = nx * 820;
              b.vy = ny * 820;
            }
            if (!homeBlocked && Math.hypot(owner.x - b.x, owner.y - b.y) < 34) {
              owner.board = false;
              continue;
            }
          }
        }
      }
      const dist = Math.hypot(b.vx, b.vy) * travel;
      const steps = Math.max(1, Math.ceil(dist / 12));
      let hit = false;
      for (let i = 0; i < steps; i++) {
        b.prevX = b.x;
        b.prevY = b.y;
        b.x += (b.vx * travel) / steps;
        b.y += (b.vy * travel) / steps;
        if (this.bulletImpact(b,i/steps,1/steps)) {
          hit = true;
          break;
        }
      }
      if (!hit && b.life>0) next.push(b);
    }
    this.bullets = next;
    for (const f of this.fighters) {
      if (!f.board) continue;
      if (!this.bullets.some((b) => b.weapon === "board" && b.owner === f.id)) f.board = false;
    }
  }

  bulletImpact(b,start=0,span=1) {
    if(b.weapon==="blade"){
      if(this.blocks.some(box=>circleHitsBox(b.x,b.y,b.r,box)))return true;
      if(this.place==="hub"&&!b.cosmetic)for(const q of this.range||[]){
        if(q.hp&&!b.hits.has(q)&&Math.hypot(q.x-b.x,q.y-b.y)<46){
          b.hits.add(q);practiceHit(this,q.x,q.y,2,36);
        }
      }
      return false;
    }
    if(this.grounded&&shipContact(b.x,b.y,b.r))return true;
    if (this.place === "hub") {
      if(!b.cosmetic && practiceHit(this,b.x,b.y,20+b.r,b.damage)){
        if(b.weapon==="arc"){
          const q=this.range.find(q=>q.hp&&Math.hypot(q.x-b.x,q.y-b.y)>28&&Math.hypot(q.x-b.x,q.y-b.y)<=205);
          if(q){
            (this.jumps??=[]).push({x:b.x,y:b.y,tx:q.x,ty:q.y,start:this.time});
            practiceHit(this,q.x,q.y,2,26);
          }
        }
        return true;
      }
      if(!b.pierce&&b.weapon!=="sniper"&&this.blocks.some(box=>circleHitsBox(b.x,b.y,b.r,box)))return true;
      if (!this.grounded && Math.hypot(HUB_DUMMY.x - b.x, HUB_DUMMY.y - b.y) < HUB_DUMMY.r + b.r) {
        this.spark(b.x, b.y, "#fff4c2", 8);
        return true;
      }
      return false;
    }
    for (const box of this.blocks) {
      if (b.weapon === "sniper" || b.pierce) break;
      if (!circleHitsBox(b.x, b.y, b.r, box)) continue;
      if(box.cargo!=null && b.shot!=null && !b.cosmetic && b.owner===this.player?.id){
        this.net?.send({t:"hit",cargo:box.cargo,shot:b.shot,w:b.weapon,x:b.x,y:b.y});
        this.spark(b.x,b.y,"#ffb465",6);
        return true;
      }
      if (b.weapon === "ball" && (b.bounces || 0) < 2) {
        const count = (b.bounces || 0)+1;
        if (this.bounceFire(b,box)) {
          b.bounces = count;
          this.spark(b.x,b.y,"#ffdf67",4);
          return false;
        }
      }
      if (b.weapon === "fire" && (b.bounces || 0) < 1 && this.bounceFire(b, box)) {
        this.spark(b.x, b.y, "#ffb03a", 4);
        return false;
      }
      if (b.weapon === "board") {
        this.spark(b.x, b.y, "#f4d27a", 5);
        b.returning = true;
        b.age = Math.max(b.age || 0, 1.06);
        this.bounceFire(b, box);
        b.bounces = 0;
        return false;
      }
      (this.marks??=[]).push({x:b.x,y:b.y,at:this.time,type:"hole"});
      this.spark(b.x, b.y, b.weapon === "fire" ? "#ffb03a" : "#cbb48a", 5);
      return true;
    }
    for (const f of this.fighters) {
      if(this.chase&&!f.monster)continue;
      if (f.id === b.owner || f.respawn > 0 || f.dodgeT > 0 || f.invuln>0) continue;
      if(this.mode==="ctf" && f.team){
        b.team ||= this.fighters.find(owner=>owner.id===b.owner)?.team;
        if(f.team===b.team)continue;
      }
      if(f.wall){
        const nx=Math.cos(f.angle),ny=Math.sin(f.angle);
        const before=(b.prevX-f.x)*nx+(b.prevY-f.y)*ny;
        const after=(b.x-f.x)*nx+(b.y-f.y)*ny;
        if(before>34 && after<=34){
          const k=(before-34)/(before-after);
          const x=b.prevX+k*(b.x-b.prevX),y=b.prevY+k*(b.y-b.prevY);
          if(Math.abs((y-f.y)*nx-(x-f.x)*ny)<=43){
            if(!b.cosmetic)this.net?.send({t:"intercept",target:f.id,x,y,angle:Math.atan2(b.vy,b.vx),w:b.weapon});
            return true;
          }
        }
      }
      // Sweep in the target’s moving frame. Do not sweep across teleports.
      const moving=Math.hypot(f.x-f.frameX,f.y-f.frameY)<90;
      const mx=moving?f.x-f.frameX:0,my=moving?f.y-f.frameY:0;
      const x=b.prevX-f.x+mx*(1-start),y=b.prevY-f.y+my*(1-start);
      const dx=b.x-b.prevX-mx*span,dy=b.y-b.prevY-my*span;
      const u=clamp(-(x*dx+y*dy)/(dx*dx+dy*dy||1),0,1);
      if(Math.hypot(x+dx*u,y+dy*u)>f.r+b.r)continue;
      if (b.weapon === "board") {
        const leg = b.returning ? "back" : "out";
        const key = f.id + ":" + leg;
        if (!b.hitIds) b.hitIds = new Set();
        if (b.hitIds.has(key)) return false;
        b.hitIds.add(key);
        const attacker = this.fighters.find((item) => item.id === b.owner);
        if (b.cosmetic) {
          this.spark(b.x, b.y, "#f4d27a", 6);
          return false;
        }
        if (!(this.online && f.isRemote)) this.damage(f, b.damage, attacker);
        else this.net?.send({ t: "hit", target: f.id, knife: false, w: "board", bid: b.bid || 0, leg });
        this.spark(b.x, b.y, "#f4d27a", 6);
        return false;
      }
      if (b.cosmetic) return true;
      if (this.online && f.isRemote) {
        this.net?.send({t:"hit",target:f.id,shot:b.shot,x:b.x,y:b.y,
          angle:Math.atan2(b.vy,b.vx),w:b.weapon||"pistol"});
        return true;
      }
      const attacker = this.fighters.find((item) => item.id === b.owner);
      this.damage(f, b.damage, attacker);
      this.spark(b.x,b.y,b.weapon==="sniper"?"#da9cff":b.weapon==="ak"?"#6efbff":"#fffaf0",b.weapon==="sniper"?16:6);
      return true;
    }
    return false;
  }

  bounceFire(b, box) {
    const prevX = b.prevX ?? b.x;
    const prevY = b.prevY ?? b.y;
    if(box.local){
      const p=beamPoint(box,b.x,b.y),prev=beamPoint(box,prevX,prevY);
      const {cos:c,sin:s}=box;
      Object.assign(p,{prevX:prev.x,prevY:prev.y,r:b.r,vx:b.vx*c+b.vy*s,vy:b.vy*c-b.vx*s});
      const ok=this.bounceFire(p,box.local);
      b.x=box.cx+p.x*c-p.y*s;b.y=box.cy+p.x*s+p.y*c;
      b.vx=p.vx*c-p.vy*s;b.vy=p.vy*c+p.vx*s;b.bounces=p.bounces;
      return ok;
    }
    const hitX = circleHitsBox(b.x, prevY, b.r, box);
    const hitY = circleHitsBox(prevX, b.y, b.r, box);
    if (hitX && !hitY) b.vx *= -1;
    else if (hitY && !hitX) b.vy *= -1;
    else if (Math.abs(b.vx) >= Math.abs(b.vy)) b.vx *= -1;
    else b.vy *= -1;
    const mag = Math.hypot(b.vx, b.vy) || 1;
    b.x = prevX + (b.vx / mag) * 8;
    b.y = prevY + (b.vy / mag) * 8;
    b.bounces = 1;
    return !circleHitsBox(b.x, b.y, b.r, box);
  }

  damage(victim, amount, attacker, opts = {}) {
    if (this.place === "hub" || this.phaseName === "result") return;
    if (this.mode === "ctf" && attacker && victim.team && attacker.team === victim.team) return;
    if (victim.respawn > 0 || victim.invuln > 0 || victim.dodgeT > 0) return;
    const knife = !!opts.knife;
    const soaked = Math.min(victim.shield || 0, amount);
    victim.shield = (victim.shield || 0) - soaked;
    const hpHit = amount - soaked;
    victim.hp -= hpHit;
    victim.hitFlash = 1;
    this.floaters.push({
      x: victim.x + (Math.random() - 0.5) * 12,
      y: victim.y - 20,
      vy: -28,
      text: soaked > 0 && hpHit <= 0 ? String(soaked) : knife ? "KNIFE" : String(hpHit || amount),
      life: 0.65,
      max: 0.65,
      color: soaked > 0 && hpHit <= 0 ? "#2f6fbf" : knife ? "#f2f6fb" : "#8a2e22",
      size: knife ? 18 : 16,
    });
    if (victim.isPlayer && hpHit > 0) this.vignette = Math.min(1, this.vignette + (victim.hero?Math.min(.48,.04+hpHit*.025):.62));
    if (victim.hp > 0) return;
    this.fallFX(victim);
    this.clearKit(victim);
    victim.hp = 0;
    victim.respawn = respawnDelay(this.mode);
    victim.deaths += 1;
    victim.down = true;
    victim.announced = true;
    if (victim.isPlayer) victim.streak = 0;
    if (attacker && attacker !== victim) {
      attacker.frags += 1;
      if (attacker.isPlayer) {
        attacker.streak += 1;
        sfx.feedback("kill"+Math.min(5,attacker.streak));
      }
    }
  }

  burst(f) {
    for (let i = 0; i < 18; i++) {
      const a = Math.random() * Math.PI * 2;
      const speed = 50 + Math.random() * 170;
      this.particles.push({
        x: f.x,
        y: f.y,
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed,
        life: 0.35 + Math.random() * 0.28,
        max: 0.63,
        s: 2 + Math.random() * 3.2,
        color: i % 2 ? f.look.body : f.look.accent,
        kind: "chunk",
        rot: Math.random() * 6,
      });
    }
  }

  spark(x, y, color, n) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const speed = 30 + Math.random() * 80;
      this.particles.push({
        x, y,
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed,
        life: 0.16,
        max: 0.16,
        s: 3,
        color,
        kind: "spark",
        rot: a,
      });
    }
  }

  scatterCoins() {
    this.coins = [];
    if (!COINS_ON) return;
    for (let i = 0; i < 4; i++) {
      let spot = this.randomOpenPoint();
      for (let n = 0; n < 8; n++) {
        const next = this.randomOpenPoint();
        const far = this.coins.every((coin) => Math.hypot(coin.x - next.x, coin.y - next.y) > 180);
        if (far) {
          spot = next;
          break;
        }
      }
      this.coins.push({ id: "g" + i, x: spot.x, y: spot.y, holder: null, pending: 0 });
    }
  }

  collectCoins() {
    if (!COINS_ON) return;
    const f = this.player;
    if (!f || f.respawn > 0 || this.phaseName === "podium") return;
    for (const coin of this.coins) {
      if (coin.holder || coin.pending > 0) continue;
      if (Math.hypot(coin.x - f.x, coin.y - f.y) > 48) continue;
      if (this.online) {
        coin.pending = 0.5;
        this.net?.send({ t: "coin", id: coin.id });
      }
      this.takeCoin(f, coin);
      break;
    }
    for (const coin of this.coins) {
      if (coin.pending > 0) coin.pending = Math.max(0, coin.pending - 0.016);
    }
  }

  takeCoin(f, coin) {
    if (!f || coin.holder) return;
    coin.holder = f.id;
    this.syncCoinHolders();
    f.hp = Math.min(f.maxHp, f.hp + 10);
    f.coinAt = this.time;
    sfx.heal();
    this.spark(coin.x, coin.y, "#f4d56a", 10);
    this.floaters.push({
      x: f.x,
      y: f.y - 28,
      vy: -20,
      text: "+10",
      life: 0.7,
      max: 0.7,
      color: "#e2b43a",
      size: 18,
    });
  }

  dropCoins(victim) {
    if (!victim) return;
    victim.coins = 0;
    victim.maxHp = 100;
    if (this.online) return;
    let i = 0;
    for (const coin of this.coins) {
      if (coin.holder !== victim.id) continue;
      coin.holder = null;
      coin.pending = 0;
      coin.x = victim.x + (i - 0.5) * 34;
      coin.y = victim.y + (i % 2) * 16;
      i += 1;
    }
    this.syncCoinHolders();
  }

  syncCoinHolders() {
    for (const f of this.fighters) {
      const n = this.coins.filter((coin) => coin.holder === f.id).length;
      f.coins = n;
      f.maxHp = 100 + n * 10;
    }
  }

  applyServerCoins(list) {
    for (const src of list) {
      let coin = this.coins.find((entry) => entry.id === src.id);
      if (!coin) {
        coin = { id: src.id, x: src.x, y: src.y, holder: null, pending: 0 };
        this.coins.push(coin);
      }
      const next = src.holder || null;
      if (!(coin.pending > 0 && coin.holder === this.netId && !next)) {
        coin.holder = next;
        coin.pending = 0;
      }
      if (!next) {
        coin.x = src.x;
        coin.y = src.y;
      }
    }
    this.syncCoinHolders();
  }

  collectPacks() {
    if(this.mode==="dm2"||this.mode==="deck"||this.mode==="pit")return; // Server-owned healing pickups only.
    if (this.online) {
      const f = this.player;
      if (!f || f.respawn > 0 || f.hp >= f.maxHp || !this.net) return;
      for (const pack of this.packs) {
        if (!pack.ready || pack.pending > 0) continue;
        if (Math.hypot(pack.x - f.x, pack.y - f.y) > f.r + pack.r + 8) continue;
        pack.pending = 0.7;
        this.net.send({ t: "pack", i: pack.i });
        break;
      }
      return;
    }
    for (const f of this.fighters) {
      if (f.respawn > 0 || f.hp >= f.maxHp) continue;
      for (const pack of this.packs) {
        if (!pack.ready) continue;
        if (Math.hypot(pack.x - f.x, pack.y - f.y) > f.r + pack.r) continue;
        const before = f.hp;
        f.hp = Math.min(f.maxHp, f.hp + HEAL_AMOUNT);
        pack.ready = false;
        pack.timer = pack.wait;
        this.floaters.push({
          x: pack.x,
          y: pack.y - 10,
          vy: -22,
          text: `+${f.hp - before}`,
          life: 0.8,
          max: 0.8,
          color: "#2f8f3a",
          size: 18,
        });
        if (f.isPlayer) {
          this.healFlash = 0.35;
          sfx.heal();
        }
        break;
      }
    }
  }

  respawn(f) {
    // Stay down until the server confirms the berth. Never send a provisional
    // Deathmatch position that can overwrite a team spawn on a slow link.
    if(this.online&&f.isPlayer&&this.net){
      f.respawn=.25;
      this.net.send({t:"spawn"});
      return;
    }
    const spot = this.spawnAwayFromCrowd();
    f.x = spot.x;
    f.y = spot.y;
    f.hp = f.maxHp;
    f.invuln = 1.15;
    f.respawn = 0;
    f.sniperTime=0;
    f.cooldown = 0.25;
    if(this.mode!=="monster")this.equipBest(f);
    f.angle = Math.atan2(WORLD_H / 2 - f.y, WORLD_W / 2 - f.x);
    f.down = false;
    f.announced = false;
    if (this.online && f.isPlayer && this.net) {
      this.spawnWait = 1.05;
      this.net.send({ t: "spawn", x: Math.round(f.x), y: Math.round(f.y) });
    }
  }

  spawnAwayFromCrowd() {
    const data={deck:matchDeck,dm2:hall,pit}[this.mode];
    const spots=data?data.spawns.map(([x,y])=>({x,y})):this.mode==="dm"?DM_SPAWNS:SPAWNS;
    let best = spots[0];
    let bestScore = -1;
    for (const spot of spots) {
      let minDist = Infinity;
      for (const f of this.fighters) {
        if (f.respawn > 0) continue;
        minDist = Math.min(minDist, Math.hypot(f.x - spot.x, f.y - spot.y));
      }
      const score = minDist + Math.random() * 30;
      if (score > bestScore) {
        bestScore = score;
        best = spot;
      }
    }
    return best;
  }

  randomOpenPoint() {
    if(this.mode==="pit")return this.spawnAwayFromCrowd();
    for (let i = 0; i < 24; i++) {
      const x = WALL + 90 + Math.random() * (WORLD_W - WALL * 2 - 180);
      const y = WALL + 90 + Math.random() * (WORLD_H - WALL * 2 - 180);
      let blocked = false;
      for (const box of this.blocks) {
        if (circleHitsBox(x, y, 22, box)) blocked = true;
      }
      if ((this.mode==="dm"?hullContact(x,y,22):this.mode!=="dm2"&&!wideDeck(this.mode)&&inLagoon(x,y,22)) || inPalm(x, y, 22)) blocked = true;
      if (!blocked) return { x, y };
    }
    return { x: 400, y: 400 };
  }

  hasLos(x1, y1, x2, y2) {
    for (const box of this.blocks) {
      if (segmentHitsBox(x1, y1, x2, y2, box)) return false;
    }
    return true;
  }

  moveEntity(ent, dx, dy) {
    if(this.port){
      const start=[ent.x,ent.y];
      ent.x+=dx;ent.y+=dy;
      this.solve(ent,start);
      return;
    }
    const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 8));
    for (let i = 0; i < steps; i++) {
      ent.x += dx / steps;
      ent.y += dy / steps;
      this.solve(ent);
    }
  }

  solve(ent,start) {
    const b = this.bounds || boundsFor(this.place, this.mode);
    const field=this.port&&this.portCollision[this.port.stage];
    const flying=isFlying(ent);
    if(field&&start)[ent.x,ent.y]=field.slide(...start,ent.x-start[0],ent.y-start[1],flying);
    for (let i = 0; i < 2; i++) {
      ent.x = clamp(ent.x, b.minX + ent.r, b.maxX - ent.r);
      ent.y = clamp(ent.y, b.minY + ent.r, b.maxY - ent.r);
      const x0=ent.x,y0=ent.y;
      if(!field&&!flying)for (const box of this.blocks) {
        if(ent.x+ent.r<=box.x||ent.x-ent.r>=box.x+box.w||ent.y+ent.r<=box.y||ent.y-ent.r>=box.y+box.h)continue;
        pushOut(ent,box);
      }
      for(const z of this.battle?.magic||[]){
        if(!z[9])continue;
        for(const [x,y] of z[9]){
          const d=Math.hypot(ent.x-x,ent.y-y);
          if(d>0&&d<41){ent.x=x+41*(ent.x-x)/d;ent.y=y+41*(ent.y-y)/d}
        }
      }
      if(this.place==="arena"&&this.mode==="dm")hullContact(ent.x,ent.y,ent.r,ent);
      if(this.grounded)shipContact(ent.x,ent.y,ent.r,ent);
      if(this.mode==="pit"){pitContact(ent.x,ent.y,ent.r,ent);continue}
      if(field){
        if(x0===ent.x&&y0===ent.y)return;
        [ent.x,ent.y]=field.slide(x0,y0,ent.x-x0,ent.y-y0,flying);
        continue;
      }
      if (!this.grounded) {
        if(!this.port&&this.mode!=="dm2"&&!wideDeck(this.mode))for (const lagoon of (this.mode==="dm"?DM_LAGOONS:LAGOONS)) {
          const dx = (ent.x - lagoon.x) / (lagoon.rx + ent.r * 0.65);
          const dy = (ent.y - lagoon.y) / (lagoon.ry + ent.r * 0.65);
          if (dx * dx + dy * dy < 1) pushOutEllipse(ent, lagoon);
        }
        for (const palm of this.port||flying?[]:PALMS) {
          if (Math.hypot(ent.x - palm.x, ent.y - palm.y) < palm.r + ent.r) pushOutCircle(ent, palm);
        }
      }
    }
  }

  cacheArena(deck) {
    this.arenaArt=deck;
    if(window.createImageBitmap)createImageBitmap(deck).then(bitmap=>{
      if(this.arenaArt!==deck){bitmap.close();return}
      if(deck.temple)bitmap.temple=deck.temple;
      if(this.room===deck)this.room=bitmap;
      this.arenaArt=bitmap;
    }).catch(()=>{ /* The canvas is already usable. */ });
  }

  setScene(place, mode, mapId = "riviera") {
    const nextMode = mode || this.mode || "dm";
    const grounded=place==="hub"||nextMode==="deck";
    if(this.place===place && this.mode===nextMode && this.mapId===mapId && this.room && this.grounded===grounded)return;
    this.grounded=grounded;
    this.vaultRequest=undefined;
    this.vaultOpen=false;
    this.mapId = mapId;
    this.place = place;
    this.sentStates.length=0;this.marks=[];this.camera=null;this.ripples=[];this.warning=null;
    this.mode = nextMode;
    this.bounds = boundsFor(place, nextMode);
    this.cargo=null;
    if(isVoyage(nextMode)&&place==="arena"){
      buildPort(this);
      return;
    }
    if(place==="arena"&&!grounded&&nextMode!=="pit")this.prepareSprites?.();
    if(nextMode==="pit"&&place==="arena"){
      this.preparePit?.();
      this.blocks=this.baseBlocks=shotBlocks(nextMode);
      this.room=pit;
      return;
    }
    this.packs.length=Math.min(4,this.packs.length);
    for(const pack of this.packs){
      if(place==="arena"&&nextMode==="dm"){Object.assign(pack,DM_PACKS[pack.i]);continue}
      const {x,y}=PACK_SPOTS[pack.i];
      pack.y=y;
      pack.x=x+(place==="arena"&&wideDeck(nextMode)&&x>WORLD_W/2?this.bounds.w-WORLD_W:0);
    }
    if(place==="arena"&&nextMode==="hill"){
      this.packs.push({i:4,x:1400,y:982,r:16,ready:true,timer:0,wait:18,pending:0});
    }
    if (grounded) {
      this.blocks = place==="hub"?hubBlocks():shotBlocks("deck");
      this.room = this.shipBounds??={width:HUB_W,height:HUB_H};
    } else {
      this.blocks = this.baseBlocks = shotBlocks(nextMode);
      const key=nextMode+":"+mapId;
      if(this.arenaKey!==key){
        this.arenaArt?.close?.();
        if(nextMode==="dm2")this.cacheArena(buildHall());
        else{
          this.arenaArt=buildRoomCanvas(nextMode,mapId);
          finishDeck(this.arenaArt,nextMode);
        }
        this.arenaKey=key;
      }
      this.room=this.arenaArt;
    }
  }

  leaveNet(keepConnection=false) {
    sfx.stopTrialMusic();
    const net = this.net;
    this.net = null;
    this.online = false;
    this.netId = "";
    this.roomCode = "";
    this.shareLink = "";
    sfx.cinematic(false,null);
    if (net&&!keepConnection) net.close();
  }

  beginOnline(msg, net) {
    sfx.pauseBackground(msg.place==="arena");
    this.input.clear();
    this.phase = "play";
    this.online = true;
    this.net = net;
    this.netId = msg.id;
    this.roomCode = msg.room || "";
    this.shareLink = msg.share || "";
    // A lobby reset can arrive a frame before the next snapshot. Retire the
    // island units together with their actors, even on a delayed connection.
    this.battle = msg.battle ?? null;
    this.battleAt = 0;
    this.linkLost = false;
    this.spawnWait = 0;
    this.stateAcc = 0;
    this.time = 0;
    this.blood?.clear();
    this.playTime = 0;
    this.bullets = [];
    this.particles = [];
    this.floaters = [];
    this.campaignText=null;
    this.feed = [];
    this.chat = (msg.chat || []).slice(-6).map((row) => ({
      name: String(row.name || ""),
      text: String(row.text || ""),
    })).filter((row) => row.text);
    this.chatOpen = false;
    this.vignette = 0;
    this.healFlash = 0;
    this.shots = 0;
    this.resetPacks();
    this.fighters = (msg.players || []).map((p) => this.fighterFromNet(p, p.id === msg.id));
    this.player = this.fighters.find((f) => f.id === msg.id) || null;
    if(this.player)this.player.party=msg.party;

    const place = msg.place === "arena" ? "arena" : "hub";
    const mode = msg.mode || "dm";
    this.mode = mode;
    // Ready snapshots repeat the same immutable map. Keep its scenery cache.
    if(msg.layout&&(!this.port||!this.layout))this.layout=msg.layout;
    portSync(this,msg.port);
    this.setScene(place, mode, msg.map);
    this.applyPacks(msg.packs);
    if (place === "hub") {
      this.beginRound();
      this.phaseName = "hub";
      this.items = [];
    } else {
      this.phaseName = "play";
    }
  }

  fighterFromNet(p, isPlayer) {
    const f = this.makeFighter({
      id: p.id,
      name: p.name,
      spawn: { x: p.x, y: p.y },
      look: LOOKS[p.look] || LOOKS.rook,skin:p.skin||"",
      isPlayer,
    });
    f.isRemote = !isPlayer;
    f.level = p.level || 1;
    f.hp = p.hp ?? 100;
    f.frags = p.frags || 0;
    f.powerups = p.powerups || 0;
    f.deaths = p.deaths || 0;
    f.streak = p.streak || 0;
    f.angle = p.a || f.angle;
    f.tx = p.x;
    f.ty = p.y;
    f.ta = f.angle;
    f.down = f.hp <= 0;
    f.announced = f.down;
    f.invuln = isPlayer ? 1 : 0;
    if (typeof p.team === "string") f.team = p.team;
    if (f.down) f.respawn = respawnDelay(this.mode);
    return f;
  }

  updateRemote(f, dt) {
    if (f.respawn > 0) {
      f.respawn -= dt;
      f.moving = false;
      if (f.respawn <= 0) f.respawn = f.hp <= 0 ? 0.3 : 0;
      return;
    }
    const prevX = f.x;
    const prevY = f.y;
    const tx = f.tx ?? f.x;
    const ty = f.ty ?? f.y;
    if (interpolate(f,dt,!!this.port&&!f.dodgeT&&!f.grapple)) {
      f.angle=lerpAngle(f.angle,f.ta??f.angle,1-Math.exp(-movement.player.remoteTurn*dt));
    } else if (Math.hypot(tx - f.x, ty - f.y) > 310) {
      f.x = tx;
      f.y = ty;
    } else {
      const k = 1-Math.exp(-(f.dodgeT||f.grapple?movement.player.remoteDash:movement.player.remoteFollow)*dt);
      f.x += (tx - f.x) * k;
      f.y += (ty - f.y) * k;
      f.angle = lerpAngle(f.angle, f.ta ?? f.angle, k);
    }
    f.moving = Math.hypot(f.x - prevX, f.y - prevY) > 18*dt;
  }

  sendState(dt) {
    if (!this.online || !this.net || !this.player || this.linkLost) return;
    if (this.spawnWait > 0) this.spawnWait = Math.max(0, this.spawnWait - dt);
    if(this.player.respawn>0||this.player.hero?.disoriented||this.player.hero?.legendTravel)return;
    this.stateAcc += dt;
    if (this.stateAcc < movement.tick) return;
    this.stateAcc %= movement.tick;
    const p = this.player;
    const seq=++this.sequence;
    // Rounding corner contacts to integers can put a valid swept move
    // inside the wall, leading to repeated corrections on the next snapshot.
    const x=this.port?p.x:Math.round(p.x),y=this.port?p.y:Math.round(p.y);
    this.sentStates[seq%32]={seq,at:performance.now(),x,y,seat:p.seat,scene:this.room};
    this.net.send({
      t: "state",seq, life:p.life,voyage:this.port?.revision,veilStep:p.hero?.veilStep,legendStep:p.hero?.legendStep,
      x,y,echoAim:p.doubles?.length?Object.fromEntries(p.doubles.map(d=>[d.id,d.angle])):undefined,
      monkMove:p.hero?.monkAction==="s"&&!this.menuOpen&&!this.chatOpen&&
        ["KeyW","KeyA","KeyS","KeyD"].some(k=>this.input.keys.has(k))||undefined,
      fangHeld:!this.chatOpen&&!this.menuOpen&&!this.consoleOpen&&
        (p.look.key==="rift"&&(this.input.mouse.down||this.input.mouse.right)||
         p.look.key==="monk"&&this.input.mouse.down)||undefined,
      a: Math.round(p.angle * 1000) / 1000,
      dodge: p.dodgeT > 0 ? 1 : 0,
      seat:this.phaseName==="hub"?p.seat:undefined,
      useVault:this.phaseName==="hub"?this.vaultRequest:undefined,
      rope:p.grapple?[Math.round(p.grapple.x),Math.round(p.grapple.y)]:null,
      level:p.level,armed:p.slots[p.slot]?.kind,gold:!!p.gold,active:p.active,
      knife: p.knifeT > 0 ? 1 : 0,
      laser: this.place !== "hub" && p.beaming ? 1 : 0,
    });
    this.vaultRequest=undefined;
  }

  applyPacks(list) {
    if (!list) return;
    list.forEach((p, i) => {
      const pack = this.packs[i];
      if (!pack) return;
      if(i===4&&p.y!=null)pack.y=p.y;
      if (pack.pending > 0 && p.ready) return;
      pack.ready = !!p.ready;
      pack.timer = p.ready ? 0 : Number(p.timer) || 0;
    });
  }

  onNet(msg) {
    if(msg.t==="model_zone")return this.model?.updateZones(msg);
    if(msg.t==="lobby_left")return this.onLobbyLeft();
    if(msg.t==="hero")return heroEvent(this,msg);
    if(["supply","wave","pulse_hit"].includes(msg.t))return huntEvent(this,msg);
    if (!this.online && msg.t !== "closed") return;
    if (msg.t === "closed") {
      sfx.stopTrialMusic();
      this.player?.stopBeam?.();
      sfx.cinematic(false,null);
      if (!this.online) return;
      this.linkLost = true;
      this.feed.unshift({ text: "Lost connection to the room", life: 8, color: "#a33b32" });
      return;
    }
    if(msg.t==="practice_bomb"&&this.phaseName==="hub"){
      this.startLaunch(this.fighters.find(f=>f.id===msg.id),msg.a);
      const g={owner:msg.id,x:msg.x,y:msg.y,vx:THROW_SPEED*Math.cos(msg.a),
        vy:THROW_SPEED*Math.sin(msg.a),life:BOMB_FUSE};
      this.advanceBomb(g,64/THROW_SPEED);
      this.bombs.push(g);
      return;
    }
    if(msg.t==="doubloon"){
      this.spark(msg.x,msg.y,"#58ff9b",24);
      if(msg.id===this.netId){
        sfx.chime([523,784,1047,1319]);
      }
      return;
    }
    if(msg.t==="loot"){
      const winner=this.fighters.find(f=>f.id===msg.id);
      this.spark(msg.x,msg.y,"#ffcf55",24);
      if(winner?.isPlayer)sfx.chime([523,659,784,1047]);
      return;
    }
    if(msg.t==="blade")return this.blade(msg);
    if(msg.t==="arc"){
      (this.jumps??=[]).push({...msg,start:this.time});
      this.spark(msg.tx,msg.ty,"#74faff",14);
      return;
    }
    if(msg.t==="rating"){if(this.victory)this.victory.rating=msg;return}
    if(msg.t==="party")return this.partyOffer?.(msg);
    if(msg.t==="search")return this.searchUpdate?.(msg);
    if(msg.t==="contacts")return this.contacts?.(msg);
    if(msg.t==="stats")return this.records?.(msg);
    if(msg.t==="special")return specialFx(this,msg);
    if(msg.t==="launch"){
      if(msg.id!==this.netId)this.startLaunch(this.fighters.find(f=>f.id===msg.id),msg.a);
      return;
    }
    if (msg.t === "console") return this.consoleReply(msg);
    if (msg.t === "lobby_reset") {
      this.player?.stopBeam?.();
      this.effects=[];
      sfx.phaseSound("hub");this.range=null;
      this.closeChat();
      sfx.matchCue(null);
      if (this.player?.laserOn) sfx.laserStop();
      this.victory = this.result = this.beam = null;
      this.partyUntil = this.waiting = 0;
      this.bombs = [];
      this.beginOnline({...msg, id:this.netId, room:this.roomCode, share:this.shareLink,
        place:"hub", mode:"dm", phase:"hub"},this.net);
      this.applyServerMatch(msg.match);
      this.net.send({t:"lobby_ready"});
      return;
    }
    if(msg.t==="wall_ack" && this.player?.wallPending===msg.up)this.player.wallPending=null;
    if (msg.t === "snap") this.onSnap(msg);
    else if (msg.t === "powerup") this.levelUp(msg.level);
    else if (msg.t === "bounty") {
      const hunter = this.fighters.find(f => f.id === msg.id);
      if (!hunter) return;
      hunter.shield = msg.shield;
      this.spark(hunter.x,hunter.y,"#ffcf47",14);
    }
    else if (msg.t === "shot") {
      const first=this.bullets.length;
      this.onShot(msg);
      for(let i=first;i<this.bullets.length;i++){
        const b=this.bullets[i];
        if(msg.pierce)b.pierce=true;
        // Only remote visuals catch up. Collision and damage for local shots
        // still use their original swept path and server lifetime.
        if(b.cosmetic&&!this.chase&&!this.slow&&b.weapon!=="board")
          b.catchup=Math.min(.055,Math.max(0,((this.roundTrip||0)-25)/2000));
      }
    }
    else if (msg.t === "hurt") this.onHurt(msg);
    else if (msg.t === "healed") this.onHealed(msg);
    else if (msg.t === "packno") this.onPackNo(msg);
    else if (msg.t === "left") this.onLeft(msg);
    else if (msg.t === "spawned") this.onSpawned(msg);
    else if (msg.t === "reset") this.onReset(msg);
    else if (msg.t === "nova") this.onNova(msg);
    else if (msg.t === "say") this.onSay(msg);
    else if(msg.t==="blast") {
      this.bombs=this.bombs.filter(g=>g.owner!==msg.owner);
      this.explode({...msg,cosmetic:true});
      this.shake=this.calm?0:Math.max(0,4-Math.hypot(msg.x-this.player.x,msg.y-this.player.y)/110);
    } else if(msg.t==="deflect" || msg.t==="bite"){
      const f=this.fighters.find(p=>p.id===msg.id);
      if(!f)return;
      if(msg.t==="bite"){
        f.bite=.36;
        if(msg.victim)f.root=2;
        f.devouring=!!msg.victim;
        const victim=this.fighters.find(p=>p.id===msg.victim);
        if(victim){this.spark(victim.x,victim.y,"#ff6742",26);this.shake=4;}
      } else {
        f.impact=.3;f.impactY=msg.offset;f.heavy=msg.heavy;
      }
    }
    else if (msg.t === "notice") {
      this.feed.unshift({ text: String(msg.text || ""), life: 3.5, color: "#c45c12" });
      if (String(msg.text || "").includes("FLAG")) sfx.useBlip();
    }
  }

  say(text,channel="room") {
    const clean = String(text || "").replace(/\s+/g, " ").trim().slice(0, 80);
    if (!clean || this.phase !== "play") return;
    if (this.online && this.net) this.net.send({ t: "say", text: clean,
      ...(["room","party"].includes(channel)?{channel}:{channel:"whisper",id:channel}) });
    else this.showSay(this.player, this.player?.name || "", clean);
  }

  showSay(fighter, name, text) {
    this.chat.push({ name: name || "?", text });
    if (this.chat.length > 6) this.chat.shift();
    if (fighter) fighter.say = { text, life: 4.5 };
  }

  onSay(msg) {
    const text = String(msg.text || "").replace(/\s+/g, " ").trim().slice(0, 80);
    if (!text) return;
    const name = String(msg.name || "").slice(0, 16);
    const fighter = this.fighters.find((f) => f.id === msg.id);
    if(msg.channel){
      const to=this.fighters.find(f=>f.id===msg.to);
      const label=msg.channel==="party"?"[Party] "+name:msg.channel==="whisper"?
        (msg.id===this.netId?"[To] "+(to?.name||"Captain"):"[From] "+name):"Chat";
      this.showSay(null,label,text);
      return;
    }
    this.showSay(fighter, name || fighter?.name || "", text);
  }

  onSnap(msg) {
    this.battle=msg.battle;
    this.battleAt=this.time;
    if(msg.match?.phase==="score"){
      this.applyServerMatch(msg.match);
      return;
    }
    const next=msg.match?.phase;
    const crossing=this.port&&msg.match?.port&&msg.match.port.revision!==this.port.revision;
    const transition=next!==this.phaseName||crossing;
    if(crossing){
      this.blood?.clear();
      this.campaignText=null;
      this.blasts=[];this.floaters=[];this.echoes=[];this.particles=[];
      this.camera=null;this.sentStates.length=0;this.hooks=[];this.heroFX=[];this.veils=[];
      this.abyssTails=null;this.legendSpells=[];
    }
    const seen = new Set();
    for (const p of msg.players || []) {
      seen.add(p.id);
      let f = this.fighters.find((item) => item.id === p.id);
      if (!f) {
        f = this.fighterFromNet(p, p.id === this.netId);
        this.fighters.push(f);
        if (f.isPlayer) this.player = f;
      }
      f.rating=p.rating;
      if(msg.match?.phase==="hub"||p.party)f.party=p.party;
      const portalHop=msg.match?.port?.phase==="islands"&&f.life!==p.life&&
        msg.match.port.ships.some(s=>s.id===p.id&&s.portalLife===p.life);
      if(crossing||(msg.match?.port&&f.life!==p.life)){
        if(portalHop){
          wakeGates(this.layout,p.x,p.y,this.time);
          const tint="#52ecde";
          this.spark(f.x,f.y,tint,14);this.spark(p.x,p.y,tint,21);
          if(f.isPlayer){
            this.sentStates.length=0;
            sfx.playEffect("portal",.8);
          }
        }
        f.life=p.life;
        f.vitality=f.restored=null;
        if(p.hp>0){f.respawn=0;f.down=false;f.hp=p.hp;f.moving=false}
        if(f.isPlayer){this.spawnWait=0;this.camera=null}
        f.x=f.tx=p.x;f.y=f.ty=p.y;f.shore=[p.x,p.y];
        f.segment=f.tow=f.leap=f.riseView=f.riftCast=f.grapple=f.vector=f.monkFlight=f.legendBrake=null;
        f.ghostInk=null;
        if(msg.match?.port?.locked){
          f.ascend=undefined;f.hitFlash=0;
          f.angle=f.ta=f.visualAim=p.a;f.viewIndex=p.a*4/Math.PI;
          f.walkX=f.walkY=f.gait=f.runWeight=0;
        }
        f.dodgeT=f.dashIntent=f.hookIntent=f.paceX=f.paceY=0;
      }
      const blink=p.look==="shadowgem"&&(p.hero?.legendTravel||f.hero?.legendTravel||
        (p.hero?.legendStep!=null&&p.hero.legendStep!==f.hero?.legendStep));
      if(msg.match?.port?.locked){
        // Do not reconcile pre-storm movement against a frozen scene.
        f.x=f.tx=p.x;f.y=f.ty=p.y;f.angle=f.ta=p.a;f.moving=false;
      }else if(blink){
        // Even a blink shortened by cover is a discontinuity for both viewers.
        f.segment=f.legendBrake=f.rangerRoll=null;
        f.x=f.tx=p.x;f.y=f.ty=p.y;f.ta=p.a;
        if(f.isPlayer)this.sentStates.length=0;
      }else if(f.isPlayer&&(p.hero?.disoriented||f.hero?.disoriented||p.hero?.legendTravel||f.hero?.legendTravel||
               (p.hero?.legendStep!=null&&p.hero.legendStep!==f.hero?.legendStep))){
        if(p.hero?.monkTravel&&!p.stun&&!p.hero.disoriented){
          f.segment=null;
          f.angle=p.hero.monkAim;
        }else if(p.hero?.disoriented||p.hero?.legendTravel)sampleRemote(f,p,this.time,!f.hero?.disoriented&&!f.hero?.legendTravel);
        else{
          // The last confirmed dash sample releases input immediately. Ease
          // the remaining gap on the model and track it for Monk kicks.
          if(f.hero?.legendTravel&&p.hp&&!p.stun&&Math.hypot(f.x-p.x,f.y-p.y)<100){
            f.legendBrake={at:this.time,x:f.x-p.x,y:f.y-p.y,monk:!!f.monkFlight};
          }
          f.segment=null;
          f.x=f.tx=p.x;f.y=f.ty=p.y;
        }
        this.sentStates.length=0;
      }else if(f.isPlayer&&p.ack&&p.ack!==this.lastAck){
        const sent=this.sentStates[p.ack%32];
        this.lastAck=p.ack;
        if(sent?.seq===p.ack&&sent.scene===this.room&&!transition){
          if(next==="hub"&&sent.seat===f.seat&&p.seat==null)f.seat=null;
          const elapsed=performance.now()-sent.at;
          if(elapsed<500)this.roundTrip=(this.roundTrip??elapsed)*.8+elapsed*.2;
          const dx=p.x-sent.x,dy=p.y-sent.y,dist=Math.hypot(dx,dy);
          const beforeX=f.x,beforeY=f.y;
          // Correct only small server clamps, keeping movement since this send.
          // Spawn, grapple and forced movement use dedicated authoritative paths.
          if(dist>1&&dist<12&&elapsed<200&&!p.root&&!f.root&&!f.tow&&!f.respawn&&!f.grapple&&p.hp>0){
            this.moveEntity(f,dx,dy);
          }else if(dist>=12&&next==="play"&&!p.root&&!f.root&&!f.respawn&&!f.grapple&&p.hp>0){
            f.x=p.x;f.y=p.y;
            this.sentStates.length=0;
          }
          if(diagnostics.active)diagnostics.prediction(p.ack,elapsed,dist,Math.hypot(f.x-beforeX,f.y-beforeY));
        }
      }
      if (typeof p.name === "string" && p.name) f.name = p.name;
      if (LOOKS[p.look]) f.look = LOOKS[p.look];
      f.skin=p.skin||"";
      // A fatal snapshot may already carry the respawn loadout.
      if(p.hp<=0&&!f.down&&f.hero)f.finalPose=this.weaponPose(f);
      else if(p.hp>0)f.finalPose=null;
      if(next!=="hub"||transition)f.seat=null;
      else if(!f.isPlayer)f.seat=p.seat;
      if(f.leap&&(transition||!p.hp||p.stun||p.look!=="rift")){
        f.leap=null;f.riftCast=null;
      }
      syncHero(this,f,p,next,msg.match?.port);
      if(f.hero)this.equipBest(f);
      if (typeof p.frags === "number") f.frags = p.frags;
      f.bounties = p.bounties || 0;
      f.powerups = p.powerups || 0;
      if(f.isPlayer&&next==="play"&&msg.match.mode==="hill"&&Math.floor(p.objective)>Math.floor(f.objective||0)){
        sfx.pulse(1060,.13,.11);
        sfx.pulse(1590,.09,.06);
        this.pointAt=this.time;
      }
      if(p.tide>0&&!f.tide&&next==="play"){
        this.spark(p.x,p.y,"#83fff4",10);
        if(f.isPlayer){sfx.pulse(340,.27,.15);sfx.chime([587,440,294])}
      }
      f.tide=p.tide||0;
      f.objective=p.objective||0;
      if (typeof p.deaths === "number") f.deaths = p.deaths;
      if (typeof p.streak === "number") f.streak = p.streak;
      if(f.isPlayer)f.nemeses=p.nemeses||[];
      if (typeof p.shield === "number" && !(f.isPlayer&&next==="hub"&&!transition)) {
        if (!(f.isPlayer && f.shield > p.shield && f.shieldAt && this.time - f.shieldAt < 0.45)) f.shield = p.shield;
      }
      if (!p.hero && COINS_ON && typeof p.coins === "number") {
        f.coins = p.coins;
        f.maxHp = 100 + f.coins * 10;
      }
      if (typeof p.team === "string") f.team = p.team;
      if (typeof p.surf === "number" && p.surf > 0) {
        const was = f.surf || 0;
        f.surfUntil = this.matchTime + p.surf;
        f.surf = p.surf;
        // Siren uses the surf timer for her second Shift. The cast event
        // already plays the water clip. Keep the legacy streak cue separate.
        if (f.isPlayer && was <= 0 && !(p.hero && p.look==="siren")) {
          sfx.surf();
        }
      } else if (typeof p.surf === "number") {
        f.surf = 0;
        f.surfUntil = 0;
      }
      if(!f.isPlayer){
        f.grapple=p.rope?{x:p.rope[0],y:p.rope[1]}:null;
      }
      f.boost=p.boost;f.boostCd=p.boostCd;
      if(!p.hp||transition){f.launch=null;}
      f.special=p.special;
      f.drain=p.drain||0;
      if(f.isPlayer && next==="hub" && !transition){
        if(f.wallPending==null){f.wall=p.wall||0;f.wallCd=p.wallCd||0}
        continue;
      }
      f.specialCd=p.specialCd;f.active=p.active;f.gold=p.gold;f.root=p.root;
      f.brine=p.brine;f.stun=p.stun;
      if(f.stun)f.tow=null;
      if(f.look?.key==="shadowgem"||f.look?.key==="amora"){
        if(transition||!p.hp||p.stun||f.life!==p.life)f.rangerRoll=null;
        else if(!f.isPlayer&&p.dodge&&!f.wasDodging){
          const a=Math.hypot(p.y-f.y,p.x-f.x)>1?Math.atan2(p.y-f.y,p.x-f.x):p.a;
          f.rangerRoll={at:this.time,a,dash:true,duration:DODGE_TIME+.055};
        }
        f.wasDodging=p.dodge;
      }
      if(transition||!p.hp||!f.root)f.tow=null;
      if(f.root&&!f.tow&&!(p.hero?.vortex&&f.grapple)){f.x=f.tx=p.x;f.y=f.ty=p.y;f.grapple=null;f.dodgeT=0}
      if(transition || !p.hp)f.wallPending=null;
      if(f.wallPending==null){
        f.wall=p.wall||0;
        f.wallCd=p.wallCd||0;
      }
      f.bombCd=p.bombCd||0;
      f.monster=msg.match?.monster===f.id;
      f.r=f.monster ? 20*msg.match.scale : 20;
      if(next==="chase" || next==="versus" || next==="ready" || ((next==="outro"||next==="triumph") && msg.match.monster)){
        if(p.cap){
          if(p.recharges!==f.recharges||f.life!==p.life){f.dodgeCharges=2;f.dodgeCd=0}
          if(f.life!==p.life)f.grappleCd=0;
          if(f.monster&&p.root)f.angle=p.a;
          for(const k of ["energy","cap","lives","slam","slam_at","scan_at","vision","haste","ward","charge","fury","recharges","tired"])f[k]=p[k];
        }
        if(!f.isPlayer){
          sampleRemote(f,p,this.time,transition||f.life!==p.life||next!=="chase");
          if(p.dodge)f.dodgeT=.12;
        }
        if(f.life!==p.life || p.eaten){
          f.grapple=null;f.dodgeT=0;
        }
        if(transition || f.life!==p.life || f.eaten || next!=="chase"){
          f.x=f.tx=p.x;f.y=f.ty=p.y;
        }
        f.life=p.life;
        f.invuln=p.safe||0;
        f.eaten=!f.monster&&(!p.hp||p.eaten);
        f.respawn=f.eaten?RESPAWN_DELAY:0;
        f.down=false; f.hp=p.hp;
        if(next!=="ready"){ f.level=1; if(transition)f.slots=[{kind:next==="chase"&&!f.monster?"ak":"pistol"}]; f.slot=0; f.bounty=false; continue; }
      } else f.eaten=false;
      const previousLevel = f.level;
      f.level = p.level || 1;
      if ((this.mode!=="monster") || next==="hub") {
        this.equipBest(f);

      } else if (f.isPlayer && p.kit) {
        this.syncKitAmmo(f, p.kit);
        if (!f.wall && f.level > previousLevel && unlocks[f.level]) {
          f.slot = Math.max(0, f.slots.findIndex(slot => slot.kind === unlocks[f.level]));
          f.unlocked=.6;
        }
      } else if (p.kit) {
        this.showRemoteKit(f, p.kit, p.ult);
        if (p.armed) f.slot = Math.max(0, f.slots.findIndex(slot => slot.kind === p.armed));
      }
      if (f.isPlayer) {
        if (this.spawnWait > 0 && p.hp < f.hp) continue;
        if (p.hp <= 0) {
          if (!f.down) this.noteDeath(f, { deaths: p.deaths });
        } else if (!(f.coinAt && this.time - f.coinAt < 0.45 && p.hp < f.hp)) {
          f.hp = p.hp;
          f.down = false;
          f.announced = false;
        }
      } else {
        sampleRemote(f,p,this.time,transition||portalHop||blink||!p.hp);
        f.invuln=p.safe||0;
        f.dodgeT=p.dodge ? .12 : 0;
        if(p.knife&&!f.wasKnife){
          f.knifeT=.34;
        }
        f.wasKnife=p.knife;
        f.laserOn = !!p.laser;
        if (p.hp > 0) {
          if (f.down || f.respawn > 0) {
            f.x = p.x;
            f.y = p.y;
            f.angle = f.ta;
            f.respawn = 0;
          }
          f.hp = p.hp;
          f.down = false;
          f.announced = false;
        } else if (!f.down) {
          f.hp = 0;
          this.noteDeath(f, { deaths: p.deaths });
        }
      }
    }
    this.fighters = this.fighters.filter((f) => seen.has(f.id));
    const prevPlace = this.place;
    if (msg.match) this.applyServerMatch(msg.match);
    if (msg.packs) this.applyPacks(msg.packs);
    if (this.place !== prevPlace && this.player) {
      this.heroFX=[];this.veils=[];
      this.abyssTails=null;this.legendSpells=[];
      this.range=null;this.effects=[];
      this.bullets = [];
      this.grenades = [];
      this.blasts = [];
      this.echoes = [];
      this.bombs = [];
      this.hooks = [];
      this.particles = [];
      this.floaters = [];
      this.campaignText=null;
      this.beam = null;
      this.player.grapple = null;
      this.player.respawn = this.player.dodgeT = this.player.knifeT = 0;
      this.player.bombCd = this.player.grappleCd = 0;
      this.player.dodgeCharges = 2;
      this.player.dodgeCd = 0;
      if (this.player.laserOn) sfx.laserStop();
      this.player.laserOn = false;
      if (this.place === "hub" && this.result?.rows?.length) {
        this.input.clear();
        this.victory = {result:this.result, started:this.time, report:isVoyage(this.result.mode)};
        this.feed = [];
        this.vignette = 0;
        sfx.matchCue(this.result.winners.includes(this.netId)?"treasure":"anchor");
      }
      const me = (msg.players || []).find((p) => p.id === this.netId);
      if (me) {
        this.player.x = me.x;
        this.player.y = me.y;
        this.player.hp = me.hp;
        this.player.shield = me.shield || 0;
        this.equipBest(this.player);
        this.player.slot = 0;
      }
    }
  }

  syncKitAmmo(f, kit) {
    for (const [kind, ammo] of Object.entries(kit || {})) {
      if (ammo <= 0 || f.spent?.[kind]) continue;
      const slot = f.slots.find((entry) => entry.kind === kind);
      const nextAmmo = GUNS.has(kind) ? null : ammo;
      if (slot) slot.ammo = nextAmmo;
      else {
        f.slots.push({ kind, ammo: nextAmmo });
        if (kind === "fire" && f.fireMag == null) {
          f.fireMag = FIRE_MAG;
          f.fireReload = 0;
        }
        if (f.isPlayer && kind === "shield") sfx.equip();
      }
    }
    for (const kind of Object.keys(f.spent || {})) {
      if (!((kit || {})[kind] > 0)) delete f.spent[kind];
    }
    f.slots = f.slots.filter((slot) => {
      if (slot.kind === "pistol" || slot.kind === "ultimate" || slot.kind === "empty") return true;
      if (f.spent?.[slot.kind]) return false;
      return (kit[slot.kind] || 0) > 0;
    });
    if (!f.slots.some((slot) => slot.kind === "pistol")) f.slots.unshift({ kind: "pistol" });
    this.placeUlt(f);
    if (f.slot >= f.slots.length || f.slots[f.slot]?.kind === "empty") f.slot = 0;
  }

  showRemoteKit(f, kit, ult) {
    const kinds = Object.keys(kit).filter((kind) => kit[kind] > 0);
    if(!ult&&f.slots.length===kinds.length+1&&kinds.every((kind,i)=>f.slots[i+1].kind===kind))return;
    f.slots = [{ kind: "pistol" }, ...kinds.map((kind) => ({ kind, ammo: GUNS.has(kind) ? null : kit[kind] }))];
    if (ult) f.slots.push({ kind: "ultimate" });
    f.slot = kinds.length ? 1 : 0;
    if (ult) this.placeUlt(f);
  }

  onNova(msg) {
    const owner = this.fighters.find((f) => f.id === msg.id);
    if (!owner || owner.isPlayer) return;
    for (let i = 0; i < 12; i++) {
      const angle = (Math.PI * 2 * i) / 12;
      this.bullets.push({
        x: owner.x + Math.cos(angle) * 28,
        y: owner.y + Math.sin(angle) * 28,
        vx: Math.cos(angle) * 520,
        vy: Math.sin(angle) * 520,
        r: 8,
        owner: owner.id,
        color: owner.look.body,
        life: 0.95,
        damage: 0,
        weapon: "fire",
        cosmetic: true,
      });
    }
  }

  sniperShot(owner,duration){
    if(owner){
      owner.sniperTime=owner.reloadTime=owner.cooldown=duration;
    }
    if(owner?.isPlayer)sfx.cue(26);
  }

  onShot(msg) {
    const owner = this.fighters.find((f) => f.id === msg.id);
    if(owner?.isPlayer){
      if(!this.chase)return;
      sfx.laserShot(false);
    }
    if(owner){
      if(owner.launch && this.time-owner.launch.start>.2)owner.launch=null;
      owner.recoil=5.5;
    }
    const color = owner?.look.body || "#ffb03a";
    const angle = msg.a || 0;
    if (msg.w === "grenade" && owner) {
      this.launchGrenade(owner, angle, true);
      return;
    }
    if (msg.w === "board") {
      this.bullets.push({
        x: msg.x,
        y: msg.y,
        vx: Math.cos(angle) * 900,
        vy: Math.sin(angle) * 900,
        r: 12,
        owner: msg.id,
        color,
        life: 3.2,
        damage: 0,
        weapon: "board",
        bounces: 0,
        hitIds: new Set(),
        age: 0,
        cosmetic: true,
      });
      return;
    }
    if (msg.w === "fire") {
      this.bullets.push({
        x: msg.x,
        y: msg.y,
        vx: Math.cos(angle) * 880,
        vy: Math.sin(angle) * 880,
        r: 8,
        owner: msg.id,
        color,
        life: 2.2,
        damage: 0,
        weapon: "fire",
        bounces: 0,
        cosmetic: true,
      });
      return;
    }
    if (BEACH[msg.w]) {
      const spec = BEACH[msg.w];
      this.addVolley({...spec, pierce:msg.pierce, muzzleTravel:26/spec.speed, color, x:msg.x, y:msg.y, owner:msg.id, weapon:msg.w,
        vx:Math.cos(angle)*spec.speed, vy:Math.sin(angle)*spec.speed, cosmetic:true, damage:0},angle);
      return;
    }
    const sniper = msg.w === "sniper";
    const ak = msg.w === "ak";
    this.bullets.push({
      x: msg.x,
      y: msg.y,
      vx: Math.cos(angle) * (sniper ? 1500 : ak ? 880 : BULLET_SPEED),
      vy: Math.sin(angle) * (sniper ? 1500 : ak ? 880 : BULLET_SPEED),
      pierce:msg.pierce,
      muzzleTravel:sniper?50/1500:26/(ak?880:BULLET_SPEED),
      r: sniper ? 3 : ak ? 3.5 : 5,
      owner: msg.id,
      color,
      life: sniper ? 0.85 : ak ? 1.2 : 1.5,
      damage: 0,
      weapon: sniper ? "sniper" : ak ? "ak" : "pistol",
      cosmetic: true,
    });
    if(sniper){
      const duration=VOID_RATE*(owner && this.hasUlt(owner) ? .32 : 1);
      this.sniperShot(owner,duration);
    }
  }

  onHurt(msg) {
    const victim = this.fighters.find((f) => f.id === msg.id);
    if (!victim) return;
    if (victim.isPlayer && this.spawnWait > 0 && msg.hp < victim.hp) return;
    const before=victim.hp;
    const dealt=Math.max(0,Math.round(msg.dealt??(before-msg.hp)));
    if(dealt>0&&msg.source==="kingundertow")grip(this,msg.attacker,victim.x,victim.y);
    const heavy=!!victim.hero&&dealt>=victim.maxHp*.20;
    if(this.phaseName==="play"&&this.place==="arena"&&msg.attacker!==msg.id){
      const killer=this.fighters.find(f=>f.id===msg.attacker);
      if(killer?.look.key==="jarl"&&!msg.soaked)victim.stormImpactAt=this.time;
      if(killer?.look.key==="jet"&&!msg.soaked)this.spark(victim.x,victim.y,"#bbff58",6);
      if(victim.isPlayer&&killer&&msg.hp>0){
        this.warning={angle:Math.atan2(killer.y-victim.y,killer.x-victim.x),end:this.time+.7};
      }
      if(killer?.isPlayer){
        this.hitUntil=this.time+.16;
        this.finisher=msg.hp<=0;
        // PvP prefixes the attack slot with the hero key. Monk handles M1 on monkHit.
        if(killer.hero&&msg.source!=="monkmonk_a"&&msg.source!=="monkjadePalm")sfx.confirmHit(dealt);
        if(killer.hero&&this.finisher){
          const text=msg.combo>1?msg.combo+" × TAKEDOWN":killer.hp<=killer.maxHp*.1?"LAST BREATH":"TAKEDOWN";
          const at=this.port?.phase==="islands"?victim:killer;
          this.floaters.push({x:at.x,y:at.y-90,vy:-24,text,life:1,max:1,color:"#ffd98d",size:18});
          sfx.feedback("kill"+Math.min(5,Math.max(1,msg.streak||1)));
        }
      }
    }
    if(msg.attacker){
      const attacker=this.fighters.find(f=>f.id===msg.attacker);
      if(attacker)victim.hitDirection=Math.atan2(victim.y-attacker.y,victim.x-attacker.x);
    }else victim.hitDirection=null;
    if(this.port&&msg.hp<before){
      trailDamage(victim,msg.hp,this.time);
      if(victim.isPlayer&&msg.hp>0&&msg.source==="creep")sfx.feedback("mob",.85);
    }
    const soaked = msg.soaked || 0;
    this.blood?.hurt(this,victim,msg,dealt);
    if (msg.knife || dealt > 0 || soaked > 0) {
      victim.hitFlash = 1;
      if(msg.source!=="kingundertow"||!dealt)this.spark(victim.x,victim.y,soaked?"#6efbff":"#fffaf0",7);
      const blocked = soaked > 0 && dealt <= 0;
      if(victim.hero&&!blocked&&!msg.knife){
        if(victim.isPlayer||msg.attacker===this.netId){
          hitNumber(this,{x:victim.x,y:victim.y,target:victim.id,n:dealt,heavy,incoming:victim.isPlayer});
        }
      }else this.floaters.push({
        x: victim.x + (Math.random() - 0.5) * 12,
        y: victim.y - 20,
        vy: -28,
        text: blocked ? String(soaked) : msg.knife ? "KNIFE" : String(dealt),
        life: 0.65,
        max: 0.65,
        color: blocked ? "#2f6fbf" : heavy ? "#ffda80" : msg.knife ? "#f2f6fb" : "#8a2e22",
        size: heavy ? 23 : msg.knife ? 18 : 16,
      });
      if (victim.isPlayer && !blocked) this.vignette = Math.min(1, this.vignette + (victim.hero?Math.min(.48,.04+dealt*.025):.62));
    }
    if (typeof msg.shield === "number") victim.shield = msg.shield;
    victim.hp = Math.max(0, msg.hp);
    if (msg.hp <= 0) {
      if(!victim.down&&msg.attacker!==victim.id&&this.fighters.some(f=>f.id===msg.attacker&&f.skin==="suncoil")){
        (this.veils??=[]).push({kind:"sunBreak",solar:true,x:victim.x,y:victim.y-19,at:this.time});
      }
      if(this.mode==="dm"&&this.phaseName==="play"&&msg.rivalry==="revenge"&&msg.attacker===this.netId){
        this.spark(victim.x,victim.y,"#ffcc61",18);
      }
      if(victim.isPlayer&&victim.hero&&msg.source){
        const by=this.fighters.find(f=>f.id===msg.attacker);
        const key=by?.look?.key;
        const slot=key&&msg.source.startsWith(key)?msg.source.slice(key.length):msg.source;
        const ability={sniper:"M1/M2",s:"M1/M2",shockwave:"M1/M2",phantom:"M1/M2",a:"M1",rift_move:"SHIFT",shadebolt:"M1",
          magic:"Q",undertow:"Q",buck:"Q",rift_q:"Q",repulsion:"Q",cinderfall:"Q",q:"Q",e:"E",rift_e:"E",thunder:"E",
          beam:"R",salvo:"R",rift_r:"R",prison:"R",escape:"R",ambush:"R",twister:"R",r:"R"}[slot];
        const text=msg.source==="creep"?"Camp guard":by?.name;
        if(text)this.floaters.push({x:victim.x,y:victim.y-50,vy:-14,text:text+(ability?"  ·  "+ability:""),
          life:1.8,max:1.8,color:"#ffac87",size:16});
      }
      this.noteDeath(victim, {
        attackerId: msg.attacker,
        combo: msg.combo,
        knife: !!msg.knife,
        frags: msg.frags,
        streak: msg.streak,
        deaths: msg.deaths,
      });
    }
  }

  weaponPose(f){
    const {look,angle,visualAim,viewIndex,level,spell,saber,swingAt,castAge,
      gunSlot,voidAt,swapAt,firedAt,fireAngle,gripSide,recoil,knifeT}=f;
    return {look,angle,visualAim,viewIndex,level,spell,saber,swingAt,castAge,
      gait:f.gait,stride:f.stride,runWeight:f.runWeight,archonFacing:f.archonFacing,
      gunSlot,voidAt,swapAt,firedAt,fireAngle,gripSide,recoil,knifeT,
      hero:{weapon:f.hero?.weapon??1,buff:[0,0,0,0]},fallen:true,x:0,y:0};
  }

  fallFX(victim){
    (this.marks??=[]).push({x:victim.x,y:victim.y,at:this.time,type:"fall",pose:victim.finalPose??this.weaponPose(victim),look:victim.look,angle:victim.angle});
    if(!this.calm)(this.ripples??=[]).push({x:victim.x,y:victim.y,color:victim.look.body,end:this.time+.43});
    this.burst(victim);
  }

  noteDeath(victim, info) {
    const first = !victim.down;
    victim.down = true;
    victim.hp = 0;
    if(first){
      victim.dashIntent=victim.hookIntent=victim.dodgeT=0;
      victim.grapple=null;
      this.fallFX(victim);
      this.clearKit(victim);
    }
    if (first) {
      victim.respawn = respawnDelay(this.mode);
      if (typeof info.deaths === "number") victim.deaths = info.deaths;
      else victim.deaths += 1;
      if (victim.isPlayer) {
        victim.streak = 0;
        this.vignette = Math.min(1, this.vignette + .62);
      }
    } else if (typeof info.deaths === "number") {
      victim.deaths = info.deaths;
    }
    if (victim.announced) return;
    victim.announced = true;
    if (!info.attackerId) return;
    const attacker = this.fighters.find((f) => f.id === info.attackerId);
    if (attacker && attacker !== victim) {
      if (typeof info.frags === "number") attacker.frags = info.frags;
      if (typeof info.streak === "number") attacker.streak = info.streak;
    }
  }

  onHealed(msg) {
    const pack = this.packs[msg.i];
    if (pack) {
      pack.ready = false;
      pack.timer = pack.wait;
      pack.pending = 0;
    }
    const f = this.fighters.find((item) => item.id === msg.id);
    if (!f) return;
    const before = f.hp;
    f.hp = msg.hp;
    const gain = f.hp - before;
    if (gain > 0) {
      this.floaters.push({
        x: pack ? pack.x : f.x,
        y: (pack ? pack.y : f.y) - 10,
        vy: -22,
        text: `+${gain}`,
        life: 0.8,
        max: 0.8,
        color: "#2f8f3a",
        size: 18,
      });
      if (f.isPlayer && !msg.regen) {
        this.healFlash = 0.35;
        if(!msg.drain)sfx.heal();
      }
    }
  }

  onPackNo(msg) {
    const pack = this.packs[msg.i];
    if (!pack) return;
    pack.pending = 0;
    if (typeof msg.ready === "boolean") pack.ready = msg.ready;
  }

  onLeft(msg) {
    const f = this.fighters.find((item) => item.id === msg.id);
    if (!f || f.isPlayer) return;
    this.fighters = this.fighters.filter((item) => item.id !== msg.id);
  }

  equipBest(f){
    const kind=f.hero?.weapon===2?"shell":"pistol";
    if(f.slots.length!==1 || f.slots[0].kind!==kind)f.slots=[{kind,ammo:null}];
    f.slot=0;
  }

  onSpawned(msg) {
    if (!this.player) return;
    this.camera=null;
    this.player.x = msg.x;
    this.player.y = msg.y;
    if(this.online){
      this.player.spawnAt=this.time;
      sfx.feedback("rebirth");
      if(!this.calm)this.spark(msg.x,msg.y,"#a2ffe4",14);
      Object.assign(this.player,{respawn:0,invuln:1.15,cooldown:.25,sniperTime:0,tide:0});
      this.player.angle=Math.atan2(672-msg.y,1400-msg.x);
    }
    if(this.mode!=="monster"){
      this.player.level=msg.level??this.player.level;
      this.equipBest(this.player);
    }
    this.player.hp = this.player.maxHp;
    this.player.shield = 0;
    this.player.down = false;
    this.player.announced = false;
  }

  beginRound() {
    this.matchTime = 0;
    this.matchSync = 0;
    this.matchSyncAt = 0;
    this.phaseName = "play";
    this.grenades = [];
    this.blasts = [];
    this.echoes = [];
    this.hooks = [];
    this.podiumRows = [];
    if(this.mode==="dm"||this.mode==="pit"||this.grounded){this.items=[];this.coins=[];return}
    this.scatterCoins();
    this.items = PLATEAUS.map(p => ({id:p.id, ...itemPoint(p), kind:"power", wait:0}));
    this.items.push({id:"center", x:WORLD_W/2, y:WORLD_H/2, kind:"power", wait:0});
  }

  matchLeft() {
    if(this.mode==="pit")return Math.max(0,pit.seconds-this.matchTime);
    if (this.phaseName === "podium") return Math.max(0, MATCH_LEN + PODIUM_LEN - this.matchTime);
    return Math.max(0, MATCH_LEN - this.matchTime);
  }

  hasUlt(f) {
    return !!f && f.ultUntil > this.matchTime;
  }

  clearKit(victim) {
    for (const item of this.items) {
      if (item.holder === victim.id) item.holder = null;
    }
    if (!this.online) victim.level = Math.max(1,victim.level-2);
    victim.shield = 0;
    victim.fireMag = FIRE_MAG;
    victim.fireReload = 0;
    victim.spent = {};
    if (COINS_ON) this.dropCoins(victim);
    const ult = (victim.slots || []).find((slot) => slot.kind === "ultimate");
    victim.slots = [{ kind: "pistol" }];
    if (this.mode!=="monster") this.equipBest(victim);
    else if (!this.online) for (const [lv,kind] of Object.entries(unlocks)) {
      if (lv <= victim.level) victim.slots.push({kind, ammo:null});
    }
    if (ult && this.hasUlt(victim)) victim.slots.push(ult);
    victim.slot = 0;
    victim.grapple = null;
    this.placeUlt(victim);
  }

  addVolley(bullet,angle) {
    this.bullets.push(bullet);
    if (bullet.weapon !== "shell") return;
    for (const offset of [-.17,-.085,.085,.17]) {
      this.bullets.push({...bullet, vx:Math.cos(angle+offset)*BEACH.shell.speed,
        vy:Math.sin(angle+offset)*BEACH.shell.speed});
    }
  }

  spawnShot(f, angle, spec) {
    const spawn = f.angle;
    if(f.launch && this.time-f.launch.start>.2)f.launch=null;
    const muzzle=spec.weapon==="board"||spec.weapon==="fire"?46:f.r;
    this.shotSequence=(this.shotSequence||0)+1;
    const bullet = {
      shot:this.shotSequence,
      muzzleTravel:((spec.weapon==="sniper"?70:46)-muzzle)/spec.speed,
      x: f.x + Math.cos(spawn) * muzzle,
      y: f.y + Math.sin(spawn) * muzzle,
      vx: Math.cos(angle) * spec.speed,
      vy: Math.sin(angle) * spec.speed,
      r: spec.r,
      owner: f.id,
      color: f.look.body,
      life: spec.life,
      damage: spec.damage,
      pierce:f.special==="pierce"&&f.active>0,
      weapon: spec.weapon,
      bounces: spec.bounces || 0,
    };
    this.addVolley(bullet,angle);
    if (this.online && f.isPlayer && this.net) {
      this.net.send({
        t: "shoot",
        x: Math.round(bullet.x),
        y: Math.round(bullet.y),
        a: Math.round(angle * 1000) / 1000,
        w: spec.weapon,shot:bullet.shot,
      });
    }
    for (let i = 0; i < 4; i++) {
      const spread = angle + (Math.random() - 0.5) * 0.5;
      const speed = 40 + Math.random() * 80;
      this.particles.push({
        x: bullet.x,
        y: bullet.y,
        vx: Math.cos(spread) * speed,
        vy: Math.sin(spread) * speed,
        life: 0.12,
        max: 0.16,
        s: 3 + Math.random() * 3,
        color: spec.weapon === "sniper" ? "#fffaf0" : "#fff4c2",
        kind: "spark",
        rot: spread,
      });
    }
  }

  startLaunch(f,angle){
    if(f){
      f.launch={start:this.time,angle};
      f.knifeT=0;
      f.recoil=9;
    }
    if(f?.isPlayer)sfx.cue(1);
  }

  advanceBomb(g,dt){
    const steps=Math.max(1,Math.ceil(dt*THROW_SPEED/6));
    for(let i=0;i<steps;i++){
      for(const axis of ["x","y"]){
        const velocity=axis==="x"?"vx":"vy",old=g[axis];
        g[axis]+=g[velocity]*dt/steps;
        if(g.x<this.bounds.minX+8||g.x>this.bounds.maxX-8||g.y<this.bounds.minY+8||g.y>this.bounds.maxY-8||
           (this.grounded?shipContact(g.x,g.y,8):this.mode==="pit"?pitContact(g.x,g.y,8):((this.mode==="dm"?hullContact(g.x,g.y,8):this.mode!=="dm2"&&!wideDeck(this.mode)&&inLagoon(g.x,g.y,8))||inPalm(g.x,g.y,8)))||this.blocks.some(b=>circleHitsBox(g.x,g.y,8,b))){
          g[axis]=old;
          g[velocity]*=-.86;
        }
      }
    }
  }

  syncBombs(incoming,changed){
    // Cooldown exceeds the fuse, so each player has at most one live grenade.
    const previous=changed?[]:this.bombs;
    const next=incoming.map(state=>{
      const old=previous.find(g=>g.owner===state.owner);
      if(old && old.serverLife===state.life)return old;
      const g={...state,serverLife:state.life};
      if(old){
        const dx=old.x+(old.offsetX||0)-g.x,dy=old.y+(old.offsetY||0)-g.y;
        if(Math.hypot(dx,dy)<180){g.offsetX=dx;g.offsetY=dy;}
      }
      return g;
    });
    for(const g of previous){
      if(g.pendingUntil>this.time&&!next.some(b=>b.owner===g.owner))next.push(g);
    }
    this.bombs=next;
  }

  launchGrenade(f, angle, cosmetic) {
    f.launch={start:this.time,angle};
    const spawn = f.angle;
    this.grenades.push({
      x: f.x + Math.cos(spawn) * 40,
      y: f.y + Math.sin(spawn) * 40,
      vx: Math.cos(angle) * THROW_SPEED,
      vy: Math.sin(angle) * THROW_SPEED,
      owner: f.id,
      life: 0.72,
      color: f.look.body,
      weapon: "grenade",
      cosmetic: !!cosmetic,
    });
    if(f.isPlayer)sfx.shoot(0.4);
    if (!cosmetic && this.online && f.isPlayer && this.net) {
      this.net.send({
        t: "shoot",
        x: Math.round(f.x),
        y: Math.round(f.y),
        a: Math.round(angle * 1000) / 1000,
        w: "grenade",
      });
    }
  }

  updateGrenades(dt) {
    const next = [];
    for (const g of this.grenades) {
      g.life -= dt;
      g.x += g.vx * dt;
      g.y += g.vy * dt;
      let boom = g.life <= 0;
      if (!boom) {
        for (const box of this.blocks) {
          if (circleHitsBox(g.x, g.y, 8, box)) boom = true;
        }
      }
      if (boom) this.explode(g);
      else next.push(g);
    }
    this.grenades = next;
  }

  updateFx(dt) {
    if(this.hooks.length)this.hooks=this.hooks.filter(h=>(h.life-=dt)>0);
    this.blasts = this.blasts.filter((blast) => {
      blast.life -= dt;
      return blast.life > 0;
    });
    this.echoes = this.echoes.filter((echo) => {
      echo.life -= dt;
      return echo.life > 0;
    });
  }

  explode(g) {
    if(g.owner===this.player?.id)sfx.boom();
    this.blasts.push({ x: g.x, y: g.y, life: 0.48, max: 0.48, r: g.r || GRENADE_RADIUS });
    this.spark(g.x, g.y, "#ffb03a", 12);
    this.spark(g.x, g.y, "#fff4c2", 6);
    this.spark(g.x, g.y, "#ff5a2a", 6);
    if (g.cosmetic) return;
    if (this.online && this.net) {
      this.net.send({ t: "boom", x: Math.round(g.x), y: Math.round(g.y) });
      return;
    }
    const radius = GRENADE_RADIUS;
    const attacker = this.fighters.find((f) => f.id === g.owner);
    for (const f of this.fighters) {
      if (f.respawn > 0 || f.dodgeT > 0) continue;
      const dist = Math.hypot(f.x - g.x, f.y - g.y);
      if (dist > radius) continue;
      if (attacker && f === attacker) continue;
      if (this.mode === "ctf" && attacker && f.team && attacker.team === f.team) continue;
      const amount = Math.max(18, Math.round(100 * (1 - dist / radius)));
      this.damage(f, Math.min(100, amount), attacker);
    }
  }

  spendAmmo(f, slot) {
    if (slot.ammo == null) return;
    slot.ammo -= 1;
    if (slot.ammo > 0) return;
    const index = f.slots.indexOf(slot);
    f.slots = f.slots.filter((s) => s !== slot);
    if (f.slot >= f.slots.length) f.slot = 0;
    else if (index >= 0 && f.slot > index) f.slot -= 1;
    this.placeUlt(f);
  }

  consumeSpell(f, kind) {
    const index = f.slots.findIndex((slot) => slot.kind === kind);
    if (index < 0) return false;
    if (!f.spent) f.spent = {};
    f.spent[kind] = true;
    f.slots = f.slots.filter((slot) => slot.kind !== kind);
    if (f.slot >= f.slots.length) f.slot = 0;
    else if (f.slot > index) f.slot -= 1;
    this.placeUlt(f);
    return true;
  }

  launchBoard(f, angle) {
    if (f.board || this.place === "hub") return;
    f.board = true;
    f.boardId = (f.boardId || 0) + 1;
    f.recoil = 5;
    this.spawnShot(f, angle, { speed: 900, life: 3.2, damage: BOARD_DAMAGE, r: 12, weapon: "board", bounces: 0 });
    const shot = this.bullets[this.bullets.length - 1];
    if (shot) {
      shot.bid = f.boardId;
      shot.team = f.team || "";
      shot.hitIds = new Set();
      shot.age = 0;
    }
    sfx.whoosh();
  }

  laserBeams() {
    const beams = [];
    if (this.beam) beams.push(this.beam);
    for (const f of this.fighters) {
      if (f.isPlayer || !f.laserOn || f.respawn > 0) continue;
      const reach = this.rayUntil(f.x, f.y, f.angle, LASER_RANGE);
      beams.push({ x1: f.x, y1: f.y, x2: reach.x, y2: reach.y });
    }
    return beams;
  }

  holdLaser(f) {
    if (this.place === "hub") return;
    const reach = this.rayUntil(f.x, f.y, f.angle, LASER_RANGE);
    this.beam = { x1: f.x, y1: f.y, x2: reach.x, y2: reach.y };
    f.beaming = true;
    if (!f.laserOn) {
      f.laserOn = true;
      sfx.laserStart();
    }
    const hit = reach.fighter;
    if (!hit || hit.dodgeT > 0) return;
    if (this.mode === "ctf" && hit.team && hit.team === f.team) return;
    const now = this.time;
    if (f.laserTick && now - f.laserTick < 0.2) return;
    f.laserTick = now;
    if (this.online && hit.isRemote) this.net?.send({ t: "hit", target: hit.id, knife: false, w: "laser" });
    else this.damage(hit, LASER_DAMAGE, f);
    this.spark(hit.x, hit.y, "#7ef0ff", 3);
  }

  rayUntil(x, y, angle, range) {
    const steps = Math.ceil(range / 8);
    const dx = Math.cos(angle) * 8;
    const dy = Math.sin(angle) * 8;
    let px = x;
    let py = y;
    for (let i = 0; i < steps; i++) {
      px += dx;
      py += dy;
      for (const box of this.blocks) {
        if (circleHitsBox(px, py, 3, box)) return { x: px - dx, y: py - dy, fighter: null };
      }
      if (this.place !== "hub") {
        for (const f of this.fighters) {
          if (f.respawn > 0) continue;
          if (Math.hypot(f.x - px, f.y - py) < f.r + 4 && Math.hypot(f.x - x, f.y - y) > 8) {
            return { x: px, y: py, fighter: f };
          }
        }
      }
    }
    return { x: x + Math.cos(angle) * range, y: y + Math.sin(angle) * range, fighter: null };
  }

  tryUse(f) {
    if (f.respawn > 0) return;
    if (this.place === "hub") {
      if(atArcade(f,this.grounded)&&!this.invite)return this.openArcade?.();
      const button = nearbyMap(f);

      if (button && this.phaseName !== "result") {
        sfx.useBlip();
        if(this.online&&!this.invite)this.chooseMode?.(button.id);
      }
      return;
    }
    if(this.online&&!f.specialCd){
      this.net?.send({t:"special",a:f.angle});
    }
    sfx.useBlip();
  }

  launchFire(f, angle) {
    if ((f.fireReload || 0) > this.matchTime) return;
    if ((f.fireMag ?? FIRE_MAG) <= 0) f.fireMag = FIRE_MAG;
    const ult = this.hasUlt(f) ? 0.6 : 1;
    f.cooldown = f.reloadTime = FIRE_GAP * ult;
    f.fireMag -= 1;
    f.recoil = 4;
    if (f.fireMag <= 0) f.fireReload = this.matchTime + FIRE_RELOAD;
    this.spawnShot(f, angle, {
      speed: 880,
      life: 2.2,
      damage: FIRE_DAMAGE,
      r: 8,
      weapon: "fire",
      bounces: 0,
    });
    sfx.whoosh();
  }

  castShield(f) {
    if ((f.shield || 0) >= 100) return;
    if (!this.consumeSpell(f, "shield")) return;
    f.shield = 100;
    f.shieldAt = this.time;
    sfx.heal();
    this.spark(f.x, f.y, "#f4d56a", 16);
    this.spark(f.x, f.y, "#9ad7ff", 12);
    this.floaters.push({
      x: f.x,
      y: f.y - 36,
      vy: -22,
      text: "SHIELD",
      life: 0.7,
      max: 0.7,
      color: "#2f6fbf",
      size: 18,
    });
    if (this.online && this.net) this.net.send({ t: "shield" });
  }

  fireGrapple(f,mx=0,my=0) {
    if(shiftLocked(f))return;
    const legend=combat.kits[f.look.key]?.move;
    if(legend||f.look.key==="king"||f.look.key==="rogue"){
      if(f.dodgeT>0)return;
      const {mouse,touch}=this.input;
      // Like Space, prefer movement and fall back to the current aim.
      const moving=f.look.key==="shadowgem"&&(mx||my);
      const point=touch||moving||f.look.key==="monk"?null:this.screenToWorld(mouse.cssX,mouse.cssY);
      const a=moving?Math.atan2(my,mx):point?Math.atan2(point.y-f.y,point.x-f.x):f.angle;
      const d=point?Math.hypot(point.x-f.x,point.y-f.y):legend?.[2]??(f.look.key==="rogue"?combat.flashRange:310);
      if(this.stateAcc>=.033){this.stateAcc=.05;this.sendState(0)}
      this.net?.send({t:"cast",slot:"move",a,d:Math.round(d),
        ...(point&&(legend||f.look.key==="rogue")?{aimX:point.x,aimY:point.y}:{})});
      return;
    }
    if(kits[f.look.key]?.move){
      this.net?.send({t:"cast",slot:"move",a:f.angle});
      return;
    }
    const range=f.hero?.hookRange??GRAPPLE_RANGE;
    const wick=f.look.key==="wick";
    const hit = this.rayBlock(f.x,f.y,f.angle,range,wick?combat.groundHook:0);
    if(f.isPlayer){
      if(wick)sfx.soulGrapple(!!hit);
      else sfx.hook(hit?Math.hypot(hit.x-f.x,hit.y-f.y)/(f.hero?.hookSpeed??GRAPPLE_SPEED):.18);
    }
    if (!hit) {
      f.grappleCd = 0;
      this.hooks.push({
        x: f.x,
        y: f.y,
        tx: f.x + Math.cos(f.angle) * range,
        ty: f.y + Math.sin(f.angle) * range,
        life: 0.18,
      });
      return;
    }
    if(this.port&&!hit.solid){
      this.net.send({t:"cast",slot:"hook",a:f.angle});
      this.hooks.push({x:f.x,y:f.y,tx:hit.x,ty:hit.y,life:.2});return;
    }
    f.grappleCd = this.chase ? CHASE_HOOK_CD : f.hero?.hookMax??(this.place==="hub" ? 0 : GRAPPLE_CD);
    this.net?.send({t:"cast",slot:"hook",a:f.angle});
    f.grappleMax=f.grappleCd;
    f.grapple = { x: hit.x, y: hit.y };
    this.stateAcc=.05;
  }

  rayBlock(x, y, angle, range,ground=0) {
    const vx=Math.cos(angle),vy=Math.sin(angle);
    ground=Math.min(ground,range);
    const floor=()=>ground>=32?{x:x+vx*ground,y:y+vy*ground,solid:true}:null;
    if(this.port){
      let water=false;
      const field=this.portCollision[this.port.stage];
      for(let sample=8;sample<range+8;sample+=8){
        const d=Math.min(sample,range);
        const u=x+d*vx,v=y+d*vy;
        if(field.blocked(u,v,7)){
          if(water)break;
          return {x:u,y:v,solid:true};
        }
        if(!dry(this,u,v)){water=true;ground=Math.min(ground,d-8)}
        else if(water&&field.walk(u,v))return {x:u,y:v};
      }
      while(ground>=32&&!field.walk(x+ground*vx,y+ground*vy))ground-=8;
      return floor();
    }
    const steps = Math.ceil(range / 8);
    const dx = vx * 8;
    const dy = vy * 8;
    // Clip each box to the ray, then sample only its candidate steps.
    // Deathmatch hook approval samples a radius of 7 every eight pixels.
    const ship=this.place==="arena"&&this.mode==="dm";
    let nearest=steps+1,anchor=true;
    for(const box of this.blocks){
      const r=ship||this.grounded||this.mode==="pit"||box.noGrapple?7:4;
      const x0=box.x-r-x,x1=x0+box.w+2*r,y0=box.y-r-y,y1=y0+box.h+2*r;
      if((!dx&&(x0>0||x1<0))||(!dy&&(y0>0||y1<0)))continue;
      const enter=Math.max(1,dx?(dx>0?x0:x1)/dx:1,dy?(dy>0?y0:y1)/dy:1);
      const exit=Math.min(nearest-1,dx?(dx>0?x1:x0)/dx:steps,dy?(dy>0?y1:y0)/dy:steps);
      for(let i=Math.ceil(enter);i<=exit;i++){
        if(circleHitsBox(x+dx*i,y+dy*i,r,box)){nearest=i;anchor=!box.noGrapple;break}
      }
    }
    if(this.place==="hub"){
      // The rope tip stays on the last free sample, even on the curved bow.
      // Check temporary stone walls as well as the static boxes above.
      const stones=this.battle?.magic?.filter(z=>z[9]?.length);
      if(stones?.length||shipContact(x+dx*(nearest-1),y+dy*(nearest-1),7)){
        for(let i=1;i<nearest;i++){
          const u=x+dx*i,v=y+dy*i;
          if(shipContact(u,v,7)||stones?.some(z=>z[9].some(([sx,sy])=>Math.hypot(u-sx,v-sy)<28))){
            nearest=i;break;
          }
        }
      }
    }else if(this.grounded&&shipContact(x+dx*(nearest-1),y+dy*(nearest-1),7))return null;
    if(this.mode==="pit"){
      for(let i=1;i<nearest;i++)if(pitContact(x+i*dx,y+i*dy,7)){nearest=i;anchor=true;break}
    }
    if(ship&&hullContact(x+dx*(nearest-1),y+dy*(nearest-1),7)){
      for(let i=1;i<nearest;i++)if(hullContact(x+i*dx,y+i*dy,7)){nearest=i;break}
    }
    if(!anchor)return null;
    return nearest>steps?floor():{x:x+dx*(nearest-1),y:y+dy*(nearest-1)};
  }

  pullGrapple(f, dt) {
    const dx = f.grapple.x - f.x;
    const dy = f.grapple.y - f.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 28) {
      if(f.isPlayer&&f.look.key!=="wick")sfx.impact(.55);
      f.grapple = null;
      return;
    }
    const step = Math.min(dist - 22, (f.hero?.hookSpeed??GRAPPLE_SPEED) * dt * Math.min(1,.58+dist/170));
    const x=f.x,y=f.y;
    this.moveEntity(f, (dx / dist) * step, (dy / dist) * step);
    if(step>0 && Math.hypot(f.x-x,f.y-y)<step*.1)f.grapple=null;
  }

  drawRopes(ctx) {
    ctx.save();
    ctx.lineCap = "round";
    ctx.strokeStyle = "#2a241c";
    ctx.lineWidth = 3;
    for (const f of this.fighters) {
      if (!f.grapple || f.respawn > 0 || f.look.key==="wick") continue;
      rigging(ctx,f,this.calm?0:this.time);
    }
    for (const hook of this.hooks) {
      ctx.globalAlpha = Math.max(0, hook.life * 4);
      ctx.beginPath();
      ctx.moveTo(hook.x, hook.y);
      ctx.lineTo(hook.tx, hook.ty);
      ctx.stroke();
      if(this.player?.look.key==="jarl")stormFrame(ctx,"m2",this.time,hook.tx,hook.ty,.53,Math.atan2(hook.ty-hook.y,hook.tx-hook.x));
    }
    ctx.restore();

  }

  levelUp(level) {
    const f = this.player;
    if (!f || level<2 || !rewards[level]) return;
    this.spark(f.x,f.y,level >= 10 ? "#ff9636" : "#62fff2",18);
  }

  updatePickups() {
    const f = this.player;
    if (!f || f.respawn > 0 || f.level >= 15 || this.place !== "arena" || this.phaseName === "podium") return;
    for (const item of this.items) {
      if (item.wait > 0 || Math.hypot(item.x-f.x,item.y-f.y) > 48) continue;
      item.wait = POWER_WAIT;
      if (this.online) {
        this.net?.send({ t:"take", id:item.id });
      } else {
        f.level++;
        f.powerups++;
        if(this.mode!=="monster")this.equipBest(f);
        else if (unlocks[f.level]) {
          f.slots.push({kind:unlocks[f.level], ammo:null});
          f.slot = f.slots.length-1;
        }
        if (f.level === 4) f.shield = Math.min(50,f.shield+15);
        if (f.level >= 7) f.hp = Math.min(f.maxHp,f.hp+8);
        this.levelUp(f.level);
      }
      break;
    }
  }

  placeUlt(f) {
    const ult = f.slots.find((s) => s.kind === "ultimate");
    if (!ult) return;
    f.slots = f.slots.filter((s) => s.kind !== "ultimate" && s.kind !== "empty");
    while (f.slots.length < 4) f.slots.push({ kind: "empty" });
    f.slots.splice(4, 0, ult);
    if (f.slots[f.slot]?.kind === "empty") f.slot = 0;
  }

  giveUlt(f) {
    if (!f) return;
    f.ultUntil = this.matchTime + ULT_TIME;
    if (!f.slots.some((s) => s.kind === "ultimate")) f.slots.push({ kind: "ultimate" });
    this.placeUlt(f);
    f.slot = f.slots.findIndex((s) => s.kind === "ultimate");
  }

  expireUlt() {
    for (const f of this.fighters) {
      if (!f.ultUntil || f.ultUntil > this.matchTime) continue;
      f.ultUntil = 0;
      f.slots = (f.slots || []).filter((s) => s.kind !== "ultimate" && s.kind !== "empty");
      if (!f.slots.length) f.slots = [{ kind: "pistol" }];
      if (f.slot >= f.slots.length) f.slot = 0;
    }
  }

  advanceMatch() {
    const t = this.matchTime;
    if (t >= MATCH_LEN + PODIUM_LEN) {
      this.resetSoloRound();
      return;
    }
    if (t >= MATCH_LEN) {
      if (this.phaseName !== "podium") this.openPodium();
      return;
    }
  }

  openPodium() {
    this.phaseName = "podium";
    const ranked = [...this.fighters].sort((a, b) => b.frags - a.frags || a.deaths - b.deaths);
    this.podiumRows = ranked.slice(0, 3).map((f) => ({ name: f.name, frags: f.frags }));
  }

  resetSoloRound() {
    this.beginRound();
    this.fighters.forEach((f, i) => {
      const spot = SPAWNS[i % SPAWNS.length];
      f.x = spot.x;
      f.y = spot.y;
      f.hp = 100;
      f.maxHp = 100;
      f.coins = 0;
      f.shield = 0;
      f.level = 1;
      f.frags = 0;
      f.powerups = 0;
      f.deaths = 0;
      f.streak = 0;
      f.respawn = 0;
      f.down = false;
      f.announced = false;
      f.ultUntil = 0;
      f.slots = [{ kind: "pistol" }];
      f.slot = 0;
      f.grapple = null;
    });
  }

  applyServerMatch(msg) {
    if (!msg) return;
    this.matchSync = msg.e || 0;
    if(msg.phase==="hub"&&Number.isFinite(msg.practiceClock))this.practiceOffset=msg.practiceClock-this.time;
    this.matchSyncAt = performance.now();
    this.matchTime = this.matchSync;
    const changed=this.phaseName!==msg.phase;
    if(changed&&this.player){
      this.player.hookIntent=this.player.dashIntent=0;
      this.warning=null;
    }
    this.phaseName = msg.phase || "play";
    this.invite=msg.invite;
    this.proposal=msg.proposal;
    if(msg.phase==="play"||msg.phase==="outro"){
      if(msg.mode==="hill"){
        if(msg.overtime&&!this.overtime)sfx.chime([196,294,392,196,392,587]);
        if(msg.control!==this.control){
          this.hillFlash=this.time+.75;
          if(msg.control==="contested")sfx.chime([196,185,147]);
          else if(msg.control)sfx.chime([330,494,659]);
        }
      }
      if(msg.mode==="ctf")for(const flag of msg.flags||[]){
        const old=this.flags.find(o=>o.team===flag.team);
        if(!old||old.state===flag.state)continue;
        const team=flag.team==="blue"?"red":"blue";
        const scored=msg.ctf[team]>this.ctf?.[team];
        const event=scored?"CAPTURED":flag.state==="home"?"RETURNED":flag.state==="carried"?"STOLEN":"DROPPED";
        sfx.pulse(scored?155:event==="STOLEN"?212:330,.38,.2);
        if(scored)sfx.chime([196,247,294,392,494]);
        else if(event==="STOLEN")sfx.whoosh();
        sfx.chime({CAPTURED:[392,494,587,784,988],STOLEN:[440,659,880],RETURNED:[659,523,659,784],DROPPED:[392,294,196]}[event]);
        const pos=scored?msg.flags.find(o=>o.team===team):flag;
        this.spark(pos.x,pos.y,crews[flag.team],scored?32:16);
        this.flagMessage=flag.team.toUpperCase()+" FLAG "+event;
        this.flagUntil=this.time+1.6;
      }
    }
    if(msg.phase==="ready")this.flagUntil=0;
    this.overtime=msg.overtime;
    if(msg.rush&&!this.rush)sfx.chime([392,523,659,784]);
    this.rush=msg.rush||0;
    this.control=msg.control;
    this.accepted=msg.ready?.includes(this.netId);
    this.readyCount=msg.ready?.length||0;
    forecast(this,msg);
    this.score=msg.score;
    if(this.score)this.shake=0;
    if(changed&&this.score){
      this.input.clear();
      sfx.matchCue("last-bell");
    }
    this.remaining=msg.remaining;
    this.phaseEnd=performance.now()+1000*(msg.remaining||0);
    this.selectedMonster=msg.selected;
    if(msg.phase!=="highlight")this.clip=null;
    else if(msg.highlight)this.clip=startReplay(this,msg.highlight);
    if(msg.treasure&&!this.treasure)sfx.chime([494,740,988]);
    this.treasure=msg.treasure;
    this.frozen=["ready","score","highlight","freeze","reveal","versus","triumph","outro"].includes(msg.phase);
    this.chase=msg.phase==="chase";
    this.monsterSpeed=msg.speed;
    this.supplies=msg.supplies;
    if(changed){
      this.watching=null;this.huntFx={};
      if(msg.phase==="triumph"){sfx.pulse(74,1.5,.4);sfx.chime([294,220,147,73])}
    }
    this.doubloons=msg.doubloons||[];
    if(msg.phase!=="hub"||changed)this.syncBombs(msg.bombs||[],changed);
    if(changed){
      sfx.phaseSound(msg.phase,msg.remaining);
      if(msg.mode==="monster"&&msg.phase==="chase")this.huntGo=this.time+.8;
      if(msg.phase==="highlight")this.input.clear();
      if(msg.phase!=="play"){this.hitUntil=0}
      if(msg.phase==="ready"){
        this.victory=null;
        this.spawnWait=0;
        this.input.clear();
      }
      if(msg.phase==="outro")this.input.clear();
      if(msg.phase==="ready" || msg.phase==="freeze" || msg.phase==="versus" || msg.phase==="triumph"){
        this.input.clear();
        this.effects=[];this.jumps=[];this.echoes=[];this.floaters=[];this.particles=[];
        this.bullets=[];this.grenades=[];this.hooks=[];this.blasts=[];this.feed=[];
      }
    }
    const place = msg.place || (this.phaseName === "hub" || this.phaseName === "result" ? "hub" : "arena");
    const mode = msg.mode || "dm";
    // Ready snapshots repeat the same immutable map. Keep its scenery cache.
    if(msg.layout?.[7]?.model&&this.model){
      this.layout=msg.layout;
      buildPort(this);
      this.sentStates.length=0;this.camera=null;
    }else if(msg.layout&&(!this.port||!this.layout))this.layout=msg.layout;
    portSync(this,msg.port);
    syncLoading(this,msg);
    this.setScene(place, mode, msg.map);
    this.mode = mode;
    this.vaultOpen=msg.phase==="hub"&&!!msg.vaultOpen;
    if(place==="arena" && mode==="dm" && msg.cargo?.length){
      if(!this.cargo || msg.cargo.some((hp,i)=>hp!==this.cargo[i])){
        if(this.cargo)msg.cargo.forEach((hp,i)=>{
          const b=CARGO[i];
          if(b && this.cargo[i] && !hp){
            const x=b.x+b.w/2,y=b.y+b.h/2;
            sfx.splinter(1-Math.hypot(x-this.player.x,y-this.player.y)/820);
            (this.heroFX??=[]).push({kind:"splinters",x,y,start:this.time});
            if(msg.battle?.coins?.some(([cx,cy,type])=>!type&&Math.hypot(cx-x,cy-y)<3))
              this.floaters.push({x,y:y-18,vy:-32,text:"XP",life:.64,max:.64,color:"#ffda71",size:16});
            this.spark(x,y,"#f7b658",12);
            this.spark(b.x+b.w/2,b.y+b.h/2,"#8f5036",14);
          }
        });
        this.cargo=msg.cargo;
        this.blocks=this.baseBlocks.filter(b=>b.cargo==null||this.cargo[b.cargo]>0);
      }
    }
    this.flags = (msg.flags || []).map((flag) => ({ ...flag }));
    this.result = msg.result || null;
    if(this.result?.rows){
      for(const row of this.result.rows){
        row.skin=this.fighters.find(f=>f.id===row.id)?.skin;
      }
    }
    this.waiting = msg.waiting || 0;
    if (msg.ctf) this.ctf = msg.ctf;
    for (const f of this.fighters) f.bounty = !this.chase && f.id === msg.bounty;
    this.podiumRows = msg.podium || [];
    if (isDeathmatch(mode)) this.items.length=0;
    else if (msg.items) this.applyServerItems(msg.items);
    if (COINS_ON && msg.coins) this.applyServerCoins(msg.coins);
    if (this.player && msg.ult === this.netId && msg.ultLeft > 0 && !this.hasUlt(this.player)) this.giveUlt(this.player);
    if (this.player && msg.ult === this.netId && msg.ultLeft > 0) {
      this.player.ultUntil = this.matchTime + msg.ultLeft;
    }
    if (this.player && (!msg.ult || msg.ult !== this.netId || msg.ultLeft <= 0)) {
      this.player.ultUntil = 0;
    }
  }

  applyServerItems(list) {
    this.items = list || [];
  }

  onReset(msg) {
    this.beginRound();
    if (!this.player) return;
    this.camera=null;
    this.player.x = msg.x;
    this.player.y = msg.y;
    this.player.hp = this.player.maxHp;
    this.player.shield = 0;
    this.player.level = 1;
    this.player.frags = 0;
    this.player.deaths = 0;
    this.player.streak = 0;
    this.player.slots = [{ kind: "pistol" }];
    this.player.slot = 0;
    this.player.ultUntil = 0;
    this.player.down = false;
    this.player.respawn = 0;
    for (const f of this.fighters) {
      if (f.isPlayer) continue;
      f.level = 1;
      f.frags = 0;
      f.powerups = 0;
      f.deaths = 0;
      f.hp = 100;
    }
  }

  drawEcho(ctx, echo) {
    const fade = Math.max(0, echo.life / echo.max);
    ctx.save();
    ctx.globalAlpha = fade * 0.85;
    ctx.strokeStyle = "#9ad7ff";
    ctx.lineWidth = 4;
    ctx.setLineDash([8, 7]);
    ctx.beginPath();
    ctx.moveTo(echo.x, echo.y);
    ctx.lineTo(echo.tx, echo.ty);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
    ctx.save();
    ctx.globalAlpha = fade * 0.55;
    drawCharacter(ctx, {
      x: echo.x,
      y: echo.y,
      angle: echo.angle,
      look: echo.look,
      name: "",
      hp: 100,
      maxHp: 100,
      respawn: 0,
      moving: false,
    }, this.time,null,this.combatZoom);
    ctx.restore();
    const ring = (1 - fade) * 46 + 12;
    ctx.save();
    ctx.globalAlpha = fade;
    ctx.strokeStyle = "#fffaf0";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(echo.tx, echo.ty, ring, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = "#9ad7ff";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(echo.x, echo.y, ring * 0.65, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  continueToHub() {
    if (!this.victory || (!this.victory.report&&this.time-this.victory.started<1.6)) return;
    this.victory = null;
    this.partyUntil = this.time + 25;
    this.input.clear();
    sfx.matchCue(null);
    this.net?.send({t:"continue"});
  }

  drawTitle(ctx) {
    seaMenu(ctx,this.cssW,this.cssH,this.calm?0:this.time);
  }

  promptText() {
    const f = this.player;
    if (!f || f.respawn > 0 || this.chatOpen) return "";
    if (this.place === "hub") {
      if (this.phaseName === "result") return "";
      const button = nearbyMap(f);
      if(atArcade(f,this.grounded))return this.input.touch?"Stats":"E · Rivals";
      if (button && !this.invite && !this.menuOpen && !this.consoleOpen) return button.label;
      return "";
    }
    return "";
  }

  draw() {
    let ctx = this.ctx;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, this.cssW, this.cssH);
    if(this.phase==="play"&&this.phaseName==="highlight"&&this.clip&&this.room&&this.place==="arena"){
      this.input.touch?.render({chat:this.chat,chatOpen:false,frozen:true});
      playOfGame(ctx,this.cssW,this.cssH,this.clip,this.remaining,this.calm);
      return;
    }
    if (this.victory) {
      if(this.victory.report || this.victory.progress)return; // Responsive DOM overlays.
      drawVictory(ctx,this.cssW,this.cssH,this.victory.result,this.netId,this.time-this.victory.started,this.calm);
      return;
    }
    if (this.phase === "title") {
      this.drawTitle(ctx);
      return;
    }
    ctx.fillStyle = "#16324a";
    ctx.fillRect(0, 0, this.cssW, this.cssH);

    const view = this.view();
    ctx.save();
    ctx.translate(this.cssW / 2, this.cssH / 2);

    ctx.scale(view.scale, view.scale*this.pitchScale);
    ctx.translate(-view.camX, -view.camY);
    const dm=this.place==="arena"&&this.mode==="dm";
    const trial=this.port?.stage===1;
    const pitMatch=this.place==="arena"&&this.mode==="pit";
    const hallMatch=this.place==="arena"&&this.mode==="dm2";
    const indoor=trial||pitMatch||hallMatch;
    const deathmatch=this.place==="arena"&&this.mode==="deck";
    const rearShift=deathmatch?matchDeck.rearShift:0;
    const inset = this.port||indoor?0:dm?WALL:this.place === "arena" && !wideDeck(this.mode) ? INNER_X : 0;
    this.bank=inset;
    this.sky=voyage(this);
    const width = this.room.width - inset*2;
    const height = this.room.height;
    const halfW = this.cssW / (2*view.scale);
    const halfH = this.cssH / (2*view.scale*this.pitchScale);
    const left = view.camX-halfW, top = view.camY-halfH;
    const combatView={...view,halfW,halfH:halfH+(this.model?.pad??0)};
    prepareBattle(this,combatView);
    this.blood?.begin(this,left,top-(this.model?.pad??0),2*halfW,2*combatView.halfH);
    ctx.save();
    // The projected world, HUD and all input use this single view rectangle.
    this.deckLamps=null;
    this.v2=dm&&!!this.renderWorld?.(ctx,left,top,2*halfW,2*halfH);
    if(this.grounded){
      this.renderWorld(ctx,left,top,2*halfW,2*halfH);
    }else if(pitMatch)this.drawPit(ctx,left,top,2*halfW,2*halfH);
    else if(hallMatch)drawHall(ctx,this,left,top,2*halfW,2*halfH);
    else if(this.room.temple){
      if(!this.v2)outerHall(ctx,this.room,left,top,2*halfW,2*halfH);
    }
    else if (!this.port && ((dm&&(left<560||left+halfW*2>2290||top<DM_EDGE||top+halfH*2>height-DM_EDGE)) || left < inset || top < 0 || view.camX+halfW > inset+width || view.camY+halfH > height)) {
      drawOffshore(ctx,left,top,halfW*2,halfH*2,this.calm ? 0 : this.time,this);
      tideSky(ctx,this.sky,left,top,halfW*2,halfH*2);
      seaSpray(ctx,this,left,top,halfW*2,halfH*2);
      if(dm){
        const time=this.calm?0:this.time;
        seaBeast(ctx,time,this.sky,this.detail,left,top,halfW*2,halfH*2);
        wake(ctx,time);
      }
      else{
        if(inset)hull(ctx,this.calm?0:this.time);
        ctx.beginPath();ctx.rect(inset,0,width,height);
        ctx.clip();
      }
    }
    if(!indoor&&!this.port&&!this.v2&&!this.grounded){
      const world=!dm&&this.renderWorld?.(ctx,left,top,2*halfW,2*halfH);
      if(!world)ctx.drawImage(this.room,dm?DM_X:0,0);
    }
    if(dm){
      const world={left,top,right:left+2*halfW,bottom:top+2*halfH},t=this.calm?0:this.time;
      if(!this.room.temple){
        shipRig(ctx,t,this.sky,world);
        deckDisplays(ctx,t,world);
      }
      ctx.clip(hullPath);
    }
    if(this.port)portArt(ctx,this,left,top,left+2*halfW,top+2*halfH);
    else if(!indoor&&!this.grounded&&!wideDeck(this.mode)){
      ctx.save();
      if(dm){shipAxes(ctx);ctx.translate(0,DM_PAD)}
      if(!this.room.temple)drawRoomLife(ctx,dm&&this.calm?0:this.time,false,!dm);
      ctx.restore();
      if(dm)for(const box of CARGO)drawCargo(ctx,box,this.cargo?.[box.cargo]??90,this.room.temple?.cargo,this.v2);
    }

    if(!indoor&&!this.model)lightDeck(ctx,this,left,top,halfW*2,halfH*2);
    if(!this.model)floorFX(ctx,this,drawCharacter);
    if(!deathmatch&&!indoor&&!this.port&&!this.room.temple)drawBeachLife(ctx, {
      grounded:this.grounded,detail:this.detail,left,right:left+2*halfW,top,bottom:top+2*halfH,
      sky:this.sky,
      time: this.time,
      place: this.place,
      alarm: false,
      danger:this.chase||["versus","triumph","outro"].includes(this.phaseName),
      calm: this.calm,
      player: this.player,

      flags: this.flags, mode:this.mode, control:this.control,
      tint:this.control==="contested"?"#ff633b":this.fighters.find(f=>f.id===this.control)?.look.body||"#ffd062",
      rush:this.rush,
      pulse:Math.max(0,((this.hillFlash||0)-this.time)/.75),
      beams: this.laserBeams(),
      waiting: this.waiting,
      touch: !!this.input.touch,
    });

    if(!indoor&&!this.port)tideWater(ctx,this);
    if(!deathmatch&&!indoor&&!this.port)harbour(ctx,this,this.calm?0:this.time);
    if(this.chase||this.phaseName==="triumph")huntWorld(ctx,this);
    if(this.place==="arena"&&this.mode==="ctf")vaultFoam(ctx,this.calm?0:this.time);
    if (!this.online&&this.place !== "hub" && !this.chase && !this.frozen) {
      if(!indoor&&!this.port)for (const pack of this.packs) drawPack(ctx, pack, this.time);
    }
    for(const coin of this.doubloons||[])drawDoubloon(ctx,coin,this.calm?0:this.time);
    if(this.treasure)treasureArt(ctx,this.treasure,this.calm?0:this.time);
    for (const coin of this.coins) drawCoin(ctx, coin, this.time);
    for (const item of this.items){
      if(Math.abs(item.x-view.camX)<halfW+96&&Math.abs(item.y-view.camY)<halfH+96)
        drawPickup(ctx,item,this.calm?0:this.time,this.player?.level||1);
    }
    ctx.restore();
    ctx.save();ctx.translate(view.camX-halfW,view.camY-halfH);ctx.scale(1/view.scale,1/(view.scale*this.pitchScale));
    if(!this.model)atmosphere(ctx,this);
    ctx.restore();
    if(this.model){
      this.model.debug(ctx);
      ctx=this.model.start(ctx);
      floorFX(ctx,this,drawCharacter);
    }else stormDeck(ctx,this.weather);
    if(this.port)portObjects(ctx,this,view,halfW,halfH);
    if (this.place === "hub" && this.time < this.partyUntil) lobbyParty(ctx,this.time,this.calm);
    this.drawRopes(ctx);
    const me=this.player;
    for(const p of this.particles){
      if(Math.abs(p.x-view.camX)<halfW+32&&Math.abs(p.y-view.camY)<combatView.halfH+32)drawParticle(ctx,p);
    }
    // A direct match may be the first time any hero rig has been requested.
    // Warm up the map under the loading screen until the roster is ready.
    const actors = this.loading&&!this.loading.heroes?[]:this.fighters.filter((f) => f.respawn <= 0&&(f.isPlayer||!f.hero?.hidden))
      .sort((a, b) => Number(!!b.monster) - Number(!!a.monster) || a.y - b.y);
    const plates=this.phase==="play"&&(this.place==="hub"||this.port&&!this.port.locked)?this.captainHUD.begin(this):null;
    battleArt(ctx,this,combatView,plates);
    for (const echo of this.echoes) this.drawEcho(ctx, echo);
    if(this.ripples?.length){
      this.ripples=this.ripples.filter(r=>r.end>this.time);
      for(const r of this.ripples){
        const k=(r.end-this.time)/.43;
        ctx.save();ctx.globalAlpha=k;ctx.strokeStyle=r.color;ctx.lineWidth=6*k;
        ctx.beginPath();ctx.arc(r.x,r.y,18+61*(1-k*k),0,Math.PI*2);ctx.stroke();ctx.restore();
      }
    }
    for (const blast of this.blasts) shockwave(ctx,blast);
    for(const g of this.bombs){
      ctx.save();
      ctx.translate(g.offsetX||0,g.offsetY||0);
      bombArt(ctx,g);
      ctx.restore();
    }
    if(this.model){
      ctx=this.model.finish(ctx);
      this.model.drawMonsters?.(ctx);
    }
    this.vfxLab?.draw(ctx,view);
    for (const f of actors) {
      if(!this.port?.locked&&!f.monster&&(Math.abs(f.x-view.camX)>halfW+180||Math.abs(f.y-(this.model?.height(f.x,f.y)??0)-view.camY)>halfH+180))continue;
      const cover=this.grounded&&this.maskKraken?.(ctx,f);
      ctx.save();
      this.model?.projectActor(ctx,f);
      if(this.port?.stage&&!this.port.ships.find(a=>a.id===f.id)?.alive||this.port?.locked&&liftPirate(ctx,this,f)){ctx.restore();continue}
      if(f.look.key==="rogue")travelOffset(ctx,f,this.time);
      const brake=f.legendBrake;
      if(brake){
        const k=brakeWeight(brake,this.time);
        if(k)ctx.translate(brake.x*k,brake.y*k);
        else f.legendBrake=null;
      }
      if(f.leap)ctx.translate(f.leap.x-f.x,f.leap.y-f.y);
      f.quietFX=this.calm;
      f.harborLight=this.port?.phase==="islands"?watchMark(ctx,this,f):null;
      f.matterLight=this.port?.locked&&f.riftLight||matterLight(this,f);
      if(this.v2&&this.detail>0)stairShadow(ctx,f,this.calm?0:this.time);
      if(hallMatch)hallFire(ctx,f,this,true);
      else if(this.grounded||dm)fireCast(ctx,f,this.calm?0:this.time,true,dm,1284,304+rearShift);
      lift(ctx,f);
      motion(ctx,f,this.calm?0:this.time);
      if(this.place==="arena"&&this.mode==="ctf"&&f.team){
        ctx.strokeStyle=crews[f.team];
        ctx.lineWidth=4;ctx.beginPath();ctx.ellipse(f.x,f.y+10,29,18,0,0,Math.PI*2);ctx.stroke();
        if(f.tide>0)tideMark(ctx,f,this.calm?0:this.time);
        const carried=this.flags.find(flag=>flag.carrier===f.id);
        if(carried)banner(ctx,{team:carried.team,x:f.x,y:f.y},this.calm?0:this.time,true);
      }
      if(this.mode==="dm"&&this.phaseName==="play"&&this.place==="arena"){
        pirateWake(ctx,f,this.calm?0:this.time,this.player?.nemeses?.includes(f.id));
      }
      if (f.bounty) drawOrbits(ctx,f,this.place==="hub"?this.time:this.matchTime,this.calm);
      if(f.monster)drawBoss(ctx,this,f);
      else {
        f.loungeShadow=this.grounded;
        prepareActorLight(this,f);
        carryTreasure(f,this.model?null:this.port,this.time,this.calm);
        f.unarmed= ["versus","triumph","outro"].includes(this.phaseName) || f.wall>0 || f.gold;
        const cushion=this.place==="hub"&&deckSeats[f.seat];
        if(cushion){
          ctx.translate(cushion.x-f.x,cushion.y-f.y+9);
          ctx.translate(f.x,f.y);ctx.scale(1,.87);ctx.translate(-f.x,-f.y);
          drawCharacter(ctx,{...f,angle:cushion.angle,visualAim:cushion.angle,
            viewIndex:cushion.angle*4/Math.PI,turnLean:0,walkX:0,walkY:0,
            moving:false,gait:0,runWeight:0,unarmed:true},this.time,this.sky,this.combatZoom,plates,f);
        }else drawCharacter(ctx,f,this.time,crewLighting(this,f),this.combatZoom,plates);
        if(this.port&&!f.hero?.hidden)backpack(ctx,this,f);
        if(this.port?.phase==="prize"&&this.port.champion===f.id)championAura(ctx,this,f,true);
        if(hallMatch)hallFire(ctx,f,this,false);
        else if(this.grounded||dm)fireCast(ctx,f,this.calm?0:this.time,false,dm,1284,304+rearShift);
        if(f.wall)barrier(ctx,f,this.time,this.calm);
      }
      ctx.restore();
      if(cover)cover();
      if(trial&&!this.port.locked)this.trialScene?.cover(ctx,f);
      if(!this.model&&this.port?.phase==="islands")this.forestCover?.(ctx,f);
    }


    if(this.model){
      this.model.front(ctx);
      ctx=this.model.start(ctx);
    }else this.blood?.front(ctx);
    weaponArt(ctx,this);
    if(this.phaseName==="hub"&&me){
      const vault=byVault(me);
      const spot=vault?{x:vaultX,y:vaultY+105}:deckSeats[me.seat??freeSeat(me,this.fighters)];
      if(spot){
        ctx.save();ctx.translate(spot.x,spot.y+45);
        ctx.fillStyle="#101322ee";ctx.strokeStyle="#dba85a";ctx.lineWidth=1.5;
        ctx.beginPath();ctx.roundRect(-45,-13,90,26,10);ctx.fill();ctx.stroke();
        ctx.textAlign="center";ctx.font="bold 14px Georgia";ctx.fillStyle="#fff0bd";
        const label=vault?(this.vaultOpen?"F   Close":"F   Open"):(me.seat!=null?"F   Stand":"F   Sit");
        ctx.fillText(label,0,5);ctx.restore();
      }
    }
    effects(this,ctx);
    signals(ctx,this);
    if (this.phase === "lobby") {
      drawCharacter(ctx, {
        x: 210 + Math.sin(this.time * 0.8) * 26,
        y: 590,
        angle: Math.sin(this.time * 0.6) * 0.9,
        moving: true,
        look: LOOKS.rook,
        name: "",
        hp: 100,
        maxHp: 100,
        isPlayer: true,
        recoil: 0,
        hitFlash: 0,
        invuln: 0,
        respawn: 0,
      }, this.time);
      drawCharacter(ctx, {
        x: 1060,
        y: 210 + Math.cos(this.time * 0.7) * 20,
        angle: Math.PI + Math.sin(this.time * 0.5) * 0.5,
        moving: true,
        look: LOOKS.brine,
        name: "",
        hp: 100,
        maxHp: 100,
        isPlayer: false,
        recoil: 0,
        hitFlash: 0,
        invuln: 0,
        respawn: 0,
      }, this.time);
    }

    for (const b of this.bullets) {
      if(Math.abs(b.x-view.camX)>halfW+130||Math.abs(b.y-view.camY)>halfH+130)continue;
      if(b.weapon==="blade"||b.weapon==="arc")drawEnergy(ctx,b);
      else drawBullet(ctx,b);
    }
    if(this.jumps?.length)this.jumps=drawJumps(ctx,this.jumps,this.time);
    for (const g of this.grenades) drawBullet(ctx, g);
    for (const fl of this.floaters) drawFloater(ctx, fl);
    if(!this.port?.locked&&(this.port||this.campaignText))battleText(ctx,this,!plates);
    if(this.port&&this.collisionOverlay&&!this.input.keys.has("KeyM")){
      this.collisionOverlay(ctx,this.layout[7],this.port.stage,false,this.player,this.port.phase==="gate");
    }
    if(this.model)ctx=this.model.finish(ctx);
    ctx.restore();
    if(this.score){
      this.input.touch?.render({chat:this.chat,chatOpen:false,frozen:true});
      finalScore(ctx,this);return;
    }
    finishFrame(ctx,this);
    plates?.render(ctx,this.time,plateExtras);
    warning(ctx,this);

    if (this.phase !== "play" || !this.player) {
      ctx.save();
      ctx.globalAlpha = 0.18;
      ctx.globalCompositeOperation = "multiply";
      ctx.fillStyle = "#c8b48a";
      ctx.fillRect(0, 0, this.cssW, this.cssH);
      ctx.restore();
      return;
    }

    portalSign(ctx,this,view);
    const rows = [...this.fighters]
      .sort((a,b)=>(this.port||this.mode==="hill"?b.objective-a.objective:0)||b.frags-a.frags||a.deaths-b.deaths)
      .map((f) => ({
        id:f.id, rating:f.rating, look:f.look,skin:f.skin, monster:f.monster,x:f.x,y:f.y,eaten:f.eaten,
        name: f.name, team:f.team, objective:f.objective||0,hero:f.hero,hp:f.hp,
        frags: f.frags,
        deaths: f.deaths,
        bounties: f.bounties,
        powerups: f.powerups,level:f.level,xp:f.hero?.xp??0,
        bounty: f.bounty,
        isPlayer: f.isPlayer,
        color: f.look.body,
      }));

    const {mouse,touch} = this.input;
    const feet={x:(this.player.x-view.camX)*view.scale+this.cssW/2,
      y:(this.player.y-(this.model?.height(this.player.x,this.player.y)??0)-view.camY)*view.scale*this.pitchScale+this.cssH/2,radius:36*view.scale*this.pitchScale};
    const hud = {feet,uiScale:this.uiScale,calm:this.calm,chart:this.input.keys.has("KeyM")&&!this.chatOpen&&!this.port?.locked&&!this.port?.stage,port:this.port,layout:this.layout,
      collisionOverlay:this.collisionOverlay,
      harborHint:this.harborHint,
      selected:this.selectedMonster, touch: !!touch, remaining:this.remaining, chase:this.chase,  frozen:this.frozen, linked:!this.linkLost,
      fight:(!this.port&&this.phaseName==="play"&&this.matchTime<.85)||(this.chase&&this.mode==="monster"&&this.time<this.huntGo),
      rush:this.rush,point:this.time-this.pointAt<.42,
      lounge: this.place === "hub",
      interacting:this.place==="hub"&&!!(atArcade(this.player,this.grounded)||nearbyMap(this.player)),
      player: this.player,
      showCoins: COINS_ON,

      surf: this.player.surf || 0,
      prompt: !touch&&this.prompt===HUB_MAPS[0].label?"":this.prompt,
      chest:this.treasure,
      hit:this.hitUntil>this.time,finisher:this.finisher,
      flagMessage:this.time<this.flagUntil?this.flagMessage:"",overtime:this.overtime,
      ctf: this.ctf, mode:this.mode, flags:this.flags, control:this.control,
      feed: this.feed,
      rows,
      time: this.time,
      vignette: this.vignette,
      healFlash: this.healFlash,
      hintStrong: this.playTime < 7,
      banner: this.linkLost ? "Disconnected" : !this.chase && this.player.respawn > 0 ? "Knocked out" : "",
      bannerSub: this.linkLost ? "Room connection lost" : !this.chase && this.player.respawn > 0 ? `Back in ${this.player.respawn.toFixed(1)} s` : "",
      musicMuted: !!sfx.musicMuted,
      musicVolume: sfx.musicVolume ?? 0.4,
      crosshair: { x: mouse.cssX, y: mouse.cssY },nativeSight:this.nativeSight,
      roomCode: "",
      shareLink: this.shareLink,
      chat: this.chat,
      chatOpen: this.chatOpen,
      calm: this.calm,
      phase: this.phaseName,
      matchLeft: this.matchLeft(),
      board: touch?.board || this.input.keys.has("Tab") || this.phaseName === "podium",
      slots: (this.online?[]:this.player.slots || []).map((slot, index) => ({
        kind:slot.kind, key: index + 1,
        label: SLOT_CODES[index]?.slice(-1),
        name: KIND[slot.kind]?.name || slot.kind,
        skip: slot.kind === "empty",
        detail: slot.kind === "ultimate"
          ? `${Math.max(0, Math.ceil((this.player.ultUntil || 0) - this.matchTime))}s`
          : slot.kind === "fire"
            ? (this.player.fireReload > this.matchTime ? "reloading" : String(this.player.fireMag ?? FIRE_MAG))
            : slot.ammo != null ? String(slot.ammo) : KIND[slot.kind]?.detail || "",
      })).filter((slot) => !slot.skip),
      slot: this.player.slot || 0,
      podium: this.podiumRows,
    };
    if(this.loading){
      hud.loading=loadingFrame(this);
      arenaHud(ctx,hud,this.cssW,this.cssH);
      return;
    }
    if(this.model?.overview){this.model.showOverview(ctx);return}
    if(this.port?.locked){
      arenaHud(ctx,hud,this.cssW,this.cssH);
      return;
    }
    if(["last","sudden"].includes(this.port?.phase)&&this.player.down)hud.banner=hud.bannerSub="";
    if(this.chase)huntHud(ctx,this);
    if (!touch) {
      drawHud(ctx,hud,this.cssW,this.cssH);
      arenaHud(ctx,hud,this.cssW,this.cssH);
      return;
    }
    touch.render(hud);
    arenaHud(ctx,hud,this.cssW,this.cssH);
    // Keep world rendering and device pixel ratio identical. Scale only the HUD.
    const scale = Math.min(1,this.cssH/600,this.cssW/620);
    const distance = Math.min(95,this.cssH*.19);
    const {x,y}=feet;
    hud.crosshair = this.player.respawn > 0 ? null : {
      x:(x+Math.cos(this.player.angle)*distance)/scale,
      y:(y+Math.sin(this.player.angle)*distance)/scale,
    };
    hud.scale=scale;
    hud.slots = [];
    hud.prompt = "";
    hud.feed = hud.chase?[]:hud.feed.slice(0,1);
    hud.chat = this.chatOpen ? hud.chat : hud.chat.slice(-2);
    ctx.save();
    ctx.scale(scale,scale);
    drawHud(ctx,hud,this.cssW/scale,this.cssH/scale);
    ctx.restore();
  }
}
