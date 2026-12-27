import {trial} from "./trial-layout.js";
import {RISE} from "./quay-geometry.js";

// Units here are half a simulation unit. All contact coordinates, including
// the inside edge of the parapet, come from the server's navigation layout.
const {boundary,walls,pillars,spawns}=trial;
const {sin,cos,hypot,PI}=Math;
const floor=1,stone=2,iron=3,bronze=4,gilt=5,ruby=6;
const quadUV=[[0,1],[1,1],[1,0],[0,0]];
export function trialMesh(){
  const data=[],cover=[],fires=[];
  let silhouette=null;
  function face(points,kind,shade=1,uv=quadUV){
    const [a,b,c]=points,ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2];
    const vx=c[0]-a[0],vy=c[1]-a[1],vz=c[2]-a[2];
    const nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;
    const length=hypot(nx,ny,nz);
    if(length<.00001)return;
    for(const i of points.length===4?[0,1,2,0,2,3]:[0,1,2]){
      data.push(...points[i],nx/length,ny/length,nz/length,...uv[i],kind,shade);
    }
    // Clip only the foreground facets when a captain passes behind a solid.
    if(silhouette&&ny*RISE+nz>0){
      silhouette.moveTo(a[0],a[1]-RISE*a[2]);
      for(let i=1;i<points.length;i++){
        const [x,y,z]=points[i];
        silhouette.lineTo(x,y-RISE*z);
      }
      silhouette.closePath();
    }
  }
  // Loft a series of rings, with bevels between successive profiles.
  function loft(shape,profile){
    let prev;
    for(const [z,r,material=stone,factor=1] of profile){
      const ring=shape(r,z);
      if(prev)for(let i=0;i<ring.length;i++){
        const j=(i+1)%ring.length;
        face([prev[i],prev[j],ring[j],ring[i]],material,factor);
      }
      prev=ring;
    }
    for(let i=2;i<prev.length;i++)face([prev[0],prev[i-1],prev[i]],profile.at(-1)[2],profile.at(-1)[3]);
  }
  function box(x,y,w,d,z,h,material,factor=1){
    const shape=(_,v)=>[[x-w,y-d,v],[x+w,y-d,v],[x+w,y+d,v],[x-w,y+d,v]];
    loft(shape,[[z,1],[z+h,1,material,factor]]);
  }
  function gem(x,y,z,r){
    const ring=[[x,y,z+r*1.6],[x+r,y,z],[x,y,z-r*1.6],[x-r,y,z]];
    for(let i=0;i<4;i++){
      const a=ring[i],b=ring[(i+1)%4];
      const c=[x,y+r*.97,z+r*.17],d=[x,y+r*1.04,z-r*.18];
      face([a,b,i===1||i===2?d:c],ruby,[.37,.11,.73,1.62][i]);
      if(i===1||i===3)face([a,c,d],ruby,1.91);
      face([b,a,[x,y-r*.6,z]],ruby,.75);
    }
  }
  const octagon=(x,y)=>(r,z)=>Array.from({length:8},(_,i)=>{
    const a=PI*(i+.5)/4;
    return [x+r*cos(a),y+r*sin(a),z];
  });
  function spire(x,y,h,r,large=false,base=0){
    const ring=octagon(x,y),H=h/RISE;
    const profile=[
      [0,1,stone],[.07,1,iron],[.09,.91,bronze],[.12,.91,gilt],
      [.16,.73,iron],[.18,.71,bronze],[.20,.66,bronze],[.23,.59,iron],
      [.70,.59,stone,.88],[.74,.65,iron],[.77,.73,bronze],[.80,.82,iron],
      [.83,.86,gilt],[.87,.86,bronze],[.90,.69,gilt],[.91,.54,iron],
      [.95,.49,bronze],[.965,.46,gilt],[1.06,.02,bronze]
    ];
    loft(ring,profile.map(([v,w,k,f])=>[base+H*v,r*w,k,f]));
    if(base===0){
      // A raised, four-point compass on each cap catches the rim light.
      const crest=[x,y,base+H*1.14];
      for(let j=0;j<8;j++){
        const point=i=>{
          const a=i*PI/4,d=r*(i%2?.28:.78);
          return [x+cos(a)*d,y+sin(a)*d,base+H*(i%2?.999:.92)];
        };
        face([point(j),point(j+1),crest],j%2?bronze:gilt,.93);
      }
    }
    for(const side of [-1,1]){
      box(x+side*r*.35,y+r*.44,r*.063,r*.09,base+H*.2,H*.56,bronze);
    }
    if(large){
      const z=base+H*.49;
      box(x,y+r*.54,r*.22,1,z-H*.24,H*.48,iron);
      gem(x,y+r*.61,z,r*.32);
      for(const s of [-1,1])box(x,y+r*.59,.7,.8,z+s*H*.15-H*.07,H*.14,gilt);
    }
  }
  // A fan fits this star-shaped boundary. The rock skirt continues down
  // past the molten sea, with continuous mitred courses around each corner.
  const centre=[...trial.center,0],n=boundary.length;
  const edge=boundary.map(([x,y],i)=>{
    const [u,v]=boundary[(i+1)%n],len=hypot(u-x,v-y);
    return [(v-y)/len,(x-u)/len];
  });
  const rim=boundary.map(([x,y],i)=>{
    const [a,b]=edge[i],[u,v]=edge[(i+n-1)%n],d=1+a*u+b*v;
    // Keep the near wall low enough to see the captains' feet.
    const h=14+40*Math.min(1,Math.max(0,(594-y)/315));
    return (out,z)=>[x+out*(a+u)/d,y+out*(b+v)/d,z+h];
  });
  for(let i=0;i<n;i++){
    const j=(i+1)%n;
    face([centre,[...boundary[i],0],[...boundary[j],0]],floor);
    const a=rim[i],b=rim[j],len=hypot(boundary[i][0]-boundary[j][0],boundary[i][1]-boundary[j][1]);
    const between=(v,d,z)=>{
      const p=a(d,z),q=b(d,z);
      return p.map((c,k)=>c+v*(q[k]-c));
    };
    const dais=boundary[i][0]>=714&&boundary[j][0]<=963&&boundary[i][1]<175;
    const pieces=Math.ceil(len/53);
    if(dais)continue;
    for(let k=0;k<pieces;k++){
      const shape=(d,z)=>[between(k/pieces,d,z),between((k+1)/pieces,d,z),
        between((k+1)/pieces,28-d,z),between(k/pieces,28-d,z)].reverse();
      const f=.84+.14*cos(4*i+k*7);
      loft(shape,[[-102,0],[-45,0,stone,.52],[-43,-.5,bronze],[-40,-.5,gilt],
        [-38,.9,iron],[-13,.9,stone,f],[-11,0,bronze],[-9,-1,gilt],[-8,-2,iron],
        [-2,-2,stone,f],[0,.3,stone,1.42*f]]);
      // Individual voussoirs, with an inset brass reveal along the lip.
      const p=between(k/pieces,.4,0),q=between((k+1)/pieces,.4,0);
      face([p,q,between((k+1)/pieces,1.6,.18),between(k/pieces,1.6,.18)],gilt);
      face([q,between((k+1)/pieces,27.7,0),between((k+.975)/pieces,27.7,.1),between((k+.975)/pieces,.4,.1)],iron);
    }
    if(len>112||i%2===0){
      const count=Math.ceil(len/134);
      for(let k=0;k<count;k++){
        const [x,y,z]=between(k/count,13,0);
        const large=Math.abs(y-475)<120;
        spire(x,y,large?65:34,large?18:13,large,z-1);
      }
    }
  }

  for(const [x,y,h,u,v,k] of walls){
    const len=hypot(u-x,v-y),dx=(u-x)/len,dy=(v-y)/len;
    const point=(s,d,z)=>[x+s*dx-d*dy,y+s*dy+d*dx,z];
    const shape=(a,b)=>(r,z)=>[point(a,-r,z),point(b,-r,z),point(b,r,z),point(a,r,z)];
    silhouette=new Path2D();
    const H=(h+k)*.39/RISE;
    loft(shape(0,len),[[0,9],[4,9,iron],[6,9,bronze],[8,7,gilt],
      [H-9,7,stone,.82],[H-7,8,bronze],[H-6,9,gilt],[H-4,9,iron]]);
    for(let j=0;j<5;j++)loft(shape(j*len/5+.3,(j+1)*len/5-.3),
      [[H-4,10],[H,10,stone],[H+1.6,8.6,stone,1.45]]);
    for(const d of [-1,1]){
      const diamond=(a,b,depth)=>[point(len*.5,-depth*d,H*.45+b),point(len*.5+d*a,-depth*d,H*.45),
        point(len*.5,-depth*d,H*.45-b),point(len*.5-d*a,-depth*d,H*.45)];
      loft((r,z)=>diamond(r,r*.8,z),[[7,16],[8,14,bronze],[8.8,11,gilt],[9,9,iron],[11,4,ruby]]);
    }
    spire(x,y,h,15);spire(u,v,k,15);
    cover.push({path:silhouette,x,y,u,v,margin:17,height:Math.max(h,k)*1.14+8});
  }
  for(const [x,y,h,r] of pillars){
    silhouette=new Path2D();
    spire(x,y,h,r-4,true);
    cover.push({path:silhouette,x,y,u:x,v:y,margin:r,height:h*1.14+9});
  }
  silhouette=null;
  // Hand-painted details use the same height projection and depth test as
  // masonry. Keep them outside the collision line and taper the cloth at rest.
  function panel(x,y,z,w,h,kind,shade=1){
    const l=x-w/2,r=x+w/2,t=z+h/RISE;
    face([[l,y,z],[r,y,z],[r,y,t],[l,y,t]],kind,shade);
  }
  for(const [x,y] of spawns){
    const a=53,b=44;
    face([[x-a,y+b,.1],[x+a,y+b,.1],[x+a,y-b,.1],[x-a,y-b,.1]],7);
  }
  // Volcanic outcrops emerge below the battlements. Alternate scale and
  // orientation to keep the shore irregular in close-up and on the chart.
  for(let i=0;i<n;i++){
    const [x,y]=boundary[i],[u,v]=boundary[(i+1)%n],[dx,dy]=edge[i];
    const count=Math.ceil(hypot(x-u,y-v)/84);
    for(let j=0;j<count;j++){
      const s=(j+.38)/count,id=i*7+j,t=x+(u-x)*s,b=y+(v-y)*s;
      const dist=35+12*cos(id),size=128+38*sin(5*id);
      const front=dy>.7;
      const bottom=front?-68:-88;
      panel(t+dx*dist,b+dy*dist,bottom,size*(id%2?-1:1),size*(front?.48:.76),8,.7);
      if(id%4===0)panel(t+dx*52,b+dy*52,bottom,(id%2?-1:1)*92,(front?68:108)+27*sin(id),9,.84);
      if(id%5===0)panel(t+dx*74,b+dy*74,bottom-10,149,79,8,.32);
    }
  }
  // Cast chain links on the outside of the parapet. The links alternate
  // their tilt, and the centreline sinks between the tie points.
  function chain(x,y,z,endX,endY,endZ,sag){
    const steps=Math.round(hypot(endX-x,endY-y)/11);
    for(let i=0;i<steps;i++){
      const u=(i+.5)/steps,bend=(endZ-z-4*sag*(1-2*u))/(endX-x);
      const cx=x+(endX-x)*u,cy=y+(endY-y)*u,cz=z+(endZ-z)*u-4*sag*u*(1-u);
      const loop=(j,r)=>{
        const angle=j*PI/5;
        const dx=(8-r)*cos(angle),dy=(5-r)*sin(angle);
        return [cx+dx,cy+dy*(i%2?.64:-.76),cz+dx*bend+dy*(i%2?.9:.24)];
      };
      for(let k=0;k<10;k++){
        const shade=.48+.31*sin(k*.628);
        face([loop(k,0),loop(k+1,0),loop(k+1,3.2),loop(k,3.2)],bronze,shade);
      }
    }
  }
  for(const d of [-1,1]){
    chain(837+d*142,112,92,837+d*356,145,98,29);
    chain(837+d*358,147,98,837+d*557,146,98,30);
    spire(837+d*183,850,42,15,false,-6);
    spire(837+d*412,843,42,15,false,-6);
    chain(837+d*45,853,22,837+d*183,857,22,34);
    chain(837+d*183,857,22,837+d*412,856,20,50);
  }
  // North dais and the Abyssal Judge, the same character who speaks in the
  // entrance sequence. The stairs stop exactly at the back of the combat area.
  box(837,125,133,44,-69,69,iron);
  for(let i=0;i<5;i++){
    box(837,120-i*5,127-i*6,48-i*4,11*i,11,stone);
    box(837,168-i*9,127-i*6,1,11*i+7,2,bronze);
  }
  for(const d of [-1,1]){
    spire(837+d*103,104,144,31,true,9);
    spire(837+d*149,114,97,26,false,4);
    panel(837+d*117,120,10,d*101,133,9);
  }
  panel(837,155,27,178,170,10);
  for(const [i,[x,y]] of trial.lamps.entries()){
    const north=y<200,side=i===4||i===5;
    const px=x+(side?(x<837?-18:18):0),py=north?y-15:y+18;
    const base=north?54:side?25:16;
    spire(px,py,43,17,false,base-32);
    panel(px,py+6,base+3,28,58,11);
    fires.push([px,py+6-(base+3)*RISE-17]);
  }
  for(const d of [-1,1]){
    for(const x of [837+d*358,837+d*558]){
      spire(x,124,102,17);
      box(x,156,34,2,103,3,gilt);
      panel(x,159,9,d*64,86,12);
    }
    panel(837+d*415,855,-60,d*59,85,12);
    panel(837+d*239,856,-59,d*73,92,9);
  }
  panel(837,880,-45,133,124,13);
  // One full-view backdrop, placed at the far depth plane.
  face([[0,1,0],[1,1,0],[1,0,0],[0,0,0]],0);
  return {vertices:new Float32Array(data),cover,fires};
}
