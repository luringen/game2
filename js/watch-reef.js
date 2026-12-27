// Windward headlands around the four watches. All units are in chart
// space and generated once by the forest worker. No physics surfaces.
const {sin,cos,PI}=Math,tau=PI*2;
const reef=14,bark=10,needle=11,bud=12;
export function watchReef({quad,tube,crystals,moving,waterlines}){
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

  // Fold each pinna on either side of the fern spine to pick up lantern light.
  function fern(x,y,z,k,phase){
    for(let i=0;i<8;i++){
      const a=phase+i*2.4,r=k*(8+3*cos(i*2.1)),h=k*(6+4*sin(4*i));
      const p=(t,u,fold=0)=>[x+cos(a)*r*t-sin(a)*u,y+sin(a)*r*t+cos(a)*u,z+h*t*(2.44-1.82*t)+fold];
      for(let j=0;j<6;j++){
        const t=j/6,b=(j+1)/6;
        const w=k*(.27+1.24*sin(b*PI));
        for(const s of [-1,1]){
          const l=p(t,0,.37*k),tip=p(b+.13,w*s,.04*k);
          const fold=p(t+.133,.52*w*s,.38*k);
          quad(l,p(b+.04,.07*s),tip,fold,j>3?0xacbf49:0x718c29,needle);
          quad(l,fold,tip,p(t+.09,w*s*.84),s>0?0x709a27:0x457727,needle);
        }
      }
    }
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

  // Swept maritime pine. All ridges share rings, including the root flare
  // where it turns down into the seams between neighbouring boulders.
  function branchBuilder(p,side){
    const barkTones=[0x755a41,0x594636,0x917455,0x654b36,0x473527,0x775940];
    const unit=v=>{
      const len=Math.hypot(...v)||1;
      return v.map(q=>q/len);
    };
    const cross=([u,v,w],[l,m,h])=>[v*h-w*m,w*l-u*h,u*m-v*l];
    return function wood(spine,radii,n=7){
      // Round the bends of the exposed roots and bole while leaving
      // branch attachments at the authored junctions.
      if(n>=7){
        const path=spine,widths=radii;
        const smooth=(i,f)=>i===0||i===path.length-1?f(i):
          (f(i-1)+6*f(i)+f(i+1))/8;
        spine=[];radii=[];
        for(let i=0;i<path.length;i++){
          if(i){
            spine.push(path[i].map((v,k)=>(v+path[i-1][k])*.5));
            radii.push((widths[i]+widths[i-1])*.5);
          }
          spine.push(path[i].map((_,k)=>smooth(i,j=>path[j][k])));
          radii.push(smooth(i,j=>widths[j]));
        }
      }
      let prev,prevN;
      let across=[0,1,0];
      for(let j=0;j<spine.length;j++){
        const a=spine[Math.max(0,j-1)],b=spine[Math.min(spine.length-1,j+1)];
        // Transport the last section's axes through the bends. Recomputing
        // yaw at every bend made the bark fold back over itself.
        const dir=unit(b.map((v,i)=>v-a[i]));
        if(Math.abs(dir.reduce((sum,v,i)=>sum+v*across[i],0))>.997)across=[0,0,1];
        const along=unit(cross(across,dir));
        across=cross(dir,along);
        const ns=Array.from({length:n},(_,i)=>{
          const phi=tau*i/n+.076*j;
          return along.map((v,k)=>(cos(phi)*v+sin(phi)*across[k])*(k?1:side));
        });
        const center=p(...spine[j]);
        const ring=ns.map((normal,i)=>{
          const radius=radii[j]*(i%2?.88:1.05);
          return center.map((v,k)=>v+normal[k]*radius);
        });
        if(prev)for(let i=0;i<n;i++){
          const k=(i+1)%n,top=j/(spine.length-1),lo=(j-1)/(spine.length-1);
          quad(prev[i],prev[k],ring[k],ring[i],barkTones[i%6],bark,
            [[i/n,lo],[(i+1)/n,lo],[(i+1)/n,top],[i/n,top]],
            [prevN[i],prevN[k],ns[k],ns[i]]);
        }
        prev=ring;prevN=ns;
      }
    }
  }
  function pine(x,y,z,side){
    const p=(u,v,h)=>[x+u*side,y+v,z+h];
    const wood=branchBuilder(p,side);
    for(const [u,v,h] of [[-12,16,-9],[6,14,-12],[24,-7,-12],[-19,7,-9],[-4,-13,-6]]){
      wood([[3,0,9],[.25*u,.19*v,3],[.49*u,.53*v,.5],[.79*u,.7*v,-1.7],[u,v,h]],
        [3.8,3.45,2.1,1.42,.24],8);
    }
    // This buttress forks around the exposed shoulder. The finer ends
    // disappear into the joint instead of stopping on the vertical face.
    wood([[3,0,8],[5,1,3],[8,3,1],[12,4,.3],[14,4,-3],[14,3,-9],[13,1,-17]],
      [3.9,3.6,2.78,2.15,1.82,1.19,.25],9);
    wood([[8,3,1],[9,6,.22],[11,8,-2],[10,9,-7],[8,7,-15]],[1.81,1.77,1.27,.94,.13],8);
    fern(...p(12,5,-2.81),.61,x);
    const trunk=[[0,0,-3],[3,0,4],[-1,0,9],[-8,-1,13],[-12,-2,17],
      [-11,-3,21],[-7,-4,25],[-1,-4,28],[-7,-5,33],[-15,-4,36],[-19,-4,40]];
    // All the forks and sprays bend with the same world-space wind field.
    moving(-z-1);
    wood(trunk,[6.7,5.75,4.96,4.5,4.08,3.54,3.02,2.4,1.81,1.28,.6],14);
    // Each limb carries small clusters of folded needle fans. Their ribs
    // and fine, uneven tips are resolved in the material at gameplay scale.
    function spray(u,v,h,r){
      const phase=x*.37+u;
      for(let j=0;j<13;j++){
        const a=j*2.4+phase,f=j<8?.81:.39;
        const l=u+r*cos(a)*f,m=v+r*sin(a)*.37*f;
        const base=h+1.12-2.21*f*f+.44*cos(j*71);
        const hue=[0x919c42,0x758135,0x9ca74b,0x8a9238][j%4];
        for(let i=-1;i<=1;i++){
          const ang=i*.74+cos(a)*.43;
          const len=r*(.48+.071*sin(23*j+i));
          const pt=(t,w,d)=>p(l+len*1.25*(t*sin(ang)+w*cos(ang)),m+d+.51*w,base+.86*len*(t*cos(ang)-w*sin(ang)));
          const foot=pt(-.32,0,-.7),rib=pt(.89,0,-.6);
          const tone=hue+(j<8?-0x161b06:0x15120a);
          for(const s of [-1,1]){
            quad(foot,pt(.01,.46*s,.38),pt(.64,.62*s,.01),rib,tone,8,
              [[0,0],[s,.07],[s,1],[0,1]]);
          }
        }
      }
    }
    // A long low branch into the wind, shorter stepped forks above it.
    const bough=(j,path,r)=>{
      wood([trunk[j],...path],[1.63,1.28,.94,.61,.21],7);
      spray(...path.at(-1),r);
    };
    bough(5,[[-4,-3,21],[4,-3,20],[11,-3,22],[16,-4,24]],8.1);
    bough(6,[[3,1,17],[12,1,20],[20,1,14],[30,1,16]],7.3);
    bough(6,[[-11,-3,22],[-17,-4,24],[-20,-5,27],[-23,-5,29]],6.5);
    bough(7,[[5,-6,30],[9,-6,29],[15,-7,29],[20,-7,31]],7.3);
    bough(8,[[-5,1,33],[-1,2,34],[1,2,37],[5,1,38]],6.6);
    bough(9,[[-18,1,32],[-22,0,35],[-26,1,36],[-28,1,37]],6.3);
    spray(-19,-4,41,8.6);
    spray(-8,-4,36,6.1);
    spray(20,1,17,5.3);
    spray(24,-2,25,7.8);
    spray(-5,-6,39,7.4);
    moving(0);
  }
  function breakwater(x,y,sx,sy){
    const rim=Array.from({length:7},(_,i)=>[cos(i*tau/7),sin(i*tau/7)]);
    for(const [u,v,w,d,h] of [[-68,8,27,15,12],[-42,9,36,19,14],[-57,10,26,18,12],[29,7,23,16,9],
        [42,4,21,18,9],[-58,17,29,15,12],[-35,16,23,14,12],[94,-16,28,21,9],[81,-10,24,19,11]]){
      ledge(x-u*sx,y+v*sy,w,d,-1,h,rim,.15,.12*sx,0x465269,0x7f887c);
    }
    fern(x+52*sx,y+sy*7,15,.84,x);
  }
  return {ledge,fern,bloom,pine,breakwater,branchBuilder};
}
