import {ambushFlanks} from "./ambush.js";
import {drawRogue} from "./rift.js";
import {drawEffects} from "./spell-vfx.js";

const BOLT=0,CHARGE=1,IMPACT=2,REPEL=3,SMOKE=4,AMBUSH=5,SHOCK=6;
const visible=(v,x,y)=>!v||Math.abs(x-v.camX)<v.halfW+230&&Math.abs(y-v.camY)<v.halfH+230;
const tau=Math.PI*2;
function hand(f){
  return f.veilPalm||{x:f.x+26*Math.cos(f.angle),y:f.y-20+12*Math.sin(f.angle)};
}

export function prepareVeil(g,view,positionShot){
  const events=g.veils??=[];
  while(events.length&&g.time-events[0].at>.65)events.shift();
  const batch=g.veilBatch??=[];
  batch.length=0;
  function add(veil,x,y,extent,u,a=0,strength=1,seed=0){
    if(u<0||u>=1||!visible(view,x,y))return;
    const clock=g.calm?0:g.time+seed*.307;
    batch.push({veil,x,y,a,extent,u,strength,clock,seed});
    if(!g.calm&&g.detail>0&&veil!==BOLT)g.matter.lights.push({
      x,y,vx:Math.cos(a),vy:Math.sin(a),weapon:"element",color:veil===CHARGE?"#20e8df":"#b17aff",
      radius:extent+95,power:strength*.78*(veil===CHARGE?u:(1-u)**2)
    });
  }
  function wind(f){
    const cue=f.veilCast;
    if(!cue||!visible(view,f.x,f.y))return;
    const age=g.time-cue.at,u=cue.wind?age/cue.wind:1;
    if(u<1){
      const size=cue.slot==="s"?62:cue.slot==="a"?30:44;
      const palm=hand(f);
      add(CHARGE,palm.x,palm.y,size*(.58+.42*u),u,cue.a,.66+u*.44);
    }
    if(cue.slot==="r"&&age>=cue.wind&&age<cue.wind+cue.travel){
      const v=(age-cue.wind)/cue.travel;
      const k=v*v*(3-2*v);
      add(SMOKE,cue.x+(cue.tx-cue.x)*k,cue.y+(cue.ty-cue.y)*k-32,103,v*.7,cue.a-Math.PI/2,.83);
    }
  }
  for(const f of g.fighters)if(f.look.key==="rogue"&&!f.respawn){
    wind(f);
    if(f.double)wind(f.double);
    const copies=ambushFlanks(f,g.time,g.fighters);
    if(copies)for(const d of copies){
      // Leave the densest smoke just behind each advancing silhouette.
      const lag=18+53*d.blur;
      add(SMOKE,d.x-lag*Math.cos(d.angle),d.y-32-lag*Math.sin(d.angle),96,.28+.4*d.fade,d.angle-Math.PI/2,.83*d.opacity);
    }
  }
  for(const s of g.battle.shots){
    if(s[2]!=="rogue")continue;
    const shot=positionShot(s,g);
    if(!shot)continue;
    const {x,y,a,id,slot}=shot;
    const heavy=slot==="phantom";
    add(BOLT,x,y,heavy?164:107,0,a,heavy?1.32:.93,id);
  }
  for(const e of events){
    const age=g.time-e.at;
    switch(e.kind){
      case "veilHit":{
        if(e.slot==="r"){
          add(AMBUSH,e.x,e.y-7,193,age/.425,e.a-.44,e.hit?1.5:.56);
          add(SMOKE,e.x,e.y-12,128,age/.56,0,.56);
        }
        else if(e.slot==="q")add(REPEL,e.x,e.y,203,age/.4,e.a,1.04);
        else add(IMPACT,e.x,e.y,e.slot==="phantom"?121:68,age/.33,e.a,e.slot==="phantom"?1.5:.95);
        break;
      }
      case "veilFire":{
        const p=e.origin||e;
        add(e.slot==="s"?SHOCK:IMPACT,p.x,p.y,e.slot==="s"?91:35,age/.195,e.a,.89);
        break;
      }
      case "veilBlink":
        add(IMPACT,e.tx,e.ty-15,110,age/.34,e.a,1.26);
        add(SMOKE,e.x,e.y-30,102,age/.43,0,.8);
        break;
      case "veilFade":
      case "veilCopy":
        add(SMOKE,e.x,e.y-30,104,age/.51,0,.9);
        break;
    }
  }
}

export function drawVeil(c,g,view){
  const scale=1.22*1.32*(g.combatZoom<1?1.15:1);
  function echo(f,opacity,fade){
    if(opacity<=0||!visible(view,f.x,f.y))return;
    c.save();
    c.globalAlpha*=opacity;
    c.translate(f.x,f.y-32*.32);c.scale(scale,scale);
    f.fade=fade;
    const tip=drawRogue(c,f,g.time,0);
    if(tip)f.veilPalm={x:f.x+scale*tip.x,y:f.y-32*.32+scale*tip.y};
    c.restore();
  }
  for(const f of g.fighters){
    if(f.look.key!=="rogue"||f.respawn)continue;
    const copies=ambushFlanks(f,g.time);
    if(copies)for(const flank of copies)echo(flank,flank.opacity,flank.fade);
    const d=f.double;
    if(!d)continue;
    const amount=Math.max(0,Math.min(1,(g.time-d.born)*6,(d.until-g.time)*4));
    echo(d,(.86+.028*Math.sin(tau*g.time*.63))*amount,.5*(1-amount));
  }
  for(const e of g.veils){
    if(!e.ghost)continue;
    const u=(g.time-e.at)/.35;
    if(u>=0&&u<1)echo(e.ghost,.66*(1-u),.82*u);
  }
  return drawEffects(c,g.veilBatch,g);
}
