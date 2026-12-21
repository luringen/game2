const tau = Math.PI * 2;
const wave = Math.sin;
function noise(i) {
  const n = wave(i * 43.981 + 7) * 43758.54;
  return n - Math.floor(n);
}

export function wash(c, top, bottom, ...colors) {
  const g = c.createLinearGradient(0, top, 0, bottom);
  colors.forEach((v, i) => g.addColorStop(i / (colors.length - 1), v));
  return g;
}

export function glow(c, x, y, r, color) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, color.slice(0, 7) + "00");
  c.fillStyle = g;
  c.fillRect(x - r, y - r, r * 2, r * 2);
}

function oval(c, x, y, w, h, color, angle = 0) {
  c.fillStyle = color;
  c.beginPath();
  c.ellipse(x, y, w, h, angle, 0, tau);
  c.fill();
}

// Split leaf blades, shared by the distant silhouettes and arena palms.
export function crown(c, t, silhouette) {
  for (let i = 0; i < 9; i++) {
    c.save();
    c.rotate(-3.55 + i * .49 + .045 * wave(t * 1.6 + i));
    const length = 57 + 18 * noise(i);
    c.scale(length / 70, 1);
    c.fillStyle = silhouette || wash(c, -11, 12, "#bcf075", "#42b982", "#096361");
    c.beginPath();
    c.moveTo(0, 0);
    c.quadraticCurveTo(32, -25, 70, 7);
    for (let j = 6; j > 0; j--) {
      const x = j * 10, y = 6 + wave(x / 70 * Math.PI) * 4;
      c.lineTo(x, y);
      c.lineTo(x - 8, y - 9);
      c.lineTo(x - 5, y);
    }
    c.closePath();
    c.fill();
    if (!silhouette) {
      c.strokeStyle = "#104e52";
      c.lineWidth = 1.3;
      c.stroke();
      c.beginPath();
      c.moveTo(2, 0);
      c.quadraticCurveTo(31, -8, 63, 4);
      c.strokeStyle = "#dbff9880";
      c.stroke();
    }
    c.restore();
  }
  if (!silhouette) for (const x of [-7, 3, -2]) {
    oval(c, x, x === -2 ? 8 : 1, 6, 6, "#633d34");
    oval(c, x - 1, x === -2 ? 6 : -1, 3, 2, "#c77e44");
  }
}

export function sunset(c, w, h, t) {
  c.save();
  const sea = h * .54, sun = w * .79;
  c.fillStyle = wash(c, 0, sea, "#233963", "#99659a", "#ff8778", "#ffdb87");
  c.fillRect(0, 0, w, sea + 1);
  glow(c, sun, sea - h * .07, h * .42, "#ffcb54ee");
  oval(c, sun, sea - h * .07, h * .094, h * .094, "#fff5bc");
  for (let i = 0; i < 48; i++) {
    const x = (noise(i) * (w + 240) + t * 3) % (w + 240) - 120;
    oval(c, x, sea * (.14 + noise(i + 82) * .83), 16 + noise(i + 36) * 98, 1 + noise(i) * 4, "#ffe9bd42");
  }
  for (let i = 0; i < 7; i++) {
    const x = w * .68 + i * 27 + wave(t * .2) * 28, y = h * .28 + wave(i * 4) * 22;
    c.beginPath();
    c.moveTo(x - 10, y + wave(t * 3 + i) * 4);
    c.quadraticCurveTo(x - 4, y - 3, x, y + 3);
    c.quadraticCurveTo(x + 5, y - 3, x + 10, y + wave(t * 3 + i) * 4);
    c.strokeStyle = "#573856";
    c.lineWidth = 2;
    c.stroke();
  }
  for (let j = 0; j < 2; j++) {
    c.fillStyle = j ? "#34375a" : "#905278";
    c.beginPath();
    c.moveTo(0, sea);
    for (let x = 0; x <= w + 4; x += 4) {
      const ridge = Math.max(0, 1 - Math.abs(x / w - .17) * 4) + Math.max(0, x / w - .87) * 5;
      c.lineTo(x, sea - ridge * h * (.13 - j * .06 + .028 * wave(x * .027 + j) + noise(x) * .01));
    }
    c.lineTo(w, sea);
    c.fill();
  }
  c.fillStyle = wash(c, sea, h, "#504474", "#21748b", "#22b6ae", "#85dfbf");
  c.fillRect(0, sea, w, h);
  for (let i = 0; i < 340; i++) {
    const depth = noise(i + 407), x = w * noise(i) + wave(t + i) * 7;
    const lit = Math.abs(x - sun) < (34 + depth * 150) * noise(i + 26);
    c.fillStyle = lit ? "#ffe39ace" : "#b9fff334";
    c.fillRect(x, sea + depth * h * .35 + wave(t * 2 + i) * 2, 4 + depth * 45, 1 + depth * 2);
  }
  for (let j = 0; j < 3; j++) {
    c.fillStyle = ["#d0fff472", "#fff4d8", wash(c, h * .74, h, "#ffbe80", "#c06a68")][j];
    c.beginPath();
    c.moveTo(0, h);
    for (let x = 0; x <= w + 6; x += 6)
      c.lineTo(x, h * (.72 + .12 * wave(x / w * 3)) + j * 11 + 6 * wave(x * .033 + t + j * .4) + 2 * wave(x * .09 + t));
    c.lineTo(w, h);
    c.fill();
  }
  for (let i = 0; i < 130; i++) oval(c, noise(i) * w, (.9 + noise(i + 31) * .1) * h, 1 + noise(i + 2) * 6, 1, "#80395a47");
  for (const side of [1, -1]) {
    c.save();
    c.translate(side === 1 ? 0 : w, h);
    const scale = Math.min(w / 1120, h / 740);
    c.scale(side * scale, scale);
    const y = side === 1 ? -555 : -382;
    c.fillStyle = "#172942";
    c.beginPath();
    c.moveTo(-50, 0);
    c.quadraticCurveTo(-40, y + 150, 100, y);
    c.quadraticCurveTo(10, y + 160, 30, 0);
    c.fill();
    c.save();
    c.translate(100, y);
    c.scale(3.9, 3.9);
    crown(c, t, "#172942");
    c.restore();
    for (let i = 0; i < 26; i++) oval(c, i * 10, 0, 15, 20 + (26 - i) * noise(i) * 7, i % 2 ? "#123449" : "#18505a", noise(i) * 1.3);
    c.restore();
  }
  c.restore();
}

export function sand(c, {x,y,w,h}) {
  c.fillStyle = wash(c, y, y + h, "#ffdb9270", "#fff2bc90", "#ee926954");
  c.fillRect(x,y,w,h);
  for (let i = 0; i < 11500; i++) {
    const a = x + noise(i) * w, b = y + noise(i + 12001) * h;
    c.fillStyle = i % 2 ? "#ad583330" : "#fffbd597";
    c.fillRect(a,b,1 + noise(i + 4) * 4,1.4);
    if (i % 90) continue;
    c.save();
    c.translate(a,b);
    c.rotate(noise(i + 7) * tau);
    oval(c, 1, 3, 7, 4, "#743d332b");
    for (let k = -2; k <= 2; k++) oval(c, k * 2, 0, 1.8, 5, k % 2 ? "#ffac86" : "#fff1c8", k * .22);
    c.restore();
  }
}

export function boards(c,w,h) {
  for (let y = 0; y < h; y += 28) {
    for (let x = -(y % 84) * 3; x < w; x += 252) {
      c.fillStyle = wash(c,y,y+27, "#d79157", noise(x+y) > .5 ? "#aa6044" : "#98513a", "#774133");
      c.fillRect(x,y,250,26);
      for (let j = 0; j < 9; j++) {
        const a = noise(x+y+j) * 190;
        c.fillStyle = j % 2 ? "#552c2833" : "#ffda8f35";
        c.fillRect(x+a,y+3+noise(j+x-y)*21,12+noise(j)*46,1);
      }
      for (const dx of [6,244]) oval(c,x+dx,y+13,1.8,2,"#58343a");
    }
  }
  relief(c,w,h,28);
  c.fillStyle = wash(c,0,h,"#21163499","#49224233","#241534aa");
  c.fillRect(0,0,w,h);
  for (let i = 0; i < 5; i++) {
    c.fillStyle = "#ffda811a";
    c.beginPath();
    const x = 180 + i * 280;
    c.moveTo(x,0);
    c.lineTo(x+86,0);
    c.lineTo(x+480,h);
    c.lineTo(x+280,h);
    c.fill();
  }
}

export function motes(c,w,h,t) {
  c.save();
  for (let i = 0; i < w*h/19000; i++) {
    const x = noise(i) * w + wave(t*.6+i)*16;
    const y = (noise(i+500)*h + t*(5+noise(i)*8)) % h;
    c.globalAlpha = .32 + .26 * wave(t*1.7+i);
    oval(c,x,y,1+noise(i+2),1.6,"#fff8b6");
  }
  c.restore();
}

// World-anchored ripples remain visible beyond the playable shore.
import {ocean,relief} from "./materials.js";
let floes;
function driftIce(c,x,y,i){
  // Cache the broken ice contours. Project thickness vertically after rotation.
  floes??=Array.from({length:7},(_,seed)=>{
    const rim=new Path2D(),cracks=new Path2D();
    for(let k=0;k<13;k++){
      const a=k*Math.PI*2/13,r=27+32*noise(seed*24+k);
      const u=Math.cos(a)*r,v=Math.sin(a)*r;
      if(k===0)rim.moveTo(u,v);else rim.lineTo(u,v);
      if(k%4===0){
        cracks.moveTo(u,v);cracks.lineTo(u*.76-4,v*.68+1);cracks.lineTo(u*.48,v*.32);
      }
    }
    rim.closePath();return {rim,cracks};
  });
  const {rim,cracks}=floes[i%7];
  c.save();c.translate(x,y);
  c.scale(.55+i%5*.18,.41+i%4*.09);
  glow(c,0,8,90,"#42d9ffaa");
  c.rotate(i*.5);
  c.fillStyle="#3b7fa5";c.fill(rim);
  c.translate(-Math.sin(i*.5)*9,-Math.cos(i*.5)*9);
  c.fillStyle=wash(c,-50,50,"#fff","#addef5","#80b9df");c.fill(rim);
  c.lineWidth=2;c.strokeStyle="#ddfcff";c.stroke(rim);
  c.lineWidth=1.4;c.strokeStyle="#458bb19f";c.stroke(cracks);
  c.restore();
}
export function drawOffshore(ctx, x, y, w, h, time,g) {
  // Depth bands and broken reflections stay anchored to sea coordinates.
  ctx.save();
  ctx.fillStyle = wash(ctx,-300,1760,"#133354","#096978","#0d485f","#102b4b");
  const waves=ocean(ctx,x,y,w,h,time,g);
  if(!waves)ctx.fillRect(x-1,y-1,w+2,h+2);
  if(g?.grounded){
    ctx.fillStyle="#26397655";ctx.fillRect(x,y,w,h);
    for(let i=0;i<60;i++){
      const u=(i*389)%4700-150+6*Math.sin(time*.4+i);
      const v=(i*647)%2180-420+3*Math.sin(time+i);
      if(u>x+w+80||u<x-80||v<y-60||v>y+h+60||(u>430&&u<5150&&v>-101&&v<1441))continue;
      driftIce(ctx,u,v,i);
    }
    ctx.fillStyle="#e0f6ffbb";
    for(let i=0;i<265;i++){
      const u=(i*571+time*15)%5200-420,v=(i*887+time*(26+i%30))%2560-610;
      if(u<x||u>x+w||v<y||v>y+h||(u>1030&&u<4320&&v>0&&v<1340))continue;
      ctx.fillRect(u,v,1+i%3,1+i%3);
    }
    ctx.restore();return;
  }
  // Passing schools of fish below the reflected light.
  for(let row=Math.floor(y/440)-1;row<=Math.ceil((y+h)/440);row++){
    const drift=time*36+row*173;
    for(let col=Math.floor((x-drift)/780)-1;col<=Math.ceil((x+w-drift)/780);col++){
      const a=col*780+drift,b=row*440+95+42*Math.sin(time*.6+col);
      for(let i=0;i<6;i++){
        const u=a-i*17,v=b+(i%2?1:-1)*i*7+Math.sin(time*4+i)*3;
        oval(ctx,u,v,10,3.8,"#02182a69");
        ctx.fillStyle="#02182a69";ctx.beginPath();ctx.moveTo(u-8,v);
        ctx.lineTo(u-15,v-4);ctx.lineTo(u-15,v+4);ctx.fill();
      }
    }
  }
  ctx.restore();
  if(waves)return;
  ctx.lineWidth = 2;
  ctx.lineCap = "round";
  for (let row = Math.floor(y/32)-1; row <= Math.ceil((y+h)/32); row++) {
    for (let col = Math.floor(x/100)-1; col <= Math.ceil((x+w)/100); col++) {
      const seed = row*131 + col;
      const a = col*100 + noise(seed)*70 + wave(time+seed)*4;
      const b = row*32 + noise(seed+57)*22 + wave(time*1.3+row)*2;
      const light=wave(time*1.35+seed*.4)+wave(col*.73+row*.16-time*.6);
      if(light>1.3){
        const k=(light-1.3)*.65;
        ctx.fillStyle="rgba(133,247,233,"+k+")";
        ctx.fillRect(a+7,b-4,9,1.6);
        ctx.fillRect(a-5,b+6,19,1);
        ctx.fillRect(a+24,b+10,6,2);
      }
      ctx.strokeStyle = light>1.3?"#a5fff6a1":noise(seed+5) > .5 ? "#65daca35" : "#072e4755";
      ctx.beginPath();
      ctx.moveTo(a,b);
      ctx.quadraticCurveTo(a+11,b+4,a+24+noise(seed+12)*20,b);
      ctx.stroke();
    }
  }
}
