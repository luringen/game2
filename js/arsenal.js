// Right-facing art. Last two fields are equipped length and bore height in source pixels.
const frames={
  pistol:[12,29,597,276,39,103], shell:[644,43,601,263,47,94],
  ak:[0,330,627,258,52,104], arc:[629,330,620,259,51,118],
  sniper:[0,621,627,280,62,132], grenade:[629,620,625,278,56,110],
  golden:[0,938,612,296,51,83], knife:[622,964,632,230,41,112]
};
const sheet=new Image();

const colors={ak:"#44ffdc",arc:"#49dfff",sniper:"#c294ff",golden:"#ffd244",shell:"#ff907b"};
export function weapon(c,kind,x,y){
  if(!sheet.src)sheet.src="img/arsenal.png";
  const [sx,sy,w,h,length,bore]=frames[kind]||frames.pistol;
  const scale=length/w;
  if(sheet.naturalWidth)c.drawImage(sheet,sx,sy,w,h,x,y-bore*scale,length,h*scale);
  else{
    c.fillStyle="#392032";c.fillRect(x,y-5,length,10);
    c.fillStyle="#ffc75b";c.fillRect(x+length-5,y-6,5,12);
  }
  return x+length;
}

export function firearm(c,kind,kick,t,accent){
  c.save();
  c.translate(5-kick*.8,7);
  c.rotate(-kick*.012);
  const end=weapon(c,kind,0,0);
  const color=colors[kind]||accent;
  if(kind==="arc"||kind==="golden"||kind==="sniper"||kind==="ak"){
    const x=kind==="arc"?end-9:kind==="sniper"?27:kind==="ak"?23:end;
    const aura=c.createRadialGradient(x,0,0,x,0,13+2*Math.sin(t*6));
    aura.addColorStop(0,color+"bb");aura.addColorStop(1,color+"00");
    c.fillStyle=aura;c.fillRect(x-16,-16,32,32);
  }
  if(kick>2){
    c.translate(end,0);
    c.scale(Math.min(1.45,kick/5),Math.min(1.4,kick/5));
    const length=kind==="sniper"?39:kind==="shell"?16:22;
    c.fillStyle=color;c.beginPath();c.moveTo(-2,0);
    c.lineTo(9,-9);c.lineTo(6,-3);c.lineTo(length,0);
    c.lineTo(6,3);c.lineTo(9,9);c.fill();
    c.fillStyle="#fffbe7";c.fillRect(-2,-1.6,length*.58,3.2);
  }
  c.restore();
}

export function cutlass(c,swing,phantom){
  c.save();c.translate(16,12);c.rotate(phantom?-1.55+2.9*swing:-1.1+2.1*swing);
  if(phantom){
    const edge=c.createLinearGradient(0,-10,0,9);
    ["#fffaff","#b240ff","#16082b","#320854","#d47dff"].forEach((col,i)=>edge.addColorStop(i/4,col));
    c.shadowBlur=10;c.shadowColor="#ac31ff";c.strokeStyle="#f1bcff";c.lineWidth=2;
    c.fillStyle=edge;c.beginPath();c.moveTo(6,-6);c.quadraticCurveTo(51,-3,87,-11);
    c.quadraticCurveTo(65,13,6,7);c.closePath();c.fill();c.stroke();
    c.shadowBlur=0;c.beginPath();c.rect(-12,-19,23,36);c.clip();
  }
  weapon(c,"knife",-10,0);
  c.restore();
}
