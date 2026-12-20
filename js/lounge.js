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
function seat(c,{x,y,w,h,turn}) {
  c.save();
  c.translate(x+w/2,y+h/2);
  box(c,-w/2+3,-h/2+11,w+6,h+5,23,"#230f3099",null);
  if (turn) c.rotate(turn*Math.PI/2);
  const a=w/2, count=turn?1:3;
  const velvet=(top,bottom)=>wash(c,top,bottom,"#84ded1","#209a99","#106075","#123850");
  box(c,-a,-47,w,97,19,brass(c,-47,97),ink,4);
  box(c,4-a,-44,w-8,90,16,"#103749");
  const span=(w-42)/count;
  for(let i=0;i<count;i++) {
    const left=21-a+i*span;
    box(c,left,-40,span,63,10,velvet(-40,25),"#093346",2);
    box(c,left+4,-36,span-8,55,8,"#ffffff04","#baffda68",1);
    for(const k of [.29,.71]) {
      const px=left+span*k;
      disc(c,px,-12,4,"#15435b66");
      disc(c,px,-11,2.1,"#122e45");
      disc(c,px,-12,1.3,gold);
    }
  }
  for(const d of [-1,1]) {
    const arm=d*(a-12);
    box(c,arm-10,-47,20,85,10,velvet(-48,39),ink,2);
    box(c,arm-8,-43,16,6,3,brass(c,-43,6),null);
    if (!turn) {
      c.save();
      c.translate(d*(a-42),1);
      c.rotate(d*.32);
      box(c,-17,-14,36,35,7,"#11224085",null);
      box(c,-18,-18,36,34,8,wash(c,-18,16,"#ffd398","#ee7765","#9c3658"),gold,2);
      c.rotate(Math.PI/4);
      box(c,-8,-8,16,16,2,"#b44652",gold,1.5);
      disc(c,0,0,3,gold);
      c.restore();
    }
  }
  box(c,-a+3,17,w-6,29,12,velvet(17,45),ink,3);
  box(c,-a+8,20,w-16,22,10,"#ffffff08","#fbe3a6",1.3);
  for(let i=0;i<count*3;i++) {
    const px=(i+.5)*(w-22)/(count*3)-a+11;
    disc(c,px,32,3,"#13394d");
    disc(c,px,31,1.6,gold);
  }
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

export function furnishClub(c) {
  c.save();
  // Curved brass TV surround, walnut speaker grilles and a fluted console.
  c.translate(1040,0);
  glow(c,780,180,360,"#59deff66");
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

  for(const s of HUB_SEATS) seat(c,s);
  c.translate(-1040,0);
  for(const b of HUB_MAPS) mapPad(c,b);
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
