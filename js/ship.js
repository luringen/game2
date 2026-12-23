import {cabin} from "./lobby-plan.js";

const {axis,rail,kraken,guns}=cabin.ship;
// Inside lip of the bulwark. Mirror the port stations, then round the closed
// polygon twice. The server follows the identical construction in server.py.
function hull(){
  let ring=[...rail,...rail.slice(1,-1).reverse().map(([x,y])=>[x,2*axis-y])];
  for(let pass=0;pass<2;pass++){
    ring=ring.flatMap(([x,y],i)=>{
      const [u,v]=ring[(i+1)%ring.length];
      return [[(3*x+u)/4,(3*y+v)/4],[(x+3*u)/4,(y+3*v)/4]];
    });
  }
  return ring.map(([x,y],i)=>{
    const [u,v]=ring[(i+1)%ring.length],length=Math.hypot(u-x,v-y);
    return {x,y,nx:(y-v)/length,ny:(u-x)/length,length};
  });
}
export const shipRail=hull();
export const shipBounds={
  minX:Math.min(...shipRail.map(p=>p.x)),maxX:Math.max(...shipRail.map(p=>p.x)),
  minY:Math.min(...shipRail.map(p=>p.y)),maxY:Math.max(...shipRail.map(p=>p.y))
};
export const deckGuns=cabin.battery??guns.flatMap(([x,y])=>[[x,y,-1],[x,2*axis-y,1]]);
export const deckBases=[kraken,cabin.ship.krakenBrow].map(([x,y,r])=>({x,y,r}));

export function shipContact(x,y,r,body=null){
  // The cabin and training lane are well inside the convex hull.
  if(x-r>=1030&&x+r<=4320&&y-r>=0&&y+r<=1340)return false;
  let hit=false;
  for(const p of shipRail){
    const d=r-(x-p.x)*p.nx-(y-p.y)*p.ny;
    if(d<=1e-6)continue;
    if(!body)return true;
    x+=d*p.nx;y+=d*p.ny;hit=true;
  }
  if(body){body.x=x;body.y=y}
  return hit;
}

export function clipShip(c){
  c.beginPath();
  for(const p of shipRail)c.lineTo(p.x,p.y);
  c.closePath();c.clip();
}
