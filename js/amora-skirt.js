// Open-front overskirt. The centre, turned-back edges and hem are traced
// in pixels on the supplied 1243 x 1266 fabric reference. UVs stay on the
// cloth even around the scallops, so the background never needs alpha.
const rows=16,half=32,cols=2*half+1;
const clamp=x=>Math.max(0,Math.min(1,x));
const ease=x=>clamp(x)**2*(3-2*clamp(x));
const mix=(x,y,t)=>x+(y-x)*t;

// y, centre, half width, inset gold piping
const sections=[
  [80,617,142,114],[130,617,170,134],[210,617,207,172],[310,617,236,232],
  [365,617,252,232],[465,616,283,208],[565,610,324,180],[640,608,368,201],
  [705,606,411,266],[780,605,458,362],[820,605,484,374],[888,610,521,307],
  [940,613,549,316],[1090,610,549,316]
];
// Endpoints along the lower edge of the main panel and each side flounce.
const hem=[
  [0,1014],[21,1014],[43,1012],[63,1009],[82,1006],[99,1004],[114,1004],[125,1011],
  [132,1043],[140,1051],[161,1053],[183,1053],[206,1052],[223,1053],[243,1054],[256,1060],
  [266,1046],[276,1012],[288,963],[302,920],[315,901],[326,911],[341,918],[357,920],
  [374,921],[395,923],[419,923],[443,926],[469,927],[492,927],[514,929],[533,934],[544,940]
];

function pattern(j,t){
  const k=Math.abs(j),[xEnd,yEnd]=hem[k],y=mix(85,yEnd,t);
  const i=sections.findIndex(s=>s[0]>=y);
  const a=sections[i-1],b=sections[i],s=(y-a[0])/(b[0]-a[0]);
  const centre=mix(a[1],b[1],s),w=mix(a[2],b[2],s),gold=mix(a[3],b[3],s);
  const broad=k<20?gold*k/20:mix(gold,w,(k-20)/12);
  const x=mix(mix(w*k/half,broad,.84),xEnd,ease((y-795)/(yEnd-795)));
  return [(centre+Math.sign(j)*x)/1243,y/1266];
}

export function skirtMesh(anchors){
  const vertices=new Float32Array(cols*(rows+1)*8),indices=new Uint16Array(rows*(cols-1)*6);
  const [hx,hy,hz]=anchors.Hips;
  const bones=Object.keys(anchors);
  const feet=["Left","Right"].map((side,i)=>({
    joint:16*bones.indexOf(side+"Foot"),x:i?-.11:.11,
    knee:16*bones.indexOf(side+"Leg"),point:anchors[side+"Leg"]
  }));
  const cut=[],lines=[];
  let at=0;
  for(let j=-half;j<=half;j++){
    const u=j/half,k=Math.abs(j),r=Math.abs(u),angle=u*1.52;
    const pleat=.022*Math.cos(17*u)+.014*Math.cos(33*u)+.023*Math.cos(8*u);
    const curl=Math.exp(-((k-20)**2)/6);
    cut.push({u,r,side:Math.sin(angle),back:Math.cos(angle),pleat,curl,
      length:.99+(hem[k][1]-1014)*.00069-.056*curl});
  }
  for(let i=0;i<=rows;i++){
    const t=i/rows;
    lines.push({t,flare:ease(t/.31),loose:ease(t/.55),wind:t*t});
    for(let j=0;j<cols;j++){
      const n=i*cols+j;
      vertices.set(pattern(j-half,t),n*8+6);
      if(!i||!j)continue;
      indices.set([n-cols-1,n-cols,n,n-cols-1,n,n-1],at);
      at+=6;
    }
  }

  // Follow the pelvis at the waistband. The outer folds shed its pitch
  // and twist progressively and trail the filtered direction of travel.
  function drape(f,pose,time,a,tuck){
    const gait=f.gait||0,sprint=ease(((f.stepSpeed||0)-355)/172);
    const run=gait*mix(.32,1,f.runWeight||0),stride=f.stride||0;
    const crosswind=Math.sin(a)*(f.trailX||0)-Math.cos(a)*(f.trailY||0);
    const sway=-.08*crosswind+.05*(f.turnLean||0);
    const height=pose[2]*hx+pose[6]*hy+pose[10]*hz+pose[14];
    const yaw=Math.atan2(pose[1],pose[0])*.34;
    const c=Math.cos(yaw),s=Math.sin(yaw),lift=run*(.295+.045*sprint);
    // The heel briefly comes up to belt height during Running. Use its
    // animated sole and shin to lift only the section above the bent leg.
    // Sample both legs continuously. Switching to whichever heel was
    // higher caused a discontinuity at the middle of every stride.
    let stretch=0;
    for(const foot of feet){
      const {joint:k,x,knee:h,point:[px,py,pz]}=foot;
      foot.xHeel=pose[k]*x+pose[k+4]*.02-pose[k+8]*.95+pose[k+12];
      foot.yHeel=pose[k+1]*x+pose[k+5]*.02-pose[k+9]*.95+pose[k+13];
      foot.zHeel=pose[k+2]*x+pose[k+6]*.02-pose[k+10]*.95+pose[k+14];
      foot.xKnee=pose[h]*px+pose[h+4]*py+pose[h+8]*pz+pose[h+12];
      foot.yKnee=pose[h+1]*px+pose[h+5]*py+pose[h+9]*pz+pose[h+13];
      foot.zKnee=pose[h+2]*px+pose[h+6]*py+pose[h+10]*pz+pose[h+14];
      stretch=Math.max(stretch,ease((foot.yHeel-.53)/.29));
    }
    let at=0;
    for(const {t,flare,loose,wind} of lines){
      const swing=Math.sin(stride-t*2.7)*run;
      const breeze=Math.sin(time*2.56-t*4.4);
      const width=(.175+.079*flare+.19*t+.074*wind)*(1-.32*tuck*loose-.105*run*wind);
      const release=mix(loose,ease(t/.22),run)*(1-tuck);
      const support=run*(1-tuck)*ease(t/.16);
      const flutter=(.011+.011*run)*wind;
      for(const {u,r,side,back,pleat,curl,length} of cut){
        const fold=(.09+.91*t)*pleat;
        const roll=curl*.057*loose;
        const x=side*(width+fold)+(sway+.024*breeze+.03*swing)*wind;
        const y=.161*back+.012+(.056+.055*back)*flare+.175*t*back+fold+roll;
        const z=.078-.024*r-t*(length-.49*tuck)+.6*fold;
        const px=x+hx,py=y+hy,pz=z+hz;
        const dx=pose[0]*px+pose[4]*py+pose[8]*pz+pose[12];
        const dy=pose[1]*px+pose[5]*py+pose[9]*pz+pose[13];
        const dz=pose[2]*px+pose[6]*py+pose[10]*pz+pose[14];
        // Keep the train close to the thighs. Only the raised heel needs room.
        const trail=y+run*(.19+.04*sprint+.135*back*stretch+.055*(1-t))*t+flutter*(breeze+u*swing);
        const drop=z+height+lift*t+flutter*(breeze-u*swing)+run*(.024*back-.08*r*r*t);
        const clothX=mix(dx,c*x-s*trail,release),clothY=mix(dy,s*x+c*trail,release);
        const clothZ=mix(dz,drop,release);
        let clearance=clothZ;
        if(support)for(const leg of feet){
          const overHeel=leg.zHeel+.059-4.1*(clothY-leg.yHeel)**2-1.32*(clothX-leg.xHeel)**2;
          const overShin=leg.zKnee+.142-1.52*(clothY-leg.yKnee)**2-1.32*(clothX-leg.xKnee)**2;
          clearance=Math.max(clearance,overHeel,overShin);
        }
        vertices[at]=clothX;
        vertices[at+1]=clothY;
        vertices[at+2]=Math.max(-.936,mix(clothZ,clearance,support));
        at+=8;
      }
    }
    // Neighbouring rows share one normal across each moving fold.
    const v=vertices,row=cols*8;
    for(let i=0;i<v.length;i+=8){
      const l=i%row?i-8:i,r=(i+8)%row?i+8:i;
      const h=i>=row?i-row:i,b=i+row<v.length?i+row:i;
      const x=v[r]-v[l],y=v[r+1]-v[l+1],z=v[r+2]-v[l+2];
      const X=v[b]-v[h],Y=v[b+1]-v[h+1],Z=v[b+2]-v[h+2];
      v[i+3]=y*Z-z*Y;v[i+4]=z*X-x*Z;v[i+5]=x*Y-y*X;
    }
  }
  return {vertices,indices,drape};
}

export function amoraSkirt(gl,texture,anchors){
  const {vertices,indices,drape}=skirtMesh(anchors);
  const vao=gl.createVertexArray();gl.bindVertexArray(vao);
  const buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
  gl.bufferData(gl.ARRAY_BUFFER,vertices.byteLength,gl.DYNAMIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STATIC_DRAW);
  for(const [i,n,offset] of [[0,3,0],[1,3,12],[2,2,24]]){
    gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,n,gl.FLOAT,false,32,offset);
  }
  function skirt(f,motion,t,a){
    drape(f,motion.pose,t,a,motion.tuck);
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
    gl.bufferSubData(gl.ARRAY_BUFFER,0,vertices);
  }
  return {vao,skirt,textures:[texture],count:indices.length,indexType:gl.UNSIGNED_SHORT};
}

// The original gold thread has a warm highlight on both sides. Retain the
// darker lining on the inside and let deck lights pick up the folded edge.
export const skirtSurface=`
  if(storm.y==11.){
    float gold=smoothstep(-.075,.165,base.r-base.b);
    rm=mix(vec2(.84,.02),vec2(.36,.79),gold);
    float sheen=pow(max(0.,dot(N,normalize(vec3(-.25,.56,1.)))),12.);
    lit=base*vec3(1.04,.94,1.11)*(.84+.42*smoothstep(-.6,.8,key));
    lit=mix(lit,base*vec3(1.27,1.18,.98)+vec3(.29,.2,.09)*sheen,gold);
    lit+=vec3(.095,.035,.15)*rim*(1.-gold);
    lit*=gl_FrontFacing?1.:.79;
  }
`;
