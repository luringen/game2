import {movement} from "./movement.js";

// Python and the browser read the same JSON. Slot = [power by rank, cooldown in seconds, reach].
// Power is per projectile, slash or tick.
export const combat = {
  "variants":{"amora":"jarl"},
  "gates":{"a":[1,6,7,10],"s":[1,6,7,10],"q":[2,6,7,10],"e":[3,6,7,10],"r":[5,9,13]},
  "shiftLevel":4,
  "unlockLevels":{"rogue":{"e":2,"r":3,"q":4,"move":5}},
  "shiftCooldown":15,
  "groundHook":600,
  "eclipseStep":{"hops":2,"dodgeLengths":1.2,"delay":0.04,"gap":0.18},
  "surf":{"duration":0.58},
  "respawnBoost":{"speed":1.4,"duration":3},
  "start":{"a":1,"s":1,"q":0,"e":0,"r":0},
  "order":{"monk":"eqsar","siren":"eqrs","shadowgem":"eqrs","jarl":"qers","wick":"eqrs","rift":"esqr","rogue":"erqs","king":"qesr","ember":"eqrs"},
  "tempo":{"grace":1.25,"pressure":0.32,"recharge":0.075,"overflow":0.46,"focusWindow":1.25,
    "focusScale":0.58,"arena":1.15,"recovery":{"a":0.14,"s":0.38,"q":0.31,"e":0.30,"r":0.40},
    "dodge":4,"chainWindow":3,"stormflight":2,"gold":1.05,
    "exitSpeed":0.8,"exitSlow":1.5,"shockSlow":0.75,"potion":30,"potionDelay":20,"buffer":0.24},
  "profiles":{
    "siren":{"primary":false,"speed":1,"fixedDamage":true,"monster":{}},
    "shadowgem":{"primary":false,"speed":1,"fixedDamage":true,"monster":{}},
    "jarl":{"primary":false,"speed":1,"fixedDamage":true,"monster":{}},
    "monk":{"primary":true,"speed":1.05,"fixedDamage":true,"monster":{}},
    "rift":{"primary":false,"speed":1.05,"fixedDamage":true,"monster":{}},
    "wick":{"primary":false,"speed":1.02,"fixedDamage":true,"monster":{}},
    "ember":{"primary":false,"speed":1,"fixedDamage":true,"monster":{}},
    "king":{"primary":false,"speed":1,"fixedDamage":true,"monster":{}},
    "rogue":{"primary":false,"speed":1.04,"fixedUltimate":true,"player":{"q":0.4,"e":0,"r":1},"monster":{},"boss":1.14,
      "chain":["s","r",7,"Death mark"]}
  },
  "shots":{"burst":[820,8],"precision":[1220,5],"tempest":[10,6],
    "scatter":[1050,9],"hook":[1034,10],"gale":[820,53],"bolt":[1440,7],"phantom":[1510,10]},
  "control":{"maxStun":1.5,"gale":1.5,"thunder":0.48,"reel":0.55,"hook":0.55,"wallStun":0.75,"breath":1.5,"vortex":1.2,"vortexRadius":225,"pull":0.3,
    "rush":0.36,"slam":0.58,"jump":0.42,"repulse":0.52,"repulseRange":260,"repulseWall":1.5,"knockback":300},
  "homing":["wick","ember"],
  "hammerArc":160,"shipbreaker":{"innerRadius":140,"outerDamage":40},
  "fangCombo":{"damage":3,"reach":112,"wind":0.15,"interval":0.30,"finishWind":0.30,"period":0.90,"hits":3},
  "monk":{"barrage":3,"punches":12,"punchStun":1,"meditation":3,"heal":0.60,"reduction":0.80,
    "kickTime":0.45,"kickRadius":156,"kickStun":1.5,"slamTime":0.28,"slamRadius":80,"slamStun":0.7,
    "summon":0.30,"flight":0.35,"spiritCount":3,"spiritInterval":0.6,"spiritDuration":10,"rollTime":0.43,
    "flipAir":0.45,"flipRebound":48},
  "beamInterval":0.2,"echoPower":0.5,"flashRange":550,"boltWind":0.075,"meteorBonus":5,
  "shade":{"duration":1.24,"volleys":[0.22,0.4,0.96],"spacing":32,"speed":1950,"recoil":22},
  "undertow":{"step":90,"interval":0.075,"width":200},
  "phantom":{"cloneLife":20,"cleaveReach":200,"cleaveExtra":2},
  "farm":{"bounceReach":280,"rangedTargets":3,"lastScale":0.5},
  "kits":{
    "siren":{"hp":118,"a":[[0,0,0,0],[0,0,0,0],0],"s":[[40,40,40,40],[2,2,2,2],1035],
      "q":[[31,31,31,31],[5.5,5.5,5.5,5.5],740],"e":[[5,5,5,5],[7,7,7,7],645],"r":[[24,24,24],[32,32,32],680],"move":[[0,0,0,0],[15,15,15,15],800]},
    "shadowgem":{"hp":118,"a":[[0,0,0,0],[0,0,0,0],0],"s":[[40,40,40,40],[2,2,2,2],1035],
      "q":[[31,31,31,31],[5.5,5.5,5.5,5.5],835],"e":[[5,5,5,5],[10,10,10,10],662],"r":[[18,18,18],[33,33,33],760],"move":[[0,0,0,0],[15,15,15,15],null]},
    "jarl":{"hp":118,"a":[[0,0,0,0],[0,0,0,0],0],"s":[[40,40,40,40],[2,2,2,2],1035],
      "q":[[5,5,5,5],[7,6.7,6.4,6.1],710],"e":[[25,25,25,25],[6,5.7,5.4,5.1],670],"r":[[10,10,10],[34,31,28],960]},
    "wick":{"hp":118,"a":[[0,0,0,0],[0,0,0,0],0],"s":[[40,40,40,40],[2,2,2,2],1035],
      "q":[[25,25,25,25],[7,6.6,6.2,5.8],920],"e":[[0,0,0,0],[9,8.5,8,7.5],968.5],"r":[[25,25,25],[32,29,26],800]},
    "monk":{"hp":118,"a":[[40,40,40,40],[2,2,2,2],1035],"s":[[0,0,0,0],[20,19,18,17],0],
      "q":[[8,8,8,8],[14,13,12,11],64],"e":[[40,40,40,40],[11,10.5,10,9.5],675],"r":[[2,2,2],[45,42,39],240],"move":[[8],[9],630]},
    "rift":{"hp":118,"a":[[0,0,0,0],[0,0,0,0],0],"s":[[40,40,40,40],[2,2,2,2],1035],
      "q":[[25,25,25,25],[7.5,7,6.5,6],160],"e":[[10,10,10,10],[8,7.6,7.2,6.8],675],"r":[[65,65,65],[24,22,20],280],"move":[[10],[15],630]},
    "rogue":{"hp":118,"a":[[0,0,0,0],[0,0,0,0],0],"s":[[40,40,40,40],[2,2,2,2],990],
      "q":[[16,17,18,19],[8,7.6,7.2,6.8],170],"e":[[0,0,0,0],[14,13,12,11],0],"r":[[25,25,25],[8,7.5,7],570]},
    "king":{"hp":118,"a":[[0,0,0,0],[0,0,0,0],0],"s":[[40,40,40,40],[2,2,2,2],1035],
      "q":[[25,25,25,25],[6,5.5,5,4.5],1080],"e":[[0,0,0,0],[10,9.5,9,8.5],720],"r":[[35,35,35],[34,31,28],1600]},
    "ember":{"hp":118,"a":[[0,0,0,0],[0,0,0,0],0],"s":[[40,40,40,40],[2,2,2,2],1035],
      "q":[[25,25,25,25],[5.5,5.2,4.9,4.6],670],"e":[[5,5,5,5],[9,8.6,8.2,7.8],350],"r":[[10,10,10],[30,27,24],960]}
  }
};

// Keep the full ability reach tied to the same Space distance as combat.py.
combat.kits.shadowgem.move[2]=movement.bot.dodge*movement.player.dodgeTime*
  combat.eclipseStep.dodgeLengths*combat.eclipseStep.hops;

// Gameplay tables are shared by reference. Events and art keep the actor ID.
for(const [hero,base] of Object.entries(combat.variants)){
  for(const table of [combat.profiles,combat.kits,combat.order])table[hero]=table[base];
}
export const stormMage=key=>(combat.variants[key]??key)==="jarl";
export const unlockLevel=(key,slot)=>combat.unlockLevels[key]?.[slot]??
  (slot==="move"?combat.shiftLevel:combat.gates[slot][0]);
