// Painted into the lounge backing canvas once. Keep the centre clear for combat.
import {glow,wash} from "./scenery.js";

function randomStream(seed){
  return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
}
function pool(c,x,y,w,h,tint){
  c.save();c.translate(x,y);c.scale(1,h/w);glow(c,0,0,w,tint);c.restore();
}
function shape(c,d,fill,edge,width=1){
  const path=new Path2D(d);
  if(edge){c.lineWidth=width;c.strokeStyle=edge;c.stroke(path)}
  c.fillStyle=fill;c.fill(path);
}

export function paintedBoards(c){
  const rnd=randomStream(723);
  c.save();
  c.beginPath();c.rect(1088,280,1512,964);c.clip();
  c.globalCompositeOperation="screen";
  pool(c,1170,680,320,640,"#238f9950");
  pool(c,1284,363,323,444,"#ff7b3264");
  pool(c,2370,680,420,640,"#23558175");
  pool(c,1820,1166,788,185,"#245d7766");
  // Broken glints following the grain in the outer walking lanes.
  for(let i=0;i<2900;i++){
    const x=1070+rnd()*1500,y=292+rnd()*951;
    if(x>1355&&x<2285&&y<1080)continue;
    c.save();c.translate(x,y);c.rotate(-.108);
    c.globalAlpha=.018+.087*rnd();
    c.scale(.28+rnd()*1.5,.4+rnd()*2.2);
    shape(c,"M0 0 Q28 -2 72 0 L19 1.1Z",x<1510&&y<610?"#ffc474":"#77d8d1");
    c.restore();
  }
  c.restore();
}

export function velvet(c){
  const rnd=randomStream(91);
  c.save();c.translate(1820,720);
  c.beginPath();c.rect(-423,-325,846,650);c.clip();
  c.fillStyle=wash(c,-325,325,"#351531","#703046","#4a1f3a","#661f3b","#260f29");
  c.fillRect(-423,-325,846,650);
  pool(c,-345,-270,415,395,"#f4934d55");
  pool(c,305,135,380,460,"#401f6990");
  // Split-colour brocade, like overlapping waves curling around the compass.
  for(const d of [-1,1])for(const v of [-1,1]){
    c.save();c.scale(d,v);c.translate(422,324);
    shape(c,"M0 0H-318 Q-229 -13 -192 -64 Q-110 -28 -77 -114 Q-25 -117 0 -242Z",
      wash(c,-212,0,"#241839","#102b41","#184a50"),"#d29956",3);
    for(let i=0;i<5;i++){
      c.save();c.translate(-15,-11);c.rotate(-.29*i);
      c.scale(1-i*.104,1);
      shape(c,"M0 0 Q-89 -65 -171 -20 Q-120 -31 -111 -9 Q-67 -38 0 0Z",
        wash(c,-45,0,"#54ad9a","#185464","#0a2237"),"#071b2c",3);
      shape(c,"M0 0 Q-76 -51 -146 -26 Q-79 -59 0 0Z","#e5ba74ad");
      c.restore();
    }
    c.restore();
  }
  for(let i=0;i<14500;i++){
    const x=rnd()*846-423,y=rnd()*650-325;
    c.fillStyle=i%2?"#ffcd8911":"#0d07191c";
    c.fillRect(x,y,1+rnd()*6,1);
  }
  const medallion=c.createRadialGradient(0,0,70,0,0,283);
  for(const [at,color] of [[0,"#08122e"],[.58,"#163248"],[.76,"#123449"],[.89,"#1d3340"],[1,"#08192d"]])
    medallion.addColorStop(at,color);
  c.shadowBlur=15;c.shadowColor="#140718";c.shadowOffsetY=6;
  c.beginPath();c.arc(0,0,283,0,Math.PI*2);c.fillStyle=medallion;c.fill();
  c.shadowColor="transparent";
  c.strokeStyle="#bf8d51";c.lineWidth=4;c.stroke();
  for(let i=0;i<16;i++){
    c.rotate(Math.PI/8);
    const len=i%2?252:168;
    c.save();c.scale(1,len/252);c.globalAlpha=i%2?.74:.48;
    shape(c,"M0 -252L24 -130L0 -91L-24 -130Z","#081c2e","#081525",6);
    shape(c,"M0 -252L24 -130L0 -91Z","#a77942");
    shape(c,"M0 -252L-24 -130L0 -91Z","#307372");
    shape(c,"M0 -252L-24 -130L-18 -137Z","#ffda86");
    c.restore();
  }
  pool(c,0,0,262,205,"#091531ca");
  c.restore();
}

// Faceted sea glass and curling sea holly along the non-walkable bulkheads.
const beds=[[1117,343,.9,"amber"],[1422,321,.58,"fern"],[2194,334,.55,"fern"],
  [2553,441,.64,"fern"],[1098,561,.69,"jade"],[1090,918,.86,"fern"],
  [1110,1225,.74,"fern"],[1450,1255,.85,"jade"],[2186,1259,.75,"fern"],
  [2540,1230,.86,"amber"],[2602,914,.68,"jade"]];
function garden(c,x,y,scale,kind){
  const rnd=randomStream(x*31+y);
  c.save();c.translate(x,y);c.scale(scale,scale);
  pool(c,5,8,121,46,"#010415fa");
  pool(c,0,-13,102,76,"#023027d8");
  for(let row=0;row<2;row++){
    if(row&&kind!=="fern"){
      const amber=kind==="amber";
      for(const [u,h,r] of [[-25,55,-.49],[17,77,.27],[-4,99,-.12],[32,43,.76]]){
        c.save();c.translate(u,0);c.rotate(r+rnd()*.27-.135);c.scale(h/90,h/90*(.67+rnd()*.42));
        shape(c,"M0 -92L16 -65L10 -5L-9 0L-16 -63Z",amber?wash(c,-90,0,"#fff4a8","#ef9b36","#962c35","#261635"):wash(c,-90,0,"#bcfff5","#19afa5","#25476f","#131634"),"#07132c",5);
        shape(c,"M0 -92L16 -65L2 -56L-16 -63Z",amber?"#ffce73":"#9efbde");
        shape(c,"M2 -56L16 -65L10 -5L-2 0Z","#1229549f");
        shape(c,"M0 -92L-16 -63L-10 -25L-12 -63Z","#ecffef");
        shape(c,"M-16 -63L2 -56L16 -65L2 -53Z","#f6ffbc");
        c.restore();
      }
    }
    for(let j=0;j<37;j++){
      c.save();const u=rnd()*134-67;
      c.translate(u,7+rnd()*14-row*5);
      c.rotate(u*.018+(rnd()-.5)*1.7);
      const length=(.5+rnd()*.8)*(row?.48:1)*(kind==="fern"?1.24:1);
      c.scale(length*(rnd()>.5?-1:1),length);
      const tip=rnd()>.72?"#b5c668":row?"#51c398":"#339686";
      shape(c,"M0 0Q-25 -23 10 -71 Q6 -51 14 -35L9 -36 Q13 -16 0 0Z",
        wash(c,-68,0,tip,"#18716a","#0b303d","#090e23"),"#061523",3);
      shape(c,"M0 0Q-22 -26 10 -71Q-7 -38 0 0Z","#09173075");
      shape(c,"M0 -4Q-9 -29 10 -71Q-4 -28 0 -4Z","#d2f3ac8c");
      c.restore();
    }
  }
  for(let i=0;i<9;i++){
    const u=rnd()*146-73,v=-rnd()*30;
    c.save();c.translate(u,v);c.rotate(rnd());
    for(let j=0;j<5;j++){
      c.rotate(Math.PI*.4);
      shape(c,"M0 0Q-6 -7 0 -9Q6 -6 0 0",i%2?"#da6461":"#a68cff","#3b1636",1.3);
    }
    glow(c,0,0,6,"#ffb14f");c.fillStyle="#ffeaa3";c.fillRect(-1,-1,3,3);c.restore();
  }
  c.restore();
}
export function saloonGardens(c){
  for(const bed of beds)garden(c,...bed);
}
export function glassLight(c,t,scene){
  c.save();c.globalCompositeOperation="screen";
  for(const [x,y,k,kind] of beds){
    if(x<scene.left-125||x>scene.right+125||y<scene.top-125||y>scene.bottom+140)continue;
    const b=t*1.6+x;
    if(kind!=="fern")glow(c,x-10*k,y-58*k,(71+7*Math.sin(b))*k,kind==="amber"?"#ff9e474e":"#27e3cc50");
    if(!scene.detail)continue;
    for(let i=0;i<5;i++){
      const p=(b*.12+i*.2)%1;
      c.globalAlpha=Math.sin(p*Math.PI)*.82;
      glow(c,x+k*(36*Math.sin(b*.5+7*i)+12*Math.sin(p*6)),y-(48+p*94)*k,3+i%3,"#b2ffdd");
    }
    c.globalAlpha=1;
  }
  c.restore();
}
