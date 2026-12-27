import {RISE} from "./quay-geometry.js";

// Campaign coordinates are the orthographic ground chart. To seat something
// on a lower level, travel down the viewing ray: (x, y + rise*z, z).
// Its depth, normal, light vectors and shadows change, while its projected
// footprint (including any ground spell or aim ray) stays exactly on the chart.
export const drop=20,foot=126.25,lip=180.75,steps=10,throat=58;
// One quadrant of the retaining course, underneath the four existing cliffs.
// x, lower toe, upper rim. The long lateral face is split at the last pier.
const profile=[[throat,135,156],[122,135,153],[132,115,142],[160,108,126],
  [171,83,115],[186,77,96],[201,0,0]];
export function heightAt(u,v){
  const x=Math.abs(u),y=Math.abs(v);
  if(y>=lip||x>=profile.at(-1)[0])return 0;
  if(x<=throat){
    if(y<=foot)return -drop;
    const t=(y-foot)/(lip-foot);
    // Ease into both landings without making either flight too steep.
    const a=.14;
    const k=t<a?t*t/(2*a):t>1-a?1-a-(1-t)**2/(2*a):t-a*.5;
    return drop*(k/(1-a)-1);
  }
  for(let i=1;i<profile.length;i++){
    const [b,l,h]=profile[i];
    if(x>b)continue;
    const [a,d,r]=profile[i-1],t=(x-a)/(b-a);
    const inner=d+(l-d)*t,outer=r+(h-r)*t;
    return -drop*Math.max(0,Math.min(1,(outer-y)/(outer-inner)));
  }
  return 0;
}

export function groundZ(world,x,y){
  const {scale:S,objective:[u,v]}=world;
  return heightAt((x-u)/S,(y-v)/S)*S;
}

// A continuous tiled mesh with an actual opening in the upper plane.
// UVs always refer to the unprojected map artwork. The steps cover the
// recessed bed in the throat, including the joints between dressed stones.
export function courtGround(quad,cx,cy,w,h){
  function tile(a,b,c,d,z){
    const points=[a,b,c,d];
    quad(...points.map(([x,y])=>[x,y+z*RISE,z]),0xffffff,25,points.map(([x,y])=>[x/w,y/h]));
  }
  function strip(a,b,low,high,z){
    tile([a,low],[b,low],[b,high],[a,high],z);
  }
  strip(cx-throat,cx+throat,0,cy-lip,0);
  strip(cx-throat,cx+throat,cy+lip,h,0);
  strip(cx-throat,cx+throat,cy-lip,cy+lip,-drop);
  for(const side of [-1,1]){
    const edge=cx+side*profile.at(-1)[0];
    strip(side<0?0:edge,side<0?edge:w,0,h,0);
    for(let i=1;i<profile.length;i++){
      const left=profile[side>0?i-1:i],right=profile[side>0?i:i-1];
      const [a,d,r]=left,[b,l,t]=right,x=cx+side*a,y=cx+side*b;
      tile([x,0],[y,0],[y,cy-t],[x,cy-r],0);
      tile([x,cy+r],[y,cy+t],[y,h],[x,h],0);
      tile([x,cy-d],[y,cy-l],[y,cy+l],[x,cy+d],-drop);
    }
  }
}

export function retainingWall({quad,block},cx,cy,sign){
  for(const side of [-1,1]){
    for(let i=1;i<profile.length;i++){
      const a=profile[i-1],b=profile[i];
      const corner=([u,low,high],k)=>[cx+side*u,cy+sign*(low+(high-low)*k)+RISE*drop*(k-1),drop*(k-1)];
      const left=side*sign<0?a:b,right=side*sign<0?b:a;
      // Buttressed battered faces with a wet footing and a mossy coping.
      for(const [lo,hi,tone] of [[0,.22,0x353c3a],[.22,.84,0x475354],[.84,1,0x606e53]]){
        quad(corner(right,lo),corner(left,lo),corner(left,hi),corner(right,hi),tone,hi===1?22:21);
      }
    }
    // Close the sides of each flight all the way down to the lower bed.
    const x=cx+side*throat;
    block(x+side*1.6,cy+sign*153-RISE*drop*.5,-drop-1,4,56+sign*RISE*drop,drop+1,0x46524e,23,0,.4);
    // Inside the wall footprint, broken ashlar ties the abutments into the rock.
    for(let i=0;i<5;i++){
      const x=cx+side*(64.5+i*12.5),v=cy+sign*151;
      block(x,v,-drop-.7,12.42,sign===1?37:6,drop+1.6,0x46504e,23,0,.56);
      block(x,v,0,12.47,sign===1?35:6.5,2.1,0x667065,22,0,.52);
    }
  }
}

export function flight({block},cx,cy,sign,tone){
  const run=(lip-foot)/steps;
  // The physical tread on the far flight is shorter by the projected
  // riser and longer on the near one. Both cover precisely the same run.
  for(let j=0;j<steps;j++){
    const a=foot+j*run,b=foot+(j+1)*run;
    const low=heightAt(0,a),z=heightAt(0,b);
    const inner=cy+sign*a+low*RISE,outer=cy+sign*b+z*RISE;
    const y=(inner+outer)/2,d=Math.abs(outer-inner),w=53-j*.71;
    const cols=6+j%2;
    // The stone core also seals the short ends of the flared paving.
    block(cx,y,-drop-.9,throat*2,d+.08,z+drop+.73,0x343d3d,23);
    for(let i=0;i<cols;i++){
      const l=Math.max(0,i-.5*(j%2)),r=Math.min(6,i+1-.5*(j%2));
      const x=cx+w*((l+r)/6-1),span=2*w*(r-l)/6;
      block(x,y,low-.54,span-.064,d+.02,z-low+.54,tone([0x687373,0x788480,0x6a7678,0x79867f]),20,0,.24);
      block(x,inner+sign*.39,z-.38,span-.26,.82,.48,0xb3b6a2,23,0,.105);
    }
    for(const q of [-1,1]){
      const x=cx+q*w;
      block(x,y,low-1,6,d+.08,z-low+4,0x485453,23,0,.38);
      block(x,y,z+3,1,d,.24,0xb18a4a,1);
    }
  }
}
