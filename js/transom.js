import {shipRail,deckGuns} from "./ship.js";
import {cabin} from "./cabin.js";

const {sin,cos,PI}=Math,tau=PI*2;
const iron=0x292430,ebony=0x281b1e,oak=0x5c3624,brass=0x89552d,gold=0xd59649,teal=0x154141;
const metal=1,wood=2,board=5;
const sides=[-1,1];
const {axis,helm,kraken}=cabin.ship;

// Mitre adjoining offsets on the bisector. All strakes, deck triangles
// and the waterline meet at the same vertices, even at the stem.
const stations=shipRail.map(({x,y,nx,ny,length},i)=>{
  const p=shipRail[(i+shipRail.length-1)%shipRail.length];
  const k=1/(1+p.nx*nx+p.ny*ny),u=(nx+p.nx)*k,v=(ny+p.ny)*k;
  return {length,point:(out,z)=>[x-u*out,y-v*out,z]};
});

const waterZ=-250,waterOut=21;
const length=stations.reduce((sum,p)=>sum+p.length,0);
const pitch=length/Math.round(length/194);

function alongRail(fn){
  let arc=0;
  stations.forEach((s,i)=>{
    fn(s.point,stations[(i+1)%stations.length].point,s.length,arc);
    arc+=s.length;
  });
}

// U counts window bays continuously around the hull. V measures distance
// from the wet edge. Waves themselves are sampled in world space.
export function shipSea({quad}){
  alongRail((a,b,len,arc)=>{
    const inset=f=>Math.max(0,(f(0,0)[1]-f(1,0)[1])*((28-waterZ)*.86+39-waterOut));
    const u=inset(a),v=inset(b),far=8240-waterOut;
    const i=arc/pitch,j=(arc+len)/pitch;
    quad(a(waterOut,waterZ),b(waterOut,waterZ),b(8240,waterZ),a(8240,waterZ),
      0xffffff,22,[[i,-u],[j,-v],[j,far-v],[i,far-u]]);
  });
}

function broadside({quad,tube,line,block}){
  // The upper wale ends at (40,-83). Recess the seams between oak strakes
  // and turn the lower courses inward towards the copper sheathing.
  const courses=[
    [40,-83,brass],[47,-83,gold],[47,-88,iron],[40,-90,oak],
    [40,-112,ebony],[38,-114,0x71412a],[40,-116,0x71412a],
    [40,-138,ebony],[38,-140,oak],[40,-142,oak],
    [40,-164,ebony],[38,-166,0x673b25],[40,-168,0x673b25],
    [40,-189,iron],[48,-189,brass],[48,-194,gold],[46,-196,ebony],
    [46,-204,brass],[37,-206,oak],[33,-222,ebony],[32,-225,0x432922],
    [28,-236,brass],[27,-240,iron],[waterOut,waterZ]
  ];
  alongRail((a,b,len,arc)=>{
    const i=arc/pitch,j=(arc+len)/pitch;
    for(let k=1;k<courses.length;k++){
      const [d,z,c]=courses[k-1],[e,h]=courses[k];
      const m=c===gold||c===brass||c===iron?metal:wood;
      quad(a(d,z),b(d,z),b(e,h),a(e,h),c,m,[[i,0],[j,0],[j,1],[i,1]]);
    }
    const [x,y]=a(0,0),[endX,endY]=b(0,0);
    const ux=(endX-x)/len,uy=(endY-y)/len;
    // The fixed camera cannot see through the far side of the deck.
    if(ux>.21)return;
    for(let slot=Math.ceil(i*2);slot<j*2;slot++){
      const t=(slot*.5-i)/(j-i);
      const at=(l,d,z)=>{
        const [px,py]=a(d,z),[qx,qy]=b(d,z);
        return [px+(qx-px)*t+ux*l,py+(qy-py)*t+uy*l,z];
      };
      if(slot%2===0){
        const angle=Math.atan2(uy,ux);
        block(...at(0,43,-211),21,17,133,ebony,wood,angle,2);
        for(const z of [-194,-144,-99]){
          block(...at(0,45,z-6),26,20,12,brass,metal,angle,2);
          tube(at(0,54,z),at(0,58,z),4,2,gold,metal,6);
        }
        continue;
      }
      // Bronze scuttle, inset amber glazing and a cruciform grille.
      const port=(l,d,h)=>at(l,d,h-140);
      for(const [d,e,r,s,c,m] of [[30,45,48,46,iron,metal],[45,50,45,42,brass,metal],
        [50,53,36,34,gold,metal],[53,54,32,31,iron,metal],[54,55,28,28,0xffac42,3]]){
        tube(port(0,d,0),port(0,e,0),r,s,c,m,24);
      }
      for(let k=0;k<8;k++){
        const l=39*cos(k*tau/8),h=39*sin(k*tau/8);
        tube(port(l,50,h),port(l,53,h),2.6,1.7,gold,metal,6);
      }
      line(port(-30,56,0),port(30,56,0),2.6,iron);
      line(port(0,56,-30),port(0,56,30),2.6,iron);
      for(const side of sides){
        // Swept brass fins with an inset diamond at each end.
        const fin=(l,h)=>port(l*side,45,h);
        quad(fin(41,13),fin(79,20),fin(59,7),fin(42,4),brass,metal);
        quad(fin(42,-4),fin(59,-7),fin(79,-20),fin(41,-13),brass,metal);
        quad(fin(53,0),fin(66,6),fin(78,0),fin(66,-6),gold,metal);
      }
    }
  });
}

export function shipHull(mesh){
  const {quad,block,tube,line,column,rope,lamp}=mesh;
  const centre=[2600,axis,0];
  const profile=[
    [0,0,ebony],[0,11,brass],[3,14,oak],[5,26,gold],[7,28,oak],
    [39,28,brass],[43,24,iron],[43,17,oak],[47,11,brass],[47,7,ebony],
    [44,3,oak],[42,-14,iron],[41,-17,brass],[49,-17,brass],[49,-22,iron],
    [41,-22,oak],[40,-43,ebony],[40,-46,oak],[39,-63,brass],
    [45,-63,brass],[45,-67,iron],[40,-67,ebony],[40,-83,ebony]
  ];
  let step=0;
  alongRail((a,b,len)=>{
    quad(a(0,0),b(0,0),centre,centre,0xffffff,board);
    for(let i=1;i<profile.length;i++){
      const [d,z,c]=profile[i-1],[e,h]=profile[i];
      quad(a(d,z),b(d,z),b(e,h),a(e,h),c,c===oak||c===ebony?wood:metal);
    }
    for(const d of [-9,-15])quad(a(d,1),b(d,1),b(d+1.6,1),a(d+1.6,1),brass,metal);
    const [x,y]=a(0,0),[u,v]=b(0,0),angle=Math.atan2(v-y,u-x);
    for(;step<len;step+=79){
      const blend=(d,h)=>a(d,h).map((w,i)=>w+(b(d,h)[i]-w)*step/len);
      const [px,py]=blend(22,28);
      block(px,py,27,17,46,5,iron,metal,angle,1.2);
      block(px,py,32,12,43,1,brass,metal,angle);
      for(const d of [6,37])column(...blend(d,33),2.3,1.8,2,gold,metal,6);
      const [rx,ry]=blend(46,0);
      block(rx,ry,-76,12,13,87,ebony,wood,angle,1.6);
      for(const h of [-59,-12])block(rx,ry,h,15,16,6,brass,metal,angle,1);
    }
    step-=len;
  });
  broadside(mesh);
  // Space posts by arc length. Nested ropes close the last span at the stern.
  mesh.section("gunwale");
  const spacing=length/(Math.round(length/338)*2);
  let u=0;
  const posts=[];
  alongRail((a,b,len)=>{
    for(;u<len;u+=spacing){
      const [x,y]=a(20,0).map((n,i)=>n+(b(20,0)[i]-n)*u/len);
      const gun=deckGuns.some(([gx,gy])=>Math.abs(gx-x)<45&&Math.abs(gy-y)<150);
      if(gun)continue;
      const lit=posts.length%2===0;
      const z=lit?82:67;
      for(const [h,r,s,d,c] of [[27,23,21,6,iron],[33,20,19,4,brass],[37,17,15,z-46,oak],
        [z-9,16,18,3,brass],[z-6,20,20,5,iron],[z-1,20,18,2,gold]]){
        column(x,y,h,r,s,d,c,c===oak?wood:metal,8);
      }
      if(lit)lamp(x,y,z+1,1.12);
      else column(x,y,z+1,10,5,6,brass);
      posts.push([x,y,z-8]);
    }
    u-=len;
  });
  for(let i=0;i<posts.length;i++){
    const a=posts[i],b=posts[(i+1)%posts.length];
    if(Math.hypot(a[0]-b[0],a[1]-b[1])>spacing*1.5)continue;
    rope(a,b,13,3.8,0x966331);
    rope([a[0],a[1],a[2]-16],[b[0],b[1],b[2]-16],9,2,0x644226);
  }
  // Brass strapped bowsprit with a dolphin striker and paired bobstays.
  const nose=Math.max(...shipRail.map(p=>p.x)),tip=[nose+225,axis,79];
  tube([nose-3,axis,36],tip,17,7,oak,wood,12);
  for(let i=0;i<6;i++){
    const x=nose+38*i,z=36+i*7.2;
    tube([x,axis,z],[x+10,axis,z+2],18-i*1.6,18-i*1.6,i%2?brass:iron,metal,12);
  }
  for(const s of sides){
    rope([nose-89,axis+s*210,36],tip,26,2.7);
  }
  line([nose+26,axis,-62],tip,3,brass);
  mesh.section("cannon");
  for(const gun of deckGuns)cannon(mesh,...gun);
  mesh.section("hatch");
  for(const s of sides){
    grate(mesh,610,axis+s*496);
    grate(mesh,4630,axis+s*484);
  }
  // Standing rigging and the four pennants are mounted on the sheer,
  // clear of both exterior walks and the sights through the doors.
  for(const [x,dir] of [[455,-1],[4680,1]]){
    const p=shipRail.find((p,i)=>{
      const next=shipRail[(i+1)%shipRail.length];
      return p.x<=x&&next.x>x;
    });
    const v=p.y+(x-p.x)*(-p.nx/p.ny);
    for(const s of sides)ensign(mesh,x,axis+s*(axis-v+18),dir);
  }
}

function grate({block,column},x,y){
  block(x,y,0,168,113,3,ebony,wood,0,1);
  block(x,y,3,156,102,1,0x0c1016,metal);
  for(let i=-6;i<=6;i++)block(x+i*11,y,4,4,92,3,oak,wood,0,1);
  for(let i=-4;i<=4;i++)block(x,y+i*11,4,146,4,3,oak,wood,0,1);
  for(const s of sides){
    block(x,y+s*51,3,162,9,6,oak,wood,0,1.3);
    block(x+s*77,y,3,10,106,7,brass,metal,0,1.2);
    for(const v of [-44,0,44])column(x+s*77,y+v,10,2.1,1.6,1.3,gold,metal,7);
  }
}

function ensign({column,moving,quad,line,rope},x,y,s){
  column(x,y,27,10,6,220,oak,wood);
  for(const z of [40,51,127,226,240])column(x,y,z,13,11,6,brass);
  column(x,y,246,10,1,18,gold);
  const a=[x,y,228],b=[x+121*s,y,228];
  line(a,b,3.8,brass);
  rope([x,y,247],b,5,1.8);
  moving(-1);
  for(let i=0;i<20;i++){
    const u=i/20,v=u+.05;
    const at=(t,j)=>[x+s*(12+102*t),y+9*sin(11*t+.65*j),221-j*(146-42*Math.abs(t*2-1))];
    quad(at(u,0),at(v,0),at(v,1),at(u,1),0xffffff,9,[[u,0],[v,0],[v,1],[u,1]]);
  }
  moving(0);
}

function cannon({block,tube,rope},x,y,s){
  const barrel=d=>[x,y+s*d,47+d*.115];
  block(x,y,5,57,99,12,ebony,wood,0,2);
  for(const side of sides){
    block(x+side*23,y,13,11,91,29,oak,wood,0,2);
    for(const d of [-32,32]){
      const axle=[x+side*31,y+d,14];
      tube([x+side*23,y+d,14],axle,14,14,iron,metal,10);
      tube(axle,[x+side*35,y+d,14],6,5,brass);
    }
    rope([x+side*30,y+39*s,27],[x+side*39,y-64*s,11],11,3);
  }
  tube(barrel(-50),barrel(119),21,13,0x393844,metal,14);
  for(const [a,r] of [[-60,8],[-48,22],[-37,22],[-5,20],[62,17],[112,18]]){
    tube(barrel(a),barrel(a+6),r,r,brass,metal,14);
  }
  tube(barrel(119),barrel(120),10,10,0x090810,metal,14);
}

export function quarterdeck(mesh){
  const {column,quad,tube,line,lamp}=mesh;
  const [x,y,r]=helm;
  const point=(a,d,z)=>[x+cos(a)*d,y+sin(a)*d,z];
  // Brass compass inlay encircling the steering platform.
  for(let i=0;i<64;i++){
    const a=tau*i/64,b=tau*(i+1)/64;
    for(const d of [139,186,192])quad(point(a,d,1),point(b,d,1),point(b,d+2,1),point(a,d+2,1),brass,metal);
    line(point(a,184,1),point(a,i%4?177:168,1),1.2,brass);
    if(!(i%4)){
      const tip=point(a,i%8?171:217,1.3);
      for(const s of sides)quad(point(a,99,1.3),point(a+s*.105,123,1.3),tip,tip,s<0?brass:teal,metal);
    }
  }
  for(const [z,d,e,h,c] of [[0,r,r,8,iron],[8,r,r-6,4,brass],[12,92,92,12,oak],[24,93,91,3,gold],[27,89,89,2,ebony]]){
    column(x,y,z,d,e,h,c,c===oak?wood:metal,24);
  }
  for(const s of sides){
    column(x+s*75,y,29,16,10,35,brass);
    lamp(x+s*75,y,64,.85);
  }
  column(x,y,29,37,18,83,oak,wood,12);
  for(const h of [32,44,86,103])column(x,y,h,h<50?36:24,h<50?34:23,5,brass,metal,12);
  // Raked wheel with turned spokes, a double felloe and gilded handles.
  const at=(a,d,f=0)=>[x+cos(a)*d,y+12+sin(a)*d*.45+f,127-sin(a)*d*.89+f*.45];
  const hub=(f,r,c)=>tube(at(0,0,f),at(0,0,f+8),r,r*.94,c,metal,16);
  hub(-5,23,iron);hub(2,20,brass);hub(10,15,teal);hub(18,9,gold);
  for(let i=0;i<48;i++){
    const a=i*tau/48,b=(i+1)*tau/48;
    tube(at(a,66),at(b,66),7,7,oak,wood,8,false);
    for(const d of [61,71])line(at(a,d,5),at(b,d,5),1.6,gold);
    if(i%4)continue;
    for(const [d,e,r,k,c] of [[10,35,5,3,brass],[35,52,4,6,oak],[52,76,6,4,brass],
      [76,88,4,6,oak],[88,94,6,3,gold]]){
      tube(at(a,d),at(a,e),r,k,c,c===oak?wood:metal);
    }
  }
}

// World-space, solid cast bronze sculpture. The mantle and eight arms
// have independent sections and smooth normals, including the curled tips.
export function figurehead(mesh){
  const {column,quad,tube,line,lamp,rope}=mesh;
  const [x,y,r]=kraken,bronze=21,gem=23;
  const body=0x875738,dark=0x50362c,edge=0xc38a4a;
  const local=(u,v,h)=>[x+.918*u+.3966*v,y-.3966*u+.918*v,h];
  const unit=a=>{const n=Math.hypot(...a)||1;return a.map(t=>t/n)};
  const sub=(a,b)=>a.map((p,i)=>p-b[i]);
  const offset=(p,d,k)=>p.map((w,i)=>w+d[i]*k);
  const cross=([a,b,c],[d,e,f])=>[b*f-c*e,c*d-a*f,a*e-b*d];
  function surface(sample,n,m,c,material=bronze){
    let last;
    for(let i=0;i<=n;i++){
      const row=Array.from({length:m},(_,j)=>sample(i/n,j*tau/m));
      if(last)for(let k=0;k<m;k++){
        const j=(k+1)%m;
        const ring=[last[k],last[j],row[j],row[k]];
        quad(...ring.map(s=>s.p),c,material,null,ring.map(s=>s.n));
      }
      last=row;
    }
  }
  function orb(u,v,h,w,d,e,c,material=bronze,tilt=0){
    surface((t,a)=>{
      const b=PI*(t-.5),l=cos(a)*cos(b),f=sin(a)*cos(b),g=sin(b);
      return {p:local(u+w*l,v+d*f,h+e*g+tilt*l),
        n:unit(sub(local((l-tilt*g/e)/w,f/d,g/e),[x,y,0]))};
    },9,18,c,material);
  }
  // Faceted, stepped drum with nautical rope swags, studs and corner lanterns.
  for(const [z,d,e,h,c] of [[0,r,r,9,iron],[9,r,r-9,7,brass],[16,127,124,8,ebony],
      [24,124,124,3,gold],[27,119,108,44,teal],[71,117,124,7,brass],[78,125,124,9,iron],
      [87,124,121,3,gold],[90,115,111,4,dark]]){
    column(x,y,z,d,e,h,c,c===ebony?wood:metal,16);
  }
  for(let i=0;i<16;i++){
    const p=(u,d,z)=>local(d*sin(u*PI/8),d*cos(u*PI/8),z);
    tube(p(i,116,25),p(i,110,71),5,4,brass);
    column(...p(i,119,86),3.7,2.4,6,gold);
    if(!(i%2))rope(p(i,122,67),p(i+2,122,67),18,2.4);
  }
  for(const s of sides){
    const [u,v]=local(s*102,54,0);
    column(u,v,25,22,18,73,iron);
    column(u,v,98,22,19,6,brass);
    lamp(u,v,104,1);
  }
  // Pear-shaped mantle with chased flutes and a raised central brow.
  const crown=(t,a,extra=0)=>{
    const b=(t-.5)*PI;
    const flute=1+.072*cos(10*a+sin(b*3)*.51);
    const radius=cos(b)*(77+12*sin(b))*flute+extra;
    return local(radius*sin(a),radius*.95*cos(a)-21-22*t,222+96*sin(b));
  };
  surface((t,a)=>{
    const tangent=sub(crown(t,a+.01),crown(t,a-.01));
    const meridian=sub(crown(t+.002,a),crown(t-.002,a));
    return {p:crown(t,a),n:unit(cross(meridian,tangent))};
  },32,70,body);
  for(let j=-4;j<=4;j++){
    const at=t=>crown(.49+t*.50,j*tau/10+.057*sin(t*4.5),2.6);
    for(let i=0;i<18;i++)line(at(i/18),at((i+1)/18),2.3-i*.083,edge,metal);
  }
  // The diadem follows the crest, with individual bronze scales and rivets.
  for(let i=-20;i<20;i++){
    const at=(j,t)=>crown(.61+t+.04*cos(j*PI/4),j*.074,5);
    quad(at(i,0),at(i+1,0),at(i+1,.057),at(i,.057),dark,bronze);
    for(const k of [0,.057])line(at(i,k),at(i+1,k),1.8,edge,metal);
    if(!(i%4)){
      const [u,v,h]=at(i,.029);
      column(u,v,h,4.2,3.1,5,brass);
    }
  }
  orb(0,0,192,70,60,54,dark);
  for(const s of sides){
    orb(s*34,42,204,36,26,26,iron,bronze,9*s);
    orb(s*34,60,206,25,13,16,0x15141c,metal,9*s);
    orb(s*34,69,206,19,8,7.8,0x04eac3,gem,s*8);
    orb(s*34,76,207,2.1,2,6,0xeaffec,gem,s*2);
    orb(s*36,56,229,41,17,12,body,bronze,17*s);
    const ridge=t=>local(s*(5+t*78),75-40*t*t,212+54*t-8*sin(PI*t));
    for(let i=0;i<12;i++)tube(ridge(i/12),ridge((i+1)/12),5-i*.31,4.69-i*.31,edge,metal,7,false);
    for(let j=0;j<4;j++)orb(s*(58-9*j),56+3*j,196-4*j,3,4,3,edge);
  }
  for(const s of sides){
    line(local(0,56,266),local(s*13,57,242),2.3,edge,bronze);
    line(local(s*13,57,242),local(0,66,225),2.3,edge,bronze);
  }
  orb(0,59,243,6,5,11,0x17a898,gem);
  // Cubic splines in model space. Transport a frame around bends instead
  // of resetting the section to a fixed up vector at each control point.
  const paths=[
    [[38,-12,187],[87,-52,158],[137,-58,214],[161,-48,292],[135,-40,323],[104,-38,310],[113,-37,282],[127,-35,291]],
    [[46,3,176],[87,-4,128],[143,-3,125],[186,4,163],[174,14,202],[142,21,196],[141,23,171],[152,24,176]],
    [[29,35,183],[60,51,149],[98,81,118],[139,75,89],[156,67,113],[132,62,136],[122,68,124]],
    [[12,51,178],[24,80,148],[17,105,107],[41,124,72],[73,115,83],[68,102,111],[47,99,110],[48,109,96]]
  ];
  for(const s of sides)for(const [index,path] of paths.entries()){
    const points=path.map(([u,v,h])=>local(u*s,v,h));
    const n=(path.length-1)*7;
    const spline=t=>{
      const q=t*(path.length-1),i=Math.min(path.length-2,Math.floor(q)),u=q-i;
      const a=points[Math.max(0,i-1)],b=points[i],c=points[i+1],d=points[Math.min(i+2,path.length-1)];
      return b.map((b,k)=>b+.5*u*((c[k]-a[k])+u*(2*a[k]-5*b+4*c[k]-d[k]+u*(3*b-3*c[k]+d[k]-a[k]))));
    };
    let last=[0,1,.44];
    const frames=Array.from({length:n+1},(_,i)=>{
      const t=i/n,p=spline(t),dir=unit(sub(spline(Math.min(1,t+.002)),spline(Math.max(0,t-.002))));
      const right=unit(cross(dir,last)),up=unit(cross(right,dir));
      last=up;
      const radius=1.1+(index===3?19:22)*Math.pow(1-t,1.08);
      const normal=a=>offset(up.map(v=>v*cos(a)),right,sin(a));
      const skin=a=>offset(p,normal(a),radius*(1+.052*cos(a*6)));
      return {p,radius,normal,skin};
    });
    surface((t,a)=>{
      const f=frames[Math.round(t*n)];
      return {p:f.skin(a),n:f.normal(a)};
    },n,14,index===2?dark:body);
    for(let i=1;i<=n;i++){
      const f=frames[i],r=f.radius;
      if(i<n-2)line(frames[i-1].skin(-.94),f.skin(-.94),r*.082,edge,metal);
      if(i%3||r<4)continue;
      for(const a of [-.24,.33,2.77,3.38]){
        const v=f.normal(a);
        const point=k=>offset(f.p,v,r*k);
        tube(point(.95),point(1.16),r*.23,r*.22,edge,bronze,8);
        tube(point(1.16),point(1.18),r*.14,r*.14,iron,bronze,7);
      }
    }
  }
}
