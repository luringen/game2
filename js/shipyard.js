import {wash, glow} from "./scenery.js";
import {relief} from "./materials.js";

const tau=Math.PI*2, ink="#0a141c";
export function metal(c,x,w,iron=false){
  const g=c.createLinearGradient(x,0,x+w,0);
  const colors=iron?["#0c1820","#516773","#96a79e","#34464b","#19272f","#080f19","#5e7069"]:
    ["#39251e","#a16a38","#fff3b3","#d89643","#814922","#523121","#deb265"];
  colors.forEach((v,i)=>g.addColorStop(i/6,v));
  return g;
}
function oval(c,x,y,w,h,fill,edge,width=1){
  c.beginPath();c.ellipse(x,y,w,h,0,0,tau);c.fillStyle=fill;c.fill();
  if(edge){c.strokeStyle=edge;c.lineWidth=width;c.stroke()}
}
function shape(c,fill,...p){
  c.beginPath();c.moveTo(p[0],p[1]);
  for(let i=2;i<p.length;i+=2)c.lineTo(p[i],p[i+1]);
  c.closePath();c.fillStyle=fill;c.fill();
}
export function stud(c,x,y){
  oval(c,x,y,2.7,2.5,"#201b1a");
  oval(c,x,y-1,2,1.8,"#a48258");
  oval(c,x-.5,y-2,1,.7,"#ffedb9");
}

// World-space oak. Shear the courses independently of physics and floor markings.
export function oak(c,w,h,warm=false){
  let seed=3819;
  const rand=()=> (seed=seed*16807%2147483647)/2147483647;
  c.save();
  c.fillStyle="#101918";c.fillRect(0,0,w,h);
  c.transform(1,-.114,0,1,0,0);
  for(let y=0;y<h+w*.114;y+=36){
    for(let x=-rand()*330;x<w;){
      const l=232+rand()*248, tone=rand()*18;
      c.save();c.translate(x,y);
      const base=v=>'rgb('+[v+tone+17,v+tone+13,v+tone+3].join(',')+')';
      shape(c,wash(c,0,36,base(91),base(70),base(76),base(52)),1,4,5,1,l-4,1,l,5,l-1,32,l-5,35,3,35);
      shape(c,"#ffdc9c65",3,2,l-6,1,l-23,2,7,3,2,17);
      shape(c,"#050d124d",l-5,34,l-1,7,l,34,11,35);
      const knot=30+rand()*(l-60),v=9+rand()*18;
      for(let j=0;j<39;j++){
        const a=3+rand()*(l-12), b=Math.min(l-3,a+rand()*162), z=3+rand()*29;
        const bend=u=>z+Math.sign(z-v)*4*Math.exp(-(((u-knot)/29)**2)-Math.abs(z-v)/7);
        c.beginPath();c.moveTo(a,bend(a));
        for(let u=a+12;u<b;u+=12)c.lineTo(u,bend(u)+rand()*.85);
        c.lineTo(b,bend(b));c.lineTo(a,bend(a)+rand()*2);
        c.fillStyle=j%3?"#130c102c":"#ffe9b523";c.fill();
      }
      if(rand()<.6){
        oval(c,knot,v,10,3,"#201b184a","#ffcd8a36");
        oval(c,knot,v,5,1.6,"#1b15166b");
      }
      for(const d of [0,1]){
        c.save();if(d){c.translate(l,36);c.rotate(Math.PI)}
        for(const z of [8,27])stud(c,8,z);
        const z=12+rand()*10;
        shape(c,"#161418aa",1,z-2,21,z,40,z-1,35,z,58+rand()*64,z+1,28,z+1,1,z+2);
        shape(c,"#f9d99d66",2,z+2,38,z+1,5,z+3);
        c.restore();
      }
      if(rand()<.14&&!warm){
        glow(c,l*.5,35,83,"#20ffc74d");
        shape(c,"#70ffdb",l*.21,36,l*.46,34,l*.49,30,l*.48,35,l*.77,36);
      }
      c.restore();x+=l;
    }
  }
  relief(c,w,h+w*.114,36);
  c.restore();
  c.save();
  c.globalCompositeOperation="multiply";
  c.fillStyle=warm?wash(c,0,h,"#927462","#dbb38e","#c7a582","#bc987c","#806752"):wash(c,0,h,"#334457","#b9aaa1","#99b9b8","#a8998a","#344753");c.fillRect(0,0,w,h);
  c.globalCompositeOperation="screen";
  for(let i=0;i<42;i++){
    c.save();c.translate(rand()*w,rand()*h);c.rotate(-.114);c.scale(1,.08+rand()*.21);
    glow(c,0,0,100+rand()*270,warm?"#edb97418":"#89dadc19");c.restore();
  }
  c.restore();
}

export function rose(c,x,y,r){
  c.save();c.translate(x,y);c.scale(r/100,r/100);
  oval(c,0,0,100,100,"#07192359","#201819",5);
  for(const a of [99,94,77,73])oval(c,0,0,a,a,"#0000","#d7ac68",1.3);
  for(let i=0;i<64;i++){
    c.rotate(tau/64);c.fillStyle="#ecc889";c.fillRect(-.9,81,1.8,i%4?5:12);
  }
  for(let i=0;i<16;i++){
    const l=i%2?47:i%4?68:90;
    shape(c,"#d4ad70",0,-l,-9,-10,0,0);
    shape(c,"#654b34",0,-l,9,-10,0,0);
    c.rotate(tau/16);
  }
  oval(c,0,0,13,13,metal(c,-13,26),ink,2);
  oval(c,0,0,8,8,wash(c,-8,8,"#abfff1","#10867d","#03212a"),ink,2);
  c.restore();
}

export function rope(c,x,y,w,sag){
  c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+w*.5,y+2*sag,x+w,y);
  for(const [color,width,dash] of [[ink,9,[]],["#815338",6,[]],["#d7ad72",5,[3,2]]]){
    c.strokeStyle=color;c.lineWidth=width;c.setLineDash(dash);c.stroke();
  }
  c.setLineDash([]);
}
export function barrel(c,x,y){
  c.save();c.translate(x,y);
  oval(c,6,6,33,19,"#04080eb3");
  const wood=c.createLinearGradient(-28,0,28,0);
  ["#271b19","#8d502e","#b4743d","#603317","#311e19"].forEach((a,i)=>wood.addColorStop(i/4,a));
  for(let i=0;i<=42;i++){
    const r=24+4*Math.sin(i/42*Math.PI);
    oval(c,0,-i,r,14,[4,5,6,7,31,32,33,34].includes(i)?metal(c,-r,r*2,true):wood);
  }
  for(let i=-2;i<=2;i++){
    c.fillStyle="#13091173";c.fillRect(10*i,-14,1,16);stud(c,i*10,8-Math.abs(i)*2);
  }
  oval(c,0,-43,24,14,"#43281c","#e5b16c",2);
  oval(c,0,-42,20,11,wash(c,-53,-31,"#261d1e","#925334","#653a29"),ink);
  for(let i=-1;i<2;i++){c.fillStyle="#1c1717";c.fillRect(-17,-44+i*5,34,1)}
  stud(c,8,-39);c.restore();
}
export function gun(c,x,y,d){
  c.save();c.translate(x,y);c.scale(d,1);
  oval(c,7,10,73,23,"#050c12a8");
  for(const z of [-18,9]){
    c.fillStyle=wash(c,z-13,z+11,"#cd8c4c","#73402a","#281e21");c.fillRect(-40,z-13,82,24);
    for(const a of [-30,28]){
      oval(c,a,z+8,13,13,"#563729",ink,3);oval(c,a,z+8,8,8,metal(c,a-8,16,true));stud(c,a,z+8);
    }
  }
  c.save();c.translate(0,-25);c.rotate(-.18);
  oval(c,-39,0,14,17,metal(c,-53,28,true),ink,2);
  c.fillStyle=wash(c,-18,18,"#0a1119","#779099","#394950","#1a232a","#070e18","#374247");
  c.fillRect(-39,-17,103,34);
  for(const a of [-38,-30,7,49,60]){
    c.fillStyle=wash(c,-19,19,"#86522a","#ffeab0","#bd8041","#452c21","#b88b4a");c.fillRect(a,-19,5,38);
  }
  oval(c,65,0,10,20,"#87592f","#eabe78",2);oval(c,66,0,7,15,"#060d12",ink);
  c.restore();c.restore();
}

export function lantern(c,x,y,ghost=false){
  c.save();c.translate(x,y);
  oval(c,2,12,17,7,"#13101399");
  oval(c,0,-21,5,6,"#0000","#c08347",2);
  shape(c,ink,-15,-13,0,-21,15,-13,11,13,-11,13);
  shape(c,ghost?wash(c,-12,10,"#006657","#04c490","#cbfff5","#19fdb5"):wash(c,-12,10,"#b74812","#ffa321","#fff08a","#ff7715"),-11,-11,11,-11,8,9,-8,9);
  oval(c,0,2,4,7,"#fff9c1");
  for(const dy of [-13,9]){c.fillStyle=metal(c,-14,28);c.fillRect(-14,dy,28,4)}
  for(const dx of [-7,6]){c.fillStyle="#54311c";c.fillRect(dx,-10,2,20)}
  glow(c,0,0,52,ghost?"#41d5b54d":"#ff911c77");c.restore();
}

export function railSection(c,l){
    c.fillStyle=wash(c,0,93,"#040a10ee","#040c125c","#00000000");c.fillRect(0,0,l,93);
    c.fillStyle=wash(c,0,39,"#8a6c4c","#263036","#0d171e","#54382a","#10151a");c.fillRect(0,0,l,39);
    c.fillStyle="#cfab74";c.fillRect(0,1,l,2);
    const n=Math.ceil(l/142),step=l/n;
    for(let j=0;j<n;j++){
      const x=j*step;
      rope(c,x,11,step,14);
      c.fillStyle=metal(c,x-10,20,true);c.fillRect(x-10,0,20,42);
      stud(c,x,6);stud(c,x,34);
      for(let k=0;k<8;k++)oval(c,x+17+k*7,12+Math.sin(k*.45)*12,5,k%2?2:4,"#0000","#ba9463",1.6);
    }
}

export function bulwark(c,w,h,refit=false){
  c.save();
  for(let i=0;i<4;i++){
    c.save();
    const l=i%2?h:w;
    c.translate(i===1||i===2?w:0,i>=2?h:0);c.rotate(i*Math.PI/2);
    railSection(c,l);
    c.restore();
  }
  for(const y of refit?[h-56]:[62,h-56]){
    for(let x=282;x<w-120;x+=394){
      gun(c,x,y,x<w/2?1:-1);
      barrel(c,x+(x<w/2?-80:80),y+9);
    }
  }
  c.restore();
}

// Timber stringers flank the clear opening. Their feet sit flush with the
// floor and overlap the corner posts at the landing, never the walkable gap.
function staircase(c,timber,gap,run){
  const half=gap/2, step=run/5;
  c.save();
  c.shadowBlur=12;c.shadowOffsetY=6;c.shadowColor="#070d12de";
  c.fillStyle="#1a1111";c.fillRect(-half-21,-4,gap+42,run+7);
  c.shadowColor="transparent";
  for(let j=0;j<5;j++){
    const y=j*step,r=half+1+j*1.6;
    c.fillStyle=wash(c,y,y+step,"#f2c487","#ac7544","#774128","#59311f","#271619","#130d12");
    c.fillRect(-r,y,r*2,step-1);
    for(let i=0;i<6;i++){
      c.fillStyle=i%2?"#ffcea640":"#30101455";
      c.fillRect(-r+9+((i*29+j*17)%47),y+2+i*1.3,25+i*3,.85);
    }
    for(const sign of [-1,1])stud(c,sign*(r-10),y+5);
  }
  for(const sign of [-1,1]){
    c.save();c.translate(sign*(half+12),-11);c.rotate(-sign*.085);
    timber(c,{x:-13,y:0,w:26,h:run+17});
    c.fillStyle="#ffe0a990";c.fillRect(-sign*9,13,2,run-10);
    for(const y of [8,run+9]){
      oval(c,0,y,6,6,metal(c,-6,12),ink,1.3);stud(c,0,y);
    }
    c.restore();
  }
  c.restore();
}

// Deathmatch only. Baked once per landing, including the amber pools on the deck.
export function captainPlatform(c,{x,y,w,h}){
  const half=w/2, gap=55, rise=h/2, run=76, end=rise+run;
  c.save();c.translate(x+half,y+rise);
  c.save();
  c.shadowBlur=30;c.shadowOffsetY=9;c.shadowColor="#090506ee";
  c.fillStyle="#130c0b";c.beginPath();c.roundRect(-half,-end,w,2*end,8);c.fill();
  c.shadowBlur=10;c.shadowOffsetY=3;c.fill();
  c.restore();

  // Short quarter-sawn boards and five worn treads at either end.
  for(let i=0;i<8;i++){
    const v=-rise+i*h/8;
    c.fillStyle=wash(c,v,v+h/8,"#9d6742","#603921","#492619","#291516");
    c.fillRect(-half,v,w,h/8-1);
  }
  for(const d of [-1,1]){
    c.save();c.scale(1,d);c.translate(0,rise);
    for(let i=0;i<5;i++){
      const v=i*run/5;
      c.fillStyle=wash(c,v,v+run/5,"#c38c54","#764224","#4d2819","#21110e","#100a0c");
      c.fillRect(-gap-6,v,2*gap+12,run/5-1);
      for(let j=0;j<10;j++){
        c.fillStyle=j%3?"#31190c47":"#ffc58445";
        c.fillRect(-gap+((i*37+j*21)%70),v+1+j*.74,12+(j*17)%30,1);
      }
      for(const sign of [-1,1])stud(c,sign*(gap-7),v+4);
    }
    c.fillStyle=wash(c,run-8,run+1,"#6b401f","#e8b675","#80512c","#241310");
    c.fillRect(-gap,run-8,gap*2,9);
    c.translate(0,run+5);c.scale(1,.58);
    glow(c,0,0,116,"#ff9b2d4d");glow(c,0,0,64,"#ffbc573d");
    c.restore();
  }

  // Walnut cheeks, inset iron straps and small countersunk brass pins.
  for(const d of [-1,1]){
    c.save();c.scale(d,1);
    const edge=half-28;
    const wood=c.createLinearGradient(edge,0,half,0);
    ["#201311","#ad7851","#68402a","#472920","#2e1b14","#160e0e"].forEach((v,i)=>wood.addColorStop(i/5,v));
    c.beginPath();c.roundRect(edge,-end,28,2*end,6);
    c.fillStyle=wood;c.fill();c.strokeStyle="#160f0c";c.lineWidth=2;c.stroke();
    for(let j=0;j<19;j++){
      const u=edge+3+j*1.14,v=-end+10+(j*73)%165;
      c.beginPath();c.moveTo(u,v);c.quadraticCurveTo(u+3*Math.sin(j),v+62,u,v+130);
      c.strokeStyle=j%3?"#2b130c61":"#d6a86a35";c.lineWidth=.85;c.stroke();
    }
    for(const sign of [-1,1]){
      c.save();c.scale(1,sign);
      c.fillStyle=wash(c,48,79,"#211714","#745139","#3b251d","#201512");
      c.beginPath();c.roundRect(gap,47,half-gap,32,5);c.fill();
      c.fillStyle=metal(c,gap,half-gap,true);c.globalAlpha=.48;
      c.fillRect(gap,54,half-gap,17);c.globalAlpha=1;
      for(const v of [62,end-11]){
        oval(c,half-14,v,5,5,metal(c,half-19,10),"#201411",1.4);
        stud(c,half-14,v);
      }
      c.restore();
    }
    c.restore();
  }
  oval(c,0,0,60,60,"#231510","#120e0c",3);
  oval(c,0,0,55,55,wash(c,-55,55,"#1d2622","#243c32","#0d191a"),"#966838",2);
  rose(c,0,0,51);
  stud(c,0,0);
  c.restore();
}

export function platform(c,{x,y,w,h},timber){
  c.save();c.translate(x+w/2,y+h/2);
  // Raised oak sill and tenoned cross braces, baked into the platform tile.
  c.shadowBlur=18;c.shadowOffsetX=-9;c.shadowOffsetY=5;c.shadowColor="#020813db";
  c.fillStyle=ink;c.fillRect(-w/2-5,-h/2-5,w+10,h+10);
  c.shadowColor="transparent";
  for(let j=0;j<8;j++){
    const v=j*h/8-h/2;
    c.fillStyle=wash(c,v,v+h/8,"#c08c5f","#824b32","#693924","#3b251f");
    c.fillRect(-w/2,v,w,h/8-1);
    for(let i=0;i<12;i++){
      c.fillStyle=i%2?"#ffd69223":"#32151158";
      c.fillRect(-w/2+(j*13+i*29)%110,v+1+i*1.4,61,.9);
    }
  }
  for(const d of [-1,1]){
    c.save();c.scale(1,d);c.translate(0,h/2-3);staircase(c,timber,110,76);c.restore();
    const left=d<0?-w/2:w/2-28;
    timber(c,{x:left,y:-h/2,w:28,h});
    for(const v of [-34,34]){
      c.fillStyle=metal(c,left,28,true);c.fillRect(left,v-5,28,10);
      stud(c,left+6,v);stud(c,left+22,v);
    }
  }
  for(const d of [-1,1])for(const e of [-1,1]){
    c.save();c.scale(d,e);c.translate(w/2-15,h/2-15);
    timber(c,{x:-22,y:-15,w:41,h:34});
    timber(c,{x:-15,y:-22,w:32,h:41});
    oval(c,0,0,19,19,metal(c,-19,38,true),ink,2);
    oval(c,0,0,14,14,"#143333","#e0b376",2);
    oval(c,0,0,8,8,metal(c,-8,16),ink,2);
    stud(c,0,0);c.restore();
  }
  oval(c,0,0,57,57,"#103331","#271a19",5);
  rose(c,0,0,54);c.restore();
}

export function mast(c,x,y,ghost=false){
  c.save();c.translate(x,y);
  oval(c,13,7,67,36,"#05091199");
  for(let i=0;i<3;i++){
    const r=56-i*6;
    oval(c,0,-9*i,r,r*.58,metal(c,-r,2*r,i!==1),ink,2);
  }
  for(let j=0;j<12;j++)stud(c,49*Math.cos(j*tau/12),28*Math.sin(j*tau/12)-7);
  c.fillStyle=c.createLinearGradient(-33,0,33,0);
  ["#16181c","#825235","#573426","#332122","#101720"].forEach((a,i)=>c.fillStyle.addColorStop(i/4,a));
  c.fillRect(-33,-177,66,156);
  for(let i=0;i<26;i++){
    c.fillStyle=i%2?"#180f1861":"#ffc2761c";c.fillRect(32*Math.sin(i*31),-171+i,1,80+i*2);
  }
  for(const z of [-165,-82,-36]){
    c.fillStyle=metal(c,-35,70,true);c.fillRect(-35,z,70,12);
    for(const a of [-26,0,26])stud(c,a,z+6);
    for(let i=0;i<3;i++)rope(c,-36,z-i*6,72,8);
  }
  oval(c,0,-177,34,16,"#503225",ink,3);
  for(let i=1;i<5;i++)oval(c,0,-177,6*i,3*i,"#0000","#271b1b");
  if(ghost){c.restore();return}
  lantern(c,47,-54);glow(c,48,-46,112,"#ff7b166a");
  c.restore();
}

export function standard(c,x,y,t,skull){
  c.save();c.translate(x,y);
  const wind=6*Math.sin(t*1.7+x);
  for(const d of [-1,1]){
    rope(c,0,-126,d*105,8);
    shape(c,wash(c,-118,-18,"#291727","#7d2539","#34172b"),d*35,-120,d*101,-122,
      d*(101+wind),-12,d*89,-27,d*(83+wind),-18,d*79,-36,d*48,-23,d*34,-41);
    shape(c,"#ffbe651c",d*52,-117,d*65,-116,d*(58+wind),-37);
    c.save();c.globalAlpha=.72;skull(c,d*(67+wind*.3),-75,1.22);c.restore();
  }
  c.restore();
}
