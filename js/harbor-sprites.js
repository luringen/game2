// The art sheets all face south. Keep alpha gutters out of neighbour samples.
const sheets={
  wilds:[[0,314,628,940,1254],[0,313,616,941,1254]],
  guardians:[[0,313,621,939,1254],[0,311,619,941,1254]],
  corsairs:[[0,418,836,1254],[0,363,744,1254]],
  landmarks:[[0,626,1254],[0,618,1254]],
  ground:[[0,627,1254],[0,627,1254]],
  compass:[[0,321],[0,308]],
  reef:null,
  stonework:null,
};
// The cliffs and long bridge on this sheet occupy wider cells.
const pieces={reef:[
  [0,0,456,390],[466,0,332,390],[803,0,451,406],
  [0,420,477,314],[489,408,405,325],[901,429,353,285],
  [0,746,460,508],[485,742,288,512],[780,739,474,515]
],stonework:[[10,93,1233,490],[25,633,1201,577]]};
const atlas={};
let pending,ready=false;

export function loadScenery(){
  return pending??=Promise.all(Object.entries(sheets).map(async([name,grid])=>{
    const image=new Image();
    image.src="img/harbor/"+name+".png";
    await image.decode();
    const sprites=atlas[name]=[];
    if(!grid){
      for(const rect of pieces[name])sprites.push([image,...rect]);
      return;
    }
    const [cols,rows]=grid;
    for(let j=1;j<rows.length;j++)for(let i=1;i<cols.length;i++){
      sprites.push([image,cols[i-1]+1,rows[j-1]+1,cols[i]-cols[i-1]-2,rows[j]-rows[j-1]-2]);
    }
  })).then(()=>{ready=true}).catch(error=>{
    pending=null;console.warn("Harbor artwork unavailable",error);
  });
}
export function packed(){return ready}

export function paint(c,name,n,x,y,w,h,flip=false){
  const cell=atlas[name]?.[n];
  if(!cell)return;
  if(flip){c.save();c.translate(x,y);c.scale(-1,1);x=y=0}
  c.drawImage(...cell,x-w/2,y-h,w,h);
  if(flip)c.restore();
}

export function surface(c,id,span){
  if(!ready)return ["#cb9e6d","#586031","#38353e","#085466"][id];
  const tile=document.createElement("canvas");
  const size=512;
  tile.width=tile.height=size*2;
  const ink=tile.getContext("2d");
  for(const a of [-1,1])for(const b of [-1,1]){
    ink.setTransform(a,0,0,b,size,size);
    ink.drawImage(...atlas.ground[id],0,0,size,size);
  }
  const p=c.createPattern(tile,"repeat");
  p.setTransform(new DOMMatrix().translateSelf(19,15).rotateSelf([17,11,-14,0][id]).scaleSelf(span/size));
  return p;
}
