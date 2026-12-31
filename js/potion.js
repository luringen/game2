export const potionKey="1";
export const isPotionKey=code=>code==="Digit"+potionKey||code==="Numpad"+potionKey;

// Cache a second palette for the island pickup. Only emerald glass changes
// colour, leaving the brass rim, cork and white cross on the same sprite.
function islandPotion(sprite){
  const tile=document.createElement("canvas");
  tile.width=sprite.naturalWidth;tile.height=sprite.naturalHeight;
  const c=tile.getContext("2d",{willReadFrequently:true});
  c.drawImage(sprite,0,0);
  const pixels=c.getImageData(0,0,tile.width,tile.height),p=pixels.data;
  for(let i=0;i<p.length;i+=4){
    const glass=Math.max(0,p[i+1]-Math.max(p[i],p[i+2]));
    p[i]+=glass*1.35;
    p[i+1]-=glass*1.12;
    p[i+2]+=glass*.09;
  }
  c.putImageData(pixels,0,0);
  return tile;
}

// Model Map can show the bottle without loading the Trial renderer.
let bottle,red;
export async function preparePotion(){
  if(potionArt())return;
  await bottle.decode();
  potionArt();
}
export function potionArt(){
  if(!bottle){
    bottle=new Image();
    bottle.src="img/harbor/trial-potion.webp";
  }
  if(bottle.complete&&bottle.naturalWidth&&!red)red=islandPotion(bottle);
  return red;
}
