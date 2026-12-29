// The supplied artwork is a sprite source. Only the crest, clock and empty
// brass fittings cover the last live frame. Time is the server score clock.
const art=new Image();
art.fetchPriority="low";
export function prepareBell(){
  if(!art.src)art.src="img/entry/hourglass.webp";
}
const sat=x=>Math.min(1,Math.max(0,x));
const rise=t=>1-(1-sat(t))**3;
const crest=new Path2D(`M275 439 C345 428 337 331 406 331 L469 330
 Q515 320 523 296 Q535 273 554 279 C595 296 604 223 670 259 L702 287
 L692 267 L736 262 Q740 225 757 208 L730 179 L746 164 L774 193
 Q798 174 826 172 L827 132 H845 L847 172 Q879 176 898 193
 L926 166 L941 181 L912 207 Q935 233 936 262 L979 267 L970 287
 C1034 209 1062 282 1116 279 Q1145 274 1152 302 Q1164 323 1203 330
 L1266 331 C1335 331 1327 428 1397 439 C1331 455 1333 550 1262 550
 H1059 Q1028 573 980 560 Q951 553 922 551 L890 561 L883 592 L846 578
 L826 578 L788 592 L780 561 L746 551 Q708 553 683 561 Q644 573 609 550
 H405 C337 550 341 455 275 439Z`);
function cut(c,path,x,y,w,h){
  c.save();c.clip(path);c.drawImage(art,x,y,w,h,x,y,w,h);c.restore();
}
function flare(c,x,y,w,h,color){
  c.save();c.translate(x,y);c.scale(w,h);
  const light=c.createRadialGradient(0,0,0,0,0,1);
  light.addColorStop(0,"#fff9d8");light.addColorStop(.14,color+"cc");light.addColorStop(1,color+"00");
  c.fillStyle=light;c.fillRect(-1,-1,2,2);c.restore();
}

export function finalBell(c,g){
  prepareBell();
  const w=g.cssW,h=g.cssH,t=Math.max(0,4-g.remaining),still=g.calm;
  const u=still?1:rise(t/.46),scale=Math.min(w/1330,h/940);
  c.save();
  const shade=c.createRadialGradient(w/2,h*.45,0,w/2,h*.45,Math.hypot(w,h)*.54);
  shade.addColorStop(0,"#0107102e");shade.addColorStop(.49,"#01101668");shade.addColorStop(1,"#01070cce");
  c.globalAlpha=u;c.fillStyle=shade;c.fillRect(0,0,w,h);
  c.translate(w/2,h*.46);c.scale(scale,scale);c.translate(-836,-439);
  const loaded=art.naturalWidth>0;
  if(loaded){
    c.save();c.translate(0,439-h*.46/scale);
    cut(c,new Path2D("M726 35L751 27L756 8H916L922 27L947 35L926 43L917 63H847L836 85L824 63H754L746 43Z"),725,6,224,80);
    c.restore();
  }
  c.save();
  const pop=still?1:1+.22*(1-u)-.028*Math.sin(Math.PI*sat((t-.22)/.38));
  c.translate(836,439);c.scale(pop,pop);c.translate(-836,-439);
  if(loaded)cut(c,crest,272,130,1130,466);
  else{
    c.fillStyle="#04131af5";c.fillRect(295,332,1082,214);
    c.fillStyle="#ffd56c";c.textAlign="center";c.font="bold 106px Georgia";c.fillText("TIME IS UP",836,458);
    c.font="bold 30px Georgia";c.fillText("MATCH COMPLETE",836,511);
  }
  c.globalCompositeOperation="lighter";
  if(!still){
    const glow=.5+.3*Math.cos(t*6);
    c.globalAlpha=glow*u;
    flare(c,836,344,222,10,"#f09118");
    flare(c,836,320,43,38,"#ff9b11");
    c.fillStyle="#fff6a3";
    for(let i=0;i<11;i++)c.fillRect(835+Math.sin(i*37+t*11)*2,269+((i*15+t*72)%54),1.6,2.4);
    for(const dir of [-1,1]){
      const x=836+dir*536*rise((t-.15)/.48);
      flare(c,x,439,372,5,"#ffad29");flare(c,x,439,48,18,"#ffb934");
    }
    const sweep=sat((t-.38)/.79);
    c.save();c.clip(crest);
    const x=280+sweep*1200;
    const sheen=c.createLinearGradient(x-105,400,x+105,455);
    sheen.addColorStop(0,"#fac26400");sheen.addColorStop(.5,"#fff6b8a8");sheen.addColorStop(1,"#fac26400");
    c.fillStyle=sheen;c.fillRect(300,330,1060,218);c.restore();
    for(let i=0;i<74;i++){
      const life=(i*.417+t*.58)%1,dir=i%2?1:-1;
      c.globalAlpha=.86*Math.sin(life*Math.PI)*u;
      const x=836+dir*(190+((i*73)%440)+95*life),y=566-(i*137)%250-life*158;
      c.fillStyle=i%3?"#ffbb36":"#fff7b2";c.fillRect(x,y,1+i%4,2+i%2);
    }
  }
  c.restore();
  c.globalAlpha=still?1:rise((t-.33)/.42);
  c.textAlign="center";c.fillStyle="#ffefca";c.font="italic bold 31px Georgia, serif";
  c.shadowColor="#000";c.shadowBlur=8;c.shadowOffsetY=3;
  c.fillText("Calculating final results…",836,640);
  c.shadowBlur=c.shadowOffsetY=0;
  const bar=new Path2D("M513 682L532 668H1139L1159 682L1139 696H532Z");
  c.fillStyle="#f1c36d";c.fill(bar);
  if(loaded)cut(c,bar,512,667,649,30);
  c.fillStyle="#021317";c.fillRect(539,672,594,20);
  const amount=still?sat(t/3.85):sat((t-.52)/3.24);
  if(amount>0){
    c.save();c.beginPath();c.rect(539,674,594*amount,16);c.clip();
    if(loaded)c.drawImage(art,542,674,390,16,539,674,594,16);
    else{c.fillStyle="#00e8cc";c.fillRect(539,674,594,16)}
    c.restore();
    flare(c,539+594*amount,682,36,19,"#12e8e4");
  }
  if(!still&&t>3.74){
    c.globalAlpha=sat((t-3.74)/.26);c.fillStyle="#020c11";
    c.fillRect(836-w/scale,439-h/scale,2*w/scale,2*h/scale);
  }
  c.restore();
}
