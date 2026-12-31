import {HUB_MAPS} from "./map.js";
import {mappedLabel} from "./controls.js";
import {hudTile} from "./hud-paint.js";

const gate=HUB_MAPS[0];
let sign;

export function portalSign(c,g,view){
  if(g.place!=="hub")return;
  // Project the capstone with the actual game view. Keep the letters in
  // screen space so the camera pitch never squeezes the type.
  const scale=Math.min(1.13,Math.max(.79,view.scale));
  const center=g.cssW*.5+(gate.x+gate.w*.5-view.camX)*view.scale;
  const half=gate.w*.5*view.scale,sy=view.scale*g.pitchScale;
  const top=g.cssH*.5+(gate.y-198-view.camY)*sy;
  // Keep the entire label legible while any part of the opening is in view.
  // Interaction range is handled separately by nearbyMap.
  if(center+half<0||center-half>g.cssW||top>g.cssH||top+(198+gate.h)*sy<0)return;
  const margin=105*scale;
  const x=Math.max(margin,Math.min(g.cssW-margin,center));
  const y=Math.max(24*scale,top-30*scale);
  const key=mappedLabel(g.player?.look.key,"KeyE");
  if(typeof document==="undefined"||!g.dpr){
    c.save();c.translate(Math.round(x),Math.round(y));c.scale(scale,scale);
    paintSign(c,key);c.restore();
    return;
  }
  const pixels=scale*g.dpr;
  if(sign?.scale!==pixels||sign.key!==key){
    sign=hudTile(pixels,104,23,pen=>paintSign(pen,key));
    sign.key=key;
  }
  sign.draw(c,Math.round(x),Math.round(y),g.dpr);
}

function paintSign(c,key){
  const gold=c.createLinearGradient(0,-17,0,17);
  for(const [at,color] of [[0,"#ffeab2"],[.28,"#bc8742"],[.58,"#91612d"],[1,"#e8c27e"]])gold.addColorStop(at,color);
  c.lineJoin="round";
  function plaque(left,right,h,r,fill){
    c.beginPath();
    c.moveTo(left+r,-h);c.lineTo(right-r,-h);c.lineTo(right,r-h);
    c.lineTo(right,h-r);c.lineTo(right-r,h);c.lineTo(left+r,h);
    c.lineTo(left,h-r);c.lineTo(left,r-h);c.closePath();
    c.fillStyle=fill;c.fill();
    c.lineWidth=3.5;c.strokeStyle="#100b05";c.stroke();
    c.lineWidth=1;c.strokeStyle=gold;c.stroke();
  }
  c.shadowBlur=9;c.shadowOffsetY=3;c.shadowColor="#000d";
  plaque(-101,101,16,5,"#080b0bed");
  c.shadowBlur=0;c.shadowOffsetY=0;
  plaque(-95,-61,12,3,"#2a1c0c");
  c.strokeStyle=gold;c.fillStyle="#ffe19c";
  for(const side of [-1,1]){
    c.save();c.translate(0,16*side);c.scale(1,side);
    c.beginPath();c.moveTo(0,5);c.lineTo(3,0);c.lineTo(0,-3);c.lineTo(-3,0);c.closePath();c.fill();
    c.beginPath();
    for(const d of [-1,1]){
      c.moveTo(d,0);c.bezierCurveTo(d*6,5,d*9,-3,d*14,-2);
      c.moveTo(d*4,2);c.lineTo(d*7,5);
    }
    c.stroke();c.restore();
  }
  c.textAlign="center";c.textBaseline="middle";
  c.shadowBlur=2;c.shadowOffsetY=1;c.shadowColor="#000";
  c.font="bold 17px Georgia, serif";c.fillText(key,-78,1,29);
  c.fillStyle="#ffeabd";c.font="bold 16px Georgia, serif";c.fillText(gate.label,19,1,137);
}
