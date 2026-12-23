// The art sheets all face south. Keep alpha gutters out of neighbour samples.
const sheets={
  grove:null,
  crews:null,
  guardians:null,
  forest:null,
  courtyard:[[0,1536],[0,1024]],
  corsairs:[[0,418,836,1254],[0,363,744,1254]],
  ground:[[0,627,1254],[0,627,1254]],
  reef:null,
};
const pieces={grove:[
  [8,0,391,409],[411,0,434,417],[853,0,401,410],
  [0,422,411,392],[435,443,377,345],[847,418,407,400],
  [15,817,376,433],[404,826,426,407],[842,845,412,385]
],crews:[
  [155,105,399,444],[706,66,464,523],[708,693,490,503]
],guardians:[
  [0,942,309,312],[0,623,312,316]
],forest:[
  [5,3,402,387],[418,25,412,355],[845,33,409,343],
  [0,413,411,359],[417,397,407,393],[878,384,359,410],
  [15,788,390,458],[408,875,419,286],[831,848,423,316]
],reef:[
  [0,0,456,390],[466,0,332,390],[803,0,451,406],
  [0,420,477,314],[489,408,405,325],[901,429,353,285],
  [0,746,460,508],[485,742,288,512],[780,739,474,515]
]};
const atlas={};
let pending,ready=false;

export function loadScenery(){
  return pending??=Promise.all(Object.entries(sheets).map(async([name,grid])=>{
    const image=new Image();
    image.src=name==="crews"?"img/harbor-crews.png":"img/harbor/"+name+".png";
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
  })).then(()=>{
    // Bake the moonlit canopies once, never filter individual trees per tile.
    atlas.canopy=[104,128,214].map(angle=>{
      const tile=document.createElement("canvas");
      tile.width=434;tile.height=417;
      const ink=tile.getContext("2d");
      ink.filter="hue-rotate("+angle+"deg) saturate(.88) brightness(.71)";
      ink.drawImage(...atlas.grove[1],0,0,tile.width,tile.height);
      return [tile,0,0,tile.width,tile.height];
    });
    ready=true;
  }).catch(error=>{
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
