// Only the dragon and its orbiting shards use new geometry. The Phantom
// body, bindings and texture atlas are shared unchanged with the base look.
export const slots={wyrm:90,chin:91,stone:92,count:103};
const {sin,cos,PI}=Math,tau=2*PI;
export const add=(a,b,k=1)=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k];
export const unit=a=>{const d=Math.hypot(...a)||1;return a.map(x=>x/d)};
export const cross=([x,y,z],[a,b,c])=>[y*c-z*b,z*a-x*c,x*b-y*a];
const ink=0,fire=1,tooth=2,crack=3,stone=4,mane=5;
const up=[0,0,1],right=[1,0,0],front=[0,-1,0];

export function suncoilMesh(){
  const vertices=[],indices=[];
  let bone=slots.wyrm,flap=0;
  // Wrap a surface, calculate normals from both longitudinal and transverse
  // derivatives. Duplicate the seam so grooves never interpolate across it.
  function grid(m,n,rows,point){
    const base=vertices.length/11;
    const rings=Array.from({length:rows+1},(_,r)=>Array.from({length:n},(_,i)=>point(r,i/n*tau)));
    for(let r=0;r<=rows;r++)for(let i=0;i<=n;i++){
      const j=i%n,ring=rings[r],p=ring[j];
      const tangent=add(ring[(i+1)%n],ring[(i+n-1)%n],-1);
      const along=add(rings[Math.min(rows,r+1)][j],rings[Math.max(0,r-1)][j],-1);
      vertices.push(...p,...unit(cross(tangent,along)),i/n,r/rows,m,bone,flap);
      if(r&&i){const h=base+r*(n+1)+i;indices.push(h-n-2,h-n-1,h,h-n-2,h,h-1)}
    }
  }
  function orb(m,p,x,y,z,n=12){
    const rows=Math.floor(n*.72);
    grid(m,n,rows,(r,a)=>{
      const b=(r/rows-.5)*3.134;
      return [p[0]+x*cos(a)*cos(b),p[1]+y*sin(a)*cos(b),p[2]+z*sin(b)];
    });
  }
  // Each knot is [x,y,z,width,depth]. Transport the broad axis
  // along the spline for the swept mane, whiskers and horns.
  function loft(m,knots,n=12,axis=right,steps=1){
    const path=[];
    for(let i=0;i<knots.length-1;i++){
      const b=knots[i],c=knots[i+1],a=knots[i-1]||b,d=knots[i+2]||c;
      for(let j=0;j<steps;j++){
        const t=j/steps;
        path.push(b.map((v,k)=>v+.5*t*(c[k]-a[k]+t*(2*a[k]-5*v+4*c[k]-d[k]+t*(3*(v-c[k])+d[k]-a[k])))));
      }
    }
    path.push(knots.at(-1));
    let side=axis;
    const frames=path.map((p,i)=>{
      const dir=unit(add(path[i+1]||p,path[i-1]||p,-1));
      let v=cross(dir,side);
      if(Math.hypot(...v)<.001)v=cross(dir,Math.abs(dir[2])>.92?front:up);
      v=unit(v);side=cross(v,dir);
      return [side,v];
    });
    grid(m,n,path.length-1,(i,a)=>{
      const p=path[i],[u,v]=frames[i];
      return add(add(p,u,Math.max(.0004,p[3])*cos(a)),v,Math.max(.0004,p[4]??p[3])*sin(a));
    });
  }
  const cord=(m,w,pts,steps=1,n=6)=>loft(m,pts.map(p=>[...p.slice(0,3),w*(p[3]??1)]),n,up,steps);
  function dragon(){
    const horn=(mat,path,n=8,axis=up)=>loft(mat,path,n,axis,3);
    horn(fire,[[-.084,0,.012,.014,.025],[-.041,0,.025,.066,.075],[.018,0,.042,.061,.067],
      [.069,0,.036,.042,.05],[.144,0,.012,.031,.042],[.173,0,.019,.016,.028],[.179,0,.012,.001,.001]],14);
    horn(tooth,[[.012,0,.082,.014],[.091,0,.059,.009],[.143,0,.039,.004]]);
    for(const s of [-1,1]){
      orb(ink,[.155,.032*s,.027],.014,.005,.006);
      orb(ink,[.04,.057*s,.048],.039,.008,.021);
      horn(tooth,[[.012,.067*s,.064,0],[.047,.063*s,.048,.009],[.071,.058*s,.042,.001]]);
      horn(fire,[[.079,.05*s,.043,.005],[.014,.066*s,.084,.019],[-.051,.083*s,.094,.017],[-.119,.113*s,.133,0]]);
      horn(fire,[[-.012,.036*s,.077,.022],[-.061,.049*s,.117,.017],[-.123,.067*s,.143,.01],[-.164,.093*s,.202,.001]]);
      horn(tooth,[[-.083,.057*s,.128,.01],[-.11,.066*s,.166,.003],[-.115,.067*s,.19,0]]);
      horn(tooth,[[.137,.029*s,-.004,.012],[.139,.027*s,-.027,.007],[.123,.025*s,-.047,.001]]);
      for(let j=0;j<3;j++){
        const x=.074+j*.018;
        horn(tooth,[[x,.034*s,-.012,.008],[x-.006,.032*s,-.033,0]],6);
      }
      horn(fire,[[.087,.047*s,.012,0],[.01,.066*s,.026,.016],[-.054,.078*s,.004,.014],[-.119,.088*s,-.019,0]]);
      flap=1;
      horn(mane,[[.156,.027*s,.026,.005],[.084,.089*s,.02,.004],[.011,.127*s,-.04,.003],
        [-.093,.138*s,-.061,.002],[-.172,.152*s,-.117,0]],6);
      for(let i=0;i<5;i++){
        const z=.032*i-.051,d=.025*sin(i*7);
        horn(i%2?mane:fire,[[.009,.036*s,.036,.014],[-.076,(.072+d)*s,z+.017,.023],
          [-.149,(.084+d)*s,z+.041,.016],[-.239,(.1+d)*s,z*1.21+.034,.009],
          [-.303+d,.128*s,z*1.5+.061,0]],8);
      }
      flap=0;
    }
    bone=slots.chin;
    horn(fire,[[-.04,0,.001,.023,.034],[.019,0,-.015,.026,.046],
      [.066,0,-.062,.015,.033],[.109,0,-.081,.013,.025],[.136,0,-.069,.001,.002]],12);
    for(const s of [-1,1]){
      horn(tooth,[[.105,.016*s,-.081,.008],[.119,.022*s,-.049,0]]);
      horn(fire,[[.092,.007*s,-.081,.009],[.073,.022*s,-.111,.007],[.036,.023*s,-.134,0]]);
    }
  }
  dragon();
  const headCount=indices.length;
  for(let i=0;i<slots.count-slots.stone;i++){
    bone=slots.stone+i;
    loft(stone,[[-.022,0,-.056,.001],[0,0,-.005,.027],[.012,0,.019,.021],[.015,.006,.056,0]],5);
    cord(crack,.002,[[-.006,-.022,-.017],[.009,-.026,0],[.028,-.01,.011]]);
  }
  const shardCount=(indices.length-headCount)/(slots.count-slots.stone);
  return {vertices:new Float32Array(vertices),indices:new Uint16Array(indices),headCount,shardCount};
}
