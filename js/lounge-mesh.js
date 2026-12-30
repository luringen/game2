import {shipPlan} from "./lobby-plan.js";
import {deckScreens} from "./transom.js";
import {furnishDuelDeck} from "./duel-deck.js";
import {HUB_MAPS,REFIT_TV} from "./map.js";

// The coordinates at the foot of each fixture come from the collision map.
// Positive Z is up. Nothing in this mesh adds a movement obstacle.
const {sin,cos,PI}=Math,tau=2*PI,sides=[-1,1];
const stone=0,metal=1,wood=2,lumen=3,velvet=4,rug=7,enamel=8,flag=9,
  bay=11,hide=13,gate=14,fire=15,bulb=16,gem=17,leaf=18,wick=19,plasma=24;
const umber=0x613720,ebony=0x281821,iron=0x28232b,brass=0x956139,gold=0xe6a24d,
  slate=0x58505a,teal=0x134448,wine=0x521c39;
const uv=[[0,0],[1,0],[1,1],[0,1]];
const blend=(a,b,t)=>a.map((p,i)=>p+t*(b[i]-p));
const along=(p,h)=>[p[0],p[1],p[2]+h];

export function furnishLounge(mesh,rise,kind){
  const cabin=shipPlan(kind),deathmatch=kind==="deck",refit=kind==="hub"||kind==="portal",rearShift=cabin.rearShift??0;
  const {quad,block,line,tube,column,rope,lamp,lights,moving,section}=mesh;
  let seed=127;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  function paint(x,y,w,d,z,m,art=null){
    const map=art?uv.map(([u,v])=>[(art[0]+u*art[2])/2048,(art[1]+v*art[3])/2048]):uv;
    quad([x,y,z],[x+w,y,z],[x+w,y+d,z],[x,y+d,z],0xffffff,m,map);
  }
  function face(x,y,z,w,h,m,art=null,color=0xffffff){
    const map=art?uv.map(([u,v])=>[(art[0]+u*art[2])/2048,(art[1]+v*art[3])/2048]):uv;
    quad([x-w/2,y,z+h],[x+w/2,y,z+h],[x+w/2,y,z],[x-w/2,y,z],color,m,map);
  }
  // Offset U by two to distinguish carved panels from woven cloth in
  // the existing rug batch. The bands match the four painted reliefs.
  const relief=[[8,312],[332,612],[636,904],[931,1245]].map(([a,b])=>
    [4108,2048*a/1254,2024,2048*(b-a)/1254]);
  function cartouche(x,y,z,w,h,index){
    block(x,y,z-4,w+10,9,h+8,ebony,wood,0,2);
    face(x,y+5,z,w,h,rug,relief[index]);
    for(const s of sides){
      block(x,y+5,z+h*.5+s*h*.5-1.6,w+6,5,3.2,brass,metal,0,.8);
      block(x+s*w/2,y+5,z,4,5,h,brass,metal,0,1);
      for(const v of [4,h-4])ball(x+s*(w/2-5),y+7,z+v,2,1.3,2,gold,metal,6,3);
    }
  }
  function ball(x,y,z,r,d,h,c,m=metal,n=9,rows=6){
    const point=(i,j)=>{
      const a=i*tau/n,t=j*PI/rows-PI/2;
      return [x+r*cos(a)*cos(t),y+d*sin(a)*cos(t),z+h*sin(t)];
    };
    for(let i=0;i<n;i++)for(let j=0;j<rows;j++){
      quad(point(i,j),point(i+1,j),point(i+1,j+1),point(i,j+1),c,m);
    }
  }
  function scroll(at,n,r,c,m=metal){
    let a=at(0);
    for(let i=1;i<=n;i++){
      const b=at(i/n);
      line(a,b,typeof r==="number"?r:r(i/n),c,m);a=b;
    }
  }
  function anchor(x,y,z,r){
    const at=(u,v)=>[x+u*r,y,z+v*r];
    line(at(0,-.8),at(0,.62),r*.077,gold);
    line(at(-.5,.32),at(.5,.32),r*.081,gold);
    scroll(t=>at(.18*cos(t*tau),.79+.18*sin(t*tau)),13,r*.064,gold);
    for(const s of sides){
      scroll(t=>at(s*t*.84,-.8+.41*t*t),10,r*.084,gold);
      tube(at(s*.72,-.5),at(s*.91,-.22),.19*r,0,gold);
    }
  }
  function bevel(x,y,z,w,d,h,r,c,m,angle=0){
    const pt=(i,q,k)=>{
      const [u,v]=[[-1,1],[-1,-1],[1,-1],[1,1]][i>>1];
      const a=u*(w/2-q-(i%2===(i>>1)%2?r:0)),b=v*(d/2-q-(i%2!==(i>>1)%2?r:0));
      return [x+a*cos(angle)-b*sin(angle),y+a*sin(angle)+b*cos(angle),z+k];
    };
    const f=Math.min(2,h*.33);
    for(let i=0;i<8;i++){
      const j=(i+1)%8,a=pt(i,0,h-f),b=pt(j,0,h-f),u=pt(i,f,h),v=pt(j,f,h);
      quad(pt(i,0,0),pt(j,0,0),b,a,c,m);
      quad(a,b,v,u,c,m);quad(u,v,[x,y,z+h],[x,y,z+h],c,m);
    }
  }
  // Segmental arches with independently bevelled voussoirs and an exposed soffit.
  function arch(x,y,z,rx,rz,r,d,col,material=metal,count=23){
    for(let i=0;i<count;i++){
      const point=(t,k,b)=>{
        const a=PI*(i+t)/count;
        return [x+(rx+k)*cos(a),y+b,z+(rz+k)*sin(a)];
      };
      const a=point(.014,0,0),b=point(.986,0,0),e=point(.986,r,0),f=point(.014,r,0);
      quad(a,b,e,f,i%2||material===metal?col:0x514246,material);
      quad(a,f,point(.014,r,-d),point(.014,0,-d),col,material);
      quad(b,e,point(.986,r,-d),point(.986,0,-d),col,material);
      quad(f,e,point(.986,r,-d),point(.014,r,-d),col,material);
      quad(a,b,point(.986,0,-d),point(.014,0,-d),col,material);
      if(r>=10)line(a,b,.95,brass);
    }
  }
  function anchorPortal(){
    // Anchor portal. Concentric voussoirs, a carved keystone and a recessed flow.
    const px=HUB_MAPS[0].x+HUB_MAPS[0].w/2;
    for(let i=0;i<3;i++){
      bevel(px,324-i*7,i*10,242-i*14,94-13*i,refit?8:10,18,i%2?0x443336:slate,stone);
      bevel(px,324-i*7,i*10+8,243-i*14,95-13*i,2,18,refit?0x4a4941:brass,refit?stone:metal);
      if(refit){
        const front=371.5-i*13.5,z=i*10+9,span=102-i*7;
        line([px-span,front,z],[px+span,front,z],1.05,brass);
      }
    }
    face(px,310,25,156,182,gate);
    for(const s of sides){
      block(px+s*76,318,27,6,12,93,0x37221c,metal,0,1.4);
      block(px+s*79,320,29,2.4,12,79,gold,metal,0,.7);
      block(px+s*89,315,26,38,33,10,gold,metal,0,1.1);
    }
    for(const s of sides){
      for(let i=0;i<3;i++){
        const u=px+s*(98-7*i);
        block(u,352-13*i,i*10+10,9,13,3,brass,metal,0,1.2);
        column(u,352-13*i,i*10+13,2.5,2,1.6,gold);
      }
    }
    for(const r of [69,72])arch(px,320,118,r,r+6,1.2,13,iron);
    for(const s of sides){
      const x=px+s*89;
      for(let i=0;i<4;i++)block(x,295,30+i*22,29,53,21,0x50443e,stone,0,1.8);
      for(const z of [29,51,110])block(x,296,z,39,58,8,brass,metal,0,1.5);
      if(refit){
        // Fluted uprights share the step footprint. The collars catch the
        // orange sconces above and the much cooler sill bounce from below.
        column(x,320,36,13,12,74,iron,metal,12);
        for(const z of [38,46,99,108]){
          column(x,320,z,14,16,3,brass,metal,12);
          column(x,320,z+3,16,13,2,gold,metal,12);
        }
        for(const d of [-1,0,1])line([x+d*8,332-Math.abs(d)*3,52],[x+d*8,332-Math.abs(d)*3,98],1.2,brass);
        for(const z of [59,90])ball(x,334,z,2.5,2,2.5,gold);
      }else{
        block(x,323,59,19,4,41,iron,metal,0,1);
        ball(x,327,80,3,3,3,gold);
      }
    }
    arch(px,315,118,74,78,27,15,0x775135,metal,17);
    for(const r of [71,98,104])arch(px,320,118,r,r+4,3,17,gold);
    for(const [radius,y,c] of [[36,328,brass],[33,331,gold],[31,334,iron]]){
      tube([px,320,227],[px,y,227],radius,radius,c,metal,36);
    }
    if(kind==="portal"){
      // Model Map has its own ornamental wings. Keep them on the same
      // hinged frame as the tide so both faces turn with each instance.
      const crest=30;
      face(px,339,199,57,56,crest,[16,884,268,268]);
      for(const s of sides){
        const x=px+123*s;
        block(x,292,25,42,19,97,ebony,wood,0,3);
        for(const z of [25,118])block(x,293,z,45,24,5,brass,metal,0,1.3);
        for(const u of [-19,19])line([x+u,302,28],[x+u,302,119],1.2,gold);
        face(x,304,33,-s*44,80,crest,[91,49,133,242]);
      }
    }else anchor(px,339,227,25);
    if(refit){
      // A recessed iron band receives the luminous engravings in shipFragment.
      arch(px,321,118,78,82,17,5,iron,metal,19);
      for(const [r,col] of [[75,brass],[95,brass],[97,gold]])arch(px,322,118,r,r+4,2,4,col,metal,28);
      for(const s of sides){
        for(const z of [114,120])column(px+89*s,312,z,22,20,5,brass,metal,14);
        for(const z of [116,124])column(px+89*s,312,z,22,22,2,gold,metal,14);
      }
      for(let i=0;i<=24;i++){
        const a=i*PI/24;
        if(Math.abs(cos(a))>.32)ball(px+101*cos(a),323,118+105*sin(a),2.1,1.8,2.1,gold,metal,6,3);
      }
    }else for(let i=0;i<12;i++){
      const a=PI*(i+.5)/12;
      const at=y=>[px+86*cos(a),y,118+90*sin(a)];
      ball(...at(322),4,2.3,4,iron,metal,9,4);
      ball(...at(324),2.6,2,2.6,gold,metal,9,4);
    }
    for(const [r,c] of [[33,brass],[31,gold],[29,iron]]){
      scroll(t=>[px+r*cos(t*tau),335,227+r*sin(t*tau)],40,1.1,c);
    }
    if(!refit)for(const s of sides)for(const z of [38,83,115])ball(px+89*s,329,z,3.8,3,3.8,gold,metal,8,4);
    if(!refit)for(const s of sides)scroll(t=>[px+s*(22+70*t),323,210-72*t*t],15,1.3,brass);
  }
  if(kind==="portal"){anchorPortal();return}
  function barrel(x,y,z,r){
    const at=(v,a)=>[x+r*(.9+.105*sin(v*PI))*cos(a),y+r*(.9+.105*sin(v*PI))*sin(a),z+2.35*r*v];
    for(let j=0;j<16;j++)for(let i=0;i<3;i++){
      const a=tau*j/16,b=tau*(j+.98)/16;
      quad(at(i/3,a),at(i/3,b),at((i+1)/3,b),at((i+1)/3,a),j%3?umber:0x795335,wood);
    }
    for(const v of [.04,.21,.76,.96]){
      const r1=r*(.94+.1*sin(v*PI));
      column(x,y,z+v*r*2.35,r1,r1,3,iron,metal,16);
      column(x,y,z+v*r*2.35+3,r1,r1,1,brass,metal,16);
    }
    column(x,y,z+2.32*r,r*.88,r*.88,1,0x563222,wood,16);
    if(refit){
      for(const s of [-1,0,1]){
        const a=s*r*.36,u=r*Math.sqrt(.71-(a/r)**2);
        line([x-u,y+a,z+2.32*r+1],[x+u,y+a,z+2.32*r+1],.75,ebony,wood);
      }
      column(x-r*.35,y-r*.19,z+2.32*r+1,3.8,3,2,brass);
      for(let j=0;j<9;j++){
        const p=at(.78,j*PI/9);
        tube(p,[x+(p[0]-x)*1.047,y+(p[1]-y)*1.047,p[2]],1.6,1.4,gold,metal,5);
      }
    }
  }
  function candle(x,y,z,h){
    for(const [a,r,s,l] of [[0,9,10,3],[3,9,4,4],[7,4,4,6],[13,4,8,2],[15,8,8,2]]){
      column(x,y,z+a,r,s,l,gold,metal,12);
    }
    column(x,y,z+17,5.1,4.7,h,0xffdca4,velvet,12);
    const top=z+17+h;
    column(x,y,top,.89,.86,4,iron);
    tube([x,y,top+2],[x+1,y,top+15],3.7,0,0xffda73,wick,9);
    ball(x,y,top+3,3.8,3.8,4,0xffd766,wick,7,4);
  }
  function tome(x,y,z,w,d,a,c){
    block(x,y,z,w,d,2,brass,metal,a);
    block(x,y,z+2,w-2,d-2,7,0xc79964,velvet,a,1);
    block(x,y,z+9,w,d,3,c,velvet,a,1);
    const pt=(u,v)=>[x+u*cos(a)-v*sin(a),y+u*sin(a)+v*cos(a),z+12];
    for(const s of sides){
      line(pt(s*(w/2-3),3-d/2),pt(s*(w/2-3),d/2-3),.95,gold);
      line(pt(3-w/2,s*(d/2-3)),pt(w/2-3,s*(d/2-3)),.95,gold);
      line(pt(0,7*s),pt(6,0),.95,gold);line(pt(0,7*s),pt(-6,0),.95,gold);
    }
    line(pt(-w/2,1-d/2),pt(-w/2,d/2-1),3.2,c,velvet);
  }
  function pillar(x,y,h,w){
    block(x,y,0,w,w,h,0x432a21,wood,0,3);
    for(const d of sides){
      block(x+d*w*.31,y+w*.5,0,w*.13,6,h,0x583524,wood,0,1.3);
      line([x+d*w*.4,y+w*.5,0],[x+d*w*.4,y+w*.5,h],.92,brass);
    }
    for(const [a,b,k,c,m] of [[0,13,16,iron,metal],[13,6,12,brass,metal],[19,19,7,umber,wood],[38,5,11,gold,metal],
      [h-48,6,7,gold,metal],[h-42,18,13,umber,wood],[h-24,5,21,brass,metal],[h-19,19,18,iron,wood]]){
      block(x,y,a,w+k,w+k,b,c,m,0,1.35);
    }
    for(const z of [55,h-63]){
      block(x,y,z,w+4,w+4,11,iron,metal,0,1);
      for(const s of sides)ball(x+s*w*.31,y+w/2+2,z+5,2.4,2.4,2.4,gold,metal,6,4);
    }
  }
  function sconce(x,y,z,k=1){
    const a=[x,y,z+72*k],b=[x,y+31*k,z+72*k];
    line(a,b,3.1,brass);
    line(along(a,-20*k),b,1.8,gold);
    line(b,along(b,-30*k),1.5,gold);
    lamp(b[0],b[1],z,k);
    for(const s of sides)line([x+s*7*k,b[1]+6*k,z+5*k],[x+s*7*k,b[1]+6*k,z+28*k],1.2,iron);
  }
  const {north,northReturn,east,south,upperJamb,lowerJamb}=cabin.range;
  const end=east[0]+east[2],edge=east[0],foot=south[1];
  const portLeft=deathmatch?cabin.quarter.north[0]+cabin.quarter.north[2]:north[0]+north[2];
  const portRight=deathmatch?north[0]:northReturn[0];
  const returnX=edge+east[2]/2;
  // Fixtures authored in the original back wall's local coordinates.
  // mesh.place translates the attached light sources along with the vertices.
  const atBackWall=build=>rearShift?mesh.place({x:0,y:rearShift},build):build();
  if(refit){
    // Gilt compass rose recessed into the deck beneath the vault.
    const [x,y,w,h]=cabin.ship.vault,cx=x+w/2,cy=y+h/2;
    const at=(a,r)=>[cx+r*cos(a),cy+r*sin(a),.78];
    section("inlay");
    for(let i=0;i<16;i++){
      const a=i*PI/8;
      for(const r of [157,169])scroll(t=>at(a+t*PI/8,r),4,1.36,brass);
      line(at(a,157),at(a,169),1.44,gold);
      if(i%2===0){
        const point=at(a,i%4?146:211);
        for(const s of sides)quad(at(a,98),at(a+s*.17,125),point,point,s>0?brass:0x68411f,metal);
      }
    }
  }
  // The ship's continuous deck runs under the entire interior.
  section("rug");
  const [mainRug,practiceRug]=cabin.rugs;
  const border=[6,6,2036,2036];
  if(!refit)paint(...mainRug,2,rug,[20,18,1860,1468]);
  else paint(mainRug[0]+37,mainRug[1]+60,mainRug[2]-74,mainRug[3]-120,2,rug,border);
  if(practiceRug&&!refit){
    const [rx,ry,rw,rh]=practiceRug;
    mesh.place({x:rx+rw,y:ry,yaw:PI/2},()=>paint(0,0,rh,rw,2,rug,[20,18,1860,1468]));
    section("runner");
    paint(...cabin.runner,2,rug,[16,1518,1208,308]);
  }else if(practiceRug){
    const [rx,ry,rw,rh]=practiceRug;
    paint(rx,ry+(rh-rw)/2,rw,rw,2,rug,border);
    section("runner");
    const [x,y,w,h]=cabin.runner;
    paint(x,y,w,h,2,rug,relief[2]);
    for(const s of sides){
      const v=y+h/2+s*(h/2-2);
      block(x+w/2,v,1.9,w,4,1.2,brass,metal);
    }
    // A brass sight on each end of the three practice lanes. All inlay
    // stays flush with the walking plane, including beneath moving bots.
    section("inlay");
    for(const [cx,cy] of cabin.practiceBots){
      const inwards=cy<700?1:-1;
      for(let j=0;j<4;j++){
        const a=j*PI/2;
        scroll(t=>[cx+59*cos(a+.1+t*1.37),cy+59*sin(a+.1+t*1.37),.8],10,1.5,brass);
        block(cx+59*cos(a),cy+59*sin(a),.3,7,7,1,gold,metal,PI/4);
      }
      for(const s of sides){
        const y=cy+inwards*81;
        line([cx,y,1],[cx+s*11,y-10*inwards,1],1.3,gold);
      }
    }
  }
  atBackWall(()=>{
  // Both the header and the sill stop at the two jambs of the open bay.
  const back=[[1030,portLeft],[portRight,end]];
  for(const [a,b] of back){
    const rear=(a+b)/2,span=b-a;
    section("beam");
    block(rear,211,-10,span,24,342,0x241815,wood);
    block(rear,230,341,span,22,10,0x412519,wood,0,2);
    block(rear,218,347,span,4,4,brass,metal);
    section("wall");
    const count=Math.round(span/39.4),step=span/count;
    for(let i=0;i<count;i++){
      const u=a+(i+.5)*step;
      // Vertical bevels catch light from the candles between the panels.
      bevel(u,225,0,step-.65,19,355,2.1,i%3?0x64402a:0x51311e,wood);
      for(const z of [40,301])ball(u,235,z,1.8,1.2,1.8,iron,metal,6,3);
    }
    section("beam");
    block(rear,270,0,span,24,24,0x37201d,wood,0,2);
    block(rear,270,23,span,25,4,brass,metal);
    block(rear,260,327,span,51,39,0x4e2e25,wood,0,3);
    block(rear,260,326,span,53,4,brass,metal);
    block(rear,246,21,span,13,12,0x8c512b,wood,0,2);
    block(rear,279,9,span,7,3,brass,metal,0,1);
    if(refit){
      // Framed panels below a continuous top plate. End each bay on a rib
      // and leave the actual opening between the two practice jambs clear.
      const bays=Math.ceil(span/228),pitch=span/bays;
      for(let i=0;i<bays;i++){
        const x=a+pitch*(i+.5);
        cartouche(x,282,329,pitch-12,32,i%3===0?2:1);
        for(const s of sides){
          const u=x+s*(pitch*.5-6);
          block(u,241,28,12,16,273,0x351e15,wood,0,2);
          block(u,250,33,2,3,259,brass,metal);
          line([u,254,270],[u-s*34,254,302],6,umber,wood);
          line([u,258,271],[u-s*32,258,302],1.45,gold);
        }
        for(const z of [38,116])block(x,244,z,pitch-20,12,8,brass,metal,0,1.8);
        cartouche(x,239,52,pitch-32,54,3);
      }
    }
    block(rear,243,302,span,19,22,0x643a20,wood,0,3);
    for(const z of [300,315])block(rear,253,z,span,4,4,brass,metal,0,1);
    section(null);
  }
  // Only the window over the portal remains.
  {
    const x=2301,w=139;
    face(x,238,143,w,142,bay);
    block(x,251,141,w+9,29,9,umber,wood,0,2);
    arch(x,258,229,w/2-4,53,9,21,0x402213,wood,15);
    arch(x,259,229,w/2-6,51,2,18,brass);
    for(const s of sides)block(x+s*(w/2+1),247,138,10,23,93,0x442e26,wood,0,1.8);
  }
  for(const x of [1059,1472,2164,...(deathmatch?[]:[2591]),portLeft-34,portRight+34,returnX]){
    section("pillar");
    pillar(x,269,320,46);
    for(const d of sides){
      block(x+d*20,292,22,6,7,263,0x815130,wood,0,1.7);
      block(x+d*20,296,22,1.7,2,263,brass,metal);
      for(const z of [25,251]){
        block(x+d*20,294,z,10,9,27,brass,metal,0,1.6);
        ball(x+d*20,299,z+12,2.5,2,2.5,gold);
      }
    }
    for(const z of [7,44,260,306])block(x,269,z,64,61,4,gold,metal,0,1.3);
    for(const s of sides){
      const tip=x+s*112;
      if(tip<=1030||tip>=end||(tip>portLeft&&tip<portRight)||(tip>REFIT_TV.x&&tip<REFIT_TV.x+REFIT_TV.w)||
         (cabin.range.display&&tip>cabin.range.display[0]&&tip<edge))continue;
      scroll(t=>[x+s*(22+90*t*t),280,218+86*(2*t-t*t)],13,10,0x542f20,wood);
    }
    section("lantern");
    sconce(x,294,171,1.39);
    section(null);
  }
  for(let x=1127;x<end-20;x+=169){
    if(x+13>portLeft&&x-13<portRight)continue;
    section("beam");
    block(x,261,322,24,57,46,iron,metal,0,3);
    for(const d of sides){
      block(x+d*10,261,323,3,59,44,brass,metal,0,1);
      for(const z of [330,358])ball(x+d*6,290,z,2.5,2,2.5,gold,metal,6,4);
    }
    section(null);
  }
  // Finish the exposed timber end grain without spanning the opening.
  section("beam");
  for(const [x,s] of [[portLeft,-1],[portRight,1]]){
    block(x+s*6,232,0,12,65,344,ebony,wood,0,1.5);
    block(x+s*13,243,326,26,88,41,iron,metal,0,2);
    for(const z of [0,38,321,359])block(x+s*13,243,z,26,89,5,brass,metal,0,1);
  }
  });
  // The cutaway bulkhead stops just outside the runner, including the
  // projected height of the southern cap. Keep the tall lanterns set back.
  if(upperJamb)for(const [x,y,w,h] of [upperJamb,lowerJamb]){
    section("rail");
    const cx=x+w/2,top=y===0,a=top?north[3]:y,b=Math.min(y+h,foot);
    const mid=(a+b)/2,len=b-a;
    block(cx,mid,0,w,len,49,umber,wood,0,2);
    block(cx,mid,49,w,len,4,iron,metal,0,1);
    block(cx,mid,53,w-6,len,4,0x603825,wood,0,1);
    for(const s of sides){
      block(cx+s*(w/2-2),mid,52,3,len,5,brass,metal,0,1);
      block(cx+s*12,mid,57,1.3,len-4,1,gold,metal);
    }
    const bays=Math.ceil(len/116);
    for(let i=0;i<=bays;i++){
      const v=a+6+(len-12)*i/bays;
      // The brass cuffs wrap outside both the iron and the end grain.
      // Shared front planes here cause depth fighting as the camera moves.
      block(cx,v,0,w+2,10,59,iron,metal,0,1);
      for(const s of sides){
        block(cx,v+s*5.5,0,w+3,2.5,60,brass,metal);
        column(cx+s*12,v,59,2.4,1.7,2,gold);
      }
    }
    const post=top?b-32:a+116;
    section("pillar");
    pillar(cx,post,96,34);
    lamp(cx,post,96,.86);
  }
  section(null);
  function sideWall(x,a,b,width){
    block(x,(a+b)/2,0,width,b-a,67,0x462920,wood,0,2);
    for(const d of sides)block(x+d*Math.round(width*.47),(a+b)/2,66,3,b-a,4,brass,metal,0,1);
    block(x,(a+b)/2,66,width-13,b-a,6,0x331d17,wood,0,2);
  }
  const {west,westLower}=cabin.quarter;
  const {eastLower}=cabin.range;
  const doorways=[[west,westLower],[east,eastLower]];
  if(deathmatch)doorways.push([cabin.quarter.east,cabin.quarter.eastLower],[cabin.range.west,cabin.range.westLower]);
  for(const [x,y,w,h] of doorways.flat()){
    const upper=y===north[1]+north[3],cx=x+w/2,exit=upper?y+h:y;
    section("rail");
    sideWall(cx,y,Math.min(y+h,foot),w);
    for(const s of sides){
      block(cx+s*22,y+h/2,72,3,h,2,brass,metal,0,.7);
      for(let v=y+33;v<y+h-15;v+=59)column(cx+s*17,v,72,2.8,2.1,1.8,gold);
    }
    const count=Math.ceil(h/210);
    for(let i=1;i<=count;i++){
      // Set the lower end posts back so the lantern and pillar project
      // inside the solid wall cap, leaving the full doorway usable.
      const inset=!upper&&i===1?55:24;
      const v=exit+(upper?-1:1)*(inset+(i-1)*h/count);
      section("pillar");
      pillar(cx,v,105,44);
      lamp(cx,v,105,.93);
    }
    section("rail");
    block(cx,exit,0,w,10,70,brass,metal,0,2);
    section(null);
  }
  // The brass strips lie flush with the boards between the actual jambs.
  if(!deathmatch)for(const [[x,y,w,h],[,lower]] of doorways){
    section("rail");
    const gap=lower-y-h;
    for(const s of sides){
      const u=x+w/2+s*(w/2-2);
      block(u,lower-gap/2,.2,3,gap,1,brass,metal);
      for(let j=1;j<15;j++)column(u,lower-j*gap/15,1,2.1,1.7,1,gold);
    }
  }
  // Wrap the upper beam in a capped post so it ends flush with the rail.
  section("beam");
  block(returnX,246+rearShift,284,72,36,75,0x42241b,wood,0,2);
  for(const x of [edge+4,end-5])block(x,259+rearShift,283,4,5,76,brass,metal,0,1);
  for(const h of [299,344]){
    block(returnX,254+rearShift,h,72,22,18,iron,metal,0,2);
    for(const s of sides)ball(returnX+s*23,267+rearShift,h+9,3,3,3,gold);
  }
  // Lash chests and casks against the end bulkheads, outside the two gates.
  section(null);
  if(!deathmatch)for(const [left,y,width] of cabin.ship.cargo){
    const s=left<1030?1:-1,x=left+width/2;
    const caskY=y+(y<600?55:96),chestY=y+(y<600?124:28);
    barrel(x+s*14,caskY,0,31);
    barrel(x-s*27,caskY+33,0,19);
    barrel(x-s*28,caskY-19,0,18);
    block(x,chestY,1,80,43,33,0x553623,wood,0,2);
    tube([x-40,chestY,32],[x+40,chestY,32],22,22,0x533320,wood,14);
    for(const d of sides){
      const u=x+d*28;
      block(u,chestY,0,6,46,33,brass,metal,0,1);
      tube([u-3,chestY,32],[u+3,chestY,32],23,23,brass,metal,14);
    }
    block(x,chestY+23,17,14,4,19,gold,metal,0,1.3);
    const top=caskY+4;
    lamp(x+s*14,top,74,.86);
    scroll(t=>[x-s*14+(18+t*9)*cos(t*6*PI),chestY+13*sin(t*6*PI),55-5*t],68,2.4,0xb18352,wood);
  }
  atBackWall(()=>{
  for(const [a,b] of [[1075,1450],[2190,2560],deathmatch?[3096,4380]:[2620,3096]]){
    section("rope");
    rope([a,290,285],[b,290,285],65,3.1);
    rope([a,291,286],[b,291,286],54,1.3);
  }
  for(const x of deathmatch?[1117,2488,3260,4220]:[1117,2488,2700,3010]){
    section("banner");
    line([x-51,262,243],[x+51,262,243],3,brass);
    moving(-1);
    for(let i=0;i<20;i++){
      const at=t=>[x+84*(t-.5),264+6*cos(14*t),64+42*Math.abs(2*t-1)];
      const a=i/20,b=(i+1)/20;
      quad([at(a)[0],at(a)[1],243],[at(b)[0],at(b)[1],243],at(b),at(a),0xffffff,flag,[[a,0],[b,0],[b,1],[a,1]]);
    }
    moving(0);
  }
  // Mounted firing targets in the blind bays. The crossed cutlasses and
  // painted rings are part of the rear panelling, above the walkable deck.
  function trophy(x){
    section("target");
    for(const s of sides){
      const blade=(u,v)=>[x+s*(u-v*.56),242,135+u*.56+v];
      const grip=blade(-100,0);
      line(grip,blade(-69,0),5,ebony,wood);
      ball(...grip,6,5,6,gold);
      line(blade(-71,-16),blade(-71,16),2.6,brass);
      for(let j=0;j<7;j++){
        const edge=(i,k)=>blade(-68+24*i,12*(i/7)**4+k*(i===7?0:8));
        quad(edge(j,-1),edge(j+1,-1),edge(j+1,0),edge(j,0),0x6b6660,metal);
        quad(edge(j,0),edge(j+1,0),edge(j+1,1),edge(j,1),0xd2c1a8,metal);
      }
    }
    const disc=(y,r,d,c,m)=>tube([x,y,135],[x,y+d,135],r,r,c,m,64);
    disc(245,68,16,umber,wood);
    for(const [i,r] of [69,65,58,51,42,33,24,15,7].entries()){
      disc(261+i,r,1,i===0||i===2||i===8?brass:i===1?iron:i%2?0xb29269:0x822435,i<3||i===8?metal:velvet);
    }
    for(let i=0;i<16;i++){
      const a=i*tau/16;
      ball(x+62*cos(a),265,135+62*sin(a),2.2,2,2.2,gold,metal,6,4);
    }
    for(const r of [56,69])scroll(t=>[x+r*cos(t*tau),264,135+r*sin(t*tau)],56,1.5,gold);
    for(const s of sides)block(x+s*92,256,28,21,26,12,0x603622,wood,0,2);
    block(x,254,36,212,37,8,umber,wood,0,2);
    block(x,272,39,212,3,3,brass,metal);
    section("candle");
    for(const s of sides){
      candle(x+s*92,257,44,s===1?21:15);
      lights.push([x+s*92,269,87,.66]);
    }
  }
  if(deathmatch)for(const x of [3450,3740,4030])trophy(x);
  else trophy(2855);
  });
  // All screens share the same stepped housing and animated artwork.
  section(null);
  function display(w,height,outdoor=false){
    const rim=9,edge=w/2-2;
    block(0,-8,0,w,16,height,0x11151e,metal,0,3);
    block(0,-2,2,w-4,5,height-4,0x263346,metal,0,1.5);
    block(0,0,4,w-8,3,height-8,0x050811,metal,0,1);
    const glassHeight=height-2*rim;
    const glassWidth=outdoor?glassHeight*1902/827:w-rim*2;
    face(0,2,rim,glassWidth,glassHeight,plasma);
    if(outdoor){
      // The housings are wider than the panorama. Fill the two returns
      // with vertical carved braid so the entire sky and sea stay visible.
      const [u,v,du,dv]=relief[1];
      for(const s of sides){
        const a=s*(glassWidth/2+3),b=s*(edge-8);
        const p=(x,z)=>[x,2,z];
        const band=uv.map(([i,j])=>[(u+du*j)/2048,(v+dv*i)/2048]);
        quad(p(a,height-rim),p(b,height-rim),p(b,rim),p(a,rim),0xffffff,rug,band);
        block(a,3,rim,5,4,glassHeight,brass,metal,0,1);
      }
    }
    for(const u of [-edge,edge])line([u,1,3],[u,1,height-3],.95,brass);
    for(const z of [2,height-2])line([-edge,1,z],[edge,1,z],.95,brass);
    block(0,2,3,17,1.6,1.8,0x58efe5,gem);
    if(refit){
      for(const s of sides){
        block(s*edge,3,-4,13,16,height+9,0x4a2718,wood,0,2);
        block(s*(edge-6),10,0,3.5,4,height,brass,metal,0,1);
        for(const u of [0,height-10]){
          block(s*edge,4,u,21,21,10,iron,metal,0,1.7);
          ball(s*edge,15,u+5,3,2,3,gold,metal,6,3);
        }
        block(0,5,s===1?height-5:-1,w,9,7,brass,metal,0,1.3);
      }
      const back=outdoor?-3:7; // Both the crest and glass face local Y=2.
      const crown=height+(outdoor?6:-2);
      cartouche(0,back,crown,w*.48,49,0);
      for(const s of sides)cartouche(s*w*.37,back,crown,w*.24,23,1);
    }
  }
  for(const [x,y,w,h] of [cabin.quarter.display,cabin.range.display].filter(Boolean)){
    const center=x+w/2;
    for(const d of sides)block(center+d*w*.327,265+rearShift,48,32,64,226,iron,metal,0,3);
    mesh.place({x:center,y:y+h,z:10},()=>display(w,h/rise-10));
  }
  // The posts, cantilevers, fascia and glass share one rail-local frame.
  // The sills sit above the lantern crowns. No forward pitch is applied.
  if(refit)for(const {x,y,yaw,width:w,radius,half,sag,feet} of deckScreens){
    mesh.place({x,y,yaw},()=>{
      const base=194;
      for(const [i,foot] of feet.entries()){
        mesh.place({x:sides[i]*half,y:sag,yaw:foot.turn},()=>{
          // Fitted iron shoe on the cap rail with brass bolts and two
          // ferrules for the rope ends on either side of the upright.
          block(0,0,28,51,35,7,iron,metal,0,2);
          block(0,17,0,43,6,32,iron,metal,0,1.4);
          for(const d of sides)tube([d*15,19,15],[d*15,21,15],3,3,gold,metal,8);
          block(0,0,35,40,31,5,brass,metal,0,1.3);
          for(const d of sides)for(const e of sides)column(d*21,e*11,35,2.4,2,2,gold,metal,6);
          block(0,0,39,29,25,base-49,umber,wood,0,2);
          block(0,12.5,77,18,3,base-116,ebony,wood,0,1);
          for(const z of [51,67]){
            block(0,0,z-4,38,31,8,iron,metal,0,1.5);
            for(const d of sides)tube([d*16,0,z],[d*21,0,z],6,5,brass,metal,8);
          }
          for(const z of [41,73,base-38,base-23])block(0,0,z,34,29,5,brass,metal,0,1);
          block(0,0,base-18,49,32,8,iron,metal,0,1.4);
          for(const d of sides){
            line([d*9,0,base-62],[d*63,0,base-10],7,ebony,wood);
            line([d*9,6,base-62],[d*63,6,base-10],2,brass);
            tube([d*8,12,base-57],[d*8,16,base-57],3,3,gold,metal,8);
          }
        });
      }
      mesh.bend(radius,()=>{
        block(0,0,base-12,w-8,26,13,umber,wood,0,2);
        block(0,12,base-8,w-10,4,4,brass,metal,0,1);
        mesh.place({x:0,y:-2,z:base},()=>display(w,w*.37,true));
      });
    });
  }
  // The moored flagship and match deck retain their original screens.
  else for(const [x,y,w,yaw] of cabin.railDisplays){
    mesh.place({x,y,yaw},()=>{
      for(const s of sides){
        const u=s*w*.29;
        block(u,-4,25,24,26,106,ebony,wood,0,2);
        for(const z of [35,92,118])block(u,-4,z,29,30,7,brass,metal,0,1.5);
        line([u,-12,71],[u,-71,149],7,iron);
      }
      block(0,-6,121,w-16,22,10,umber,wood,0,2);
      block(0,4,126,w-16,5,4,brass,metal,0,1);
      mesh.place({x:0,y:0,z:131,tilt:1.12},()=>display(w,w*.37));
    });
  }
  const intervals=[];
  const rails=[cabin.quarter,cabin.range].flatMap(r=>[r.south,r.southMiddle,r.southReturn].filter(Boolean));
  for(const [x,y,w] of rails){
    section("handrail");
    block(x+w/2,y+47,0,w,79,31,0x36211b,wood,0,3);
    block(x+w/2,y+80,31,w,4,3,brass,metal);
    for(const v of [13,70])block(x+w/2,y+v,31,w,3,3,brass,metal,0,1);
    block(x+w/2,y+17,31,w,8,7,0x774425,wood,0,2);
    const n=Math.ceil((w-52)/251),step=(w-52)/n;
    for(let i=0;i<=n;i++){
      const u=x+26+step*i;
      if(u<end-55){
        section("pillar");
        pillar(u,y+40,56,39);
        lamp(u,y+40,56,.85);
      }
      if(i)intervals.push([u-step,step]);
    }
  }
  // Square end cap joins both rails, including the projected height of the east wall.
  section("rail");
  block(returnX,foot+35,0,east[2],70,67,0x462920,wood,0,2);
  block(returnX,foot+35,66,east[2]-4,66,5,brass,metal,0,1);
  section("pillar");
  pillar(returnX,foot+35,113,49);
  lamp(returnX,foot+35,113,1);
  section("furniture");
  if(!deathmatch)for(const x of [1200,2457])barrel(x,1211,0,21);
  atBackWall(()=>{
  // Hearth ashlar, brass lintel, firebrick lining and grate.
  const fx=cabin.walls[0][0]+cabin.walls[0][2]/2;
  for(let i=0;i<8;i++){
    block(fx+(i-3.5)*39,308,0,38.5,91,14,slate,stone,0,1.3);
    block(fx+(i-3.5)*39,338,0,38.5,33,16,0x806253,stone,0,1.4);
  }
  // Hearth tiles have independent bevels and a darker joint under the lip.
  for(let i=-5;i<=5;i++){
    block(fx+27*i,347,15,26.5,26,3,i%2?0x695555:0x725952,stone,0,1.1);
  }
  block(fx,253,12,284,49,164,0x332333,stone,0,2);
  for(let j=0;j<9;j++)for(let i=0;i<7;i++){
    block(fx+(i-3)*34+(j%2)*16,279,17+15*j,33,8,14,0x593426,stone,0,1.6);
  }
  for(const s of sides){
    const u=fx+132*s;
    pillar(u,303,167,25);
    for(let i=0;i<4;i++)block(fx+s*95,298,16+18*i,22,44,17.4,0x58413a,stone,0,1.7);
    line([u,319,52],[u,319,122],2,gold);
    scroll(t=>[fx+s*(21+85*t),325,148+13*sin(6.7*t)-10*t],16,2.1,brass);
  }
  arch(fx,321,87,84,48,21,42,slate,stone,13);
  arch(fx,323,87,82,46,3,33,brass);
  block(fx,308,167,301,36,11,0x52382a,wood,0,2);
  block(fx,324,176,302,9,3,brass,metal,0,1.4);
  for(const s of sides){
    for(let i=0;i<5;i++){
      const u=fx+s*(40+i*18);
      ball(u,327,170,1.8,1.9,1.8,gold,metal,7,4);
    }
    scroll(t=>[fx+s*(16+76*t),329,150+7*sin(t*8.2)],19,1.4,gold);
    scroll(t=>[fx+s*(96-11*t*cos(t*6)),329,156+10*t*sin(t*6)],14,1.7,brass);
  }
  block(fx,308,165,298,36,3,gold,metal,0,1);
  if(refit){
    cartouche(fx,250,238,254,53,3);
    for(const s of sides)cartouche(fx+s*91,327,165,111,12,1);
  }
  ball(fx,329,158,14,9,15,gold);
  for(const s of sides)for(let i=0;i<4;i++){
    scroll(t=>[fx+s*(6+i*3+t*(10+i*8)+4*sin(t*7)),335,152-(21-5*i)*t+4*sin(8*t+i)],11,t=>2.4-t*1.6,gold);
  }
  for(const s of sides){
    ball(fx+s*5,338,156,2.4,1.8,2,iron);
    ball(fx+s*5,340,156,1,1,1,0xf5a238,bulb);
    // Fluted cheeks and bronze rosettes framing the opening.
    const u=fx+s*114;
    for(const k of [-1,0,1])line([u+k*5,326,31],[u+k*5,326,135],1.9,brass);
    for(const z of [21,128,154]){
      block(u,327,z,26,10,7,0x855634,metal,0,1.7);
      ball(u,333,z+4,3.8,2.1,3.8,gold);
    }
    scroll(t=>[fx+s*(21+65*t),347,90+52*Math.sqrt(1-t*t)],20,1.4,brass);
  }
  for(let i=0;i<5;i++){
    const u=fx+(i-2)*28;
    tube([u-15,303,21],[u+18,327,26],9,10,0x502118,wood);
    tube([u+17,326,26],[u+20,329,26],7,7,0xff6533,bulb);
  }
  // Charred billets and coals are in front of the fire, below the grate.
  face(fx,329,18,154,102,fire);
  for(let i=0;i<17;i++){
    const u=fx+(i-8)*8;
    ball(u,334,22+9*rand(),6,4,4,i%3?0x391b18:0xff6912,i%3?wood:bulb,6,4);
  }
  for(const s of sides){
    line([fx+s*60,336,22],[fx+s*15,337,36],5.2,0x321310,wood);
    line([fx+s*55,340,23],[fx+s*18,340,35],.8,0xff6533,bulb);
  }
  for(const i of [-65,-34,0,34,65]){
    column(fx+i,340,14,3,3,31,iron);ball(fx+i,340,45,4,4,4,brass,metal,7,4);
  }
  line([fx-71,341,34],[fx+71,341,34],4,iron);
  lights.push([fx,340,44,1.52]);
  for(const x of [1154,1398])candle(x,344,16,14);
  for(const d of sides)candle(1204+d*7,297,179,15+d*5);
  tome(1163,290,179,42,27,.03,teal);tome(1163,290,191,36,23,-.16,wine);
  for(const x of [1364,1386]){
    ball(x,289,192,9,9,14,teal);
    column(x,289,202,4,4,13,gold);column(x,289,210,5,5,3,brass);
  }
  function mantelShip(x,y,z,k){
    const ship=(a,b,h)=>[x+a*k,y+b*k,z+h*k];
    for(let j=-4;j<4;j++){
      const keel=(i,v)=>ship(12*i*(.83+v*.17),v*4,v*11+4*(i/4)**4);
      quad(keel(j,0),keel(j+1,0),keel(j+1,1),keel(j,1),0x241d24,wood);
      line(keel(j,1),keel(j+1,1),1.2*k,gold);
    }
    for(let j=-1;j<2;j++){
      const a=j*23,h=j===0?78:60;
      line(ship(a,1,7),ship(a,1,h),1.2,umber);
      line(ship(a,1,h-7),ship(a+(j===1?22:-18),1,12),.55,brass);
      for(const s of sides){
        line(ship(a,2,h-19),ship(a+s*9,3,11),.7,0x141221);
        for(let l=0;l<4;l++){
          line(ship(a,2,14+4*l),ship(a+s*(8-l),3,14+4*l),.55,0x171421);
        }
      }
      for(const b of [h-10,h-27]){
        line(ship(a-12,1,b),ship(a+10,1,b),.84,brass);
        quad(ship(a-8,1,b),ship(a+9,1,b),ship(a+7,2,b-14),ship(a-13,2,b-15),0xc9976b,velvet);
      }
    }
  }
  mantelShip(1280,294,179,.91);
  if(!deathmatch)for(const [x,y,r] of [[1111,324,24],[1142,284,24],[2573,367,24]])barrel(x,y,0,r);
  section("portal");
  anchorPortal();
  for(const [x,c] of [[1472,0x32e6f4],[2162,refit?0x17c392:0xba61ff]]){
    column(x,336,0,23,19,42,iron);column(x,336,38,21,21,6,brass);
    for(const z of [3,8,34])column(x,336,z,22,22,2,brass);
    for(const d of sides)line([x+d*11,353,7],[x+d*10,352,34],1.2,gold);
    if(refit&&x===2162){
      column(x,336,44,20,16,9,iron,metal,12);
      column(x,336,53,16,15,2,gold,metal,12);
      continue;
    }
    moving(-3);
    column(x,336,48,.25,10,16,c,gem,5);column(x,336,64,10,0,17,c,gem,5);
    moving(0);
  }
  });
  section("furniture");
  // Soft volumes. Squared superellipsoids with button depressions in
  // the upper skin. Brass tacks sit in the valleys of the diamond seams.
  function puff(x,y,z,w,d,h,angle,c,m=hide,tuft=false){
    const n=tuft?56:24,rows=tuft?19:10;
    const power=a=>Math.sign(a)*Math.pow(Math.abs(a),.44);
    const pt=(i,j)=>{
      const a=tau*i/n,b=PI*(j/rows-.5);
      const u=w*.5*power(cos(a)*cos(b)),v=d*.5*power(sin(a)*cos(b));
      const q=tuft?Math.pow(.5+.5*cos(u*.16)*cos(v*.16),5):0;
      return [x+u*cos(angle)-v*sin(angle),y+u*sin(angle)+v*cos(angle),z+power(sin(b))*h*.5-(b>0?q*4:0)];
    };
    if(tuft&&w>45){
      // A regular grid across the crown prevents the central fan of long
      // triangles from flattening the stitched diamonds at grazing angles.
      const cols=18,lines=Math.ceil(d/4);
      const at=(i,j)=>{
        const u=(i/cols-.5)*(w-5),v=(j/lines-.5)*(d-6);
        const seam=Math.abs(Math.cos(.162*u)+Math.cos(.162*v));
        const dent=Math.pow(.5+.5*cos(u*.162)*cos(v*.162),5);
        const roll=(u*2/(w-4))**8+(v*2/(d-5))**14;
        return [x+u*cos(angle)-v*sin(angle),y+u*sin(angle)+v*cos(angle),
          z+h*.5+2.2-5*roll-5.8*dent-1.6*Math.exp(-seam*6)];
      };
      // Share a smooth cushion normal at each stitch. Leave the side seam sharp.
      const normals=Array.from({length:lines+1},(_,j)=>Array.from({length:cols+1},(_,i)=>{
        const u=(at(i-1,j)[2]-at(i+1,j)[2])*cols/(2*(w-5));
        const v=(at(i,j-1)[2]-at(i,j+1)[2])*lines/(2*(d-6));
        return [u*cos(angle)-v*sin(angle),u*sin(angle)+v*cos(angle),1];
      }));
      for(let j=0;j<lines;j++)for(let i=0;i<cols;i++){
        const a=at(i,j),b=at(i+1,j),p=at(i+1,j+1),q=at(i,j+1);
        quad(a,b,p,q,c,m,null,[normals[j][i],normals[j][i+1],normals[j+1][i+1],normals[j+1][i]]);
        if(!i)quad(q,a,along(a,-13),along(q,-13),c,m);
        if(i===cols-1)quad(b,p,along(p,-13),along(b,-13),c,m);
        if(!j)quad(a,b,along(b,-13),along(a,-13),c,m);
        if(j===lines-1)quad(p,q,along(q,-13),along(p,-13),c,m);
      }
      return;
    }
    for(let i=0;i<n;i++)for(let j=0;j<rows;j++){
      quad(pt(i,j),pt(i+1,j),pt(i+1,j+1),pt(i,j+1),c,m);
      if(j===rows/2+1)line(pt(i,j),pt(i+1,j),.88,m===hide?0x6a6860:gold);
    }
  }
  if(deathmatch)furnishDuelDeck(mesh,{ball,barrel,bevel});
  section("furniture");
  for(const {x,y,w,h,turn,faceY} of cabin.sofas){
    const X=x+w/2,Y=y+h/2;
    for(const s of sides)for(const d of sides){
      const u=X+s*(w/2-10),v=Y+d*(h/2-10);
      column(u,v,1,7,5,13,brass);column(u,v,11,6,7,6,gold);
    }
    bevel(X,Y,14,w,h,13,11,0x482519,wood);
    bevel(X,Y,25,w,h,5,12,brass,metal);
    const a=turn?0:PI/2;
    const at=(u,v)=>[X+(turn?-turn*u:v),Y+(turn?v:-faceY*u)];
    const L=turn?h:w;
    // Hand-tacked front seam and narrow gilded rail on the seat apron.
    const run=L*.5-16;
    line([...at(-48,-run),36],[...at(-48,run),36],1.25,0x76462a);
    for(let j=-Math.floor(run/13);j<=Math.floor(run/13);j++){
      column(...at(-48,13*j),36,1.4,1.8,2,gold,metal,7);
    }
    puff(...at(-10,0),37,76,L-27,22,a,0x243b51,hide,true);
    puff(...at(37,0),48,34,L,48,a,0x101f30);
    puff(...at(37,0),67,33,L+1,22,a,0x263e51);
    for(let i=-Math.floor((L-28)/39);i<=Math.floor((L-28)/39);i++){
      const p=at(36,i*19.5);
      column(...p,78,1.5,1.2,1.8,gold,metal,6);
      if(Math.abs(i*19.5)<L/2-30){
        for(const u of i%2?[9.4,-29.4]:[-10])column(...at(u,i*19.4),43,1.7,1.45,3,gold);
      }
    }
    for(const side of sides){
      // Piping, clasp and studs along the rolled outer edge.
      const len=(L-23)*.5;
      for(let j=0;j<12;j++){
        const v=side*j*len/12;
        column(...at(52,v),65,1.35,1.45,2.5,gold,metal,6);
      }
      line([...at(49,0),75],[...at(49,side*len),75],.78,brass);
      for(const v of [22,58,95])if(v<len){
        scroll(t=>[...at(37+16*cos(t*PI),v*side),67+10*sin(t*PI)],8,.9,0x0b2326,hide);
      }
      const v=side*(L/2-13);
      puff(...at(-7,v),49,91,24,36,a,0x21394c);
      for(const k of [-40,24]){
        const [u,b]=at(k,v);
        column(u,b,28,8,7,37,brass);column(u,b,65,8,8,3,gold);
        column(u,b,68,6,5,3,iron);ball(u,b,71,3.8,3.8,3,gold,metal,7,4);
      }
      // Embroidered compass cushions with gilt piping.
      const [u,b]=at(6,v-side*32),r=22,angle=side*.37;
      puff(u,b,64,r*2,r*2,24,angle,0x24384a,hide);
      const stitch=(i,j,z)=>[u+i*cos(angle)-j*sin(angle),b+i*sin(angle)+j*cos(angle),z];
      for(const d of sides){
        line(stitch(-17,19*d,72),stitch(17,19*d,72),.87,brass);
        line(stitch(19*d,-17,72),stitch(19*d,17,72),.87,brass);
        line(stitch(0,0,76),stitch(0,13*d,76),1,gold);
        line(stitch(0,0,76),stitch(10*d,0,76),1,gold);
        for(const s of sides)line(stitch(4*d,0,76),stitch(0,5*s,76),.72,gold);
      }
      column(u,b,76,2,2,1,gold);
    }
  }
  if(!deathmatch)for(const [x,y,w,h] of cabin.tables){
    mesh.place({x:x+w/2,y:y+h/2,scale:w/272},chartTable);
  }
  function chartTable(){
    const tw=272,th=164;
    for(const s of sides)for(const d of sides){
      const x=s*109,y=d*64;
      column(x,y,2,12,9,23,brass);column(x,y,18,11,15,20,umber,wood);
    }
    for(const [z,r,h,c,m] of [[16,-5,9,ebony,wood],[25,0,4,brass,metal],[29,0,12,umber,wood],[41,2,4,brass,metal],[45,-3,6,0x633f32,wood]]){
      bevel(0,0,z,tw+r,th+r,h,24,c,m);
    }
    for(const s of sides){
      for(const d of sides){
        column(s*120,d*64,51,5,4,3,gold);
        block(s*119,d*65,51,35,12,3,brass,metal,-s*d*.78,1);
        column(s*119,d*65,54,3,3,2,gold);
      }
      for(let i=-7;i<=7;i++)column(15*i,s*77,50,1.6,1.7,2,gold,metal,6);
    }
    for(const s of sides){
      line([s*105,th/2+1,19],[s*10,th/2+1,19],1.3,gold);
      line([s*101,83,32],[s*26,83,32],1.6,0x43f5ed,gem);
      block(s*13,82,21,14,4,19,brass,metal,0,1.6);
    }
    for(const s of sides){
      line([s*129,-53,51],[s*129,53,51],1,gold);
      for(const d of sides){
        line([s*15,d*75,51],[s*109,d*75,51],1,brass);
        column(94*s,75*d,51,2,1.6,1.5,gold);
      }
    }
    if(refit)for(const s of sides){
      cartouche(s*65,83,22,83,18,1);
      paint(s*95-13,-42,26,84,51.25,rug,relief[2]);
    }
    ball(0,84,31,9,4,10,gold);ball(0,88,32,4,3,4,iron);
    column(0,0,51,68,68,3,gold,metal,60);
    for(let i=0;i<64;i++){
      const p=j=>[65*cos(tau*j/64),65*sin(tau*j/64),54.5];
      const u=j=>[.5+.5*cos(tau*j/64),.5+.5*sin(tau*j/64)];
      quad([0,0,54.5],p(i),p(i+1),[0,0,54.5],0xffffff,enamel,
        [[.5,.5],u(i),u(i+1),[.5,.5]].map(([x,y])=>[(1240+512*x)/2048,(1512+512*y)/2048]));
    }
    for(let j=0;j<24;j++){
      const a=j*PI/12;
      line([59*cos(a),59*sin(a),55],[64*cos(a),64*sin(a),55],j%3?.64:1.28,gold);
    }
    // Brass dividers and a little scatter of doubloons beside the rolled chart.
    for(const s of sides)line([83,-3,53],[108,-8+8*s,53],1.2,gold);
    column(83,-3,53,2.4,2.4,2,brass);
    for(const [x,y,z] of [[-94,6,51],[-87,1,51],[-105,3,51],[-94,7,53],[-96,7,55]])
      column(x,y,z,4.6,4.4,2,gold,metal,10);
    tome(-87,-46,51,44,39,-.17,0x1c3443);
    tome(-86,-46,63,45,39,-.3,0x1c3443);
    block(88,40,51,45,49,2,0xecc78d,velvet,.17);
    quad([70,12,53.4],[114,20,53.4],[106,68,53.4],[62,60,53.4],
      0xffffff,enamel,uv.map(([u,v])=>[(1770+256*u)/2048,(1770+256*v)/2048]));
    for(const x of [66,110])line([x+4,12+(x-66)*.18,56],[x-4,61+(x-66)*.18,56],4,0xecbe86,velvet);
    for(const s of sides){
      const x=s*87,y=-s*44;
      for(const [dx,dy,h] of [[0,-7,26],[12,7,15],[-11,8,9]])candle(x+dx,y+dy,51,h);
      lights.push([x,y,93,.83]);
    }
  }
  if(deathmatch)return;
  if(refit)armillary();
  else seasonalTree();
  function armillary(){
    section("furniture");
    // Navigator's armillary, in the alcove on the right of the portal.
    // Four inclined brass great circles cradle the suspended tide crystal.
    const X=2493,Y=350;
    for(const [z,r,s,h,c,m] of [[0,80,78,10,iron,metal],[10,75,72,5,gold,metal],
      [15,70,62,38,umber,wood],[53,63,70,9,brass,metal],[62,69,67,6,iron,metal],
      [68,66,33,12,teal,metal],[80,32,23,11,brass,metal],[91,28,16,10,gold,metal]]){
      column(X,Y,z,r,s,h,c,m,24);
    }
    for(let i=0;i<16;i++){
      const a=tau*i/16;
      line([X+71*cos(a),Y+71*sin(a),15],[X+63*cos(a),Y+63*sin(a),53],2.6,brass);
    }
    const ring=(angle,tilt,r,t)=>{
      const a=t*tau,u=cos(a)*r,v=sin(a)*r;
      return [X+u*cos(angle)-v*sin(angle)*cos(tilt),
        Y+u*sin(angle)+v*cos(angle)*cos(tilt),166+v*sin(tilt)];
    };
    for(const [a,b,r] of [[0,PI/2,80],[.74,1.19,71],[-.54,.38,85],[-1.28,1.05,64]]){
      scroll(t=>ring(a,b,r,t),40,3.8,brass);
      scroll(t=>ring(a,b,r-4,t),40,1.1,gold);
      for(let i=0;i<24;i++)line(ring(a,b,r-3,i/24),ring(a,b,r+(i%6?3:9),i/24),1.6,gold);
    }
    for(const s of sides){
      tube([X,Y,162],[X,Y,162+s*46],26,0,0x13ba89,gem,6);
      for(let j=0;j<6;j++){
        const a=j*PI/3;
        line([X+26*cos(a),Y+26*sin(a),162],[X,Y,162+s*46],1.2,brass);
      }
      column(X+78*s,Y,17,9,6,149,iron,metal,9);
      for(const z of [21,97,145,164])column(X+78*s,Y,z,10,10,5,brass);
      ball(X+78*s,Y,168,10,10,10,gold);
    }
    ball(X,Y,246,9,9,11,brass);
    column(X,Y,253,7,0,23,gold);
    cartouche(X,Y+69,23,96,24,2);
  }
  // The moored Campaign ship retains the original decorations.
  function seasonalTree(){
    section("holiday");
    // A tiered fir, individually drooping boughs, baubles and wrapped parcels.
    const Xtree=2493,Ytree=335;
    column(Xtree,Ytree,0,20,12,100,umber,wood);
    const conifer=(a,z,d=0)=>{
      const r=96-.312*z+d;
      return [Xtree+cos(a)*r,Ytree+sin(a)*r,z];
    };
    for(let j=0;j<9;j++){
      const z=42+j*28,r=96-.312*z;
      column(Xtree,Ytree,z-15,r,r*.18,55,0x0e2d27,leaf,21);
      for(let i=0;i<32;i++){
        const a=i*tau/32+j*1.83;
        const b=conifer(a,z,rand()*13);
        b[2]-=rand()*18;
        const c=conifer(a+.1,z+29,-r*.48);
        for(let f=0;f<6;f++){
          const w=(.6+rand())*(1-j/12)*10;
          const tip=blend(c,b,1-f*.126);
          tip[2]+=rand()*9;
          const r0=blend(c,b,.63-f*.117);
          const p=t=>[r0[0]+sin(a)*w*t,r0[1]-cos(a)*w*t,r0[2]-5];
          quad(p(-1),tip,p(1),r0,[0x1f5034,0x214433,0x15382b,0x38582d][f%4],leaf);
        }
      }
    }
    const string=t=>conifer(t*7*tau,41+218*t+6*cos(t*7*tau),10);
    scroll(string,199,1.3,brass);
    for(let i=0;i<115;i++){
      const p=string(i/115);
      ball(...p,2.15,2.15,2.15,i%3?0xffdc86:0xffae51,bulb,6,4);
      if(!(i%5))ball(...along(p,-6),1.2,1.3,1.7,0xffc156,bulb,6,4);
    }
    for(let j=0;j<4;j++){
      const curl=t=>conifer(t*tau+.36*j,74+j*48+9*cos(t*tau*5),8);
      scroll(curl,72,3.8,0x89251b,velvet);
      scroll(t=>along(curl(t),3.7),72,1.1,brass);
    }
    for(let i=0;i<63;i++){
      const p=conifer(i*2.39,42+194*rand(),rand()*10+6);
      ball(...p,6,6,7,i%3?0xb32421:gold,metal,8,5);column(...along(p,6),2,2,3,brass);
    }
    for(let i=0;i<8;i++){
      const a=PI*i/4,r=i%2?12:22;
      tube([Xtree,Ytree+8,274],[Xtree+r*cos(a),Ytree+8,274+1.25*r*sin(a)],5,.2,0xffce56,bulb);
    }
    for(let i=0;i<20;i++){
      const t=-.48+(i%13)*.342+(i>=13?.2:0),z=i>=13?31:0;
      const x=Xtree+(i>=13?66:92)*cos(t)+rand()*13,y=Ytree+(i>=13?69:90)*sin(t)+rand()*18-8;
      const w=20+rand()*19,h=i>=13?w*(.53+rand()*.63):21+rand()*15;
      block(x,y,z,w,w,h,[wine,0x21524a,0x941b19,0x4c2854,0xab5924][i%5],velvet,t,1.5);
      block(x,y,z+h,w+2,w+2,5,[0x87262e,0x126455,0xb63b1c,0x6a2967,0x984625][i%5],velvet,t,1.3);
      for(const a of [t,t+PI/2])block(x,y,z,w+3,4,h+6,gold,metal,a,1);
      for(const s of sides)scroll(t=>[x+s*(5-5*cos(t*tau)),y+sin(t*tau)*2,z+h+8+sin(t*tau)*3],9,1.3,gold);
    }
  }
  lamp(2406,409,2,.77);
  // A pair of small brass-bound sea chests under the starboard flag.
  for(const [x,y,a] of [[2571,397,-.39],[2559,423,-.23]]){
    block(x,y,0,45,22,22,0x4a2717,wood,a,2);
    const alongChest=(dx,dy,z)=>[x+dx*cos(a)-dy*sin(a),y+dx*sin(a)+dy*cos(a),z];
    tube(alongChest(-23,0,22),alongChest(23,0,22),11,11,0x522b1f,wood,12);
    for(const s of sides){
      tube(alongChest(s*14,0,22),alongChest(s*17,0,22),12,12,brass,metal,12);
      line(alongChest(s*15,11,0),alongChest(s*15,11,22),1.5,brass);
    }
    block(...alongChest(0,12,13),6,2,10,gold,metal,a,1);
  }
  if(refit)lanternRail();
  else evergreenRail();
  function lanternRail(){
    // Pair of fluted post lanterns and leather-bound logbooks on the old
    // corner plinths. Their feet stay within the existing solid cutaways.
    for(const x of [1146,2520]){
      const y=1198;
      pillar(x,y,104,53);
      lamp(x,y,104,1.4);
      for(const s of sides){
        column(x+s*38,y,0,15,12,19,brass,metal,10);
        column(x+s*38,y,19,12,16,5,gold,metal,10);
        if(s>0)tome(x+s*38,y,24,36,49,.16*s,wine);
        else for(let j=0;j<14;j++){
          const a=2.4*j,r=16+rand()*22,h=14+rand()*26;
          const blade=(t,d)=>{
            const w=sin(PI*t);
            return [x+s*38+r*t*cos(a)-d*7*w*sin(a),y+r*t*sin(a)+d*7*w*cos(a),
              24+h*t+(.61*h-3*Math.abs(d))*w];
          };
          for(let i=0;i<4;i++)for(const d of sides){
            const p=i/4,q=(i+1)/4;
            quad(blade(p,0),blade(p,d),blade(q,d),blade(q,0),d>0?0x33603c:0x24432e,leaf);
          }
        }
      }
    }
    // Carved cap rails, with dark timber between individual brass sleeves.
    for(const [start,span] of intervals){
      section("handrail");
      paint(start+24,1261,span-48,43,35.9,rug,relief[1]);
      for(const s of sides){
        const x=start+span*.5+s*(span*.5-29);
        block(x,1282,32,10,51,6,brass,metal,0,1.2);
        column(x,1282,38,3,2,2,gold);
      }
    }
  }
  function evergreenRail(){
    // The two small trees are tucked into the blocked corners by the stern.
    // Fewer tiers and bulbs for their smaller projected area.
    for(const x of [1146,2520]){
      const y=1198;
      column(x,y,0,22,18,36,umber,wood,12);
      column(x,y,24,21,21,4,brass);
      const branch=(a,r,z)=>[x+r*cos(a),y+r*sin(a),z];
      for(let i=0;i<6;i++){
        const h=32+i*21,r=49-i*6.6;
        column(x,y,h-4,r-4,2,46,0x0d3126,leaf,17);
        for(let j=0;j<20;j++){
          const a=tau*j/20+i;
          const tip=branch(a,r+8*rand(),h-10*rand());
          const crown=branch(a,r*.38,h+26);
          for(const s of sides)quad(tip,branch(a+.21*s,r*.83,h+3),crown,branch(a,r*.81,h+10),j%3?0x215034:0x364b2b,leaf);
        }
      }
      const goldThread=t=>branch(tau*5*t,56-t*35,34+103*t+6*cos(tau*10*t));
      scroll(goldThread,85,1.3,brass);
      for(let j=0;j<48;j++){
        const lit=j%3!==0;
        const r=lit?2.2:4.7;
        ball(...goldThread(j/48),r,r,r,lit?0xffcc66:0xbd1929,lit?bulb:metal,6,4);
      }
      for(let j=0;j<8;j++){
        const a=PI*j/4,r=j%2?7:14;
        tube([x,y,175],[x+r*cos(a),y,175+1.23*r*sin(a)],3.3,0,0xffcf61,bulb);
      }
      for(const s of sides){
        const u=x+21*s;
        block(u,y+26,0,26,22,21,s===1?wine:teal,velvet,0,1.3);
        for(const a of [0,PI/2])block(u,y+26,0,27,3,22,brass,metal,a);
      }
      lights.push([x,y,148,.84]);
    }
    // Raised evergreen garlands on the south rail.
    function garland(a,span){
      const at=t=>[a+t*span,1283+27*sin(t*PI),48+5*sin(t*6*PI)];
      scroll(at,28,5,0x1d492c,leaf);
      for(let j=1;j<27;j++){
        const p=at(j/27);
        for(const s of sides)tube(p,[p[0]-7,p[1]+s*9,p[2]+2],4,.5,0x234632,leaf,5);
        if(j%3===0)ball(...along(p,7),2.6,2.6,2.6,j%6?0xffbe52:0xb71e2a,j%6?bulb:metal,6,4);
      }
    }
    for(const [start,span] of intervals){
      section("garland");
      garland(start,span);
    }
  }
  section(null);
  // Coiled rope by the port bulkhead.
  scroll(t=>[1134+(14+t*17)*cos(34*t),383+(14+t*17)*sin(34*t),10-t*4],134,3.8,0x936b49,wood);
}
