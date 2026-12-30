import {sfx} from "./audio.js";

// One recognizable excerpt per action. Gains account for differences in the
// attacks of the original clips. Skip quiet lead-ins on a few longer effects.
const shots={
  jarl:["thunderpiercer",.75], wick:["crescent-lance",.76], ember:[38,.24],
  king:["dreadbeard-shot",.39], amora:["amora-kiss",.53], siren:["siren-tide-lance",.78],
  shadowgem:["shadowgem-arrow",.49], rogue:["rogue-phantom",.53], rift:["shockwave",1.08]
};
const controls={
  jarl:["storm-spiral",.72], amora:["amora-spiral",.56], wick:["hook-cast",.7],
  king:["dreadbeard-shot",.51,.025,.85], ember:["dragon-breath",.55], rift:["groundbreaker",.58,.25],
  shadowgem:["shadowgem-snare",.65], siren:["siren-q",.56,.135],rogue:["rogue-repulse",.44]
};
// One sound per attack, independent of how many targets it hit. Meteors
// and thunder are spatialized at the impact point instead of the caster.
const impacts={
  jarl:["thunderfall",.78],amora:["amora-bloom",.5],ember:["cinderfall-impact",.63],
  rift:["upheaval",.55,.24],shadowgem:["shadowgem-starflight",.59],siren:["siren-e",.74]
};
const ultimates={
  jarl:["storm-beam",.96,.13], amora:["amora-soulmates",.54], ember:["inferna-beam",.78,.33],
  king:["dreadbeard-shot",.53,0,.72], wick:["soul-prison",.72], rift:["shipbreaker",.59,.25],
  rogue:["rogue-ambush",.56], shadowgem:["shadowgem-meteor-rain",.67], siren:["siren-r",.76,.22]
};

// "r" in a regular cast is a mouse attack. Each specialist announces their
// ultimate separately. Listen to the start, never its ticks or clone echoes.
function cues(m,key){
  switch(m.kind){
    case "cast":
      if(m.slot==="r")return shots;
      if(key==="wick"&&m.slot==="e"||(key==="jarl"||key==="amora")&&m.slot==="q")return controls;
      break;
    case "riftCast":
      if(m.slot==="s")return shots;
      if(m.slot==="q")return impacts;
      if(m.slot==="e")return controls;
      if(m.slot==="r")return ultimates;
      break;
    case "legend":
      if(m.slot==="r")return ultimates;
      if(m.slot===(key==="siren"?"q":"e"))return controls;
      if(m.slot==="e"||m.slot==="q")return impacts;
      break;
    case "veilFire":if(!m.echo&&m.slot==="s")return shots;break;
    case "veilCast":
      if(m.slot==="r")return ultimates;
      if(m.slot==="q")return controls;
      break;
    case "thunder":case "cinderfall":return impacts;
    case "breath":case "collapse":return controls;
    case "prison":case "beam":case "broadside":return ultimates;
  }
}

export function nearbyCast(g,f,m){
  const me=g.player;
  if(!me||f.isPlayer||f.hero?.hidden||f.respawn>0||me.respawn>0||g.place!=="arena"||
    g.phaseName!=="play"||g.port?.locked||g.port?.phase==="gate"||sfx.ctx?.state!=="running")return;
  const key=m.look??f.look.key,group=cues(m,key),cue=group?.[key];
  if(!cue&&m.kind!=="dodge")return;
  const dx=(m.x??f.x)-me.x,dy=(m.y??f.y)-me.y,d=Math.hypot(dx,dy);
  const now=sfx.ctx.currentTime,pan=.62*dx/Math.max(160,d);
  if(m.kind==="dodge"){
    // Close movement is quieter and never spends the attack budget.
    if(d>=475||now<g.nextNearbyCast||now<g.nextNearbyDodge)return;
    const [clip,gain]=key==="rogue"?["rogue-dash",.48]:key==="jarl"?["slipstream",.74]:[34,1.35];
    sfx.playEffect(clip,gain*(1-(d/475)**2),{pan});
    g.nextNearbyDodge=now+.46;
    return;
  }
  const big=group===ultimates,shot=group===shots;
  const radius=big?1080:shot?840:900;
  if(!(d<radius))return;
  // Keep the fight around the listener audible. Outgoing farm shots fade
  // locally, incoming bolts travel farther and keep their tell.
  const away=shot&&!(dx*Math.cos(m.a)+dy*Math.sin(m.a)<-.75*d);
  if(away&&d>=290)return;
  if(big){
    if(now<g.nextLoudCast||now<f.nextLoudCast)return;
  }else if(shot){
    if(now<g.nextNearbyCast||now<f.nextNearbyCast)return;
  }else if(now<g.nextSpellCast||now<f.nextSpellCast)return;
  const [clip,gain,offset=0,rate=1]=cue;
  if(!sfx.buffers[clip])return;
  const near=away?110:220;
  const u=Math.max(0,(d-near)/((away?290:radius)-near));
  const volume=gain*(away?.77:1)*(1-u*u*(3-2*u));
  if(volume<.025)return;
  sfx.playEffect(clip,volume,{offset,pan,rate,fadeAt:big?.71:shot?.29:.39});

  // Higher-priority tells can follow a shot. Cap overlap across players,
  // suppress repeated volleys and don't let a shot reset a longer lockout.
  g.nextNearbyCast=now+(big?.42:shot?.28:.34);
  g.nextSpellCast=now+(shot?.09:.32);
  g.nextLoudCast=Math.max(g.nextLoudCast||0,now+(big?.48:.09));
  f.nextNearbyCast=now+.52;
  if(!shot)f.nextSpellCast=now+.41;
  if(big)f.nextLoudCast=now+1.2;
}
