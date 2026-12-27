import {sprays} from "./forest-groves.js";
import {RISE} from "./quay-geometry.js";

// Each tree has its own leader and lateral branch sockets. In a fork
// record the first number is the index into that tree's leader.
const forms=[
  {stem:[[0,0,0],[-4,1,7],[-2,1,14],[6,0,21],[9,-1,27],[2,-2,32],[-3,-2,38],[1,-3,44]],
    forks:[[2,23,1,22,28],[3,-17,1,26,25],[4,20,-2,33,23],[5,-12,1,36,23],[6,9,2,41,20]]},
  {stem:[[0,0,0],[4,0,8],[4,-1,15],[-3,0,21],[-9,-2,25],[-7,-1,33],[0,-2,37],[7,-3,41]],
    forks:[[2,-22,2,21,28],[2,18,-2,25,24],[4,-21,-3,31,23],[5,11,1,34,28],[6,-8,2,39,21]]},
  {stem:[[0,0,0],[-6,0,6],[-8,1,12],[-4,0,20],[1,-2,27],[9,-2,31],[15,-4,36],[12,-3,41]],
    forks:[[2,10,3,18,26],[3,-16,1,26,27],[4,24,0,28,23],[5,-7,-3,35,28],[6,24,-1,38,19]]},
  {stem:[[0,0,0],[2,0,8],[8,1,15],[10,0,21],[5,0,26],[-3,-1,30],[-5,0,36],[-11,-2,42]],
    forks:[[2,24,2,22,24],[3,-11,2,24,28],[4,18,0,31,27],[5,-20,1,33,24],[6,5,-2,39,25]]},
  {stem:[[0,0,0],[-3,1,7],[0,2,12],[2,0,18],[-3,-2,25],[-2,-1,32],[6,-3,37],[4,-4,46]],
    forks:[[2,-19,0,21,28],[3,24,0,25,25],[4,-15,2,32,28],[5,17,-2,35,22],[6,-8,0,41,23]]}
];
const {sin,cos}=Math;
export function growCedar({reef,moving,foliage,glimmers,trees},peak,surface,side,variant,scale){
  const [x,y,z]=peak,form=forms[variant],k=scale;
  const point=(u,v,h)=>[x+side*u*k,y+v*k,z+h*k*.90];
  const wood=reef.branchBuilder(point,side);
  const stem=form.stem;
  // Roots wrap the crown, shoulder and foot of the actual stone.
  if(surface){
    const root=reef.branchBuilder((...p)=>p,1);
    for(const edge of [5.8,8.5,10.6,12.8,15.4]){
      const start=edge+.36*cos(x+edge),path=[point(...stem[1]),[x,y,z+1]];
      for(let j=5;j>=0;j--){
        const q=surface(start+.44*sin(1.13*j+edge)+.24*cos(x*.7+j),j);
        const lift=j>3?.84:j===0?-.3:.21;
        const inset=j<1?-.7:.57;
        path.push([q[0]+Math.sign(q[0]-x)*inset,q[1]+inset,q[2]+lift]);
      }
      root(path,[3.2,3.7,3,2.31,1.78,1.21,.74,.15],7);
      if(edge>9&&edge<14){
        const tips=[path[3],path[4],surface(edge+.71,2),surface(edge+1.08,1),surface(edge+.88,0)];
        for(const v of tips.slice(2))v[1]+=.93;
        root(tips,[1.34,1.09,.85,.58,.08],5);
      }
    }
  }else{
    for(const a of [-.34,.5,1.5,2.5,3.25]){
      const u=cos(a),v=sin(a);
      wood([stem[1],[3*u,4*v,1],[9*u,8*v,.44],[14*u,12*v,-2],[16*u,13*v,-8]],
        [3.7,3.3,1.93,1.14,.11],6);
    }
  }
  moving(-z-1);
  wood(stem,[6.55,5.69,5,4.21,3.75,2.88,2.07,.81].map(n=>n*k),12);
  let serial=variant;
  function pad(u,v,h,w,sky){
    // Nest a lit ridge over a wider shaded underside. The grid for
    // each spray is bent in depth by the grove vertex shader.
    const sx=w*k*1.22;
    for(const layer of [0,1]){
      const size=sx*(layer?.82:1);
      const p=point(u+layer*2.7*side,v+layer*.6,h-2+layer*2.7);
      foliage.push([sprays[serial++%4],...p,size,size*(layer?.32:.36),sin(x+serial)>0,sky*(layer?1:.78)]);
    }
  }
  for(const [joint,u,v,h,w] of form.forks){
    const [a,b,c]=stem[joint],dx=u-a;
    const elbow=[a+.49*dx,b+.46*(v-b),c+.23*(h-c)+.12];
    const fork=[a+.78*dx,v,h-3.8];
    wood([stem[joint],[a+.22*dx,b,c+1],elbow,fork,[u,v,h+1]],
      [2.91,2.51,1.87,1.29,.49].map(n=>n*k),7);
    const spur=[u-.31*dx,v+2,h+3];
    wood([elbow,[elbow[0]-.36,elbow[1]+1,h-1],spur],[1.28,.94,.33],5);
    pad(u,v,h,w,.77+h*.009);
    pad(...spur,w*.64,.91+h*.006);
  }
  pad(...stem.at(-1),27,1.35);
  moving(0);
  trees.push({x,y,z,variant,scale,side});
  glimmers.push([x,y-RISE*(z+13*k),61*k]);
}
