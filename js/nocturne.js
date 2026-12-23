// Captain's Lounge. World-space details only, independent of walkable geometry.
import {glow,wash} from "./scenery.js";
import {screenArm} from "./stern.js";
import {DM_CENTER,DM_PLATFORMS,DM_LANDING} from "./map.js";

const tau=Math.PI*2;
const clamp=x=>Math.max(0,Math.min(1,x));
const flashes=t=>{
  const u=(t+6)%21.4;
  return Math.max(0,1-Math.abs(u-1)*11,.72-Math.abs(u-1.28)*5);
};
function stroke(c,path,color,w){
  c.strokeStyle=color;c.lineWidth=w;c.stroke(path);
}
function arc(c,x,y,r,a,b,color,w){
  c.strokeStyle=color;c.lineWidth=w;c.beginPath();c.arc(x,y,r,a,b);c.stroke();
}
const flourish=new Path2D("M0 -258 Q17 -227 49 -224 C90 -220 86 -260 66 -250 Q55 -243 68 -237 M16 -247 Q103 -274 134 -209 Q134 -185 111 -194 Q100 -205 114 -210 M30 -252 Q54 -270 74 -264");
const star=new Path2D("M0 -10 L2 -2 8 0 2 2 0 10 -2 2 -8 0 -2 -2Z");
const shard=new Path2D("M0 -16L9 -2L0 15L-9 -2Z");

// Embroidered compass and tide calendar, drawn once into the room canvas.
export function embroidery(c,x=1820,y=720,deck=false){
  c.save();c.translate(x,y);
  if(deck){c.scale(430/252,430/252);c.globalAlpha=.64}
  const gold="#e9b67576";
  glow(c,0,0,371,"#06152fb3");
  for(const r of deck?[202,215]:[197,202,215,252,257,280]){
    arc(c,0,0,r,0,tau,gold,r===252?2:1);
  }
  for(let i=0;i<16;i++){
    c.rotate(tau/16);
    const rune=new Path2D("M-4 -241L3 -235 -3 -229 4 -223 M0 -245V-220");
    stroke(c,rune,"#dab97f80",1.3);
  }
  for(let i=0;i<120;i++){
    c.rotate(tau/120);
    c.fillStyle=i%5?"#92c6b369":"#e6b968a6";c.fillRect(-.9,-213,1.8,i%5?4:9);
    if(i%15)continue;
    for(const d of [-1,1]){
      c.save();c.scale(d,1);
      stroke(c,flourish,"#080c1dbb",4);stroke(c,flourish,gold,1.5);
      if(deck){c.restore();continue}
      c.fillStyle=d===1?"#c09b575e":"#67ab9955";
      c.fill(new Path2D("M0 -266 L16 -216 0 -136Z"));
      c.restore();
    }
    if(deck)continue; // The deck sprite supplies its own points and jewels.
    c.save();c.translate(0,-278);c.scale(1.4,1.4);
    c.fillStyle="#07232d";c.fill(shard);stroke(c,shard,"#d4ad68",1);
    c.fillStyle="#74c1b4";c.fill(star);c.restore();
  }
  if(!deck)for(const d of [-1,1])for(const v of [-1,1]){
    c.save();c.scale(d,v);c.translate(418,319);
    const vine=new Path2D("M0 -88Q-30 -30 -104 0 M-104 -5Q-58 -10 -60 -40Q-62 -56 -76 -44Q-79 -35 -68 -35 M-5 -80Q-8 -21 -33 -28Q-50 -40 -29 -48");
    stroke(c,vine,"#d19958",2);
    c.translate(-15,-12);c.fillStyle="#e5b870";c.fill(star);c.restore();
  }
  c.restore();
}

function keepsakes(c,x,y,turn){
  c.save();c.translate(x,y);c.rotate(turn);
  c.shadowBlur=6;c.shadowOffsetY=4;c.shadowColor="#020416";
  for(let i=0;i<3;i++){
    c.rotate(i*.16-.1);c.translate(2,-3);
    c.fillStyle=["#421431","#163648","#352040"][i];
    c.beginPath();c.roundRect(-20,-13,40,31,3);c.fill();
    c.shadowBlur=0;c.shadowOffsetY=0;c.strokeStyle="#c49358";c.lineWidth=1;c.stroke();
    c.fillStyle="#d1af73";c.fillRect(-17,14,35,3);
  }
  c.strokeRect(-16,-10,32,20);c.scale(.7,.7);c.fill(star);c.restore();
}
export function tableProps(c){
  keepsakes(c,-84,-47,-.28);
  c.save();c.translate(83,35);c.rotate(.19);
  c.shadowColor="#06030e";c.shadowBlur=6;
  c.fillStyle=wash(c,-14,14,"#945527","#ffe0a2","#ad7641");
  c.fillRect(-21,-14,42,28);c.shadowBlur=0;
  stroke(c,new Path2D("M-12 9L-17 1 -11 -8 -4 -6 3 -9 11 -3 9 2 0 5 -5 3Z M7 4l5 5m0 -5l-5 5"),"#733319",1);
  c.setLineDash([2,2]);stroke(c,new Path2D("M-14 -5Q-10 9 9 6"),"#812526",1);
  c.restore();
}

function spark(c,x,y,u,v,t){
  const path=new Path2D();path.moveTo(x,y);
  for(let i=1;i<8;i++){
    const a=5*Math.sin(i*31+Math.floor(t*28)*4);
    path.lineTo(x+(u-x)*i/8+a,y+(v-y)*i/8+a*.72);
  }
  path.lineTo(u,v);stroke(c,path,"#38aaff63",4);stroke(c,path,"#b5ffff",1.2);
}
// Secondary shadows cast by the lights at the stair landings.
export function stairShadow(c,f,t){
  for(const p of DM_PLATFORMS){
    const dx=f.x-p.cx,dy=f.y-p.cy;
    if(Math.abs(dx)>420||Math.abs(dy)>420)continue;
    for(const sx of [-1,1])for(const sy of [-1,1]){
      const u=dx-sx*(DM_LANDING.width-DM_LANDING.lip)/2;
      const v=dy-sy*(DM_LANDING.height-DM_LANDING.lip)/2,r=Math.hypot(u,v);
      if(r>=268)continue;
      c.save();
      c.translate(f.x,f.y+12);
      c.rotate(Math.atan2(v,u));c.scale(1,.38);
      c.globalAlpha=(1-r/268)*(.51+.07*Math.sin(t*5+p.cx+sy));
      glow(c,23,0,61,"#030319fa");c.restore();
    }
  }
}

export function fireCast(c,f,t,shadow,deck=false,sourceX=1284,sourceY=304){
  let dx=f.x-sourceX,dy=f.y-sourceY,level;
  if(deck){
    // Blend all four fire directions. Opposing shadows cancel at the centre.
    const x=f.x-DM_CENTER[0],y=f.y-DM_CENTER[1];
    if(Math.abs(x)>470||Math.abs(y)>470)return;
    let weight=0;
    dx=dy=0;
    for(const a of [-150,150])for(const b of [-150,150]){
      const light=clamp(1-Math.hypot(x-a,y-b)/320)**2;
      weight+=light;dx+=(x-a)*light;dy+=(y-b)*light;
    }
    if(!weight)return;
    dx/=weight;dy/=weight;
    level=Math.sqrt(weight)*.72*(shadow?clamp(Math.hypot(dx,dy)/50):1);
  }else level=clamp(1-Math.hypot(dx,dy)/565);
  if(!level||f.respawn>0)return;
  c.save();c.translate(f.x,f.y);
  c.globalAlpha=level*(.72+.12*Math.sin(t*7)+.09*Math.sin(t*17));
  if(shadow){
    c.translate(0,14);c.rotate(Math.atan2(dy,dx));c.scale(1,.32);
    glow(c,36,0,63,"#03000eff");
  }else{
    c.globalCompositeOperation="screen";
    glow(c,-dx*.042,-8-dy*.04,50,"#ff972fab");
  }
  c.restore();
}

export function krakenScreen(c,w,t){
  const pulse=.5+.5*Math.sin(t*1.35),flash=flashes(t);
  c.save();c.beginPath();c.rect(13-w/2,13,w-26,141);c.clip();
  for(const d of [-1,1])screenArm(c,t,d);
  c.fillStyle=wash(c,117,154,"#05152a00","#06152ad9");c.fillRect(13-w/2,117,w-26,37);
  c.globalCompositeOperation="screen";
  for(const [x,y] of [[-10,112],[67,92]]){
    glow(c,x,y,21+7*pulse,"#15ffd693");glow(c,x,y,6+3*pulse,"#85fff4e6");
  }
  for(let i=0;i<6;i++){
    c.save();c.translate(-240+95*i+31*Math.sin(t*.34+i),128+5*Math.cos(t*.55+i));c.scale(1,.16);
    glow(c,0,0,106,"#73adde35");c.restore();
  }
  if(flash){
    c.globalAlpha=flash*.87;spark(c,188,12,175,71,t);
    glow(c,172,46,99,"#b2d8ff8c");
  }
  c.restore();
}
