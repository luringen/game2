import {glow,wash} from "./scenery.js";

const ink="#211525", brass="#f1b558", rope="#edc58b";
function line(c,color,w,...points){
  c.strokeStyle=color;c.lineWidth=w;c.beginPath();
  for(let i=0;i<points.length;i+=2)c.lineTo(points[i],points[i+1]);
  c.stroke();
}
function oval(c,x,y,w,h,fill){
  c.fillStyle=fill;c.beginPath();c.ellipse(x,y,w,h,0,0,Math.PI*2);c.fill();
}
function lamp(c,x,y){
  glow(c,x,y,167,"#ff9637a1");
  for(const [r,color] of [[22,ink],[18,brass],[15,"#873b1d"],[13,"#ffbc37"],[9,"#fff6b8"]])
    oval(c,x,y,r,r,color);
  for(const d of [-1,1])line(c,"#613525",3,x+d*6,y-15,x+d*6,y+15);
  glow(c,x,y,50,"#ffe982b0");
}
function hammock(c,x,y,angle,color){
  c.save();c.translate(x,y);c.rotate(angle);
  oval(c,0,21,99,36,"#210e2080");
  for(const d of [-1,1]){
    oval(c,d*113,0,12,12,ink);oval(c,d*113,0,8,8,brass);
    for(let i=-3;i<=3;i++)line(c,rope,2,d*113,0,d*78,i*8);
  }
  c.beginPath();c.moveTo(-78,-24);c.quadraticCurveTo(0,-52,78,-24);
  c.lineTo(78,24);c.quadraticCurveTo(0,63,-78,24);c.closePath();
  c.fillStyle=wash(c,-36,43,rope,color,"#31263d",color,rope);c.fill();
  c.lineWidth=3;c.strokeStyle=ink;c.stroke();c.clip();
  for(let i=-84;i<88;i+=10){
    for(const d of [-1,1])line(c,"#fff5cd45",1,i,-40,i+d*38,50);
  }
  for(const d of [-1,1]){
    line(c,brass,5,d*65,-38,d*65,38);
    line(c,rope,3,d*57,-38,d*57,38);
  }
  c.fillStyle="#ffe3ad";c.beginPath();c.roundRect(-62,-19,30,39,7);c.fill();
  line(c,"#bb7756",3,-55,-16,-55,16);
  c.restore();
}
function cargo(c,x,y,kind){
  c.save();c.translate(x,y);c.rotate(x*.01);
  oval(c,4,8,39,38,"#24112899");
  if(kind==="crate"){
    c.fillStyle=ink;c.fillRect(-34,-34,68,68);
    for(let i=-28;i<=28;i+=14)line(c,"#985336",12,i,-31,i,31);
    for(const d of [-1,1]){
      line(c,"#edab61",7,-29,d*29,29,d*29);
      line(c,"#c07b41",7,d*29,-29,d*29,29);
      line(c,"#df9f52",6,-24,d*24,24,-d*24);
      for(const k of [-1,1])oval(c,d*29,k*29,2,2,ink);
    }
  }else if(kind==="rope"){
    for(let i=0;i<6;i++){
      c.beginPath();c.arc(0,0,32-i*4,0,6.29);c.strokeStyle=i%2?rope:"#bc743e";c.lineWidth=3;c.stroke();
    }
    line(c,rope,4,14,0,30,36,55,33);
  }else{
    for(const [r,col] of [[34,ink],[31,"#b56437"],[29,"#402432"],[26,brass],[24,"#9f532c"]])oval(c,0,0,r,r,col);
    for(let i=-15;i<=15;i+=10)line(c,"#68301e",2,i,-18,i,18);
    oval(c,0,0,15,15,kind==="wine"?"#831e46":"#ffba47");
    c.rotate(-x*.01);c.fillStyle=kind==="wine"?"white":ink;c.font="bold 10px sans-serif";
    c.textAlign="center";c.save();c.scale(-1,1);c.fillText(kind==="wine"?"WINE":"ALE",0,3);c.restore();
  }
  c.restore();
}

// Painted once into the cached deck. The inner rail follows the collision steps.
export function quarters(c){
  c.save();c.translate(2704,0);c.lineCap="round";
  c.globalCompositeOperation="destination-in";
  c.beginPath();c.moveTo(-2704,0);c.lineTo(0,0);c.quadraticCurveTo(488,0,976,350);
  c.lineTo(976,650);c.quadraticCurveTo(488,1000,0,1000);c.lineTo(-2704,1000);c.closePath();
  c.fillStyle="white";c.fill();c.globalCompositeOperation="source-over";
  c.fillStyle="#32162850";c.fillRect(0,38,927,924);
  c.beginPath();c.roundRect(75,409,707,182,76);
  c.fillStyle=wash(c,404,596,"#481528","#8e3140","#52172d");c.fill();
  c.strokeStyle=brass;c.lineWidth=4;c.stroke();
  for(let i=0;i<12;i++){
    const x=138+52*i;
    line(c,"#ffdd9c65",2,x,436,x+18,455,x+36,436);
    line(c,"#ffdd9c65",2,x,564,x+18,545,x+36,564);
  }
  c.font="bold 22px Fredoka,sans-serif";c.textAlign="center";c.fillStyle="#ffdda0";
  c.save();c.translate(421,507);c.scale(-1,1);c.fillText("C R E W   C A B I N",0,0);c.restore();
  for(const bottom of [false,true]){
    c.save();
    if(bottom){c.translate(0,1000);c.scale(1,-1)}
    for(const [width,col] of [[48,ink],[38,"#653329"],[26,"#b76538"],[13,"#733925"],[4,brass]]){
      c.beginPath();c.moveTo(0,23);c.quadraticCurveTo(475,23,953,370);
      c.strokeStyle=col;c.lineWidth=width;c.stroke();
    }
    for(let i=0;i<21;i++){
      const x=46*i,y=25+347*(x/953)**2;
      oval(c,x,y,5,5,ink);oval(c,x,y,3,3,brass);
    }
    for(const [x,y,a,col] of [[160,112,.1,"#208c8d"],[435,180,.32,"#c74747"],[700,294,.46,"#259387"]])
      hammock(c,x,y,a,col);
    line(c,ink,52,-27,34,-27,350);line(c,"#915035",42,-27,34,-27,350);
    for(const y of [65,110,200,300,355])line(c,brass,7,-50,y,-4,y);
    for(const [x,y] of [[-27,345],[291,83],[576,185],[858,366]])lamp(c,x,y);
    c.restore();
  }
  for(const [x,y,k] of [[75,225,"ale"],[144,248,"ale"],[75,304,"crate"],[250,305,"rope"],
    [87,708,"wine"],[165,729,"wine"],[74,784,"crate"],[266,707,"crate"],[469,307,"rope"],[487,686,"ale"],
    [846,448,"crate"],[866,550,"rope"]])cargo(c,x,y,k);
  for(const y of [410,500,590]){
    oval(c,932,y,24,24,ink);oval(c,932,y,19,19,brass);oval(c,932,y,15,15,"#126b85");
    line(c,"#96edff",3,923,y+4,934,y-7);
  }
  c.restore();
}
