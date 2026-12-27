// Windward headlands around the four watches. All units are in chart
// space and generated once by the forest worker. No physics surfaces.
const {sin,cos,PI}=Math,tau=PI*2;
const rock=21,moss=22,brine=28,bark=15,needle=11,bud=12;
export function watchReef({quad,tube,crystals}){
  // Keep the original footprint and vary the strata inside it. Subdivide
  // the shoulders into chipped facets while rounding the crown under moss.
  function ledge(x,y,w,d,z,h,rim,tilt,shift,face,cap){
    const step=w<23?1:2,n=rim.length*step;
    const ring=(t,r,bend)=>Array.from({length:n},(_,i)=>{
      const j=Math.floor(i/step),a=rim[j],b=rim[(j+1)%rim.length];
      const blend=i/step-j;
      const lobe=sin(i*1.77+x)*.061+cos(i*2.15-y)*.043;
      const u=(a[0]+(b[0]-a[0])*blend)*(r+lobe),v=(a[1]+(b[1]-a[1])*blend)*(r+lobe);
      return [x+w*.5*(u+shift*t+bend*.09*sin(i*2.3)),y+d*.5*(v+tilt*t+bend*.105*cos(i*1.2)),
        z+h*t*(1+.11*sin(i*.7+x)+lobe*.57+u*shift*.65)];
    });
    const layers=[ring(0,1.07,0),ring(.31,1,.4),ring(.71,.92,.75),ring(.94,.73,.68),ring(1.05,.44,.28)];
    const peak=[x+w*shift*.49,y+d*tilt*.49,z+h*1.09];
    for(let i=0;i<n;i++){
      const j=(i+1)%n;
      for(let k=0;k<4;k++){
        const a=layers[k],b=layers[k+1],m=k<2?brine:k===2?rock:moss;
        const tint=k<2?face:k===2?cap:0x90a070;
        quad(a[i],a[j],b[j],b[j],tint,m);
        quad(a[i],b[j],b[i],b[i],tint,m);
      }
      const top=layers[4];
      quad(top[i],top[j],peak,peak,cap,moss);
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

  // A twisted coastal cedar with flared roots, sweeping limbs and
  // overlapping sprays. Preserve open notches between the tiers.
  function cedar(x,y,z,side){
    const p=(u,v,h)=>[x+u*side,y+v,z+h];
    function wood(points,radii){
      for(let i=1;i<points.length;i++){
        const a=points[i-1],b=points[i],r=radii[i-1],t=radii[i];
        tube(a,b,r,t,0x554331,bark,8,false);
        const ridge=(a,r)=>[a[0]-r*.44,a[1]+r*.78,a[2]];
        tube(ridge(a,r),ridge(b,t),r*.21,t*.21,0x846645,bark,5,false);
      }
    }
    for(let j=0;j<7;j++){
      const a=j*2.4,u=cos(a),v=sin(a);
      wood([p(0,0,6),p(5*u,5*v,1.4),p(10*u,8*v,-.2),p(15*u,12*v,-4)],[3.3,2.4,1.32,.22]);
    }
    const trunk=[p(0,0,-1),p(3,0,8),p(1,-1,14),p(-4,0,21),p(-3,0,30),p(-6,0,40)];
    wood(trunk,[6.1,4.5,4,3.55,2.3,.57]);
    function spray(u,v,h,r){
      for(let j=0;j<15;j++){
        const a=j*2.4+h,t=cos(a),b=sin(a),span=r*(.62+.37*sin(j*3.7));
        const l=u+span*t,m=v+span*b*.62;
        const base=h+3-span*.24;
        // Dark lower pads and lighter, individually tapered outer needles.
        const mid=p(l,m,base);
        const edge=i=>p(l+cos(i*tau/7)*r*.44,m+sin(i*tau/7)*r*.3,base-1.9+.56*cos(i*4));
        for(let i=0;i<7;i++)quad(mid,edge(i),edge(i+1),mid,0x21422b,needle);
        for(let i=-4;i<=4;i++){
          const f=a+i*.42,dx=cos(f),dy=sin(f);
          const length=r*(.43+.17*cos(j*71+i*4));
          const pt=(t,w,d)=>p(l+t*length*dx-w*dy,m+t*length*dy*.57+w*dx,base+d);
          const tip=pt(1,0,-1.35),rib=pt(.47,0,.37),start=pt(-.26,0,.2);
          const color=[0x416421,0x698728,0x819f33,0x4e7e2c][(i+j+4)%4];
          quad(start,pt(.44,-.76,0),tip,rib,color,needle);
          quad(start,rib,tip,pt(.44,.76,0),color-0x17220b,needle);
        }
      }
    }
    for(const [j,u,v,h,r] of [[2,17,-2,19,11],[2,-15,2,21,10],[3,-13,-6,26,12],
       [3,8,-4,30,13],[4,-6,2,33,12],[4,-5,0,39,10]]){
      wood([trunk[j],p(u*.46,v*.37,h-5),p(u*.85,v*.69,h-3),p(u,v,h)],[2.5,2,1.1,.42]);
      spray(u,v,h,r);
    }
  }
  function breakwater(x,y,sx,sy){
    const rim=Array.from({length:7},(_,i)=>[cos(i*tau/7),sin(i*tau/7)]);
    for(const [u,v,w,d,h] of [[-68,13,27,24,13],[-42,14,31,26,13],[-54,9,24,29,13],[29,7,23,26,9],[42,4,21,22,9]]){
      ledge(x-u*sx,y+v*sy,w,d,-1,h,rim,.15,.12*sx,0x465269,0x7f887c);
    }
    fern(x+52*sx,y+sy*7,15,.84,x);
  }
  return {ledge,fern,bloom,cedar,breakwater};
}
