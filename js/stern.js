import {wash,glow} from "./scenery.js";

const tau=Math.PI*2;
function oval(c,x,y,w,h,color){
  c.beginPath();c.ellipse(x,y,w,h,0,0,tau);c.fillStyle=color;c.fill();
}
function layer(w,h,draw){
  const canvas=document.createElement("canvas");
  canvas.width=w;canvas.height=h;
  const c=canvas.getContext("2d");
  c.translate(w/2,h/2);draw(c);
  return canvas;
}

// Each arm has an independent root, tapered profile and curling tip.
// Sample the spine once, and light the two flanks and the sucker row separately.
const arms=[
  [[40,-40],[264,-121],[95,-280],[91,-392],[84,-532],[-9,-511],[16,-433],[26,-403],[71,-423],[43,-447]],
  [[68,42],[236,96],[128,227],[158,335],[230,564],[-13,523],[64,406],[92,366],[139,419],[101,437]],
  [[20,33],[17,187],[216,99],[128,264],[77,356],[-9,249],[62,229],[88,220],[88,253],[67,253]],
  [[9,33],[105,169],[-5,152],[29,310],[59,442],[-47,345],[4,302]]
];
function tentacle(c,points){
  const spine=[];
  for(let i=0;i<points.length-1;i+=3){
    const [a,b,d,e]=points.slice(i,i+4);
    for(let j=0;j<68;j++){
      const t=j/68,v=1-t;
      const [x,y]=[0,1].map(k=>a[k]*v**3+3*b[k]*v*v*t+3*d[k]*v*t*t+e[k]*t**3);
      const r=3+51*(1-(i/3+t)*3/(points.length-1))**1.7;
      spine.push({x,y,r});
    }
  }
  for(const [j,p] of spine.entries()){
    const a=spine[j-1]??p,b=spine[j+1]??p;
    p.angle=Math.atan2(b.y-a.y,b.x-a.x);
  }
  function strip(lo,hi,color,offset=0){
    c.beginPath();
    function side(p,k){
      c.lineTo(p.x-Math.sin(p.angle)*p.r*k,p.y+Math.cos(p.angle)*p.r*k+offset);
    }
    for(const p of spine)side(p,lo);
    for(let j=spine.length-1;j>=0;j--)side(spine[j],hi);
    c.closePath();c.fillStyle=color;c.fill();
  }
  strip(-1.09,1.09,"#00030acd",9);
  strip(-1.04,1.04,"#07070f");
  // Bake continuous surface lighting along the curved spine. Each cross
  // section gets a warm grazing highlight and a cool reflected edge.
  let seed=127;
  const noise=()=> (seed=seed*16807%2147483647)/2147483647;
  let length=0,gap=0;
  const cups=[];
  for(let i=1;i<spine.length;i++){
    const p=spine[i],a=spine[i-1];
    const step=Math.hypot(p.x-a.x,p.y-a.y);
    length+=step;gap+=step;
    const r=p.r,fold=Math.pow(Math.abs(Math.cos(length*.19)),14);
    c.save();c.translate(p.x,p.y);c.rotate(p.angle);c.scale(1,r);
    const skin=wash(c,-1,1,"#e09a65","#663346","#3b1e33","#4b2941","#2e182c","#1a1120","#100b14","#371622","#4c1c24","#220f1c","#0b0913");
    c.fillStyle=skin;c.fillRect(-step-1,-1,step+2,2);
    c.globalAlpha=.08*noise()+.31*fold;
    c.fillStyle="#030611";c.fillRect(-step-1,-1,step+2,2);
    c.globalAlpha=1;
    for(let n=0;n<6;n++){
      const v=noise()*1.7-.95;
      oval(c,0,v,noise()*1.8,.012+noise()*.035,n%2?"#05041762":"#ffbaab25");
    }
    if(noise()<.27)oval(c,0,-.55+noise()*.35,1.45,.026,"#4ad8b676");
    c.restore();
    if(gap>r*.58){cups.push(p);gap=0}
  }
  for(const {x,y,r,angle} of cups){
    c.save();c.translate(x,y);c.rotate(angle);c.scale(r,r);
    for(const [u,v,s] of [[0,.66,1],[.24,.32,.71]]){
      c.save();c.translate(u,v);c.scale(s,s*.78);
      oval(c,.03,.046,.31,.29,"#090711b3");
      oval(c,0,0,.293,.27,wash(c,-.27,.27,"#ba6953","#7b3232","#421825","#230d1b"));
      oval(c,0,0,.19,.16,wash(c,-.16,.16,"#09070d","#250f1a","#742e32"));
      oval(c,-.09,-.2,.087,.018,"#fdb67c93");c.restore();
    }
    c.restore();
  }
}

// Small monitor relief, baked independently so the full stern need not be visible.
let tendril;
export function screenArm(c,t,side){
  tendril??=layer(580,420,ctx=>tentacle(ctx,[
    [-217,167],[-159,-17],[-31,-158],[130,-99],
    [243,-58],[177,65],[116,19],[83,-8],[128,-49],[138,-20]
  ]));
  c.save();
  c.translate(side===1?101:-27,161);
  c.scale(side*.27,.26+.026*Math.sin(t*.92+side*2));
  c.rotate(.12*Math.sin(t*.74+side*2));
  c.translate(217,-167);
  c.drawImage(tendril,-290,-210);
  c.restore();
}

// The menu and stern share the same high-detail mantle. Coordinates below
// are in the original 1672 x 941 artwork; discard sky and waves at bake time.
const portrait=new Image();
portrait.src="img/dreadwake-night.png";
export const loadKraken=()=>portrait.decode();
function mantle(c){
  c.translate(-912,-209);
  c.save();
  c.clip(new Path2D("M752 199 Q743 175 761 147 Q783 88 833 63 Q901 18 1003 9 L1034 11 L1016 22 L1096 29 L1078 40 L1122 77 L1105 78 Q1166 154 1085 207 L1036 219 L1063 247 L1016 258 L979 242 L992 284 L936 271 L907 241 L860 296 L814 276 L833 248 L762 278 Q776 248 799 228Z"));
  c.drawImage(portrait,0,0);
  c.restore();
  c.globalCompositeOperation="destination-in";
  const rim=c.createRadialGradient(910,156,80,910,156,207);
  rim.addColorStop(0,"#000");rim.addColorStop(.58,"#000");rim.addColorStop(1,"#0000");
  c.fillStyle=rim;
  c.fillRect(670,-50,490,400);
  c.fillStyle=wash(c,0,280,"#0000","#000","#000","#000","#000","#000","#000","#0000");
  c.fillRect(670,-50,490,400);
}

let parts;
export function sternKraken(c,t,breach=false){
  if(!portrait.naturalWidth)return;
  if(!parts)parts={head:layer(480,460,mantle),arms:arms.map(path=>layer(480,1120,ctx=>tentacle(ctx,path)))};
  c.save();c.translate(776,638);
  const breath=Math.sin(t*1.34);
  function pair(i){
    for(const d of [-1,1]){
      c.save();c.scale(d,1);
      const [x,y]=arms[i][0];
      c.translate(x,y+breath*4);
      c.scale(1,d===1?1:.91+i*.012);
      c.rotate(.057*Math.sin(t*(.67+i*.13)+i*2+d*.93));
      c.drawImage(parts.arms[i],-240-x,-560-y);c.restore();
    }
  }
  pair(0);pair(1);pair(2);pair(3);
  c.save();
  if(breach){c.rotate(-Math.PI/2);c.scale(1.64,1.64)}
  c.translate(0,breath*4);
  c.scale(1.07,1.1);c.rotate(.115+breath*.009);
  // A soft recess joins the mantle to the roots of the arms.
  glow(c,0,-42,223,"#060611");
  glow(c,0,48,151,"#070410eb");
  c.drawImage(parts.head,-240,-230);
  c.globalCompositeOperation="screen";
  const pulse=.5+.5*Math.sin(t*1.75);
  for(const [x,y] of [[-97,17],[95,-15]]){
    c.globalAlpha=.35+pulse*.57;
    glow(c,x,y,49,"#0cdb94a3");glow(c,x,y,17,"#8effd2dc");
  }
  c.restore();
  for(let j=0;j<20;j++){
    const x=183*Math.sin(j*39+t*.24),y=455-((j*119+18*t)%910);
    glow(c,x,y,4+j%5,"#46fdbe67");
  }
  c.restore();
}

// Reuse the cabin relief, with a separate silhouette where the arms surface.
let surfArm;
export function seaBeast(c,t,sky,detail,left,top,w,h){
  if(!portrait.naturalWidth)return;
  const visible=(x,y,r)=>x+r>left&&x-r<left+w&&y+r>top&&y-r<top+h;
  const face=visible(562,32,545);
  const flash=sky?.flash||0;
  const light=sky?.sea||"#3dccd2";
  function foam(x,y,size,phase){
    c.save();c.translate(x,y);c.scale(size,size*.24);
    glow(c,0,0,1.4,"#010919e0");
    c.globalCompositeOperation="screen";
    for(let i=0;i<3;i++){
      const f=(t*.51+phase+i/3)%1;
      c.globalAlpha=(1-f)*.8;
      c.strokeStyle=i===1?light:"#92f9ef";
      c.lineWidth=.047;
      c.beginPath();
      for(let j=0;j<=42;j++){
        const a=j*tau/42,rad=.7+f*.79+.05*Math.sin(9*a+t*3);
        if(j%7===0)c.moveTo(rad*Math.cos(a),rad*Math.sin(a));
        else c.lineTo(rad*Math.cos(a),rad*Math.sin(a));
      }
      c.stroke();
    }
    c.restore();
  }
  function rise(x,y,d,s,phase){
    surfArm??=layer(520,360,ctx=>{
      tentacle(ctx,[
      [-187,148],[-151,43],[-94,-99],[64,-106],
      [228,-115],[209,66],[118,45],[55,28],[97,-47],[122,-7]
      ]);
      ctx.globalCompositeOperation="destination-in";
      ctx.fillStyle=wash(ctx,85,155,"#000","#000","#0006","#0000");
      ctx.fillRect(-260,-180,520,360);
    });
    c.save();c.translate(x,y);
    const pulse=Math.sin(t*.79+phase);
    c.scale(d*s,s*(.92+.08*pulse));
    c.rotate(.095*Math.sin(t*.64+phase));
    c.drawImage(surfArm,-73,-328);
    c.restore();
    foam(x,y-12*s,78*s,phase);
    c.save();c.translate(x,y-18*s);c.scale(1,.34);
    glow(c,0,0,108*s,"#089ea994");
    c.restore();
    if(detail>0)for(let i=0;i<9;i++){
      const k=(i*.382+t*.67+phase)%1;
      const u=x+d*s*(61+i*14+18*k),v=y-s*(100+i*9)*(1-k*k);
      oval(c,u,v,1.5*s,3*s,"#a6fff692");
    }
  }
  c.save();
  if(face){
    parts??={head:layer(480,460,mantle),arms:arms.map(path=>layer(480,1120,ctx=>tentacle(ctx,path)))};
    c.save();c.translate(562,24);
    const swell=Math.sin(t*.88);
    glow(c,0,-12,358,"#020517e8");
    for(const d of [-1,1]){
      rise(d*194,52,d,d===1?.59:.77,3+d);
      rise(d*65,74,d,.63,6+d);
    }
    c.save();c.translate(5*Math.sin(t*.43),swell*10);
    c.rotate(.115+.018*Math.sin(.53*t));c.scale(1.09,1.07);
    c.drawImage(parts.head,-240,-230);
    c.globalCompositeOperation="screen";
    for(const [x,y] of [[-97,17],[95,-15]]){
      const pulse=.58+.24*Math.sin(t*1.6)+flash*.18;
      c.globalAlpha=pulse;
      glow(c,x,y,66,"#16f3c7b5");glow(c,x,y,22,"#76ffdb");
      oval(c,x,y,6,3,"#d4fff4");
    }
    c.restore();
    foam(0,77,166,1);
    if(detail>0)for(let i=0;i<42;i++){
      const k=(i*.618+t*.44)%1,x=192*Math.sin(i*42.1+t*.23);
      oval(c,x,54+k*44+Math.sin(i+t)*7,3+6*k,1.5,"#93fff55a");
    }
    c.globalCompositeOperation="screen";
    for(let i=0;i<22;i++){
      const k=i%11,d=i<11?-1:1;
      c.globalAlpha=(1-k/11)*(.28+.14*Math.sin(i*12+t*3));
      const x=d*99+7*Math.sin(i*8+t*2),y=78+5*k;
      oval(c,x,y,8+7*Math.cos(i+t),1.6,"#3affcc");
    }
    c.restore();
  }
  for(const [x,y,d,s,phase] of [[-249,871,-1,.86,1],[2597,156,1,.91,4],
      [440,2375,-1,.76,9],[2330,2445,1,.84,14],[3065,1730,1,.73,19]]){
    if(!visible(x,y,390))continue;
    const crest=(1+Math.sin(t*.32+phase))*.5;
    c.save();c.globalAlpha=.35+.65*crest;
    rise(x,y+47*(1-crest),d,s*(.56+.44*crest),phase);
    c.restore();
  }
  c.restore();
}
