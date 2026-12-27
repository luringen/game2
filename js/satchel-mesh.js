// Both shapes have been re-sampled onto the same courses in pack_satchel.py.
// Each vertex stores two positions, material UVs, part and optional instance ID.
// One index buffer for the shell, rolled lip, contents and both straps.
const tau=2*Math.PI;
const mix=(x,y,k)=>x.map((a,i)=>a+(y[i]-a)*k);
export function satchelMesh(src){
  if(src.length!==49*64*6)throw Error("Satchel mesh size");
  const vertices=[],indices=[];
  const point=(i,j,full)=>Array.from(src.subarray((i*64+j%64)*6+3*full,(i*64+j%64)*6+3*full+3),x=>x/32767);
  function grid(w,h,kind,sample,id=0){
    const base=vertices.length/10;
    for(let i=0;i<=h;i++)for(let j=0;j<=w;j++){
      const a=sample(i,j,0),b=sample(i,j,1);
      vertices.push(...a,...b,j/w,i/h,kind,id);
      if(!i||!j)continue;
      const k=base+i*(w+1)+j;
      indices.push(k-w-2,k-w-1,k,k-w-2,k,k-1);
    }
  }
  grid(64,48,0,point);
  // Rounded stitched base is exposed when the wearer flips upside down.
  grid(64,4,7,(i,j,f)=>{
    const r=[0,.78,.85,.96,1][i],rim=point(0,j,f);
    const p=mix([0,f?.214:.095,rim[2]],rim,r);
    p[2]-=[.013,.014,.017,.011,0][i];
    return p;
  });
  // Roll the outer lip inward, then drop to a recessed lining. The
  // treasure is independent geometry and can sink below the lip.
  const lining=[[1,0],[1.012,.011],[.971,.021],[.898,.014],[.85,-.002],[.81,-.105],[0,-.116]];
  grid(64,6,1,(i,j,f)=>{
    const [r,h]=lining[i],mid=[0,f?.213:.092,h];
    const p=mix(mid,point(48,j,f),r);p[2]=h;return p;
  });
  // The cover travels over the opening towards the wearer. Its outside
  // edge folds upward, staying under the nape, as the lining is revealed.
  grid(64,12,2,(i,j,f)=>{
    const p=mix([0,f?.213:.092,0],point(48,j,f),i/12);
    p[2]=.013+.043*(1-(i/12)**2);return p;
  });
  grid(64,1,2,(i,j,f)=>{
    const p=point(48,j,f);p[2]=.014*i;return p;
  });
  // A cord threaded through the side loop. Its diameter is independent of fill.
  grid(6,24,3,(i,j,f)=>{
    const a=i/24*tau,b=j/6*tau,r=.012*Math.cos(b);
    return [(f?.243:.179)+(.054+r)*Math.cos(a),
      (f?.334:.139)+.012*Math.sin(b),-.134+(.084+r)*Math.sin(a)];
  });
  // Individual minted rims and flat crowns. Stagger the layers to let
  // the first few pieces show before the whole pile reaches the collar.
  for(let k=0;k<34;k++){
    const a=k*2.399963,r=Math.sqrt(k/34),phase=Math.sin(8.42*k);
    grid(10,4,4,(i,j,f)=>{
      const b=j/10*tau+k,u=[1,1,.91,.72,0][i]*.042;
      const x=u*Math.cos(b),y=.87*u*Math.sin(b);
      return [r*(f?.153:.116)*Math.cos(a)+x,(f?.219:.094)+r*(f?.102:.039)*Math.sin(a)+y,
        .059-.054*r+.009*phase+[0,.011,.016,.013,.013][i]+phase*x*.33+y*.16];
    },k);
  }
  for(const [k,x,y,h] of [[1,0,.005,.083],[2,-.102,.031,.053],[3,.108,.023,.057]]){
    grid(7,3,5,(i,j,f)=>{
      const b=j/7*tau+.26*i+k,r=[0,.044,.039,.022][i]*(k===1?1.06:.93);
      return [x+r*Math.cos(b),(f?.213:.092)+y+r*Math.sin(b),
        h+[-.058,-.006,.013,.032][i]+x*Math.sin(b)*.09];
    },k);
  }
  // Store two rails per side. The vertex shader reconstructs each closed
  // cross section from a skinned curve, in actor units rather than bag units.
  for(const sign of [-1,1])grid(8,40,6,(i,j)=>{
    const sides=[[-.39,1],[.39,1],[.5,.57],[.5,-.57],[.39,-1],[-.39,-1],[-.5,-.57],[-.5,.57],[-.39,1]];
    return [sides[j][0],sides[j][1],sign];
  });
  return {vertices:new Float32Array(vertices),indices:new Uint16Array(indices)};
}
