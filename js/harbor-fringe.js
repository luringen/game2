// Three staggered rows anchored at the roots. Paint the individual ridges,
// folds and highlights once and shear only the upper part of each row.
const {sin,cos,PI}=Math;
const beds=[],strings=new Map();
function make(w,h){
  if(typeof document==="undefined")return new OffscreenCanvas(w,h).getContext("2d");
  const tile=document.createElement("canvas");
  tile.width=w;tile.height=h;
  return tile.getContext("2d");
}

function sedge(index){
  let seed=381+index;
  const rand=()=> (seed=seed*16807%2147483647)/2147483647;
  const hues=[
    ["#172938","#284751","#557878","#9ac7ba"],
    ["#142535","#26445a","#53728a","#94b4ce"],
    ["#162d30","#2a504e","#598075","#adc5a0"]
  ][index];
  return Array.from({length:3},(_,row)=>{
    const c=make(420,198);
    for(let i=0;i<111;i++){
      const group=i%15,f=group/14,edge=Math.sin(f*PI);
      const x=59+f*304+(rand()-.5)*24;
      const h=(70+rand()*101)*(.53+.47*edge)*(1-row*.10);
      const y=165-23*(1-edge)+rand()*27+4*cos(group*2);
      const lean=(rand()-.56)*63+sin(group*5)*18+(f-.5)*53;
      const tip=x+lean,high=y-h,w=1.6+rand()*5;
      const kink=rand()<.28?26:0;
      const bend=x+lean*.46,sy=y-h*.84-kink;
      const fill=c.createLinearGradient(0,y,0,high);
      fill.addColorStop(0,hues[0]);fill.addColorStop(.55,hues[row?2:1]);
      fill.addColorStop(1,hues[rand()<.53?3:2]);
      c.fillStyle=fill;c.globalAlpha=.55+rand()*.41;
      c.beginPath();c.moveTo(x-w,y);c.quadraticCurveTo(bend-w,sy,tip,high+kink);
      c.quadraticCurveTo(bend+w,sy,x+w*.35,y);c.fill();
      c.fillStyle=hues[0];c.globalAlpha=.4;
      c.beginPath();c.moveTo(x-w,y);c.quadraticCurveTo(bend-w,sy,tip,high+kink);
      c.quadraticCurveTo(bend-w*.28,sy,x,y);c.fill();
    }
    // Break the line where longer blades meet the earth.
    if(row===2)for(let i=0;i<94;i++){
      const f=rand(),x=40+f*334,y=148+30*sin(PI*f)+rand()*17;
      const tip=x+(rand()-.55)*59;
      c.fillStyle=hues[i%3];c.globalAlpha=.73;
      c.beginPath();c.moveTo(x-3,y);c.quadraticCurveTo(x,y-28,tip,y-25-rand()*23);
      c.lineTo(x+2,y);c.fill();
    }
    return c.canvas;
  });
}

export function drawReeds(c,x,y,w,h,index,t){
  const layers=beds[index]??=sedge(index);
  c.save();c.translate(x,y);c.transform(1,.17*sin(x),0,1,0,0);
  c.save();c.scale(w*.56,h*.47);
  const shadow=c.createRadialGradient(0,0,.2,0,0,1);
  shadow.addColorStop(0,"#030e1bd9");shadow.addColorStop(1,"#04101f00");
  c.fillStyle=shadow;c.fillRect(-1,-1,2,2);c.restore();
  for(let i=0;i<3;i++){
    const gust=.072*sin(t*1.7+x*.07-.41*i)+.029*cos(t*3.1+y*.09-i);
    c.save();c.transform(1,0,(index===1?-.09:.07)+gust,1,(i-1)*w*.026,h*(i-1)*.142);
    c.drawImage(layers[i],-w*.5,-h*.95,w,h);c.restore();
  }
  c.restore();
}

function makeString(count){
  const wire=make(480,136),halo=make(480,136);
  const colors=["#54caff","#8c76ff","#50ebfc","#528aff","#5cfff4"];
  wire.beginPath();wire.moveTo(32,32);wire.quadraticCurveTo(240,118,448,32);
  wire.strokeStyle="#091321";wire.lineWidth=4;wire.stroke();
  wire.strokeStyle="#776855";wire.lineWidth=1;wire.stroke();
  for(const x of [32,448]){
    wire.fillStyle="#10192a";wire.strokeStyle="#997142";wire.lineWidth=2;
    wire.beginPath();wire.arc(x,30,7,0,2*PI);wire.fill();wire.stroke();
    wire.fillStyle="#efcb86";wire.fillRect(x-3,26,5,3);
  }
  for(let i=0;i<count;i++){
    const u=i/(count-1),x=32+416*u,y=32+172*u*(1-u);
    const color=colors[i%colors.length];
    wire.fillStyle="#211a20";wire.fillRect(x-4,y-2,8,10);
    wire.fillStyle="#bf965b";wire.fillRect(x-4,y+2,8,3);
    wire.fillStyle=color;
    wire.beginPath();wire.ellipse(x,y+13,5.1,8,0,0,PI*2);wire.fill();
    wire.fillStyle="#e1fffe";wire.fillRect(x-2,y+8,3,7);
    const bloom=halo.createRadialGradient(x,y+13,2,x,y+13,31);
    bloom.addColorStop(0,color);bloom.addColorStop(.32,color+"73");bloom.addColorStop(1,color+"00");
    halo.fillStyle=bloom;halo.fillRect(x-31,y-18,62,62);
  }
  return [wire.canvas,halo.canvas];
}

export function festoon(c,x,y,w,t){
  const n=w>75?12:8;
  if(!strings.has(n))strings.set(n,makeString(n));
  const [wire,halo]=strings.get(n);
  c.save();c.translate(x,y);c.rotate(.14*sin(x));
  c.drawImage(wire,-w*.5,-w*.14,w,w*.28);
  c.globalCompositeOperation="lighter";
  c.globalAlpha=.52+.11*cos(t*1.83+y)+.07*sin(t*2.7+x);
  c.drawImage(halo,-w*.5,-w*.14,w,w*.28);
  c.restore();
}
