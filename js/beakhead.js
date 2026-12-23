// The bow carving is built around the stem, independently of the statue
// on deck. Coordinates are relative to the tip of the playable hull.
export function beakhead(mesh,nose,axis){
  const {quad,tube,section}=mesh;
  const {PI,sin,cos,hypot}=Math;
  const brass=0xe6ac5b,bronze=0xad7339,patina=0x185658,iron=0x251e1a;
  const metal=1,wood=2,gem=23,cast=28;
  const world=([x,y,z])=>[nose+x*1.28,axis+y,z];
  const unit=v=>{const r=hypot(...v)||1;return v.map(n=>n/r)};
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const add=(a,b,t)=>a.map((v,i)=>v+t*b[i]);
  const cross=([x,y,z],[u,v,w])=>[y*w-z*v,z*x-x*w,x*v-y*u];
  section("hull");
  // Carry a fluted cross-section around each bend. The relief narrows
  // with the section so the gilt ridges follow even the curled ends.
  function carve(points,c,m=cast,ridges=0){
    const steps=6*(points.length-1),count=ridges?20:12;
    const curve=t=>{
      const i=Math.min(Math.floor(t),points.length-2),u=t-i;
      const a=points[Math.max(0,i-1)],b=points[i],d=points[i+1],e=points[Math.min(i+2,points.length-1)];
      return b.map((x,j)=>x+.5*u*(d[j]-a[j]+u*(2*a[j]-5*x+4*d[j]-e[j]+u*(3*x-3*d[j]+e[j]-a[j]))));
    };
    let up=[0,1,.6],last;
    for(let i=0;i<=steps;i++){
      const t=i/6,[x,y,z,r]=curve(t),p=world([x,y,z]);
      const delta=sub(curve(Math.min(steps/6,t+.02)),curve(Math.max(0,t-.02)));
      const path=delta.slice(0,3),tangent=unit(path);
      const side=unit(cross(tangent,up));
      up=unit(cross(side,tangent));
      const taper=-delta[3]/Math.max(1,hypot(...path));
      const ring=Array.from({length:count},(_,j)=>{
        const a=2*PI*j/count,flute=ridges?cos(5*a):0;
        const n=up.map((v,k)=>v*cos(a)+side[k]*sin(a));
        const v=add(p,n,r*(1+.087*flute));
        const around=side.map((v,k)=>v*cos(a)-up[k]*sin(a));
        const bevel=ridges?.31*sin(5*a):0;
        return {v,n:unit(add(add(n,around,bevel),tangent,taper))};
      });
      if(last){
        for(let j=0;j<count;j++){
          const k=(j+1)%count,q=[last[j],last[k],ring[k],ring[j]];
          quad(...q.map(a=>a.v),c,m,null,q.map(a=>a.n));
        }
        if(ridges&&i%3===0&&r>18){
          const normal=ring[1].n;
          tube(ring[1].v,add(ring[1].v,normal,r*.13),r*.13,r*.093,brass,metal,8);
        }
        if(ridges)for(const j of [0,4,16]){
          tube(last[j].v,ring[j].v,Math.max(1,r*.042),Math.max(1,r*.042),brass,metal,6,false);
        }
      }
      last=ring;
    }
  }
  function cabochon([x,y,z],rx,ry,rz,tilt,c,m){
    const point=(t,a)=>{
      const u=cos(t)*cos(a),v=cos(t)*sin(a),w=sin(t);
      const turn=(l,h)=>[l*cos(tilt)-h*sin(tilt),h*cos(tilt)+l*sin(tilt)];
      const [dx,dz]=turn(rx*u,rz*w),[nx,nz]=turn(u/rx,w/rz);
      return {p:world([x+dx,y+ry*v,z+dz]),n:unit([nx,v/ry,nz])};
    };
    let prev;
    for(let i=0;i<=12;i++){
      const row=Array.from({length:24},(_,j)=>point(PI*(i/12-.5),PI*j/12));
      if(prev)for(let j=0;j<24;j++){
        const k=(j+1)%24,q=[prev[j],prev[k],row[k],row[j]];
        quad(...q.map(a=>a.p),c,m,null,q.map(a=>a.n));
      }
      prev=row;
    }
  }
  // Curved timber knee, oxidised inlay and a bright outer stem band.
  carve([[-289,95,-515,2],[-133,58,-365,74],[9,17,-205,101],[98,0,-41,108],[128,-77,112,58]],0x693619,wood);
  carve([[-252,148,-501,1],[-88,148,-320,35],[96,116,-112,62],[213,51,-19,74],[273,8,70,23]],patina,metal);
  carve([[-233,96,-550,2],[-76,95,-386,19],[91,82,-252,22],[230,46,-82,21],[276,-8,70,16]],brass,metal);
  // Scalloped crest joins the bowsprit socket. The sculpture faces forward.
  cabochon([132,1,18],148,106,98,.05,bronze,cast);
  cabochon([224,81,20],71,54,77,-.58,bronze,cast);
  carve([[52,88,84,1],[142,112,117,6],[211,113,88,5],[276,127,53,5],[310,106,-3,1]],brass,metal);
  carve([[-7,63,-7,3],[47,34,73,36],[152,18,92,58],[239,45,68,60],[293,67,22,32],[313,83,-19,2]],bronze,cast,1);
  carve([[275,68,9,8],[182,110,24,49],[89,111,62,45],[8,109,31,34],[-3,103,-19,20],[30,113,-32,7],[37,115,-17,1]],bronze,cast,1);
  const arms=[
    [[233,130,-21,28],[154,167,-25,39],[83,183,-15,28],[26,179,-49,24],[6,172,-94,15],[24,172,-116,6],[41,174,-108,1]],
    [[232,105,-8,34],[167,156,-94,42],[101,213,-98,38],[55,214,-153,23],[14,207,-180,18],[-18,191,-158,9],[-8,189,-138,1]],
    [[252,85,-44,35],[213,139,-112,36],[152,192,-175,36],[101,194,-236,21],[59,190,-219,11],[61,193,-193,2]],
    [[270,42,-7,28],[280,55,-86,32],[245,55,-162,28],[162,66,-232,19],[95,75,-331,14],[36,75,-358,11],[17,78,-338,1]],
    [[117,172,-153,17],[48,213,-199,29],[-22,218,-266,24],[-68,200,-360,17],[-143,166,-394,8],[-166,148,-369,1]]
  ];
  for(const path of arms)carve(path,bronze,cast,1);
  carve([[103,170,-145,1],[61,214,-186,11],[32,233,-244,8],[-13,238,-286,8],[-49,236,-301,1]],patina,metal);
  carve([[271,96,-88,1],[245,119,-158,8],[182,132,-211,8],[148,131,-252,1]],brass,metal);
  // A scroll of verdigris runs from the cheek into the stem trim.
  carve([[90,258,-129,1],[62,255,-182,6],[76,249,-214,8],[44,246,-249,8],[10,230,-258,6],[-37,223,-303,1]],patina,metal);
  for(let i=0;i<5;i++){
    const a=PI*i/10;
    cabochon([53+80*sin(a),232,-114-66*cos(a)],4,4,4,0,brass,metal);
  }
  cabochon([245,126,8],61,32,40,-.34,iron,metal);
  cabochon([253,153,13],43,16,24,-.34,brass,metal);
  cabochon([255,164,18],34,13,18,-.34,0x04eac3,gem);
  cabochon([267,175,15],4,4,11,-.34,0xeaffec,gem);
  carve([[148,138,68,4],[207,158,73,14],[279,158,49,15],[314,128,-1,3]],brass,metal);
}
