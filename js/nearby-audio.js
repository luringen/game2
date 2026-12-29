import {sfx} from "./audio.js";

// One recognizable excerpt per action. Gains account for differences in the
// attacks of the original clips. Skip quiet lead-ins on a few longer effects.
const shots={
  jarl:["thunderpiercer",.18], wick:["crescent-lance",.13], ember:[38,.055],
  king:["dreadbeard-shot",.085], amora:["amora-kiss",.16], siren:["siren-tide-lance",.30,.15],
  shadowgem:["shadowgem-arrow",.20], rogue:["rogue-phantom",.20], rift:["shockwave",.24]
};
const controls={
  jarl:["storm-spiral",.16], amora:["amora-spiral",.14], wick:["hook-cast",.29],
  king:["dreadbeard-shot",.12,.025,.85], ember:["dragon-breath",.15], rift:["groundbreaker",.26,.15],
  shadowgem:["shadowgem-snare",.29], siren:["siren-q",.14,.135]
};
const ultimates={
  jarl:["storm-beam",.17,.13], amora:["amora-soulmates",.17], ember:["inferna-beam",.17,.33],
  king:["dreadbeard-shot",.16,0,.72], wick:["soul-prison",.21], rift:["shipbreaker",.20,.25],
  rogue:["rogue-ambush",.23], shadowgem:["shadowgem-meteor-rain",.31], siren:["siren-r",.16,.22]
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
      if(m.slot==="e")return controls;
      if(m.slot==="r")return ultimates;
      break;
    case "legend":
      if(m.slot==="r")return ultimates;
      if(m.slot===(key==="siren"?"q":"e"))return controls;
      break;
    case "veilFire":if(!m.echo&&m.slot==="s")return shots;break;
    case "veilCast":if(m.slot==="r")return ultimates;break;
    case "breath":case "collapse":return controls;
    case "prison":case "beam":case "broadside":return ultimates;
  }
}

export function nearbyCast(g,f,m){
  const me=g.player;
  if(!me||f.isPlayer||f.hero?.hidden||f.respawn>0||me.respawn>0||g.place!=="arena"||
    g.phaseName!=="play"||g.port?.locked||g.port?.phase==="gate"||sfx.ctx?.state!=="running")return;
  const key=m.look??f.look.key,group=cues(m,key),cue=group?.[key];
  if(!cue)return;
  const big=group===ultimates,shot=group===shots;
  const dx=(m.x??f.x)-me.x,dy=(m.y??f.y)-me.y,d=Math.hypot(dx,dy);
  const radius=big?925:shot?620:730;
  if(!(d<radius))return;
  // Nearby weapon noise is useful. Farther away only keep incoming fire.
  if(shot&&d>155&&!(dx*Math.cos(m.a)+dy*Math.sin(m.a)<-.88*d))return;
  const now=sfx.ctx.currentTime;
  if(now<(big?g.nextLoudCast:g.nextNearbyCast)||now<(big?f.nextLoudCast:f.nextNearbyCast))return;
  const [clip,gain,offset=0,rate=1]=cue;
  if(!sfx.buffers[clip])return;
  const u=Math.max(0,(d-110)/(radius-110));
  const volume=gain*1.52*(1-u*u*(3-2*u));
  const pan=.72*dx/Math.max(145,d);
  sfx.playEffect(clip,volume,{offset,pan,rate,fadeAt:big?.51:shot?.16:.26});

  // At most two short voices at once. An ultimate can cut ahead of a
  // basic shot without opening the floodgates to simultaneous casts.
  g.nextNearbyCast=now+(big?.65:.52);
  g.nextLoudCast=now+(big?.50:.14);
  f.nextNearbyCast=now+.9;
  f.nextLoudCast=now+(big?1.2:.14);
}
