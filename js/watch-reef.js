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
      const flute=sin(3*ang+origin)*.08+.053*cos(5*ang-y);
      const u=bend(0),v=bend(1),slant=.12*cos(ang+origin)+.055*sin(ang*3.+x);
      function add(k,r,f,lift){
        const scale=r+flute*(1-.39*f);
        rings[k].push([x+w*.5*(u*scale+shift*f+.059*sin(2*ang+origin)*f),
          y+d*.5*(v*scale+tilt*f+.072*cos(3*ang+y)*f),
          z+h*(f+slant*f+lift*flute)]);
      }
      add(0,1.095,0,0);add(1,1.035,.25,.37);
      add(2,.94,.67,-.94);add(3,.74,.96,.58);add(4,.41,1.06,.22);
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
      const normal=(k,s)=>{
        const a=rings[k][i],b=rings[k][j];
        const nx=(a[0]*(1-s)+b[0]*s-x)/w,ny=(a[1]*(1-s)+b[1]*s-y)/d;
        const nz=[.11,.16,.29,.62,1.12][k],len=Math.hypot(nx,ny,nz);
        return [nx/len,ny/len,nz/len];
      };
      for(let k=0;k<4;k++){
        const a=rings[k],b=rings[k+1],f=k<2?.22:.1;
        quad(a[i],a[j],b[j],b[i],stone,reef,[uv[k],uv[k],uv[k+1],uv[k+1]],
          [normal(k,f),normal(k,1-f),normal(k+1,1-f),normal(k+1,f)]);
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
  function pine(x,y,z,side){
    const p=(u,v,h)=>[x+u*side,y+v,z+h];
    const barkTones=[0x836043,0x59422e,0x93724d,0x6a4830,0x493423,0x775538];
    function wood(spine,radii,n=7){
      // Round the bends of the exposed roots and bole while leaving
      // branch attachments at the authored junctions.
      if(n>=8){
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
      let prev;
      for(let j=0;j<spine.length;j++){
        const a=spine[Math.max(0,j-1)],b=spine[Math.min(spine.length-1,j+1)];
        const yaw=Math.atan2(b[1]-a[1],b[0]-a[0]);
        const pitch=Math.atan2(Math.hypot(b[1]-a[1],b[0]-a[0]),b[2]-a[2]);
        const ring=Array.from({length:n},(_,i)=>{
          const phi=tau*i/n+(n>=8?.153:.25)*j-yaw;
          const radius=radii[j]*(i%2?.83:1.04),u=cos(phi)*radius,v=sin(phi)*radius;
          return p(spine[j][0]+cos(yaw)*u*cos(pitch)-sin(yaw)*v,
            spine[j][1]+sin(yaw)*u*cos(pitch)+cos(yaw)*v,spine[j][2]-u*sin(pitch));
        });
        if(prev)for(let i=0;i<n;i++){
          const k=(i+1)%n,top=j/(spine.length-1),lo=(j-1)/(spine.length-1);
          quad(prev[i],prev[k],ring[k],ring[i],barkTones[i%6],bark,[[0,lo],[1,lo],[1,top],[0,top]]);
        }
        prev=ring;
      }
    }
    for(const [u,v,h] of [[-12,16,-9],[6,14,-12],[21,-7,-12],[-19,7,-9],[-4,-13,-6]]){
      wood([[3,0,9],[.25*u,.19*v,3],[.49*u,.53*v,.5],[.79*u,.7*v,-1.7],[u,v,h]],
        [3.8,3.45,2.1,1.42,.24],8);
    }
    // This buttress forks around the exposed shoulder. The finer ends
    // disappear into the joint instead of stopping on the vertical face.
    wood([[3,0,8],[5,1,3],[8,3,1],[12,4,.3],[14,4,-3],[14,3,-9],[13,1,-17]],
      [3.9,3.6,2.78,2.15,1.82,1.19,.25],9);
    wood([[8,3,1],[9,6,.22],[11,8,-2],[10,9,-7],[8,7,-15]],[1.81,1.77,1.27,.94,.13],8);
    fern(...p(12,5,-2.81),.61,x);
    const trunk=[[0,0,-3],[3,0,6],[4,1,11],[1,0,16],[-6,-.2,21],[-9,-2,28],[-8,-1,33],[-12,-1,39],[-14,-2,45]];
    // The negative tag encodes the root plane. Only the upper trunk,
    // attached limbs and their tips move in the Campaign wind shader.
    moving(-z-1);
    wood(trunk,[6.7,5.3,4.35,3.92,3.32,2.76,2.2,1.2,.53],14);
    function spray(u,v,h,r,phase){
      // Low, scalloped pads, with a dark skirt and long folded fans. The
      // leeward side reaches past each limb, leaving the elbow exposed.
      const mid=p(u,v,h+2.6);
      const edge=a=>p(u+r*(cos(a)-.17),v+r*.5*sin(a),h-1.6+.67*sin(a*5+phase));
      for(let i=0;i<12;i++){
        const a=i*tau/12,b=a+tau/12;
        quad(mid,edge(a),edge(b),mid,0x223d26,needle);
      }
      for(let j=0;j<14;j++){
        const a=j*2.4+phase,f=j<9?.77:.38;
        const l=u+r*(cos(a)-.27)*f,m=v+r*sin(a)*.45*f;
        const base=h+3.3-5*f*f+.8*cos(j*71);
        const hue=[0x597721,0x36592a,0x75902e,0x50732a][j%4];
        for(let i=-3;i<=3;i++){
          const ang=a+i*.28,dx=cos(ang)-.37,dy=sin(ang)*.5;
          const length=(r*.49+1.9)*(1-.041*i*i+.14*sin(23*j+i));
          const pt=(t,w,d)=>p(l+t*length*dx-w*sin(ang),m+t*length*dy+.56*w*cos(ang),base+d);
          const tip=pt(1,0,-2.3+.67*sin(i+phase)),rib=pt(.42,0,.26),start=pt(-.37,0,.48);
          const tone=hue+(j<9?-0x0d1004:0x15120a);
          quad(start,pt(.39,-.95,-.37),tip,rib,tone,needle,[[0,0],[.55,-1],[1,0],[.56,0]]);
          quad(start,rib,tip,pt(.39,.95,-.37),tone-0x181b06,needle,[[0,0],[.56,0],[1,0],[.55,1]]);
        }
      }
    }
    for(const [j,u,v,h,r] of [[3,16,-3,19,9.5],[4,-18,3,20,8],[4,-13,-8,24,9],
        [5,8,1,29,10.5],[6,-18,0,34,8],[6,-5,-4,36,9],[7,-13,-1,44,10]]){
      const [a,b,c]=trunk[j];
      wood([trunk[j],[a+(u-a)*.36,b+(v-b)*.42,c-1.7],[u*.83,v*.75,h-3],[u,v,h]],[2.25,1.8,1.15,.42]);
      spray(u,v,h,r,x*.29+j);
    }
    moving(0);
  }
  function breakwater(x,y,sx,sy){
    const rim=Array.from({length:7},(_,i)=>[cos(i*tau/7),sin(i*tau/7)]);
    for(const [u,v,w,d,h] of [[-68,13,27,24,13],[-42,14,31,26,13],[-54,9,24,29,13],[29,7,23,26,9],[42,4,21,22,9]]){
      ledge(x-u*sx,y+v*sy,w,d,-1,h,rim,.15,.12*sx,0x465269,0x7f887c);
    }
    fern(x+52*sx,y+sy*7,15,.84,x);
  }
  return {ledge,fern,bloom,pine,breakwater};
}
