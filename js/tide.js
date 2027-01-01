import {stormFrame} from "./storm-assets.js";
import {DM_W,DM_X} from "./map.js";
import {hullPath} from "./flagship.js";
import {glow} from "./scenery.js";
import {terrain} from "./map.js";

const tau=Math.PI*2, mint="#6affdf", brass="#ffd17b";
function ring(c,x,y,r,color,width=2,start=0,end=tau){
  c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.arc(x,y,r,start,end);c.stroke();
}

// Bake grain, caulking marks and brass route inlays once per deck.
export function finishDeck(canvas,mode){
  if(canvas.temple)return;
  const c=canvas.getContext("2d"),w=canvas.width,h=canvas.height;
  c.save();c.resetTransform();
  if(mode==="dm"&&w===DM_W){c.translate(-DM_X,0);c.clip(hullPath);c.translate(DM_X,0)}
  let seed=367;
  const rand=()=>((seed=seed*16807%2147483647)/2147483647);
  for(let i=0;i<4200;i++){
    c.fillStyle=i%2?"#ffdb930b":"#0d0a2910";
    c.fillRect(rand()*w,rand()*h,2+rand()*38,.5+rand());
  }
  const hill=mode==="hill",flag=mode==="ctf";
  for(const side of [-1,1]){
    const x=w/2+side*(flag?1110:hill?385:530);
    const color=flag?(side<0?"#348dff":"#ff445d"):hill?"#cb87ff":"#ffb354";
    for(const y of [86,h-86])glow(c,x,y,340,color+"43");
    if((flag||hill)&&side<0){
      c.save();c.translate(w/2,h/2);
      for(let i=0;i<(hill?4:2);i++){
        c.rotate(hill?tau/4:tau/2);
        for(const lane of hill?[0]:[-390,0,390]){
          for(let j=0;j<3;j++){
            const d=(hill?410:500)+j*21;
            c.strokeStyle="#ffe19c65";c.lineWidth=4;
            c.beginPath();c.moveTo(d+9,lane-14);c.lineTo(d,lane);c.lineTo(d+9,lane+14);c.stroke();
          }
        }
      }
      c.restore();
    }
  }
  c.restore();
}

export function harbour(c,g,t){
  c.save();
  const w=g.room.width,h=g.room.height;
  if(g.place==="arena"){
    for(const {kind,x,y,w,h} of terrain(g.mode)){
      if(kind!=="channel")continue;
      c.save();c.beginPath();c.rect(x+8,y+8,w-16,h-16);c.clip();
      for(let i=0;i<24;i++){
        const a=x+8+(i*53)%(w-16)+Math.sin(t+i)*6,b=y+8+(i*41+t*17)%(h-16);
        c.fillStyle=i%3?"#8fffff55":"#ecffff99";
        c.fillRect(a,b,13+9*Math.sin(2*t+i),1.6);
      }
      c.restore();
    }
  }
  // Ship lights stay along the rail, clear of the playable routes.
  if(g.place!=="hub"&&g.mode!=="dm")for(const y of [33,h-33]){
    for(let x=390;x<w-250;x+=410){
      const flicker=Math.sin(4*t+x)+Math.sin(7*t+y+x);
      const cold=g.chase||(g.mode==="monster"&&g.place==="arena");
      glow(c,x,y,123+6*flicker,cold?"#42ceff55":"#ff993657");
      c.fillStyle="#22182c";c.fillRect(x-8,y-11,16,22);
      c.fillStyle=cold?mint:brass;c.fillRect(x-6,y-7,12,14);
      c.fillStyle="#fff6c1";c.fillRect(x-2,y-6,4,11);
      c.fillStyle="#593023";c.fillRect(x-8,y,16,2);
      for(let i=0;i<5;i++){
        const p=(t*.28+i*.2)%1;
        c.fillStyle=cold?"#91ffff88":"#ffdc8688";
        c.fillRect(x+Math.sin(i*9+t+x)*32,y+(y<h/2?1:-1)*p*75,2,2);
      }
    }
  }
  c.restore();
}

export function rigging(c,f,t){
  const {x,y}=f.grapple;
  c.save();c.translate(x,y);c.rotate(Math.atan2(f.y-y,f.x-x));
  const len=Math.hypot(f.x-x,f.y-y);
  c.beginPath();c.moveTo(0,0);c.lineTo(len,0);
  c.strokeStyle="#201729";c.lineWidth=6;c.stroke();
  c.strokeStyle="#b88046";c.lineWidth=3.5;c.stroke();
  c.setLineDash([3,5]);c.lineDashOffset=-t*54;
  c.strokeStyle="#ffe6aa";c.lineWidth=2;c.stroke();c.setLineDash([]);
  for(let i=15;i<len-14;i+=13){
    c.beginPath();c.ellipse(i,0,6,i%2?3:1.6,0,0,tau);
    c.strokeStyle="#172136";c.lineWidth=3;c.stroke();
    c.strokeStyle=i%2?"#fff0c8":"#8caac8";c.lineWidth=1.4;c.stroke();
  }
  if(f.look.key==="jarl"&&t&&len>24){
    const p=(t*1.7)%1;
    c.beginPath();c.moveTo(0,0);
    for(let i=1;i<17;i++)c.lineTo(i*len/16,Math.sin(i*9+t*32)*4*Math.sin(i*Math.PI/16));
    c.lineWidth=1.5;c.strokeStyle="#8ffaffaa";c.stroke();
    glow(c,len*(1-p),0,16,"#65eaffcc");
  }
  glow(c,0,0,30,"#51ffdf88");
  if(f.look.key==="jarl"&&stormFrame(c,"m2",t,0,0,.53,Math.PI)){c.restore();return}
  ring(c,0,0,9,"#102133",6,-.7,4.9);
  ring(c,0,0,9,"#eaffff",3,-.7,4.9);
  c.fillStyle=brass;c.fillRect(6,-3,10,6);
  c.restore();
}

export function drawDoubloon(c,[x,y,left],t){
  c.save();c.translate(x,y);
  glow(c,0,0,66,"#26ff85aa");
  ring(c,0,0,26,"#75ffb5",3,-tau/4,-tau/4+tau*Math.max(0,left/15));
  c.translate(0,Math.sin(t*4)*4);
  c.scale(.72+.28*Math.cos(t*3),1);
  c.fillStyle="#ffbf35";c.beginPath();c.arc(0,0,18,0,tau);c.fill();
  ring(c,0,0,18,"#713514",3);ring(c,0,0,15,"#fff4aa",2);
  c.fillStyle="#075338";c.beginPath();c.arc(0,-2,10,0,tau);c.fill();
  c.fillRect(-6,4,12,6);c.fillStyle="#7dffc7";
  for(const a of [-6,2])c.fillRect(a,-4,4,5);
  c.restore();
}

export function dashRibbon(ctx,time,tint,warm){
  const trail=ctx.createLinearGradient(-94,0,-8,0);
  trail.addColorStop(0,"transparent");trail.addColorStop(.67,tint);trail.addColorStop(1,warm?"#ffe4a0":"#e3fffd");
  ctx.globalCompositeOperation="lighter";
  for(const d of [-1,1]){
    const curl=3*Math.sin(time*29+d);
    ctx.fillStyle=trail;ctx.globalAlpha*=.55;
    ctx.beginPath();ctx.moveTo(-92,8*d);
    ctx.bezierCurveTo(-54,(9+curl)*d,-46,26*d,0,20*d);
    ctx.quadraticCurveTo(-33,13*d,-92,8*d);ctx.fill();
    ctx.globalAlpha/=.55;ctx.strokeStyle=trail;ctx.lineWidth=1.35;
    ctx.beginPath();ctx.moveTo(-80,18*d);ctx.quadraticCurveTo(-30,(33+curl)*d,0,20*d);ctx.stroke();
  }
}

export function motion(c,f,t){
  c.save();c.translate(f.x,f.y);
  c.fillStyle="#130c2444";c.beginPath();c.ellipse(6,16,24,10,.12,0,tau);c.fill();
  if(f.drain>0){
    glow(c,0,4,74+6*Math.sin(t*5),"#42ff80a6");
    c.strokeStyle="#65ffab";c.lineWidth=2;
    c.beginPath();c.ellipse(0,12,34,21,0,0,tau);c.stroke();
    for(let i=0;i<9;i++){
      const u=(i/9+t*.72)%1,x=34*Math.cos(i*2.4+t),y=18-58*u;
      c.fillStyle="#9cffba";c.fillRect(x-3,y,8,2);c.fillRect(x,y-3,2,8);
    }
  }
  if(f.invuln>0&&!f.monster){
    ring(c,0,0,32,"#b8ffff99",2,-Math.PI/2,-Math.PI/2+tau*Math.min(1,f.invuln));
  }
  if(f.wall){
    c.rotate(f.angle);glow(c,34,0,58,"#44ffee55");c.rotate(-f.angle);
  }
  if((f.dodgeT||f.grapple||f.boost)&&t){
    const dx=f.x-f.frameX,dy=f.y-f.frameY;
    if(Math.hypot(dx,dy)>.1){
      c.rotate(Math.atan2(dy,dx));
      const color=f.boost?"#ff5347":f.grapple?mint:f.look.body;
      const grad=c.createLinearGradient(-94,0,0,0);
      grad.addColorStop(0,"transparent");grad.addColorStop(1,color);
      c.globalAlpha=.72;c.fillStyle=grad;
      for(let i=-2;i<=2;i++)c.fillRect(-75+15*Math.sin(t*32+i),i*9,70,i%2?3:6);
    }
  }
  c.restore();
}

export function signals(c,g){
  const p=g.player;
  if(!p||g.frozen||p.respawn>0||p.eaten||g.place!=="arena")return;
  c.save();c.translate(p.x,p.y);
  if(g.warning?.end>g.time){
    const a=g.warning.angle;
    c.globalAlpha=Math.min(1,(g.warning.end-g.time)*3);
    ring(c,0,0,61,"#300a23",7,a-.39,a+.39);
    ring(c,0,0,61,"#ff694d",4,a-.39,a+.39);
    c.globalAlpha=1;
  }
  let goal,caption,color=mint;
  if(g.chase){
    const beast=g.fighters.find(f=>f.monster);
    if(!p.monster&&beast&&Math.hypot(beast.x-p.x,beast.y-p.y)<460){
      goal=beast;caption="DANGER";color="#ff7953";
    }
  }else if(g.mode==="hill"){
    goal={x:1400,y:672};caption="HILL";color=g.control==="contested"?"#ff8059":brass;
  }else if(g.mode==="ctf"){
    const home=g.flags.find(a=>a.team===p.team),away=g.flags.find(a=>a.team!==p.team);
    if(home&&away){
      const defend=home.state!=="home";
      const flag=defend?home:away;
      goal=g.fighters.find(f=>f.id===flag.carrier)||flag;
      caption=defend?(home.carrier?"STOP":"RETURN"):away.carrier?"ESCORT":"STEAL";
      if(!defend&&away.carrier===p.id){goal=home;caption="SCORE"}
      color=defend?"#ff946c":mint;
    }
  }else if(g.treasure){goal=g.treasure;caption="LOOT";color=brass}
  if(goal&&Math.hypot(goal.x-p.x,goal.y-p.y)>245){
    const a=Math.atan2(goal.y-p.y,goal.x-p.x);
    // Keep an aligned objective out of the firing lane.
    const aligned=Math.cos(a-p.angle)>.89;
    c.rotate(a);c.translate(106,aligned?47:0);
    c.fillStyle=color;c.strokeStyle="#091728";c.lineWidth=3;
    c.beginPath();c.moveTo(13,0);c.lineTo(-2,9);c.lineTo(1,0);c.lineTo(-2,-9);c.closePath();c.stroke();c.fill();
    c.translate(51,0);c.rotate(-a);
    if(aligned)c.globalAlpha=.78;
    c.fillStyle="#04152add";c.beginPath();c.roundRect(-35,-11,70,22,10);c.fill();
    c.font="bold 14px sans-serif";c.textAlign="center";c.fillStyle=color;c.fillText(caption,0,5);
  }
  c.restore();
}
