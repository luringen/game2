import {RISE} from "./quay-geometry.js";
import {bronze} from "./forest-corsair.js";

// Gameplay coordinates are the orthographic ground chart. A chart point
// (x,y) at level z is rendered at (x,y+RISE*z,z) without moving its hitbox.
// The north shore is the datum, the court is one flight down and the south
// shore is two flights down. Positive chart Y always points downhill.
export const drop=20,foot=126.25,lip=180.75,steps=10,throat=58;
const flank=224,inner=105,outer=201;
const spread=x=>Math.min(1,Math.max(0,(Math.abs(x)-throat)/(flank-throat)));
const start=k=>foot+(inner-foot)*k;
const end=k=>lip+(outer-lip)*k;

function grade(t){
  if(t<=0)return 0;
  if(t>=1)return 1;
  // Ease into level ground at each end. Use the same curve for lighting,
  // moving feet, terrain, and the tops of the actual stone steps.
  const a=.14;
  return (t<a?t*t/(2*a):t>1-a?1-a-(1-t)**2/(2*a):t-a*.5)/(1-a);
}
export function heightAt(u,v){
  if(v<=-outer)return 0;
  if(v>=outer)return -2*drop;
  if(Math.abs(v)<=inner)return -drop;
  const k=spread(u),a=start(k);
  return -drop*(1+Math.sign(v)*grade((Math.abs(v)-a)/(end(k)-a)));
}
export function groundZ(world,x,y){
  const {scale:S,objective:[u,v]}=world;
  return heightAt((x-u)/S,(y-v)/S)*S;
}

// All three terraces share vertices at their boundaries with the two
// grades. The side roads follow longer, gentler banks outside the cliffs.
// Continue the sea behind the tall northern masts and just past the keel
// in the south. The chart UVs and the three playable terraces stay fixed.
export const openSea=84;
export function courtGround(quad,cx,cy,w,h){
  // Separate offshore strips preserve interpolation across the coastal roads.
  const columns=[-cx-openSea,-cx,-flank,-throat,throat,flank,w-cx,w-cx+openSea];
  const count=steps*2;
  function column(u){
    const k=spread(u),a=start(k),b=end(k),rows=[-cy-openSea];
    for(let i=0;i<=count;i++)rows.push(-b+(b-a)*i/count);
    for(let i=0;i<=count;i++)rows.push(a+(b-a)*i/count);
    rows.push(h-cy+openSea);
    return rows.map(v=>{
      const z=heightAt(u,v),x=cx+u,y=cy+v;
      const dx=heightAt(u+.5,v)-heightAt(u-.5,v);
      const dy=heightAt(u,v+.5)-heightAt(u,v-.5);
      return {p:[x,y+z*RISE,z],uv:[x/w,y/h],n:[-dx,-dy,1+dy*RISE]};
    });
  }
  let left=column(columns[0]);
  for(const x of columns.slice(1)){
    const right=column(x);
    for(let j=1;j<left.length;j++){
      const corners=[left[j-1],right[j-1],right[j],left[j]];
      quad(...corners.map(c=>c.p),0xffffff,25,corners.map(c=>c.uv),corners.map(c=>c.n));
    }
    left=right;
  }
}

// Both gates use the same north-facing flight, translated to the high
// landing of the respective terrace. The front of every riser faces south.
const downhill=sign=>sign<0?-foot:lip;
export function retainingWall({block},cx,cy,sign){
  const lower=cy+downhill(sign)-RISE*drop,upper=cy+downhill(sign)-(lip-foot);
  for(const side of [-1,1]){
    block(cx+side*(throat+1.6),(lower+upper)/2,-drop-1,4,lower-upper+1,drop+1,0x46524e,23,0,.4);
    // Ashlar beneath the crest ties the stairs into the adjacent cliff.
    const v=cy+sign*156;
    for(let i=0;i<5;i++){
      const x=cx+side*(64.5+i*12.5);
      block(x,v,-drop-.7,12.42,7,drop+1.6,0x46504e,23,0,.56);
      block(x,v,0,12.47,7.5,2.1,0x667065,22,0,.52);
    }
  }
}

export function flight({block},cx,cy,sign,tone){
  const run=(lip-foot)/steps,base=cy+downhill(sign);
  for(let j=0;j<steps;j++){
    const low=drop*(grade(j/steps)-1),z=drop*(grade((j+1)/steps)-1);
    const front=base-j*run+low*RISE,back=base-(j+1)*run+z*RISE;
    const y=(front+back)/2,d=front-back,w=53-j*.71;
    const cols=6+j%2;
    block(cx,y,-drop-.9,throat*2,d+.08,z+drop+.73,0x343d3d,23);
    for(let i=0;i<cols;i++){
      const l=Math.max(0,i-.5*(j%2)),r=Math.min(6,i+1-.5*(j%2));
      const x=cx+w*((l+r)/6-1),span=2*w*(r-l)/6;
      block(x,y,low-.54,span-.064,d+.02,z-low+.54,tone([0x687373,0x788480,0x6a7678,0x79867f]),20,0,.24);
      block(x,front-.39,z-.38,span-.26,.82,.48,0xb3b6a2,23,0,.105);
    }
    for(const q of [-1,1]){
      const x=cx+q*w;
      block(x,y,low-1,6,d+.08,z-low+4,0x485453,23,0,.38);
      block(x,y,z+3,1,d,.24,0xb67a38,bronze);
    }
  }
}
