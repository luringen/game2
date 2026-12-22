import {wash, glow, boards} from "./scenery.js";
import {HUB_MAPS, HUB_SEATS, HUB_ARCADES, ARENA, INNER_X, INNER_W, WORLD_W, WORLD_H, WALL, LAGOONS} from "./map.js";

const ink="#201a32", gold="#ffda88";
function box(c,x,y,w,h,r,fill,line=ink,width=2) {
  c.beginPath();
  c.roundRect(x,y,w,h,r);
  c.fillStyle=fill;
  c.fill();
  if (line) {
    c.lineWidth=width;
    c.strokeStyle=line;
    c.stroke();
  }
}
function brass(c,y,h) {
  return wash(c,y,y+h,"#fff3ba","#ce8140","#ffdc82","#9c5330");
}
function disc(c,x,y,r,color) {
  c.beginPath();
  c.arc(x,y,r,0,Math.PI*2);
  c.fillStyle=color;
  c.fill();
}
// All upholstery, stitching and textile grain are baked once on the deck canvas.
function diamond(c,x,y,w,h,fill,edge){
  c.beginPath();c.moveTo(x,y-h);c.lineTo(x+w,y);c.lineTo(x,y+h);c.lineTo(x-w,y);c.closePath();
  c.fillStyle=fill;c.fill();
  if(edge){c.lineWidth=1;c.strokeStyle=edge;c.stroke()}
}
function grain(c,x,y,w,h,n){
  let seed=127;
  const rand=()=>((seed=seed*16807%2147483647)/2147483647);
  for(let i=0;i<n;i++){
    c.fillStyle=i%2?"#ffe09e1c":"#1008102b";
    c.fillRect(x+rand()*w,y+rand()*h,1+2*rand(),.9);
  }
}
export function seat(c,{x,y,w,h,turn,places}) {
  c.save();
  c.translate(x+w/2,y+h/2);
  if(turn)c.rotate(turn*Math.PI/2);
  const a=w/2,count=places??(turn?1:3);
  const wood=wash(c,-53,54,"#df9959","#63311f","#241012","#a55630","#421d14","#140c11");
  const velvet=(top,bottom)=>places
    ?(count===1?wash(c,top,bottom,"#e1a0bd","#954775","#672556","#321634","#160d24")
      :wash(c,top,bottom,"#a4e1bf","#32897a","#155762","#10364d","#07162d"))
    :count===1
    ?wash(c,top,bottom,"#996eb4","#5c3277","#372357","#1a1539","#0b0c1e")
    :wash(c,top,bottom,"#7dbfb1","#145853","#073439","#102441","#050e22");
  c.shadowBlur=22;c.shadowOffsetY=13;c.shadowColor="#04050cee";
  box(c,-a,-47,w,101,21,wood,"#120e0f",4);
  c.shadowColor="transparent";
  box(c,-a+3,-49,w-6,97,18,wood,"#bb804c",2);
  box(c,-a+9,-48,w-18,86,14,"#120f0e","#5b301f");
  // Rounded leather back with recessed buttons and diamond quilting.
  c.save();
  box(c,11-a,-45,w-22,53,13,velvet(-46,8),"#091818");
  c.clip();
  const pitch=(w-28)/(count*2);
  for(let row=0;row<5;row++){
    for(let i=-1;i<=count*2;i++){
      const u=14-a+pitch*(i+row%2*.5),v=-45+13*row;
      diamond(c,u,v,pitch*.5,13,"#03382b24","#00121190");
      glow(c,u,v-4,10,"#b8e3ae3c");
      if(row&&row<4){
        glow(c,u,v+10,7,"#00120fed");
        disc(c,u,v+12,2.4,"#051b1d");disc(c,u,v+12,1.3,"#d2a668");
      }
    }
  }
  grain(c,-a,-44,w,52,850);
  c.restore();
  // In the cabin local +Y faces the table. Give the outside a tall
  // rolled back and leave the lighter, stitched seat edge visible inside.
  if(places){
    box(c,11-a,-54,w-22,22,10,wash(c,-54,-32,"#b58e50","#3e7864","#14352a","#061717"),"#1e1411",2);
    for(let i=20;i<w-14;i+=13)disc(c,i-a,-49,1.3,"#f3c778");
  }
  const span=(w-32)/count;
  for(let i=0;i<count;i++){
    const u=16-a+i*span;
    box(c,u,3,span,38,8,velvet(3,41),"#071411",2);
    box(c,u+3,6,span-6,28,6,"#b9ecd009","#9fbf8761",1);
    glow(c,u+span*.48,13,18,"#b5d7ab24");
    grain(c,u+3,7,span-6,27,245);
    for(let n=0;n<6;n++){
      const v=u+8+(n*13)%(span-16);
      c.beginPath();c.moveTo(v,5);c.lineTo(v+1,19-n%4*2);c.lineTo(v+3,5);
      c.fillStyle="#010b2185";c.fill();
    }
  }
  for(const d of [-1,1]){
    const u=d*(a-12);
    box(c,u-11,-40,22,82,10,wood,"#22110f");
    const roll=c.createLinearGradient(u-10,0,u+10,0);
    ["#041815","#39695a","#184536","#081614"].forEach((col,i)=>roll.addColorStop(i/3,col));
    box(c,u-10,-41,20,73,9,roll,"#0e201c");
    for(const v of [-34,23])box(c,u-10,v,20,5,2,brass(c,v,5),"#63351a",1);
    disc(c,u,34,8,"#3e2219");disc(c,u,33,6,brass(c,27,11));disc(c,u,33,3,"#613a1c");
    if(count>1||d===1){
      c.save();c.translate(d*(a-40),places?-14:5);c.rotate(d*.36);
      if(count===1){c.translate(-8,-15);c.scale(.79,.79)}
      box(c,-17,-14,36,37,8,"#100e0a88",null);
      box(c,-18,-19,36,36,7,wash(c,-20,17,"#c295be","#662b67","#240e36"),"#dfb470",1.5);
      diamond(c,0,-1,14,14,"#531731","#d79350");diamond(c,0,-1,6,8,"#b98445",gold);
      c.restore();
    }
  }
  for(let i=19;i<w-14;i+=10)disc(c,i-a,45,1.5,"#f5c27b");
  c.restore();
}

export function rug(c,x,y,w,h){
  c.save();c.translate(x,y);
  const a=w/2,b=h/2;
  c.shadowColor="#09070ce6";c.shadowBlur=13;c.shadowOffsetY=6;
  box(c,-a,-b,w,h,4,"#35121c","#1e1015");
  c.shadowColor="transparent";
  for(let i=2;i<w;i+=4){
    c.fillStyle=i%3?"#c69c61":"#80562f";
    for(const d of [-1,1])c.fillRect(i-a,d*b,2,d*(5+i%5));
  }
  for(const [k,tone] of [[3,"#c39054"],[6,"#451725"],[10,"#c3955d"],[12,"#112c30"],[30,"#d4a36a"],[33,"#712439"],[39,"#ad7747"]]){
    box(c,k-a,k-b,w-k*2,h-k*2,3,tone,null);
  }
  box(c,41-a,41-b,w-82,h-82,3,wash(c,-b,b,"#130e32","#3d2049","#49204a","#291c40","#0d142f"),null);
  for(const d of [-1,1]){
    for(let u=24-a;u<a-16;u+=20)diamond(c,u,d*(b-21),9,7,"#ac5b37","#ffcb7c");
    for(let v=42-b;v<b-32;v+=20)diamond(c,d*(a-21),v,7,9,"#ae5732","#eebb77");
  }
  for(let j=0;j<h-94;j+=24)for(let i=0;i<w-96;i+=24){
    const u=47-a+i+(j%48?12:0);
    if(u<a-44)diamond(c,u,j+47-b,4,6,"#fecc851c");
  }
  for(const d of [-1,1])for(const k of [-1,1]){
    c.save();c.scale(d,k);c.translate(41-a,41-b);
    c.beginPath();c.moveTo(0,0);c.lineTo(53,0);c.lineTo(0,53);c.closePath();
    c.fillStyle="#113b3a";c.fill();c.strokeStyle="#d0a05a";c.stroke();
    diamond(c,14,14,9,9,"#9f5434",gold);c.restore();
  }
  for(let j=0;j<h;j+=3){c.fillStyle="#14081622";c.fillRect(-a,j-b,w,1)}
  grain(c,-a,-b,w,h,Math.round(w*h/33));
  c.restore();
}

function cabinet(c,{x,y,w,h,color,name}) {
  c.save();
  c.translate(x,y);
  glow(c,w/2,h/2,146,color+"62");
  box(c,4,10,w+4,h+4,15,"#19143199",null);
  box(c,0,0,w,h,12,wash(c,0,h,"#473965",ink,"#38284c"),ink,4);
  box(c,5,4,w-10,h-10,9,"#101932",color,2);
  box(c,9,7,w-18,24,6,wash(c,7,31,color,"#eaffff",color));
  c.textAlign="center";
  c.font="italic 900 18px Fredoka,sans-serif";
  c.fillStyle=ink;
  c.fillText(name,w/2,25);
  box(c,11,35,90,62,8,"#3e3962","#957498");
  box(c,16,40,80,52,5,"#0a1435");
  box(c,-3,99,w+6,30,7,wash(c,99,129,"#796489","#302840",ink),ink,3);
  box(c,1,122,w-2,4,2,color,null);
  disc(c,27,113,9,ink);
  box(c,25,101,4,13,2,gold);
  disc(c,27,102,7,"#ff4765");
  disc(c,25,100,2,"#fff6ad");
  for(let i=0;i<3;i++) {
    disc(c,61+i*14,111,6,ink);
    disc(c,61+i*14,110,4,[color,"#ff695f",gold][i]);
  }
  box(c,42,132,28,21,4,"#504264");
  box(c,53,135,6,14,2,ink,gold,1);
  for(const a of [14,77]) for(let j=0;j<4;j++) box(c,a,136+j*4,20,2,1,"#464564",null);
  c.restore();
}

export function arcadeScreens(c,t) {
  c.save();
  for(const [i,b] of HUB_ARCADES.entries()) {
    c.save();
    c.translate(b.x+17,b.y+41);
    c.beginPath();
    c.rect(0,0,78,50);
    c.clip();
    const p=t*2+i;
    c.fillStyle=b.color;
    if (i===0) {
      disc(c,39,22,15,"#ff9668");
      for(let j=0;j<5;j++) {
        c.fillStyle=j%2?"#096493":b.color;
        for(let x=0;x<78;x+=3) c.fillRect(x,27+j*5+Math.sin(x*.15+p+j)*3,3,6);
      }
      const x=38+Math.sin(p)*15;
      box(c,x-12,31,24,3,1,"#ffe094",null);
      c.fillStyle="#fffbe0";
      c.fillRect(x-2,19,4,12);
      c.fillRect(x-6,16,8,6);
    } else if (i===1) {
      for(let j=0;j<9;j++) {
        const x=10+j%3*23+Math.sin(p)*4,y=5+Math.floor(j/3)*10;
        c.fillRect(x,y,10,5);
        c.fillRect(x-2,y+2,14,2);
        c.fillStyle=ink;
        c.fillRect(x+2,y+1,2,2);
        c.fillRect(x+6,y+1,2,2);
        c.fillStyle=b.color;
      }
      const x=38+Math.sin(p*1.6)*26;
      c.fillStyle="#8bffff";
      c.fillRect(x-6,44,12,4);
      c.fillRect(x-2,40,4,5);
      c.fillRect(x,40-(p*20)%28,2,4);
    } else {
      disc(c,39,15,12,"#fd4d81");
      for(let j=0;j<16;j++) {
        const y=18+j*2;
        c.fillStyle="#332853";
        c.fillRect(30-j*2,y,18+j*4,2);
        c.fillStyle=b.color;
        for(const d of [-1,1]) c.fillRect(38+d*(9+j*2),y,3,2);
        if((j+Math.floor(p*5))%5<2)c.fillRect(38,y,2,2);
      }
      box(c,32+Math.sin(p)*10,35,14,10,2,"#ff6a42");
    }
    c.fillStyle="#09122755";
    for(let y=0;y<50;y+=3)c.fillRect(0,y,78,1);
    c.restore();
  }
  c.restore();
}

function mapPad(c,b) {
  const {x,y,w,h,light,dark}=b;
  glow(c,x+w/2,y+34,137,light+"75");
  box(c,x,y+7,w,h,20,"#301c35a6",null);
  box(c,x,y,w,h,18,"#092735",light,3);
  box(c,x+5,y+4,w-10,h-11,14,wash(c,y,y+h,dark,"#0a1c31","#061322"),ink,3);
  box(c,x+10,y+9,w-20,h-22,10,"#07152b44",light,1.6);
  c.fillStyle="#fff9db";
  c.font="bold 23px Fredoka,sans-serif";
  c.textAlign="center";
  c.textBaseline="middle";
  c.fillText(b.label.toUpperCase(),x+w/2+14,y+31,125);
  c.fillStyle=light;
  c.beginPath();
  c.moveTo(x+24,y+18);
  c.lineTo(x+42,y+30);
  c.lineTo(x+24,y+42);
  c.fill();
}

export function furnishClub(c,refit=false) {
  c.save();
  // Curved brass TV surround, walnut speaker grilles and a fluted console.
  c.translate(1040,0);
  if(!refit){
  glow(c,780,180,360,"#fdb65646");
  box(c,491,44,578,216,21,"#2b1539aa",null);
  box(c,500,40,560,178,15,brass(c,40,178),ink,4);
  box(c,506,46,548,166,11,"#2b2236");
  box(c,531,59,498,128,9,"#08152d","#bb8255");
  box(c,500,198,560,53,12,wash(c,198,251,"#ab6345","#442739","#2b1833"),ink,3);
  for(const x of [515,1045]) {
    for(let y=66;y<185;y+=5) box(c,x-4,y,8,2,1,"#ab7859",null);
    for(let j=0;j<12;j++) box(c,x+(x<780?1:-1)*j*5,207,3.5,32,1,"#bd8359",null);
  }
  box(c,577,204,406,38,8,"#271931","#d69d63",1);

  }
  for(const s of HUB_SEATS)seat(c,s);
  // Raking light from the four brass lanterns on the carpet corners.
  c.globalCompositeOperation="screen";
  for(const x of [496,1064]){
    for(const y of [411,881]){
      c.save();c.translate(x,y);c.scale(1,.54);
      glow(c,0,0,188,"#ffab492e");c.restore();
    }
  }
  c.globalCompositeOperation="source-over";
  c.translate(-1040,0);
  if(!refit)for(const b of HUB_MAPS) mapPad(c,b);
  for(const b of HUB_ARCADES) cabinet(c,b);
  c.restore();
}

export function clubFloor(c,pad=0,edge=INNER_X) {
  c.save();
  c.save();
  c.translate(0,-pad);
  boards(c,WORLD_W,WORLD_H+pad*2);
  c.restore();
  const x=edge+22,y=WALL+12-pad,w=WORLD_W-2*x,h=WORLD_H-2*y;
  for(const inset of [0,7]) box(c,x+inset,y+inset,w-inset*2,h-inset*2,16,"#21143014","#edb66c",inset?1:3);
  for(const {x,y,rx,ry} of LAGOONS) {
    for(const pad of [17,9]) {
      c.beginPath();
      c.ellipse(x,y,rx+pad,ry+pad,0,0,Math.PI*2);
      c.fillStyle=pad===17?"#291b31":"#995937";
      c.fill();
      c.strokeStyle=gold;
      c.lineWidth=3;
      c.stroke();
    }
  }
  for (const cy of [279,WORLD_H-279]) {
    glow(c,WORLD_W/2,cy,310,"#ffad4b55");
    box(c,1050,cy-100,340,200,24,wash(c,cy-100,cy+100,"#10566b","#1b8582","#12425b"),ink,4);
    for(const pad of [8,14]) box(c,1050+pad,cy-100+pad,340-pad*2,200-pad*2,17,"#0000",gold,1.5);
  }
  const a=ARENA;
  box(c,a.x,a.y,a.w,a.h,18,wash(c,a.y,a.y+a.h,"#632141","#ad3852","#581639"),ink,4);
  for(const pad of [10,18]) box(c,a.x+pad,a.y+pad,a.w-2*pad,a.h-2*pad,12,"#0000",gold,pad===10?4:1);
  c.restore();
}
