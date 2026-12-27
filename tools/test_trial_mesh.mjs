import assert from "node:assert/strict";
globalThis.Path2D=class {
  points=[];
  moveTo(x,y){this.points.push([x,y])}
  lineTo(x,y){this.points.push([x,y])}
  closePath(){}
};
const {trial}=await import("../js/trial-layout.js");
const {trialMesh}=await import("../js/trial-mesh.js");
const {vertices,cover,fires}=trialMesh();
assert.equal(vertices.length%30,0);
assert.ok(vertices.every(Number.isFinite));
assert.equal(cover.length,trial.walls.length+trial.pillars.length);
assert.equal(fires.length,trial.lamps.length);

const base=[],floor=[],rings=[];
for(let i=0;i<vertices.length;i+=30){
  const kind=vertices[i+8];
  const points=[];
  for(let j=i;j<i+30;j+=10){
    const [x,y,z,a,b,c]=vertices.subarray(j,j+6);
    assert.ok(Math.abs(Math.hypot(a,b,c)-1)<1e-5);
    assert.equal(vertices[j+8],kind);
    points.push([x,y]);
    if(z===0&&(kind===2||kind===3))base.push([x,y]);
  }
  if(kind===1)floor.push(points);
  if(kind===7)rings.push(points);
}
// Every edge of the server's arena polygon must have a matching floor triangle.
assert.equal(floor.length,trial.boundary.length);
for(const [i,[o,a,b]] of floor.entries()){
  assert.deepEqual(o,trial.center);
  assert.deepEqual(a,trial.boundary[i]);
  assert.deepEqual(b,trial.boundary[(i+1)%floor.length]);
  assert.ok((a[0]-o[0])*(b[1]-o[1])>(a[1]-o[1])*(b[0]-o[0]));
}
assert.equal(rings.length,trial.spawns.length*2);
for(const [i,[x,y]] of trial.spawns.entries()){
  const [a,,b]=rings[2*i];
  assert.equal((a[0]+b[0])/2,x);
  assert.equal((a[1]+b[1])/2,y);
}
function post(x,y,r){
  const points=new Set(base.filter(([u,v])=>Math.abs(Math.hypot(u-x,v-y)-r)<.001).map(String));
  assert.equal(points.size,8);
}
for(const [i,[x,y,,u,v]] of trial.walls.entries()){
  const piece=cover[i];
  assert.deepEqual([piece.x,piece.y,piece.u,piece.v],[x,y,u,v]);
  post(x,y,15);post(u,v,15);
  const k=9/Math.hypot(x-u,y-v);
  for(const [a,b] of [[x,y],[u,v]])for(const side of [-1,1]){
    assert.ok(base.some(([s,t])=>Math.hypot(s-a-side*k*(y-v),t-b-side*k*(u-x))<.001));
  }
}
for(const [x,y,,r] of trial.pillars)post(x,y,r-4);
for(const piece of cover){
  assert.ok(piece.path.points.length>0);
  assert.ok(piece.path.points.every(([x,y])=>Number.isFinite(x+y)));
}
console.log("Trial floor, walls, pillars, spawns and cover match the navigation layout");