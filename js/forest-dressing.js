import {fern,shrub,berry,sedge,caps,crate,banner,cask,snag,keeper,wreck} from "./forest-groves.js";

const {cos,sin,PI}=Math;
const iron=0x293342,brass=0xb88a4d,slate=0x67788a,stone=23,moss=22,metal=1,timber=2;

// Crystal vents and cap clusters use a much smaller radius than the
// shadow-casting lanterns. Bin them once rather than scan the whole island.
export function glowGrid(sources,w,h,S){
  const pitch=96,cols=Math.ceil(w/pitch),height=Math.ceil(h/pitch),width=cols*3;
  const data=new Float32Array(width*height*4);
  for(const [a,b,z,r] of sources){
    const x=a*S,y=b*S,d=Math.abs(r)*S;
    for(let j=Math.max(0,Math.floor((y-d)/pitch));j<height&&j*pitch<=y+d;j++)
      for(let i=Math.max(0,Math.floor((x-d)/pitch));i<cols&&i*pitch<=x+d;i++){
        const dx=Math.max(0,Math.abs((i+.5)*pitch-x)-pitch*.5);
        const dy=Math.max(0,Math.abs((j+.5)*pitch-y)-pitch*.5);
        if(dx*dx+dy*dy>d*d)continue;
        const k=(i+j*cols)*12;
        for(let l=k;l<k+12;l+=4)if(!data[l+3]){
          data.set([x,y,z*S,r*S],l);break;
        }
      }
  }
  return {data,width,height};
}

// All placement is relative to existing cover. Mirrored lanes share clearance,
// but the local stories differ between the four watches.
export function dressing({cx,cy,column,block,tube,line,rope,quad,plant,ivy,lantern,crystals}){
  function vein(x,y,z,purple=false,k=1){
    const mat=purple?27:24;
    for(const [dx,dy,height,tilt] of [[-3,1,7,-4],[4,2,9,3],[0,0,15,1]]){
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
    course(h-6,13,1.2,brass,metal);
    if(broken){
      for(const q of [-1,1])block(x+q*3,y,z+h-4,6,11,q<0?4:8,0x6a8278,moss,turn,.94);
      plant(fern,x-1,y+2,z+h+.6,14,10);
    }else{
      course(h-4,14,2,iron);
      course(h-2,16,3,0x88969d);
      course(h+1,13,1,0x638163,moss);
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
  // Surviving voussoirs follow a real arc. A gap on one side leaves a
  // broken skyline, rather than suggesting an extra walkable entrance.
  function brokenArch(x,y,z,q){
    pier(x-13*q,y,z,24,-.05);
    pier(x+13*q,y,z,12,.13,true);
    const at=(a,r,t)=>[x-q*r*cos(a),y+t,z+24+r*sin(a)];
    for(let i=0;i<6;i++){
      const a=i*.313,b=a+.304,r=18-i*.39+(i%2);
      const l=at(a,9,5),u=at(a,r,5),v=at(b,r,5),h=at(b,9,5);
      const p=at(a,r,-5),w=at(b,r,-5),d=at(b,9,-5),e=at(a,9,-5);
      quad(l,u,v,h,i%2?0x778698:0x5e7181,stone);
      quad(u,p,w,v,0x758277,moss);
      quad(h,d,e,l,0x45495b,stone);
      quad(v,w,d,h,slate,stone);
      line(l,h,.52,brass);
    }
    ivy(x-6*q,y+5.2,z+39,19);
    plant(shrub,x-11*q,y+2,z+36,16,10);
  }
  function moor(x,y,z,q){
    let tip;
    for(const [u,v,h] of [[-10,-1,18],[8,1,12],[16,-2,8]]){
      const a=[x+u*q,y+v,z-3],b=[a[0]+q*1.6,a[1],z+h];
      tube(a,b,2.1,1.85,0x745139,timber,7);
      for(const n of [1,2.1,4.6])column(b[0],b[1],b[2]-n,2.08,2.08,.72,n>3?brass:iron,metal);
      const end=[b[0],b[1],b[2]-4];
      if(tip)rope(tip,end,3,.57);
      tip=end;
    }
  }
  function masonry(x,y,w,d,base){
    const sx=Math.sign(x-cx),sy=Math.sign(y-cy),u=Math.abs(x-cx),v=Math.abs(y-cy);
    const front=y+d*.5,port=sx===sy;
    if(base){
      // A sentry tower and low cargo by the outside of each home vault.
      if(d>60){
        pier(x,y-sy*24,25,17,.03);
        lantern(x,y-sy*24,44,.26);
        plant(port?crate:cask,x-sx*10,y+16,0,23,20,sx<0);
        plant(fern,x-sx*12,y+23,0,13,10);
      }else if(w>55){
        anchor(x+sx*7,front+.8,12,.87);
        plant(shrub,x,front+4,0,21,13);
      }else if(w<30)vein(x,y,27,sy<0&&sx<0,.82);
      return;
    }
    if(u<125&&v<100){
      // Low reliquaries inside the compass court leave the stairs clear.
      anchor(x,front+1,12,.78);
      plant(fern,x+sx*14,front+3,0,17,11);
      plant(caps,x-sx*14,front+4,0,10,9);
    }else if(w>130){
      // The coast camp holds seized cargo below its signal mast.
      plant(banner,x+sx*18,front,18,40,47,sx<0);
      plant(crate,x-sx*25,front+1,1,31,24,sx<0);
      plant(port?cask:snag,x-sx*44,front+3,1,24,21,sx>0);
      moor(x-sx*21,y,22,sx);
      plant(berry,x-sx*33,front+6,0,15,10);
      ivy(x+sx*47,front,22,18);
    }else if(d>120){
      plant(banner,x-sx*8,y-sy*36,16,35,43,sx>0);
      pier(x,y+sy*18,21,22,.05,true);
      plant(cask,x-sx*15,y+sy*30,0,23,22);
      plant(shrub,x-sx*13,y+sy*30+6,1,19,12);
      plant(caps,x-sx*16,y-8,0,13,12);
    }else if(w>75){
      // Inner captain's court. One surviving arch on the high ledge.
      brokenArch(x+sx*15,y,21,sx);
      plant(banner,x-sx*16,front+2,15,30,37,sx<0);
      plant(port?snag:crate,x+sx*13,front+3,1,24,17,sy<0);
      plant(fern,x+sx*21,front+7,1,17,11);
    }else if(d>70){
      plant(banner,x,y-6,19,33,41,sx<0);
      vein(x-sx*7,y+16,24,port,.85);
      plant(fern,x,y+18,23,18,11);
    }else if(u>425){
      if(v>200){
        plant(keeper,x-sx*3,y,18,30,42,sx<0);
        plant(fern,x,front+4,0,19,12);
        plant(caps,x+sx*16,front+6,0,12,10);
      }else{
        pier(x+sx*10,y,21,15,.07,true);
        plant(port?crate:snag,x-sx*8,front+3,0,26,18);
      }
    }else if(v>420){
      if(u>200)plant(cask,x+sx*6,front+4,0,23,21);
      else plant(caps,x-sx*10,y+9,1,12,10);
      tuftWall(x,front);
    }else if(port)vein(x,front-3,22,false,.73);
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
        plant(keeper,x,y+2,z-3,33,44,q<0);
        plant(fern,x+10*q,y+4,z,16,11);
        plant(caps,x-7*q,y+6,z,11,9);
      }
      return;
    }
    if(kind==="grove"){
      if(u>400&&v>380){
        // The landmark overlooking the split immediately outside spawn.
        pier(x+q*8,y+5,z-3,19,.08*q);
        lantern(x+q*8,y+5,z+18,.3);
        plant(fern,x+q*6,y+10,z,20,13);
      }else if(u>200&&u<300){
        plant(snag,x+q*17,y+14,z-4,26,17,q>0);
      }
    }else if(u>430&&v>370){
      moor(x,y,z-3,q);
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
  function threshold(x,y,purple){
    for(const q of [-1,1]){
      const u=x+q*47,v=y-13;
      pier(u,v,0,17,.15*q,true);
      vein(u+q*3,v+4,14,purple,.82);
      plant(fern,u-q*3,v+10,1,17,12);
      plant(shrub,u+q*3,v+12,0,15,10);
    }
  }
  function flotsam(q){
    const x=cx+q*289,y=cy+604;
    plant(wreck,x,y,0,82,71,q<0);
    moor(x+q*25,y-17,1,q);
    plant(snag,x+q*39,y-4,1,30,18,q<0);
  }
  return {masonry,outcrop,threshold,flotsam};
}
