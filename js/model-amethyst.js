// Intersect the two offset lines between each pair of neighbouring
// directions in world XY. Every incident strip reuses those same vertices.
// A two-way bend shares one edge. A three-way junction leaves one triangle.
export function miterWalls(runs,thickness,height){
  const half=thickness/2,nodes=new Map(),junctions=[];
  function corner(x,y){
    return {base:[x,y,0],top:[x,y,height]};
  }
  function arm([x,y],[u,v]){
    const key=x+","+y;
    if(!nodes.has(key))nodes.set(key,{x,y,arms:[]});
    const arms=nodes.get(key).arms,length=Math.hypot(u-x,v-y);
    const branch={dx:(u-x)/length,dy:(v-y)/length,angle:Math.atan2(v-y,u-x)};
    arms.push(branch);
    return branch;
  }
  const strips=runs.map(run=>({...run,start:arm(run.a,run.b),end:arm(run.b,run.a)}));
  for(const {x,y,arms} of nodes.values()){
    if(arms.length===1){
      const a=arms[0];
      a.left=corner(x-half*a.dy,y+half*a.dx);
      a.right=corner(x+half*a.dy,y-half*a.dx);
      a.closed=true;
      continue;
    }
    arms.sort((a,b)=>a.angle-b.angle);
    for(let i=0;i<arms.length;i++){
      const a=arms[i],b=arms[(i+1)%arms.length];
      const factor=half/(1-a.dx*b.dx-a.dy*b.dy);
      a.left=b.right=corner(x+(b.dy-a.dy)*factor,y+(a.dx-b.dx)*factor);
    }
    if(arms.length===3)junctions.push(arms.map(a=>a.left));
  }
  return {strips,junctions};
}
