import {matchDeck as cabin} from "./lobby-plan.js";

const {cos,sin,PI}=Math,tau=2*PI,sides=[-1,1];
const metal=1,wood=2,atlas=8,gem=17;
const walnut=0x61351f,oak=0x905330,bronze=0xb57035,gold=0xf6b64e,
  dark=0x291e23,iron=0x252635;

// Model the low cover pieces in deck units, in the same static mesh and
// shadow atlas as the rest of the ship. The inlays are never obstructions.
export function furnishDuelDeck(mesh,{ball,barrel,bevel}){
  const {block,column,line,quad,section,place}=mesh;

  function chartTable(){
    for(const s of sides)for(const d of sides){
      column(s*88,d*60,0,14,10,24,walnut,wood);
      column(s*88,d*60,3,14,15,5,bronze);
    }
    for(const [z,w,h,c,m] of [[12,250,10,dark,wood],[22,264,5,gold,metal],
      [27,260,16,walnut,wood],[43,272,5,bronze,metal],[48,264,4,oak,wood],
      [52,230,2,dark,metal]]){
      bevel(0,0,z,w,w-56,h,Math.round(w*.22),c,m);
    }
    // A recessed illuminated nautical chart within the eight-sided bezel.
    const p=(i,r,z)=>[r*cos((i+.5)*PI/4),r*.77*sin((i+.5)*PI/4),z];
    const uv=v=>[(1496+2.36*v[0])/2048,(1768+3.06*v[1])/2048];
    for(let i=0;i<8;i++){
      const a=p(i,107,55),b=p(i+1,107,55),o=[0,0,55];
      quad(o,a,b,o,0xffffff,atlas,[uv(o),uv(a),uv(b),uv(o)]);
      for(const r of [109,127])line(p(i,r,55),p(i+1,r,55),r===109?4:2,gold);
      column(...p(i,125,55),6,5,5,bronze);
      column(...p(i,125,60),3,2,2,0x52eadc,gem);
      line(p(i,137,33),p(i+1,137,33),1.75,bronze);
    }
    for(const s of sides){
      line([s*10,103,34],[s*59,103,34],2.2,0x38efd4,gem);
      for(const d of sides)column(s*112,d*48,52,4,4,4,gold);
    }
    ball(0,104,34,11,6,10,bronze);
    ball(0,109,34,6,3,6,0x66e9e9,gem);
  }

  function cargo([x,y,w,h]){
    section("furniture");
    const cx=x+82,cy=y+h/2;
    bevel(cx,cy,1,152,108,95,5,walnut,wood);
    for(let i=-3;i<=3;i++){
      block(cx+i*20,cy,96,19.5,99,4,i%2?walnut:oak,wood,0,1.4);
      block(cx+i*20,cy+54,6,19.5,3,86,oak,wood,0,1.1);
    }
    for(const s of sides){
      block(cx+73*s,cy,3,11,114,99,dark,wood,0,1.4);
      block(cx,cy+s*52,95,155,9,9,bronze,metal,0,1);
      block(cx,cy+56,45+s*39,154,6,10,bronze,metal,0,1);
      for(const v of [-1,1]){
        block(cx+73*s,cy+52*v,4,11,10,98,bronze,metal,0,1.2);
        column(cx+73*s,cy+52*v,102,3,2,2,gold);
        ball(cx+73*s,cy+60,45+39*v,3,2,3,gold);
      }
      // Rope stays run over the lid and down both faces.
      for(const d of [-3,3]){
        const a=[cx-s*51+d,cy-56,105],b=[cx+s*51+d,cy+56,105];
        line(a,b,3.8,0xd19351,wood);
        line(b,[b[0],cy+59,3],3.8,0xd19351,wood);
        line(a,[a[0],cy-58,3],3.8,0xd19351,wood);
      }
    }
    for(const [u,v,r] of [[w-104,41,38],[w-40,77,34]]){
      barrel(x+u,y+v,1,r);
      column(x+u,y+v,2.35*r+2,r*.91,r*.91,3,bronze);
      column(x+u,y+v,2.35*r+5,r*.79,r*.79,1,walnut,wood);
      column(x+u+12,y+v,2.35*r+6,3,3,2,gold);
    }
  }

  function rack([x,y,w,h]){
    const cx=x+w/2;
    bevel(cx,y+h/2,1,w,h,10,6,walnut,wood);
    for(const s of sides){
      const u=cx+33*s;
      column(u,y+52,9,5,4,94,bronze);
      ball(u,y+52,103,6,6,6,gold);
    }
    for(const z of [21,76]){
      block(cx,y+52,z,80,10,7,walnut,wood,0,1);
      block(cx,y+58,z,80,2,3,gold,metal);
    }
    for(const dx of [-19,0,19]){
      const u=cx+dx;
      line([u,y+62,12],[u,y+62,97],3.8,iron);
      line([u-8,y+62,95],[u+8,y+62,95],2.7,gold);
      column(u,y+62,98,3,3,18,oak,wood);
      ball(u,y+62,117,4,4,4,gold);
    }
  }

  // Flat strips with explicit top normals stay crisp at the gameplay camera.
  function stroke(points,width,color,z=1.2){
    for(let i=1;i<points.length;i++){
      const [x,y]=points[i-1],[u,v]=points[i],k=width/(2*Math.hypot(u-x,v-y));
      const dx=(y-v)*k,dy=(u-x)*k;
      quad([x-dx,y-dy,z],[u-dx,v-dy,z],[u+dx,v+dy,z],[x+dx,y+dy,z],color,metal);
    }
  }
  function dial(x,y,r,rose){
    const c=rose?gold:0xb17242;
    const ring=(a,d)=>[x+d*cos(a),y+d*sin(a)];
    for(const d of [r,r-10])stroke(Array.from({length:97},(_,i)=>ring(i*tau/96,d)),d===r?4:2,c);
    for(let i=0;i<32;i++){
      const a=i*tau/32;
      stroke([ring(a,r-11),ring(a,r-(i%4?17:24))],i%4?2:4,c);
    }
    if(rose){
      for(let i=0;i<8;i++){
        const a=i*PI/4;
        const tip=ring(a,i%2?r*.74:r+19),o=[x,y,1.8];
        for(const s of sides){
          const q=ring(a+s*PI/8,26),p=[...tip,1.8],m=[...q,1.8];
          if(s>0)quad(o,p,m,o,gold,metal);
          else quad(o,m,p,o,bronze,metal);
        }
      }
      column(x,y,2,10,9,1,gold,metal,16);
      return;
    }
    // Hammered octopus inlay: pear-shaped mantle and four paired curls.
    const outline=Array.from({length:49},(_,i)=>{
      const a=i*tau/48;
      return [x+40*cos(a)*(1-.3*sin(a)),y-45+48*sin(a)];
    });
    stroke(outline,6,c);
    for(const s of sides){
      stroke([[x+7*s,y-27],[x+s*26,y-33]],5,c);
      for(let j=0;j<4;j++){
        const ax=[94,101,70,25][j],ay=[-52,14,71,94][j];
        const pts=Array.from({length:41},(_,i)=>{
          const t=i/40,a=PI+tau*t*(j%2?-1:1),d=(1-t)*28+3;
          const k=Math.min(1,t*3.2);
          return [x+s*(9+k*(ax+d*cos(a)-9)),y-4+k*(ay+d*sin(a)+4)];
        });
        stroke(pts,6,c);
      }
    }
  }

  section("inlay");
  dial(2825,738,125,true);
  dial(3480,736,186,false);
  section("furniture");
  const [x,y,w,h]=cabin.tables[0];
  place({x:x+w/2,y:y+h/2},chartTable);
  for(const box of cabin.freight)cargo(box);
  for(const [u,v] of cabin.battery){
    for(const [i,j,z] of [[0,0,0],[1,0,0],[2,0,0],[.5,-1,0],[1.5,-1,0],[1,-.38,1]]){
      ball(u+95+i*25,v+33+j*23,14+z*20,13,13,13,iron,metal,12,8);
    }
  }
  for(const box of [cabin.range.rackLeft,cabin.range.rackRight])rack(box);
  for(const x of [1106,2476]){
    const y=438;
    column(x,y,0,20,29,44,bronze,metal,14);
    column(x,y,40,31,31,6,gold,metal,14);
    for(let i=0;i<14;i++){
      const a=tau*i/14,dx=cos(a),dy=sin(a),h=72+(i%4)*11;
      const tip=[x+dx*44,y+dy*44,h],base=[x,y,40],mid=[x+dx*24,y+dy*24,h+12];
      for(const s of sides)quad(base,[mid[0]-s*dy*8,mid[1]+s*dx*8,h-12],tip,mid,
        i%2?0x327946:0x669346,4);
    }
  }
}
