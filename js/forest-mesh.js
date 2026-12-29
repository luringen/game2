import {buildQuay,RISE} from "./quay-geometry.js";
import {isChallenge} from "./challenges.js";
import {courtGround,flight,retainingWall,heightAt,drop,openSea} from "./forest-court.js";
import {cliffFace,growCedar,shoreFern} from "./forest-cedar.js";
import {outcrop,ashlar,abutment} from "./forest-outcrop.js";
import {ivyTrail,rootsTrail,fernRock,isCedar,isCliff,isSignalGrove,berry,fern,shrub,sedge,emerald,runeSites,torch,banner,groveInstances,
  fanPalm,windPalm,cascade,falls,palmRidge,palm,vinePalm,heliconia,anchorPlate,pendant,isPortalPier,isSouthPass} from "./forest-groves.js";
import {bronze,pierCap,insetSlab,tropicalBanks,wallCoping,courtLantern} from "./forest-corsair.js";
import {palmCamps,bridgeInlets} from "./forest-paths.js";
import {dressing,glowGrid} from "./forest-dressing.js";
import {tidalGate,gateFrame,gateRidge,archSection} from "./harbor-shrines.js";
import {vaultYard} from "./forest-vault.js";
import {watchReef} from "./watch-reef.js";
import {dressHeadlands} from "./tidewatch.js";

// Chart-space masonry. These are rendering materials, never physics layers.
// Kinds 1, 2 and 3 are the quay's metal, timber and lantern glass.
const brass=0xc38d49,iron=0x203046,slate=0x657894,trim=0x96a6b9;
const {sin,cos,PI}=Math,tau=PI*2;
const rock=21,moss=22,stone=23,rune=24,leaf=26,brine=28;

// Use the fixed camera projection for plant contact shade.
// R is projected plant shade. G stores proximity to the actual waterline
// in chart space. Bake once in the forest worker, never trace on a frame.
function rootShade(plantings,waterlines,width,height,world){
  const data=new Uint8Array(width*height*2);
  for(const [id,x,y,z,w,h] of plantings){
    if(id===banner||id===ivyTrail||id===rootsTrail||id===anchorPlate||id===pendant)continue;
    const r=w*(isCedar(id)?.43:.61),d=h*(isCedar(id)?.21:isCliff(id)?.19:.37);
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
  // Rounded contact penumbra, registered to the existing cover feet.
  for(const [x,y,w,d,kind] of world.cover){
    if(kind==="base")continue;
    const a=x/world.scale,b=y/world.scale,u=w/(2*world.scale),v=d/(2*world.scale);
    const radius=kind==="ruin"?2:Math.min(u,v)*.41;
    for(let j=Math.max(0,Math.floor(b-v-9));j<height&&j<=b+v+9;j++)
      for(let i=Math.max(0,Math.floor(a-u-9));i<width&&i<=a+u+9;i++){
        const dx=Math.max(0,Math.abs(i+.5-a)-u+radius);
        const dy=Math.max(0,Math.abs(j+.5-b)-v+radius);
        const distance=Math.max(0,Math.hypot(dx,dy)-radius);
        const at=2*(j*width+i),shade=Math.max(0,1-distance/9);
        data[at]=Math.max(data[at],Math.round(shade*shade*157));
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
        data[p]=Math.max(data[p],255-Math.round(d*8));
      }
      x=u;y=v;
    }
  }
  // Keep the exact first nine units for breaking waves. Spread only the
  // shallower gradient further into open water with two chamfer sweeps.
  const row=width*2;
  for(const s of [1,-1]){
    for(let y=s>0?1:height-2;y>0&&y<height-1;y+=s){
      for(let x=s>0?1:width-2;x>0&&x<width-1;x+=s){
        const i=row*y+x*2+1,j=i-s*row;
        if(data[i]<183)data[i]=Math.max(data[i],data[i-2*s]-8,data[j]-8,data[j-2]-11,data[j+2]-11);
      }
    }
  }
  return {data,width,height};
}

// The offline collision bake observes geometry in chart coordinates before
// the elevation transform. Rendering never needs to collect these outlines.
export function forestMesh(layout,footprints=null){
  const world=layout[7],S=world.scale,[cx,cy]=world.objective.map(n=>n/S);
  const reach=isChallenge(world.island)||world.island==="maelstrom",hero=world.island==="hero";
  // The landing carpentry is identical on each island. Anchor its reef
  // to the actual pier rather than resizing the cliff and the ship.
  const [pierX,pierY]=world.cover.find(([, ,w,,kind])=>kind==="base"&&w/S>30&&w/S<=55);
  const dockX=469-Math.round(Math.abs(pierX/S-cx)),dockY=542-Math.round(Math.abs(pierY/S-cy));
  const batches=[],foliage=[],magic=[],runeLights=[],sparks=[],glimmers=[];
  const trees=[],crystals=[],glass=[],waterlines=[],courtLamps=[];
  let seed=381,shadowEnd,solidEnd;
  // Everything outside the two stair assemblies follows the local bank.
  // The gates are rigid, with their own treads measured from the top landing.
  const landings=[],fixed=new Map();
  function seat(item,i=0){
    const z=fixed.get(item)??heightAt(item[i]-cx,item[i+1]-cy);
    item[i+1]+=z*RISE;
    item[i+2]+=z;
  }
  const gates={poses:world.runes.map((_,i)=>gateFrame(world,i))};
  const stairLampX=74,stairLampY=sign=>cy+(sign<0?-137:180);
  const rand=()=> (seed=seed*16807%2147483647)/2147483647;
  const tone=colors=>colors[Math.floor(rand()*colors.length)];

  function build(parts,index){
    const {quad,block,tube,line,column,lamp,lights}=parts;
    const decor=dressing({...parts,cx,cy,reach,hero,plant,ivy,lantern,crystals,footprints});
    const yard=vaultYard({...parts,plant,lantern,waterlines});
    const garden={foliage,glimmers,trees};
    function fronds(x,y,z,k,phase){
      shoreFern(plant,x,y+2,z,19*k,cos(phase)<0,sin(phase)>0);
    }
    const reef=watchReef({...parts,crystals,waterlines,fern:fronds,footprints});
    const rockFaces=world.cover.filter(row=>["grove","cliff","rock"].includes(row[4]));
    function lantern(x,y,z,k){
      // Keep the flame and the light source registered to the larger cage.
      k*=1.11;
      lamp(x,y,z,k);
      for(const h of [6,26.5])column(x,y,z+h*k,10.8*k,10.6*k,1.52*k,0xc58237,bronze,6);
      column(x,y,z+31*k,14*k,13*k,1.5*k,0xdf9942,bronze,6);
      // Quay geometry emits four vertices per six quad indices.
      glass.push({x,z,k,end:index()/6*4});
    }
    function section(x,y,w,h,fn){
      const start=index();
      fn();
      batches.push({x:x*S,y:y*S,w:w*S,h:h*S,start,count:index()-start});
    }
    function plant(id,x,y,z,size,height=size,flip=rand()<.5){
      // The adjacent outcrops also scatter plants under the stair sconces.
      // Reject them before baking contact shade and rune light.
      if(z<=0&&id>=berry&&id<=torch&&Math.abs(Math.abs(x-cx)-stairLampX)<12&&
        Math.abs(y-stairLampY(y-cy))<10)return;
      if(id===emerald){
        // The rune always reads the same way, even on mirrored shores.
        size*=1.58;
        height=size;
        flip=false;
        runeLights.push([x,y,z+height*.74,size*1.15,true]);
      }
      foliage.push([id,x,y,z,size,height,flip]);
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
    // The top edge stays on the coping. A folded hanging sheet takes
    // the place of hundreds of separate stem and leaf triangles.
    function ivy(x,y,z,length){
      const roots=length>=18&&Math.cos(x*3+y)>.24;
      const size=Math.min(length,roots?27:21)*(.84+.15*Math.sin(x+y));
      plant(roots?rootsTrail:ivyTrail,x+2,y+2.25,z-size,size*(roots?.97:.94),size,x>cx);
    }
    function sconce(x,y,z){
      column(x,y,z-4,5.9,4.35,5,0x516071,stone,8);
      column(x,y,z,4.5,5,1.3,brass,bronze,8);
      lantern(x,y,z+1.3,.32);
      lights.at(-1)[1]+=3.3;
    }
    // The curl seats into a bronze socket. Register the light to the
    // centre of the painted flame, including the mirrored brackets.
    function bracket(x,y,sign,front=false){
      const u=x+(front?0:sign*5.25),v=y+(front?2.45:2);
      block(x,y,24.5,front?3:1.55,front?1.55:3,4,iron,1,0,.18);
      line([x,y,26],[u-sign*3.1,v,26],.53,brass,bronze);
      plant(pendant,u,v,2.4,10.6,29,sign<0);
      lights.push([u+sign*.82,v+2,11.9,.314]);
      fixed.set(lights.at(-1),heightAt(u-cx,v-cy));
    }
    // On the coast sink the outer shelf into the surf. The tilt breaks
    // up the waterline without altering the navigable shoreline.
    function shelf(x,y,w,d,z,h,inland=false){
      const shift=(rand()-.5)*.24,tilt=(rand()-.5)*.28;
      const shape=[[-.68,-1],[.35,-1],[.9,-.72],[1,.21],[.72,.91],
        [.26,1],[-.65,.92],[-1,.47],[-.94,-.58]];
      const rim=shape.map(([a,b])=>[a*(.88+rand()*.23),b*(.89+rand()*.2),rand()*.11-.06]);
      const cap=tone([0x657e92,0x8294aa,0x71899c,0x678094]);
      const wall=tone([0x495b73,0x435877,0x50687c,0x3b566a]);
      if(Math.abs(x-cx)>345-dockX&&Math.abs(y-cy)>404-dockY){
        // Clear outlying skerries from the channel without shifting
        // the deterministic vegetation seed along the rest of the coast.
        if(w<23&&Math.abs(y-cy)>535-dockY)return;
        return reef.ledge(x,y,w,d,z,h,rim,tilt,shift,wall,cap);
      }
      function course(t,r){
        return rim.map(([a,b,e],i)=>{
          const rake=.18*sin(i*1.4+x)+.11*cos(i*2.7+y);
          const span=r+t*rake;
          return [x+w*.5*(a*span+shift*t),y+d*.5*(b*span+tilt*t),
            z+h*t*(1+e+.43*rake+a*shift+b*tilt)];
        });
      }
      const foot=course(0,1.08),belly=course(.38,1),lip=course(.79,.81),top=course(.98,.55);
      const ring=foot.map(([a,b])=>[a,b]);
      if(!inland)waterlines.push(ring);
      footprints?.shore(ring,h);
      const mid=[x+shift*w*.5,y+tilt*d*.5,z+h*1.07];
      for(let i=0;i<rim.length;i++){
        const j=(i+1)%rim.length;
        quad(foot[i],foot[j],belly[j],belly[i],0x384657,brine);
        quad(belly[i],belly[j],lip[j],lip[i],i%3?wall:0x55647c,brine);
        quad(lip[i],lip[j],top[j],top[i],cap,rock);
        quad(top[i],top[j],mid,mid,cap,w<23?rock:moss);
      }
      return mid;
    }

    // The short returns by the north portal fit one solid cap. The
    // neighbouring camp walls already light both sides of the passage.
    function portalPier(x,y,w,d){
      block(x,y,-1,w,d,5,0x38465c,stone,0,.68);
      block(x,y,4,w-.5,d-.5,1.3,0xad6e36,bronze,0,.22);
      block(x,y,5,w-1.6,d-1.6,26,slate,stone,0,.45);
      for(const q of [-1,1])
        block(x+q*(w*.5-1.5),y+d*.5-.85,5,.9,.9,24,0xad6e36,bronze,0,.14);
      pierCap(quad,x,y,29.2*1.3,w+1,d+1);
      plant(anchorPlate,x,y+d*.5-.2,5.6,15,23.5,false);
    }

    // Stagger the bond and raise the end stones. End piers also provide
    // light on the side of the ruin facing into each fighting area.
    function parapet(x,y,w,d,z,lit){
      const vertical=d>w,L=Math.max(w,d),D=Math.min(w,d);
      const court=!z&&Math.abs(x-cx)<125&&Math.abs(y-cy)<100;
      const pt=(i,j)=>vertical?[x-j,y+i]:[x+i,y+j];
      const brick=(u,v,b,a,t,h,color,bevel=.68,m=stone)=>
        block(...pt(u,v),z+(b-z)*1.3,a,t,h*1.3,color,m,vertical?PI/2:0,bevel);
      brick(0,0,z-1,L,D,5,0x38465c);
      brick(0,0,z+3,L-.4,D*.91,2.1,slate);
      brick(0,0,z+4,L-1,D*.64,13.4,0x333a37);
      // Stagger the face stones below one uninterrupted slate coping.
      const gateReturn=vertical&&Math.abs(y-cy)>420;
      const n=Math.max(2,Math.round(L/14));
      for(let j=0;j<3;j++){
        for(let i=0;i<n+j%2;i++){
          const a=Math.max(0,i-.5*(j%2)),b=Math.min(n,i+1-.5*(j%2));
          const u=((a+b)/n-1)*L*.5;
          // Recess worn blocks instead of leaving a gap under the top slab.
          const recessed=j===2&&Math.abs(u)<L*.24&&rand()<.46&&w<=130;
          ashlar(quad,...pt(u,0),z+6.5+j*6.76,L*(b-a)/n-.12,D*.76+rand()-(recessed?1.3:0),6.76,
            tone([0x626963,0x656e68,0x545e5d,0x65706b]),vertical);
        }
      }
      if(gateReturn){
        brick(0,0,z+17.9,L-23,D*.87,4.7,0x354351,.32);
        brick(0,0,z+22.1,L-24,D*.925,1.3,0x9a622e,.24,bronze);
        brick(0,0,z+23.4,L-24,D*.91,1.65,0x738399,.5);
      }else{
        wallCoping(quad,pt,z+22.88*1.3,L-23,D*.93,vertical&&L>120?Math.ceil(L/6):1);
      }
      if(L<120)insetSlab(quad,x,y,z+(gateReturn?25.05:22.88)*1.3+.38,L,D,vertical);
      for(const q of [-1,1]){
        const u=(L/2-6)*q;
        brick(u,0,z,12,D,25,0x526479);
        brick(u,0,z+3.7,12.5,D+.55,.85,0x935729,.19,bronze);
        // Engaged corner strips terminate inside the upper and lower bands.
        for(const sign of [-1,1]){
          const [a,b]=pt(u+sign*5.77,D*.5-.16);
          block(a,b,z+5.7,.73,.77,22.5,0xad6e36,bronze,0,.12);
        }
        pierCap(quad,...pt(u,0),z+29.2*1.3,vertical?D+3:15.6,vertical?15.6:D+3);
        const [ax,ay]=pt(q*L/2,0);
        if(!z&&rockFaces.some(([a,b,r,d])=>Math.hypot(
            Math.max(0,Math.abs(a/S-ax)-r/(2*S)),Math.max(0,Math.abs(b/S-ay)-d/(2*S)))<14)){
          abutment(quad,pt,q,L,D);
          plant(fern,...pt(u-q*6,.48*D),13,14,9,q>0);
          plant(sedge,...pt(u-q*12,.51*D),2,11,8,q<0);
        }
        const side=Math.sign(x-cx);
        if(vertical&&lit&&!z&&(L<120||q===side)){
          // On the captain's walls turn the upper bracket out over the
          // road beside Ash's signal and the lower one away from the reef.
          const outward=L>70&&L<120&&((q>0&&y<cy)||(q<0&&side>0));
          const dir=outward?side:-side;
          bracket(...pt(u,-dir*D*.5),dir);
        }
        if(lit&&(q===side||reach&&court)){
          if(z>0)lantern(...pt(u,0),z+37.8,.32);
          else if(court){
            const [px,py]=pt(u,D*.5+3.45);
            const light=courtLantern(parts,px,py);
            glass.push({...light,end:index()/6*4});
            courtLamps.push(lights.length);
            lights.push([px,py+4.1,light.z+16*light.k,light.k]);
          }else if(!vertical){
            // Pull the north coast lamps clear of the palms on the return.
            const setback=L>130&&y<cy?(q<0?9:17):0;
            bracket(...pt(u-q*setback,D*.5),q,true);
          }
        }else{
          tuft(...pt(u,5),z+36.7,11+rand()*5,8+rand()*3);
          if(!vertical)ivy(x+u-3,y+D*.58,z+35,28);
        }
      }
      if(vertical&&!z){
        // The front of each free-standing pier carries the same recessed
        // anchor as the portal returns. Leave space above the foliage.
        plant(anchorPlate,x,y+L*.5+.7,4.65,15,23.5,false);
      }
      if(!vertical)ivy(x+L*(court?-.09*Math.sign(x-cx):.08),y+D*.48,z+28.6,22);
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
          for(let k=0;k<8;k++){
            const t=k/7-.5,h=height*(1.15-Math.abs(t))*(.44+noise()*.76);
            const px=a+t*10,py=b+noise()*3,lean=t*6+noise()*2-1;
            const bend=[px+lean*.34-.24,py-.19,h*.63];
            const ridge=[bend[0]+.51,py+.18,h*.62];
            const tip=[px+lean,py+noise()-.6,h];
            const p=[px-.52,py,0],q=[px+.52,py,0];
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

    function crag(x,y,w,d,kind){
      const high=kind==="cliff",grove=kind==="grove",side=Math.sign(x-cx);
      const h=1.30*(high?28+rand()*6:grove?14:19+rand()*6);
      const {peak,surface,sections}=outcrop(quad,x,y,w,d,h);
      footprints?.rock(kind,sections,x,y,w,d);
      const origin=Math.floor(x*19+y*13);
      // Build out the nearest shoulder. Keep the rear edge, collision
      // ledge and walking plane on the original continuous 3D terrain.
      const slice=high?2+Math.abs(origin)%3:Math.abs(origin)%6;
      const span=Math.min(w*1.03,high?54:43);
      const narrow=grove&&w<=40;
      if(!narrow)cliffFace(plant,slice,x+side*(w-span)*.36,y+d*.49,1.1,span,origin%3===0);
      if(grove){
        if(!isSignalGrove(x-cx,y-cy)){
          const threshold=Math.abs(x-cx)<100&&Math.abs(y-cy)>400;
          const variant=threshold?(side>0?2:0):Math.abs(origin+Math.round(y))%5;
          const wind=threshold?-side:side*Math.sign(y-cy);
          const headroom=Math.abs(x-cx)>200?1.05:.88;
          // Keep the north Gold Challenge crowns below the gateposts, without
          // changing the placement of their roots or the random sequence.
          const gatePalm=reach&&!hero&&narrow&&Math.abs(Math.abs(x-cx)-269)<1&&Math.abs(y-cy+214)<1;
          const scale=threshold?1.09:(headroom+rand()*.16)*(gatePalm?.61:1);
          if(!isSouthPass(x-cx,y-cy))
            growCedar(garden,peak,wind,variant,scale,narrow?[x,y+d*.5]:null);
        }
        plant(emerald,x+side*(w*.5+4),y+5,0,13);
      }
      // Plant at a sampled fault or corner, leaving some rock uninterrupted.
      for(const i of [8.6,12.9]){
        const [a,b]=surface(i,1);
        tuft(a,b+2,0,14+rand()*7,9+rand()*5);
        if((origin+Math.floor(i))%3){
          const p=surface(i,4);
          tuft(p[0],p[1],p[2]-.7,13+rand()*6,9+rand()*4);
        }
      }
      if(grove){
        if(narrow){
          shoreFern(plant,x+side*2.7,y+d*.5+3,0,14,true,side<0);
          plant(berry,x-side*5,y+d*.5+3,0,12,8,side>0);
        }else{
          const seam=surface(origin%2?13.8:8.6,3);
          ivy(seam[0]-2,seam[1]+.56,seam[2],12);
        }
        plant(fern,peak[0]-side*6,peak[1]+4,h,15,11,side>0);
      }else{
        const edge=origin%2?9:12;
        const [a,b,z]=surface(edge,3);
        ivy(a-3,Math.max(b,y+d*.46),z,h*.78);
        if(!high&&origin%3===0)plant(fernRock,x-side*w*.27,y+d*.49+2,-.44,18,14.4,side<0);
        if(high||w>40)fronds(...surface(13.5,4),.84,origin);
        if(rand()<.4)plant(emerald,x+w*.29,y+d*.49+6,0,12);
      }
      decor.outcrop(x,y,w,d,h,kind);
    }

    function pylon(x,y){
      block(x,y,0,20,20,6,0x35485f,stone,0,1.2);
      block(x,y,6,18,18,3,trim,stone,0,.7);
      column(x,y,8,9,7.6,29,0x50687f,stone,8);
      for(const z of [9,31,36]){
        column(x,y,z,9.3,9.3,1.9,iron,1);
        column(x,y,z+1.9,9.2,9,.87,brass,bronze);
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
      magic.push([x,y,48,1]);
    }
    function gate(sign){
      flight(parts,cx,cy,sign,tone);
      for(const q of [-1,1]){
        const v=cy+sign*156;
        // Pedestal extends below the lower landing, clear of the stair.
        block(cx+q*59,v+4-RISE*drop/2,-drop-1,20,20+RISE*drop,drop+1,0x3e4947,stone,0,.62);
        pylon(cx+q*59,v+4);
        parapet(cx+q*97,v,58,14,33.8,true);
        plant(banner,cx+q*93,v+12,44,33,37,q<0);
        plant(fern,cx+q*75,v+10,37,21,15);
        plant(fern,cx+q*133,v-3,34,27,17);
        plant(shrub,cx+q*144,v+4,33,24,15);
        const a=cx+q*stairLampX,b=stairLampY(sign);
        // A corbel under the lamp returns into the wall. A straight
        // pillar down to the court would project into the clear lane.
        block(a,b-3.4,-5,10,9,5,0x46534d,stone,0,.65);
        if(sign>0)block(a,b-9,-10,9,13,7,0x364044,stone,0,.7);
        block(a,b,-1,12,11,12,0x5a677b,stone,0,.89);
        sconce(a,b+1,14);
        if(sign<0){
          plant(rootsTrail,cx+q*102,b+4,-3,q<0?29:25,q<0?30:26,q<0);
          decor.vein(cx+q*118,b+6,0,false,.74);
          plant(fernRock,cx+q*90,b+6,-1,18,14.4,q<0);
        }else plant(ivyTrail,cx+q*102,b-2,5,23,24,q>0);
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
        const [v,z]=archSection(c,-20,51),[lip,h]=archSection(c,-16,42);
        plant(fern,...at(q*21,v),z,16,11);
        plant(sedge,...at(q*28,lip),h,11,12);
      }
    }

    // Keep each quadrant's original landscape seed independent of how
    // many boards, lights or leaves the replacement vault wall needs.
    const moorings=[],coves=world.camps.filter(camp=>palmCamps.has(camp.id));
    const landscape=[1791392516,1120172727,479264828,300996894];
    for(const [a,b,r,h,kind] of world.cover){
      const x=a/S,y=b/S,w=r/S,d=h/S;
      if(kind==="base"){
        const sx=Math.sign(x-cx),sy=Math.sign(y-cy);
        const i=world.bases.findIndex(base=>base.side===-sx&&base.approach===-sy);
        const chest=world.bases[i].chest.map(n=>n/S);
        const colors=parseInt(world.bases[i].color.slice(1),16);
        section(x,y,w/2+(sy>0?18:12),d/2+101,()=>yard.build(x,y,w,d,sx,sy,chest,colors));
        if(w>30&&w<=55)moorings.push([x,y,sx,sy]);
        seed=landscape[i];
        continue;
      }
      section(x,y,w/2+32,d/2+92,()=>{
        if(kind==="ruin"&&isPortalPier(x-cx,y-cy)){
          portalPier(x,y,w,d);
        }else if(kind==="ruin"){
          parapet(x,y,w,d,0,true);
          tuft(x-w*.28,y+d*.49+3,0,16,12);
          tuft(x+w*.25,y+d*.48+4,0,15,12);
          decor.masonry(x,y,w,d);
        }else crag(x,y,w,d,kind);
        if(kind!=="cliff")verge(x,y,w,d);
      });
    }
    for(const [x,y,sx,sy] of moorings){
      section(x-sx*(sy>0?0:39),y+sy*86,sy>0?168:155,130,()=>{
        reef.breakwater(x,y,sx,sy);
        yard.ship(x,y,sx,sy,hero?(sy>0?111:82):undefined);
      });
    }
    for(const {center:[a,b],size:[w,d]} of world.bridges??[]){
      const x=a/S,y=b/S,width=w/S,depth=d/S,prior=seed;
      seed=1709+Math.round(x);
      section(x,y,width/2+34,depth/2+28,()=>{
        for(const bank of bridgeInlets(x,y,width,depth)){
          waterlines.push(bank);
          for(let i=1;i<bank.length-1;i++){
            const [u,v]=bank[i];
            shelf(u,v,8+i%3,10,-1,4.6+i%3,true);
            if(i%2)plant(i===3?shrub:fern,u,v+3,2,13,10);
          }
        }
        yard.bridge(x,y,width,depth);
      });
      seed=prior;
    }
    for(const sign of [-1,1]){
      const z=sign<0?0:-drop,start=index();
      const sets=[lights,foliage,magic,crystals,runeLights],from=sets.map(list=>list.length);
      section(cx,cy+sign*155,175,104,()=>{
        gate(sign);
        retainingWall(parts,cx,cy,sign);
      });
      landings.push({start:start/6*4,end:index()/6*4,z});
      sets.forEach((list,k)=>{
        for(let i=from[k];i<list.length;i++)fixed.set(list[i],z);
      });
      if(!reach)section(cx+sign*289,cy+604,55,80,()=>decor.flotsam(sign));
    }
    for(const pose of gates.poses){
      section(pose[0]/S,pose[1]/S,62,107,()=>dressGate(pose));
    }
    seed=864896004; // Keep the coastline independent of the four gate gardens.
    // Close the shelf along the outer shore, keeping portal approaches clear.
    const rim=layout[0][0],banks=[];
    let lastX=-100,lastY=-100;
    for(let i=0;i<rim.length;i++){
      const [ax,ay]=rim[i].map(n=>n/S),[bx,by]=rim[(i+1)%rim.length].map(n=>n/S);
      const dx=bx-ax,dy=by-ay,d=Math.hypot(dx,dy),n=Math.ceil(d/30);
      for(let j=0;j<n;j++){
        const shoreX=ax+dx*(j+.5)/n,shoreY=ay+dy*(j+.5)/n;
        // Keep the seaward shelf under the sill of each timber wall.
        const quay=Math.abs(shoreX-cx)>428-dockX&&Math.abs(shoreY-cy)>435-dockY;
        const reachOut=quay?19:10;
        const x=shoreX+dy/d*reachOut,y=shoreY-dx/d*reachOut;
        const u=Math.abs(x-cx)+dockX,v=Math.abs(y-cy)+dockY;
        const atDock=reach?u>399&&v>421:u>345&&v>404;
        const underBridge=v>525&&Math.abs(u-469)<21;
        const mooring=v>530&&u>406&&u<504;
        const h=(7+rand()*12)*(underBridge?.16:mooring?.36:quay&&u<548?.79:atDock?1:1.28);
        const sill=atDock&&v>556&&u<540;
        const rockX=atDock&&u>548?x-Math.sign(x-cx)*5:x;
        const rockY=sill?y-Math.sign(y-cy)*11:y;
        section(rockX,rockY,atDock?57:46,atDock?85:82,()=>{
          const cap=shelf(rockX,rockY,36+rand()*5,(sill?13:34)+rand()*5,-1,h);
          if(atDock&&u>549&&v>435&&v<536)banks.push(cap);
          const scatter=14+rand()*9,px=x+dy/d*scatter,py=y-dx/d*scatter;
          if(rand()<.69){
            shelf(px,py,12+rand()*9,14+rand()*9,-2,5+rand()*7);
            shelf(px+dy/d*6+5,py-dx/d*5,9,10,-1,4.7);
          }
          // No trees behind portal arches, corner flags or
          // camp walls. The near shore uses low grass for visibility.
          const clear=reach?(u<184||v<257||atDock||y>cy+511-dockY):u<136||v<105||u>408&&v>399||y>cy+480||
            u>524&&(v<308||Math.abs(v-355)<41)||v>495&&u>144&&u<340;
          const headland=!reach&&atDock&&Math.abs(u-370)<2&&v>520;
          const side=Math.sign(x-cx);
          if(atDock&&u>380&&u<418&&v>520&&y<cy){
            cliffFace(plant,1,rockX+side*2,rockY+15,1,36,side>0);
          }else if(atDock&&!underBridge&&!mooring&&h>6){
            const rim=u>544;
            const i=rim?[2,4,3,5,4][Math.floor(v/26)%5]:u>380?5:3;
            // The vault alcoves occupy the landward face of this shelf.
            const behindVault=y<cy&&u>504&&u<544&&v>530;
            cliffFace(plant,i,rockX+side*(rim?3:0),rockY+(behindVault?1:rim?18:16),2,rim?36:39,(i%2===0)===(side<0));
          }else if(!atDock&&h>10&&v>71&&u>61){
            const i=Math.abs(Math.floor(x*.61+y*.28))%6;
            cliffFace(plant,i,rockX,rockY+15,2,34,cos(x+y)>0);
          }
          if(headland){
            if(y<cy)banks.push(cap);
            cliffFace(plant,4,cap[0]+side*13,cap[1]+13,3,38,side<0);
            shoreFern(plant,cap[0]+side*7,cap[1]+19,cap[2]+2,18,false,side<0);
            shoreFern(plant,cap[0]+side*19,cap[1]+12,cap[2]+2,12,true,side>0);
          }
          if(!clear&&Math.hypot(x-lastX,y-lastY)>38&&rand()<.84){
            const span=.7+rand()*.18,variant=Math.floor(5*rand());
            const side=rand()<.5?-1:1;
            if(!atDock){
              if(reach)plant(variant%2?windPalm:fanPalm,cap[0],cap[1]+13,cap[2]-.6,46*span,46*span,side>0);
              else if(v<=506)growCedar(garden,cap,side,variant,span);
              else if(u<160)banks.push(cap);
            }
            lastX=x;lastY=y;
          }else{
            // The low shore shelf passes underneath the long parapets.
            // Keep its sprouts from cutting through the capstones.
            const underWall=v>546&&u>148&&u<312;
            if(rand()<.72){
              const w=18+rand()*9,d=12+rand()*7,flip=rand()<.5;
              if(!atDock){
                if(!underWall)tuft(x,y,h-1,w,d,flip);
              }else if(!headland&&!mooring){
                shoreFern(plant,cap[0]-side*5,cap[1]+8,cap[2]+3,w*.79,!flip,flip);
              }
            }
            if(rand()<.17){
              const flip=rand()<.5;
              if(!atDock){
                if(!underWall){
                  const u=x-5,v=y+7;
                  // Keep neighbouring shoreline gems from stacking in projection.
                  const overlap=runeLights.some(([a,b,z])=>Math.hypot(u-a,v-b-RISE*(h+6-z))<14);
                  plant(emerald,u,overlap?v-16:v,h-3,10,10,flip);
                }
              }else if(!mooring)reef.bloom(cap[0]-4,cap[1]+6,cap[2]-.6,.79);
            }
          }
        });
      }
    }
    if(reach){
      // Frame the compass gates without growing palms into their sight lines.
      for(const q of [-1,1]){
        plant(palmRidge,cx+q*93,cy-551+dockY,7,63,63,q>0);
        plant(q<0?cascade:falls,cx+q*92,cy+599-dockY,0,66,56,q>0);
        for(const sy of [-1,1]){
          plant(q===sy?fanPalm:windPalm,cx+q*(551-dockX),cy+sy*(486-dockY)+9,9,48,48,q<0);
          plant(emerald,cx+q*(hero?351:291),cy+sy*(hero?314:201)+8,.5,12,12);
          plant(emerald,cx+q*194,cy+sy*115+11,8,11,11);
          plant(heliconia,cx+q*88,cy+sy*(hero?399:308)+9,0,23,19,q<0);
        }
      }
    }else dressHeadlands(cx,cy,plant,waterlines);
    // Keep the fronds on the flanks, away from guard ranks and flags.
    for(const camp of coves){
      const [x,y]=camp.center.map(n=>n/S),side=Math.sign(x-cx);
      plant(heliconia,x-side*98,y+42,0,28,21,side<0);
      plant(heliconia,x+side*99,y+36,0,29,21,side>0);
      plant(palm,x+side*75,y-20,7,43,34,side<0);
      plant(vinePalm,x-side*85,y-15,5,43,40,side>0);
      if(side>0){
        plant(vinePalm,x+68,y-43,3,36,34,false);
        plant(palm,x-74,y-41,4,41,33,true);
      }else{
        plant(palm,x+99,y+58,16,41,33,false);
        plant(vinePalm,x-68,y+61,19,32,31,true);
      }
    }
    tropicalBanks(rockFaces,reach?[]:banks,S,cx,cy,foliage,plant,RISE);
    if(!reach)runeSites(cx,cy,(x,y,w)=>plant(emerald,x,y,0,w,w,false));
    if(reach)for(const [a,b,c,s] of gates.poses){
      const x=a/S,y=b/S;
      section(x+s*75,y-c*75,92,155,()=>{
        let j=0;
        gateRidge(x,y,c,s,(u,v,w,d,h)=>{
          const [px,py,pz]=shelf(u,v,w,d,-1,h,true);
          const flip=(u<cx)!==(v<cy);
          const front=v+d*.45;
          if(c>=0||j<3)cliffFace(plant,[2,4,3,1,5,0][j],u,front,1,w*.89,flip);
          shoreFern(plant,px+6,py+5,pz-.7,15+j%3*3,j%2===0,flip);
          if(j<2){
            const width=c<0?40:54;
            plant(j?windPalm:fanPalm,px,py+10,pz-5,width,width,j===0);
            plant(fernRock,px,py+14,pz-6,29,21,j!==0);
            plant(berry,px+(j?-9:9),py+13,pz-4,17,11,j===0);
          }
          if(j===3||j===4)plant(shrub,u,front,1,21,14,flip);
          j++;
        });
      });
    }
    solidEnd=index();
    // The projected crown and this low-cost caster share one footprint.
    // The gaps between its lobes let light through at the tree's edge.
    for(const {x,y,crownZ,w,h,side} of trees)for(let j=-1;j<=1;j++){
      const radius=w*(j===0?.241:.189);
      column(x+j*w*.284,y-2,crownZ+h*(-.14*Math.abs(j)+.06*j*side),radius,radius*.72,6,slate,rock,7);
    }
    // Shadow-only arch hulls. The visible gate has one vertex/index range
    // shared by all four instances and never enters a static shadow bake.
    for(const [x,y,c,s] of gates.poses){
      const at=(u,h)=>{
        const [v,z]=archSection(c,-20,h);
        return [x/S+c*u-s*v,y/S+s*u+c*v,z];
      };
      for(const q of [-1,1]){
        if(c<-.99)tube(at(q*28,0),at(q*28,30),6,6,slate,stone,6);
        else block(...at(q*28,0),10.7,11,30,slate,stone,Math.atan2(s,c));
      }
      const arc=i=>at(28*cos(i*PI/10),29+28*sin(i*PI/10));
      for(let j=0;j<10;j++)tube(arc(j),arc(j+1),5.5,5.5,slate,stone,6,false);
    }
    shadowEnd=index();
    gates.start=index();
    tidalGate(parts);
    gates.count=index()-gates.start;
    const w=layout[2]/S,h=layout[5]/S;
    section(w/2,h/2,w/2+openSea,h/2+openSea,()=>courtGround(quad,cx,cy,w,h));
    for(const [x,y,z,r] of runeLights)sparks.push([x,y-RISE*z,r/1.15]);
    for(const list of [lights,magic,crystals,runeLights])for(const point of list){
      seat(point);
      if(list===lights||list===magic)for(let i=0;i<3;i++)point[i]*=S;
    }
    footprints?.dressing(foliage,trees);
    for(const item of foliage)seat(item,1);
    // The quay lamp is authored in world units, our gate lamps in chart units.
    for(const light of lights)light[3]=Math.min(1.31,light[3]*S*.81);
  }
  const mesh=buildQuay(null,{kind:"forest",build});
  const v=mesh.vertices;
  // A byte per vertex keeps wet rock, wood grain and wind relative to
  // their own footing while the light and shadow passes use world XYZ.
  const elevation=new Uint8Array(v.length/13);
  let landing=0;
  // Project one flame across all the glass faces of each lantern.
  let pane=0;
  for(let i=0;i<v.length;i+=13){
    if(v[i+11]===3){
      while(i/13>=glass[pane].end)pane++;
      const {x,z,k}=glass[pane];
      v[i+6]=.5+(v[i]-x)/(20*k);
      v[i+7]=((v[i+2]-z)/k-6)/22;
    }
    const j=i/13;
    if(j<shadowEnd/6*4){
      if(landing<landings.length&&j>=landings[landing].end)landing++;
      const z=landing<landings.length&&j>=landings[landing].start?
        landings[landing].z:heightAt(v[i]-cx,v[i+1]-cy);
      v[i+1]+=z*RISE;
      v[i+2]+=z;
      elevation[j]=Math.round(-z*127/drop);
    }
    v[i]*=S;v[i+1]*=S;v[i+2]*=S;
  }
  // Fit each cover batch to its projected vertices once in the worker.
  // Keep the entire footprint plus a wind margin when the camera pans.
  for(const [i,[,,width,depth,kind]] of world.cover.entries()){
    if(kind==="base")continue;
    const b=batches[i];
    b.w=width/2;b.h=depth/2;
    for(let j=b.start/6*52,end=(b.start+b.count)/6*52;j<end;j+=13){
      b.w=Math.max(b.w,Math.abs(v[j]-b.x));
      b.h=Math.max(b.h,Math.abs(v[j+1]-RISE*v[j+2]-b.y));
    }
    b.w+=7;b.h+=7;
  }
  // The southern berths extend past the playable chart. Include the
  // offshore strip so the breakers follow both sides of each keel.
  const roots=rootShade(foliage,waterlines,Math.ceil(layout[2]/S),Math.ceil(layout[5]/S)+openSea,world);
  const glow=glowGrid([...crystals,...runeLights],layout[2],layout[5],S);
  const groves=groveInstances(foliage,S,RISE);
  return {...mesh,elevation,gates,trees,solidEnd,shadowEnd,batches,magic,sparks,glimmers,roots,glow,crystals,groves,courtLamps};
}
