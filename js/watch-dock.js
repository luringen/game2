// Decorative shipyard. The closed doors sit in the existing wall footprint.
// Everything seaward of them, including the gangplank, is render geometry.
const {PI,sin,cos,hypot}=Math;
const oak=15,rail=16,canvas=17,iron=18,brass=19,hull=29;
const tar=0x291e1a,strap=0x40393a,patina=0x85603d,gold=0xd69842,ropeTan=0xc79354;

export function watchDock({quad,line,tube,column,block,lantern,barrel,hook,post}){
  function rope(a,b,sag,r,tint=ropeTan){
    const n=Math.max(9,Math.ceil(hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])/2));
    let prev=a;
    for(let i=1;i<=n;i++){
      const t=i/n,p=a.map((v,k)=>v+(b[k]-v)*t);
      p[2]-=4*t*(1-t)*sag;
      line(prev,p,r,i%2?tint:0x9b7345,rail);
      if(r>.5)line([prev[0],prev[1]+r,prev[2]-r*.6],[p[0],p[1]+r*.78,p[2]+r*.65],r*.25,0xe4c389,brass);
      prev=p;
    }
  }
  function loop(x,y,z,r,width,tint,m=brass,n=14){
    const at=i=>[x+r*cos(2*PI*i/n),y,z+r*sin(2*PI*i/n)];
    for(let i=0;i<n;i++)line(at(i),at(i+1),width,tint,m);
  }
  // An embossed kraken crest, from a boss, brow, sunken eyes and six
  // curling arms. Shared between the lintel, hull and stitched pennant.
  function crest(x,y,z,k,tint=gold){
    const p=(u,v,d=.4)=>[x+u*k,y+d*k,z+v*k];
    const boss=(u,v,d,r,t,h,c)=>tube(p(u,v,d),p(u,v,d+h),r*k,t*k,c,brass,10);
    boss(0,1.3,0,2.25,1.7,1.3,tint);
    boss(0,1.3,1.3,1.7,.7,.5,tint);
    for(const s of [-1,1]){
      boss(s*.88,.87,1.65,.58,.35,.21,tar);
      const arms=[
        [[.8,.1],[2,1.2],[3.1,2.2],[4.7,2.5],[5.9,1.7],[5.6,.6],[4.7,.4],[4.2,1.2]],
        [[1,.2],[2.5,-1],[4,-1.45],[5.8,-1.2],[7.2,-.25]],
        [[.4,.15],[.9,-1.8],[2.1,-3.15],[3.5,-3.15],[4.2,-2.5],[3.4,-2.1]]
      ];
      for(const path of arms){
        const at=i=>p(s*path[i][0],path[i][1],.71);
        const radius=i=>k*(.63-.48*i/(path.length-1));
        for(let i=1;i<path.length;i++)tube(at(i-1),at(i),radius(i-1),radius(i),tint,brass,5,false);
      }
    }
  }
  // A solid, bevelled brace in the XZ plane, including a fine iron lip.
  function brace(x,y,z,dx,dz,width,depth,tint,m){
    const length=hypot(dx,dz);
    const pt=(t,s,d)=>[x+t*dx-s*dz/length,y+d,z+t*dz+s*dx/length];
    const r=width*.5,b=Math.min(.27,r*.33);
    const course=[[-r,0],[-r,depth-b],[-r+b,depth],[r-b,depth],[r,depth-b],[r,0]];
    for(let i=1;i<course.length;i++){
      const a=course[i-1],c=course[i];
      quad(pt(0,...a),pt(0,...c),pt(1,...c),pt(1,...a),i===4?0xb58a5b:tint,m);
    }
    for(const t of [.09,.91])tube(pt(t,0,depth),pt(t,0,depth+.3),.4,.3,patina,brass,6);
  }
  function gate(x,y,near,colors){
    const h=near?23:29;
    const front=y+3.45;
    const top=u=>h+4.8*(.5+.5*cos(u*PI/17));
    block(x,y,0,39,6,h-1,tar,oak,0,.4);
    for(const s of [-1,1]){
      for(let i=0;i<6;i++){
        const u=(i+.5)*2.65*s;
        block(x+u,y+2.6,.6,2.51,1.68,top(u)-.9,[0x724629,0x885531,0x63432f,0x835533][(i+1+s)%4],oak,0,.19);
        if(i%2===0)block(x+u+s*.62,front+.06,3,.13,.14,h-6,0xb47c4c,oak);
      }
      for(const z of [4,h-4]){
        block(x+s*8,front+.56,z-1.6,15,1.38,3.2,strap,iron,0,.21);
        for(const u of [1.8,5,11,14])tube([x+s*u,front+1.25,z],[x+s*u,front+1.66,z],.41,.32,gold,brass,6);
      }
      brace(x+s*.71,front+.1,5.6,0,h-11,1.14,.86,strap,iron);
      brace(x+s*1.35,front+1.1,h*.45,s*14,h*.39,2.23,1.11,0x9e673d,rail);
      const u=x+s*18.3;
      post(u,y,h+4,7.3);
      column(u,y,h+4,2.34,2,1.6,patina,brass,8);
      column(u,y,h+5.6,2.05,.15,3.4,strap,iron,6);
      hook(u,y+7.6,h+1,.25);
      rope([u,front+2,h*.46],[x,front+2.1,h*.42],1.3,.57,ropeTan);
      // Three turns of the lashing at each end of the hawser.
      for(let i=0;i<3;i++)line([u+s*(i-1)*.84,front+1.5,h*.46-1.1],
        [u+s*(i-1)*.84,front+2.9,h*.46+.9],.38,0xab7740,rail);
    }
    for(let i=-8;i<8;i++){
      const a=i*2,b=a+2;
      for(const [dz,r,t,m] of [[-.35,1.81,0x6a4830,rail],[1.23,.54,0xc68a54,rail],[-1.85,.35,patina,brass]]){
        line([x+a,front,top(a)+dz],[x+b,front,top(b)+dz],r,t,m);
      }
    }
    crest(x,front+2,h+.68,.83);
    const lock=h*.42;
    loop(x,front+2.6,lock-1.8,1.7,.41,gold);
    block(x,front+2.64,lock-5.8,4,1.61,3.5,0xc49451,brass,0,.45);
    tube([x,front+3.4,lock-3.85],[x,front+3.6,lock-3.85],.66,.47,tar,iron,7);
    tube([x,front+2.3,lock],[x,front+3.1,lock],1.02,.66,colors,canvas,6);
  }

  function anchor(x,y,z){
    loop(x,y,z,3.1,.69,patina);
    loop(x,y+.24,z,2.7,.34,0xd3ac68);
    const p=(u,h)=>[x+u,y+.4,z+h+.22*u];
    line(p(0,-1),p(2.4,-14),.84,0xb0a185,brass);
    line(p(-3.2,-4),p(5,-4),.53,gold,brass);
    for(const s of [-1,1]){
      line(p(2.4,-14),p(2.4+s*4.4,-12),1,0xab9c80,brass);
      tube(p(2.4+s*4.35,-12),p(2.4+s*6,-8),1.81,.06,0xab9c80,brass,5);
    }
  }
  function ship(x,y,sx,sy){
    const near=sy>0,off=near?84:50;
    const cutwood=0x886040;
    // Stations give longitudinal position, half beam and sheer. Planks
    // wrap around the waterline and tumble back in underneath the rail.
    const stations=[[-52,10,35],[-50,17,35],[-37,21,32],[-20,24,25],
      [-12,25,22],[12,26,22],[23,26,24],[38,25,25],[62,21,28],
      [78,17,30],[91,12,34],[104,6,40],[113,.42,48]];
    const pt=(u,v,h)=>[x-u*sx,y+v*sy,h];
    const shell=(i,s,t,d=0)=>{
      const [u,r,h]=stations[i];
      const width=r*(.80+.19*t+.12*sin(PI*t))+d;
      return pt(u+(t-1)*(u>80?(u-80)*.59:u< -35?(u+35)*.27:0),off+s*width,t*(h+1)-1);
    };
    for(let i=1;i<stations.length;i++){
      const left=stations[i-1],right=stations[i];
      const deck=(station,t)=>pt(station[0],off+t*station[1]*.99,station[2]);
      for(let j=-7;j<7;j++){
        const a=j/7,b=(j+.966)/7;
        quad(deck(left,a),deck(left,b),deck(right,b),deck(right,a),[0x93603c,0x885738,0x784c32][(j+7)%3],rail);
      }
      for(const s of [-1,1]){
        const strake=(a,b,c,d,col,material)=>quad(shell(i-1,s,a,c),shell(i,s,a,c),shell(i,s,b,d),shell(i-1,s,b,d),col,material);
        for(let j=0;j<7;j++){
          strake(j/7,(j+.93)/7,.18,.01,[0x26373e,0x302d2b,0x383430,0x272725][j%4],hull);
          strake((j+.93)/7,(j+1)/7,.01,.18,0x15191d,hull);
        }
        for(const [t,r,c,m] of [[.11,.38,0x356361,hull],[.73,.63,patina,brass],[.95,1.05,tar,rail],[1,.62,0xdaa25c,brass]]){
          line(shell(i-1,s,t,.36),shell(i,s,t,.36),r,c,m);
        }
        if(i===5&&s===-1)continue;
        const a=shell(i-1,s,1),b=shell(i,s,1);
        for(const v of [0,.5]){
          const u=a[0]+(b[0]-a[0])*v,w=a[1]+(b[1]-a[1])*v,h=a[2]+(b[2]-a[2])*v;
          column(u,w,h-.4,.85,.67,5.5,0xa27b51,oak,6);
          column(u,w,h+4.8,1,.92,.6,gold,brass,6);
        }
        a[2]+=4.8;b[2]+=4.8;
        line(a,b,.72,0x825633,rail);
      }
    }
    const stern=(s,t)=>shell(0,s,t);
    quad(stern(-1,0),stern(1,0),stern(1,1),stern(-1,1),0x30261e,hull);

    // Deck cargo, pin rails, rigging and the dipped bowsprit.
    for(const [u,v,z] of [[-25,-11,28],[10,-14,22],[19,-11,23],[75,2,30]]){
      barrel(...pt(u,off+v,z-.5));
    }
    for(const [u,v,h] of [[-33,-15,31],[29,-16,24]]){
      const p=pt(u,off+v,h);
      column(...p,2.4,1.9,3,tar,oak,8);
      lantern(p[0],p[1],h+3,.221);
    }
    tube(pt(95,off,35),pt(140,off,54),1.85,.62,0xa26b39,rail,8);
    rope(pt(139,off,54),pt(104,off,18),4,.33,ropeTan);
    const mast=pt(39,off,near?78:106);
    tube(pt(39,off,24),mast,2.36,1.17,0x805331,oak,10);
    for(const s of [-1,1]){
      rope(mast,pt(84,off+s*12,32),4,.32);
      rope(mast,pt(-38,off+s*17,34),7,.4);
      rope(pt(39,off,mast[2]-16),pt(97,off+s*9,39),6,.22);
    }
    // A broad, wind-filled sail and a pointed heraldic sail draped over
    // the gunwale. Both use a two-dimensional grid of actual folds.
    function sail(u,v,z,w,h,pointed){
      const panel=(a,b)=>pt(u+w*(a-.5)*(1-.16*b),
        v+sy*(sin(PI*a)*(4+4*sin(PI*b))+1.2*sin(7*PI*a+b)*b),
        z-h*b+(pointed?18*Math.abs(a-.66)*b:5*sin(PI*a)*b)+a*(pointed?-5:3));
      const yardA=panel(0,0),yardB=panel(1,0);
      line(yardA,yardB,.78,cutwood,rail);
      for(let i=0;i<18;i++){
        const a=i/18,b=(i+1)/18;
        for(let j=0;j<7;j++){
          const v=j/7,t=(j+1)/7;
          quad(panel(a,v),panel(b,v),panel(b,t),panel(a,t),
            [0x145568,0x134e5d,0x135465,0x15576a][i%4],canvas);
        }
        line(panel(a,1),panel(b,1),.29,0xbc8c48,rail);
      }
      for(const a of [0,1])for(let j=0;j<7;j++)line(panel(a,j/7),panel(a,(j+1)/7),.33,patina,rail);
      if(pointed){
        const p=panel(.5,.63);
        crest(p[0],p[1]+.74,p[2],1.28,0xdbbc80);
        const tack=panel(12/18,1);
        loop(tack[0],tack[1]+.3,tack[2]+.35,.76,.19,gold);
        for(const a of [0,1])rope(panel(a,0),mast,1,.28);
      }
    }
    sail(39,off,mast[2]-5,82,near?41:58,false);
    sail(65,off+sy*24,near?53:55,39,near?34:42,true);
    const side=off+sy*27;
    crest(...pt(26,side,15),1.28);
    anchor(...pt(40,side+sy,21));

    // End of ramp meets the cutout in the bulwark. Mooring lines are
    // led around turned bollards seated in the adjacent rocks.
    const reach=off-25;
    const ramp=(u,t,lift=0)=>pt(u,3+t*(reach-3),2+20*t+lift);
    const steps=Math.ceil(reach/3);
    for(let i=0;i<steps;i++){
      const a=i/steps,b=(i+.95)/steps;
      quad(ramp(-10,a),ramp(-10,b),ramp(10,b),ramp(10,a),i%2?0xb48353:0xa77b4a,rail);
      quad(ramp(-10,b),ramp(-10,b,-1.2),ramp(10,b,-1.2),ramp(10,b),tar,oak);
    }
    for(const s of [-1,1]){
      line(ramp(10*s,0),ramp(10*s,1),1.21,cutwood,rail);
      line(ramp(10*s,0,.92),ramp(10*s,1,.92),.28,patina,brass);
      for(let i=0;i<=steps;i+=2)column(...ramp(9.9*s,i/steps,1.1),.42,.34,.36,strap,iron,6);
      const u=s<0?-51:27;
      const p=pt(u,near?20:11,7);
      column(p[0],p[1],0,4.1,3.1,14,0x825333,oak,10);
      for(const t of [1,3.5,5,7])column(p[0],p[1],p[2]+t,3.6,3.7,.86,t>6?patina:ropeTan,rail,10);
      rope([p[0],p[1],p[2]+5],pt(s<0?-50:40,off-21,s<0?34:21),near?9:4,.64,ropeTan);
      rope([p[0],p[1],p[2]+4],pt(s<0?-22:27,3,19),3,.54,ropeTan);
    }
    // A stern line to a second shore bitt on the rock above the wheel.
    const bitt=pt(-72,13,16);
    column(bitt[0],bitt[1],0,2.4,1.98,17,0x68472c,oak,8);
    for(const z of [13,14,16])column(bitt[0],bitt[1],z,2.48,2.48,.81,patina,brass,9);
    rope(bitt,pt(-50,off-16,35),4,.72);
    rope(bitt,pt(-51,near?20:11,13),3,.68);
  }
  return {gate,ship};
}
