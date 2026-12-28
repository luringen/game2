import {riftVictory} from "./nautical-hud.js";
import {rankOf,ranks} from "./ranks.js";
import {sfx,stormFade} from "./audio.js";
import {skull} from "./pirate.js";

const tau=Math.PI*2, gold="#ffe2a1", aqua="#74fff1";
const sat=x=>Math.min(1,Math.max(0,x));
const rise=x=>1-(1-sat(x))**3;
function line(c,x,y,u,v,col,w=1){
  c.strokeStyle=col;c.lineWidth=w;c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke();
}
function oval(c,x,y,a,b,col,stroke,width=1){
  c.beginPath();c.ellipse(x,y,a,b,0,0,tau);
  if(col){c.fillStyle=col;c.fill()}
  if(stroke){c.lineWidth=width;c.strokeStyle=stroke;c.stroke()}
}
function label(c,s,x,y,n,color,width=800,face="Fredoka,sans-serif"){
  c.textAlign="center";c.textBaseline="middle";c.font="900 "+n+"px "+face;
  c.lineWidth=4;c.strokeStyle="#020c1dbb";c.strokeText(s,x,y,width);
  c.fillStyle=color;c.fillText(s,x,y,width);
}

// Narrow ship lettering, drawn consistently without system fonts.
const scoreGlyphs=Object.fromEntries(Object.entries({
  M:"M0 100 V0 L16 52 L32 0 V100",Z:"M0 0 H32 L0 100 H32",
  B:"M0 0 H20 Q32 0 32 12 V37 Q32 50 20 50 H0 M20 50 Q32 50 32 63 V88 Q32 100 20 100 H0 V0",
  U:"M0 0 V90 Q0 100 16 100 T32 90 V0",
  P:"M0 100 V0 H22 Q32 0 32 10 V42 Q32 52 22 52 H0",
  K:"M0 0 V100 M32 0 L0 53 L32 100",
  G:"M32 20 V10 Q32 0 22 0 H10 Q0 0 0 10 V90 Q0 100 10 100 H22 Q32 100 32 90 V55 H20",
  V:"M0 0 L12 100 H20 L32 0",I:"M16 0 V100",
  C:"M32 20 V10 Q32 0 22 0 H10 Q0 0 0 10 V90 Q0 100 10 100 H22 Q32 100 32 90 V80",
  T:"M0 0 H32 M16 0 V100",O:"M10 0 H22 Q32 0 32 10 V90 Q32 100 22 100 H10 Q0 100 0 90 V10 Q0 0 10 0Z",
  R:"M0 100 V0 H22 Q32 0 32 10 V40 Q32 50 22 50 H0 M16 50 L33 100",
  Y:"M0 0 L16 48 L32 0 M16 48 V100","!":"M16 0 V69 M16 96 V100",
  D:"M0 0 H15 Q32 0 32 17 V83 Q32 100 15 100 H0Z",
  E:"M32 0 H0 V100 H32 M0 49 H26",F:"M32 0 H0 V100 M0 49 H26",
  A:"M0 100 L13 0 H19 L32 100 M6 62 H26",
  L:"M0 0 V100 H32",S:"M32 18 V10 Q32 0 22 0 H10 Q0 0 0 10 V32 Q0 40 16 50 T32 68 V90 Q32 100 22 100 H10 Q0 100 0 90 V82",
  N:"M0 100 V0 L32 100 V0",W:"M0 0 L6 100 L16 45 L26 100 L32 0"
}).map(([key,path])=>[key,new Path2D(path)]));
function inscription(c,word,y,size,ink,glow){
  const advance=ch=>"I!".includes(ch)?30:ch===" "?35:56;
  c.save();c.translate(0,y);c.scale(size/100,size/100);c.transform(1,0,-.22,1,0,0);
  c.translate(-[...word].reduce((w,ch)=>w+advance(ch),0)/2,-50);
  c.lineWidth=15;c.lineJoin="round";c.lineCap="round";
  c.shadowColor=glow;c.shadowBlur=size*.13;c.strokeStyle=ink;
  for(const ch of word){
    const dx=advance(ch)/2-16;
    c.translate(dx,0);
    if(ch!==" ")c.stroke(scoreGlyphs[ch]);
    c.translate(advance(ch)-dx,0);
  }
  c.restore();
}

export function finalScore(c,g){
  const r=g.score,w=g.cssW,h=g.cssH,t=Math.max(0,4-g.remaining);
  if(!r)return;
  const row=r.rows.find(p=>p.id===g.netId);
  if(!row)return;
  const win=r.winners.includes(row.id),color=r.draw?aqua:win?gold:"#ff6a5a";
  const title=r.draw?"DRAW":win?"VICTORY!":"DEFEAT";
  const sub=["dm","dm2","deck","pit"].includes(r.mode)?(r.mode==="dm2"||r.mode==="pit"?"DEATHMATCH 2":"DEATHMATCH")+"   /   "+(r.draw?"TIED":r.title.toUpperCase()+" WINS"):
    r.mode==="ctf"?row.team.toUpperCase()+" CREW   /   "+r.detail.toUpperCase():
    r.mode==="harbor"||r.mode==="maelstrom"?"CAMPAIGN   /   "+row.objective+" GOLD SECURED":
    r.mode==="hill"?"KING OF THE HILL   /   "+row.objective.toFixed(1)+" PTS":
    row.id===r.hunter?"KRAKEN   /   "+row.objective+" LIVES TAKEN":"CREW   /   "+row.damage+" DAMAGE";
  c.save();
  const fade=c.createRadialGradient(w/2,h*.46,0,w/2,h*.46,Math.hypot(w,h)*.54);
  fade.addColorStop(0,"#031222a6");fade.addColorStop(1,"#010919db");
  c.fillStyle=fade;c.fillRect(0,0,w,h);
  if(r.mode==="harbor"||r.mode==="maelstrom"||r.mode==="trial"){riftVictory(c,g,r,t);c.restore();return}
  c.translate(w/2,h*.48);
  const k=Math.min(w/810,h/490,1.48);c.scale(k,k);
  c.globalAlpha=rise(t*3);
  const z=g.calm?1:1+.32*(1-rise(t*2.7));
  c.save();c.translate(0,-140);c.scale(z,z);
  inscription(c,title,0,82,r.draw?aqua:win?"#ffc139":"#ff103e",win?"#ff8811":color);
  c.restore();
  inscription(c,"FINAL SCORE",-60,21,"white",color);
  const reach=w/(2*k),open=rise((t-.16)*3);
  c.save();c.translate(0,53);c.transform(1,0,-.15,1,0,0);
  for(const side of [-1,1]){
    c.save();c.scale(side,1);
    const tint=side<0?"#5376ff":"#ff394f";
    const band=c.createLinearGradient(0,0,reach,0);
    band.addColorStop(0,tint+"bb");band.addColorStop(.4,tint+"60");band.addColorStop(1,tint+"15");
    c.globalAlpha=open;c.fillStyle=band;c.fillRect(0,-78,reach*open+14,156);
    for(const y of [-78,78])line(c,0,y,reach*open+14,y,tint,1.5);
    c.shadowColor=tint;c.shadowBlur=16;
    line(c,side*3,-94,side*3,94,tint,7);
    for(let i=1;i<=38;i++){
      const u=(i*.618+(g.calm?0:t*.29))%1;
      c.globalAlpha=open*(1-u)*.85;
      oval(c,u*310,Math.sin(i*71+u*3)*74,1+i%3,1+i%3,i%4?tint:"white");
    }
    c.restore();
  }
  c.globalAlpha=open;c.shadowBlur=12;c.shadowColor="white";
  line(c,0,-91,0,91,"white",3);c.restore();
  [row.frags,row.deaths].forEach((value,i)=>{
    const a=rise((t-.28-i*.07)*3);
    c.save();c.globalAlpha=a;c.translate(i?99:-99,38+12*(1-a));
    c.shadowColor=i?"#ff3455":"#528fff";c.shadowBlur=18;
    c.transform(.72,0,-.2,1,0,0);
    c.font="900 112px Arial,sans-serif";c.textAlign="center";c.textBaseline="middle";
    c.fillStyle="white";c.fillText(String(value),0,0,184);
    c.restore();
    c.globalAlpha=a;label(c,i?"DEATHS":"KILLS",i?99:-99,105,19,"white");
  });
  c.globalAlpha=rise((t-.48)*3);
  label(c,"K/D   "+(row.frags/Math.max(1,row.deaths)).toFixed(2),0,164,29,color);
  label(c,sub,0,202,18,"#eefbff",710);
  c.restore();
  if(t>3.47){
    const u=sat((t-3.47)/.53);
    c.fillStyle="#020b18";c.fillRect(0,0,w,h*u*u*.51);c.fillRect(0,h,w,-h*u*u*.51);
  }
}

function captain(c,t){
  c.save();c.rotate(.06*Math.sin(t*5));
  // Swept tricorn, brass edging, red bandanna, ring and braided beard.
  oval(c,0,0,48,48,"#06263c",gold,3);
  oval(c,0,3,33,36,"#cb7343","#36182a",3);
  oval(c,-33,17,6,9,null,"#ffca55",4);
  line(c,-29,-14,22,10,"#211124",6);
  oval(c,-13,1,13,11,"#160f20","#783728",2);
  oval(c,14,2,7,6,"white");oval(c,13,2,3,5,"#201024");
  line(c,7,-4,24,-10,"#391c21",5);
  for(let i=-3;i<=3;i++){
    const y=32-Math.abs(i)*3;
    oval(c,i*8,y,9,20,"#4b2429");line(c,i*8,y,i*8+1,y+12,"#89432d",3);
  }
  oval(c,0,24,12,4+4*Math.abs(Math.sin(t*16)),"#170e1b");
  line(c,-9,21,6,21,"#fff2c0",4);
  line(c,-33,-15,34,-18,"#c32c34",12);
  c.beginPath();c.moveTo(-38,-17);c.lineTo(-54,-44);c.quadraticCurveTo(-31,-39,-25,-51);
  c.quadraticCurveTo(0,-80,25,-51);c.lineTo(53,-43);c.lineTo(36,-20);c.closePath();
  c.fillStyle="#112033";c.fill();c.strokeStyle=gold;c.lineWidth=3;c.stroke();
  skull(c,0,-40,.66);c.restore();
}

function tentacle(c,x,y,age){
  if(age<0){
    c.save();c.setLineDash([12,6]);c.lineDashOffset=age*54;
    oval(c,x,y,93,93,"#f512293c","#ff543c",4);c.restore();
    oval(c,x,y,93*sat(1+age/1.25),93*sat(1+age/1.25),"#ff301840","#ffaca1",2);
    label(c,"!",x,y,36,"white");return;
  }
  c.save();c.translate(x,y);c.globalAlpha=sat((1.05-age)*3);
  const side=x%2?1:-1;c.scale(side,1);
  oval(c,0,0,20+age*95,16+age*66,"#6ee9ff24","#a1ffff",4);
  c.save();c.rotate(.48*Math.sin(age*5));
  const retract=1-rise((age-.54)/.54);
  c.scale(retract,retract);
  for(let i=0;i<27;i++){
    const u=i/26,px=115*u+24*Math.sin(u*6)*u,
      py=-145*Math.sin(u*2.7)*(.48+age)+85*u*age,r=24-15*u;
    oval(c,px,py,r,r,"#241635");
    oval(c,px+2,py-4,r*.86,r*.86,i%3?"#73327b":"#874999");
    oval(c,px+7,py-6,r*.47,r*.48,"#b664ad");
    if(i%3===0)oval(c,px-r*.47,py,r*.29,r*.25,"#641a57","#ffabbd",3);
  }
  c.restore();
  for(let i=1;i<=34;i++){
    const a=i*2.4,r=(46+i%8*10)*age;
    oval(c,r*Math.cos(a),r*Math.sin(a)-Math.sin(age*3)*(25+i%7*9),2+i%3,4,i%2?aqua:"white");
  }
  c.restore();
}
export function stormDeck(c,weather){
  if(!weather)return;
  const [t,slams,swirls]=weather;
  c.save();
  for(const [x,y] of swirls){
    c.globalAlpha=sat((t-4.5)/2)*stormFade(t,weather[3]);
    oval(c,x,y,42,42,"#05344b93",aqua,2);
    for(let i=0;i<24;i++){
      const u=(i*.618+t*1.1)%1,angle=i*4+t*8,r=23+u*48;
      const px=x+r*Math.cos(angle),py=y-99*u+r*.29*Math.sin(angle);
      oval(c,px,py,6+u*8,5+u*4,"#bfecff19");
      oval(c,px,py,1.8,2,"#bdf9ffb5");
    }
    for(let i=0;i<13;i++){
      const u=i/13,r=16+40*u,dx=x+11*Math.sin(t*5+u*5),dy=y-92*u;
      const a=i+t*7;
      c.beginPath();c.ellipse(dx,dy,r,r*.37,0,a,a+4.4);
      c.strokeStyle=i%2?"#affcffd0":"#4dcce3ac";c.lineWidth=2+5*u;c.stroke();
      oval(c,dx+r*Math.cos(a),dy+r*.37*Math.sin(a),3,3,"white");
    }
  }
  c.globalAlpha=1;
  for(const [x,y,at] of slams)tentacle(c,x,y,t-at);
  c.restore();
}
export function lift(c,f){
  if(f.brine&&!f.stun){
    oval(c,f.x,f.y+12,32,14,"#43bfff33",aqua,2);
    label(c,"SLOWED",f.x,f.y-76,14,aqua);
  }
  if(!f.stun)return;
  const h=94*Math.sin(Math.PI*sat((f.stun-.7)/2));
  oval(c,f.x,f.y,26,12,"#05132c91");
  c.translate(0,-h);label(c,f.stun>.7?"AIRBORNE":"STUNNED",f.x,f.y-79,17,gold);
}

export function seaSpray(c,g,left,top,width,height){
  if(!g.weather||g.calm)return;
  const t=g.weather[0];
  c.save();c.globalAlpha=sat((t-4)/3)*stormFade(t,g.weather?.[3]);
  for(let i=0;i<60;i++){
    const u=(i*.39+t*.46)%1,x=left+width*((i*.618+t*.12)%1),y=top+height*((i*.371+u*.06)%1);
    c.beginPath();c.moveTo(x-70,y);c.quadraticCurveTo(x,y-38*u,x+62,y-5);
    c.strokeStyle="#caffff66";c.lineWidth=6*(1-u);c.stroke();
    for(let n=0;n<4;n++)oval(c,x+n*10,y-u*7*n,3,2,"#bdf9ff83");
  }
  c.restore();
}
export function atmosphere(c,g){
  const w=g.cssW,h=g.cssH,t=g.weather?.[0]||0;
  if(!t&&!g.slow)return;
  const force=sat((t-4)/3)*stormFade(t,g.weather?.[3]),slow=sat((g.slow||0)/3);
  c.save();
  c.fillStyle="rgba(5,15,37,"+((g.mode==="dm"?.08:.39)*force+.42*slow)+")";c.fillRect(0,0,w,h);
  const grad=c.createRadialGradient(w/2,h/2,1,w/2,h/2,Math.hypot(w,h)/2);
  grad.addColorStop(0,"#fff4c72b");grad.addColorStop(.58,"#121c3000");grad.addColorStop(1,"#000521d9");
  c.globalAlpha=Math.max(force,slow);c.fillStyle=grad;c.fillRect(0,0,w,h);
  if(slow){
    c.globalCompositeOperation="saturation";c.fillStyle="#888";c.globalAlpha=.38*slow;c.fillRect(0,0,w,h);
  }
  if(force){
    c.globalAlpha=force;
    for(let i=0;i<5;i++){
      const x=((i*.618+(g.calm?0:t*.06))%1*1.6-.3)*w,y=h*(.12+i*.19);
      const fog=c.createRadialGradient(x,y,0,x,y,w*.28);
      fog.addColorStop(0,"#a5e7ff29");fog.addColorStop(1,"#85dcff00");
      c.fillStyle=fog;c.fillRect(x-w*.28,0,w*.56,h);
    }
    if(!g.calm){
      if(g.mode!=="dm"&&t%6<.15){c.fillStyle="#befaff25";c.fillRect(0,0,w,h)}
      for(let i=0;i<(g.input?.touch?46:96);i++){
        const x=(i*.618+t*(.81+i%4*.11))%1*w,y=(i*.803+t*.42)%1*h;
        line(c,x,y,x+16+i%25,y+9,"#d1ffff58",1);
        if(i%9===0)line(c,x,y,x+10*Math.sin(t*7+i),y+9*Math.cos(t*7+i),"#e4ad6f",4);
      }
    }
  }
  c.restore();
}
export function warning(c,g){
  const t=g.weather?.[0];if(!t||t>=5)return;
  c.save();c.globalAlpha=Math.min(rise(t*3),sat((5-t)*2));
  c.translate(g.cssW/2,g.cssH*.3);
  const k=Math.min(1,g.cssW/620,g.cssH/440)*(g.calm?1:.86+.14*rise(t*3));
  c.scale(k,k);c.fillStyle="#05182bed";c.strokeStyle=gold;c.lineWidth=2;
  c.beginPath();c.roundRect(-231,-42,495,84,20);c.fill();c.stroke();
  label(c,"KRAKEN'S WRATH",34,-15,24,gold);
  label(c,"Brace yourselves, ye scallywags! The Kraken awakens!",36,15,16,"white",419);
  c.translate(-218,0);captain(c,g.calm?0:t);c.restore();
}
export function forecast(g,msg){
  const t=msg.weather?.[0],last=g.weather?.[0]??-1;
  g.weather=msg.weather;
  g.slow=msg.slow||0;
  sfx.cinematic(g.slow>0,t,msg.weather?.[3]);
  if(t==null)return;
  if(t>=4.5&&Math.floor(t/6)!==Math.floor(last/6))sfx.rumble();
  for(const [x,y,at] of msg.weather[1]){
    if(t>=at&&last<at){
      g.spark(x,y,"#aaffff",14);sfx.pulse(93,.45,.25);
      if(!g.calm&&Math.hypot(x-g.player.x,y-g.player.y)<330)g.shake=4;
    }
  }
}

export function rankScreen(c,g){
  const {result,rating,guest,progressAt}=g.victory;
  const w=g.cssW,h=g.cssH,room=Math.max(100,h-86);
  const total=guest?null:rating?.total??g.player?.rating;
  const ranked=!guest&&result.ranked;
  const delta=ranked&&rating?.total!=null?rating.points:0;
  const [name,metal,symbol]=total==null?["Unranked",aqua,"⚓"]:rankOf(total);
  const next=total==null?null:ranks[Math.floor(total/500)+1];
  const promotion=delta>0&&rankOf(total-delta)!==rankOf(total);
  const win=result.winners.includes(g.netId);
  const status=guest?"Guest match · Sign in to earn SR":!ranked?"Unranked match":
    !rating?"Saving SR…":rating.total==null?"Could not save SR":promotion?"RANK UP!":"RANK PROGRESS";
  const u=g.calm?1:rise((g.time-progressAt)*1.3);
  c.save();
  const bg=c.createRadialGradient(w/2,room*.48,0,w/2,room*.48,Math.hypot(w,h)*.6);
  bg.addColorStop(0,"#265890");bg.addColorStop(.38,"#102846");bg.addColorStop(1,"#040e20");
  c.fillStyle=bg;c.fillRect(0,0,w,h);
  const k=Math.min(w/760,room/550,1.7);
  c.translate(w/2,room/2);c.scale(k,k);
  for(let i=1;i<=5;i++)oval(c,0,-12,110*i,110*i,null,"#81deff0c",13);
  c.save();c.translate(-152,-210);
  inscription(c,"RANK PROGRESSION",0,44,"#cfeaff","#4387ba");
  inscription(c,result.draw?"DRAW":win?"VICTORY!":"DEFEAT",54,28,result.draw?aqua:win?gold:"#ff5571","#132942");
  c.restore();
  label(c,total==null?"— SR":total+" SR",238,-212,43,metal,228);
  label(c,ranked&&rating?.total==null?status:"SR CHANGE   "+(delta>0?"+":"")+delta,238,-162,21,aqua,230);
  c.save();c.translate(0,-25);c.scale(.88+.12*u,.88+.12*u);
  const sheen=c.createLinearGradient(0,-100,0,105);
  ["#ffffff",metal,"#355271",metal,"#ffffff"].forEach((col,i)=>sheen.addColorStop(i/4,col));
  const plate=(points,fill)=>{
    c.beginPath();for(const [x,y] of points)c.lineTo(x,y);
    c.closePath();c.fillStyle=fill;c.fill();c.strokeStyle="#ddfaffaa";c.lineWidth=2;c.stroke();
  };
  c.shadowBlur=22;c.shadowColor=metal+"88";
  for(const d of [-1,1]){
    c.save();c.scale(d,1);
    plate([[51,-18],[161,-65],[138,-20],[55,17]],sheen);
    plate([[49,30],[128,-4],[102,32],[44,62]],sheen);
    c.restore();
  }
  plate([[0,-102],[78,-56],[63,39],[0,105],[-63,39],[-78,-56]],sheen);
  c.shadowBlur=0;
  plate([[0,-82],[59,-45],[46,30],[0,79],[-46,30],[-59,-45]],"#091b37");
  for(let i=0;i<16;i++){
    const a=i*tau/16;
    line(c,31*Math.cos(a),31*Math.sin(a)-6,43*Math.cos(a),43*Math.sin(a)-6,metal,i%4?1:4);
  }
  label(c,symbol,0,-5,46,metal,55,"sans-serif");
  c.restore();
  inscription(c,name.toUpperCase(),110,36,metal,"#071522");
  label(c,status+(next?"   ·   "+Math.floor(total%500/5)+"%":""),0,166,22,"white",630);
  if(total!=null){
    const end=next?total%500/500:1,start=next?Math.max(0,end-delta/500):1;
    c.beginPath();c.roundRect(-292,193,584,19,10);c.fillStyle="#041129";c.fill();
    c.save();c.clip();c.fillStyle=aqua;c.fillRect(-292,193,584*(start+(end-start)*u),19);
    c.fillStyle=metal;c.fillRect(-292,193,584*start,19);c.restore();
    label(c,next?(500-total%500)+" SR to "+next[0]:"Highest rank reached",0,242,20,"#d4eaff");
  }
  c.restore();
}
