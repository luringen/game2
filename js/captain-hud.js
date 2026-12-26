import {rankOf} from "./ranks.js";

// Project the anchor only. Text and segment edges stay in square screen
// pixels, independent of the pitch applied to the character pass.
const clamp=u=>Math.max(0,Math.min(1,u));
const smooth=u=>clamp(u)**2*(3-2*clamp(u));
const serif='Georgia, "Times New Roman", serif';
const segments=20;
let coins;
export async function loadPlates(){
  if(coins)return;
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
function gradient(c,y,h,colors){
  const g=c.createLinearGradient(0,y,0,y+h);
  colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));
  return g;
}
function label(c,value,x,y,width,color){
  c.strokeStyle="#01030aed";c.lineWidth=2.3;
  c.strokeText(value,x,y,width);
  c.fillStyle=color;c.fillText(value,x,y,width);
}

// A neutral blue crest for guests, rank metal from the existing SR ladder
// for signed-in captains. No rating is assigned by the renderer.
function crest(c,x,rating){
  const metal=Number.isFinite(rating)?rankOf(rating)[1]:"#60b6ff";
  c.save();c.translate(x,-20);
  for(const d of [-1,1]){
    c.save();c.scale(d,1);
    c.beginPath();c.moveTo(0,1);c.lineTo(9,-5);c.lineTo(7,2);c.lineTo(0,7);c.closePath();
    c.strokeStyle="#020715";c.lineWidth=2;c.stroke();
    c.fillStyle=gradient(c,-5,12,["#fff",metal,"#10214a"]);c.fill();
    c.beginPath();c.moveTo(0,4);c.lineTo(7,.2);c.lineTo(5,2.4);c.lineTo(0,6);c.fillStyle=metal;c.fill();
    c.restore();
  }
  c.rotate(Math.PI/4);c.fillStyle="#091629";c.fillRect(-4,-4,7,7);
  c.strokeStyle="#effcff";c.lineWidth=.85;c.strokeRect(-3.7,-3.7,6.4,6.4);
  c.fillStyle=metal;c.fillRect(-3.4,-3.4,4.1,4.1);
  c.restore();
}

function paint(c,p,t,calm){
  const {f,s}=p;
  c.save();c.translate(p.x,p.y);c.scale(p.k,p.k);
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
  c.fillStyle=gradient(c,-6,12,["#4cf3e5","#01d6d2","#00b6b3","#009690","#007e79"]);
  c.fillRect(left,-6,barW*hp,12);
  if(heal){
    c.fillStyle="rgba(129,255,207,"+.45*heal+")";
    c.fillRect(left,-6,barW*hp,12);
  }
  c.fillStyle="#010912dc";
  for(let i=1;i<segments;i++)c.fillRect(left+barW*i/segments-.48,-6,.96,12);
  c.restore();
  box(c,-72,-10,19,20,5,up?"#8e7241":"#262929");
  box(c,-71,-9,17,18,4,gradient(c,-9,18,["#1b1b1b","#090909"]));
  c.font="bold 13px "+serif;
  label(c,String(s.level),-62.5,.65,16,up?"#ffde81":"#fff7e9");
  c.shadowBlur=3;c.shadowColor="#000";c.shadowOffsetY=1;
  if(!p.training){
    crest(c,-61,f.rating);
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
  }
  c.font="bold 13px "+serif;
  label(c,f.name,p.training?0:-7,-19.5,p.training?120:82,"#fff6e9");
  if(f.shield>0){
    c.fillStyle="#0a1828";c.fillRect(left,10,barW,3);
    c.fillStyle="#7ec8ef";c.fillRect(left,10,barW*clamp(f.shield/50),2);
  }
  c.restore();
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
    return this;
  }
  project(c,f,y,t){
    const m=c.getTransform(),d=this.dpr;
    const x=(m.a*f.x+m.c*y+m.e)/d,top=(m.b*f.x+m.d*y+m.f)/d;
    if(x<-100||x>this.width+100||top<-12||top>this.height+100)return;
    const previous=this.states.get(f);
    const dt=t-(previous?.t??t);
    const s=readPlate(previous,f,t,this.calm);
    this.states.set(f,s);
    const training=f.restingDummy!=null;
    const k=Math.max(.82,Math.min(1.55,Math.hypot(m.a,m.b)/d*.76))*(f.isPlayer?1:training?.79:.9);
    this.plates.push({f,s,k,training,dt,x:Math.round(x*d)/d,y:Math.round(top*d)/d});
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
          if(right.x-left.x>(left.training?75:Math.max(76,61+7*String(left.s.value).length))*left.k+75*right.k)continue;
          const above=q.y-31*q.k-13*p.k;
          const below=q.y+13*q.k+31*p.k;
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
      paint(c,p,t,this.calm);
      c.save();c.translate(p.x,p.y);c.scale(p.k,p.k);c.translate(-p.f.x,0);
      extras(c,p.f,t,-30);
      c.restore();
    }
  }
}
