// Captain's Lounge. World-space details only, independent of walkable geometry.
import {glow,wash} from "./scenery.js";
import {screenArm} from "./stern.js";
import {lantern} from "./shipyard.js";
import {deckSofas,DM_CENTER,DM_PLATFORMS,DM_LANDING} from "./map.js";

const tau=Math.PI*2;
const gems=[[1460,288,0],[2170,288,1],[1340,1218,1],[2290,1218,0]];
const clamp=x=>Math.max(0,Math.min(1,x));
const near=(p,x,y,r)=>p?clamp(1-Math.hypot(p.x-x,p.y-y)/r):0;
const flashes=t=>{
  const u=(t+6)%21.4;
  return Math.max(0,1-Math.abs(u-1)*11,.72-Math.abs(u-1.28)*5);
};
function stroke(c,path,color,w){
  c.strokeStyle=color;c.lineWidth=w;c.stroke(path);
}
function dot(c,x,y,r,color){
  c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,tau);c.fill();
}
function arc(c,x,y,r,a,b,color,w){
  c.strokeStyle=color;c.lineWidth=w;c.beginPath();c.arc(x,y,r,a,b);c.stroke();
}
const flourish=new Path2D("M0 -258 Q17 -227 49 -224 C90 -220 86 -260 66 -250 Q55 -243 68 -237 M16 -247 Q103 -274 134 -209 Q134 -185 111 -194 Q100 -205 114 -210 M30 -252 Q54 -270 74 -264");
const star=new Path2D("M0 -10 L2 -2 8 0 2 2 0 10 -2 2 -8 0 -2 -2Z");
const tentacle=new Path2D("M4 -2Q35 8 50 -15C69 -50 96 -20 82 -16Q76 -14 77 -20Q81 -16 83 -22Q71 -36 57 -11Q44 12 7 11Z");
const facet=new Path2D("M0 -16L-9 -2L1 3L0 15L4 -2Z");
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
export function cabinFinish(c){
  c.save();
  // Occlusion is cached with the furniture, with a gentle fade towards the range.
  const shade=c.createRadialGradient(1820,670,165,1820,670,990);
  shade.addColorStop(0,"#08051b0d");shade.addColorStop(.8,"#02051c78");shade.addColorStop(1,"#01031799");
  c.fillStyle=shade;c.fillRect(1030,0,1570,1340);
  const fade=c.createLinearGradient(2600,0,2800,0);
  fade.addColorStop(0,"#02051c78");fade.addColorStop(1,"#02051c00");
  c.fillStyle=fade;c.fillRect(2600,0,200,1340);
  for(const y of [420,720,1020])lantern(c,1063,y,true);
  for(const x of [1120,1460,2170,2570])lantern(c,x,151,x===2170||x===2570);
  for(const {x,y,w,h} of deckSofas){
    c.save();c.translate(x+w/2,y+h/2+11);c.scale(1,h/w*.83+.4);
    glow(c,0,0,98,"#010614dc");c.restore();
  }
  for(const [x,y] of gems){
    c.save();c.translate(x,y);
    c.shadowColor="#02030e";c.shadowBlur=9;
    for(let i=0;i<3;i++){
      c.beginPath();c.ellipse(0,17-i*4,20-i*2,7,0,0,tau);
      c.fillStyle=["#211326","#b37a42","#0d1421"][i];c.fill();
      c.strokeStyle="#f1c47b";c.lineWidth=1;c.stroke();
    }
    for(const d of [-1,1]){
      c.scale(d,1);
      stroke(c,new Path2D("M9 10Q23 3 14 -11Q11 3 6 4"),"#d1a569",2);
    }
    c.restore();
  }
  c.restore();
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
export function relicStorm(c,t,player){
  const proximity=near(player,1820,711,280);
  const phase=(t+3)%14;
  c.save();c.translate(1820,711);c.globalCompositeOperation="screen";
  c.globalAlpha=.35+proximity*.6;
  for(let j=0;j<3;j++){
    const a=t*.66+tau*j/3;
    arc(c,0,0,61,a,a+.48,"#68ffe4",1.65);
    glow(c,61*Math.cos(a),61*Math.sin(a),12,"#54ffce99");
  }
  for(let i=0;i<13;i++){
    const f=(t*.36+i*.619)%1;
    const x=49*Math.sin(i*17+t*.44),y=18*Math.cos(i)-f*90;
    c.globalAlpha=Math.sin(f*Math.PI)*(.5+proximity*.5);
    dot(c,x,y,1.4,"#bcfff5");glow(c,x,y,6,"#53fdc483");
  }
  if(phase<.26||proximity>.35&&(t%4)<.14){
    c.globalAlpha=.72;
    for(const d of [-1,1])spark(c,d*38,4,d*94,-7,t+d);
  }
  c.restore();
}

export function nightLight(c,t,player,detail){
  const flash=flashes(t),fire=.78+.12*Math.sin(t*7)+.09*Math.sin(t*17);
  c.save();
  if(detail){
    for(const s of deckSofas){
      const x=s.x+s.w*.5,y=s.y+s.h*.5;
      c.save();c.translate(x,y);
      const cast=(1+fire*.22)*clamp(1-Math.hypot(x-1284,y-300)/850);
      c.globalCompositeOperation="multiply";
      c.translate(32*cast,21*cast);c.scale(1,s.h/s.w);
      glow(c,0,0,87,"#03061551");c.restore();
    }
  }
  c.globalCompositeOperation="screen";
  c.globalAlpha=fire;
  glow(c,1321,362,338,"#ff862b35");
  glow(c,1450,425,124,"#ff99431e");
  c.globalAlpha=1;
  for(const x of [1120,1460,2170,2570])glow(c,x,151,78+5*Math.sin(t*3+x),x>2000?"#1affbc51":"#ff8c336b");
  glow(c,1820,321,304+Math.sin(t*1.6)*11,"#23bbc329");
  glow(c,1857,1140,386,"#496dff28");
  if(flash){
    c.globalAlpha=flash;
    glow(c,2400,246,625,"#8baeff39");glow(c,1830,1240,670,"#7da1ff52");
  }
  c.translate(1820,720);
  const phase=(t+3)%14;
  if(phase<4){
    c.globalAlpha=Math.sin(phase*Math.PI/4)*.68;
    for(const d of [-1,1]){
      const a=phase*Math.PI/4+d*Math.PI/2;
      for(let j=0;j<6;j++){
        arc(c,0,0,252,a-.12*j,a-.12*j+.12,"rgba(100,239,255,"+(.82-.13*j)+")",2);
      }
      glow(c,252*Math.cos(a),252*Math.sin(a),18,"#62eaff8e");
      const rune=Math.round(a*16/tau)*tau/16;
      glow(c,233*Math.cos(rune),233*Math.sin(rune),22,"#76ffe6a1");
    }
  }
  c.restore();
  for(const [x,y,violet] of gems){
    const power=near(player,x,y,210),u=t*1.8+y*.1;
    c.save();c.translate(x,y-14-power*8+4*Math.sin(u));
    glow(c,0,0,78+power*44,violet?"#a067ff57":"#2cfadc52");
    glow(c,0,0,21,violet?"#be80ffd9":"#62ffddc6");
    c.scale(.85+.13*Math.cos(u),.88);c.rotate(.12*Math.sin(u));
    c.fillStyle=violet?"#583197":"#087079";c.fill(shard);stroke(c,shard,"#c6fbff",1);
    c.fillStyle=violet?"#cf9aff":"#79fff0";c.fill(facet);
    if(power>.4&&phase%3<.15)spark(c,3,5,14,23,t);
    c.restore();
  }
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

// A passing shape behind the glass. Clip at each mullion before drawing.
export function seaLife(c,w,h,t){
  const u=(t+4)%39,flash=flashes(t);
  c.save();
  c.fillStyle="#04143243";c.fillRect(0,0,w,h);
  if(flash){
    c.globalAlpha=flash;
    glow(c,w*.61,26,202,"#c0dfffaf");
    spark(c,w*.61,0,w*.57,h*.6,t);
  }
  c.globalAlpha=1;
  for(let i=0;i<18;i++){
    c.fillStyle="#adf6ff69";
    c.fillRect((i*73+Math.sin(t*1.7+i)*8+w)%w,h*(.65+i%6*.044),4+6*Math.cos(t+i),1);
  }
  if(u<12){
    const scale=w>200?1:.48;
    c.translate(-145*scale+(w+290*scale)*u/12,h*(w>200 ? .58 : .32)+Math.sin(t*2)*2);
    c.scale(scale,scale);
    c.fillStyle="#051531df";
    c.beginPath();c.ellipse(0,0,31,20,.14,0,tau);c.fill();
    for(let i=0;i<5;i++){
      c.save();c.scale(i%2?-1:1,1);c.translate(i*10,3);
      c.rotate(Math.sin(t+i)*.15);
      c.fill(tentacle);c.restore();
    }
    for(const d of [-1,1])glow(c,12*d,-1,4,"#5fe9ccab");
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
