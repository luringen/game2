import {paint} from "./harbor-sprites.js";

const {sin,cos,PI}=Math;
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

export function outerTide(c,s,t,l,u,w,h,visible,pool){
  c.fillStyle="#031528";c.fillRect(l,u,w,h);
  if(l>132&&u>132&&l+w<s.width-132&&u+h<s.height-132)return;
  ripples??=wavelet();
  s.wavePattern??=c.createPattern(ripples,"repeat");
  c.save();
  // Depth changes gradually along the whole shoreline. Cache the contour
  // once and let the two animated surface layers move independently.
  if(!s.sea){
    const sheet=s.sea=document.createElement("canvas");
    sheet.width=s.width;sheet.height=s.height;
    const pen=sheet.getContext("2d");
    pen.lineJoin="round";
    for(let i=55;i>0;i--){
      const k=(1-i/56)**2.4;
      pen.strokeStyle=`rgb(${3+21*k},${21+164*k},${40+170*k})`;
      pen.lineWidth=i*4;pen.stroke(s.woods);
    }
  }
  c.drawImage(s.sea,0,0);
  c.globalCompositeOperation="lighter";
  for(let j=0;j<2;j++){
    c.save();c.globalAlpha=j?.24:.42;
    c.translate(sin(t*.19)*11,cos(t*.25)*6);
    c.scale(j?-.23:.36,j?.14:.18);
    c.translate((t*(j?-12:9))%960,(t*7)%512);
    c.fillStyle=s.wavePattern;
    c.fillRect(-12000,-12000,24000,24000);c.restore();
  }
  c.globalCompositeOperation="source-over";
  for(const [x,y,a,phase] of s.foam){
    if(!visible(x,y,48))continue;
    const dx=cos(a),dy=sin(a),lift=sin(t*1.33+(x+y)*.039);
    for(let i=0;i<3;i++){
      // Break on the seaward face of the stepped shelf, past its toe.
      const drift=sin(phase+t*1.6+i*2),r=26+phase*.6+i*4+lift*3+drift*1.9;
      const bx=x+dy*r,by=y-dx*r;
      c.globalAlpha=(.41+.24*lift+.13*drift)*(1.-i*.24);
      c.beginPath();c.moveTo(bx-dx*5,by-dy*5);
      c.quadraticCurveTo(bx+dy*drift*2,by-dx*drift*2,bx+dx*4,by+dy*4);
      c.strokeStyle=i===0?"#9affffbc":"#78efef74";c.lineWidth=i?.42:.87;c.stroke();
    }
  }
  c.restore();
}

export function waterfalls(c,s,t,visible,pool){
  for(const [x,y,w] of s.falls){
    if(!visible(x,y,w))continue;
    paint(c,"moongrove",5,x,y,w,w*.93,x>s.center[0]);
    plunge(c,x,y-2,w,t+x,pool);
  }
}
