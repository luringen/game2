// Raised work on the ship and gates. A course is swept along a spline
// on the face of the timber. Its bevels, recess and lip catch real light.
const gilt=13,iron=18,ropeKind=5;
const {sin,cos,hypot,PI}=Math;
const gold=0xc28b41,bronze=0x875326,ink=0x281a14;

export function carving({quad,tube}){
  // The seam follows the length of the rope. Its twist belongs in the
  // material, so a long line only needs enough sections to describe sag.
  function hawser(a,b,sag,r,tint=0xb0814c){
    const [dx,dy,dz]=b.map((v,i)=>v-a[i]);
    const length=hypot(dx,dy,dz),horizontal=hypot(dx,dy)||1;
    const steps=Math.max(2,Math.ceil(3*Math.sqrt(sag))),n=r>.7?7:4;
    const l=dx/horizontal,m=dy/horizontal;
    let last;
    for(let i=0;i<=steps;i++){
      const t=i/steps,z=dz-(1-2*t)*sag*4;
      const len=hypot(horizontal,z),up=horizontal/len,over=z/len;
      const ring=Array.from({length:n},(_,j)=>{
        const u=r*cos(2*PI*j/n),v=r*sin(2*PI*j/n);
        return [a[0]+t*dx-m*u-l*over*v,a[1]+t*dy+l*u-m*over*v,a[2]+t*dz-4*sag*t*(1-t)+up*v];
      });
      if(last)for(let j=0;j<n;j++){
        const k=(j+1)%n,f=length/(steps*r*2.7),v=(i-1)*f;
        quad(last[j],last[k],ring[k],ring[j],tint,ropeKind,
          [[v,j/n],[v,(j+1)/n],[v+f,(j+1)/n],[v+f,j/n]]);
      }
      last=ring;
    }
  }

  function scroll(place,path,paint=gold,samples=3){
    const at=i=>path[Math.max(0,Math.min(path.length-1,i))];
    const points=[];
    for(let i=0;i<path.length-1;i++){
      const a=at(i-1),b=at(i),c=at(i+1),d=at(i+2);
      for(let j=0;j<samples;j++){
        const t=j/samples;
        points.push(b.map((v,k)=>v+.5*t*(c[k]-a[k]+t*(2*a[k]-5*v+4*c[k]-d[k]+
          t*(3*v-3*c[k]+d[k]-a[k])))));
      }
    }
    points.push(path.at(-1));
    const bands=[[-1.18,-.04],[-.92,.17],[-.54,.66],[.57,.79],[.99,.18]];
    const shades=[ink,bronze,paint,0xf5c267];
    let last;
    for(let i=0;i<points.length;i++){
      const [x,z,r]=points[i],a=points[Math.max(0,i-1)],b=points[Math.min(i+1,points.length-1)];
      const dx=b[0]-a[0],dz=b[1]-a[1],len=hypot(dx,dz)||1;
      const ring=bands.map(([w,h])=>place(x-dz*w*r/len,z+dx*w*r/len,.16+h*r));
      if(last)for(let j=0;j<shades.length;j++)quad(last[j],ring[j],ring[j+1],last[j+1],shades[j],gilt);
      last=ring;
    }
  }

  function crest(x,y,z,k,wide=false){
    const p=(u,v,d)=>[x+u*k,y+d*k,z+v*k];
    const arm=[[[.52,.04,.32],[1.63,.65,.31],[2.43,1.52,.33],[3.57,1.46,.29],
      [3.68,.7,.25],[3.16,.5,.16],[3.01,.92,.035]],
      [[.66,.08,.36],[1.8,-.52,.37],[3.25,-.28,.34],[5.3,.99,.32],
       [6.9,.95,.32],[7.54,.02,.29],[7.26,-.77,.25],[6.62,-.76,.18],[6.5,-.4,.11],[6.72,-.25,.04]],
      [[.38,-.16,.29],[1.05,-1.62,.29],[2.05,-2.14,.28],[2.78,-1.7,.22],[2.48,-1.29,.12],[2.28,-1.44,.04]],
      [[.12,-.12,.21],[.5,-1.57,.23],[.55,-2.54,.18],[.16,-3.04,.08],[.06,-2.9,.02]]];
    for(const s of [-1,1]){
      const place=(u,v,d)=>p(s*u,v,d);
      for(const path of arm)scroll(place,path,gold,wide&&path.length>6?4:2);
      if(wide)scroll(place,[[3.64,-.2,.19],[5.79,-1.06,.23],[7.27,-1.42,.2],[8.46,-1.33,.16],[8.6,-.91,.1],[8.27,-.88,.03]]);
    }
    // A fluted mantle with a recessed pair of dark almond-shaped eyes.
    let prev,normals;
    for(const [h,r,d] of [[-.31,.46,.49],[.74,1.25,1.24],[1.71,1.33,1.21],[2.45,.9,.85],[2.76,.04,.15]]){
      const ring=Array.from({length:17},(_,i)=>p(r*cos(i*PI/16),h,.11+d*sin(i*PI/16)));
      const ns=ring.map((_,i)=>[r*cos(i*PI/16),d*sin(i*PI/16),(h-1.37)*.87]);
      if(prev)for(let i=0;i<16;i++)
        quad(prev[i],prev[i+1],ring[i+1],ring[i],i%3?gold:0xb67e39,gilt,null,
          [normals[i],normals[i+1],ns[i+1],ns[i]]);
      prev=ring;normals=ns;
    }
    for(const s of [-1,1]){
      const face=(u,v,d)=>p(s*u,v+1.49,d+1.32-.42*(u-.5));
      scroll(face,[[.12,.43,.105],[.56,.94,.13],[1.05,1.19,.03]],gold,3);
      scroll(face,[[.22,-.03,.095],[.69,-.07,.105],[1.02,.35,.06]],gold,3);
      if(wide)scroll(face,[[.0,.6,.035],[.16,.94,.062],[.54,1.07,.016]],gold,3);
      quad(face(.18,.15,.22),face(.51,.58,.21),face(.97,.66,.21),face(.7,.12,.22),ink,iron);
      tube(face(.59,.36,.23),face(.59,.36,.29),.146,.102,0xffde81,gilt,5);
    }
  }

  function eye(x,y,z,r){
    const at=(i,t,d)=>[x+r*t*cos(i*PI/10),y+r*d,z+r*t*sin(i*PI/10)];
    const rings=[[1.13,0],[1,.32],[.78,.53],[.68,.46],[.55,.14]];
    for(let i=0;i<20;i++){
      for(let k=0;k<4;k++){
        const a=rings[k],b=rings[k+1];
        quad(at(i,...a),at(i+1,...a),at(i+1,...b),at(i,...b),[ink,0x925d31,gold,0x55391c][k],gilt);
      }
      const c=at(i,.84,.48);
      if(i%4===0)tube(c,[c[0],c[1]+.3,c[2]],.34,.19,0xf5c776,gilt,5);
    }
    tube([x,y-.65,z],[x,y+r*.13,z],r*.73,r*.62,0x130f10,iron,14);
  }

  function anchor(x,y,z){
    eye(x,y,z,4.14);
    const p=(u,h,d=0)=>[x+u-h*.19,y+1.42+d,z+h*1.14+.19*u];
    const steel=0x95816e;
    tube(p(0,-.2),p(0,-23),1.02,1.28,steel,iron,8);
    tube(p(-.69,-.2,.83),p(-.89,-22.6,.98),.16,.23,0xccab82,gilt,5);
    tube(p(-6,-10),p(6,-10),.66,.68,0x967144,gilt,7);
    for(const h of [-6.6,-7.7,-8.8])tube(p(0,h),p(0,h-.84),1.55,1.57,0xb58850,gilt,7,false);
    for(const s of [-1,1]){
      const path=[[0,-23,1.35],[2.4,-22.3,1.16],[5,-20.4,1.03],[7,-17.8,.89],[8,-15.7,.53]];
      for(let i=1;i<path.length;i++){
        const [u,h,r]=path[i],[a,b,c]=path[i-1];
        tube(p(a*s,b),p(u*s,h),c,r,steel,iron,7,false);
        tube(p(a*s,b+c*.83,.32),p(u*s,h+r*.83,.32),.2,.16,0xc0ad8e,gilt,4,false);
      }
      const tip=p(9*s,-12.3),keel=p(7*s,-18,1.2);
      for(const j of [4.5,9.3])quad(keel,p(j*s,-17.9),tip,tip,j<5?0x524b46:0xa5967e,iron);
      tube(p(9.3*s,-17.9),tip,.19,.05,0xc7ab75,gilt,4,false);
    }
  }
  return {crest,scroll,eye,anchor,hawser};
}
