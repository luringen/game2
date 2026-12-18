// The static fortifications are baked once per map. Only cloth, foam and light move.
import {terrain} from "./map.js";
const tau=2*Math.PI, brass="#ffcf75", ink="#140039";
export const crews={blue:"#429aff",red:"#ff465f"};
function disk(c,x,y,r,fill,line,width=2){
  c.beginPath();c.arc(x,y,r,0,tau);
  if(fill){c.fillStyle=fill;c.fill()}
  if(line){c.lineWidth=width;c.strokeStyle=line;c.stroke()}
}
function path(c,points,line,w,fill){
  c.beginPath();for(const [x,y] of points)c.lineTo(x,y);
  if(fill){c.closePath();c.fillStyle=fill;c.fill()}
  if(line){c.strokeStyle=line;c.lineWidth=w;c.stroke()}
}
function halo(c,x,y,r,color){
  const g=c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,color);g.addColorStop(1,"transparent");disk(c,x,y,r,g);
}
function boards(c,x,y,w,h,vertical=false,light=false){
  c.save();c.translate(x,y);
  if(vertical){c.translate(w,0);c.rotate(Math.PI/2);[w,h]=[h,w]}
  c.beginPath();c.rect(0,0,w,h);c.clip();
  c.fillStyle="#281b31";c.fillRect(0,0,w,h);
  for(let j=0;j<h;j+=32){
    for(let i=-(j/32%3)*78;i<w;i+=236){
      const g=c.createLinearGradient(0,j,0,j+31);
      g.addColorStop(0,light?"#edb372":"#956250");g.addColorStop(.1,light?"#b57448":"#754844");
      g.addColorStop(1,light?"#734032":"#4d3039");
      c.fillStyle=g;c.fillRect(i,j,234,30);
      for(let n=0;n<6;n++){
        const a=i+11+Math.abs(Math.sin(j+i+n))*130,b=j+4+n*4;
        path(c,[[a,b],[a+22,b+1],[a+81,b]],n%2?"#230e2336":"#ffc77924",1);
      }
      for(const u of [6,228])for(const v of [6,24])disk(c,i+u,j+v,1.7,"#291929");
    }
  }
  c.restore();
}
function bridge(c,x,y,w,h,vertical){
  c.save();c.translate(x,y);
  if(vertical){c.translate(w,0);c.rotate(Math.PI/2);[w,h]=[h,w]}
  boards(c,0,0,w,h,true,true);
  for(const a of [0,w-42])for(let n=0;n<4;n++){
    c.fillStyle="#31162266";c.fillRect(a+n*11,0,5,h);
  }
  for(const b of [5,h-5]){
    for(const [color,size] of [[ink,10],["#bf8352",6],[brass,2]]){
      path(c,[[0,b],[w,b]],color,size);
    }
    // Bound rope between the three mooring posts.
    for(let i=8;i<w-8;i+=6){
      const v=b+(b===5?1:-1)*8*Math.abs(Math.sin(tau*(i-8)/(w-16)));
      path(c,[[i-2,v-2],[i+3,v+2]],"#613725",6);
      path(c,[[i-2,v-2],[i+3,v+2]],"#ffe3a2",3);
    }
    for(const a of [8,w/2,w-8]){
      disk(c,a,b,11,"#714033",ink,3);disk(c,a,b,7,null,brass);
      halo(c,a,b,62,"#ffab3a77");disk(c,a,b,4,"#fff4be");
    }
  }
  c.restore();
}
function cannon(c,x,y,dir){
  c.save();c.translate(x,y);c.scale(dir,1);
  for(const y of [-12,12])disk(c,0,y,9,"#a76737",ink,3);
  const g=c.createLinearGradient(0,-12,0,12);
  for(const [n,col] of [[0,ink],[.32,"#799bad"],[.58,"#344662"],[1,ink]])g.addColorStop(n,col);
  path(c,[[-21,-13],[24,-9],[24,9],[-21,13]],ink,3,g);
  for(const i of [-16,12,22]){c.fillStyle=brass;c.fillRect(i,-11,3,22)}
  c.restore();
}
export function battlefield(c,mode,timber,rail){
  const hill=mode==="hill";
  boards(c,0,0,2800,1344,hill);
  c.fillStyle=hill?"#291c5680":"#151e4380";c.fillRect(0,0,2800,1344);
  for(const b of terrain(mode)){
    if(b.kind!=="channel")continue;
    const {x,y,w,h}=b;
    const g=c.createLinearGradient(x,y,x+w,y+h);
    g.addColorStop(0,"#082842");g.addColorStop(.55,"#117384");g.addColorStop(1,"#083451");
    c.fillStyle=g;c.fillRect(x,y,w,h);
    for(const [size,col] of [[15,ink],[9,"#945239"],[3,"#ffcf84"]]){
      c.strokeStyle=col;c.lineWidth=size;c.strokeRect(x,y,w,h);
    }
    for(let i=0;i<38;i++){
      const u=x+10+(i*59)%(w-39),v=y+10+(i*43)%(h-20);
      path(c,[[u,v],[u+8,v+2],[u+17,v]],"#74fff62e",2);
    }
  }
  if(hill){
    for(const x of [990,1608])bridge(c,x,550,202,244,false);
    for(const y of [274,880])bridge(c,1286,y,228,190,true);
    c.save();c.translate(1400,672);
    disk(c,0,0,302,"#39243c",ink,12);
    disk(c,0,0,296,null,brass,4);
    c.save();c.beginPath();c.arc(0,0,282,0,tau);c.clip();
    boards(c,-290,-290,580,580,false,true);c.restore();
    disk(c,0,0,273,"#37163577",ink,6);
    for(let i=0;i<32;i++){
      c.rotate(tau/32);
      path(c,[[-7,250],[0,235],[7,250],[0,265]],"#ffc97499",2,i%4?"#643e47":brass);
      disk(c,0,289,4,brass);
    }
    c.restore();
  }else{
    for(const x of [898,1678])for(const y of [178,560,950])bridge(c,x,y,224,y===560?224:216,false);
    for(const team of ["blue","red"]){
      const blue=team==="blue", col=crews[team],x=blue?50:2348, cx=blue?224:2576;
      c.shadowColor="#150d25";c.shadowBlur=22;
      c.fillStyle=ink;c.fillRect(x,394,402,556);c.shadowBlur=0;
      boards(c,x+6,400,390,544,false,true);
      c.fillStyle=col+"58";c.fillRect(x+6,400,390,544);
      c.strokeStyle=col;c.lineWidth=6;c.strokeRect(x+12,407,378,530);
      bridge(c,blue?384:2296,578,120,188,false);
      disk(c,cx,672,123,ink,brass,5);disk(c,cx,672,112,col+"88",col,4);
      for(let i=0;i<24;i++)disk(c,cx+118*Math.cos(tau*i/24),672+118*Math.sin(tau*i/24),3,brass);
      halo(c,cx,672,170,col+"88");
      c.fillStyle="#fff1ba";c.textAlign="center";c.font="900 22px sans-serif";
      c.fillText(team.toUpperCase()+" CREW",cx,731);
    }
    disk(c,1400,672,172,"#362839",brass,3);
    for(let i=0;i<16;i++){
      c.save();c.translate(1400,672);c.rotate(i*tau/16);
      path(c,[[-14,30],[0,i%2?109:159],[14,30]],brass,1,"#d1a26a66");c.restore();
    }
  }
  for(const b of terrain(mode)){
    if(b.kind==="channel")continue;
    const {x,y,w,h}=b;
    c.shadowColor="#110920af";c.shadowBlur=11;c.shadowOffsetY=8;timber(c,b);
    c.shadowBlur=c.shadowOffsetY=0;
    if(w>90)cannon(c,x+w/2,y+h/2,x<1400?1:-1);
    else for(const v of h>80?[y+22,y+h-22]:[y+h/2]){
      disk(c,x+w/2,v,17,"#b47140",ink,3);disk(c,x+w/2,v,13,null,"#fbd687");
      for(const j of [-5,3])path(c,[[x+w/2-11,v+j],[x+w/2+11,v+j]],"#633024",2);
    }
    halo(c,x+9,y+8,78,"#ffaa3288");disk(c,x+9,y+8,5,"#fff2ab",ink);
  }
  rail(c,2800,1344);
}
export function banner(c,flag,t,back=false){
  c.save();c.translate(flag.x,flag.y);
  if(back){c.translate(-14,4);c.scale(-.68,.68)}
  else if(flag.team==="red")c.scale(-1,1);
  const col=crews[flag.team];
  if(!back){
    halo(c,0,0,86,col+"aa");disk(c,0,0,17,ink,brass,4);
    if(flag.state==="dropped"){
      c.beginPath();c.arc(0,0,28,-Math.PI/2,tau*flag.left/5-Math.PI/2);
      c.strokeStyle="#fff2b0";c.lineWidth=4;c.stroke();
    }
  }
  path(c,[[0,0],[0,-110]],ink,10);path(c,[[0,0],[0,-110]],brass,4);disk(c,0,-111,7,brass,ink);
  const wave=u=>Math.sin(u*.083-t*5)*u*.10;
  const edge=Array.from({length:21},(_,i)=>[i*4,-102+wave(i*4)]);
  path(c,[...edge,[67,-77+wave(67)],...edge.reverse().map(([u,v])=>[u,v+50])],ink,5,col);
  for(let u=4;u<66;u+=4){
    c.fillStyle="rgba(13,10,57,"+(.18+.17*Math.cos(u*.083-t*5))+")";
    c.fillRect(u,-101+wave(u),4,48);
  }
  c.translate(35,-77+wave(35));c.rotate(.17*Math.cos(t*5-3));
  c.strokeStyle=ink;c.fillStyle="#fff6d2";c.font="bold 32px sans-serif";
  c.textAlign="center";c.textBaseline="middle";c.lineWidth=3;
  const mark=flag.team==="blue"?"⚓":"☠";
  c.strokeText(mark,0,0);c.fillText(mark,0,0);c.restore();
}
export function stronghold(c,t,color,pulse){
  c.save();c.translate(1400,672);
  c.shadowBlur=15;c.shadowColor=color;
  disk(c,0,0,226,color+"38",color,6);
  c.setLineDash([34,10]);c.lineDashOffset=-t*22;
  disk(c,0,0,214,null,"#fff5ce",2);c.setLineDash([]);
  if(pulse>0){c.globalAlpha=pulse;disk(c,0,0,226*(1-pulse),null,color,8);c.globalAlpha=1}
  c.shadowBlur=0;halo(c,0,0,162,color+"94");
  c.translate(0,-53+Math.sin(t*3)*3);
  path(c,[[-54,-29],[-23,-7],[0,-43],[23,-7],[54,-29],[40,24],[-40,24]],ink,6,brass);
  path(c,[[-40,6],[40,6],[39,18],[-39,18]],"#995025",3,"#ffc248");
  for(const [x,y] of [[-54,-29],[0,-43],[54,-29],[0,2]])disk(c,x,y,x?6:9,color,ink,3);
  c.restore();
}
