// Decorative shipyard. The closed doors sit in the existing wall footprint.
// Everything seaward of them, including the gangplank, is render geometry.
import {carving} from "./watch-carving.js";
const {PI,sin,cos,hypot}=Math;
const teak=9,oak=15,rail=16,canvas=17,iron=18,brass=19,hull=29;
const tar=0x291e1a,strap=0x40393a,patina=0x85603d,gold=0xd69842,ropeTan=0xc79354;
// Local deck coordinates also drive contact shading in forest-materials.
export const deckCargo=[[-39,-11],[23,-10],[32,-12],[88,2]];

export function watchDock({quad,line,tube,column,block,lantern,barrel,hook,post,moving,waterlines}){
  const {crest,scroll,eye,anchor,hawser:rope}=carving({quad,tube});
  function loop(x,y,z,r,width,tint,m=brass,n=14){
    const at=i=>[x+r*cos(2*PI*i/n),y,z+r*sin(2*PI*i/n)];
    for(let i=0;i<n;i++)line(at(i),at(i+1),width,tint,m);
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
        brace(x+s*.95,front+1.24,z+1.17,s*14,0,.38,.21,patina,brass);
        for(const u of [1.8,5,11,14])tube([x+s*u,front+1.25,z],[x+s*u,front+1.66,z],.41,.32,gold,brass,6);
      }
      brace(x+s*.71,front+.1,5.6,0,h-11,1.14,.86,strap,iron);
      brace(x+s*1.35,front+1.1,h*.45,s*14,h*.39,2.23,1.11,0x9e673d,rail);
      brace(x+s*1.35,front+2.18,h*.45,s*2.7,h*.075,2.46,.39,strap,iron);
      brace(x+s*14.15,front+2.18,h*.807,1.59*s,h*.044,2.46,.39,strap,iron);
      const u=x+s*18.3;
      post(u,y,h+4,7.3);
      block(u,y,h+3.81,5.7,5.7,1.15,patina,brass,0,.24);
      block(u,y,h+4.85,4,4,1.92,0x765030,13,0,.86);
      column(u,y,h+6.78,.67,.49,.42,gold,13,7);
      block(u,y+4.21,h-5.8,5.27,.69,4.8,0x96643b,brass,0,.31);
      tube([u,y+4.5,h-3.46],[u,y+5.1,h-3.46],1.6,1.04,gold,13,9);
      hook(u,y+7.6,h-2.8,.216);
      rope([u,front+2,h*.41],[x,front+2.1,h*.39],.77,.57,ropeTan);
      // Three turns of the lashing at each end of the hawser.
      for(let i=0;i<3;i++)line([u+s*(i-1)*.84,front+1.5,h*.41-1.1],
        [u+s*(i-1)*.84,front+2.9,h*.41+.9],.38,0xab7740,rail);
    }
    for(let i=-8;i<8;i++){
      const a=i*2,b=a+2;
      // Oak coping closes the arch all the way back to the gangway.
      // An iron arris and the proud rivets separate it from the door.
      const sill=(u,v,d)=>[x+u,y+v,top(u)+d];
      quad(sill(a,-3.18,1.08),sill(b,-3.18,1.08),sill(b,3.5,1.08),sill(a,3.5,1.08),0x926441,rail);
      quad(sill(a,-3.18,-1),sill(b,-3.18,-1),sill(b,-3.18,1.08),sill(a,-3.18,1.08),strap,iron);
      if(i%4===0)line(sill(a,-3.18,1.14),sill(a,3.4,1.14),.21,strap,iron);
      for(const [dz,r,t,m] of [[-.35,1.81,0x6a4830,rail],[1.23,.54,0xc68a54,rail],[-1.85,.35,patina,13]]){
        line([x+a,front,top(a)+dz],[x+b,front,top(b)+dz],r,t,m);
      }
      if(i%2===0)tube([x+a,front+1.52,top(a)],[x+a,front+1.9,top(a)],.36,.27,gold,13,5);
    }
    crest(x,front+2,h+.68,1.43);
    const lock=h*.39;
    loop(x,front+2.6,lock-1.8,1.7,.41,gold);
    block(x,front+2.64,lock-5.8,4,1.61,3.5,0xc49451,brass,0,.45);
    tube([x,front+3.4,lock-3.85],[x,front+3.6,lock-3.85],.66,.47,tar,iron,7);
    tube([x,front+2.3,lock],[x,front+3.1,lock],1.02,.66,colors,canvas,6);
  }

  function ship(x,y,sx,sy){
    const near=sy>0,off=near?86:76,deckZ=near?31:37;
    const cutwood=0x785034;
    // The gunport, the gate and the entire gangway share local X = 0.
    // The belly rolls under near the water, with a gentler sheer amidships.
    const stations=[[-103,9,47],[-98,16,43],[-87,23,39],[-65,27,34],[-42,29,32],
      [-23,30,31],[-10,30,31],[10,30,31],[23,30,31],[44,29,31],[66,28,32],
      [86,26,34],[108,23,37],[128,18,40],[143,12,44],[159,.5,51]];
    if(!near)for(const station of stations)station[2]+=6;
    const pt=(u,v,h)=>[x-u*sx,y+v*sy,h];
    const shell=(i,s,t,d=0)=>{
      const [u,r,h]=stations[i];
      const width=r*(.86+.13*t+.073*sin(PI*t))+d;
      return pt(u+(t-1)*(u>112?(u-112)*.49:u< -64?(u+64)*.27:0),off+s*width,t*(h+1)-1);
    };
    const keel=s=>stations.map(([,,h],i)=>shell(i,s,1/(h+1)));
    waterlines.push(keel(1).concat(keel(-1).reverse()));
    // Interpolate the same sheer used by the planks to seat the cargo.
    const deckHeight=u=>{
      const i=stations.findIndex(q=>q[0]>u),a=stations[i-1],b=stations[i];
      return a[2]+(b[2]-a[2])*(u-a[0])/(b[0]-a[0]);
    };
    for(let i=1;i<stations.length;i++){
      const left=stations[i-1],right=stations[i];
      const deck=(station,t)=>pt(station[0],off+t*station[1]*.99,station[2]);
      const local=(station,t)=>[station[0],t*station[1]*.99];
      for(let j=-7;j<7;j++){
        const a=j/7,b=(j+1)/7;
        const uv=[local(left,a),local(left,b),local(right,b),local(right,a)];
        const tint=[0x72482f,0x805436,0x68442d,0x785134][(j+7+(i>>2))%4];
        quad(deck(left,a),deck(left,b),deck(right,b),deck(right,a),tint,teak,uv);
        // Beaded plank seams run right up to the gunwale, with no gaps
        // through to the water when looking down on the raised deck.
        const seam=(k,t)=>pt(k[0],off+t*k[1]*.99,k[2]+.025);
        quad(seam(left,a),seam(left,a+.006),seam(right,a+.006),seam(right,a),tar,rail);
      }
      for(const s of [-1,1]){
        const opening=left[0]===-10&&s===-1;
        const strake=(a,b,c,d,col,material)=>quad(shell(i-1,s,a,c),shell(i,s,a,c),shell(i,s,b,d),shell(i-1,s,b,d),col,material,
          [[left[0],a*8],[right[0],a*8],[right[0],b*8],[left[0],b*8]]);
        // The back of the hull is in the lee of the deck at all times.
        // Preserve the volume for shadows without hidden decorative strips.
        if(s!==sy)strake(0,1,.18,.01,0x262c34,hull);
        else for(let j=0;j<8;j++){
          strake(j/8,(j+.94)/8,.18,.01,[0x282c30,0x2a3036,0x303237,0x272d32][j%4],hull);
          strake((j+.94)/8,(j+1)/8,.01,.18,0x10141b,hull);
        }
        // Two riveted channels with a rolled upper lip and a recessed foot.
        if(s===sy)for(const t of [.305,.914]){
          strake(t-.084,t-.061,.31,.8,0x261815,iron);
          strake(t-.061,t,.8,.83,0x694431,4);
          strake(t,t+.011,.83,.3,0x89633e,13);
        }
        if(opening)continue;
        line(shell(i-1,s,1,.28),shell(i,s,1,.28),1.02,0x905e3d,rail);
        const a=shell(i-1,s,1),b=shell(i,s,1);
        const bays=Math.ceil((right[0]-left[0])/(s===sy?8:12));
        for(let j=0;j<bays;j++){
          const v=j/bays;
          const u=a[0]+(b[0]-a[0])*v,w=a[1]+(b[1]-a[1])*v,h=a[2]+(b[2]-a[2])*v;
          tube([u,w,h-.4],[u,w,h+5.1],.85,.67,0x704928,oak,6,false);
          column(u,w,h+4.8,1,.92,.6,gold,13,5);
          if(s===sy){
            // Bent straps follow the sheer underneath the pin rail.
            block(u,w+1.11,h-2.93,1.56,2.1,4.27,0x855634,13,0,.24);
            tube([u,w+2.13,h-1.64],[u,w+2.42,h-1.64],.41,.29,gold,13,5);
          }
        }
        a[2]+=4.8;b[2]+=4.8;
        line(a,b,.72,0x95623b,rail);
        if(s===sy){
          const lip=q=>[q[0],q[1]+.53,q[2]+.32];
          line(lip(a),lip(b),.23,0xcb9555,13);
        }
      }
    }
    const stern=(s,t)=>shell(0,s,t);
    quad(stern(-1,0),stern(1,0),stern(1,1),stern(-1,1),0x30261e,hull);

    // Deck cargo, pin rails, rigging and the dipped bowsprit.
    for(const [u,v] of deckCargo){
      barrel(...pt(u,off+v,deckHeight(u)-.32));
    }
    const face=(u,h,d)=>pt(u,off+sy*d,h);
    // The landing opens through the bulwark. The two lanterns hang on
    // short iron arms above the oak cheeks of the gangway.
    for(const s of [-1,1]){
      block(...pt(s*14,off-30.5,10),8.9,3.8,deckZ-10,0x563320,oak,0,.52);
      for(const u of [9.6,18.3]){
        const p=pt(u*s,off-31.4,9);
        block(...p,1.58,3.85,deckZ-7,strap,iron,0,.29);
        for(const z of [11,25,deckZ-1])block(p[0],p[1],z,1.85,4.14,.86,patina,brass,0,.22);
      }
      for(const z of [10,deckZ-1])block(...pt(s*14,off-31.7,z),10.1,3.61,1.9,cutwood,rail,0,.38);
      hook(...pt(s*13.4,off-33,deckZ+7.5),.179);
      block(...pt(s*13.9,off-32.51,11.31),6.7,.64,1.05,0x92603e,13,0,.2);
    }
    tube(pt(124,off,38),pt(184,off,62),1.85,.62,0xa26b39,rail,8);
    rope(pt(183,off,62),pt(150,off,36),4,.33,ropeTan);
    const mast=pt(39,off,near?104:106);
    tube(pt(39,off,31),mast,2.36,1.17,0x69412a,oak,10);
    for(const h of [1,3,5])column(...pt(39,off,deckZ+h),3.24,2.91,1,h===3?gold:strap,h===3?brass:iron,9);
    for(const s of [-1,1]){
      rope(mast,pt(104,off+s*16,36),4,.32);
      rope(mast,pt(-58,off+s*23,34),7,.4);
      rope(pt(39,off,mast[2]-16),pt(137,off+s*9,43),6,.22);
    }
    // A broad, wind-filled sail and a pointed heraldic sail draped over
    // the gunwale. Both use a two-dimensional grid of actual folds.
    function sail(u,v,z,w,h,pointed){
      const panel=(a,b)=>pt(u+w*(a-.5)*(1-.16*b),
        v+sy*(sin(PI*a)*(4+4*sin(PI*b))+1.2*sin(7*PI*a+b)*b),
        z-h*b+(pointed?18*Math.abs(a-.66)*b:5*sin(PI*a)*b)+a*(pointed?-5:3));
      const yardA=panel(0,0),yardB=panel(1,0);
      line(yardA,yardB,.78,cutwood,rail);
      // Bind hem, embroidered crest and tack to the same wind field.
      moving(z);
      for(let i=0;i<18;i++){
        const a=i/18,b=(i+1)/18;
        for(let j=0;j<7;j++){
          const v=j/7,t=(j+1)/7;
          quad(panel(a,v),panel(b,v),panel(b,t),panel(a,t),
            [0x145568,0x134e5d,0x135465,0x15576a][i%4],canvas,
            pointed?null:[[2+a,v],[2+b,v],[2+b,t],[2+a,t]]);
        }
        line(panel(a,1),panel(b,1),.29,0xbc8c48,rail);
      }
      for(const a of [0,1])for(let j=0;j<7;j++)line(panel(a,j/7),panel(a,(j+1)/7),.33,patina,rail);
      if(pointed){
        // Brocade follows the folds, including when the wind bends the hem.
        for(const s of [-1,1]){
          const stitch=(x,y,d)=>{
            const q=panel(.56+s*x,.75-y);
            q[1]+=.31+d;
            return q;
          };
          scroll(stitch,[[.0,0,.012],[.064,.07,.017],[.166,.101,.017],[.218,.066,.015],
            [.2,.032,.011],[.165,.046,.006]],0xc5a158);
          scroll(stitch,[[.03,.024,.01],[.101,-.008,.014],[.12,.021,.005]],0xc5a158);
        }
        const tack=panel(12/18,1);
        loop(tack[0],tack[1]+.3,tack[2]+.35,.76,.19,gold);
      }
      moving(0);
      if(pointed)for(const a of [0,1])rope(panel(a,0),mast,1,.28);
    }
    sail(near?55:39,off,mast[2]-5,near?64:69,near?55:61,false);
    sail(132,off+sy*22,60,31,40,true);

    // Gilt relief runs along the camera-facing broadside in both berths.
    crest(...face(65,near?19:26.8,30.1),3.91,true);
    anchor(...face(109,near?26:31,25.9));
    const filigree=(u,h,d)=>face(-61+u,h+4,28.6+d+.061*u);
    scroll(filigree,[[-12,25,.14],[-9,22,.58],[-4,19,.78],[0,14,.82],[3,12,.87],
      [6,14,.91],[5,17,.94],[2,17,.7],[1.8,15.2,.26]]);
    scroll(filigree,[[-8,17,.09],[-4,15,.41],[1,11,.5],[6,10,.09]]);
    // The two ropes clear the bridge handrails even at their lowest point.
    for(const s of [-1,1]){
      const ring=near?pt(s<0?-29:94,off-(s<0?30:24.9),deckHeight(s<0?-29:94)+1.4):
        s<0?face(-29,deckZ-2.8,31.25):face(94,deckZ-6,26.35);
      if(near){
        column(ring[0],ring[1],ring[2]-2.1,1.58,1.13,3.7,tar,oak,8);
        column(ring[0],ring[1],ring[2]+1.6,1.86,1.76,.7,gold,brass,8);
      }else eye(...ring,3.82);
      const u=s<0?-58:46,top=s<0?17.7:14.8;
      const p=pt(u,11,0);
      column(...p,3.78,2.59,top,0x69422a,oak,10);
      for(const z of [-5,-3.6,-2.36,-.87]){
        column(p[0],p[1],top+z,3.16,3.36,.98,z===-5?strap:z===-.87?gold:ropeTan,z===-5?iron:z===-.87?brass:rail,10);
      }
      column(p[0],p[1],top,2.4,2.12,.52,tar,rail,10);
      const winding=i=>[p[0]+2.44*cos(i*PI/6),p[1]+2.44*sin(i*PI/6),top-.54+i*.085];
      for(let j=0;j<20;j++){
        tube(winding(j),winding(j+1),.54,.56,ropeTan,rail,5,false);
      }
      const tie=[p[0],p[1],top+.36];
      rope(tie,[ring[0],ring[1]+(near?0:1.6),ring[2]],near?3.9:4.7,1.08,ropeTan);
    }

    // One straight, continuous grade. The far end sits flush with the
    // sheer line at the opening. Rope posts follow that same surface.
    const reach=off-28;
    block(...pt(0,8,-1.3),35,13,3.8,tar,rail,0,.42);
    const ramp=(u,t,lift=0)=>pt(u*(2.18-1.18*t),3+t*(reach-3),2.6+(deckZ-2.4)*t+lift);
    const steps=Math.ceil(reach/2.3),width=8.67;
    for(let i=0;i<steps;i++){
      const a=i/steps,b=(i+.94)/steps,c=(i+1)/steps;
      const tone=[0x93603c,0x805034,0x926541,0x805537,0x745036][i%5];
      quad(ramp(-width,a),ramp(-width,b),ramp(width,b),ramp(width,a),tone,6,
        [[-width,i],[-width,i+1],[width,i+1],[width,i]]);
      quad(ramp(-width,b),ramp(-width,c,-.29),ramp(width,c,-.29),ramp(width,b),0x382417,rail);
      quad(ramp(-width,c,-.29),ramp(-width,c),ramp(width,c),ramp(width,c,-.29),tar,oak);
    }
    block(...ramp(0,1,-.38),22,2.8,.72,strap,iron,0,.19);
    block(...ramp(0,1,.29),19,.35,.15,patina,brass);
    for(const s of [-1,1]){
      const edge=width*s;
      line(ramp(edge,0),ramp(edge,1),1.14,cutwood,rail);
      line(ramp(edge,0,.86),ramp(edge,1,.86),.25,patina,brass);
      let prev;
      for(let j=0;j<=6;j++){
        const [u,v,h]=ramp(edge,j/6);
        const postTop=near?6.78:9.31;
        block(u,v,h-.83,1.81,1.81,postTop+1.74,0xa36b3f,oak,0,.29);
        block(u,v,h+.71,2.03,2.03,1.46,strap,iron,0,.22);
        column(u,v,h+postTop,1.24,1.12,.92,gold,13,7);
        column(u,v,h+postTop-2.16,1.1,1.05,.64,patina,13,6);
        tube([u,v+.97,h+2.86],[u,v+1.23,h+2.86],.27,.21,gold,13,5);
        const tie=[u,v,h+postTop-.33];
        if(prev){
          rope(prev,tie,.95,.43,ropeTan);
          rope([prev[0],prev[1],prev[2]-3.2],[u,v,tie[2]-3.2],.88,.21,ropeTan);
        }
        prev=tie;
      }
    }
  }
  return {gate,ship};
}
