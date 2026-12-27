// Windward headlands around the four watches. All units are in chart
// space and generated once by the forest worker. No physics surfaces.
const {sin,cos,PI}=Math,tau=PI*2;
const reef=14,bud=12;
export function watchReef({quad,tube,crystals,waterlines,fern,footprints}){
  // Round the original footprint, then offset the upper strata, cutting a
  // few longer shelves instead of stacking identical concentric bevels.
  function ledge(x,y,w,d,z,h,rim,tilt,shift,face,cap){
    const step=w<23?1:2,n=rim.length*step;
    const rings=[[],[],[],[],[]],origin=x*.37+y*.09;
    for(let i=0;i<n;i++){
      const j=Math.floor(i/step),a=rim[j],b=rim[(j+1)%rim.length],c=rim[(j+rim.length-1)%rim.length];
      const ang=i*tau/n,t=i/step-j;
      const bend=k=>t?(a[k]+b[k])*.5:.75*a[k]+.125*(b[k]+c[k]);
      const flute=sin(3*ang+origin)*.095+.069*cos(5*ang-y);
      const u=bend(0),v=bend(1),slant=.12*cos(ang+origin)+.055*sin(ang*3.+x);
      function add(k,r,f,lift){
        const scale=r+flute*(1-.39*f);
        rings[k].push([x+w*.5*(u*scale+shift*f+.059*sin(2*ang+origin)*f),
          y+d*.5*(v*scale+tilt*f+.072*cos(3*ang+y)*f),
          z+h*(f+slant*f+lift*flute)]);
      }
      add(0,1.075,0,0);add(1,1.023,.25,.37);
      add(2,.94,.71,-.94);add(3,.76,.98,.58);add(4,.39,1.04,.22);
    }
    const peak=[x+w*shift*.49,y+d*tilt*.49,z+h*1.09];
    // Waterline of each segment including low rocks partly below sea level.
    waterlines.push(rings[0].map((p,i)=>{
      const q=rings.find(r=>r[i][2]>0)?.[i]||peak;
      const t=Math.min(1,-z/Math.max(.001,q[2]-z));
      return [p[0]+t*(q[0]-p[0]),p[1]+t*(q[1]-p[1])];
    }));
    footprints?.shore(waterlines.at(-1),h);
    const uv=[0,.21,.56,.84,1].map(f=>[f,Math.min(1,h/10)]);
    const stone=((cap&0xfefefe)+(face&0xfefefe))>>1;
    for(let i=0;i<n;i++){
      const j=(i+1)%n;
      const normal=(k,s,nz)=>{
        const a=rings[k][i],b=rings[k][j];
        const nx=(a[0]*(1-s)+b[0]*s-x)/w,ny=(a[1]*(1-s)+b[1]*s-y)/d;
        const len=Math.hypot(nx,ny,nz);
        return [nx/len,ny/len,nz/len];
      };
      for(let k=0;k<4;k++){
        const a=rings[k],b=rings[k+1],f=k<2?.41:.34;
        const bottom=[.08,.14,.31,.88][k],top=[.14,.2,.53,1.08][k];
        quad(a[i],a[j],b[j],b[i],stone,reef,[uv[k],uv[k],uv[k+1],uv[k+1]],
          [normal(k,f,bottom),normal(k,1-f,bottom),normal(k+1,1-f,top),normal(k+1,f,top)]);
      }
      quad(rings[4][i],rings[4][j],peak,peak,stone,reef,[uv[4],uv[4],uv[4],uv[4]]);
    }
    return peak;
  }

  function bloom(x,y,z,k){
    for(let i=0;i<6;i++){
      const a=i*2.4+y,r=k*(i===0?0:3.3),t=k*(i===0?7:4+1.3*sin(i*1.7));
      const stem=[x+r*cos(a),y+r*sin(a),z+t*.65];
      tube([x,y,z-.3],stem,.16*k,.94*k,0x075853,bud,5,false);
      tube(stem,[stem[0]+.4*r*cos(a),stem[1]+.4*r*sin(a),z+t],1.19*k,.09,0x61ffdc,bud,5,false);
    }
    crystals.push([x,y,z+k*3,11*k]);
  }

  function breakwater(x,y,sx,sy){
    const rim=Array.from({length:7},(_,i)=>[cos(i*tau/7),sin(i*tau/7)]);
    for(const [u,v,w,d,h] of [[-68,8,27,15,12],[-42,9,36,19,14],[-57,10,26,18,12],[29,7,23,16,9],
        [42,4,21,18,9],[-58,17,29,15,12],[-35,16,23,14,12],[94,-16,28,21,9],[81,-10,24,19,11]]){
      // Keep the near breakwater clear of the two outer lamp piles.
      const flank=sy>0&&Math.abs(u)<43;
      const offset=flank?Math.sign(u)*Math.max(37+w*.42,Math.abs(u)):u;
      ledge(x-offset*sx,y+v*sy,w,d,-1,h,rim,.15,.12*sx,0x465269,0x7f887c);
    }
    fern(x+52*sx,y+sy*7,15,.84,x);
  }
  return {ledge,bloom,breakwater};
}
