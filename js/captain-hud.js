import {vertical,hudTile} from "./hud-paint.js";
import {rankCrest,loadRanks} from "./rank-crest.js";

// Project the anchor only. Text and segment edges stay in square screen
// pixels, independent of the pitch applied to the character pass.
const clamp=u=>Math.max(0,Math.min(1,u));
const smooth=u=>clamp(u)**2*(3-2*clamp(u));
const serif='Georgia, "Times New Roman", serif';
const segments=20;
let coins,ranksReady=false;
export async function loadPlates(){
  if(coins)return;
  loadRanks().then(()=>{ranksReady=true}).catch(()=>{});
  const image=new Image();
  image.src="img/hud/coins.svg";
  try{
    await image.decode();
    coins=document.createElement("canvas");
    coins.width=image.naturalWidth;coins.height=image.naturalHeight;
    coins.getContext("2d").drawImage(image,0,0);
  }catch{coins=null}
}

const countAt=(s,t)=>Math.round(s.gold+(s.start-s.gold)*(1-clamp((t-s.gain)/.29))**3);
function trailAt(s,t){
  return s.hp+(s.lost-s.hp)*(1-smooth((t-s.hurt-.045)/.31));
}

// Snapshot-driven only. Never write the animated totals into the fighter.
// Restart a burst from the visible edge or digit, even on adjacent frames.
export function readPlate(s,f,t,calm){
  const hp=f.hp,max=f.maxHp,level=f.level||1,gold=f.hero?.wallet??f.powerups??0;
  if(!s||s.look!==f.look.key||s.life!==f.deaths||s.mode!==!!f.hero?.harbor||t<s.t||t-s.t>1){
    s={hp,max,level,gold,start:gold,lost:hp,t,mode:!!f.hero?.harbor,life:f.deaths,
      look:f.look.key,hurt:-10,heal:-10,gain:-10,up:-10,bonus:0};
  }
  if(hp<s.hp){
    s.lost=Math.min(max,trailAt(s,t));s.hurt=t;s.heal=-10;
  }else if(hp>s.hp){
    s.healedFrom=t-s.heal<.14?s.healedFrom:s.hp;
    s.heal=t;s.hurt=-10;
  }
  if(level>s.level)s.up=t;
  if(gold>s.gold){
    s.start=countAt(s,t);
    s.bonus=gold-s.gold+(t-s.gain<.42?s.bonus:0);
    s.gain=f.bagGain?.to===gold?f.bagGain.at:t;
  }else if(gold<s.gold){
    s.gain=-10;s.bonus=0;
  }
  s.hp=hp;s.max=max;s.level=level;s.gold=gold;s.t=t;
  s.value=calm?gold:countAt(s,t);
  s.trail=calm?hp:trailAt(s,t);
  return s;
}

function box(c,x,y,w,h,r,fill){
  c.beginPath();c.roundRect(x,y,w,h,r);c.fillStyle=fill;c.fill();
}
const hpPaint=vertical(["#4cf3e5","#01d6d2","#00b6b3","#009690","#007e79"]);
// The assigned home survives entry into the Trial. Its coral bar has a
// warm rim to distinguish it from the deeper red of opposing captains.
const homePaint={
  "#10f9df":vertical(["#aeffef","#10f9df","#06d4c2","#00a696","#00776d"]),
  "#ff6250":vertical(["#ffe1ac","#ff9871","#ff6250","#e8432e","#b22e1c"]),
  "#cf83ff":vertical(["#f6dfff","#d99bff","#bf6aff","#993fe4","#6e28ad"]),
  "#ffb728":vertical(["#fff4bd","#ffda62","#ffb728","#eb8c12","#b35a08"])
};
const enemyPaint=vertical(["#ff9186","#ff4a42","#f22332","#c00e27","#840e24"]);
const ranked=p=>!p.training&&Number.isFinite(p.f.rating);
const leftExtent=p=>ranked(p)?111:81;
const platePaint=vertical(["#1b1b1b","#090909"]);
function label(c,value,x,y,width,color){
  c.strokeStyle="#01030aed";c.lineWidth=2.3;
  c.strokeText(value,x,y,width);
  c.fillStyle=color;c.fillText(value,x,y,width);
}

function paint(c,p,t,calm,local=false){
  const {f,s}=p;
  c.save();
  if(!local){c.translate(p.x,p.y);c.scale(p.k,p.k)}
  c.textAlign="center";c.textBaseline="middle";c.lineJoin="round";
  const hp=clamp(s.hp/Math.max(1,s.max)),trail=clamp(s.trail/Math.max(1,s.max));
  const heal=calm?0:clamp(1-(t-s.heal)/.38);
  const gain=calm?0:clamp(1-(t-s.gain)/.58);
  const up=calm?0:clamp(1-(t-s.up)/.67);
  const barW=120,left=-51;
  c.shadowBlur=5;c.shadowOffsetY=2;c.shadowColor="#000e";
  box(c,-60,-9,133,18,8,"#03070a");
  box(c,-73,-11,21,22,6,"#04070a");
  c.shadowColor="transparent";c.shadowOffsetY=0;
  box(c,-59,-8,131,16,7,"#1b2326");
  box(c,-58,-7,129,14,6,"#040b0d");
  c.save();c.beginPath();c.roundRect(left,-5.7,barW,11.4,[2,5,5,2]);c.clip();
  c.fillStyle="#773933";c.fillRect(left,-6,barW*trail,12);
  c.fillStyle=p.fill(c,-6,12);
  c.fillRect(left,-6,barW*hp,12);
  if(heal){
    c.fillStyle="rgba(129,255,207,"+.45*heal+")";
    c.fillRect(left,-6,barW*hp,12);
  }
  c.fillStyle="#010912dc";
  for(let i=1;i<segments;i++)c.fillRect(left+barW*i/segments-.48,-6,.96,12);
  c.restore();
  box(c,-72,-10,19,20,5,up?"#ffe09c":p.rim||"#262929");
  box(c,-71,-9,17,18,4,platePaint(c,-9,18));
  c.font="bold 13px "+serif;
  label(c,String(s.level),-62.5,.65,16,up?"#ffde81":"#fff7e9");
  c.shadowBlur=3;c.shadowColor="#000";c.shadowOffsetY=1;
  if(!p.training){
    if(ranked(p))rankCrest(c,-90,0,f.rating,1.45);
    c.save();c.translate(-1,0);c.scale(1.1,1.1);
    const w=Math.max(38,23+String(s.value).length*7);
    box(c,38,-27,w,14,7,"#222726");box(c,39,-26,w-2,12,6,"#070909");
    c.shadowColor="transparent";
    if(coins)c.drawImage(coins,42,-26,14,11);
    else label(c,"$",47,-19.5,12,"#ffd651");
    c.font="bold 12px "+serif;
    label(c,String(s.value),47+w*.5,-19.5-gain,w-21,"#ffd056");
    if(gain&&s.bonus){
      c.save();c.globalAlpha*=Math.min(1,3*gain);
      label(c,"+"+s.bonus,38+w*.5,-35-10*(1-gain),w+12,"#ffe67f");
      c.restore();
    }
    c.restore();
  }
  c.font="bold 14.3px "+serif;
  label(c,f.name,p.training?0:-18,-21.45,p.training?132:109,"#fff6e9");
  if(f.shield>0){
    c.fillStyle="#0a1828";c.fillRect(left,10,barW,3);
    c.fillStyle="#7ec8ef";c.fillRect(left,10,barW*clamp(f.shield/50),2);
  }
  c.restore();
}

export function preparePlatePaint(c){
  const f={look:{key:"jarl"},hp:79,maxHp:100,level:2,name:"Captain",powerups:100};
  const s=readPlate(null,f,0,false);
  s.gain=0;s.bonus=50;
  paint(c,{f,s,x:260,y:75,k:1.13,fill:hpPaint},0,false);
}

// The six training targets usually have identical plates for many frames.
// Each fighter owns at most one tile, released with its existing WeakMap state.
// Transitions and continuously changing health still use the live painter.
function plate(c,p,t,calm,dpr){
  const {s,f,training}=p;
  if(typeof document==="undefined"||(!training&&(!coins||(Number.isFinite(f.rating)&&!ranksReady)))||
     (!calm&&(s.hp!==s.trail||t-s.heal<.38||t-s.gain<.58||t-s.up<.67))){
    paint(c,p,t,calm);
    return;
  }
  const scale=p.k*dpr,shield=f.shield||0;
  let tile=s.tile;
  if(tile?.scale!==scale||tile.fill!==p.fill||tile.rim!==p.rim||tile.training!==training||tile.name!==f.name||tile.rating!==f.rating||
     tile.value!==s.value||tile.level!==s.level||tile.hp!==s.hp||tile.max!==s.max||tile.shield!==shield){
    const width=training?78:Math.max(leftExtent(p),88,Math.ceil(1.1*(64+7*String(s.value).length)));
    tile=hudTile(scale,width,36,pen=>paint(pen,p,t,calm,true));
    s.tile=Object.assign(tile,{training,fill:p.fill,rim:p.rim,name:f.name,rating:f.rating,value:s.value,level:s.level,hp:s.hp,max:s.max,shield});
  }
  tile.draw(c,p.x,p.y,dpr);
}

export class CaptainHUD{
  constructor(){
    this.states=new WeakMap();
    this.plates=[];
  }
  begin(g){
    this.plates.length=0;
    this.calm=g.calm;
    this.dpr=g.dpr;
    this.width=g.cssW;this.height=g.cssH;
    this.arena=g.place==="arena"&&!!g.port;
    const port=this.arena?g.port.ships.find(a=>a.id===g.player?.id)?.port:null;
    this.home=g.layout?.[7]?.bases?.[port]?.color;
    return this;
  }
  project(c,f,y,t){
    const m=c.getTransform(),d=this.dpr;
    const x=(m.a*f.x+m.c*y+m.e)/d,top=(m.b*f.x+m.d*y+m.f)/d;
    if(x<-180||x>this.width+180||top<-20||top>this.height+100)return;
    const previous=this.states.get(f);
    const dt=t-(previous?.t??t);
    const s=readPlate(previous,f,t,this.calm);
    this.states.set(f,s);
    const training=f.restingDummy!=null;
    const enemy=this.arena&&!training&&!f.isPlayer;
    const rim=this.arena&&f.isPlayer?this.home:null;
    const fill=enemy?enemyPaint:homePaint[rim]||hpPaint;
    const k=Math.max(.82,Math.min(1.55,Math.hypot(m.a,m.b)/d*.76))*(f.isPlayer?1:training?.79:.9);
    this.plates.push({f,s,k,training,fill,rim,dt,x:Math.round(x*d)/d,y:Math.round(top*d)/d});
  }
  render(c,t,extras){
    // Reserve room upwards only. A label must never be displaced down
    // over its own fighter. Keep ties stable when players cross paths.
    const plates=this.plates;
    plates.sort((a,b)=>Number(b.f.isPlayer)-Number(a.f.isPlayer)||
      Number(a.training)-Number(b.training)||String(a.f.id).localeCompare(String(b.f.id)));
    for(let i=0;i<plates.length;i++){
      const p=plates[i];
      let y=p.y;
      for(let pass=0;pass<i;pass++){
        const before=y;
        for(let j=0;j<i;j++){
          const q=plates[j],left=p.x<q.x?p:q,right=left===p?q:p;
          if(right.x-left.x>(left.training?75:1.1*Math.max(76,61+7*String(left.s.value).length))*left.k+leftExtent(right)*right.k)continue;
          const above=q.y-34*q.k-(ranked(p)?16:13)*p.k;
          const below=q.y+(ranked(q)?16:13)*q.k+34*p.k;
          if(y>above&&y<below)y=above;
        }
        if(y===before)break;
      }
      const lift=Math.max(0,Math.min(p.y-y,p.y-29*p.k));
      const prev=p.s.offset;
      p.s.offset=prev==null||this.calm?lift:lift+(prev-lift)*Math.exp(-24*p.dt);
      p.y-=Math.round(p.s.offset*this.dpr)/this.dpr;
    }
    for(let i=plates.length-1;i>=0;i--){
      const p=plates[i];
      plate(c,p,t,this.calm,this.dpr);
      c.save();c.translate(p.x,p.y);c.scale(p.k,p.k);c.translate(-p.f.x,0);
      extras(c,p.f,t,-30);
      c.restore();
    }
  }
}
