// Client-only preview. No simulated actor, damage or input reaches the room.
import {crew} from "./crew.js";
import {combat} from "./combat-rules.js";
import {drawCharacter} from "./draw.js";
import {sirenReady,legendModels,riftReady,riftAuras,ghostWake,fissure,drawFangWaves,fangImpact,bloodWake} from "./rift.js";
import {loadSpellFX} from "./spell-vfx.js";
import {beginLegend,legendFields,legendBolt} from "./legend-effects.js";
import {waterShot} from "./water-magic.js";
import {abyssFields,abyssBolt,abyssImpact} from "./abyss.js";
import {eclipseImpact} from "./eclipse-fang.js";
import {beginReaverCast} from "./warlord.js";

// Tuples mirror legends.PATTERNS. This clock is separate from network time.
const patterns={
  siren:{q:["seal",134,.38],e:["line",76,.27],r:["stars",171,.46,3,.32],move:["dash",0,combat.surf.duration]},
  shadowgem:{q:["line",68,.21],e:["seal",129,.32],r:["seal",205,.42,4,.34],move:["blink",0,0]}
};
const shown=()=>true;
const labels={a:"M1",s:"M2",q:"Q",e:"E",r:"R",move:"Shift",burst:"Stack",target:"Target",slow:"¼×",freeze:"Freeze",step:"+16 ms",legacy:"Original",clear:"Clear"};
function fighter(key,x,y,id){
  return {id,x,y,angle:.12,look:crew[key],gait:0,stride:0,firedAt:-10,walkX:0,walkY:0,level:6,sceneDetail:2};
}
export function attachLab(g){
  const panel=document.createElement("div");
  panel.style.cssText="position:fixed;z-index:10000;top:7%;left:1%;width:210px;padding:12px;background:#04101ef2;color:#f8eac8;border:1px solid #aa8a52;font:14px Georgia;pointer-events:auto";
  panel.hidden=true;
  const select=document.createElement("select"),cost=document.createElement("div");
  for(const key of ["siren","shadowgem","rift"])select.add(new Option(crew[key].name,key));
  panel.append("VFX · ",select,document.createElement("hr"));
  const local={time:1,detail:2,calm:false,netId:"caster",place:"hub",fighters:[],heroFX:[],battle:{zones:[]},legendSpells:[]};
  let f,target,previous=performance.now(),acc=0,frames=0;
  const shots=[],buttons={};
  function clear(){
    local.legendSpells.length=local.heroFX.length=local.battle.zones.length=shots.length=0;
    f=fighter(select.value,-162,-8,"caster");
    if(select.value==="rift")f.skin="eclipse_fang";
    local.fighters=[f];local.time=1;
  }
  clear();
  function cast(slot,offset=0){
    const key=f.look.key,start=local.time;
    const x=-166,y=-32+offset,tx=159,ty=y+42,a=Math.atan2(ty-y,tx-x);
    const reach=Math.hypot(tx-x,ty-y);
    f.x=x;f.y=y;f.angle=a;
    if(slot==="s"||slot==="a"&&key!=="rift"){
      f.fireAngle=a;f.firedAt=start;
      if(key==="rift"){
        f.riftWave={time:start,a};
        beginReaverCast(f,{time:start,slot,a});
      }
      shots.push({x,y,key,a,id:shots.length+1,start,r:11,slot:"r",strong:slot==="s",distance:reach});
      return;
    }
    if(key==="rift"){
      const duration={a:combat.fangCombo.wind,q:.35,e:.5,r:.65,move:.27}[slot];
      const r={q:160,e:130,r:280}[slot];
      const to=slot==="move"||slot==="e";
      beginReaverCast(f,{time:start,slot,a,duration,hammer:slot==="a",claw:slot==="a",swing:0,distance:reach});
      if(to)f.leap={x,y,fromX:x,fromY:y,tx,ty,cast:f.riftCast,duration};
      if(r)shots.push({start,x:to?tx:x,y:to?ty:y,a,r,slot,duration,field:true});
      return;
    }
    const [shape,radius,delay,count=1,gap=0]=patterns[key][slot],point=shape==="seal"||shape==="stars";
    const m={x:point?tx:x,y:point?ty:y,tx,ty,a,shape,id:f.id,look:key,slot,radius,delay,count,gap,reach};
    if(shape==="blink"){
      m.tx=(x+tx)*.5;m.ty=(y+ty)*.5;
      shots.push({...m,start,hop:1,x:m.tx,y:m.ty,tx,ty});
      f.x=m.tx;f.y=m.ty;
    }
    beginLegend(local,f,m);
  }
  const lab=g.vfxLab={local,get actor(){return f},frozen:false,slow:false,legacy:false,
    select(key){select.value=key;clear()},
    run(k){
      if(k==="clear")clear();
      else if(k==="burst")for(const [i,s] of ["q","e","r","a","s"].entries())cast(s,(i-2)*52);
      else if(k==="target")target=target?null:fighter("rift",159,10,"dummy");
      else if(k==="step"){lab.frozen=true;local.time+=.016}
      else if(k==="freeze")lab.frozen=!lab.frozen;
      else if(k==="slow")lab.slow=!lab.slow;
      else if(k==="legacy")lab.legacy=!lab.legacy;
      else cast(k);
      for(const name of ["slow","freeze","legacy","target"])buttons[name].style.color=
        (name==="target"?target:name==="freeze"?lab.frozen:lab[name])?"#52ffdc":"#fff7e2";
    },
    draw(c,view){
      const now=performance.now();
      panel.hidden=!g.player||g.phase!=="play"||g.menuOpen;
      if(panel.hidden)return;
      if(!lab.frozen)local.time+=Math.min(.07,(now-previous)/1000)*(lab.slow?.25:1);
      previous=now;
      const t=local.time;
      local.detail=f.sceneDetail=g.detail;local.battleAt=t;local.battle.zones.length=0;
      local.heroFX.length=0;
      c.save();c.translate(view.camX,view.camY-138);
      if(f.surfAt!=null){
        const u=Math.min(1,(t-f.surfAt)/combat.surf.duration);
        f.x=-166+325*u;f.y=-32+42*u;
      }
      if(f.leap){
        const l=f.leap,u=Math.min(1,(t-l.cast.time)/l.duration);
        f.x=l.x=l.fromX+(l.tx-l.fromX)*u;f.y=l.y=l.fromY+(l.ty-l.fromY)*u;
        if(u>=1){l.cast.contact=l.cast.time+l.duration;f.leap=null}
      }
      const mark=performance.now();
      for(let i=shots.length-1;i>=0;i--){
        const s=shots[i],age=t-s.start;
        if(s.hop){
          if(age<combat.eclipseStep.gap)continue;
          f.x=s.tx;f.y=s.ty;beginLegend(local,f,s);shots.splice(i,1);continue;
        }
        if(s.field){
          const u=age-s.duration;
          if(u<0)local.battle.zones.push([f.id,"rift_"+s.slot,s.x,s.y,s.r,-u]);
          else if(u<.59){
            local.heroFX.push({...s,id:f.id,start:s.start+s.duration,kind:"riftHit"});
            fissure(c,s,u,false);
          }else shots.splice(i,1);
          continue;
        }
        const u=age-s.distance/1100;
        if(u>.42){shots.splice(i,1);continue}
        const d=Math.min(age*1100,s.distance);
        const b={...s,x:s.x+Math.cos(s.a)*d,y:s.y+Math.sin(s.a)*d,n:1};
        if(u>=0){
          if(s.key==="rift"){fangImpact(c,b.x,b.y,b.a,u,false);eclipseImpact(c,b,u,false)}
          else abyssImpact(c,s.key,b,u,false,g.detail);
        }else if(s.key==="rift")drawFangWaves(c,[{...b,slot:"shockwave",source:f}],local,t);
        else if(lab.legacy)(s.key==="siren"?waterShot:legendBolt)(c,b,t,false);
        else abyssBolt(c,b,t,false,g.detail);
      }
      if(f.look.key==="rift"){riftAuras(c,local);ghostWake(c,f,t);bloodWake(c,f,t,false)}
      (lab.legacy?legendFields:abyssFields)(c,local,null,shown);
      lab.lastCost=performance.now()-mark;
      acc+=lab.lastCost;
      if(++frames===30){cost.textContent=(acc/frames).toFixed(2)+" ms · FX submission";frames=acc=0}
      if(target)drawCharacter(c,target,t,null,g.combatZoom);
      drawCharacter(c,f,t,null,g.combatZoom);
      c.restore();
    }};
  for(const [key,text] of Object.entries(labels)){
    const b=buttons[key]=document.createElement("button");
    b.textContent=text;b.type="button";b.onclick=()=>lab.run(key);
    b.style.cssText="background:#122535;color:#fff7e2;font:13px system-ui;border:1px solid #406979;padding:6px;margin:2px;cursor:pointer";
    panel.append(b);
  }
  select.onchange=clear;
  panel.append(cost);document.body.appendChild(panel);
  for(const event of ["pointerdown","mousedown","click"])panel.addEventListener(event,e=>e.stopPropagation());
  lab.ready=Promise.all([sirenReady(),legendModels.shadowgem.ready(),riftReady(),loadSpellFX()]);
}
