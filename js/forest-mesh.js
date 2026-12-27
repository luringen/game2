import {buildQuay,RISE} from "./quay-geometry.js";
import {cedar,fir,berry,fern,shrub,sedge,caps,torch,banner,groveInstances} from "./forest-groves.js";
import {dressing,glowGrid} from "./forest-dressing.js";
import {tidalGate,gateFrame} from "./harbor-shrines.js";
import {vaultYard} from "./forest-vault.js";
import {watchReef} from "./watch-reef.js";

// Chart-space masonry. These are rendering materials, never physics layers.
// Kinds 1, 2 and 3 are the quay's metal, timber and lantern glass.
const brass=0xc38d49,iron=0x203046,slate=0x657894,trim=0x96a6b9;
const {sin,cos,PI}=Math,tau=PI*2;
const rock=21,moss=22,stone=23,rune=24,ground=25,leaf=26,brine=28;

// Use the fixed camera projection for plant contact shade.
// R is projected plant shade. G stores proximity to the actual waterline
// in chart space. Bake once in the forest worker, never trace on a frame.
function rootShade(plantings,waterlines,width,height){
  const data=new Uint8Array(width*height*2);
  for(const [id,x,y,z,w,h] of plantings){
    if(id===banner)continue;
    const r=w*(id<=fir?.48:.61),d=h*(id<=fir?.15:.37);
    const v=y-z*RISE-.04*h;
    for(let b=Math.max(0,Math.floor(v-d));b<=v+d&&b<height;b++){
      const fall=1-((b+.5-v)/d)**2;
      for(let a=Math.max(0,Math.floor(x-r));a<=x+r&&a<width;a++){
        const k=Math.max(0,fall-((a+.5-x)/r)**2);
        const i=2*(b*width+a);
        data[i]=Math.max(data[i],Math.round(255*k*k));
      }
    }
  }
  const range=9;
  for(const path of waterlines){
    let [x,y]=path.at(-1);
    for(const [u,v] of path){
      const dx=u-x,dy=v-y,len2=dx*dx+dy*dy||1;
      const l=Math.max(0,Math.floor(Math.min(x,u)-range)),r=Math.min(width,Math.max(x,u)+range);
      const t=Math.max(0,Math.floor(Math.min(y,v)-range)),b=Math.min(height,Math.max(y,v)+range);
      for(let j=t;j<b;j++)for(let i=l;i<r;i++){
        const a=i+.5-x,c=j+.5-y;
        const k=Math.max(0,Math.min(1,(a*dx+c*dy)/len2));
        const d=Math.sqrt((a-k*dx)**2+(c-k*dy)**2);
        const p=2*(j*width+i)+1;
        data[p]=Math.max(data[p],Math.round(255*(1-d/range)));
      }
      x=u;y=v;
    }
  }
  return {data,width,height};
}

export function forestMesh(layout){
  const world=layout[7],S=world.scale,[cx,cy]=world.objective.map(n=>n/S);
  const batches=[],foliage=[],magic=[],spores=[],glimmers=[];
  const crystals=[],capLights=[],glass=[],waterlines=[];
  let seed=381,shadowEnd,solidEnd;
  const gates={poses:world.runes.map((_,i)=>gateFrame(world,i))};
  const rand=()=> (seed=seed*16807%2147483647)/2147483647;
  const tone=colors=>colors[Math.floor(rand()*colors.length)];

  function build(parts,index){
    const {quad,block,tube,line,column,lamp,lights}=parts;
    const decor=dressing({...parts,cx,cy,plant,ivy,lantern,crystals});
    const yard=vaultYard({...parts,plant,lantern,waterlines});
    const reef=watchReef({...parts,crystals,waterlines});
    function lantern(x,y,z,k){
      lamp(x,y,z,k);
      // Quay geometry emits four vertices per six quad indices.
      glass.push({x,z,k,end:index()/6*4});
    }
    function section(x,y,w,h,fn){
      const start=index();
      fn();
      batches.push({x:x*S,y:y*S,w:w*S,h:h*S,start,count:index()-start});
    }
    function plant(id,x,y,z,size,height=size,flip=rand()<.5){
      foliage.push([id,x,y,z,size,height,flip]);
      if(id===caps){
        spores.push([x,y-RISE*(z+height*.56),size]);
        capLights.push([x,y,z+height*.64,size*1.14]);
      }
      if(id<=fir)glimmers.push([x,y-RISE*(z+height*.27),size]);
    }
    // Sample the understorey independently of the masonry seed. Ferns
    // spill off high ledges, flowering and berry bushes grow at the toe.
    function tuft(x,y,z,w,h,flip=rand()<.5){
      const variant=Math.abs(Math.floor(x*19+y*13+z*37))%11;
      const options=z>3?[fern,shrub,sedge,fern,berry]:[berry,fern,shrub,sedge,torch,fern];
      const id=options[variant%options.length];
      const k=id===sedge?.82:id===torch?.93:1;
      plant(id,x,y,z,w*k,h*k,flip);
    }
    // Let ivy spill down joints. Tilt and fold each leaf to catch a
    // different amount of light from the nearby sconces.
    function ivy(x,y,z,length){
      for(let j=0;j<3;j++){
        let p=[x+j*2.7,y,z];
        const n=Math.floor(length*(.4+rand()*.63)/1.8);
        for(let i=0;i<n;i++){
          const q=[p[0]+rand()*1.7-.85,p[1]+.27,p[2]-1.8];
          line(p,q,.17,0x526131,2);
          const dx=(i%2?1:-1)*(.78+rand()*1.16);
          const col=tone([0x5c8a47,0x436e4c,0x799548,0x3d8662]);
          const a=[q[0]+dx,q[1]+.46,q[2]+1.21];
          const b=[q[0]+dx*.08,q[1]+.61,q[2]+.12];
          const fold=[q[0]+dx*.67,q[1]+.99,q[2]+.55];
          const tip=[q[0]+dx*1.34,q[1]+.7,q[2]-1.1];
          const [l,r]=dx<0?[a,b]:[b,a];
          quad(p,l,tip,fold,col,leaf);
          quad(p,fold,tip,r,col-0x101007,leaf);
          p=q;
        }
      }
    }
    function sconce(x,y,z){
      column(x,y,z-4,5.9,4.35,5,0x516071,stone,8);
      column(x,y,z,4.5,5,1.3,brass,1,8);
      lantern(x,y,z+1.3,.32);
      lights.at(-1)[1]+=3.3;
    }
    // A chipped, sloping shelf with continuous side faces. Each ring
    // shares vertices with the courses above and below it.
    function shelf(x,y,w,d,z,h,wet=false,face=rock){
      const shift=(rand()-.5)*.24,tilt=(rand()-.5)*.28;
      const shape=[[-.68,-1],[.35,-1],[.9,-.72],[1,.21],[.72,.91],
        [.26,1],[-.65,.92],[-1,.47],[-.94,-.58]];
      const rim=shape.map(([a,b])=>[a*(.88+rand()*.23),b*(.89+rand()*.2),rand()*.11-.06]);
      function course(t,r){
        return rim.map(([a,b,e])=>[x+w*.5*(a*r+t*shift),y+d*.5*(b*r+t*tilt),
          z+h*t*(1+e+a*shift*.4+b*tilt*.23)]);
      }
      const foot=course(0,1.08),belly=course(.32,1),lip=course(.91,.9),top=course(1,.76);
      const cap=tone([0x657e92,0x8294aa,0x71899c,0x678094]);
      const wall=tone([0x495b73,0x435877,0x50687c,0x3b566a]);
      if(face===brine&&Math.abs(x-cx)>345&&Math.abs(y-cy)>404){
        // Clear outlying skerries from the channel without shifting
        // the deterministic vegetation seed along the rest of the coast.
        if(w<23&&Math.abs(y-cy)>535)return;
        return reef.ledge(x,y,w,d,z,h,rim,tilt,shift,wall,cap);
      }
      const mid=[x+shift*w*.5,y+tilt*d*.5,z+h*1.04];
      for(let i=0;i<rim.length;i++){
        const j=(i+1)%rim.length;
        quad(foot[i],foot[j],belly[j],belly[i],0x384657,face);
        quad(belly[i],belly[j],lip[j],lip[i],i%3?wall:0x55647c,face);
        quad(lip[i],lip[j],top[j],top[i],cap,rock);
        quad(top[i],top[j],mid,mid,cap,wet?moss:rock);
      }
      return mid;
    }

    // Stagger the bond and raise the end stones. End piers also provide
    // light on the side of the ruin facing into each fighting area.
    function parapet(x,y,w,d,z,lit){
      const vertical=d>w,L=Math.max(w,d),D=Math.min(w,d);
      const pt=(i,j)=>vertical?[x-j,y+i]:[x+i,y+j];
      const brick=(u,v,b,a,t,h,color,bevel=.68,m=stone)=>
        block(...pt(u,v),b,a,t,h,color,m,vertical?PI/2:0,bevel);
      brick(0,0,z-1,L,D,5,0x38465c);
      brick(0,0,z+3,L-.4,D*.91,2.1,slate);
      const n=Math.max(2,Math.round(L/14));
      for(let j=0;j<3;j++){
        for(let i=0;i<n+j%2;i++){
          const a=Math.max(0,i-.5*(j%2)),b=Math.min(n,i+1-.5*(j%2));
          const u=((a+b)/n-1)*L*.5;
          const missing=j===2&&Math.abs(u)<L*.24&&rand()<.46;
          brick(u,0,z+5+j*5.2,L*(b-a)/n-.15,D*.76+rand(),missing?2.6:5.2,
            tone([0x596981,0x6a7892,0x546a82,0x637b8d]));
          if(j===2&&!missing)brick(u,0,z+20.5,L*(b-a)/n-.1,D*.93,2.38,0x8793a7,.5);
        }
      }
      for(const q of [-1,1]){
        const u=(L/2-6)*q;
        brick(u,0,z,12,D,25,0x526479);
        brick(u,0,z+21.6,13,D+1,1.5,iron,.24);
        brick(u,0,z+23,14,D+1.4,1.5,brass,.3,1);
        brick(u,0,z+24.5,14.4,D+1.8,3,trim);
        brick(u,0,z+27,11.8,D,2.2,0x536e78);
        if(lit&&q===Math.sign(x-cx)){
          if(z>0)lantern(...pt(u,0),z+29,.32);
          else{
            const [px,py]=pt(u,vertical?Math.sign(x-cx)*(D*.5+3.45):D*.52);
            block(px,py,0,9,10,9,slate,stone,0,.7);
            sconce(px,py,12);
          }
        }else{
          tuft(...pt(u,5),z+28,11+rand()*5,8+rand()*3);
          if(!vertical)ivy(x+u-3,y+D*.58,z+27,20);
        }
      }
      if(!vertical)ivy(x+L*.08,y+D*.48,z+22,16);
    }

    function roots(x,y,z,reach){
      for(let a=0;a<5;a++){
        let p=[x,y,z+1];
        const turn=.24+rand()*2.68;
        for(let k=1;k<=5;k++){
          const t=k/5,angle=turn+.18*sin(k*1.4+a);
          const next=[x+cos(angle)*reach*t,y+sin(angle)*reach*t*.62,z*(1-t*t)+rand()*1.4];
          tube(p,next,1.8-t*1.55,1.55*(1-t),0x554341,2,5,false);p=next;
        }
      }
    }

    // Narrow, uneven skirts of slate chips and bent, tapered blades. Use a
    // separate seed so dressing a seam doesn't move the trees or lamp posts.
    function verge(x,y,w,d){
      let state=Math.floor(x*853+y*419)+1;
      const noise=()=> (state=state*16807%2147483647)/2147483647;
      const sides=[[0,d/2,w,0],[w/2,0,d,1],[-w/2,0,d,-1]];
      for(const [u,v,span,side] of sides){
        for(let i=4+noise()*9;i<span;i+=9+noise()*14){
          const bias=i-span*.5;
          const a=x+u+(side?side*1.6:bias),b=y+v+(side?bias:2);
          const tint=noise()>.52?0x468342:0x81923c;
          if(noise()>.39){
            const r=1+noise()*1.7;
            column(a,b,-.2,r,r*.75,.7+noise()*1.5,0x697986,rock,5);
            column(a+r,b+1,-.2,r*.59,r*.42,.97,0x4c6069,moss,5);
          }
          const height=1.5+noise()*4;
          for(let k=0;k<14;k++){
            const t=k/13-.5,h=height*(1.15-Math.abs(t))*(.44+noise()*.76);
            const px=a+t*10,py=b+noise()*3,lean=t*6+noise()*2-1;
            const bend=[px+lean*.34-.24,py-.19,h*.63];
            const ridge=[bend[0]+.51,py+.18,h*.62];
            const tip=[px+lean,py+noise()-.6,h];
            const p=[px-.36,py,0],q=[px+.36,py,0];
            quad(q,p,bend,ridge,0x2a503a,leaf);
            quad(ridge,bend,tip,tip,k%3?tint:0x659681,leaf);
          }
        }
        // Fallen leaves just outside the footing break up the mortar.
        // Keep them in the wall's opaque batch, folded along the midrib.
        for(let i=0;i<span*.085;i++){
          const bias=(noise()-.5)*span,drift=6+noise()*15;
          const a=x+u+(side?drift*side:bias),b=y+v+(side?bias:drift);
          const angle=noise()*tau,size=.65+noise()*1.23;
          const dx=cos(angle)*size,dy=sin(angle)*size;
          const p=[a-dx,b-dy,.14],q=[a+dx,b+dy,.42],ridge=[a,b,.51];
          const tint=noise()>.23?0x516b23:0x8c6726;
          quad(p,[a-.24*dx+.39*dy,b-.24*dy-.39*dx,.12],q,ridge,tint,leaf);
          quad(q,[a-.24*dx-.39*dy,b-.24*dy+.39*dx,.15],p,ridge,tint-0x1e1e10,leaf);
        }
      }
    }

    // An unbroken spine under the broken faces seals the joins between
    // neighbouring cliff sections. Grow the smaller ledges out of its toe.
    function crag(x,y,w,d,kind){
      const high=kind==="cliff",grove=kind==="grove";
      const height=high?28+rand()*6:grove?14:19+rand()*6;
      block(x,y,-1,w*.91,d*.87,height*.57,0x374659,rock,0,3.8);
      const crown=shelf(x,y,w,d,-1,height,true);
      const count=Math.ceil(w/19);
      for(let i=0;i<count;i++){
        const u=x+w*((i+.5)/count-.5),v=y+d*(.36+rand()*.05);
        const h=height*(.55+rand()*.59);
        const ledge=shelf(u,v,w/count+4,d*.31,-.8,h,rand()<.54);
        if(rand()<.72)tuft(ledge[0],ledge[1]+1,ledge[2]-.7,14+rand()*8,9+rand()*6);
        if(i%2===0)ivy(u-3,v+d*.17,h-2,h*.74);
        for(let j=0;j<2;j++){
          const a=u+(rand()-.5)*16,b=y+d*.46;
          shelf(a,b,6+rand()*10,7+rand()*6,-1,4+rand()*7,true);
          tuft(a+4,b+8,0,12+rand()*10,8+rand()*7);
        }
      }
      if(high){
        const side=Math.sign(x-cx);
        for(let j=0;j<3;j++){
          const v=y+d*(j-1)*.32;
          shelf(x+side*w*.38,v,17+rand()*6,d*.48,0,17+rand()*17,true);
        }
      }else if(grove){
        const side=Math.sign(x-cx),windward=side*Math.sign(y-cy)>0;
        const spur=Math.abs(x-cx)<100,entry=Math.abs(x-cx)>400&&Math.abs(y-cy)>380;
        const u=x-side*(entry?10:3),v=y+5;
        roots(u,v,height,w*.57);
        const species=windward!==entry?cedar:fir;
        const span=(entry?48:spur?59:63)+rand()*8;
        plant(species,u,v,crown[2]-1,span,span*((species===cedar?.76:.85)+rand()*.1),side>0);
        tuft(x+side*w*.32,y+6,height,19,15);
        plant(caps,x+side*(w*.5+4),y+5,0,13,12);
      }else{
        tuft(crown[0]-w*.25,crown[1]-2,crown[2]-.6,16,11);
        plant(sedge,crown[0]+w*.27,crown[1]+1,crown[2]-.8,13,9,x<cx);
      }
      decor.outcrop(x,y,w,d,crown[2],kind);
      if(!grove&&rand()<.4)plant(caps,x+w*.29,y+d*.49+10,0,12,10);
    }

    function pylon(x,y){
      block(x,y,0,20,20,6,0x35485f,stone,0,1.2);
      block(x,y,6,18,18,3,trim,stone,0,.7);
      column(x,y,8,9,7.6,29,0x50687f,stone,8);
      for(const z of [9,31,36]){
        column(x,y,z,9.3,9.3,1.9,iron,1);
        column(x,y,z+1.9,9.2,9,.72,brass,1);
      }
      for(const sign of [-1,1]){
        line([x+sign*3.4,y+8.1,13],[x+sign*3.4,y+7.5,31],.46,brass);
        line([x,y+8.2,15],[x+sign*2.7,y+8.2,22],.48,0x19cec4,rune);
        line([x,y+8.2,29],[x+sign*2.7,y+8.2,22],.48,0x19cec4,rune);
      }
      column(x,y,38,10,8.5,3,trim,stone);
      column(x,y,41,7.8,6,1.6,brass,1);
      column(x,y,42,1.6,4.6,7,0x1afbf2,rune,5);
      column(x,y,49,4.6,.15,9,0x72fffd,rune,5);
      for(let j=0;j<5;j++){
        const a=tau*j/5;
        tube([x+5*cos(a),y+5*sin(a),42],[x+6*cos(a),y+6*sin(a),50],1.3,.24,brass,1,5);
      }
      magic.push([x*S,y*S,48*S,1]);
    }
    function gate(sign){
      // Register each tread on the existing flat chart. The raised courses
      // meet at their projected noses even on the opposite stair.
      for(let j=0;j<10;j++){
        const h=1.6+(sign<0?j:9-j)*1.6,v=cy+sign*(129+j*5.45)+h*RISE,w=53-j*.71;
        const cols=6+(j%2);
        for(let i=0;i<cols;i++){
          const a=Math.max(0,i-.5*(j%2)),b=Math.min(6,i+1-.5*(j%2));
          const u=cx+w*((a+b)/6-1),span=2*w*(b-a)/6;
          block(u,v,0,span-.075,5.7,h,tone([0x7487a1,0x8496ac,0x70849c,0x7f97a6]),stone,0,.45);
          block(u,v+2.52,h-.86,span-.2,.85,.85,0xa0b2bd,stone,0,.16);
        }
        for(const q of [-1,1]){
          const u=cx+q*w;
          block(u,v,0,6,5.6,h+3.1,0x415572,stone,0,.41);
          block(u,v,h+3.1,1,5.55,.29,brass,1);
        }
      }
      for(const q of [-1,1]){
        const v=cy+sign*156;
        pylon(cx+q*59,v+4);
        parapet(cx+q*97,v,58,14,26,true);
        plant(banner,cx+q*93,v+12,31,33,37,q<0);
        plant(fern,cx+q*75,v+10,29,21,15);
        plant(caps,cx+q*68,v+26,1,14,12);
        plant(sedge,cx+q*61,v+25,0,15,12);
        plant(fern,cx+q*133,v-3,26,27,17);
        plant(shrub,cx+q*144,v+4,25,24,15);
        const a=cx+q*74;
        block(a,v+23,-1,12,11,12,0x5a677b,stone,0,.89);
        sconce(a,v+24,14);
        plant(berry,a+q*8,v+30,0,18,14);
        plant(fern,a-q*8,v+28,0,16,12);
      }
    }

    // Place foliage and real shadow-casting lights in the same frame
    // as the instanced stonework. Keep the low shore outside the footpad.
    function dressGate([x,y,c,s]){
      const at=(u,v)=>[x/S+c*u-s*v,y/S+s*u+c*v];
      for(const q of [-1,1]){
        const lamp=at(q*32,-9);
        column(...lamp,0,5.1,4.7,5,0x596566,stone,8);
        lantern(...lamp,5,.31);
        lights.at(-1)[3]*=.62;
        const foot=at(q*43,-17);
        decor.pier(...foot,0,10,Math.atan2(s,c)+.17*q,true);
        decor.vein(...at(q*45,-15),11,false,.96);
        plant(shrub,...at(q*42,-5),0,17,13);
        plant(fern,...at(q*34,-4),0,16,11);
        plant(fern,...at(q*21,-20),51,16,11);
        plant(sedge,...at(q*28,-16),42,11,12);
      }
    }

    // Keep each quadrant's original landscape seed independent of how
    // many boards, lights or leaves the replacement vault wall needs.
    const moorings=[];
    const landscape=[1791392516,1120172727,479264828,300996894];
    for(const [a,b,r,h,kind] of world.cover){
      const x=a/S,y=b/S,w=r/S,d=h/S;
      if(kind==="base"){
        const sx=Math.sign(x-cx),sy=Math.sign(y-cy);
        const i=world.bases.findIndex(base=>base.side===-sx&&base.approach===-sy);
        const chest=world.bases[i].chest.map(n=>n/S);
        const colors=parseInt(world.bases[i].color.slice(1),16);
        section(x,y,w/2+12,d/2+101,()=>yard.build(x,y,w,d,sx,sy,chest,colors));
        if(w>30&&w<=55)moorings.push([x,y,sx,sy]);
        seed=landscape[i];
        continue;
      }
      section(x,y,w/2+25,d/2+78,()=>{
        if(kind==="ruin"){
          parapet(x,y,w,d,0,true);
          tuft(x-w*.28,y+d*.49+3,0,16,12);
          tuft(x+w*.25,y+d*.48+4,0,15,12);
          decor.masonry(x,y,w,d);
        }else crag(x,y,w,d,kind);
        verge(x,y,w,d);
      });
    }
    for(const [x,y,sx,sy] of moorings){
      section(x-sx*39,y+sy*86,155,130,()=>{
        reef.breakwater(x,y,sx,sy);
        yard.ship(x,y,sx,sy);
      });
    }
    for(const sign of [-1,1]){
      section(cx,cy+sign*155,175,84,()=>gate(sign));
      section(cx+sign*289,cy+604,55,80,()=>decor.flotsam(sign));
    }
    for(const pose of gates.poses){
      section(pose[0]/S,pose[1]/S,62,107,()=>dressGate(pose));
    }
    seed=864896004; // Keep the coastline independent of the four gate gardens.
    // Close the shelf along the outer shore, keeping portal approaches clear.
    const rim=layout[0][0];
    let lastX=-100,lastY=-100;
    for(let i=0;i<rim.length;i++){
      const [ax,ay]=rim[i].map(n=>n/S),[bx,by]=rim[(i+1)%rim.length].map(n=>n/S);
      const dx=bx-ax,dy=by-ay,d=Math.hypot(dx,dy),n=Math.ceil(d/30);
      for(let j=0;j<n;j++){
        const shoreX=ax+dx*(j+.5)/n,shoreY=ay+dy*(j+.5)/n;
        // Keep the seaward shelf under the sill of each timber wall.
        const quay=Math.abs(shoreX-cx)>428&&Math.abs(shoreY-cy)>435;
        const reachOut=quay?19:10;
        const x=shoreX+dy/d*reachOut,y=shoreY-dx/d*reachOut;
        const u=Math.abs(x-cx),v=Math.abs(y-cy);
        const atDock=u>345&&v>404,underBridge=v>525&&Math.abs(u-469)<21;
        const mooring=v>530&&u>406&&u<504;
        const h=(7+rand()*12)*(underBridge?.16:mooring?.36:quay&&u<548?.79:1);
        const sill=atDock&&v>556&&u<540;
        const rockX=atDock&&u>548?x-Math.sign(x-cx)*5:x;
        const rockY=sill?y-Math.sign(y-cy)*11:y;
        section(rockX,rockY,atDock?57:46,atDock?85:52,()=>{
          const cap=shelf(rockX,rockY,36+rand()*5,(sill?13:34)+rand()*5,-1,h,true,brine);
          const reach=14+rand()*9,px=x+dy/d*reach,py=y-dx/d*reach;
          if(rand()<.69){
            shelf(px,py,12+rand()*9,14+rand()*9,-2,5+rand()*7,false,brine);
            shelf(px+dy/d*6+5,py-dx/d*5,9,10,-1,4.7,false,brine);
          }
          // No trees behind portal arches, corner flags or
          // camp walls. The near shore uses low grass for visibility.
          const clear=u<136||v<105||u>408&&v>399||y>cy+480||
            u>524&&(v<308||Math.abs(v-355)<41)||v>495&&u>144&&u<340;
          const headland=atDock&&Math.abs(u-370)<2&&v>520;
          if(headland){
            const side=Math.sign(x-cx);
            reef.pine(cap[0]+side*4,cap[1]-1,cap[2]-.7,side);
            reef.fern(cap[0]-5,cap[1]+6,cap[2]-.7,.91,y);
          }
          if(!clear&&Math.hypot(x-lastX,y-lastY)>38&&rand()<.84){
            const span=52+rand()*16,species=rand()<.48?cedar:fir;
            const height=span*((species===cedar?.74:.82)+rand()*.1);
            const flip=rand()<.5;
            if(!atDock)plant(species,x,y,h-1,span,height,flip);
            lastX=x;lastY=y;
          }else{
            if(rand()<.72){
              const w=18+rand()*9,d=12+rand()*7,flip=rand()<.5;
              if(!atDock)tuft(x,y,h-1,w,d,flip);
              else if(!headland&&!mooring)reef.fern(...cap,w/22,x+y);
            }
            if(rand()<.17){
              const flip=rand()<.5;
              if(!atDock)plant(caps,x-5,y+7,h-3,10,9,flip);
              else if(!mooring)reef.bloom(cap[0]-4,cap[1]+6,cap[2]-.6,.79);
            }
          }
        });
      }
    }
    solidEnd=index();
    // Small lobed shadow hulls avoid rectangular shadows on alpha cards.
    for(const [id,x,y,z,w,h] of foliage)if(id<=fir){
      for(let j=-1;j<=1;j++){
        const a=x+j*w*.24,b=y-.06*h;
        column(a,b,z+h*(.62-.13*Math.abs(j)),w*.18,w*.12,h*.18,slate,rock,6);
      }
    }
    // Shadow-only arch hulls. The visible gate has one vertex/index range
    // shared by all four instances and never enters a static shadow bake.
    for(const [x,y,c,s] of gates.poses){
      const at=(u,h)=>[x/S+c*u+s*20,y/S+s*u-c*20,h];
      for(const q of [-1,1])block(...at(q*28,0),10.7,11,30,slate,stone,Math.atan2(s,c));
      const arc=i=>at(28*cos(i*PI/10),29+28*sin(i*PI/10));
      for(let j=0;j<10;j++)tube(arc(j),arc(j+1),5.5,5.5,slate,stone,6,false);
    }
    shadowEnd=index();
    gates.start=index();
    parts.moving(1);
    tidalGate(parts);
    parts.moving(0);
    gates.count=index()-gates.start;
    const w=layout[2]/S,h=layout[5]/S;
    section(w/2,h/2,w/2,h/2,()=>quad([0,0,0],[w,0,0],[w,h,0],[0,h,0],0xffffff,ground,
      [[0,0],[1,0],[1,1],[0,1]]));
    for(const light of lights)for(let i=0;i<3;i++)light[i]*=S;
    // The quay lamp is authored in world units, our gate lamps in chart units.
    for(const light of lights)light[3]=Math.min(1.31,light[3]*S*.81);
  }
  const mesh=buildQuay(null,{kind:"forest",build});
  const v=mesh.vertices;
  // Project one flame across all the glass faces of each lantern.
  let pane=0;
  for(let i=0;i<v.length;i+=13){
    if(v[i+11]===3){
      while(i/13>=glass[pane].end)pane++;
      const {x,z,k}=glass[pane];
      v[i+6]=.5+(v[i]-x)/(20*k);
      v[i+7]=((v[i+2]-z)/k-6)/22;
    }
    v[i]*=S;v[i+1]*=S;v[i+2]*=S;
  }
  const roots=rootShade(foliage,waterlines,Math.ceil(layout[2]/S),Math.ceil(layout[5]/S));
  const glow=glowGrid([...crystals,...capLights],layout[2],layout[5],S);
  const groves=groveInstances(foliage,S,RISE);
  return {...mesh,gates,solidEnd,shadowEnd,batches,magic,spores,glimmers,roots,glow,crystals,groves};
}
