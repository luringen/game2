import {cabin} from "./cabin.js";

const [left,top,width,height]=cabin.ship.vault;
export const vaultX=left+width/2,vaultY=top+height/2;

export function byVault(f){
  return f.respawn<=0&&Math.hypot(Math.max(0,Math.abs(f.x-vaultX)-width/2),
    Math.max(0,Math.abs(f.y-vaultY)-height/2))<94;
}

// The mesh is already in its authored rest pose. Apply only the rotation
// relative to that pose. Reverse mid-clip at the matching key angle so a
// second use or walking away never snaps the lid to the opposite endpoint.
export function makeVaultMotion({pivot,rest,clips},scale,z){
  const {Vault_Open:opening,Vault_Close:closing}=clips;
  const span=opening.at(-1)[1]-rest;
  const hinge=new Float32Array([vaultX-pivot[1]*scale,z+pivot[2]*scale,1,0]);
  const pose={hinge,amount:0};
  let active=null,index=1,start=0,angle=rest;
  return (time,open)=>{
    const target=open?opening:closing;
    if(active!==target){
      active=target;
      index=1;
      while(index<active.length-1&&(active[index][1]-angle)*(open?span:-span)<0)index++;
      const [a,u]=active[index-1],[b,v]=active[index];
      const f=u===v?0:Math.min(1,Math.max(0,(angle-u)/(v-u)));
      start=time-(a+f*(b-a));
    }
    const t=Math.max(0,time-start);
    while(index<active.length-1&&active[index][0]<t)index++;
    const [a,u]=active[index-1],[b,v]=active[index];
    angle=u+(v-u)*Math.min(1,Math.max(0,(t-a)/(b-a)));
    hinge[2]=Math.cos(angle-rest);
    hinge[3]=Math.sin(angle-rest);
    pose.amount=Math.min(1,Math.max(0,(angle-rest)/span));
    return pose;
  };
}
