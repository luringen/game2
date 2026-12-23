// The rail follows the three quadratic spans of the lounge waterline.
// Each section is measured inward from the hull, not from the screen edge.
const spans=[
  [[1030,1],[614,34],[534,315]],
  [[534,315],[440,670],[534,1025]],
  [[534,1025],[614,1306],[1030,1339]]
];
const wood=2,metal=1,relief=21;
const iron=0x251e22,oak=0x49271b,gold=0xd19853,brass=0x91603a;
const cols=160,rows=80;

// Keep the full resolution colour map on the GPU. Sample the outline and
// low frequencies once, for raised shell, ridges and shadows between the arms.
export function carvingSamples(image){
  const c=document.createElement("canvas");
  c.width=cols+1;c.height=rows+1;
  const ctx=c.getContext("2d");
  ctx.imageSmoothingQuality="high";
  ctx.drawImage(image,0,0,c.width,c.height);
  return ctx.getImageData(0,0,c.width,c.height).data;
}

export function transom(mesh,rise,pixels){
  const {quad,block,column,lamp,line}=mesh;
  const at=(x,y,z)=>[x,y+rise*z,z];
  function section(t){
    const j=Math.min(2,Math.floor(t)),[a,b,c]=spans[j],u=t-j,v=1-u;
    const [x,y]=a.map((p,i)=>v*v*p+2*u*v*b[i]+u*u*c[i]);
    const [dx,dy]=a.map((p,i)=>v*(b[i]-p)+u*(c[i]-b[i]));
    const length=Math.hypot(dx,dy);
    return (d,z)=>at(x+dy*d/length,y-d*dx/length,z);
  }
  // Stepped gunwale, dark recessed timbers and a narrow brass inner lip.
  const profile=[
    [-19,0,iron],[-13,8,brass],[-10,9,oak],[0,17,iron],[5,26,gold],
    [9,29,oak],[32,29,brass],[36,27,iron],[39,12,oak],[61,12,brass],
    [64,15,oak],[78,15,brass],[80,11,iron],[85,2,oak]
  ];
  let prev=section(0);
  for(let i=1;i<=120;i++){
    const next=section(i/40);
    const a=prev(0,0),b=next(0,0);
    quad(a,b,[1035,b[1],0],[1035,a[1],0],0x452922,wood);
    for(let k=1;k<profile.length;k++){
      const [d,z,col]=profile[k-1],[r,h]=profile[k];
      quad(prev(d,z),next(d,z),next(r,h),prev(r,h),col,col===oak?wood:metal);
    }
    // A band of local water blends into the existing offshore background.
    // The distance from the rail drives both the foam line and its falloff.
    quad(prev(-12,-16),next(-12,-16),next(-475,-16),prev(-475,-16),
      0xffffff,22,[[0,0],[1,0],[1,1],[0,1]]);
    if(i%8===4){
      const [x,y,z]=next(19,30),[bx,by]=next(29,30);
      const angle=Math.atan2(by-y,bx-x);
      block(x,y,z-4,56,24,8,iron,metal,angle,2);
      block(x,y,z+4,52,15,2,brass,metal,angle,1);
      for(const d of [4,34]){
        const [u,v]=next(d,36);
        column(u,v,36,3.8,2.4,3,gold,metal,8);
      }
    }
    prev=next;
  }
  // Tie the sweeping rails into the straight lounge beams at both knees.
  // Two inlaid pinstripes run behind the scrolls to the shell at the centre.
  for(const s of [-1,1]){
    for(const d of [0,8]){
      const arc=t=>at(1009-d-246*t*t,670+s*(180*t+348*Math.sin(t*1.35)),4);
      for(let j=0;j<28;j++)line(arc(j/28),arc((j+1)/28),d?1.35:2.6,brass);
    }
    const y=670+s*577;
    block(997,y+23,0,66,103,23,iron,metal,0,3);
    block(997,y+23,23,62,99,4,brass,metal,0,1);
    block(997,y+23,27,56,93,3,oak,wood,0,1);
    for(const a of [-1,1])for(const b of [-1,1]){
      column(997+19*a,y+23+37*b,30,3,2,2,gold,metal);
    }
    for(const [r,h,c] of [[24,30,iron],[21,33,gold],[17,36,iron],[11,39,brass]]){
      column(997,y+23,h,r,r-2,3,c,metal,8);
    }
  }
  // Brass sconces tie the hull to the bulkhead. Their light falls across
  // the shoulders of the carving, leaving the central gemstones cool.
  for(const s of [-1,1]){
    for(const [x,y] of [[937,501],[545,231]]){
      const cy=670+s*y+38;
      column(x,cy,0,34,32,12,iron,metal,8);
      column(x,cy,12,34,29,5,brass,metal,8);
      column(x,cy,17,28,25,20,oak,wood,8);
      column(x,cy,37,29,28,5,gold,metal,8);
      column(x,cy,42,26,21,5,iron,metal,8);
      lamp(x,cy,47,1.14);
    }
  }
  // The head faces aft (-X). Turn the scrolls inboard with the hull.
  // Register the carved face at its projected coordinates as its depth varies.
  function row(j){
    return Array.from({length:cols+1},(_,i)=>{
      const u=i/cols,v=j/rows,k=4*(i+j*(cols+1));
      const a=pixels?pixels[k+3]/255:1;
      const ridge=pixels?(pixels[k]+pixels[k+1])/510:0;
      const shoulder=Math.pow(Math.abs(2*u-1),2.6)*Math.min(1,.52+3*v);
      const dome=Math.exp(-((u-.5)**2*100+(v-.41)**2*7));
      const z=4+a*(19+ridge*12+46*dome);
      return {p:at(778+(.5-v)*400+85*shoulder,670+(u-.5)*882,z),uv:[u,v],a};
    });
  }
  let last=row(0);
  for(let j=1;j<=rows;j++){
    const next=row(j);
    for(let i=1;i<=cols;i++){
      const a=last[i-1],b=last[i],c=next[i],d=next[i-1];
      if(Math.max(a.a,b.a,c.a,d.a)<.39)continue;
      quad(a.p,b.p,c.p,d.p,0xffffff,relief,[a.uv,b.uv,c.uv,d.uv]);
    }
    last=next;
  }
}
