import {paint} from "./harbor-sprites.js";

const {sin,cos,PI}=Math;
// Chart-space feet and widths, on the high (far) bank.
export const falls=[[467,567,44],[572,493,58],[697,500,49],[765,535,42]];

export function spillways(c,visible){
  for(const [x,y,w] of falls){
    if(visible(x,y,w))paint(c,"moongrove",5,x,y,w,w*.93,x>627);
  }
}

// Bake the mirrored north shore once. Distort short strips, never the
// moving creature or a copy of the framebuffer.
const left=416,top=450,width=420,height=316;
function reflections(s){
  const copy=document.createElement("canvas");
  copy.width=2*width;copy.height=2*height;
  const c=copy.getContext("2d");
  c.scale(2,2);c.translate(-left,-top);
  const [cx,cy]=s.center;
  for(const [x,y,w,h,id,flip,atlas] of s.objects){
    const d=Math.hypot((x-cx)/194,(y-cy)/139);
    if(y>cy+32||d<.88||d>1.28)continue;
    c.save();c.translate(x,y);c.scale(1,-.66);
    paint(c,atlas,id,0,1,w,h,flip);
    c.restore();
  }
  c.save();
  c.globalCompositeOperation="source-atop";
  c.fillStyle="#08344987";c.fillRect(left,top,width,height);
  c.restore();
  const haze=document.createElement("canvas");
  haze.width=copy.width;haze.height=copy.height;
  const pen=haze.getContext("2d");
  pen.filter="blur(4px)";pen.drawImage(copy,0,0);
  pen.scale(2,2);pen.translate(-left,-top);
  pen.filter="blur(18px)";
  pen.strokeStyle="#021931bf";pen.lineWidth=25;pen.stroke(s.banks);
  return haze;
}

// A repeating field of broken, fine capillary highlights. The two
// surface layers drift independently in world space.
function wavelet(){
  const tile=document.createElement("canvas");
  tile.width=960;tile.height=512;
  const c=tile.getContext("2d");
  let seed=812;
  const rnd=()=> (seed=seed*16807%2147483647)/2147483647;
  for(let i=0;i<580;i++){
    const x=rnd()*960,y=rnd()*512,span=5+51*rnd(),bend=rnd()*11-5;
    const alpha=rnd()**3*.82+.07;
    c.beginPath();
    for(let n=0;n<14;n++){
      const u=n/13;
      c.lineTo(x+u*span,y+bend*u+sin(u*7+i)*1.6+sin(u*14+i*2)*.68);
    }
    c.globalAlpha=alpha*.24;c.strokeStyle="#48e7ff";c.lineWidth=6;c.stroke();
    c.globalAlpha=alpha;c.strokeStyle="#caefff";c.lineWidth=.42+rnd()*1.16;c.stroke();
  }
  return tile;
}

function plunge(c,x,y,w,t,pool){
  const scale=w/50;
  c.save();c.translate(x,y);c.scale(scale,scale);
  pool(c,0,-3,24,10,"#6afaff80");
  c.lineCap="round";
  const water=new Path2D(),spray=new Path2D();
  for(let i=0;i<33;i++){
    const u=(t*(.86+.069*(i%9))+i*.618)%1;
    const dx=sin(i*79)*5;
    const drop=-28+23*u*u;
    const a=dx+1.6*cos(i)*u;
    water.moveTo(a,drop);
    water.lineTo(a-.25,drop+(2+3*u)*sin(PI*u));
    const b=dx*(1+u*1.7),v=-2-(4+(i%6))*sin(PI*u);
    spray.moveTo(b,v);spray.lineTo(b+.12,v+.7);
  }
  c.strokeStyle="#b9efffab";c.lineWidth=.4;c.stroke(water);
  c.strokeStyle="#e3ffffce";c.lineWidth=.58;c.stroke(spray);
  for(let i=0;i<4;i++){
    const u=(t*.46+i*.25)%1;
    const r=6+u*20;
    c.globalAlpha=.58*sin(PI*u);
    c.beginPath();
    for(let n=0;n<35;n++){
      const a=.1+n*.086;
      const d=r+.6*sin(12*a+t*3)+.21*cos(26*a);
      c.lineTo(d*cos(a),-2+d*.34*sin(a));
    }
    c.lineWidth=.64-u*.38;c.stroke();
  }
  c.restore();
}

let ripples;
export function lagoonLight(c,s,t,visible,pool){
  const mirror=s.reflections??=reflections(s);
  c.save();
  c.globalAlpha=.64;
  // Snap both edges of translucent strips to the same device pixel. Even a
  // quarter-unit overlap here produces a dark moving grid in gameplay zoom.
  const {d,f}=c.getTransform();
  const snap=y=>(Math.round(y*d+f)-f)/d;
  for(let i=0;i<210;i+=2){
    const y=top+i;
    if(!visible(626,y,211))continue;
    const dx=sin(1.7*t+i*.33)*.92+cos(t+i*.69)*.44;
    const start=snap(y),end=snap(y+2);
    if(end>start)c.drawImage(mirror,0,2*i,2*width,4,left+dx,start,width,end-start);
  }
  c.globalAlpha=1;
  ripples??=wavelet();
  s.wavePattern??=c.createPattern(ripples,"repeat");
  c.globalCompositeOperation="lighter";
  for(let j=0;j<2;j++){
    c.save();
    c.globalAlpha=j ? .18 : .35;
    c.translate(left+sin(t*.19)*11,top+cos(t*.25)*6);
    c.scale(j ? -.15 : .24,j ? .15 : .19);
    c.translate(j?-(t*12%960):t*9%960,t*7%512);
    c.fillStyle=s.wavePattern;
    c.fillRect(j?-3050:-1024,-640,4100,2920);
    c.restore();
  }
  for(const [x,y,r] of [[473,571,28],[792,575,37],[606,729,32],[689,704,30]]){
    const h=7+2*sin(t*1.8+x);
    pool(c,x,y,r,h,"#39dfff56");
    c.beginPath();
    for(let i=0;i<31;i++){
      const v=sin(i*i+1.2)*24;
      const u=sin(i*962+y)*h*.88+2*sin(t*2+i);
      const a=sin(t*1.7+v*.5)*1.9;
      c.moveTo(x+v+a,y+u);c.lineTo(x+v+a+3+2*sin(i+t),y+u+.43);
    }
    c.lineWidth=.49;c.strokeStyle="#7fefff9e";c.stroke();
  }
  c.globalCompositeOperation="source-over";
  spillways(c,visible);
  for(const [x,y,w] of falls)if(visible(x,y,w))plunge(c,x,y,w,t+x,pool);
  c.restore();
}
