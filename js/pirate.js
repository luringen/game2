import {wash,glow} from "./scenery.js";
const tau=Math.PI*2,ink="#071322",gold="#ffc96b",aqua="#43ffec";
function poly(c,color,...v){
 c.beginPath();for(let i=0;i<v.length;i+=2)c.lineTo(v[i],v[i+1]);
 c.closePath();c.fillStyle=color;c.fill();
}
function dot(c,x,y,r,color){c.beginPath();c.arc(x,y,r,0,tau);c.fillStyle=color;c.fill()}
function line(c,x,y,u,v,col,w=2){
 c.strokeStyle=col;c.lineWidth=w;c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke()
}
function flag(c,x,y,t){
 const k=5*Math.sin(t*2);
 poly(c,ink,x,y,x+62,y-5+k,x+50,y+13,x+63,y+29+k,x,y+34);
 skull(c,x+25,y+15,.66);
}
export function skull(c,x,y,s){
 c.save();c.translate(x,y);c.scale(s,s);
 for(const d of [-1,1])line(c,-16,d*12,16,-d*12,"#fff2c2",4);
 dot(c,0,-3,13,"#fff2c2");
 for(const d of [-1,1])dot(c,5*d,-3,4,ink);
 for(let i=-1;i<=1;i++)line(c,i*5,5,i*5,13,"#fff2c2",4);
 c.restore();
}
// Short ember wakes stay below the weapon, name and health bar.
const wakeColors=["#4bffe0","#ffd05b","#ff783d","#db89ff"];
export function pirateWake(c,f,t,marked){
 const tier=f.streak>=10?4:f.streak>=7?3:f.streak>=5?2:f.streak>=3?1:0;
 if(!marked&&!tier)return;
 c.save();
 c.translate(f.x,f.y+19);
 if(tier){
   const col=wakeColors[tier-1];
   glow(c,0,1,34,col+"68");
   for(let i=0;i<4+tier*2;i++){
     const life=(i*.618+t*1.35)%1;
     const x=(i%2?1:-1)*(17+10*life+3*Math.sin(i+t*4));
     const y=6-life*(16+tier*5);
     c.globalAlpha=1-life;
     poly(c,col,x-2,y,x,y-4-tier,x+2,y,x,y+3);
     dot(c,x,y,1,"#fff9c9");
   }
   c.globalAlpha=1;
 }
 if(marked){
   c.translate(0,16);
   dot(c,0,0,12,ink);dot(c,0,0,10,"#c02749");
   skull(c,0,0,.49);
 }
 c.restore();
}
export function seaMenu(c,w,h,t){
 c.save();
 const portrait=w<700 && h>w;
 const screenHeight=h;
 if(portrait)h=Math.max(270,h*.58);
 c.fillStyle=wash(c,0,h,"#07152e","#25566a","#fb9a65","#112d47");
 c.fillRect(0,0,w,h);
 const horizon=h*.72;
 glow(c,w*.78,h*.32,h*.44,"#ffdf95b0");dot(c,w*.78,h*.32,h*.116,"#fff3be");
 for(let i=0;i<60;i++)dot(c,(i*771.4)%w,(i*91.2)%(h*.42),.6+i%3*.45,"#e9fffca6");
 for(let i=0;i<19;i++){
   let x=((i*377+t*(3+i%3))%(w+380))-190,y=h*(.1+.055*(i%9));
   for(let j=0;j<6;j++){
     c.beginPath();c.ellipse(x+j*24,y+Math.sin(j+i)*8,48,8+j%3*6,0,0,tau);
     c.fillStyle="#aec6de16";c.fill();
   }
 }
 // Layers of distant headlands, sail silhouettes and reflected sunset.
 for(let i=0;i<3;i++){
   const x=w*(.12+i*.42);
   c.beginPath();c.moveTo(x-w*.26,horizon);
   for(let j=0;j<=32;j++){
     const a=j/32;
     c.lineTo(x+w*(a-.5)*.51,horizon-h*(.09+.04*Math.cos(a*15+i)+.009*Math.sin(j*23))*Math.sin(a*Math.PI));
   }
   c.fillStyle=["#362d49aa","#40334dc0","#182a43ce"][i];c.fill();
 }
 for(let i=0;i<8;i++){
   const x=w*((i*.049+t*.013+.45)%1),y=h*(.24+.058*Math.sin(i*31+t*.5)),k=5*Math.sin(t*4+i);
   c.beginPath();c.moveTo(x-11,y-k);c.quadraticCurveTo(x-4,y-4,x,y+2);c.quadraticCurveTo(x+4,y-4,x+11,y-k);
   c.strokeStyle="#171e38";c.lineWidth=1.6;c.stroke();
 }
 c.fillStyle=wash(c,horizon,h,"#138e99","#053e57","#051629");c.fillRect(0,horizon,w,screenHeight-horizon);
 for(let i=0;i<54;i++){
   const y=horizon+h*.28*i/54;
   line(c,w*.78-20-42*Math.sin(i*4+t),y,w*.78+34+33*Math.cos(i*17+t),y,"#ffe5a668",1+i%3);
 }
 c.save();c.translate(w*(portrait?.54:w>800?.72:.69),h*.76+4*Math.sin(t));const s=Math.min(w/810,h/600);
 c.scale(s,s);c.rotate(Math.sin(t*.66)*.015);
 for(const [x,H] of [[-192,256],[-28,400],[130,315]]){
   for(const a of [-270,234])line(c,x,-H+56,a,-60,"#152638bb",2);
   line(c,x,-H,x,-30,"#261d25",10);flag(c,x,-H,t+x);
   for(let j=0;j<3;j++){
     const y=-H+52+j*(H-108)/3,l=H*.16+j*11,k=(H-108)/3-6;
     line(c,x-l-9,y,x+l+9,y,ink,6);
     c.fillStyle=wash(c,y,y+k,"#671e3d","#bf4244","#4a1b36");
     c.beginPath();c.moveTo(x-l,y);
     c.quadraticCurveTo(x-l-25,y+k*.6,x-l+7,y+k);
     c.quadraticCurveTo(x,y+k+20+6*Math.sin(t+j),x+l,y+k);
     c.quadraticCurveTo(x+l-22+7*Math.sin(t+j),y+k*.6,x+l,y);
     c.closePath();c.fill();c.strokeStyle="#f1ad6c";c.lineWidth=2;c.stroke();
     for(let q=-2;q<=2;q++)line(c,x+l*q/3,y+1,x+l*q/3-6,y+k,"#32152f40",3);
     if(j===1)skull(c,x,y+k*.55,H/168);
   }
   for(let d of [-1,1])line(c,x,-H+40,x+96*d,-44,ink,2);
 }
 line(c,148,-35,365,-144,"#39232a",8);
 poly(c,ink,-315,-130,-188,-130,-177,-75,140,-61,320,-129,229,4,-231,8,-295,-46);
 for(let i=0;i<6;i++)line(c,-280+i*7,-66+i*11,238,-58+i*10,i===0||i===4?gold:"#543338",5);
 for(let i=0;i<14;i++){dot(c,-232+i*34,-38,10,"#b57b4d");dot(c,-232+i*34,-38,7,ink)}
 for(let i=0;i<5;i++){glow(c,-289+i*20,-102,28,"#ff8b38bd");line(c,-289+i*20,-111,-289+i*20,-91,gold,10)}
 for(let i=0;i<30;i++)line(c,-173+i*11,-86,-173+i*11,-65,ink,4);
 line(c,-176,-86,149,-86,ink,5);
 c.restore();
 for(let j=0;j<20;j++){
   let y=horizon+(screenHeight-horizon)*j/19;
   c.beginPath();
   for(let x=0;x<=w+14;x+=12)c.lineTo(x,y+5*Math.sin(x*.021+t*1.6+j)+3*Math.sin(x*.043+j*5-t));
   c.strokeStyle=j%3?"#67fff956":"#051f43a0";c.lineWidth=2+j*.24;c.stroke();
 }
 const fade=c.createLinearGradient(0,0,w,0);fade.addColorStop(0,"#031120cc");fade.addColorStop(.85,"#0311200a");c.fillStyle=fade;c.fillRect(0,0,w,screenHeight);c.restore();
}

export function hull(c,t){
 c.save();
 const fill=wash(c,0,1344,"#261925","#965234","#402434");
 c.beginPath();c.moveTo(220,0);c.bezierCurveTo(-145,35,-145,1310,220,1344);c.closePath();
 c.fillStyle=fill;c.fill();c.strokeStyle=gold;c.lineWidth=10;c.stroke();
 poly(c,fill,2220,0,2910,120,3450,672,2910,1224,2220,1344);
 for(const d of [-1,1]){
   line(c,2220,672+d*668,2910,672+d*552,gold,10);
   line(c,2910,672+d*552,3450,672,gold,10);
   for(let i=0;i<110;i++){
     let x=220+i*18.4,y=672+d*(680+4*Math.sin(t*2+i*.47)+3*Math.cos(t+i));
     line(c,x,y,x+12,y+d*3,"#b9fffda1",3);
   }
 }
 // Wake follows the rounded transom, including the water beside the stern.
 for(let i=0;i<=70;i++){
   const u=i/70,v=1-u;
   const x=219-1095*u*v-10+4*Math.sin(i+t*2);
   const y=105*u*v*v+3930*u*u*v+1344*u*u*u;
   dot(c,x,y,2+i%4,"#9bfaff72");
   dot(c,x-12-(i%7),y+5*Math.sin(t+i),1+i%3,"#b8ffff5e");
 }
 for(let i=0;i<16;i++){
   let y=110+i*74;
   line(c,2220,y,2760,y,"#dea25755",3);
   dot(c,167,y,21,ink);dot(c,167,y,16,"#ae693d");dot(c,167,y,12,gold);glow(c,167,y,56,"#ffb13b89");
 }
 for(let d of [-1,1]){
   line(c,2300,672+d*545,2820,672,ink,5);
   // Stitched canvas panels, a bellied leech and brass reef points.
   c.save();c.translate(2320,672);c.scale(1,d);
   const roll=10*Math.sin(t*1.6+d);
   c.beginPath();c.moveTo(0,518);c.quadraticCurveTo(224+roll,364,460,0);
   c.quadraticCurveTo(226,95+roll,0,60);c.closePath();
   c.fillStyle=wash(c,0,510,"#9f6247","#f4cd94","#ffebb9","#be764f");
   c.fill();c.strokeStyle="#592c29";c.lineWidth=5;c.stroke();c.clip();
   for(let i=0;i<12;i++){
     c.beginPath();c.moveTo(0,56+i*43);c.quadraticCurveTo(230,110+i*22+roll,460,0);
     c.strokeStyle="#75393042";c.lineWidth=5;c.stroke();
     c.strokeStyle="#fff6dba8";c.lineWidth=1.8;c.stroke();
     dot(c,9,65+i*43,4,ink);dot(c,9,65+i*43,2,gold);
   }
   for(let i=0;i<3;i++)line(c,30+i*12,0,30+i*12,545,"#902833ad",8);
   c.translate(142,213+roll*.32);c.scale(1,d);c.rotate(-d*.49);
   dot(c,0,0,69,"#78233bcc");dot(c,0,0,64,"#271b30dd");skull(c,0,0,2.4);
   c.restore();
   for(let i=0;i<5;i++){
     const x=2260,y=672+d*(155+80*i);
     dot(c,x,y,32,"#170e2077");dot(c,x,y,28,"#512827");
     for(let r=23;r>4;r-=5){c.beginPath();c.arc(x,y,r,0,tau);c.lineWidth=3;c.strokeStyle="#ce9056";c.stroke()}
   }
 }
 // Brass-capped forecastle and twin stays.
 for(const d of [-1,1]){
   for(let j=0;j<3;j++)line(c,2220,672+d*(650-j*13),2910,672+d*(536-j*13),["#341c27","#b57142",gold][j],9);
   for(let i=0;i<8;i++){
     const x=2260+i*85,y=672+d*(638-i*14);
     dot(c,x,y,17,ink);dot(c,x,y,13,gold);dot(c,x,y,8,"#714033");
     if(i%2===0)glow(c,x,y,60,"#ffaf3488");
   }
   for(let j=1;j<=6;j++){
     const y=672+d*j*75;
     line(c,2320,y,2790,672,"#59372a66",3);
     line(c,2240,y,2400,y-d*13,"#edcb85a1",2);
   }
   line(c,2244,672+d*550,2620,672,ink,7);
   line(c,2244,672+d*550,2620,672,gold,2);
 }
 for(let r=108;r>10;r-=14)dot(c,2370,672,r,r%28>12?"#683829":"#cf9657");
 line(c,2260,672,3500,672,"#3e2525",54);line(c,2260,660,3500,660,"#be8052",14);
 for(let x=2290;x<3100;x+=110){
   for(let j=0;j<4;j++)line(c,x+j*6,644,x+j*6+5,699,"#efca83",4);
 }
 skull(c,2370,672,2.4);
 c.restore();
}
export function deckProps(c,pad=0){
 c.save();
 for(let i=0;i<500;i++){
   let x=270+(i*137.87)%1850,y=62+(i*111.9)%1214;
   line(c,x,y,x+8+i%38,y+(i%3)-1,i%2?"#ffe29833":"#37132442",1.3);
 }
 for(const [x,y] of [[660,611],[1780,733]]){
   for(const [r,col] of [[25,ink],[22,"#915330"],[17,gold],[13,"#372634"]])dot(c,x,y,r,col);
   line(c,x,y,x,y-80,ink,7);flag(c,x,y-80,0);
 }
 for(const [x,y] of [[740,672],[1700,672]]){
   for(let i=0;i<24;i++){let a=tau*i/24;dot(c,x+99*Math.cos(a),y+63*Math.sin(a),4,ink);dot(c,x+99*Math.cos(a),y+63*Math.sin(a),2.6,gold)}
 }
 if(pad)for(const x of [154,2286])for(const y of [34,1310]){
   c.save();c.translate(x,y);
   if(y>672)c.rotate(Math.PI);
   // Coiled hawser, iron clasps and a gold-trimmed captain's chest.
   for(let r=25;r>4;r-=5){
     c.beginPath();c.arc(-55,0,r,0,tau);
     c.strokeStyle="#50252a";c.lineWidth=6;c.stroke();
     c.strokeStyle="#e0a55c";c.lineWidth=3;c.stroke();
   }
   for(const [w,h,color] of [[78,52,ink],[72,46,"#6e2923"],[66,40,"#9f4730"]]){
     c.fillStyle=color;c.beginPath();c.roundRect(-w/2,-h/2,w,h,7);c.fill();
   }
   for(const d of [-1,1]){
     line(c,d*24,-22,d*24,22,gold,6);
     for(const v of [-16,16])dot(c,d*24,v,2,ink);
   }
   line(c,-36,0,36,0,ink,7);line(c,-35,-3,35,-3,gold,3);
   dot(c,0,0,11,gold);dot(c,0,-2,4,ink);line(c,0,0,0,6,ink,3);
   glow(c,0,-5,90,"#ffc54e58");
   c.restore();
 }
 for(const y of [65-pad,1279+pad]){
  for(const x of [430,850,1590,2010]){
    c.save();c.translate(x,y);if(y>670)c.rotate(Math.PI);
    for(let i=-1;i<=1;i+=2)line(c,15*i,-4,15*i,24,"#482634",12);
    line(c,0,20,0,-34,ink,26);line(c,-6,16,-6,-34,"#53677a",5);
    for(const dy of [-30,6])line(c,-14,dy,14,dy,gold,4);
    c.restore();
  }
  for(const x of [310,1060,1380,2130]){
    for(let r=23;r>4;r-=4)dot(c,x,y,r,r%8===7?"#8e4a29":"#f2b66e");
    c.fillStyle="#512438";c.fillRect(x+32,y-17,52,36);
    for(let d of [38,72])line(c,x+d,y-17,x+d,y+18,gold,5);
    line(c,x+33,y,x+83,y,gold,3);dot(c,x+58,y,6,ink);
    dot(c,x-44,y,21,"#482733");dot(c,x-44,y,17,"#bb7242");dot(c,x-44,y,13,"#734330");
  }
 }
 c.restore();
}
// Gold cross-bracing and a skull mark distinguish breakable cargo from hook rails.
export function drawCargo(c,b,hp){
 c.save();
 c.translate(b.x+b.w/2,b.y+b.h/2);
 c.lineJoin="round";
 const r=b.w/2;
 if(!hp){
   dot(c,0,0,r,"#24142650");
   for(let i=0;i<8;i++){
     c.rotate(2.4);
     line(c,7+i,6,16+i,9,i%2?"#511f23":"#d28543",3);
   }
   c.restore();return;
 }
 const timber=wash(c,-r,r,"#ffcf74","#bf672e","#632a27");
 c.fillStyle="#110e2277";c.fillRect(4-r,7-r,b.w,b.h);
 if(b.cargo===1||b.cargo===2){
   dot(c,0,0,r,ink);dot(c,0,0,r-3,timber);
   dot(c,0,0,r-6,"#45232b");dot(c,0,0,r-9,"#bc6937");
   for(let j=0;j<8;j++){
     c.rotate(tau/8);dot(c,0,r-5,1.8,gold);
   }
   dot(c,0,0,14,"#7c2933");skull(c,0,0,.62);
 }else{
   c.fillStyle=timber;c.fillRect(-r,-r,b.w,b.h);
   c.strokeStyle=ink;c.lineWidth=3;c.strokeRect(-r,-r,b.w,b.h);
   for(let i=-1;i<=1;i++)line(c,i*13,-r,i*13,r,"#692c25",2);
   for(const d of [-1,1]){
     for(const [w,col] of [[11,"#602a29"],[7,"#ffbb58"]])line(c,3-r,d*(3-r),r-3,d*(r-3),col,w);
     for(const e of [-1,1])dot(c,d*(r-5),e*(r-5),3,ink);
   }
   dot(c,0,0,13,ink);skull(c,0,0,.56);
 }
 if(hp<90){
   for(const d of hp<45?[-1,1]:[1]) {
     line(c,19*d,-19,8*d,-6,ink,4);line(c,8*d,-6,13*d,4,ink,4);
     line(c,13*d,4,-3*d,21,ink,4);
   }
   line(c,-21,r+5,21,r+5,ink,6);
   line(c,-21,r+5,-21+42*hp/90,r+5,hp<45?"#ff6953":gold,3);
 }
 c.restore();
}

export function barrier(c,f,t,calm){
 c.save();c.translate(f.x,f.y);c.rotate(f.angle);c.translate(34,0);
 c.globalAlpha=calm?1:f.wall<1?.65+.34*Math.sin(32*t):.9+.08*Math.sin(7*t);
 c.beginPath();c.roundRect(-5,-43,12,86,6);c.fillStyle="#30ffed85";c.fill();c.strokeStyle=aqua;c.lineWidth=2;c.stroke();
 for(let i=-3;i<=3;i++){
  c.beginPath();for(let j=0;j<6;j++)c.lineTo(1+5*Math.cos(tau*j/6),i*11+6*Math.sin(tau*j/6));
  c.closePath();c.lineWidth=1;c.strokeStyle="#edffff";c.stroke();
 }
 if(f.impact){const r=(.32-f.impact)*(f.heavy?135:78);glow(c,0,f.impactY,r+12,"#8effffdf");c.beginPath();c.arc(0,f.impactY,r,0,tau);c.stroke()}
 c.restore();
}
// Local coordinates: the grip is at the origin and the barrel points right.
export function launcherArt(c,age,trim){
 c.save();
 const kick=Math.min(1,age/.045);
 const recover=Math.max(0,Math.min(1,(age-.045)/.145));
 const recoil=(1-(1-kick)**3)*(1-recover*recover*(3-2*recover));
 const fade=Math.max(0,Math.min(1,(age-.23)/.12));
 const lower=fade*fade*(3-2*fade);
 c.rotate(-.13*recoil+.3*lower);
 c.translate(-9*recoil,0);
 c.scale(1-.55*lower,1-.55*lower);
 c.globalAlpha*=1-lower;
 const body=(x,y,w,h,r,fill)=>{
   c.beginPath();c.roundRect(x,y,w,h,r);c.fillStyle=fill;c.fill();
   c.strokeStyle=ink;c.lineWidth=1.6;c.stroke();
 };
 body(-6,-4,9,15,2,"#a25031");
 body(5,-13,15,6,2,"#344559");
 line(c,8,-11,15,-11,aqua,2);
 const steel=c.createLinearGradient(0,-8,0,8);
 for(const [stop,color] of [[0,"#253346"],[.22,"#acc6d7"],[.4,"#52657c"],[.74,"#22354c"],[1,"#122134"]])steel.addColorStop(stop,color);
 body(-4,-8,43,16,5,steel);
 for(const x of [19,31])body(x,-9,4,18,1,"#df9239");
 for(let i=0;i<3;i++)line(c,24+i*2.2,-4,24+i*2.2,0,ink,1.3);
 body(36-recoil*4,-10,8,20,2,steel);
 line(c,42-recoil*4,-7,42-recoil*4,7,ink,3);
 dot(c,8,2,12,ink);dot(c,8,2,10,"#ac6030");dot(c,8,2,8,"#273549");
 for(let i=0;i<6;i++)dot(c,8+9*Math.cos(i*tau/6),2+9*Math.sin(i*tau/6),1.2,gold);
 skull(c,8,2,.34);
 line(c,-3,-5,2,-5,trim||aqua,2);
 c.translate(44-4*recoil,0);
 if(age<.095){
   c.save();c.globalAlpha*=1-age/.095;
   glow(c,5,0,39,"#ff9b23ee");
   poly(c,"#ff741b",0,-6,16,-14,12,-5,35,0,12,6,16,14,0,6);
   poly(c,"#fff8b7",0,-5,23,0,0,5);
   c.restore();
 }
 for(let i=0;i<5;i++){
   const k=(age-.013*i)/.28;
   if(k<=0||k>=1)continue;
   dot(c,5+k*(26+i*4),Math.sin(i*9)*(3+12*k),3+7*k,
       "rgba(214,227,234,"+(.42*(1-k))+")");
 }
 c.restore();
}

export function bombArt(c,g){
 const pulse=.5+.5*Math.cos(21*g.life-5*g.life*g.life);
 const speed=Math.hypot(g.vx,g.vy)||1;
 const angle=Math.atan2(g.vy,g.vx);
 c.save();c.translate(g.x,g.y);
 dot(c,2,5,12,"#07132255");
 glow(c,0,0,28+7*pulse,g.life<.48?"#ff280dbb":"#ffb32a80");
 c.rotate(angle);
 for(let i=1;i<=5;i++){
   const x=-i*Math.min(8,speed*.016);
   dot(c,x,Math.sin(i+g.life*23)*2,6-i,"rgba(255,157,48,"+(.55-i*.09)+")");
 }
 c.rotate(g.life*10);
 dot(c,0,0,12,ink);dot(c,0,0,10,"#53657a");dot(c,1,1,9,"#152638");
 line(c,-7,-6,5,-8,"#aac6dc",1.6);
 line(c,-9,3,9,3,gold,3);
 dot(c,0,0,6,ink);dot(c,0,0,3+pulse,g.life<.48?"#ff4328":gold);
 dot(c,-1,-1,1.8,"#fffada");
 line(c,6,-6,11,-11,ink,5);line(c,6,-6,11,-11,gold,2);
 for(let i=0;i<5;i++){
   const a=tau*i/5+g.life*14;
   line(c,11,-11,11+(4+3*pulse)*Math.cos(a),-11+(4+3*pulse)*Math.sin(a),"#fff5b4",1.5);
 }
 c.restore();
}

export function shockwave(c,blast){
 const t=1-blast.life/blast.max,r=blast.r,k=1-(1-t)**3;
 c.save();c.translate(blast.x,blast.y);
 c.globalAlpha=(1-t)**1.4;
 glow(c,0,0,r*(.42+.5*k),"#ff7219b0");
 if(t<.32)glow(c,0,0,r*.38,"#fff9c6ef");
 // Secondary pressure front with cooling brass fragments.
 c.beginPath();c.arc(0,0,r*k*.82,0,tau);
 c.strokeStyle="#ffe7a572";c.lineWidth=2+7*(1-t);c.stroke();
 for(let i=0;i<12;i++){
   c.rotate(tau/12);
   const d=r*(.16+.76*t)*(.8+.2*Math.cos(i*17));
   line(c,d,0,d+8*(1-t),3,i%2?gold:"#fff7bf",2);
 }
 c.lineCap="round";
 for(let i=0;i<16;i++){
   c.rotate(tau/16);
   const length=r*(.55+.33*Math.sin(13*i)**2);
   const d=length*k;
   line(c,d*(.46+.5*t),0,d,0,i%2?gold:"#ff6936",2+3*(1-t));
   dot(c,d,0,2.4,"#fffbdd");
   if(i%2)dot(c,d*.7,6,6+17*t,"#3928384d");
   c.beginPath();c.arc(0,0,r*(.14+.86*k),.02,.34);
   c.lineWidth=1.5+5*(1-t);c.strokeStyle=i%2?"#ffb245":"#fff6b8";c.stroke();
 }
 c.restore();
}

function fallbackBeast(c,f,t){
 c.save();c.translate(f.x,f.y);c.rotate(f.angle);c.scale(f.r/40,f.r/40);
 const bite=Math.sin((f.bite||0)/.36*Math.PI);
 glow(c,0,0,78,"#ff341584");
 for(let i=-3;i<=3;i++){
   const k=i*10+Math.sin(t*8+i)*8;
   for(let j=0;j<9;j++){
     const x=-19-j*5,y=k+Math.sin(j*.7+t*6+i)*7;
     dot(c,x,y,10-j*.8,ink);dot(c,x,y,8-j*.8,"#195269");dot(c,x,y,2,"#f28460");
   }
 }
 dot(c,0,0,42,ink);dot(c,-1,0,38,"#277789");dot(c,20,0,28,"#3b0d27");
 for(const d of [-1,1]){
   c.save();c.rotate(d*bite*.56);
   poly(c,"#112537",-37,d*39,-23,d*4,51,d*5,35,d*29,10,d*40);
   poly(c,"#358592",-32,d*35,-15,d*9,47,d*8,23,d*30);
   for(let i=0;i<5;i++)poly(c,"#ffeeab",i*9,d*10,i*9+8,d*9,i*9+5,d*(-3+i));
   dot(c,4,d*22,10,ink);dot(c,7,d*22,7,"#ff6530");dot(c,9,d*22,4,gold);
   poly(c,"#efb567",0,d*31,-39,d*54,-20,d*26);
   c.restore();
 }
 line(c,-20,-28,-20,28,"#b6364c",12);skull(c,-21,0,.7);c.restore();
}
const beastAtlas=new Image();
beastAtlas.src=new URL("../img/keelbreaker.png",import.meta.url).href;
// Decode and downsample each moving part once instead of scaling a 627px
// crop for each tentacle in both the arena and the versus portrait.
const beastParts=[];
beastAtlas.decode?.().then(async()=>{
  if(!window.createImageBitmap)return;
  const w=beastAtlas.naturalWidth/2,h=beastAtlas.naturalHeight/2;
  for(const [index,width,height] of [[0,178,178],[1,178,178],[2,112,123],[3,64,100]]){
    const scale=Math.min(w/width,Math.max(1.5,Math.min(devicePixelRatio,2)*Math.max(1,innerHeight/800)));
    beastParts[index]=await createImageBitmap(beastAtlas,index%2*w,(index>>1)*h,w,h,{
      resizeWidth:Math.ceil(width*scale),resizeHeight:Math.ceil(height*scale),resizeQuality:"high"
    });
  }
}).catch(()=>{});

// Sprite pivots are in deck coordinates. Only the core collides with cover.
export function seaBeast(c,f,t,enraged=false,calm=false){
  if(!beastAtlas.naturalWidth)return fallbackBeast(c,f,t);
  const w=beastAtlas.naturalWidth/2,h=beastAtlas.naturalHeight/2;
  const sprite=(col,row,x,y,width,height)=>{
    const part=beastParts[row*2+col];
    if(part)c.drawImage(part,x,y,width,height);
    else c.drawImage(beastAtlas,col*w,row*h,w,h,x,y,width,height);
  };
  const phase=1-(f.bite||0)/.36;
  const bite=Math.sin(Math.PI*phase);
  const stride=f.moving?Math.sin(t*13):0;
  const pulse=calm?0:Math.sin(t*(enraged?7:3));
  const size=f.monster?1:f.r/40;
  c.save();
  c.translate(f.x,f.y);
  c.rotate(f.angle-Math.PI/2);
  c.scale(size,size);
  c.beginPath();c.ellipse(0,6,91,76,0,0,tau);
  c.fillStyle="#100b22a0";c.fill();
  glow(c,0,0,133+6*pulse,enraged?"#ff2806ca":"#17daff51");

  for(const side of [-1,1]){
    c.save();
    c.scale(side,1);
    // Each tentacle swings from the back of the carapace.
    for(let i=0;i<3;i++){
      const wave=Math.sin(t*(f.moving?6:3)+i*2+side);
      c.save();
      c.translate(25+i*9,-31+i*19);
      c.rotate(.2+i*.65+.16*wave-.22*bite);
      sprite(1,1,-17,-89+wave*5,64,100);
      c.restore();
    }
    const step=side*stride;
    c.translate(62+step*4,2+step*12+16*bite);
    c.rotate(-.27+.14*step+.4*bite);
    c.scale(-1,1);
    sprite(0,1,-56,-39,112,123);
    c.restore();
  }

  c.translate(0,5*stride*stride+11*bite);
  const breath=1+.016*pulse;
  c.scale(breath,breath);
  const open=phase>.12&&phase<.77;
  sprite(open?1:0,0,-89,-89,178,178);
  if(open){
    glow(c,0,61,38,"#ff6500bd");
    if(f.devouring){
      for(let i=0;i<12;i++){
        const a=i*tau/12+t*6,r=60*(1-phase);
        dot(c,Math.cos(a)*r,61+Math.sin(a)*r,2.4,gold);
      }
    }
  }
  for(const d of [-1,1]){
    const x=d*18,y=open?34:42;
    glow(c,x,y,enraged?23+pulse*3:9,enraged?"#ff1000ff":"#ff8b1177");
    if(enraged)line(c,x-3*d,y+1,x+3*d,y-2,"#ffdec6",2);
  }
  c.restore();
}
