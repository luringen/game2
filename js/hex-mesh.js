// Hex, in local deck units. Y points down, +Z is the face.
// Generate indexed surfaces once. Each group is rigid in its joint space.
const {sin,cos,PI}=Math, tau=2*PI;
export const add=(a,b)=>a.map((v,i)=>v+b[i]);
export const sub=(a,b)=>a.map((v,i)=>v-b[i]);
export const mul=(a,s)=>a.map(v=>v*s);
export const unit=a=>mul(a,1/(Math.hypot(...a)||1));
export const cross=([x,y,z],[a,b,c])=>[y*c-z*b,z*a-x*c,x*b-y*a];
const gold=0xf5b84d,bronze=0xab5e25,plum=0x472064,violet=0x77339a,
  ink=0x1d0d2b,hide=0x562b24,skin=0xa449cd;
export function sculpt(){
  const vertices=[],indices=[],joints=[];
  let joint;
  function bone(name){joint=joints.indexOf(name);if(joint<0)joint=joints.push(name)-1}
  function grid(n,m,point,color,finish=0,closed=true){
    const base=vertices.length/11,cols=closed?n:n+1;
    const points=[];
    for(let i=0;i<=m;i++)for(let j=0;j<cols;j++)points.push(point(i,j/n*tau));
    const at=(i,j)=>points[Math.min(m,Math.max(0,i))*cols+
      (closed?(j+n)%n:Math.min(n,Math.max(0,j)))];
    for(let i=0;i<=m;i++)for(let j=0;j<cols;j++){
      const norm=unit(cross(sub(at(i+1,j),at(i-1,j)),sub(at(i,j+1),at(i,j-1))));
      vertices.push(...at(i,j),...norm,(color>>16)/255,(color>>8&255)/255,(color&255)/255,finish,joint);
      if(i<m&&j<n){
        const a=base+i*cols+j,b=base+i*cols+(j+1)%cols;
        indices.push(a,b,a+cols,b,b+cols,a+cols);
      }
    }
  }
  function orb(x,y,z,w,h,d,color,mat=0,roll=0,n=12){
    const m=Math.ceil(n*.6);
    grid(n,m,(i,a)=>{
      const b=(i/m-.5)*3.14,u=w*cos(b)*cos(a),v=h*sin(b);
      return [x+u*cos(roll)-v*sin(roll),y+u*sin(roll)+v*cos(roll),z+d*cos(b)*sin(a)];
    },color,mat);
  }
  function lathe(rows,color,mat=0,pleat=0,n=20){
    grid(n,rows.length-1,(i,a)=>{
      const [y,w,d=w,x=0,z=0]=rows[i],r=1+pleat*cos(8*a);
      return [x+w*cos(a)*r,y,z+d*sin(a)*r];
    },color,mat);
  }
  function curved(path){
    // Interpolate radius and centreline together, preserving the end caps.
    const result=[];
    for(let i=0;i<path.length-1;i++){
      const a=path[Math.max(0,i-1)],b=path[i],c=path[i+1],d=path[Math.min(path.length-1,i+2)];
      for(let j=0;j<3;j++){
        const t=j/3;
        result.push(b.map((v,k)=>v+.5*t*(c[k]-a[k]+t*(2*a[k]-5*v+4*c[k]-d[k]+t*(3*(v-c[k])+d[k]-a[k])))));
      }
    }
    return result.concat([path.at(-1)]);
  }
  function sweep(path,color,mat=0,n=8){
    let axis=[0,0,1];
    const frames=path.map((p,i)=>{
      const dir=unit(sub(path[Math.min(path.length-1,i+1)].slice(0,3),path[Math.max(0,i-1)]));
      let u=cross(axis,dir);
      if(Math.hypot(...u)<.01)u=cross([1,0,0],dir);
      u=unit(u);axis=unit(cross(dir,u));
      return [u,axis];
    });
    grid(n,path.length-1,(i,a)=>{
      const [x,y,z,r,h=r]=path[i],[u,v]=frames[i];
      return add([x,y,z],add(mul(u,r*cos(a)),mul(v,h*sin(a))));
    },color,mat);
  }
  function trim(y,w,d,h=.55,col=gold){
    lathe([[y-h,w-.28,d-.28],[y-h*.6,w,d],[y+h*.6,w,d],[y+h,w-.28,d-.28]],col,1);
  }
  bone("coat");
  lathe([[-11,4],[-8,10,6],[-5,11,7],[0,9,7],[4,9,7],[8,10,7],[10,11,8]],plum,0,.06,40);
  // Overlapping split panels with a jagged hem and embroidered edges.
  for(let k=0;k<10;k++){
    const hem=11+2*cos(k*4);
    function panel(i,a,extra=0){
      const u=i/5,v=a/tau,b=k*tau/10+(v-.5)*(.71-.13*u)+.13*u;
      const r=u*u*7.7+.5*sin(v*PI)+extra;
      return [(9+r)*cos(b),2+u*(hem-(i===5?1.7*(v*3%1):0)),(7+r*.89)*sin(b)];
    }
    grid(8,5,panel,k%2?0x542073:0x682b87,0,false);
    for(const a of [.05,6.12])sweep(Array.from({length:6},(_,i)=>[...panel(i,a,.1),.29]),k%2?bronze:gold,1,5);
    orb(...panel(4,.9,.15),.47,.47,.47,gold,1,0,6);
  }
  trim(1,10.3,8.3,2.1,hide);trim(-.9,10.3,8.3,.28);trim(2.9,10.3,8.3,.28);
  for(let i=0;i<14;i++){
    const a=i*tau/14;
    orb(10.3*cos(a),1,8.3*sin(a),.68,.7,.68,gold,1,0,7);
  }
  // Jaw and brow sit proud of the belt so the skull reads below the curls.
  orb(0,1.55,9.12,2.9,2.34,1.46,0xffdb94);
  orb(0,3.05,9.35,1.96,1.18,.98,0xe3aa64);
  orb(0,2.53,10.48,.35,.47,.23,ink);
  for(const s of [-1,1])orb(s*1.13,1.53,10.38,.8,.71,.36,ink,0,-s*.31);
  for(let i=-1;i<=1;i++)orb(i,3.66,10.07,.42,.71,.4,0xffda92);
  // Braided shoulder strap with raised edges and a back clasp.
  for(const s of [-1,1]){
    for(const d of [-1,0,1])sweep([[s*8+d,-8,-4,1],[s*6+d,-6,-6.5,1],
      [s*2+d,-3,-7.3,1],[d,0,-7.8,1]].map(([x,y,z])=>[x,y,z,d?.26:1.04]),d?gold:hide,1);
    sweep([[s*9,-7,4,1.4],[s*7,-4,6,1.3],[s*3,-1,7.7,.85]],bronze,1);
  }
  orb(0,1,-8.7,2.1,2.1,.9,gold,1);
  orb(0,1,-9.5,1.4,1.4,.8,0x9117ae,1);
  bone("vials");
  for(let i=0;i<2;i++){
    const x=-9.2+4*i,y=6.9+i,z=8.5+i*2.7,r=i?1.73:2.16;
    sweep([[x,0,z-2,.32],[x,y-2,z,.31]],hide);
    for(let k=0;k<2;k++)orb(x,1.2+1.6*k,z-1.6+k*.7,.62,.48,.6,gold,1,0,8);
    lathe([[y-3,.86,.86,x,z],[y-1,r*.84,r*.84,x,z],[y+.5,r,r,x,z],
      [y+1.6,r*.78,r*.78,x,z],[y+2,.2,.2,x,z]],0x8922b9,1);
    lathe([[y-.55,r*.99,r*.99,x,z],[y+.66,r*1.02,r*1.02,x,z],
      [y+1.65,r*.8,r*.8,x,z],[y+2,.24,.24,x,z]],0xbf35ff,2);
    orb(x-r*.39,y-.74,z+r*.88,.36,.83,.32,0xffdcff,2,.29,8);
    orb(x,y-2.45,z,1.46,.57,1.46,gold,1);
    orb(x,y-3.23,z,.91,.69,.92,hide);
  }
  bone("face");
  orb(0,-14,0,11.8,11,10.4,0x762695,0,0,28);
  for(const s of [-1,1]){
    orb(5*s,-14,8.7,4.52,2.87,2.1,ink,0,-s*.34);
    orb(5*s,-14,10.1,3.14,1.57,.96,0xff34c2,2,-s*.34);
    orb(4.5*s,-14,11,.54,1.22,.37,ink);
    orb(5.5*s,-14.5,11.1,.51,.51,.42,0xffedde,2);
    // Tapered orbital ridge with a shadowed edge and a lower eyelid.
    sweep(curved([[.3*s,-14.64,10.7,.28],[2*s,-15.31,10.61,1.15],
      [5*s,-16.52,9.68,1.93],[8*s,-17.8,7.77,1.64],[10*s,-18,5,.3]]),skin,0,12);
    sweep(curved([[1.2*s,-13.75,11,.19],[4.4*s,-14.62,11.16,.45],
      [7*s,-15.82,10.7,.4],[9*s,-17,9,.08]]),ink);
    sweep(curved([[2.2*s,-12.3,10.8,.18],[5*s,-12,10.3,.51],
      [8*s,-13.2,9,.3],[9*s,-14.6,7.4,.07]]),0x65227c);
    for(let i=0;i<3;i++)orb(s*(8+i),-12+i*.8,7.8-i,.54,.42,.55,0xd085d9);
    for(let i=0;i<3;i++){
      bone("curl"+s+":"+i);
      const curls=[
        [[1.65,-11,8.52,1.42],[2,-9.6,10.4,2.23],[2.5,-8,12,2.35],[3.6,-6,13,2.2],
         [5,-4,13.4,1.87],[5.3,-2,13.7,1.56],[4,.1,14,1.3],[2.3,.26,14.4,1],
         [1.4,-1,14.5,.75],[2,-2.3,14.7,.45],[3,-2,15,.1]],
        [[5,-11.55,7.4,1.4],[6,-10,10,2.4],[7,-8,10.6,2.1],[9,-7,11,1.95],
         [11,-7.3,11.3,1.6],[13,-7,11.5,1.4],[14,-5,11.9,1.2],[13,-3.3,12,1],
         [11.4,-3.5,12.2,.72],[11,-4.5,12.3,.4],[11.7,-5,12.3,.12]],
        [[8,-13,5,2],[10,-12,6,2.2],[11,-10,6,2.15],[13,-9.6,6.6,1.8],
         [15,-10,6.8,1.52],[15.4,-12,7,1.22],[16.4,-13.7,7,.95],[18,-14,7,.68],
         [19,-13,7,.44],[18.5,-12.3,7,.09]]
      ];
      const path=curls[i].map(([u,y,d,r])=>[s*u,y-(i===0?1.1:0)+(s===1?.45:0),d,r]);
      sweep(curved(path),i===1?0x9532b6:skin,0,12);
      for(let j=2;j<=8;j++){
        const [u,v,w,r]=path[j];
        const x=u-s*r*.55,z=w+r*.82;
        orb(x,v+.3,z,.61,.56,.37,0xf193cc,0,0,8);
        orb(x,v+.3,z+.32,.33,.31,.12,0x651647,0,0,6);
      }
    }
    bone("face");
    for(let i=0;i<3;i++){
      const x=s*(4+i*2.7),z=-8+i*2;
      sweep([[x,-15,z,2],[x+s,-10,z-1.6,2.4],[x+s*2,-7,z-2,1.7],
        [x+s*3,-6-i,z-3,.93],[x+s*4,-8-i,z-3,.14]],0x79359c);
    }
  }
  bone("hat");
  // A scalloped leather brim, piped edge and bent velvet crown.
  function brim(r,a){
    return [r*cos(a),-20+(r/21)**2*(-2.6*cos(a)-1.4*cos(3*a)-1.9*sin(a)-7*Math.max(0,cos(a))**10+1.15*sin(5*a+.6)),r*.78*sin(a)];
  }
  grid(48,1,(i,a)=>add(brim(21.4,a),[0,-1.1*i,0]),bronze,1);
  grid(48,6,(i,a)=>brim(4+2.9*i,a),0x38174e);
  grid(48,6,(i,a)=>add(brim(4+2.9*i,a),[0,-1.1,0]),violet);
  const edge=Array.from({length:49},(_,i)=>[...brim(21.4,i*tau/48),.65]);
  sweep(edge,gold,1);
  sweep(curved([[0,-19,0,13,11],[0,-23,0,12,10],[0,-28,0,10,9],[-3,-33,0,8,7.8],
    [-9,-36,0,6,6],[-15,-36,0,4,4],[-20,-33,0,2.5,2.5],[-22,-29,0,1.1,1.1],[-23,-26,0,.1,.1]]),violet,0,28);
  lathe([[-26,11.7,10],[-24,12.6,10.6],[-21,13.4,11.5]],0x321620);
  trim(-25.8,11.85,10.2,.38);trim(-21.4,13.5,11.65,.39);
  for(let i=0;i<15;i++)orb(12.8*cos(i*tau/15),-23,11*sin(i*tau/15),.57,.54,.57,gold,1,0,7);
  sweep(Array.from({length:22},(_,i)=>{
    const a=.19+i/21*4.83;
    return [2.3+4.35*cos(a),-25.8+4.35*sin(a),13.7,.13+1.64*sin(PI*i/21)];
  }),gold,1,12);
  // Stitches, repairs, crown folds and bands at the curled tip.
  for(let i=0;i<36;i++){
    const a=i*tau/36;
    sweep([[...add(brim(20,a),[0,-1.23,0]),.21],[...add(brim(20,a+.07),[0,-1.23,0]),.21]],gold,1,5);
  }
  // Close the rolled edge at the join between crown and leather band.
  lathe([[-26.8,8,7],[-26.4,10.9,9.8],[-26.1,11.65,10.1],[-25.8,11.68,10.2]],plum);
  sweep([[-19.8,-33.5,0,3.2],[-20.8,-32.2,0,3]],bronze,1);
  sweep([[-20.7,-32.2,0,3.12],[-21.2,-31.6,0,3]],gold,1);
  bone("gem");
  for(let i=0;i<3;i++)orb(-21,-29+i,0,.62,.79,.65,bronze,1,0,8);
  sweep([[-21,-31,0,.36],[-21,-26,0,.34]],gold,1);
  sweep([[-21,-27,0,.1],[-21,-23,0,1.9],[-21,-19,0,.05]],0xfa58fe,1,5);
  orb(-21,-27,0,1,.7,1,gold,1);
  for(const s of [-1,1]){
    bone("thigh"+s);
    lathe([[-1,3],[2,4.4],[5,4],[9,3]],ink);
    bone("shin"+s);
    lathe([[-1,3],[1,3.8],[5,3.4],[8,3]],hide);
    orb(0,0,2.1,3.2,3.1,1.55,bronze,1);
    orb(0,0,3,2.7,2.5,.93,plum,1);
    trim(2,4,4,.65);trim(6,3.7,3.7,.45);
    bone("boot"+s);
    lathe([[-3,3.6,3.6],[0,4,4.5,0,.8],[1,4.5,6.6,0,2],[3,4.5,7,0,2]],0x69372b);
    orb(0,1.7,5,4.25,2.2,4.25,hide);
    lathe([[2.6,4.6,7.3,0,2],[3.1,4.8,7.55,0,2],[4.4,4.55,7.35,0,2],[4.5,.1,.1]],ink);
    lathe([[2.45,4.63,7.42,0,2],[2.98,4.81,7.6,0,2]],bronze,1);
    trim(-1,4.13,4.3,.73,ink);
    orb(s*3.5,-1,2.8,1.05,1.35,1.25,gold,1);
    for(let i=0;i<3;i++)sweep([[-2,-1+i*.7,4+i,.3],[0,-.8+i*.5,4.8+i,.32],[2,-1+i*.7,4+i,.3]],bronze,1);
    // Curved toe cap, welt stitching and instep straps.
    for(let i=0;i<2;i++){
      const z=4.2+i*1.65;
      sweep(curved([[-4.22,1.98,z,.31],[-3.4,.2,z,.38],[0,-.7,z,.43],
        [3.4,.2,z,.38],[4.22,1.98,z,.31]]),i?0x35161b:bronze,1,6);
    }
    for(let i=-4;i<=4;i++){
      const a=i*.26;
      orb(4.62*sin(a),2.44,2+7.54*cos(a),.22,.16,.22,gold,1,0,5);
    }
    bone("arm"+s);
    lathe([[-2,.1],[0,4.85],[2,5.2],[5,4],[9,3.4],[11,2.8]],plum,0,.045,24);
    trim(2,5.6,5.6,.64);trim(4,4.85,4.85,.3);
    for(let i=0;i<8;i++){
      const a=i*PI/4;
      orb(4.95*cos(a),3,4.95*sin(a),.53,.54,.53,bronze,1,0,7);
    }
    bone("sleeve"+s);
    lathe([[-2,2],[0,3.8],[3,4.6],[6,5],[9,6.1],[9.4,3],[11,2.6]],violet,0,.075,32);
    trim(8.9,6.45,6.45,.75);trim(7.3,5.95,5.95,.32,bronze);
    for(let i=0;i<8;i++)orb(5*cos(i*PI/4),5.7,5*sin(i*PI/4),.6,.95,.6,gold,1,0,6);
    bone("palm"+s);
    orb(-1,0,0,3.2,3.24,2.15,0x76378a);
    orb(-1.3,0,1.6,2.2,2.5,.85,0x74319d,0);
    orb(-2,0,2.4,.55,.72,.45,gold,1);
    sweep([[-2,-2,0,1.24],[0,-3,.4,1.1],[1.9,-2.5,.8,.82],[2.45,-1.7,1,.4]],skin);
    sweep(curved([[-2.2,-2.14,1.25,.25],[-2.3,-1,2.26,.34],[-2.4,1,2.29,.34],
      [-2.2,2.17,1.21,.23]]),bronze,1);
    for(let j=0;j<4;j++){
      bone("digit"+s+":"+j);
      const y=j*1.48-2.1,d=2.85-j*.23;
      sweep(curved([[0,y,1,.82],[d*.63,y,1.7,.85],[d,y,1.2,.8],
        [d+.41,y,.06,.69],[d,y,-1,.45],[d-.44,y,-1.34,.1]]),skin,0,8);
      orb(d*.62,y,2.25,.62,.56,.45,j===1?gold:0xb768df,1,0,7);
    }
  }
  return {vertices:new Float32Array(vertices),indices:new Uint32Array(indices),joints};
}
