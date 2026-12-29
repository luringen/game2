import {fern,crate} from "./forest-groves.js";
import {watchDock,southSill} from "./watch-dock.js";

// All four watches use the chart’s wall and vault footprints. Nothing in
// this mesh participates in navigation, deposits or projectile collision.
const oak=15,rail=16,iron=18,brass=1,stone=23;
const cut=0x9a7046,heart=0x5c3a26,tar=0x33231e,band=0x424045,gilt=0xcc9040;
const {PI,sin,cos}=Math;
export function vaultYard({block,quad,line,tube,column,plant,lantern,moving,waterlines}){
  function post(x,y,h,w=8){
    block(x,y,-1,w+1,w+1,4,0x524e43,stone,0,.63);
    block(x,y,2,w,w,h-2,0x805436,oak,0,.76);
    for(const q of [-1,1]){
      block(x+q*(w/2-.26),y+w/2-.09,6.6,.64,.68,h-11.9,0x513627,oak,0,.15);
    }
    for(const z of [3,h-6]){
      block(x,y,z,w+.86,w+.86,4.4,band,iron,0,.48);
      block(x,y,z+3.9,w+1,w+1,.52,0x957153,iron,0,.12);
      for(const q of [-1,1]){
        const a=x+q*w*.29,b=y+w*.5+.42;
        block(x+q*(w*.5-.05),y+w*.5+.36,z+.22,1.12,.48,3.54,0x2d2929,iron,0,.15);
        tube([a,b,z+2],[a,b+.45,z+2],.54,.36,cut,brass,6);
      }
    }
    block(x,y,h-1.6,w-.46,w-.46,1.9,cut,rail,0,.51);
    for(const dir of [-1,1])column(x+dir*w*.24,y-w*.15,h+.27,.37,.31,.16,band,iron,6);
  }

  function barrel(x,y,z=0){
    const stave=0x8c542d;
    tube([x,y,z],[x,y,z+6],4.1,5,stave,oak,12,false);
    column(x,y,z+6,5,4.1,6,0x805032,oak,12);
    for(let i=0;i<12;i++){
      const a=i*PI/6+PI/12;
      const at=(r,h)=>[x+cos(a)*r,y+sin(a)*r,z+h];
      for(const h of [0,12])line(at(4.09,h),at(5,6),.105,tar,oak);
    }
    for(const h of [.3,3.8,8,11.3]){
      const r=h<1||h>10?4.3:4.96;
      tube([x,y,z+h],[x,y,z+h+.73],r,r,band,iron,12,false);
    }
    column(x,y,z+12,3.79,3.79,.16,cut,rail,12);
    for(const v of [-1.4,1.4])line([x-3.3,y+v,z+12.17],[x+3.3,y+v,z+12.17],.09,tar,rail);
    column(x+1.5,y,z+12.17,.54,.54,.29,heart,oak,7);
  }

  function hook(x,y,z,k=.262,offset=0){
    line([x,y-6,z],[x+offset,y,z],.48,band,iron);
    x+=offset;
    line([x,y,z],[x,y,z-4],.26,gilt,brass);
    lantern(x,y,z-4-49*k,k);
  }

  // A shallow, open-front timber recess frames the animated chest.
  function transom(x,y,z){
    const w=18.5;
    const crest=u=>z+16-9*(u/w)**2;
    const n=13;
    for(let i=0;i<n;i++){
      const u=w*((i+.5)*2/n-1);
      block(x+u,y,0,2*w/n-.13,4,crest(u),[0x664630,0x795334,heart][i%3],oak,0,.25);
    }
    for(let i=0;i<16;i++){
      const a=(i/8-1)*w,b=(i/8-.875)*w;
      for(const [level,r,tint,m] of [[0,2.4,heart,rail],[1.64,.76,cut,rail],[-2.8,.56,gilt,brass]]){
        line([x+a,y+1,crest(a)+level],[x+b,y+1,crest(b)+level],r,tint,m);
      }
      const theta=i*PI/16,pt=t=>[x+cos(t)*(w-3),y+2.56,z-3+sin(t)*15];
      line(pt(theta),pt(theta+PI/16),.56,0xb37b3f,brass);
    }
    for(const s of [-1,1]){
      const u=x+s*w;
      // The vault spans ±15 chart units with the lid fully open.
      // Splay the hooks beyond that silhouette on both sides.
      post(u,y,z+10,6.1);
      hook(u,y+7.5,z+6,.22,s*1.8);
    }
  }

  const {gate,ship,bridge}=watchDock({plant,block,quad,line,tube,column,lantern,barrel,hook,post,moving,waterlines});

  function build(x,y,w,d,sx,sy,[ax,ay],colors){
    // The almost-square corner buttress is not a second run of fencing.
    const near=sy>0,vertical=d>2*w;
    const foot=(u,v,z)=>block(x,y,-1,u,v,z,0x494941,stone,0,.84);
    if(vertical){
      foot(w,d,3.7);
      const n=15;
      for(let i=0;i<n;i++){
        const v=d*((i+.5)/n-.5),h=19+1.5*cos(v*.11);
        const tint=[heart,0x795237,0x70462c][i%3];
        block(x,y+v,1,4,d/n-.12,h,tint,oak,0,.39);
        const at=(z,q)=>[x-sx*(8.9-z*.33),y+v+sx*q*(d/n-.15)*.5,z];
        quad(at(1,-1),at(1,1),at(21,1),at(21,-1),tint,oak);
      }
      for(const z of [4,18.75,21.5])block(x-sx*(z<5?7:0),y,z,5.3,d,2.6,z===18.75?tar:cut,rail,0,.48);
      for(const v of [-1,0,1])post(x,y+v*(d/2-4),v?28:25);
      for(let i=0;i<15;i++){
        const v=y+d*((i+.5)/15-.5);
        block(x,v,23.9,5.64,d/15-.15,.86,i%2?0x956239:0xa0764e,rail,0,.24);
        for(const q of [-1,1])column(x+q*1.76,v,24.75,.31,.26,.18,band,iron,6);
      }
      // Lash the top rail to the piles at either end of the seawall.
      for(const v of [-1,1])for(const offset of [7,8,9]){
        const b=y+v*(d*.5-4-offset);
        line([x-3.1,b,18.3],[x-3.1,b,24.3],.53,0xab7b48,oak);
        line([x-3.1,b,24.3],[x+3.1,b,24.3],.53,0xab7b48,oak);
        line([x+3.1,b,24.3],[x+3.1,b,18.3],.53,0xab7b48,oak);
      }
      if(near){
        // Keep the entire front of the chest open. Two iron brackets
        // carry the light from the side rail into the southern court.
        for(const v of [-27,20]){
          const a=x-sx*11,b=y+v;
          line([x,b,20],[a,b,20],.55,band,iron);
          line([x-sx*2,b,14],[a+sx,b,20],.39,gilt,brass);
          line([a,b,20],[a,b,17],.31,gilt,brass);
          lantern(a,b,17-49*.225,.225);
        }
        return;
      }
      hook(x-sx*9,y-sy*2,24);
      barrel(x-sx*8,y+sy*14,2.9);
      plant(fern,x-sx*8,y+sy*27,1,11,7,sx>0);
      // A low dock light marks the open end of the fence.
      const b=y-sy*(d/2-6);
      column(x-sx*8,b,3,4,4,5,0x64513c,stone,8);
      lantern(x-sx*8,b,8,.27);
    }else if(w>55){
      foot(w,d,3.6);
      // A low timber sill under the animated vault. The
      // platform is purely visual, as is the shadow under its lip.
      block(ax,ay,.05,30,17,1.42,tar,rail,0,.37);
      for(let j=-1;j<=1;j++)block(ax,ay+j*5.36,1.42,29,5.25,.78,heart,rail,0,.18);
      for(const q of [-1,1]){
        block(ax+q*13,ay,1.98,1.14,16,.47,band,iron,0,.14);
        for(const v of [-1,1])column(ax+q*13,ay+v*6.8,2.4,.46,.38,.28,gilt,brass,6);
      }
      if(near){
        // Stop the low rail at the outside light. Its pile already
        // closes this end of the seawall and leaves the gate in view.
        const end=x-sx*(w/2-12),far=x+sx*(w/2-4);
        for(const z of [3,6])block((end+far)/2,y,z,w-16,4.8,2.4,heart,rail,0,.62);
        post(far,y,13,7);
      }else{
        block(x,y,0,w,7,17,tar,oak,0,.36);
        transom(ax,ay-10.5,17);
      }
    }else if(w>30){
      block(x,y,0,w+3,10,2.1,tar,rail,0,.33);
      block(x,y,2,w+2,9.7,.74,heart,rail,0,.19);
      // A low landing fills the original gate footprint. The southern
      // doors stand at its seaward edge with the rail starting beyond.
      if(near)for(let i=0;i<5;i++)
        block(x,y-4+i*2.7,2.7,w+3,2.58,.65,i%2?heart:cut,rail,0,.14);
      gate(x,near?y+southSill:y,near,colors);
      if(near)for(const dir of [-1,1]){
        const u=x+dir*27;
        block(u,y+6,-1,16,19,4.1,heart,rail,0,.42);
        for(let i=0;i<6;i++)block(u,y+i*2.9,3,16,2.77,.7,cut,rail,0,.18);
        block(u,y+15.2,0,16.3,1.3,1.6,band,iron,0,.25);
        column(u,y+12,-1,3.8,3.4,7,heart,oak,10);
        column(u,y+12,5.7,3.6,3.7,.74,band,iron,10);
        lantern(u,y+12,6.4,.225);
        plant(crate,u+dir*5.7,y+1.5,3.7,14,10,dir>0);
      }
    }else{
      foot(w,d,2.4);
      for(let j=0;j<5;j++)block(x,y+d*((j+.5)/5-.5),1.4,w,d/5-.08,1.6,j%2?heart:tar,rail,0,.27);
      post(x+sx*8,y,near?18:22);
      for(const z of [6,11])block(x+sx*6,y-sy*2,z,4.6,d,2.4,heart,rail,0,.31);
      if(near)barrel(x+sx*2,y-sy*6,3);
      else{
        block(x+sx*4,y,2,11,15,12,heart,oak,0,.61);
        block(x+sx*4,y,13,12,16,2,band,iron,0,.42);
      }
      plant(fern,x-sx*4,y-sy*9,3,11,8,sx>0);
    }
  }
  return {build,ship,bridge};
}
