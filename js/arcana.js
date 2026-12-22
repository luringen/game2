import {kits} from "./heroes.js";
import {glow} from "./scenery.js";

const tau=2*Math.PI;
function path(c,d,color,width=2,fill=false){
  const p=new Path2D(d);
  if(fill){c.fillStyle=color;c.fill(p)}
  else{c.strokeStyle=color;c.lineWidth=width;c.stroke(p)}
}
function line(c,x,y,u,v,color,w){
  c.strokeStyle=color;c.lineWidth=w;c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke();
}
function circle(c,r,color,w){
  c.beginPath();c.arc(0,0,r,0,tau);c.strokeStyle=color;c.lineWidth=w;c.stroke();
}
function facet(c,color){
  path(c,"M-21 7 L-14 -16 0 -41 18 -13 21 9 2 20Z","#182449",1,true);
  path(c,"M-18 6 L0 -38 16 -11 17 7 0 16Z",color,1,true);
  path(c,"M0 -38 L16 -11 0 14 -5 -8Z","#ffffff95",1,true);
  path(c,"M0 15 L16 -11 17 7Z","#363386",1,true);
}
const missiles=new Set(["orb","gale","harpoon","pulse","spear","ruby","knife","shard","hail","voidball","venom","tide"]);
export function missile(c,k,color,t,r){
  if(!missiles.has(k))return false;
  c.lineCap="round";
  if(k==="pulse"||k==="tide"){
    c.scale(1,r/100);
    for(let i=0;i<3;i++){
      c.translate(-6,0);
      path(c,"M-27 -100 Q32 0 -27 100 Q59 0 -27 -100",i?color+"76":"#fff7dd",2,true);
      path(c,"M-27 -100 Q59 0 -27 100",color,3);
    }
    return true;
  }
  glow(c,0,0,r*2+19,color+"be");
  for(let i=-1;i<=1;i++)line(c,-55+9*i*i,Math.sin(t*21+i)*7,0,i*3,color+"ac",3);
  if(k==="gale"){
    // Spiral vanes and an electrical wake aligned to the projectile heading.
    const flicker=5*Math.sin(t*37);
    c.beginPath();
    c.moveTo(-92,flicker);c.lineTo(-57,-6);c.lineTo(-63,4);
    c.lineTo(-33,flicker-3);c.lineTo(-41,9);c.lineTo(0,0);
    for(const [ink,width] of [["#276dff88",6],["#ccffff",1.7]]){
      c.strokeStyle=ink;c.lineWidth=width;c.stroke();
    }
    c.rotate(t*10);
    for(let i=0;i<3;i++){
      c.rotate(tau/3);
      c.beginPath();c.moveTo(-4,-30);
      c.bezierCurveTo(25,-27,33,-7,7,9);
      c.quadraticCurveTo(21,-15,-4,-30);
      c.fillStyle=i?"#56dcff":"#fff0ab";c.fill();
      c.strokeStyle="#eaffff";c.lineWidth=1.4;c.stroke();
    }
    c.rotate(-t*10);
    path(c,"M5 -15 L-9 2 L-1 1 L-5 15 L10 -4 L2 -2 Z","#ffffff",1,true);
  }else if(k==="orb"){
    c.rotate(t*6);
    for(let j=0;j<4;j++){
      c.rotate(tau/4);path(c,"M0 -26 Q37 -5 5 17 Q26 -6 0 -26",j%2?color:"#efffff",1,true);
    }
    circle(c,13,color,4);circle(c,7,"#180e31",13);
  }else if(k==="ruby"||k==="voidball"){
    c.rotate(t*9);circle(c,r,color,4);
    path(c,"M-13 0 L0 -9 14 0 0 9Z","#fffadf",1,true);
  }else{
    path(c,"M-20 0 L-8 -8 19 0 -8 8Z",color,1,true);
    path(c,"M-17 0 L-8 -6 19 0Z","white",1,true);
    if(k==="harpoon"||k==="spear")path(c,"M-6 -12 L13 0 -6 12",color,3);
  }
  return true;
}
export function magicArt(c,g,t){
  const age=Math.max(0,g.time-g.battleAt);
  for(const [kind,key,x,y,a,d,r,left,duration,stones] of g.battle.magic||[]){
    const color=kits[key].color,u=Math.min(1,Math.max(0,1-(left-age)/duration));
    c.save();c.translate(x,y);c.rotate(a);
    if(kind==="frozen"||kind==="pin"){
      c.rotate(kind==="pin"?Math.PI/4:t*.65);
      const n=kind==="pin"?4:6;
      for(let j=0;j<n;j++){
        c.rotate(tau/n);line(c,26,0,45,0,color,3);
        path(c,"M42 -6 L31 0 42 6","#fffde7",2);
      }
      circle(c,r,color+"99",2);
    }else if(stones){
      c.rotate(-a);
      for(const [sx,sy] of stones){
        c.save();c.translate(sx-x,sy-y);c.scale(1,.7+.3*Math.min(1,u*14));
        glow(c,0,0,35,color+"8e");facet(c,color);c.restore();
      }
      if(kind==="prison")circle(c,r*(1-u),color,4);
    }else if(kind==="link"){
      line(c,0,0,d,0,"#550e2f",5);
      c.setLineDash([6,7]);c.lineDashOffset=-t*50;line(c,0,0,d,0,"#ff7a91",3);
    }else if(kind==="mirror"){
      const grad=c.createLinearGradient(-18,0,18,0);
      grad.addColorStop(0,"#8042ff12");grad.addColorStop(.5,"#f8fffddd");grad.addColorStop(1,"#46ffff26");
      c.fillStyle=grad;c.fillRect(-18,-r,36,r*2);
      for(const j of [-1,1]){line(c,j*11,-r,j*11,r,color,2);c.save();c.translate(0,r*j);c.scale(.65,.65);facet(c,color);c.restore()}
    }else if(kind==="cross"||kind==="kick"){
      if(kind==="kick"){
        c.globalAlpha=1-u;c.beginPath();c.arc(0,0,d*(.5+.5*u),-.88,.88);c.strokeStyle=color;c.lineWidth=14;c.stroke();
      }else for(let j=0;j<2;j++){
        c.rotate(Math.PI/2);line(c,-d,0,d,0,color+"44",r*2);line(c,-d*u,0,d*u,0,color,5);
      }
    }else if(["cut","ray","prism","needle","rift","fracture","omega","chrono","repeat","charge","comet","launch"].includes(kind)){
      const attack=["cut","ray","prism","needle"].includes(kind);
      if(attack)c.globalAlpha=1-u;
      line(c,0,0,d,0,color+"42",r*2);
      line(c,0,0,d,0,color,attack?r:2+5*u);
      line(c,0,0,d,0,"#fffde0",attack?6:1);
      if(!attack){
        c.setLineDash([18,10]);c.lineDashOffset=-t*65;
        for(const j of [-1,1])line(c,0,j*r,d,j*r,color,2);
      }
    }else if(kind!=="stars"){
      if(kind==="burst"){
        c.globalAlpha=1-u;circle(c,r*(.35+.65*u),color,10*(1-u));
        glow(c,0,0,r,color+"8f");
      }else{
        circle(c,r,color,3);circle(c,r*u,color+"95",6);
        glow(c,0,0,r,color+"66");
        if(kind==="hammer"||kind==="dome"){
          c.save();c.translate(-d*(1-u),0);c.rotate(-a);c.translate(0,-95*Math.sin(Math.PI*u));c.rotate(u*12);
          if(kind==="hammer"){line(c,0,16,0,-12,"#ffc467",7);line(c,-17,-12,17,-12,color,17)}
          else{circle(c,10,color,12);path(c,"M0 -8 V0 L7 4","#162541",3)}
          c.restore();
        }
      }
      c.rotate(t);
      for(let j=0;j<8;j++){c.rotate(tau/8);line(c,r-9,0,r+5,0,"#fff3c8",3)}
    }
    c.restore();
  }
  const p=g.player,v=p?.vector;
  if(v){
    const m=g.input.mouse,q=g.screenToWorld(m.cssX,m.cssY);
    const a=Math.atan2(v.y-p.y,v.x-p.x),d=Math.min(580,Math.hypot(v.x-p.x,v.y-p.y));
    c.save();c.translate(p.x+Math.cos(a)*d,p.y+Math.sin(a)*d);
    c.rotate(Math.hypot(q.x-v.x,q.y-v.y)>9?Math.atan2(q.y-v.y,q.x-v.x):a);
    if(v.slot==="r")line(c,-240,0,240,0,"#d6acff72",60);
    line(c,v.slot==="r"?-240:0,0,160,0,"#ffedab",3);
    path(c,"M135 -14 L160 0 135 14","#ffedab",4);c.restore();
  }
}
