import {drawEffects} from "./spell-vfx.js";
import {collectShadows} from "./shadow-fields.js";
import {darkLance} from "./dark-matter.js";

export const isMatter=data=>data[2]==="king"&&data[3]==="r";

// Read the same interpolated snapshots as the other projectiles. Nothing in
// this pass moves a shot, predicts a hit or prolongs its collision window.
export function prepareMatter(g,view,positionShot){
  const t=g.time;
  if(!g.matter||g.matter.room!==g.room||t<g.matter.at)
    g.matter={room:g.room,flights:new Map(),list:[],lights:[]};
  const state=g.matter;
  state.at=t;
  state.shadows=collectShadows(g,view);
  state.list.length=state.lights.length=0;
  if(!g.battle){state.flights.clear();return}
  function add(fx){
    const pad=96+fx.tail;
    if(view&&(Math.abs(fx.x-view.camX)>view.halfW+pad||Math.abs(fx.y-view.camY)>view.halfH+pad))return;
    state.list.push(fx);
    if(!g.calm&&g.detail>0&&fx.fade>.01){
      const power=fx.fade*Math.min(1,fx.size/47);
      state.lights.push({x:fx.x,y:fx.y,vx:Math.cos(fx.a),vy:Math.sin(fx.a),
        weapon:"matter",color:"#24efdb",power,lens:fx.kind===0||fx.kind===2?power:0});
    }
  }

  for(const m of g.heroFX||[]){
    const age=t-m.start;
    if(age<0||age>=.54)continue;
    if(m.matter){
      add({kind:1,x:m.x,y:m.y,a:m.a,age,size:64+20*Math.min(1,age*6),
        r:0,tail:0,fade:(1-age/.54)**1.35,seed:m.start%37});
    }else if(m.kind==="cast"&&m.look==="king"&&m.slot==="r"&&age>=.033&&age<.233){
      const f=g.fighters.find(f=>f.id===m.id);
      const hand=f?.launches?.find(l=>l.id===m.firstShot)?.origin;
      if(hand)add({kind:3,x:hand.x,y:hand.y,a:m.a,age:age-.033,size:36,
        r:0,tail:0,fade:1-(age-.033)/.2,seed:m.start%37});
    }
  }
  for(const data of g.battle.shots||[]){
    if(!isMatter(data))continue;
    const s=positionShot(data,g);
    if(!s)continue;
    const launch=s.source?.launches?.find(l=>l.id===s.id);
    const start=launch?.at??state.flights.get(s.id)?.start??t-.16;
    const age=Math.max(0,t-start);
    const origin=launch?.origin;
    const distance=origin?Math.hypot(s.x-origin.x,s.y-origin.y):Infinity;
    state.flights.set(s.id,{kind:0,x:s.x,y:s.y,a:s.a,r:s.r,owner:s.owner,start,age,at:t,
      tail:Math.min(186,distance,Math.max(0,age-.033)*s.speed),size:30+23*Math.min(1,age*8),
      fade:Math.min(1,age*18),seed:s.id%37});
  }
  for(const [id,fx] of state.flights){
    // A hit event can arrive before the following snapshot removes the shot.
    const impact=g.heroFX?.some(m=>m.matter&&m.id===fx.owner&&m.start>=fx.start&&m.start<=t);
    const elapsed=t-fx.at;
    if(impact||elapsed>=.2){state.flights.delete(id);continue}
    if(!elapsed)add(fx);
    else{
      const k=1-elapsed/.2;
      add({...fx,kind:2,age:fx.age+elapsed,fade:k*k,size:fx.size*k,tail:fx.tail*k});
    }
  }
}

export function matterLight(g,f){
  let light=null,best=.01;
  for(const s of g.matter?.lights||[]){
    const dx=s.x-f.x,dy=s.y-f.y,d=Math.hypot(dx,dy);
    const k=s.power*(1-d/(s.radius||202));
    if(k<=best)continue;
    best=k;
    const rgb=s.weapon==="element"||s.weapon==="matter"?parseInt(s.color.slice(1),16):0;
    light={x:dx/Math.max(25,d),y:dy/Math.max(25,d),
      red:k*(rgb?rgb>>16:203),green:k*(rgb?rgb>>8&255:94),blue:k*(rgb?rgb&255:294)};
  }
  // A sliver of reflected light keeps a black coat legible over the void.
  if(!light&&!g.calm&&g.detail>0)for(const fx of g.matter?.shadows||[]){
    const dx=fx.x-f.x,dy=fx.y-f.y,d=Math.hypot(dx,dy);
    const fade=fx.age<0?Math.min(1,fx.charge*7):Math.max(0,1-fx.age/.48);
    const k=fade*Math.min(1,(fx.r+60-d)/92);
    if(k<=best)continue;
    best=k;
    light={x:dx/Math.max(44,d),y:dy/Math.max(44,d),red:k*117,green:k*124,blue:k*139};
  }
  return light;
}

export function drawMatter(c,g){
  const batch=g.matter.list;
  if(drawEffects(c,batch,g))return;
  // Preserve visibility of live rounds during startup or GL context loss.
  for(const fx of batch)if(fx.kind===0)darkLance(c,fx.x,fx.y,fx.a,g.calm?0:g.time,fx.seed);
}
