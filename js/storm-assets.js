// Storm artwork only. Positions, hit radii and cast timing come from the match.
const base=new URL("../img/storm-spells/",import.meta.url);
const sheets=new Map(), icons=new Map();
export const stormSlots=["q","e","r","m2","shift","space"];

function image(path){
  const img=new Image();
  img.decoding="async";
  img.src=new URL(path,base).href;
  return img;
}
for(const key of [...stormSlots,"auto","m1"])icons.set(key,image("icons/"+key+".png"));
export const stormIconsReady=Promise.allSettled([...icons.values()].map(icon=>icon.decode()));

export const stormReady=fetch(new URL("atlas.json",base))
  .then(response=>response.json())
  .then(atlas=>Promise.all(Object.entries(atlas).map(async ([key,spec])=>{
    // Tempest's attacks now render at combat resolution in storm-weather.js.
    if(!["m2","space","shift"].includes(key))return;
    const img=image("vfx/"+key+".png");
    await img.decode();
    sheets.set(key,{...spec,img});
  }))).catch(error=>console.warn("Storm atlas unavailable, using fallback effects",error));

export function stormIcon(c,key,x,y,size){
  const img=icons.get(key);
  if(!img?.naturalWidth)return false;
  c.drawImage(img,x-size/2,y-size/2,size,size);
  return true;
}

export function stormFrame(c,key,age,x=0,y=0,scale=1,angle=0){
  const sheet=sheets.get(key);
  if(!sheet||!Number.isFinite(age)||age<0)return false;
  const {img,frames,fps,loop,columns,frameWidth:w,frameHeight:h,anchorX,anchorY}=sheet;
  const n=Math.floor(age*fps);
  if(!loop&&n>=frames)return false;
  const i=n%frames;
  c.save();
  c.translate(x,y);
  if(angle)c.rotate(angle);
  c.drawImage(img,i%columns*w,Math.floor(i/columns)*h,w,h,
    -anchorX*w*scale,-anchorY*h*scale,w*scale,h*scale);
  c.restore();
  return true;
}
