// Chart units, with the same axis-aligned footprint as the cover record.
// The cap, buttresses and root paths share this one broken contour.
const {sin,cos,hypot}=Math;
const rock=21,moss=22,stone=23;
const rim=[[-.78,-.92],[-.26,-1],[.35,-.96],[.79,-.91],
  [.96,-.57],[1,-.12],[.92,.17],[.97,.55],[.73,.91],[.41,.97],
  [.27,.85],[.03,.96],[-.32,1],[-.69,.89],[-.95,.58],[-.91,.31],
  [-1,.09],[-.97,-.48]];
const unit=(x,y,z)=>{const n=hypot(x,y,z)||1;return [x/n,y/n,z/n]};
const interpolate=(a,b,t)=>a.map((v,k)=>v+(b[k]-v)*t);
export function outcrop(quad,x,y,w,d,h){
  const phase=x*.37-y*.19;
  const drift=.08*cos(phase),lean=.1*sin(.6*phase);
  const peak=[x+w*drift*.5,y+d*lean*.5,h];
  const sections=rim.map(([u,v],i)=>{
    const r=sin(2.4*i+phase),f=cos(1.7*i-phase);
    const cut=.5+.5*cos(i*1.01+phase);
    const ledge=.5+.5*sin(i*1.37-phase);
    const point=(level,span,rake)=>[
      x+.5*w*(u*span+drift*level+.025*r*rake),
      y+.5*d*(v*span+lean*level+.042*f*rake),
      h*(level*(.96+.044*f-.026*r))];
    return [point(-1/h,1,0),point(.13+.32*ledge,.958+.027*f,.82),
      point(.55+.16*ledge,.94-.15*cut,1),point(.64+.26*ledge,.78-.09*cut,.82),
      point(.97+.046*f,.59+.12*ledge,.68),point(1+.021*r,.33,.23),peak];
  });
  for(let i=0;i<sections.length;i++){
    const a=sections[i],b=sections[(i+1)%sections.length];
    const flank=[0x495358,0x596364,0x485153,0x535b5c,0x4b5656][i%5];
    const tones=[0x3e4748,flank,flank+0x090806,0x748079,0x656e63,0x626959];
    const nz=[.05,.11,.24,.31,.77,1.3,1];
    for(let k=0;k<6;k++){
      const normal=(level,t)=>{
        if(level===6)return [0,0,1];
        const [u,v]=interpolate(a[level],b[level],t);
        const dx=(b[level][1]-a[level][1])/d,dy=(a[level][0]-b[level][0])/w;
        const len=hypot(dx,dy)||1;
        const slope=k===2?.32:k===3?-.08:0;
        return unit((u-x)/w+.5*dx/len,(v-y)/d+.5*dy/len,nz[level]+slope);
      };
      quad(a[k],b[k],b[k+1],a[k+1],tones[k],k>3?moss:rock,null,
        [normal(k,0),normal(k,1),normal(k+1,1),normal(k+1,0)]);
    }
  }
  // Sample an edge at each course so an exposed root can turn down
  // a particular seam, even on the long narrow outcrops.
  const surface=(i,k)=>{
    const j=Math.floor(i),n=sections.length;
    return interpolate(sections[j%n][k],sections[(j+1)%n][k],i-j);
  };
  return {peak,surface,sections};
}

// Where a curtain wall ends against live rock, carry a sloped course
// up the face of the end pier. The outside edge stays inside the footing.
export function abutment(quad,pt,sign,length,depth){
  const at=(u,v,h)=>[...pt(sign*(length/2-u),depth*v),h];
  const profile=[[0,21],[4,24],[7,17],[12,14],[14,7],[20,5],[23,.45]];
  const course=profile.map(([u,h])=>{
    const lip=.49+.037*cos(u);
    return [at(u,.50,-.6),at(u,lip,h*.78),at(u,.46,h),at(u,.31,h+.71)];
  });
  for(let i=1;i<course.length;i++)for(let j=0;j<3;j++){
    const [a,b]=sign>0?[course[i],course[i-1]]:[course[i-1],course[i]];
    quad(b[j],a[j],a[j+1],b[j+1],j===0?0x495256:0x758277,j===2?moss:rock);
  }
}

// A bonded run of ashlar. A broken corner continues down the side
// faces and the worn rim catches a narrow strip of lantern light.
export function ashlar(quad,x,y,z,w,d,h,tone,vertical){
  const seed=x*.16-y*.31+z*.52;
  const cut=Math.min(w*.16,d*.19,1.45);
  const ring=(dz,inset)=>{
    const a=w*.5-inset,b=d*.5-inset;
    return [[-a+cut,-b],[a-cut,-b],[a,-b+cut],[a,b-cut],
      [a-cut,b],[-a+cut,b],[-a,b-cut],[-a,-b+cut]].map(([u,v],i)=>{
      const r=sin(seed+i*2.7),t=cos(seed-i*3.8);
      u-=Math.sign(u)*.22*(1+r);v-=Math.sign(v)*.23*(1+t);
      const lift=z+dz+(dz>0?.16*r:0);
      return vertical?[x-v,y+u,lift]:[x+u,y+v,lift];
    });
  };
  const foot=ring(0,0),lip=ring(h-.55,0),cap=ring(h,.51);
  for(let i=0;i<8;i++){
    const j=(i+1)%8;
    quad(foot[i],foot[j],lip[j],lip[i],tone,stone);
    quad(lip[i],lip[j],cap[j],cap[i],tone+0x12130f,stone);
    if(i>0&&i<7)quad(cap[0],cap[i],cap[j],cap[j],tone,stone);
  }
}
