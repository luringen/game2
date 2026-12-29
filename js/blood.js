// Only called from the two authoritative damage handlers. No prediction,
// collision queries against fighters, or event traffic per droplet.
import {shipContact} from "./ship.js";
import {beginPoses,poseContact} from "./blood-pose.js";

const TAU=Math.PI*2;
const rand=(a,b)=>a+(b-a)*Math.random();
const sat=x=>Math.min(1,Math.max(0,x));
const budgets=[0,96,256,512],stains=[0,22,54,104],amounts=[0,.48,1,1.45];
export const capacity=budgets[3]+stains[3];

// [density, launch speed, fan half angle, vertical throw, elongation]
const cut=[1,200,.79,110,1.9], bolt=[1,345,.40,113,2.4], arrow=[1,388,.26,83,2.9];
const spell=[.58,178,.93,100,1.5], pulse=[.48,129,1.45,86,1.3];
const rake=[1.12,248,.65,140,2.1], crush=[1.04,186,1.2,175,1.6];
const profiles={
  knife:cut,blade:cut,saber:cut,ambush:rake,rift_move:rake,rift_q:rake,
  rift_e:crush,rift_r:crush,buck:cut,salvo:bolt,phantom:bolt,shadebolt:bolt,
  e:pulse,prison:pulse,escape:spell,undertow:spell,repulsion:spell,shared:pulse,
  thunder:spell,magic:spell,beam:pulse,cinderfall:crush,arc:spell,blast:crush,
  grenade:crush,shot:bolt,pistol:bolt,round:arrow,shockwave:bolt,
  legend_ultimate:spell,twister:pulse,a:bolt,q:spell
};
// Physical accents on otherwise elemental kits. The other spells retain
// a smaller spray so their existing lightning, water, fire etc. lead.
const kit={
  shadowgem:{q:arrow,legend_ultimate:bolt},siren:{e:spell,legend_ultimate:pulse},
  king:{undertow:pulse},ember:{cinderfall:[.68,185,1.22,159,1.6]}
};
export function profile(hero,slot,contact){
  if(hero&&slot.startsWith(hero)&&!slot.startsWith("rift_"))slot=slot.slice(hero.length);
  if(kit[hero]?.[slot])return kit[hero][slot];
  if(slot==="creep"||slot==="npc")return contact?bolt:cut;
  // The wire calls the standard M1/M2 shot "r" in PvE and "sniper" in PvP.
  if(slot==="s"||slot==="r"||slot==="sniper"){
    if(hero==="shadowgem")return arrow;
    return bolt;
  }
  return profiles[slot]??spell;
}

// The first n entries are live. Reuse expired entries by swapping, and
// retire the oldest mark if a fight fills the whole decal budget.
class Pool{
  constructor(size){
    this.items=Array.from({length:size},()=>({}));
    this.n=0;
  }
  expire(t){
    for(let i=this.n-1;i>=0;i--){
      const p=this.items[i];
      if(t>=p.end){
        this.items[i]=this.items[--this.n];
        this.items[this.n]=p;
      }
    }
  }
  mark(limit){
    if(this.n<limit)return this.items[this.n++];
    let oldest=this.items[0];
    for(let i=1;i<this.n;i++)if(this.items[i].born<oldest.born)oldest=this.items[i];
    return oldest;
  }
}

function surface(g,x,y,r){
  const field=g.port&&g.portCollision?.[g.port.stage];
  if(field)return field.contains(x,y)&&!field.blocked(x,y,r,true);
  if(g.grounded&&shipContact(x,y,r))return false;
  const b=g.bounds;
  if(b&&(x<b.minX||x>b.maxX||y<b.minY||y>b.maxY))return false;
  return !g.blocks?.some(b=>x+r>b.x&&x-r<b.x+b.w&&y+r>b.y&&y-r<b.y+b.h);
}

export class BloodSystem{
  constructor(level=2){
    this.drops=new Pool(budgets[3]);
    this.marks=new Pool(stains[3]);
    this.quality=1;
    this.setLevel(level);
  }
  setLevel(level){
    this.level=budgets[level]!=null?level:2;
    this.clear();
  }
  clear(){
    this.drops.n=this.marks.n=0;
    this.frame=null;
    this.fallen=null;
    this.last=null;
    this.view=null;
  }
  begin(g,x,y,w,h){
    this.frame=null;
    beginPoses(g.ctx,!!this.level,g.time);
    if(!this.level)return;
    const t=g.time;
    if(this.last!=null&&t<this.last)this.clear();
    const dt=t-(this.last??t);
    this.last=t;
    if(dt>0){
      const target=dt>.032?.5:dt>.022?.8:1;
      this.quality+=(target-this.quality)*Math.min(1,dt*(target<this.quality?5:1.5));
    }
    const v=this.view??={};
    v.x=x;v.y=y;v.w=w;v.h=h;
    this.drops.expire(t);this.marks.expire(t);
  }
  visible(x,y,r){
    const v=this.view;
    return !v||x>=v.x-r&&x<=v.x+v.w+r&&y>=v.y-r&&y<=v.y+v.h+r;
  }
  hurt(g,f,m,n){
    if(!this.level||!(n>0)||m.soaked||m.id===m.attacker||f.hero?.hidden&&!f.isPlayer)return;
    const owner=g.fighters.find(o=>o.id===m.attacker);
    if(!owner&&m.fx==null&&m.source!=="creep"&&!m.knife)return;
    this.emit(g,f,owner,m,n,f.maxHp||118,m.hp<=0,false);
  }
  impact(g,owner,m){
    if(!this.level||!(m.n>0)||m.soaked)return;
    let npc=(g.port?g.harborActors:g.trainingActors)?.get(m.target);
    if(!g.port&&m.lethal&&m.target!=null&&this.fallen?.id===m.target){
      npc=this.fallen;
      this.fallen=null;
    }
    this.emit(g,npc??m,owner,m,m.n,m.cap||118,!!m.lethal,!!g.port&&!npc?.hero);
  }
  emit(g,f,owner,m,n,hp,lethal,mob){
    const pos=f.leap??f,x=pos.x,y=pos.y;
    if(!Number.isFinite(x+y)||!this.visible(x,y,190))return;
    const who=owner?.look?.key,fx=m.fx,contact=fx>=512;
    const a=fx!=null?(fx&255)*TAU/256:m.a??(owner?Math.atan2(y-owner.y,x-owner.x):f.hitDirection??0);
    const critical=!!(m.crit||fx&256);
    const type=profile(who,m.slot??m.source??"shot",contact);
    const [density,speed,fan,throwZ,stretch]=type;
    const force=Math.sqrt(sat(n/Math.max(1,hp)*2.1));
    const dist=g.player?Math.hypot(x-g.player.x,y-g.player.y):0;
    const lod=1-.6*sat((dist-350)/850);
    const intensity=(g.calm?.6:1)*(g.detail===0?.68:1)*this.quality;
    const limit=Math.floor(budgets[this.level]*intensity);
    const remaining=limit-this.drops.n;
    if(remaining<=0)return;
    const power=force+(critical?.26:0)+(lethal?.37:0);
    const count=Math.min(remaining,Math.max(2,Math.round((4+11*power)*density*
      amounts[this.level]*lod*intensity*(.4+.6*remaining/limit))));
    // Sweeps supply a silhouette contact. Unswept AOEs originate on the
    // facing side of the chest. The combat radius of mobs includes padding.
    const size=mob?(f.height||94)/94:1;
    const sx=Math.cos(a),sy=Math.sin(a);
    let dx=contact?((fx>>>9)&255)-128:-sx*13+rand(-4,4);
    let dy=contact?((fx>>>17)&255)-128:-34-sy*10+rand(-7,7);
    if(mob){dx*=.55*size;dy=(dy*.6-14)*size}
    const air=f.hero?.buff?.[1]||f.air||0;
    const lift=62*Math.sin(Math.PI*sat(air/.75))+(mob?0:94*Math.sin(Math.PI*sat(((f.stun||0)-.7)/2)));
    const body=poseContact(f,g.time,dx,dy-lift);
    const hitY=body?.hitY??(dy-lift);
    const px=x+(body?.hitX??dx),py=y+Math.max(hitY+6,(mob?17*size:28)-sy*7);
    const rise=g.mode==="pit"&&!g.port ? .43 : .86;
    const z=(py-y-hitY)/rise;
    // Sample the renderer's nearby lantern/magic contribution once. Keep
    // the same glancing light on the wet stain after the actor moves away.
    const light=f.harborLight||f.deckLight||f.light;
    const red=sat((light?.red||0)/255),green=sat((light?.green||0)/255),blue=sat((light?.blue||0)/255);
    const twist=type===cut||type===rake?rand(-.48,.48):0;
    let left=(lethal||critical)&&this.level>1?2:1;
    for(let i=0;i<count;i++){
      const p=this.drops.items[this.drops.n++];
      const side=i%6===5?-1:1;
      const dir=a+twist+rand(-fan,fan)*(side<0?1.6:1);
      const v=speed*(.56+.56*power)*rand(.36,1.22)*side;
      const vz=throwZ*rand(-.55,1.45)+power*24,gravity=rand(1160,1580);
      const life=(vz+Math.sqrt(vz*vz+2*gravity*z))/gravity;
      p.x=px;p.y=py;p.z=z;p.born=g.time;p.end=g.time+life;
      p.dx=Math.cos(dir)*v*life;p.dy=Math.sin(dir)*v*life;
      p.arc=.5*gravity*life*life;
      p.r=rand(1.22,3.05)*(.78+.46*power)*(i===0?1.24:1);
      p.aspect=i%3===2?rand(.93,1.35):stretch*rand(.88,1.64);
      p.angle=rand(-.35,.35);p.spin=rand(-3.1,3.1)/p.aspect;
      p.alpha=rand(.77,.98);p.seed=Math.random();p.tile=-1;
      p.red=red;p.green=green;p.blue=blue;
      // One short ribbon splits into beads. Finishers open up a second
      // and third lobe, rather than adding a red full-screen flash.
      if(i===0||critical&&i===1||lethal&&i===2){
        p.tile=-2;
        p.aspect=Math.max(p.aspect,2.45);
        p.r=Math.max(p.r,2.9+.68*power);
        p.angle*=.48;
      }
      p.front=p.dy>=0||i%4===0;
      const landX=px+p.dx,landY=py+p.dy;
      if(left&&i%2===0&&surface(g,landX,landY,8)){
        const d=this.marks.mark(stains[this.level]);
        d.x=landX;d.y=landY;d.z=0;d.floor=null;
        d.born=p.end;d.end=d.born+rand(8,15);
        d.angle=dir+(side<0?Math.PI:0)+rand(-.42,.42);
        d.tile=(left>1?0:i>0||force<.46?6:3)+Math.floor(Math.random()*3);
        d.r=rand(22,31)*(.56+.78*power)*(d.tile>=6?.69:1);
        d.aspect=rand(.77,1.14);d.alpha=rand(.68,.89);d.seed=Math.random();
        d.red=red;d.green=green;d.blue=blue;
        left--;
      }
    }
  }
  ground(g,view){
    if(this.pass&&this.view&&(this.drops.n||this.marks.n))this.pass.ground(this,g,view);
  }
  front(ctx){
    if(this.frame)this.pass.front(this,ctx);
  }
}
