// Source rectangles in the two-row transparent atlas, ending at each belt.
const designs = [
  ["rook",  "#ff385c","#881c39","#ffd569","#ad613b", 30,  8,360,374],
  ["brine", "#549fff","#274478","#ffcc44","#7097cb",428,34,336,346],
  ["wick",  "#38ffa6","#114944","#adffdc","#59ffc5",810, 8,320,372],
  ["pinch", "#ff5929","#9a2919","#ffc359","#f44824",1202,70,344,326],
  ["pearl", "#ff42b0","#891252","#ffcb6e","#ed9967",1604,10,352,372],
  ["dredge","#ffaf35","#854527","#fff29c","#af672c",24,410,344,348],
  ["hex",   "#b26aff","#52208e","#ff94ea","#aa4ac4",430,410,336,356],
  ["gull",  "#effbff","#234783","#ffbd37","#f3efff",810,414,332,350],
  ["reef",  "#acfa41","#216448","#fcdf6d","#89bc50",1196,398,360,364],
  ["mimic", "#ffdb32","#70302a","#ff5486","#a35431",1598,410,366,352],
];

export const crew = Object.fromEntries(designs.map(([key,body,cloth,accent,skin,...frame]) =>
  [key,{key,name:key[0].toUpperCase()+key.slice(1),body,cloth,accent,skin,frame,
    boot:key==="gull"?"#f69923":"#492738",gun:"#343047",gunTrim:accent}]));

export const atlas = new Image();
atlas.src = "img/crew.png";

// Alpha-masked rim light. At most four small masks per character.
const rims=new Map();
function rim(look,color){
  const key=look.key+color;
  if(rims.has(key))return rims.get(key);
  const mask=document.createElement("canvas");
  mask.width=mask.height=96;
  const c=mask.getContext("2d");
  c.drawImage(atlas,...look.frame,0,0,96,96);
  c.globalCompositeOperation="source-in";
  const light=c.createLinearGradient(10,0,68,85);
  light.addColorStop(0,color);light.addColorStop(.45,color+"00");light.addColorStop(1,color+"77");
  c.fillStyle=light;c.fillRect(0,0,96,96);
  rims.set(key,mask);return mask;
}
// Keep the torso upright independently of the weapon.
export function pirateBody(c,look,step,breath,flash,time,sky) {
  const [x,y,w,h]=look.frame;
  const scale=39/Math.max(w,h);
  const hover=look.key==="wick"?3+2*breath:0;
  c.save();
  c.translate(0,11-hover);
  c.rotate(step*.065);
  if(look.key==="wick" || look.key==="hex"){
    for(let i=0;i<5;i++){
      const u=(time*.65+i*.2)%1;
      c.fillStyle=look.accent;
      c.beginPath();c.arc(-14+Math.sin(i*7+time)*4,4-u*29,1.6*(1-u),0,Math.PI*2);c.fill();
    }
  }
  if(atlas.naturalWidth){
    const dw=w*scale, dh=h*scale;
    c.drawImage(atlas,x,y,w,h,-dw/2,-dh,dw,dh);
    if(sky){
      c.save();c.globalCompositeOperation="screen";
      const alpha=c.globalAlpha*sky.strength*(.41+.17*sky.pulse+.35*sky.flash);
      for(const [phase,strength] of [[sky.a,1-sky.k],[sky.b,sky.k]]){
        if(!strength)continue;
        c.globalAlpha=alpha*strength;
        c.drawImage(rim(look,phase.light),-dw/2,-dh,dw,dh);
      }
      c.restore();
    }
    if(flash>0){
      c.globalCompositeOperation="lighter";
      c.globalAlpha*=Math.min(.85,flash);
      c.drawImage(atlas,x,y,w,h,-dw/2,-dh,dw,dh);
    }
  }else{
    c.fillStyle=look.body;
    c.beginPath();c.arc(0,-12,16,0,Math.PI*2);c.fill();
    c.fillStyle="#132035";c.font="bold 17px sans-serif";c.textAlign="center";
    c.fillText(look.name[0],0,-6);
  }
  c.restore();
}
