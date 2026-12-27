// Hard cover and the compass court are baked into the same high-resolution
// terrain tiles as the shore. Every parapet uses its simulation footprint.
import {paint} from "./harbor-sprites.js";

const tau=Math.PI*2;
function field(c,y,height,...colors){
  const g=c.createLinearGradient(0,y,0,y+height);
  colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));
  return g;
}
function patch(c,fill,...coords){
  c.beginPath();
  for(let i=0;i<coords.length;i+=2)c.lineTo(coords[i],coords[i+1]);
  c.closePath();c.fillStyle=fill;c.fill();
}
function arc(c,r,w,color,start=0,end=tau){
  c.beginPath();c.arc(0,0,r,start,end);
  c.lineWidth=w;c.strokeStyle=color;c.stroke();
}

function stair(c,sign,pool){
  c.save();
  c.scale(1,sign);
  pool(c,0,155,90,54,"#08152adf");
  // Flared stair at the lip of the bowl. Risers face the camera at the
  // far gate, while the near gate exposes the pale tread noses.
  for(let i=0;i<9;i++){
    const y=128+i*5.9,w=55-i*.94;
    const stone=field(c,y,6,...(sign<0?["#1c344f","#617e9d","#a4bdd2"]:["#829dbb","#526d91","#364461"]));
    patch(c,"#142c44",-w,y-1,w,y-1,w-1,y+6,-w+1,y+6);
    patch(c,stone,-w+1,y+1,w-1,y+1,w-2,y+5.9,-w+2,y+5.9);
    c.fillStyle="#182b486a";
    for(let n=0;n<3;n++)c.fillRect((n-1)*32+(i%2?7:-7),y+1,.49,5);
    for(const d of [-1,1]){
      const x=d*w;
      c.fillStyle="#13273e";c.fillRect(x-4,y-1,8,7.3);
      c.fillStyle="#6a839c";c.fillRect(x-3,y,6,6);
      c.fillStyle="#d2a360";c.fillRect(x-.65,y,1.3,6.2);
    }
  }
  c.restore();
}

export function compassCourt(c,x,y,stone,pool,paintSteps=true){
  c.save();c.translate(x,y);
  c.save();c.scale(1,.77);c.lineCap='butt';
  c.beginPath();c.arc(0,0,211,0,tau);c.clip();
  c.fillStyle=stone;c.fillRect(-214,-214,428,428);
  const shade=c.createRadialGradient(0,0,48,0,0,211);
  for(const [n,col] of [[0,"#347c9b8a"],[.58,"#2451848c"],[.74,"#223b62a1"],[.91,"#071932e0"],[1,"#040e20"]])shade.addColorStop(n,col);
  c.fillStyle=shade;c.fillRect(-215,-215,430,430);
  for(let i=0;i<64;i++){
    const t=i*tau/64;
    arc(c,171,13,"#122a43bf",t,t+tau/64-.01);
    arc(c,170,11,"#54759099",t,t+tau/64-.012);
    arc(c,165,.85,"#a4c4d6ab",t,t+tau/64-.012);
  }
  arc(c,151,.9,"#65c5cb66");
  c.scale(.69,.69);
  arc(c,121,7,"#182c46");arc(c,121,3.8,"#8d7256");arc(c,122,.8,"#f1ce92");
  arc(c,110,15,"#12324aba");
  for(let i=0;i<48;i++){
    const a=i*tau/48;
    arc(c,110,i%6===0?11:5,i%6===0?"#97eef3":"#6093a9",a-.011,a+.011);
    arc(c,112,3,"#ae895a",a+.058,a+.068);
  }
  arc(c,101,1,"#6ee7f288");
  arc(c,70,53,"#0f426782");
  const sun=field(c,-139,142,"#ffdf95","#b17c42","#f9d99e","#9c764d");
  const shadeGold=field(c,-139,142,"#906f49","#47394a","#907954","#584842");
  for(let i=0;i<8;i++){
    c.rotate(tau/8);
    const reach=i%2?139:84;
    patch(c,"#112237",-10,-17,0,-reach-3,10,-17,0,0);
    patch(c,sun,-8,-19,0,-reach,0,-18);
    patch(c,shadeGold,0,-18,0,-reach,8,-19);
    patch(c,"#ffe3ab",-8,-19,0,-reach,-6.8,-19);
  }
  arc(c,23,9,"#10263d");arc(c,24,3,"#d4a875");arc(c,20,1.5,"#5adda9");
  c.beginPath();c.arc(0,0,19,0,tau);c.fillStyle="#0d364a";c.fill();
  c.lineCap="round";
  // Empty socket for a later objective. No interactable loot here.
  c.strokeStyle="#f2c787";c.lineWidth=2;
  c.beginPath();c.moveTo(0,-7);c.lineTo(0,12);c.moveTo(-7,-3);c.lineTo(7,-3);
  c.moveTo(-12,3);c.quadraticCurveTo(-9,9,0,12);c.quadraticCurveTo(9,9,12,3);c.stroke();
  c.beginPath();c.arc(0,-10,3.6,0,tau);c.stroke();
  c.restore();
  if(paintSteps)for(const sign of [-1,1])stair(c,sign,pool);
  c.beginPath();c.ellipse(0,0,131,102,0,0,tau);
  for(const sign of [-1,1])c.rect(-50,sign*154-26,100,52);
  c.clip();c.globalAlpha=.46;c.globalCompositeOperation="soft-light";
  c.fillStyle=stone;c.fillRect(-134,-182,268,364);
  c.restore();
}

// Each ruin follows its actual collision footprint. Break the ends up
// into separate courses so long stretches don't read as mirrored tiles.
export function parapet(c,x,y,w,h,flip,pool){
  c.save();c.translate(x,y);
  pool(c,0,6,w*.95+10,h*.85+15,"#050d23f3");
  if(w>=h){
    const count=Math.ceil(w/85),step=w/count;
    c.filter="brightness(.84) saturate(.8)";
    for(let i=0;i<count;i++){
      const u=step*(i+.5)-w*.5;
      paint(c,"forest",8,u,h*.5+4,step+8,Math.min(50,step*.6+6),flip);
    }
    c.filter="none";
  }else{
    const n=Math.ceil(h/18);
    for(let i=0;i<n;i++){
      const u=2.1*Math.sin(x+y+i*17),v=(i+1)*h/n-h*.5;
      paint(c,"cursed-isle",4+i%2,u,v+3,w+14,32,!!(i%2));
      if(i%3===0||i===n-1)paint(c,"grove",6,-u,v,21,35,flip);
      paint(c,"greenwake",3+i%4,(i%2?1:-1)*w*.45,v+5,18,12);
    }
  }
  c.restore();
}
