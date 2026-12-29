import {jade,fern,shrub,berry,sedge,emerald,crate,banner,cask,snag,keeper,ivyTrail,wreck,awning,rushes,isSignalGrove} from "./forest-groves.js";
import {bronze,cornice} from "./forest-corsair.js";

const {cos,sin,PI}=Math;
const iron=0x293342,brass=0xb88a4d,slate=0x67788a,stone=23,moss=22,metal=1,timber=2;

// Crystal vents and emerald stones use a much smaller radius than the
// shadow-casting lanterns. Bin them once rather than scan the whole island.
export function glowGrid(sources,w,h,S){
  const pitch=96,cols=Math.ceil(w/pitch),height=Math.ceil(h/pitch),width=cols*3;
  const data=new Float32Array(width*height*4);
  for(const [a,b,z,r,rune] of sources){
    const x=a*S,y=b*S,d=Math.abs(r)*S;
    for(let j=Math.max(0,Math.floor((y-d)/pitch));j<height&&j*pitch<=y+d;j++)
      for(let i=Math.max(0,Math.floor((x-d)/pitch));i<cols&&i*pitch<=x+d;i++){
        const dx=Math.max(0,Math.abs((i+.5)*pitch-x)-pitch*.5);
        const dy=Math.max(0,Math.abs((j+.5)*pitch-y)-pitch*.5);
        if(dx*dx+dy*dy>d*d)continue;
        const k=(i+j*cols)*12;
        for(let l=k;l<k+12;l+=4)if(!data[l+3]){
          // X is positive on the island. Its sign encodes the emerald
          // light without another texture or a fourth grid sample.
          data.set([rune?-x:x,y,z*S,r*S],l);break;
        }
      }
  }
  return {data,width,height};
}

// All placement is relative to existing cover. Mirrored lanes share clearance,
// but the local stories differ between the four watches.
export function dressing({cx,cy,reach,hero,quad,column,block,tube,line,rope,plant,ivy,lantern,crystals,footprints}){
  function vein(x,y,z,purple=false,k=1){
    const mat=purple?27:24;
    // Retain the purple mineral's own facets. Jade clusters use a
    // folded painted surface, registered to the same local light.
    if(!purple)plant(jade,x,y+.5,z-1,15.7*k,16.3*k,x<cx);
    else for(const [dx,dy,height,tilt] of [[-3,1,7,-4],[4,2,9,3],[0,0,15,1]]){
      const a=[x+dx*k,y+dy*k,z-1],b=[x+(dx+tilt)*k,y+(dy-1)*k,z+height*k*.65];
      const tip=[b[0]+tilt*.53*k,b[1]+.3,z+height*k];
      const r=height*.19*k;
      tube(a,b,r*.63,r,0x1e6e73,mat,5,false);
      tube(b,tip,r,0,0xcefbff,mat,5,false);
    }
    crystals.push([x,y,z+9*k,(purple?-1:1)*27*k]);
  }
  // Standing and fractured posts share their water table and bronze fillet.
  function pier(x,y,z,h,turn,broken=false){
    const course=(u,w,t,c,m=stone)=>block(x,y,z+u,w,w*.91,t,c,m,turn,.54);
    course(-1,15,4,0x384556);
    course(3,14,2,0x969da0);
    course(5,12,h-8,slate);
    course(7,12.7,1.3,iron,metal);
    course(h-6,13,1.2,brass,bronze);
    if(broken){
      for(const q of [-1,1])block(x+q*3,y,z+h-4,6,11,q<0?4:8,0x6a8278,moss,turn,.94);
      plant(fern,x-1,y+2,z+h+.6,14,10);
    }else{
      course(h-4,14,2,iron);
      course(h-2,16,3,0x88969d);
      course(h+1,13,1,0x638163,stone);
      cornice(quad,x,y,z+h+2,13,13*.91,turn);
    }
    if(h>21)ivy(x-4,y+6,z+h-2,h*.67);
  }
  function anchor(x,y,z,k){
    const a=(u,v)=>[x+u*k,y,z+v*k];
    const join=(p,q,r)=>line(a(...p),a(...q),r*k,brass,metal);
    for(let i=0;i<8;i++){
      const b=i*PI/4;
      join([2*cos(b),8+2*sin(b)],[2*cos(b+PI/4),8+2*sin(b+PI/4)],.55);
    }
    join([0,6],[0,-7],.97);join([-5,4],[5,4],.77);
    for(const q of [-1,1]){
      join([0,-7],[5*q,-5],.91);join([5*q,-5],[7*q,-2],.86);
      tube(a(6*q,-4),a(7*q,0),1.85*k,0,0xd4a35e,metal,4);
    }
  }
  function moor(x,y,z,q,posts=[[-10,-1,18],[8,1,12],[16,-2,8]]){
    if(z<=1)footprints?.fence(x,y,q,posts);
    let tip;
    for(const [u,v,h] of posts){
      const a=[x+u*q,y+v,z-3],b=[a[0]+q*1.6,a[1],z+h];
      tube(a,b,2.1,1.85,0x745139,timber,7);
      for(const n of [1,2.1,4.6])column(b[0],b[1],b[2]-n,2.08,2.08,.72,n>3?brass:iron,metal);
      const end=[b[0],b[1],b[2]-4];
      if(tip)rope(tip,end,3,.57);
      tip=end;
    }
  }
  function masonry(x,y,w,d){
    const sx=Math.sign(x-cx),sy=Math.sign(y-cy),u=Math.abs(x-cx),v=Math.abs(y-cy);
    const front=y+d*.5,port=sx===sy;
    const southwest=sx<0&&sy>0;
    if(u<125&&v<100){
      // Keep the outer lantern exposed and let ivy trail down the inner pier.
      plant(fern,x-sx*14,front+3,0,15,10);
      plant(ivyTrail,x-sx*14,front+.8,14,13,22);
    }else if(w>130){
      // Plant the signal at the wall foot behind the guard ranks. The
      // staggered rope posts follow the lamp return instead of the coping.
      if(sy<0){
        plant(banner,x-(port?42:17),front+9,0,34,40,sx<0);
        plant(port?cask:crate,x-sx*54,front+7,0,22,18,sx>0);
        plant(berry,x-sx*45,front+9,0,15,10);
      }else if(southwest&&!hero){
        // The Salt Dogs' banner faces the portal from inside the camp.
        plant(banner,x+59,y-42,0,27,33,false);
      }else{
        // The near shore faces out to sea. Root the pole on its basalt shelf.
        plant(banner,x+sx*29,front+8,15,32,38,sx<0);
      }
      // On Hero Challenge the opposite two returns run through the
      // opening gates. Omit their rope posts from both mesh and collision.
      if(!reach||port)moor(x-sy*94,y-sy*81,0,-sy,[[-5,-7,10],[1,1,9],[5,8,8]]);
      plant(rushes,x-sx*64,y+(sy<0?114:-100),1,port?37:30,port?31:25,sx>0);
      // Frame the two black-sand clearings with one tall clump by the
      // guard line and a loose pair of shorter rushes along the path.
      if(port){
        plant(rushes,x+sx*57,y-sy*61,0,33,27.5,sx<0);
        plant(rushes,x+sx*55,y-sy*103,0,20,16.7,sx>0);
        plant(rushes,x+sx*32,y-sy*114,0,17,14.2,sx<0);
      }
      ivy(x+sx*47,front,29,25);
    }else if(d>120){
      // Fit a smaller signal in the grass between Black Sails and the wall.
      if(sx<0&&sy<0)plant(banner,x+w*.5+8,y+9,0,17,21,true);
      else plant(banner,x-sx*8,y-sy*36,22,35,43,sx>0);
      pier(x,y+sy*18,27,22,.05,true);
      plant(cask,x-sx*15,y+sy*30,0,23,22);
      plant(shrub,x-sx*13,y+sy*30+6,1,19,12);
      plant(emerald,x-sx*16,y-8,0,13,12);
    }else if(w>75){
      // Keep the admiral's front rank and the gap between walls clear.
      plant(fern,x+sx*(w/2-6),y+2,37.6,14,10);
      if(sx<0&&sy<0)plant(banner,x+w*.5+7,front+12,0,24,30,false);
      else if(sy<0)plant(banner,x-16,front+2,21,30,37,false);
      plant(port?snag:crate,x+sx*13,front+3,1,24,17,sy<0);
      plant(fern,x+sx*21,front+7,1,17,11);
    }else if(d>70){
      if(southwest){
        // Storm's tent and Ash's signal sit below the rocky head of the wall.
        plant(awning,x+w*.5+10.5,y-15,0,21,19.5,false);
      }else if(sy>0){
        plant(banner,x-w*.5-8,y-17,0,20,25,true);
      }else if(!port){
        for(const q of [-1,1]){
          line([x+q*10,y,13],[x+q*18,y,27],1.45,0x694331,timber);
          block(x+q*16,y,26,3,16,2,iron,metal,0,.2);
        }
        for(let j=-1;j<=1;j++)block(x,y+j*4.8,28.6,40,4.76,2,0x73503b,timber,0,.29);
        plant(awning,x,y+3,30.6,42,39,sx>0);
      }
      vein(x-sx*7,y+16,31,port,.85);
      plant(fern,x,y+18,30,18,11);
    }else if(u>425){
      if(v>200){
        plant(fern,x,front+4,0,19,12);
        plant(emerald,x+sx*16,front+6,0,12,10);
      }else{
        pier(x+sx*10,y,27,15,.07,true);
        plant(port?crate:snag,x-sx*8,front+3,0,26,18);
      }
    }else if(v>420){
      if(u>200)plant(cask,x+sx*16,front+4,0,19,17);
      else plant(emerald,x-sx*10,y+9,1,12,10);
      tuftWall(x,front);
    }else if(!reach&&southwest&&v>300&&u<200){
      plant(banner,x-8,y-d*.5-44,0,28,34,true);
    }else if(port)vein(x,front-3,28,false,.73);
  }
  function tuftWall(x,y){
    plant(fern,x-6,y+5,0,16,11);plant(sedge,x+7,y+4,0,12,10);
  }
  function outcrop(x,y,w,d,z,kind){
    const q=Math.sign(x-cx),u=Math.abs(x-cx),v=Math.abs(y-cy);
    const port=(x-cx)*(y-cy)>0;
    if(kind==="cliff"){
      if(u>205){
        // A votive niche on the outside of each arena wall.
        const h=port?22:14;
        pier(x,y,z-4,h,.04*q,!port);
        if(port)lantern(x,y,z+h-2,.31);
        else vein(x+5,y+5,z+10,false,.84);
        anchor(x,y+7,z+5,.67);
        plant(fern,x-q*9,y+6,z,19,14);
      }else if(u>170){
        plant(keeper,x,y+6,z-1,32,53,q>0);
        plant(fern,x+10*q,y+4,z,16,11);
        plant(emerald,x-7*q,y+6,z,11,9);
      }
      return;
    }
    if(kind==="grove"){
      if(isSignalGrove(x-cx,y-cy)){
        // The landmark overlooking the split immediately outside spawn.
        pier(x+q*8,y+5,z-3,19,.08*q);
        lantern(x+q*8,y+5,z+18,.3);
        // Keep the flag clear of the brazier at the fork.
        if(q<0&&y<cy)plant(banner,cx-378,cy-502,0,31,36,false);
        else if(q<0)plant(banner,cx-395,cy+523,0,35,41,false);
        else if(y<cy)plant(banner,cx+447,cy-431,0,33,39,false);
        else plant(banner,x-q*6,y+9,z-2,39,45,q>0);
        plant(fern,x+q*6,y+10,z,20,13);
      }else if(u>200&&u<300){
        plant(snag,x+q*17,y+14,z-4,26,17,q>0);
      }
    }else if(u>430&&v>370){
      plant(crate,x,y+d*.46,1,22,17);
    }else if(u>500){
      if(v>200)moor(x,y,z-3,q);
      else vein(x-q*4,y,z,port,.83);
    }else if(v>500){
      if(u<200)vein(x,y,z,false,.8);
      else plant(banner,x,y+2,z-3,29,36,q>0);
    }else if(v>300||u>320){
      if(port)vein(x,y,z,false,.82);
      else pier(x,y,z-4,16,-.09,true);
    }
  }
  function flotsam(q){
    const x=cx+q*289,y=cy+604;
    plant(wreck,x,y,0,82,71,q<0);
    moor(x+q*25,y-17,1,q);
    plant(snag,x+q*39,y-4,1,30,18,q<0);
  }
  return {masonry,outcrop,pier,vein,flotsam};
}
