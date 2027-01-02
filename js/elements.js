import {legendary} from "./legendary.js";
import {elementArt} from "./elemental.js";
import {twisterLifetime} from "./firestorm.js";

// Frame-local batches. Positions and lifetimes always come from the same
// authoritative events and interpolated shots used by the fallback renderer.
export function collectElements(g,view,positionShot,beamLive,breathDuration){
  const fields=[],rays=[],lances=[],volleys=[],lights=[];
  const now=g.time,elapsed=Math.min(.1,Math.max(0,now-(g.battleAt??now)));
  const visible=(x,y,r)=>!view||Math.abs(x-view.camX)<=view.halfW+r&&Math.abs(y-view.camY)<=view.halfH+r;
  const light=(x,y,color,power,radius)=>{
    if(!g.calm&&g.detail>0&&power>.025)
      lights.push({x,y,color,power,radius,weapon:"element",vx:1,vy:0});
  };
  const lookOf=owner=>legendary(g.fighters.find(f=>f.id===owner)?.skin);
  const last=g.heroFX||[];
  function field(owner,element,x,y,r,age){
    if(!visible(x,y,375))return;
    const fire=element==="cinderfall";
    const look=lookOf(owner);
    const fx=!fire&&elementArt[g.fighters.find(f=>f.id===owner)?.look.key];
    if(fx){
      light(x,y,look?.accent??fx.light,age<0?.12+.47*(1+age)**2:.93*(1-age/.59)**2,185);
      return;
    }
    const seed=(x*.27+y*.31)%6.28;
    const height=age<0&&!fire?182:385;
    fields.push({element,look,x,y,r,age,enemy:owner!==g.netId,a:0,seed,extent:184,
      frame:{x:184,y:height,width:368,height:height+182}});
    const power=age<0?.12+.47*(1+age)**2:1.55*(1-age/.59)**2;
    light(x,y,look?.accent??(fire?"#ff6218":"#3bbaff"),fire?power:power*.54,fire?215:181);
  }
  for(let [owner,slot,x,y,r,left,seed,nextX,nextY] of g.battle.zones||[]){
    if(slot==="twister"){
      const age=Math.max(0,twisterLifetime-left+elapsed);
      // Blend toward the server's 50 ms preview, including curved approaches.
      const u=Math.min(1,elapsed/.05);
      x+=((nextX??x)-x)*u;
      y+=((nextY??y)-y)*u;
      if(age>=twisterLifetime||!visible(x,y,270))continue;
      const look=lookOf(owner);
      fields.push({element:slot,look,x,y,r,age,enemy:owner!==g.netId,a:0,extent:150,
        seed:seed??0,frame:{x:150,y:270,width:300,height:414}});
      light(x,y,look?.accent??"#ff5a0c",Math.min(.63,(twisterLifetime-age)*.53,age*9),r*1.56);
      continue;
    }
    if(slot!=="thunder"&&slot!=="cinderfall")continue;
    if(left<=elapsed&&last.some(m=>m.kind===slot&&m.id===owner&&m.start>=g.battleAt&&
        Math.abs(m.x-x)<1&&Math.abs(m.y-y)<1))continue;
    field(owner,slot,x,y,r,Math.min(-.001,elapsed-left));
  }
  for(const m of last){
    const age=now-m.start;
    if(age<0||age>=.59)continue;
    if(m.kind==="thunder"||m.kind==="cinderfall")field(m.id,m.kind,m.x,m.y,m.r,age);
    else if(age<.345&&(m.kind==="void"||m.kind==="impact"&&m.slot==="buck")&&visible(m.x,m.y,120)){
      const soul=m.kind==="impact";
      if(!soul&&g.fighters.find(f=>f.id===m.id)?.look.key!=="jarl")continue;
      // Seven close-range hits on one target share one burst of fragments.
      if(soul&&fields.some(s=>s.element==="soulHit"&&Math.hypot(s.x-m.x,s.y-m.y)<30))continue;
      const look=lookOf(m.id);
      fields.push({look,element:soul?"soulHit":"boltHit",x:m.x,y:m.y,a:0,age,extent:soul?74:112,seed:m.x%6.28});
      light(m.x,m.y,look?.accent??(soul?"#17fa88":"#53ccff"),.85*(1-age/.345),136);
    }
  }
  for(const f of g.fighters){
    if(f.breath&&f.look.key==="ember"){
      const m=f.breath,age=now-m.start;
      if(age>=breathDuration)f.breath=null;
      else if(age>=0&&m.rays?.length===25&&visible(m.x,m.y,m.r+70)){
        const sign=Math.cos(m.a)<0?-1:1,extent=m.r*.91;
        const look=legendary(f.skin);
        fields.push({element:"breath",look,x:m.x,y:m.y,a:m.a,age,sign,r:m.r,half:m.half,
          clip:m.rays,seed:m.start%6.28,extent,frame:{x:94,y:extent,width:m.r+134,height:2*extent}});
        const length=Math.min(175,m.rays[12]*.65);
        light(m.x+length*Math.cos(m.a),m.y+length*Math.sin(m.a),look?.accent??"#ff620e",
          Math.min(1,age*16,(breathDuration-age)*4),206);
      }
    }
    const length=f.hero?.beamLength;
    if(!f.hero?.wrath||!length||f.respawn||!visible(f.x,f.y,length+90))continue;
    const age=beamLive-f.hero.wrath+Math.min(.08,Math.max(0,now-f.heroAt));
    // Keep the existing aim guide for the entire server-side charge.
    if(age<0)continue;
    const a=f.hero.beamAim??f.visualAim;
    const fire=f.look?.key==="ember";
    const fx=elementArt[f.look?.key];
    if(!fire&&!fx)rays.push({element:"wrath",a,x:f.x,y:f.y,age,seed:(f.beamAt||0)%6.28,r:length,enemy:!f.isPlayer,
      frame:{x:42,y:82,width:length+125,height:164}});
    for(const d of [length*.25,length*.73])light(f.x+d*Math.cos(a),f.y+d*Math.sin(a)-(fire?42:0),legendary(f.skin)?.accent??(fire?"#ff681f":fx?.light||"#42afff"),.5,148);
  }
  for(const data of g.battle.shots||[]){
    const bolt=data[2]==="jarl"&&data[3]==="r",soul=data[2]==="wick"&&data[3]==="buck";
    const lance=data[2]==="ember"&&data[3]==="r";
    if(!bolt&&!lance&&!soul||!visible(data[4],data[5],bolt?340:206))continue;
    const s=positionShot(data,g);
    if(!s)continue;
    const {id,x,y,a,source}=s;
    const launch=source?.launches?.find(l=>id>=l.id&&id<l.id+(l.count||1));
    const origin=launch?.origin||source;
    const age=Math.max(0,now-(launch?.at??(now-.4)));
    const tail=origin?Math.max(0,(x-origin.x)*Math.cos(a)+(y-origin.y)*Math.sin(a)):330;
    if(lance){
      const look=legendary(source?.skin);
      lances.push({element:"inferno",look,x,y,a,age:now,seed:id%31,r:Math.min(tail,128),
        frame:{x:144,y:60,width:204,height:120}});
      light(x,y,look?.accent??"#ff6a13",.91,140);
    }else if(bolt){
      lances.push({element:"piercer",x,y,a,age,seed:id%31,r:Math.min(tail,283),
        frame:{x:316,y:92,width:378,height:184}});
    }else{
      // One tile and one instanced draw per volley. Only surviving shots
      // occupy a slot, so a pellet stopped by cover cannot be drawn beyond it.
      let group=volleys.find(v=>v.owner===s.owner&&v.launch===launch&&v.n<7);
      if(!group){
        const aim=launch?.a??a;
        group={element:"scatter",look:legendary(source?.skin),owner:s.owner,launch,age,seed:(launch?.id??id)%31,n:0,
          x:origin?.x??x,y:origin?.y??y,a:aim,shots:new Float32Array(28),
          extent:322,frame:{x:0,y:0,width:0,height:0}};
        volleys.push(group);
      }
      const dx=x-group.x,dy=y-group.y,c=Math.cos(group.a),d=Math.sin(group.a);
      const u=dx*c+dy*d,v=dy*c-dx*d;
      group.shots.set([u,v,a-group.a,Math.min(149,tail)],4*group.n++);
      // Follow the surviving projectiles, leaving room for tails and the
      // edge fade. Keep the GPU target fixed even at maximum range.
      const bounds=group.frame;
      const left=group.n===1?202-u:Math.max(bounds.x,202-u);
      bounds.width=(group.n===1?u+90:Math.max(bounds.width-bounds.x,u+90))+left;
      bounds.x=left;
      bounds.y=Math.max(bounds.y,Math.abs(v)+128);
      bounds.height=2*bounds.y;
    }
  }
  return {fields,rays,lances,volleys,lights};
}
