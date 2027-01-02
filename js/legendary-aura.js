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
let ice;
function shard(c,x,y,size,a,p){
  ice??=new Path2D("M0 -2.6 L1.12 0 0 2.5 -1.12 0 Z");
  c.save();c.translate(x,y);c.rotate(a);c.scale(size,size);
  c.fillStyle=p[2]+"bd";c.strokeStyle=p[3];c.lineWidth=.2;c.fill(ice);c.stroke(ice);
  c.fillStyle=p[3]+"dc";c.beginPath();c.moveTo(0,-2.5);c.lineTo(.9,0);
  c.lineTo(-.1,.56);c.fill();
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
  const p=look.palette,id=look.id,wet=look.hero==="siren",heavy=look.hero==="wick";
  const detail=f.previewRim||f.sceneDetail>=2;
  if(front&&!wet)return;
  c.save();c.lineJoin=c.lineCap="round";
  if(!front){
    const glow=.39+.064*sin(2.6*t)+.18*power;
    halo(c,0,-14,heavy?42:36,p[1],glow);
    c.save();c.scale(1,.24);halo(c,0,81,heavy?34:27,p[2],glow*.84);c.restore();
    if(!wet){
      const frost=id==="frost_tyrant",hot=id==="obsidian_inferno",sky=id==="celestial_wrath";
      const alpha=c.globalAlpha;
      for(let i=0;i<(detail?20:9);i++){
        const u=(i*.382+t*(.16+.018*(i%6)))%1;
        const x=(i%2?1:-1)*((heavy?22:14)+6*sin(i*31.7)+4*sin(t*1.8+i*12+u*5));
        const y=19-58*u;
        c.globalAlpha=alpha*sin(u*PI);
        if(hot||i%3)halo(c,x,y,3.8,p[2],.53);
        if((frost||sky)&&i%3===0)shard(c,x,y,.55+.23*sin(i*3),sin(i+t)*.3,p);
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
