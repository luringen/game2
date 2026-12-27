import {fern,shrub} from "./forest-groves.js";

// All four watches use the existing wall and vault footprints. Nothing in
// this mesh participates in navigation, deposits or projectile collision.
const oak=15,rail=16,canvas=17,iron=18,brass=1,stone=23;
const cut=0x9a7046,heart=0x5c3a26,tar=0x33231e,band=0x424045,gilt=0xcc9040;
const {PI,sin,cos}=Math;
export function vaultYard({block,quad,line,tube,column,rope,plant,lantern}){
  function post(x,y,h,w=8){
    block(x,y,-1,w+1,w+1,4,0x524e43,stone,0,.63);
    block(x,y,2,w,w,h-2,0x805436,oak,0,.76);
    for(const z of [3,h-6]){
      block(x,y,z,w+.86,w+.86,4.4,band,iron,0,.48);
      block(x,y,z+3.9,w+1,w+1,.52,0x957153,iron,0,.12);
      for(const q of [-1,1]){
        const a=x+q*w*.29,b=y+w*.5+.42;
        tube([a,b,z+2],[a,b+.45,z+2],.54,.36,cut,brass,6);
      }
    }
    block(x,y,h-1.6,w-.46,w-.46,1.9,cut,rail,0,.51);
    for(const dir of [-1,1])column(x+dir*w*.24,y-w*.15,h+.27,.37,.31,.16,band,iron,6);
  }

  function barrel(x,y,z=0){
    const stave=0x8c542d;
    column(x,y,z,4.1,5,6,stave,oak,12);
    column(x,y,z+6,5,4.1,6,0x805032,oak,12);
    for(let i=0;i<12;i++){
      const a=i*PI/6+PI/12;
      const at=(r,h)=>[x+cos(a)*r,y+sin(a)*r,z+h];
      for(const h of [0,12])line(at(4.09,h),at(5,6),.105,tar,oak);
    }
    for(const h of [.3,3.8,8,11.3]){
      const r=h<1||h>10?4.3:4.96;
      column(x,y,z+h,r,r,.73,band,iron,12);
    }
    column(x,y,z+12,3.79,3.79,.16,cut,rail,12);
    for(const v of [-1.4,1.4])line([x-3.3,y+v,z+12.17],[x+3.3,y+v,z+12.17],.09,tar,rail);
    column(x+1.5,y,z+12.17,.54,.54,.29,heart,oak,7);
  }

  function hook(x,y,z,k=.262){
    line([x,y-6,z],[x,y,z],.48,band,iron);
    line([x,y,z],[x,y,z-4],.26,gilt,brass);
    lantern(x,y,z-4-49*k,k);
  }

  // Brass-bound wheel with turned handles in a raised arched transom.
  function helm(x,y,z){
    const polar=(a,r,depth=0)=>[x+r*cos(a),y+depth,z+r*sin(a)];
    for(let i=0;i<24;i++){
      const a=PI*i/12,b=a+PI/12;
      line(polar(a,8.35),polar(b,8.35),.97,0xa3581a,rail);
      line(polar(a,8.63,.88),polar(b,8.63,.88),.29,gilt,brass);
      if(i%3)continue;
      line(polar(a,0),polar(a,11.9),.59,0xeeb15a,rail);
      line(polar(a,2,.56),polar(a,8,.56),.17,0xffd685,brass);
      tube(polar(a,9.5),polar(a,11.8),.64,.89,0xe89c3b,brass,7);
      tube(polar(a,7.8),polar(a,8.81),1.22,1.22,cut,rail,6);
    }
    for(const [d,r,tint] of [[0,2.52,gilt],[1,1.78,heart],[1.6,1.16,0xe5b957]]){
      tube([x,y+d,z],[x,y+d+.75,z],r,r*.87,tint,brass,10);
    }
  }

  function transom(x,y,z,near){
    const w=near?13:17;
    const crest=u=>z+16-9*(u/w)**2;
    const n=near?9:13;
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
    helm(x,y+3.6,z);
    for(const s of [-1,1]){
      const u=x+s*w;
      post(u,y,z+10,near?5.4:7.5);
      hook(near?u:u-s*1.6,y+7.5,z+(near?3:6),near?.229:.264);
    }
  }

  // Draped sail, a sewn hem and a knotted cargo net in the bay beside
  // the wheel. The lower edge hangs deeper than the upper edge.
  function sail(x,y,side,h,colors){
    const knot=(t,v)=>[x+side*(t-.5)*33,y+1.5*sin(PI*t)+v,
      h-4-5.3*sin(PI*t)-v*(10+6*sin(PI*t))];
    for(let i=0;i<8;i++){
      const a=i/8,b=(i+1)/8;
      line(knot(a,1),knot(b,1),.19,cut,rail);
      for(let j=0;j<3;j++){
        line(knot(a,j/3),knot(a,(j+1)/3),.15,cut,rail);
        line(knot(a,j/3),knot(b,(j+1)/3),.14,cut,rail);
      }
    }
    const cloth=(u,v)=>[x+(u-.5)*37,y+1.7+sin(PI*u)*(2+sin(14*v)+.4*sin(27*u)),
      h-1.5-sin(PI*u)*(4.7+9*v)-.76*v];
    for(let i=0;i<16;i++){
      const a=i/16,b=(i+1)/16;
      for(let j=0;j<6;j++){
        const s=j/6,t=(j+1)/6;
        quad(cloth(a,s),cloth(b,s),cloth(b,t),cloth(a,t),[0x40655a,0x24453c,0x38584a][j%3],canvas);
      }
      line(cloth(a,1),cloth(b,1),.25,0x8e8553,rail);
      // The player can still identify their watch by its colours.
      line(cloth(a,.79),cloth(b,.79),.27,colors,canvas);
    }
  }

  return function build(x,y,w,d,sx,sy,[ax,ay],colors){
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
      // Lash the top rail to the piles at either end of the seawall.
      for(const v of [-1,1])for(const offset of [7,8,9]){
        const b=y+v*(d*.5-4-offset);
        line([x-3.1,b,18.3],[x-3.1,b,24.3],.53,0xab7b48,oak);
        line([x-3.1,b,24.3],[x+3.1,b,24.3],.53,0xab7b48,oak);
        line([x+3.1,b,24.3],[x+3.1,b,18.3],.53,0xab7b48,oak);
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
      // A low timber sill under the original animated vault. The
      // platform is purely visual, as is the shadow under its lip.
      block(ax,ay,.05,30,17,1.42,tar,rail,0,.37);
      for(let j=-1;j<=1;j++)block(ax,ay+j*5.36,1.42,29,5.25,.78,heart,rail,0,.18);
      for(const q of [-1,1]){
        block(ax+q*13,ay,1.98,1.14,16,.47,band,iron,0,.14);
        for(const v of [-1,1])column(ax+q*13,ay+v*6.8,2.4,.46,.38,.28,gilt,brass,6);
      }
      if(near){
        // Near-side posts stay below the vault sprite. The wheel stands
        // on the back of the blocked vault footprint facing the camera.
        for(const z of [4,9])block(x,y,z,w,4.8,3,heart,rail,0,.62);
        for(const dir of [-1,1])post(x+dir*(w/2-4),y,16,7);
        rope([x-w/2+4,y+3,14],[x+w/2-4,y+3,14],5,.57);
        transom(ax,ay-6.1,33,true);
      }else{
        block(x,y,0,w,7,17,tar,oak,0,.36);
        transom(ax,y+9.4,17,false);
      }
    }else if(w>30){
      const h=near?26:32;
      foot(w,d,3.6);
      for(let i=0;i<7;i++)block(x+w*((i+.5)/7-.5),y,0,w/7-.1,5,h-3,i%2?heart:0x754b2f,oak,0,.34);
      block(x,y,h-3,w+4,7,4,cut,rail,0,.48);
      for(const dir of [-1,1])post(x+dir*(w/2-2),y,h+4,6);
      sail(x,y+4,sx,h,colors);
      hook(x-sx*14,y+9,h,.235);
      plant(shrub,x+sx*11,y+7,2,12,8,sx>0);
      if(!near)barrel(x+sx*2,y+7,3);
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
  };
}
