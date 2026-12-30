import {rankOf,ranks} from "./ranks.js";

// Each 4K master has the same optical width in its square cell. Decode
// the small atlas once for the HUD instead of retaining six 4K textures.
const badges=[];
export async function loadRanks(){
  const sheet=new Image();
  sheet.src="img/rank-crests-v2.webp";
  await sheet.decode();
  const cell=sheet.naturalWidth/3;
  for(let i=0;i<ranks.length;i++){
    const canvas=document.createElement("canvas");
    canvas.width=canvas.height=128;
    const c=canvas.getContext("2d");
    c.imageSmoothingQuality="high";
    c.drawImage(sheet,(i%3)*cell,Math.floor(i/3)*cell,cell,cell,0,0,128,128);
    badges[i]=canvas;
  }
}
export function rankCrest(c,x,y,points,size=1){
  if(!Number.isFinite(points))return;
  const badge=badges[ranks.indexOf(rankOf(points))];
  if(!badge)return;
  const w=size*23;
  c.save();c.imageSmoothingEnabled=true;
  c.drawImage(badge,x-w/2,y-w/2,w,w);c.restore();
}
