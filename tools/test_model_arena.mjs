// Cross the real perimeter in short walking increments. Optionally emit
// samples for the independent entrance / height checks and a side view.
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {writeFileSync} from "node:fs";
import {join} from "node:path";
import {CampaignField} from "../js/harbor-collision.js";
import {arenaWalkFactor,elevation,unproject} from "../js/model-map.js";
import {surface} from "../js/model-materials.js";
import {terrainMesh} from "../js/model-mesh.js";

const {layout,legs,trials}=JSON.parse(execFileSync("python",["-B","-c",`
import harbor, json, math
from test_model_terrain import TestModelMap
test=TestModelMap()
test.setUp()
c=test.chart
m=c.model
legs=test.traverse(.45)
nav=c.nav
for trace in legs.values():
    for leg in trace:
        leg[:]=[(x,y,z,nav.walk_factor(x,y)) for x,y,z in leg]
def attempt(a,b):
    x,y=a
    n=math.ceil(math.dist(a,b)/12)
    dx,dy=(b[0]-x)/n,(b[1]-y)/n
    for i in range(n):
        dest=x+dx,y+dy
        step=nav.slide((x,y),dest)
        if math.dist(step,dest)>.00001:return False
        x,y=step
    return True

def trial(i):
    # Intersect the ray with the octagon, then include the whole depth
    # of the parapet and stair cheeks. Never start within an obstacle.
    angle=math.radians(i)
    dx,dy=math.sin(angle),-math.cos(angle)
    cx,cy=c.center
    def at(t):return (cx+t*dx,cy+t*dy)
    ring=nav.planes[-1][0]
    for (x,y),(u,v) in zip(ring,ring[1:]+ring[:1]):
        den=dx*(v-y)-dy*(u-x)
        if abs(den)<1e-8:continue
        d=((x-cx)*(v-y)-(y-cy)*(u-x))/den
        s=((x-cx)*dy-(y-cy)*dx)/den
        if d>0 and 0<=s<=1:break
    else:raise AssertionError(i)
    # The visible coping extends north of the base on both staircases:
    # inside the south perimeter and outside the north perimeter.
    height=m["arena"]["wingHeight"]
    a=at(d-24*m["k"]-height)
    # Player radius stays constant when the map shrinks. Back off the
    # southern corners until the entire starting circle clears the masonry.
    for extra in range(25,49):
        if nav.walk(*a):break
        a=at(d-extra*m["k"]-height)
    b=at(d+23*m["k"])
    for extra in range(24,93+math.ceil(height*1.5/m["k"])):
        if nav.walk(*b):break
        b=at(d+extra*m["k"])
    assert nav.walk(*a) and nav.walk(*b),i
    return [a,b,attempt(a,b),attempt(b,a)]
print(json.dumps(dict(layout=harbor.layout(chart=c),legs=legs,trials=[trial(i) for i in range(360)])))
test.doCleanups()
`],{encoding:"utf8",windowsHide:true,cwd:new URL("../",import.meta.url)}));

const world=layout[7],m=world.model,planes=m.planes;
const field=new CampaignField(world.collision[0]);
const passager={klient:[],server:[]};
function attempt([x,y],[u,v]){
  const n=Math.ceil(Math.hypot(u-x,v-y)/12),dx=(u-x)/n,dy=(v-y)/n;
  for(let i=0;i<n;i++){
    const [a,b]=field.slide(x,y,dx,dy);
    if(Math.hypot(a-x-dx,b-y-dy)>.00001)return false;
    x=a;y=b;
  }
  return true;
}
for(const [i,[a,b,out,back]] of trials.entries()){
  assert(field.walk(...a)&&field.walk(...b));
  assert.equal(out,back,"server directional leak "+i);
  assert.equal(attempt(a,b),out,"client exit "+i);
  assert.equal(attempt(b,a),back,"client entry "+i);
  passager.server.push(out&&back);
  passager.klient.push(attempt(a,b)&&attempt(b,a));
}
for(const mask of Object.values(passager)){
  assert(mask[0]&&mask[180]&&!mask[90]&&!mask[270]);
  assert.equal(mask.filter((open,i)=>open&&!mask.at(i-1)).length,2);
}
const hojd={tolerans:.01,klient:{},server:{}};
for(const [way,trace] of Object.entries(legs)){
  const samples=trace.map(leg=>leg.map(([x,y,z,factor])=>{
    const feet=elevation(planes,x,y);
    assert.equal(z,0,"server height");
    assert.equal(feet,0,"client height");
    assert.equal(arenaWalkFactor(m,x,y),factor,"client / server walking speed");
    assert(Math.abs(unproject(planes,x,y-feet)-y)<.01,"mouse ray");
    return feet;
  }));
  hojd.klient[way]=samples.slice(1,4);
  hojd.server[way]=trace.slice(1,4).map(leg=>leg.map(p=>p[2]));
}
// Take a real orthographic YZ section through the WebGL step triangles.
const {buffer,attributes,count}=terrainMesh(layout),treads=[];
const column=legs.motNorr[0][0][0];
for(let i=0;i<count;i+=3){
  if(attributes[i*3+2]!==surface.pitTread)continue;
  const tri=[i,i+1,i+2].map(j=>buffer.subarray(j*8,j*8+3));
  const cross=[];
  for(const [j,[x,y,z]] of tri.entries()){
    const [u,v,w]=tri.at(j-1);
    if((x<column)!==(u<column)){
      const t=(column-x)/(u-x),row=y+t*(v-y),h=z+t*(w-z);
      cross.push([row,h]);
      assert.equal(h,0,"flat WebGL tread");
    }
  }
  if(cross.length){
    // Both sets of highlights and dark fronts face the same direction.
    const north=Math.min(...tri.map(v=>v[1]));
    for(const [j,point] of tri.entries()){
      assert.equal(attributes[3*(i+j)+1],point[1]===north?0:1,"riser faces south");
    }
    treads.push(cross);
  }
}
assert.equal(treads.length,2*14*2);
if(process.argv[2]){
  for(const [name,data] of Object.entries({hojd,passager,profil:{legs,treads}}))
    writeFileSync(join(process.argv[2],name+".json"),JSON.stringify(data));
}
console.log("360 rays both ways, two gates. South, floor, north:",
  legs.motNorr.filter((_,i)=>!(i%2)).map(l=>l[0][2]),"Steps:",treads.length/2);
