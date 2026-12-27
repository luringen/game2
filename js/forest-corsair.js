import {banana,banner,curtainPalm,fanPalm,isCedar,rootSpur,windPalm} from "./forest-groves.js";

export const bronze=7;

// Sloping metal lip, corner shoes and a recessed stone centre. Follow
// the bevel on the existing block, including its rotated end stones.
export function cornice(quad,x,y,z,w,d,angle,heavy=false){
  const c=Math.cos(angle),s=Math.sin(angle);
  const pt=(u,v,h)=>[x+c*u-s*v,y+s*u+c*v,z+h];
  const seat=heavy?.64:.49,lip=heavy?.35:.23;
  const rim=(inset,h)=>{
    const a=w/2-inset,b=d/2-inset,r=heavy?.85:.54;
    return [[-a+r,-b],[a-r,-b],[a,-b+r],[a,b-r],[a-r,b],[-a+r,b],[-a,b-r],[-a,-b+r]]
      .map(([u,v])=>pt(u,v,h));
  };
  const shoulder=rim(-.04,-seat),ridge=rim(seat,.21),inner=rim(seat+lip,.09);
  const channel=rim(seat+lip+.22,.026);
  for(let i=0;i<8;i++){
    const j=(i+1)%8;
    quad(shoulder[i],shoulder[j],ridge[j],ridge[i],i%2?0xd2964b:heavy?0x754026:0x512d1d,bronze);
    quad(ridge[i],ridge[j],inner[j],inner[i],i%2?0xf7ba66:heavy?0xcd8c42:0x9a6636,bronze);
    quad(inner[i],inner[j],channel[j],channel[i],0x37221c,bronze);
    if(heavy&&i%2){
      const u=(i<4?1:-1)*(w/2-seat-lip-.46),v=(i===1||i===7?-1:1)*(d/2-seat-lip-.46);
      quad(pt(u-.32,v,.06),pt(u,v-.32,.06),pt(u+.32,v,.06),pt(u,v+.32,.06),0xeab262,bronze);
    }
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
  for(const [x,y,z] of banks)if(Math.abs(x-cx)<160){
    // Lean away from the crystals, leaving a clear view of the whitewater.
    const east=x>cx;
    sprout(east?windPalm:fanPalm,x+(east?9:-1),y+4,z-2,46,46,east);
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
