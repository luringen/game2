// Lobby-only upper works. The feet sit on the outboard faces of the gunwale.
// Curved fabric is tessellated once. Only its wind displacement runs each frame.
import {shipRail} from "./ship.js";
import {cabin} from "./cabin.js";

const {sin,cos,PI}=Math,tau=2*PI;
const brass=0xd49a4d,iron=0x302a2a,oak=0x563122,hemp=0xb57a42;
const metal=1,wood=2,sides=[-1,1];
const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
const sub=(a,b)=>a.map((n,i)=>n-b[i]);
const cross=([x,y,z],[u,v,w])=>[y*w-z*v,z*u-x*w,x*v-y*u];
function railY(x){
  const p=shipRail.find((p,i)=>p.x<=x&&shipRail[(i+1)%shipRail.length].x>x);
  return p.y-(x-p.x)*p.nx/p.ny;
}

// Rolled spars with iron shoes, gold lips and rope servings.
function spar(mesh,a,b,r,s,bands){
  const {tube,section}=mesh;
  const length=Math.hypot(...sub(a,b));
  const point=d=>mix(a,b,d/length);
  function band(d,w,lift,c,m=metal){
    const radius=r+(s-r)*d/length+lift;
    tube(point(d-w/2),point(d+w/2),radius,radius,c,m,14);
  }
  section("beam");
  tube(a,b,r,s,oak,wood,18);
  for(const t of bands){
    const d=t*length;
    band(d,18,3,iron);
    for(const dir of sides)band(d+dir*9,4,5,brass);
  }
  section("rope");
  for(const t of [.09,.91]){
    for(let i=-2;i<=2;i++)band(t*length+i*6,5.6,6-Math.abs(i)*.45,hemp,wood);
  }
}

// Cross derivatives yield smooth normals across each cloth panel. Pinning
// at the spars and clews is mirrored by the wind function in loungeMotion.
function canvas(mesh,kind,point,across,down){
  const {quad,moving,section}=mesh;
  section("sail");
  moving(-2);
  let prev;
  for(let j=0;j<=down;j++){
    const v=j/down;
    const row=Array.from({length:across+1},(_,i)=>{
      const u=i/across,h=.001;
      const du=sub(point(Math.min(1,u+h),v),point(Math.max(0,u-h),v));
      const dv=sub(point(u,Math.min(1,v+h)),point(u,Math.max(0,v-h)));
      const n=cross(du,dv),length=Math.hypot(...n);
      return {p:point(u,v),n:n.map(x=>x/length),uv:[u,v]};
    });
    if(prev)for(let i=0;i<across;i++){
      const q=[prev[i],prev[i+1],row[i+1],row[i]];
      quad(...q.map(a=>a.p),0xffffff,kind,q.map(a=>a.uv),q.map(a=>a.n));
    }
    prev=row;
  }
  moving(0);
}

function mast(mesh,x,level,dir,refit){
  const {column,tube,line,lamp,rope,section}=mesh;
  const y=railY(x)-73;
  section("pillar");
  column(x,y,7,78,58,level-7,oak,wood,24);
  column(x,y,level,58,38,369,oak,wood,20);
  for(const [z,r,h] of [[7,115,23],[30,99,24],[54,87,18],[105,80,22],[271,75,27],
    [level-161,68,24],[level-86,71,26],[level+128,55,26],[level+298,48,20],[level+360,45,14]]){
    column(x,y,z,r,r-2,h,iron,metal,20);
    for(const dz of [0,h-4])column(x,y,z+dz,r+2,r+2,5,brass,metal,20);
    if(h>=22)for(let j=0;j<8;j++){
      const a=PI*j/7;
      const pin=k=>[x+k*cos(a),y+k*sin(a),z+h*.5];
      tube(pin(r-4),pin(r+3),3.7,2.4,brass,metal,6);
    }
  }
  column(x,y,level+374,30,1,46,brass,metal,12);
  if(refit){
    // Fluted lower mast, held by a toothed bronze shoe. All relief is
    // seaward of the rail so the cannon approaches remain unobstructed.
    for(let i=0;i<16;i++){
      const angle=i*PI/16,at=(r,h)=>[x+r*cos(angle),y+r*sin(angle),h];
      tube(at(95,58),at(77,106),11,7,oak,wood,6);
      line(at(78,123),at(69,272),2.8,brass);
      line(at(74,299),at(64,level-161),2.2,brass);
    }
    // A split swallowtail flies freely above the basket.
    const tip=(u,v)=>[x+dir*(18+u*(356-100*sin(v*PI))),y+38*sin(u*8+v),
      level+348-36*u-119*v+21*sin(u*9)];
    canvas(mesh,26,tip,26,6);
    for(const j of [0,1])line([x,y,level+348-119*j],tip(0,j),4,brass);
  }
  // Tapered fighting top with radial knees and two guard rails.
  const rim=(i,r,z)=>[x+r*cos(tau*i/20),y+r*sin(tau*i/20),level+z];
  for(const [z,r,s,h,c] of [[-60,82,163,53,oak],[-11,168,173,10,iron],[-1,174,174,7,brass],[6,170,170,9,oak]]){
    column(x,y,level+z,r,s,h,c,c===oak?wood:metal,20);
  }
  for(let j=0;j<20;j++){
    if(!(j%2))tube(rim(j,62,-99),rim(j,152,-12),12,8,oak,wood,6);
    tube(rim(j,158,13),rim(j,158,102),5,4,iron,metal,8);
    column(...rim(j,158,96),7,5,9,brass,metal,8);
    for(const z of [49,92])line(rim(j,158,z),rim(j+1,158,z),z===92?6:3,brass);
  }
  for(const sign of sides){
    lamp(x+sign*96,y+54,level+15,1.75);
    // Shrouds spread down to individual deadeyes bolted to the rail.
    const bottom=[],top=[];
    section("rope");
    for(let j=0;j<4;j++){
      const u=x+sign*(218+j*56),v=railY(u)-24;
      const foot=[u,v,78],head=[x+sign*(67+19*j),y+23,level-21];
      bottom.push(foot);top.push(head);
      tube([u,v,26],[u,v,70],17,14,iron,metal,8);
      tube([u,v-12,69],[u,v+12,69],20,20,iron,metal,10);
      tube([u,v+12,69],[u,v+16,69],14,13,brass,metal,10);
      tube([u,v+16,69],[u,v+19,69],8,8,iron,metal,8);
      line(foot,head,5,hemp,wood);
    }
    for(let j=1;j<=10;j++){
      const t=j/11;
      line(mix(bottom[0],top[0],t),mix(bottom[3],top[3],t),3.5,hemp,wood);
    }
    rope([x,y,level+314],[x+sign*540,railY(x+sign*540)-30,55],28,4.2);
  }
  // The short outer yard carries a gathered swag and a loose pennant.
  const root=[x,y-44,level-82],tip=[x+dir*826,y-5,level-176];
  const yard=t=>mix(root,tip,t);
  spar(mesh,root,tip,26,15,[.024,.32,.61,.8,.982]);
  rope([x,y,level+310],tip,72,5);
  const end=yard(.98);
  const lampZ=end[2]-222;
  line(end,[end[0],end[1],lampZ+89],4,iron);
  lamp(end[0],end[1],lampZ,1.8);
  const tuck=(u,v)=>{
    const [a,b,z]=yard(.1+u*.49);
    return [a,b+38*sin(PI*v),z-8-v*(55+162*sin(PI*u))+18*sin(v*13)*sin(u*PI)];
  };
  canvas(mesh,26,tuck,26,12);
  const wing=(u,v)=>{
    const [a,b,z]=yard(.59+u*.26);
    return [a+dir*(u-.64)*v*v*205,b+sin(PI*v)*(77+19*sin(6*u)),z-8-v*(356-58*sin(PI*u))];
  };
  canvas(mesh,26,wing,20,16);
  const clew=wing(1,1);
  rope(clew,[clew[0],railY(clew[0])-20,52],8,3);
  return [x,y,level];
}

export function rigShip(mesh,nose,axis,refit){
  const {rope,lamp,line,tube}=mesh;
  // Both decks share the original mast stations, independent of movable guns.
  const guns=cabin.ship.guns;
  const [ax,ay,az]=mast(mesh,guns[0][0],659,-1,refit);
  const [fx,fy,fz]=mast(mesh,guns.at(-1)[0],786,1,refit);
  const a=[ax,ay-92,az-53],b=[fx,fy-92,fz+7];
  spar(mesh,a,b,24,24,Array.from({length:17},(_,i)=>(i+.5)/17));
  rope([ax,ay,az+354],[fx,fy,fz+354],208,6);
  rope([ax,ay,az+313],mix(a,b,.3),64,4);
  rope([fx,fy,fz+313],mix(a,b,.72),48,4);
  const main=(u,v)=>{
    const [x,y,z]=mix(a,b,.111+.778*u);
    const edge=sin(PI*v),belly=sin(PI*u);
    const foot=38+87*Math.abs(sin(2*PI*u))+39*u;
    const fold=sin(32*u+4*v)+.52*sin(51*u-6*v);
    const curve=edge*(18+74*belly);
    return [x+edge*(.5-u)*202-93*v,y+60*v+curve+edge*17*fold,
      (z-13)*(1-v)+v*foot+curve*.94];
  };
  canvas(mesh,25,main,84,24);
  if(refit){
    // Footropes and brass reef points track the scalloped lower hem.
    for(let j=0;j<4;j++){
      const a=main(j/4,1),b=main((j+1)/4,1);
      rope(a,b,37,2.4);
      for(let i=0;i<8;i++){
        const [x,y,z]=main(j/4+i/32,.978);
        tube([x,y,z],[x,y+11,z],4,5,brass,metal,7);
      }
    }
  }
  for(const u of [0,1]){
    const corner=main(u,1);
    rope(corner,[corner[0]+(u?75:-75),railY(corner[0])-24,50],11,3.8);
    rope(main(u,0),[u?fx:ax,u?fy:ay,u?fz+288:az+288],18,4);
  }
  // Outboard bowsprit and a three-cornered jib flown on its stays.
  const heel=[nose-65,axis-67,83],tip=[nose+865,axis-121,357];
  spar(mesh,heel,tip,68,29,[.025,.18,.43,.65,.815,.972]);
  const head=[nose-366,fy+215,299],tack=[nose-87,axis-296,203],clew=[nose+484,axis-207,317];
  for(const p of [head,tack,clew]){
    tube(p,[p[0],p[1]+13,p[2]],16,14,brass,metal,10);
    tube([p[0],p[1]+13,p[2]],[p[0],p[1]+16,p[2]],9,9,iron,metal,10);
  }
  rope([fx,fy,fz+309],head,78,4);
  rope(head,tack,16,3);
  rope(head,clew,48,3);
  rope(clew,mix(heel,tip,.79),17,4);
  rope(tack,[nose-162,railY(nose-162)-14,57],9,4);
  rope(tack,heel,8,4);
  const jib=(u,v)=>{
    const span=.007+.993*v;
    const [x,y,z]=mix(head,mix(tack,clew,u),span);
    return [x+69*sin(PI*v)*(1-u),y+sin(PI*v)*(16+69*u),
      z+81*sin(PI*u)*v*v-22*sin(PI*v)*u];
  };
  canvas(mesh,27,jib,25,23);
  const drop=mix(heel,tip,.876);
  for(const f of [.33,.5,.67,.84]){
    const p=mix(drop,[drop[0],drop[1],drop[2]-210],f);
    tube(p,[p[0],p[1],p[2]+9],9,9,brass,metal,8);
  }
  line(drop,[drop[0],drop[1],drop[2]-210],5,iron);
  lamp(drop[0],drop[1],drop[2]-352,2.86);
  // Braced stem fitting behind the carving, with both bobstays secured
  // to the far side so they clear the sculpted brow.
  const stem=[nose+8,axis-21,-161],seat=[nose+174,axis-81,146];
  mesh.section("beam");
  tube(stem,seat,72,52,oak,wood,12);
  for(const t of [.29,.64,.78]){
    const r=77-20*t;
    tube(mix(stem,seat,t-.025),mix(stem,seat,t+.025),r,r,iron,metal,12);
    tube(mix(stem,seat,t-.01),mix(stem,seat,t+.01),r+1,r+1,brass,metal,12);
  }
  rope([nose+33,axis-70,-125],tip,98,5);
  rope([nose+13,axis-60,-164],drop,87,3.2);
}
