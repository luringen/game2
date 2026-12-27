import {rigShip} from "./rigging.js";
import {shipRail,deckGuns} from "./ship.js";
import {cabin} from "./cabin.js";

const {sin,cos,PI}=Math,tau=PI*2;
const iron=0x292430,ebony=0x281b1e,oak=0x5c3624,brass=0x89552d,gold=0xd59649,teal=0x154141;
const metal=1,wood=2,board=5;
const sides=[-1,1];
const {axis,kraken}=cabin.ship;

// Mitre adjoining offsets on the bisector. All strakes, deck triangles
// and the waterline meet at the same vertices, even at the stem.
const stations=shipRail.map(({x,y,nx,ny,length},i)=>{
  const p=shipRail[(i+shipRail.length-1)%shipRail.length];
  const k=1/(1+p.nx*nx+p.ny*ny),u=(nx+p.nx)*k,v=(ny+p.ny)*k;
  return {length,point:(out,z)=>[x-u*out,y-v*out,z]};
});

const waterZ=-620;
const length=stations.reduce((sum,p)=>sum+p.length,0);
const spacing=length/(Math.round(length/338)*2),strapPitch=79;
const pitch=400,midship=9550;
function alongRail(fn){
  let arc=0;
  stations.forEach((s,i)=>{
    fn(s.point,stations[(i+1)%stations.length].point,s.length,arc);
    arc+=s.length;
  });
}

// Pick two clear mounting bays on the actual cap rail. The original
// display anchors identify the area, the hull determines the orientation.
function railPoint(arc){
  for(const [i,p] of stations.entries()){
    if(arc<=p.length){
      const a=p.point(20,28),b=stations[(i+1)%stations.length].point(20,28);
      return a.map((v,j)=>v+(b[j]-v)*arc/p.length);
    }
    arc-=p.length;
  }
}
export const deckScreens=cabin.railDisplays.map(([cx,cy,width])=>{
  let distance=Infinity,centre;
  alongRail((a,b,len,arc)=>{
    const [x,y]=a(0,0),[u,v]=b(0,0);
    const t=Math.max(0,Math.min(1,((cx-x)*(u-x)+(cy-y)*(v-y))/(len*len)));
    const d=Math.hypot(x+t*(u-x)-cx,y+t*(v-y)-cy);
    if(d<distance){distance=d;centre=arc+t*len}
  });
  const bay=Math.floor(centre/spacing)+.5;
  const feet=sides.map(s=>{
    const arc=(Math.floor((bay+s)*spacing/strapPitch)+.5)*strapPitch;
    const [x,y]=railPoint(arc);
    return {arc,x,y};
  });
  const [a,b]=feet,dx=b.x-a.x,dy=b.y-a.y,yaw=Math.atan2(dy,dx);
  const mx=(a.x+b.x)/2,my=(a.y+b.y)/2,[rx,ry]=railPoint((a.arc+b.arc)/2);
  const half=Math.hypot(dx,dy)/2,sag=Math.max(1,(my-ry)*cos(yaw)-(mx-rx)*sin(yaw));
  // Circular arc through both sockets and the midpoint of the rail.
  const radius=(half*half+sag*sag)/(2*sag);
  for(const [i,foot] of feet.entries())foot.turn=sides[i]*Math.asin(half/radius);
  return {x:mx+sin(yaw)*sag,y:my-cos(yaw)*sag,yaw,width,radius,half,sag,feet};
});

// Loft the frames from the existing wale. The belly first flares out,
// then the waterplane contracts more at the stem and transom than amidships.
function frame(f,z,relief=0){
  const t=(-z-83)/(-waterZ-83);
  const [x,y]=f(40+32*sin(PI*t)+relief,z);
  return [x-(x-2800)*.087*t*t,y-(y-axis)*.099*t*t,z];
}
const phase=arc=>(arc-midship)/pitch;
export function shipSea({quad},project=0){
  alongRail((a,b,len,arc)=>{
    // Carry foam to the projected far lip where the deck hides the sea.
    const inset=f=>Math.max(0,(f(0,0)[1]-f(1,0)[1])*
      ((28-waterZ)*.86+frame(f,waterZ)[1]-f(39,0)[1]));
    // The end-on view hides more water than the broadside. Project the
    // flared belly and the lip onto the same ray as the sea, then find
    // the outermost silhouette along the interpolated station normal.
    function hidden(f){
      if(!project)return inset(f);
      const wet=frame(f,waterZ),rail=f(0,0),out=f(1,0);
      const n=[out[0]-rail[0],out[1]-rail[1]];
      const overhang=p=>(p[0]-wet[0])*n[0]+(p[1]-wet[1]-project*(p[2]-waterZ))*n[1];
      let d=Math.max(0,overhang(f(40,28)));
      for(const z of [-83,-180,-276,-374,-474,-574])d=Math.max(d,overhang(frame(f,z,4)));
      return d/(n[0]*n[0]+n[1]*n[1]);
    }
    const u=hidden(a),v=hidden(b);
    const i=phase(arc),j=phase(arc+len);
    quad(frame(a,waterZ),frame(b,waterZ),b(8240,waterZ),a(8240,waterZ),
      0xffffff,22,[[i,-u],[j,-v],[j,8200-v],[i,8200-u]]);
  });
}

function broadside({quad,tube,line},refit){
  // Use the same interpolated frames for planks, ribs and window reveals.
  const spans=[];
  alongRail((a,b,len,arc)=>spans.push({a,b,len,arc}));
  function at(s,z,d=0){
    const {a,b,len,arc}=spans.find(p=>s<=p.arc+p.len);
    const p=frame(a,z,d),q=frame(b,z,d),t=(s-arc)/len;
    return [p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t,z];
  }
  const windows=Array.from({length:10},(_,i)=>midship+(i-4.5)*pitch);
  // Cut actual openings through the plank courses for recessed glazing.
  const courses=[-83,-131,-180,-228,-276,-324,-374,-424,-474,-524,-574,waterZ];
  for(const {arc,len} of spans){
    const cuts=[arc,...windows.flatMap(s=>[s-68,s+68]).filter(s=>s>arc&&s<arc+len),arc+len];
    for(let n=1;n<cuts.length;n++){
      const l=cuts[n-1],r=cuts[n],i=phase(l),j=phase(r);
      const opening=windows.some(s=>Math.abs((l+r)/2-s)<68);
      function strip(z,h,d,e,c,m){
        quad(at(l,z,d),at(r,z,d),at(r,h,e),at(l,h,e),c,m,[[i,0],[j,0],[j,1],[i,1]]);
      }
      for(let k=1;k<courses.length;k++){
        const z=courses[k-1],h=courses[k];
        if(opening&&z<=-180&&h>=-324)continue;
        strip(z,z-4,0,3,oak,wood);
        strip(z-4,h+4,3,3,k%2?oak:ebony,wood);
        strip(h+4,h,3,0,iron,metal);
      }
      strip(waterZ,waterZ-48,0,0,ebony,wood);
      strip(-107,-111,3,13,gold,metal);
      strip(-111,-128,13,13,brass,metal);
      strip(-128,-134,13,3,iron,metal);
    }
  }
  // Oak frames follow the changing section all the way to the water.
  for(let s=midship-7*pitch;s<length-25;s+=pitch){
    for(let k=1;k<courses.length;k++){
      const z=courses[k-1],h=courses[k];
      const join=(l,v,d)=>at(s+l,v,d*Math.min(1,(v-waterZ)/52));
      const rib=(u,d,v,e,c,m)=>quad(join(u,z,d),join(v,z,e),join(v,h,e),join(u,h,d),c,m);
      rib(-18,20,18,20,ebony,wood);
      for(const sign of sides){
        rib(sign*18,20,sign*22,15,brass,metal);
        rib(sign*22,15,sign*22,-4,iron,metal);
      }
      if(k%2===1&&h!==waterZ)tube(at(s,z-18,19),at(s,z-18,26),6,4,gold,metal,8);
    }
  }
  for(const s of windows){
    const p=(u,z,d)=>at(s+u,z,d);
    quad(p(-71,-173,-1),p(71,-173,-1),p(71,-190,-1),p(-71,-190,-1),ebony,wood);
    // Arch and jambs form a stepped socket. The inner pane sits behind
    // the planking, with the sill, muntins and crown proud of the surface.
    const arch=(u,r)=>-240+Math.sqrt(Math.max(0,r*r-u*u))*.75;
    for(let i=0;i<16;i++){
      const u=-68+i*8.5,v=u+8.5;
      quad(p(u,-175,3),p(v,-175,3),p(v,arch(v,68),5),p(u,arch(u,68),5),oak,wood);
      for(const [r,d,b,e,c] of [[78,5,71,16,iron],[71,16,64,22,brass],[64,22,57,20,gold],[57,20,53,-13,iron]]){
        const rim=(l,w,t)=>p(l*w/68,arch(l*w/68,w),t);
        quad(rim(u,r,d),rim(v,r,d),rim(v,b,e),rim(u,b,e),c,metal);
        if(!i)for(const side of sides){
          quad(p(side*r,-240,d),p(side*b,-240,e),p(side*b,-324,e),p(side*r,-324,d),c,metal);
        }
      }
      const a=u*53/68,b=v*53/68;
      quad(p(a,arch(a,53),-13),p(b,arch(b,53),-13),p(b,-324,-13),p(a,-324,-13),0xffad43,3,[[a,0],[b,0],[b,1],[a,1]]);
    }
    if(refit){
      // Carved keystones and gilded knees flank each recessed light.
      for(const sign of sides){
        const at=t=>p(sign*(82+30*t+14*sin(t*tau)), -244+60*t+14*cos(t*tau),14);
        for(let i=0;i<12;i++)line(at(i/12),at((i+1)/12),3.7,brass);
        line(p(sign*76,-241,13),p(sign*76,-319,13),3,gold);
        line(p(sign*67,-332,3),p(sign*44,-360,7),6,brass);
      }
      tube(p(0,-184,13),p(0,-184,31),17,11,brass,metal,8);
      tube(p(0,-184,31),p(0,-184,38),9,4,teal,metal,6);
      for(const z of [-365,-374])line(p(-173,z,6),p(173,z,6),z===-365?5:1.9,brass);
    }
    for(const z of [-243,-281])line(p(-57,z,0),p(57,z,0),3.7,iron);
    for(const u of [-18,18])line(p(u,-202,1),p(u,-313,-5),3.6,iron);
    for(const [z,d,h,e,c] of [[-315,-14,-315,7,brass],[-315,7,-325,7,brass],[-325,7,-332,2,iron]]){
      quad(p(-82,z,d),p(82,z,d),p(82,h,e),p(-82,h,e),c,metal);
    }
  }
  // Three forked pennants on the outboard ribs, below the playable rail.
  for(const s of [midship-5*pitch,midship,midship+5*pitch]){
    const cloth=(u,z,d=0)=>at(s+u,z,36+6*cos(u*.09)+d);
    const hem=u=>-272-.72*Math.abs(u);
    line(cloth(-101,-85,8),cloth(101,-85,8),6,brass);
    for(let u=-80;u<80;u+=10){
      const v=u+10;
      quad(cloth(u,-85),cloth(v,-85),cloth(v,hem(v)),cloth(u,hem(u)),0x78172a,4);
      line(cloth(u,hem(u)+6,2),cloth(v,hem(v)+6,2),2.6,gold);
    }
    for(const sign of sides){
      const u=sign*76;
      line(cloth(u,-85,2),cloth(u,hem(u)+6,2),2.6,gold);
      tube(cloth(sign*97,-85,2),cloth(sign*97,-85,16),10,7,gold,metal,8);
      for(let j=0;j<4;j++){
        const point=t=>cloth(sign*(6+9*j+(5+j*3)*sin(4*t)+13*t),-187-(65-j*9)*t+7*sin(6*t),6);
        for(let k=0;k<8;k++)line(point(k/8),point((k+1)/8),3,gold);
      }
    }
    tube(cloth(0,-172,0),cloth(0,-172,13),22,18,gold,metal,16);
  }
}
export function shipHull(mesh,kind){
  const {quad,block,column,rope,lamp}=mesh;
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
    for(;step<len;step+=strapPitch){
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
  const refit=kind==="hub";
  broadside(mesh,refit);
  // Space posts by arc length. Nested ropes close the last span at the stern.
  mesh.section("gunwale");
  let u=0;
  const posts=[];
  alongRail((a,b,len,arc)=>{
    for(;u<len;u+=spacing){
      const [x,y]=a(20,0).map((n,i)=>n+(b(20,0)[i]-n)*u/len);
      const gun=kind!=="deck"&&deckGuns.some(([gx,gy])=>Math.abs(gx-x)<45&&Math.abs(gy-y)<150);
      if(gun)continue;
      const lit=posts.length%2===0;
      const z=lit?82:67;
      for(const [h,r,s,d,c] of [[27,23,21,6,iron],[33,20,19,4,brass],[37,17,15,z-46,oak],
        [z-9,16,18,3,brass],[z-6,20,20,5,iron],[z-1,20,18,2,gold]]){
        column(x,y,h,r,s,d,c,c===oak?wood:metal,8);
      }
      if(refit&&!lit){
        column(x,y,z+1,15,12,8,iron,metal,8);
        column(x,y,z+9,13,15,4,brass,metal,8);
        column(x,y,z+13,14,0,23,gold,metal,8);
      }else if(lit)lamp(x,y,z+1,refit?1.32:1.12);
      else column(x,y,z+1,10,5,6,brass);
      posts.push([x,y,z-8,arc+u]);
    }
    u-=len;
  });
  // End the ropes at the eyelets instead of passing through the uprights.
  if(refit){
    for(const {feet,yaw} of deckScreens)for(const foot of feet){
      const angle=yaw+foot.turn;
      for(const s of sides)posts.push([foot.x+s*19*cos(angle),foot.y+s*19*sin(angle),67,foot.arc+s*19,s<0]);
    }
    posts.sort((a,b)=>a[3]-b[3]);
  }
  for(let i=0;i<posts.length;i++){
    if(posts[i][4])continue; // Inboard of this pair is the solid timber.
    const a=posts[i].slice(0,3),b=posts[(i+1)%posts.length].slice(0,3);
    if(Math.hypot(a[0]-b[0],a[1]-b[1])>spacing*1.5)continue;
    rope(a,b,13,3.8,0x966331);
    rope([a[0],a[1],a[2]-16],[b[0],b[1],b[2]-16],9,2,0x644226);
  }
  rigShip(mesh,Math.max(...shipRail.map(p=>p.x)),axis,refit);
  mesh.section("hatch");
  if(kind!=="deck")for(const s of sides){
    grate(mesh,610,axis+s*496);
    grate(mesh,4630,axis+s*484);
  }
  // Standing rigging and the four pennants are mounted on the sheer,
  // clear of both exterior walks and the sights through the doors.
  // Leave the two outboard displays clear, including the flying hems.
  for(const [x,dir,s] of [[455,-1,1],[4680,1,1],[788,-1,-1],[4470,1,-1]]){
    const p=shipRail.find((p,i)=>{
      const next=shipRail[(i+1)%shipRail.length];
      return p.x<=x&&next.x>x;
    });
    const v=p.y+(x-p.x)*(-p.nx/p.ny);
    ensign(mesh,x,axis+s*(axis-v+18),dir);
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
