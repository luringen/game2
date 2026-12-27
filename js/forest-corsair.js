import {banana,banner,capstone,curtainPalm,fanPalm,inset,isCedar,rootSpur,windPalm} from "./forest-groves.js";

export const bronze=7;

// Wrap the painted slab over a solid, stepped cornice. Each course has
// a height, overhang, texture row and horizontal crop. The front follows
// the camera on both axes so the drip edge always faces the courtyard.
export function pierCap(quad,x,y,z,w,d){
  const layer=30+capstone;
  const courses=[
    [0,.62,.012,.091],[-.18,.27,.54,.028],[-.74,0,.60,.014],
    [-2.42,.19,.669,.032],[-2.8,.78,.70,.053],[-6.57,1.34,.83,.10],
    [-6.91,1.14,.86,.11],[-7.61,1.27,.89,.12],[-8.26,1.76,.92,.15],[-10,1.8,.98,.158]
  ];
  const edge=(side,i)=>{
    const [h,r]=courses[i];
    return [x+side*(w*.5-r),y+d*.5-r,z+h];
  };
  const uv=(side,i)=>[side<0?courses[i][3]:1-courses[i][3],1-courses[i][2]];
  const back=side=>[x+side*(w*.5-.62),y-d*.5+.62,z];
  // Use the taller stone painting on narrow end piers to retain the
  // proportions of the metal corner shoes.
  const tall=d>w;
  quad(back(-1),back(1),edge(1,1),edge(-1,1),0xffffff,tall?30+inset:layer,
    tall?[[.01,.99],[.99,.99],[.99,.01],[.01,.01]]:[uv(-1,0),uv(1,0),uv(1,1),uv(-1,1)]);
  for(let i=1;i<courses.length-1;i++){
    const j=i+1;
    quad(edge(-1,i),edge(1,i),edge(1,j),edge(-1,j),0xffffff,layer,
      [uv(-1,i),uv(1,i),uv(1,j),uv(-1,j)]);
  }
  // Return the profile on the other three sides for depth and sun casting.
  const rim=(side,i)=>{
    const [h,r]=courses[i];
    return [x+side*(w*.5-r),y-d*.5+r,z+h];
  };
  for(let i=1;i<courses.length-1;i++){
    const j=i+1,color=i===1||i===5?0xc78642:i===2?0x764421:0x393336;
    const a=side=>i===1?back(side):rim(side,i);
    quad(a(-1),a(1),rim(1,j),rim(-1,j),color,bronze);
    for(const side of [-1,1])quad(a(side),edge(side,i),edge(side,j),rim(side,j),color,bronze);
  }
}

// Keep the panel inside the two projecting caps. The front cap hides
// more of the bed than the rear one in the fixed game projection.
export function insetSlab(quad,x,y,z,length,depth,vertical){
  const w=vertical?depth-.35:length-25;
  const d=vertical?length-37.5:depth*.93-1.6;
  const cy=vertical?y-4.25:y;
  const a=w*.5,b=d*.5;
  const left=[x-a,cy-b,z],right=[x+a,cy-b,z],front=[x+a,cy+b,z],end=[x-a,cy+b,z];
  const flip=Math.sin(x*.31+y*.63)<0;
  const u=flip?.99:.01;
  quad(left,right,front,end,0xffffff,30+inset,[[u,.99],[1-u,.99],[1-u,.01],[u,.01]]);
  const bottom=p=>[p[0],p[1],p[2]-.83];
  for(const [p,q] of [[left,right],[right,front],[front,end],[end,left]])
    quad(p,q,bottom(q),bottom(p),p===front?0xb87a3b:0x5a321d,bronze);
}

// The four jade lights have a dark ribbed cap, open glass and a drop
// ring in place of the cross-braced harbour lantern's square plinth.
export function courtLantern({line,column},x,y){
  const k=.405,z=7,patina=0x775333,iron=0x293538;
  const tier=(h,r,s,d,color,material=bronze)=>column(x,y,z+h*k,r*k,s*k,d*k,color,material,8);
  tier(-6,4,12,8,iron,18);
  tier(2,12,12,4,patina);
  tier(6,10,10,22,0x297549,3);
  tier(28,12,12,2.4,patina);
  tier(30.4,11.8,9,5.6,iron,18);
  tier(36,9,2,6,iron,18);
  tier(42,3,1.8,3,0xba884d);
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4;
    const at=(r,h)=>[x+Math.cos(a)*r*k,y+Math.sin(a)*r*k,z+h*k];
    line(at(10.3,5),at(10.3,29),.36,iron,18);
    line(at(12,30),at(9.4,36),.24,patina,bronze);
    line(at(9.4,36),at(2.4,42),.22,patina,bronze);
    const eye=b=>[x+Math.cos(b)*1.69,y+.76,3.54+Math.sin(b)*1.94];
    line(eye(a),eye(a+Math.PI/4),.32,patina,bronze);
  }
  return {x,z,k};
}

// Extrude one bevelled coping between the two piers. The long side walls
// cross a terrace slope. Intermediate rows follow the terrain at mesh bake
// time without adding bronze seams or transverse bevels between rows.
export function wallCoping(quad,pt,z,length,depth,sections){
  const edge=depth*.5,stone=23;
  const side=[[edge,-3.22],[edge,-.48],[edge-.49,.21],[edge-.72,.09],[edge-.94,0]];
  const profile=[...side.map(([v,h])=>[-v,h]),...side.reverse()];
  const bands=[0x697786,0x62371e,0xc2833f,0x392215,0x8793a7];
  const row=u=>profile.map(([v,h])=>[...pt(u,v),z+h]);
  let a=row(-length*.5);
  for(let i=1;i<=sections;i++){
    const b=row(length*(i/sections-.5));
    for(let j=0;j<a.length-1;j++){
      const band=Math.min(j,a.length-2-j);
      quad(a[j],b[j],b[j+1],a[j+1],bands[band],band===0||band===4?stone:bronze);
    }
    a=b;
  }
}

// Sloping metal lip, corner shoes and a recessed stone centre. Follow
// the bevel on the existing block, including its rotated end stones.
export function cornice(quad,x,y,z,w,d,angle){
  const c=Math.cos(angle),s=Math.sin(angle);
  const pt=(u,v,h)=>[x+c*u-s*v,y+s*u+c*v,z+h];
  const seat=.49,lip=.23;
  const rim=(inset,h)=>{
    const a=w/2-inset,b=d/2-inset,r=.54;
    return [[-a+r,-b],[a-r,-b],[a,-b+r],[a,b-r],[a-r,b],[-a+r,b],[-a,b-r],[-a,-b+r]]
      .map(([u,v])=>pt(u,v,h));
  };
  const shoulder=rim(-.04,-seat),ridge=rim(seat,.21),inner=rim(seat+lip,.09);
  const channel=rim(seat+lip+.26,.026);
  for(let i=0;i<8;i++){
    const j=(i+1)%8;
    quad(shoulder[i],shoulder[j],ridge[j],ridge[i],i%2?0xd2964b:0x512d1d,bronze);
    quad(ridge[i],ridge[j],inner[j],inner[i],i%2?0xf7ba66:0x9a6636,bronze);
    quad(inner[i],inner[j],channel[j],channel[i],0x37221c,bronze);
  }
}

// Use the fronts of existing ledges as sockets. Keep the centre of each
// camp open and reject a crown if the flag would swing into it.
export function tropicalBanks(rocks,banks,S,cx,cy,foliage,plant,rise){
  const flags=foliage.filter(([id])=>id===banner);
  const cedars=foliage.filter(([id])=>isCedar(id));
  function sprout(id,x,y,z,w,h,flip){
    const bottom=y-z*rise;
    for(const [,a,b,c,r,d] of flags){
      const foot=b-c*rise;
      if(Math.abs(x-a)<=(w+r)*.5+3&&bottom>=foot-d-3&&foot>=bottom-h-3)return;
    }
    if(id===fanPalm||id===windPalm){
      if(cedars.some(([,a,b,c,r,d])=>Math.abs(a-x)<(r+w)*.42&&
        b-rise*c>bottom-h&&bottom>b-rise*c-d))return;
      // The palms already have winding roots. Retire only the older
      // relief on the same ledge so two trunks cannot cross one another.
      const old=foliage.findIndex(([i,a,b])=>i===rootSpur&&Math.hypot(a-x,b-y)<10);
      if(old>=0)foliage.splice(old,1);
    }
    plant(id,x,y,z,w,h,flip);
  }
  for(const [x,y,z] of banks){
    const u=Math.abs(x-cx),east=x>cx;
    if(u<160){
      // Lean away from the crystals, leaving a clear view of the whitewater.
      sprout(east?windPalm:fanPalm,x+(east?9:-1),y+4,z-2,46,46,east);
    }else if(u<400){
      // Mirror the outer palm on the inner lip of each northern dock.
      sprout(fanPalm,x+(east?14:-14),y-4,z+2,43,43,!east);
    }
  }
  for(const sx of [-1,1])for(const sy of [-1,1]){
    const shelves=banks.filter(([x,y])=>(x-cx)*sx>540&&(y-cy)*sy>0);
    // Keep roots on real reef crests and leave the mooring lines visible.
    for(const v of [450,521]){
      const target=cy+sy*v;
      const best=shelves.sort((a,b)=>Math.abs(a[1]-target)-Math.abs(b[1]-target))[0];
      if(!best||Math.abs(best[1]-target)>24)continue;
      const [x,y,z]=best,lee=(sx===sy)===(v>500);
      const span=v>500?49:44;
      sprout(lee?fanPalm:windPalm,x+sx*7,y+11,z*.88,span,span,lee?sx<0:sx>0);
      sprout(banana,x-sx*4,y+14,z,22,21,sx>0);
    }
  }
  for(const [a,b,width,depth,kind] of rocks){
    const x=a/S,y=b/S,w=width/S,d=depth/S,side=Math.sign(x-cx);
    const u=Math.abs(x-cx),v=Math.abs(y-cy),lee=side*Math.sign(y-cy)>0;
    const front=y+d*.49;
    if(kind==="rock"&&u>115){
      // Outside the two approaches, roots run down the rock face.
      if(u>500||u>300&&v<260||u<150&&v<380&&lee){
        const k=Math.min(1,w/43)*(lee?1:.91);
        sprout(lee?fanPalm:windPalm,x-side*4,front+2,7,54*k,53*k,lee?side>0:side<0);
      }
      sprout(banana,x+side*w*.26,front+2,.2,lee?19:15,lee?18:14,side>0);
    }else if(kind==="cliff"&&v>90&&u>125){
      // Ferns and trailing leaves frame the arena without raising a canopy.
      if(lee===(u>165))sprout(curtainPalm,x+side*7,front+.7,13,27,25,side<0);
      else sprout(banana,x-side*8,front+1,1,18,17,side>0);
    }else if(kind==="grove"&&(v>380||u>380)){
      sprout(curtainPalm,x+side*w*.28,front+1,3,21,20,lee);
    }
  }
}
