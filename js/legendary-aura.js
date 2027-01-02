// Render in the captain's local plane on either side of the skinned mesh.
// The worker and match renderer share these paths. No network particle state.
const {PI,sin,cos}=Math,turn=PI*2;
const halos=new Map();
function halo(c,x,y,size,color,alpha){
  let tile=halos.get(color);
  if(!tile){
    tile=new OffscreenCanvas(96,96);
    const d=tile.getContext("2d"),g=d.createRadialGradient(48,48,0,48,48,48);
    g.addColorStop(0,color);g.addColorStop(.33,color+"78");
    g.addColorStop(.65,color+"1c");g.addColorStop(1,color+"00");
    d.fillStyle=g;d.fillRect(0,0,96,96);halos.set(color,tile);
  }
  const opacity=c.globalAlpha;
  c.globalAlpha=opacity*alpha;c.drawImage(tile,x-size,y-size,size*2,size*2);
  c.globalAlpha=opacity;
}
let glint,ice,moon,crest,head,mane,eye;
function preparePaths(){
  glint=new Path2D("M0 -3 Q.14 -.19 2 0 Q.14 .18 0 3 Q-.14 .18 -2 0 Q-.14 -.19 0 -3");
  ice=new Path2D("M0 -2.6 L1.12 0 0 2.5 -1.12 0 Z");
  moon=new Path2D("M-1 -2.4 Q3.4 0 -1 2.4 Q1.1 0 -1 -2.4");
  crest=new Path2D("M-12 2 Q-12 -2 -6 -3 Q-8 -1 -5 -1 Q-2 -2 -3 -5 Q-1 -4 0 -7 Q1 -4 3 -5 Q2 -2 5 -1 Q8 -1 6 -3 Q12 -2 12 2 Q10 -2 7 0 Q4 2 2 0 L0 3 L-2 0 Q-4 2 -7 0 Q-10 -2 -12 2Z");
  head=new Path2D("M-11 0 Q-8 -3 -3 -2 L-9 -5 Q-6 -4 -3 -4 L-6 -8 Q-1 -4 2 -4 Q4 -4 5 -1 L9 0 L8 2 L7 1.6 L6 3 L5 1.3 L2 1 Q4 3 7 3.4 L6 4 Q3 4 0 2 Q-3 5 -7 4 L-3 2 Q-8 3 -10 6 Q-9 2 -6 1Z");
  mane=new Path2D("M4 -2 Q0 -3 -2 -1 Q0 -4 -5 -6 M0 -2 Q-7 -4 -11 -1 M5 0 Q-1 -1 -4 2 M2 1 Q-2 0 -6 4 M7 .5 Q13 1 11 5 Q10 8 7 6 M5 .3 Q1 0 -1 3 Q-4 6 -7 5");
  eye=new Path2D("M1 -2.1 L4 -.85 Q2.2 .04 1 -2.1");
}
function jewel(c,x,y,size,a,path,p){
  c.save();c.translate(x,y);c.rotate(a);c.scale(size,size);
  c.fillStyle=p[2]+"bd";c.strokeStyle=p[3];c.lineWidth=.2;c.fill(path);c.stroke(path);
  if(path===ice){
    c.fillStyle=p[3]+"dc";c.beginPath();c.moveTo(0,-2.5);c.lineTo(.9,0);
    c.lineTo(-.1,.56);c.fill();
  }
  c.restore();
}
const inner=new Float32Array(122);
function dragon(c,p,t,flip){
  c.save();c.translate(flip?-18:18,-27+1.6*sin(2*t));
  c.scale(flip?-.87:1,flip?.87:1);c.rotate(.24+.09*sin(t*1.72));
  // Three linked cubic arcs. Tangents shape the taper and dorsal fins.
  const sway=sin(1.7*t)*3.2;
  const fins=new Path2D(),scales=new Path2D();
  const lip=new Path2D(),belly=new Path2D(),stream=new Path2D();
  let lastX=-1,lastY=1;
  for(let i=0;i<=60;i++){
    const u=i/60,a=turn*u;
    const x=-2-17*(1-cos(a*1.5))+.64*sway*sin(a);
    const y=1+u*34-11*sin(a*1.5)+sway*sin(a*1.5)*cos(a);
    const nx=x-lastX,ny=y-lastY,len=Math.hypot(nx,ny)||1;
    const width=(2.18+.31*sin(4*a+t*3))*(1-u*u)*Math.min(1,i*.42);
    const bx=-ny/len*width,by=nx/len*width;
    stream.lineTo(x+bx,y+by);
    inner[i*2]=x-bx;inner[i*2+1]=y-by;
    lip.lineTo(x+bx,y+by);belly.lineTo(x-bx,y-by);
    if(i%2===1&&i<42){
      fins.moveTo(x+bx,y+by);fins.quadraticCurveTo(x+nx+bx,y+ny+by,x+nx*1.7+bx*1.98,y+ny*1.7+by*1.98);
      fins.lineTo(x+2*nx+bx*.6,y+2*ny+by*.6);
      scales.moveTo(x+bx*.8,y+by*.8);scales.quadraticCurveTo(x-nx*1.5,y-ny*1.5,x-bx*.8,y-by*.8);
    }
    lastX=x;lastY=y;
  }
  for(let i=60;i>=0;i--)stream.lineTo(inner[i*2],inner[i*2+1]);
  stream.closePath();
  const mist=c.createLinearGradient(0,-8,0,35);
  mist.addColorStop(0,p[3]+"aa");mist.addColorStop(.24,p[2]+"b6");
  mist.addColorStop(.6,p[1]+"92");mist.addColorStop(1,p[2]+"1a");
  c.fillStyle=mist;c.fill(stream);
  for(const [color,width] of [[p[2]+"22",2.5],[p[3]+"b8",.24]]){
    c.strokeStyle=color;c.lineWidth=width;c.stroke(lip);
  }
  c.strokeStyle=p[3]+"84";c.lineWidth=.22;c.stroke(belly);
  c.fillStyle=p[2]+"ad";c.fill(fins);
  c.lineWidth=.13;c.strokeStyle=p[3]+"8c";c.stroke(scales);
  c.scale(1.14,1.14);
  halo(c,0,0,13,p[2],.32);
  const glaze=c.createLinearGradient(0,-5,0,4);
  glaze.addColorStop(0,p[3]);glaze.addColorStop(.4,p[2]);glaze.addColorStop(1,p[1]);
  c.fillStyle=glaze;c.fill(head);c.lineWidth=.24;c.strokeStyle=p[3];c.stroke(head);
  c.lineWidth=.25;c.stroke(mane);c.strokeStyle=p[0];c.lineWidth=.43;c.stroke(eye);c.fillStyle="#ffffff";c.fill(eye);c.restore();
}
function coronet(c,p,t,kind){
  c.save();c.translate(0,-35+sin(t*1.66)*.87);
  const sky=kind==="celestial_wrath";
  const tint=sky?"#ffd692":p[3];
  halo(c,0,0,17,p[2],.64);
  if(kind==="void_emperor"){
    jewel(c,0,0,1,0,crest,p);jewel(c,0,-3,.99,0,ice,p);
  }else{
    c.beginPath();c.arc(0,0,sky?10:7,0,turn);
    if(!sky){c.fillStyle="#130c28";c.fill();halo(c,2,2,10,p[1],.75)}
    c.strokeStyle=tint;c.lineWidth=.38;c.stroke();
    if(sky)jewel(c,0,0,2.1,.35,moon,p);
    for(let i=0;i<6;i++){
      const a=i*turn/6+t*.43,r=sky?10:12;
      const x=r*cos(a),y=r*sin(a)*(sky?1:.63);
      if(!sky)jewel(c,x,y,.92,a,moon,p);
      else{
        halo(c,x,y,4.7,tint,.64);c.save();c.translate(x,y);c.fillStyle=tint;c.fill(glint);c.restore();
      }
    }
  }
  c.restore();
}
// Split a helical stream at the two depth crossings. Each lip tapers
// separately and carries slower-moving, specular droplets.
function current(c,p,t,front,radius,lift,speed,detail){
  const n=detail?36:20,start=front?0:PI;
  const phase=speed*t;
  for(let j=0;j<3;j++){
    c.beginPath();
    for(let i=0;i<=n;i++){
      const a=start+PI*i/n,w=sin(a*3+phase),r=radius+w*1.16+j*.32+cos(5*a-phase)*.49;
      const y=lift+sin(a)*6+cos(a+phase*.6)*4+cos(a*2-phase)*2;
      c.lineTo(cos(a)*r,y+(j-1)*(.86+.73*w)+.32*sin(a*7+phase*j));
    }
    c.strokeStyle=j===0?p[1]+"7c":j===1?p[2]+"a1":p[3]+"e4";c.lineWidth=j===0?2.45:j===1?1.13:.35;c.stroke();
  }
  for(let i=0;i<(detail?9:4);i++){
    const a=turn*i/9+phase*.48;
    if((sin(a)>0)!==front)continue;
    const x=(radius+2+sin(7*i))*cos(a),y=lift+sin(a)*6+4*cos(a+phase*.6)+sin(19*i+phase)*4;
    const r=.26+.5*cos(i*4+phase)**2;
    c.beginPath();c.arc(x,y,r,0,turn);c.fillStyle=p[2]+"80";c.fill();
    c.strokeStyle=p[3];c.lineWidth=.17;c.stroke();c.fillStyle="#ffffff";c.fillRect(x-.5*r,y-.5*r,r*.55,r*.57);
  }
}
export function staffOrbit(c,look,tip,t,power){
  const p=look.palette;
  c.save();c.translate(tip.orb.x/1.2,tip.orb.y/1.2);c.globalCompositeOperation="lighter";
  halo(c,0,0,8+power*4,p[2],.63+.09*sin(t*3));
  c.rotate(t*2);c.scale(1,.77);
  for(let i=0;i<3;i++){
    c.rotate(turn/3);c.beginPath();c.moveTo(4,-1);c.quadraticCurveTo(3,-4,-1,-3);
    c.quadraticCurveTo(4,-5,4,-1);c.fillStyle=p[3];c.fill();
  }
  c.restore();
  if(power>.01)halo(c,tip.hand.x/1.2,tip.hand.y/1.2,10,p[2],power*.87);
}
export function legendAura(c,look,t,power,front,f){
  if(!glint)preparePaths();
  const p=look.palette,id=look.id,wet=look.hero==="siren",heavy=look.hero==="wick";
  const detail=f.previewRim||f.sceneDetail>=2;
  if(front&&!wet)return;
  c.save();c.lineJoin=c.lineCap="round";
  if(!front){
    const glow=.39+.064*sin(2.6*t)+.18*power;
    halo(c,0,-14,heavy?42:36,p[1],glow);
    c.save();c.scale(1,.24);halo(c,0,81,heavy?34:27,p[2],glow*.84);c.restore();
    if(id==="jade_dragon"||id==="abyssal_tide")dragon(c,p,t,wet);
    if(id==="void_emperor"||id==="inferna_void_emperor"||id==="celestial_wrath")coronet(c,p,t,id);
    if(!wet){
      const frost=id==="frost_tyrant",hot=id==="obsidian_inferno",sky=id==="celestial_wrath";
      const alpha=c.globalAlpha;
      for(let i=0;i<(detail?20:9);i++){
        const u=(i*.382+t*(.16+.018*(i%6)))%1;
        const x=(i%2?1:-1)*((heavy?22:14)+6*sin(i*31.7)+4*sin(t*1.8+i*12+u*5));
        const y=19-58*u;
        c.globalAlpha=alpha*sin(u*PI);
        if(hot||i%3)halo(c,x,y,3.8,p[2],.53);
        if((frost||sky)&&i%3===0)jewel(c,x,y,.55+.23*sin(i*3),sin(i+t)*.3,ice,p);
        else if(hot||i%2){
          c.fillStyle=i%3?p[2]:p[3];c.fillRect(x,y,.37,hot?1.3:.56);
        }else halo(c,x,y,10,p[2],.23);
      }
    }
  }
  if(wet){
    c.globalAlpha*=front?.76:.96;
    current(c,p,t,front,18+power*2,9,1.6,detail);
    if(id!=="abyssal_tide")current(c,p,t,front,20,-7,-1.33,detail);
  }
  c.restore();
}
