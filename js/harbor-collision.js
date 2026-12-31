import {trial} from "./trial-layout.js";

// Same swept disc and contact tolerance as campaign_collision.Field.
// The server supplies world-space contours, including rotated prop footings.
const cell=v=>Math.floor(v/216);
const key=(x,y)=>x*65536+y;
export function inside(x,y,ring){
  const last=ring[ring.length-1];
  let odd=false,a=last[0],b=last[1];
  for(let i=0;i<ring.length;i++){
    const u=ring[i][0],v=ring[i][1];
    if((b>y)!==(v>y)&&x<a+(y-b)*(u-a)/(v-b))odd=!odd;
    a=u;b=v;
  }
  return odd;
}
export class CampaignField {
  constructor(data){
    this.data=data;
    this.grid=new Map();
    this.polys=new Map();
    const index=(table,l,t,r,b,item)=>{
      for(let i=cell(l);i<=cell(r);i++)for(let j=cell(t);j<=cell(b);j++){
        const k=key(i,j);
        if(!table.has(k))table.set(k,[]);
        table.get(k).push(item);
      }
    };
    const add=(kind,x,y,u,v,r=0)=>{
      const length=Math.hypot(u-x,v-y);
      if(!length&&!r)return;
      index(this.grid,Math.min(x,u)-r,Math.min(y,v)-r,Math.max(x,u)+r,Math.max(y,v)+r,
        {kind,x,y,tx:(u-x)/(length||1),ty:(v-y)/(length||1),length,r});
    };
    const ring=(kind,points)=>points.forEach(([u,v],i)=>add(kind,...points.at(i-1),u,v));
    for(const [kind,...p] of data.solids){
      if(p.length===3)add(kind,p[0],p[1],...p);
      else{
        const xs=[],ys=[],points=[];
        for(let i=0;i<p.length;i+=2){xs.push(p[i]);ys.push(p[i+1]);points.push([p[i],p[i+1]])}
        ring(kind,points);
        index(this.polys,Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys),{kind,points});
      }
    }
    ring("coast",data.boundary);
  }
  nearby(x,y,u,v,r){
    const l=cell(Math.min(x,u)-r),t=cell(Math.min(y,v)-r),a=cell(Math.max(x,u)+r),b=cell(Math.max(y,v)+r);
    if(l===a&&t===b)return this.grid.get(key(l,t))||[];
    const found=new Set();
    for(let i=l;i<=a;i++)for(let j=t;j<=b;j++)
      for(const edge of this.grid.get(key(i,j))||[])found.add(edge);
    return found;
  }
  blocked(x,y,r,coast=false,flying=false){
    for(const e of this.nearby(x,y,x,y,r)){
      if(e.kind==="coast"?!coast:flying&&e.kind!=="cliff")continue;
      const dx=x-e.x,dy=y-e.y,s=Math.max(0,Math.min(e.length,dx*e.tx+dy*e.ty));
      if((dx-e.tx*s)**2+(dy-e.ty*s)**2<(r+e.r)**2-1e-7)return true;
    }
    return this.polys.get(key(cell(x),cell(y)))?.some(p=>(!flying||p.kind==="cliff")&&inside(x,y,p.points))||false;
  }
  contains(x,y){return inside(x,y,this.data.boundary)}
  walk(x,y,flying=false){
    return !this.blocked(x,y,this.data.radius,true,flying)&&this.contains(x,y);
  }
  sweep(x,y,dx,dy,flying=false){
    const dd=dx*dx+dy*dy,radius=this.data.radius;
    if(dd<1e-14)return null;
    let best=1,hit=null;
    for(const e of this.nearby(x,y,x+dx,y+dy,radius)){
      if(flying&&e.kind!=="coast"&&e.kind!=="cliff")continue;
      const rx=x-e.x,ry=y-e.y;
      if(e.length){
        let nx=-e.ty,ny=e.tx,gap=nx*rx+ny*ry;
        if(gap<0){gap=-gap;nx=-nx;ny=-ny}
        const speed=-(nx*dx+ny*dy);
        if(speed>1e-9&&gap>=radius-1e-7){
          const t=Math.max(0,(gap-radius)/speed),s=(rx+t*dx)*e.tx+(ry+t*dy)*e.ty;
          if(t<best&&s>=0&&s<=e.length){best=t;hit=[t,nx,ny]}
        }
      }
      const dot=rx*dx+ry*dy,r=radius+e.r;
      if(dot>=0)continue;
      const det=dot*dot-dd*(rx*rx+ry*ry-r*r);
      if(det>1e-9){
        const t=(-dot-Math.sqrt(det))/dd;
        if(t>=-1e-8&&t<best){best=Math.max(t,0);hit=[best,(rx+best*dx)/r,(ry+best*dy)/r]}
      }
    }
    return hit;
  }
  slide(x,y,dx,dy,flying=false){
    for(let i=0;i<5;i++){
      const hit=this.sweep(x,y,dx,dy,flying);
      if(!hit)return [x+dx,y+dy];
      const [t,nx,ny]=hit,step=Math.max(0,t-.001/Math.hypot(dx,dy));
      x+=step*dx;y+=step*dy;
      const inward=dx*nx+dy*ny;
      dx=(dx-inward*nx)*(1-t);dy=(dy-inward*ny)*(1-t);
      if(dx*dx+dy*dy<1e-8)break;
    }
    return [x,y];
  }
}

function polygon(path,points){
  path.moveTo(...points[0]);for(const p of points.slice(1))path.lineTo(...p);
  path.closePath();
}

// Keep separate paths so overlapping contours of opposite winding still block.
const paths=new WeakMap();
export function footprints(data){
  if(paths.has(data))return paths.get(data);
  const red=[];
  for(const [, ...p] of data.solids){
    const path=new Path2D();
    if(p.length===3)path.arc(...p,0,Math.PI*2);
    else polygon(path,Array.from({length:p.length/2},(_,i)=>p.slice(2*i,2*i+2)));
    red.push(path);
  }
  paths.set(data,red);
  return red;
}

function overlay(data,world,stage){
  const land=new Path2D(),red=footprints(data),yellow=new Path2D();
  polygon(land,data.boundary);
  const sea=new Path2D(land);
  sea.rect(-4000,-4000,16000,16000);
  if(!stage){
    for(const zone of world.portalZones)polygon(yellow,zone);
    for(const {chest:[x,y]} of world.bases){
      yellow.moveTo(x+world.rules.bank,y);yellow.arc(x,y,world.rules.bank,0,Math.PI*2);
    }
    for(const sign of [-1,1])yellow.rect(world.objective[0]-230,world.objective[1]+sign*156*world.scale-110,460,220);
  }else{
    const mark=(x,y,r)=>{yellow.moveTo(x+r,y);yellow.arc(x,y,r,0,Math.PI*2)};
    for(const [x,y] of world.rules.muster)mark(x,y,48);
    for(const [x,y] of trial.spawns)mark(x*trial.unit,y*trial.unit,48);
    for(const [x,y] of trial.heals)mark(x*trial.unit,y*trial.unit,56);
  }
  return {land,sea,red,yellow};
}

const overlays=new WeakMap();
export function drawCollisions(c,world,stage,map=false,player=null,closed=false){
  const data=world.collision[stage];
  if(!overlays.has(data))overlays.set(data,overlay(data,world,stage));
  const {land,sea,red,yellow}=overlays.get(data);
  c.save();
  c.fillStyle="#17ff733d";c.fill(land);
  c.fillStyle="#f520364d";c.fill(sea,"evenodd");
  // The translucent rim is the clearance required by the player's feet.
  c.lineJoin="round";c.lineWidth=data.radius*2;c.strokeStyle="#ff002f7a";c.stroke(land);
  c.fillStyle="#ff083677";
  for(const path of red){c.fill(path);c.stroke(path)}
  if(closed)for(const [a,b] of world.gates){
    c.beginPath();c.moveTo(...a);c.lineTo(...b);c.stroke();
  }
  c.lineWidth=3;c.strokeStyle="#ff3447";c.stroke(land);
  for(const path of red)c.stroke(path);
  c.strokeStyle="#ffe12d";c.lineWidth=map?14:5;c.stroke(yellow);
  if(player){
    c.beginPath();c.arc(player.x,player.y,data.radius,0,Math.PI*2);
    c.lineWidth=2;c.strokeStyle="#ffffff";c.stroke();
  }
  c.restore();
}
