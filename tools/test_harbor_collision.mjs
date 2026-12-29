// Exercise both solvers on every Campaign footprint, including the closed spawn gates and the Demon’s Trial.
import {execFileSync} from "node:child_process";
import assert from "node:assert/strict";
import {CampaignField} from "../js/harbor-collision.js";

const source=String.raw`
import harbor, json, math
out=[]
for nav in (harbor.nav,harbor.gate_nav,harbor.trial_nav,harbor.REACH_CHART.nav,harbor.REACH_CHART.gate_nav,
            harbor.HERO_CHART.nav,harbor.HERO_CHART.gate_nav):
    trials=[]
    for kind,*shape in nav.data["solids"]+[["coast",*p,0] for p in nav.data["boundary"]]:
        if len(shape)==3:
            x,y,r=shape
        else:
            xs,ys=shape[::2],shape[1::2]
            x,y=sum(xs)/len(xs),sum(ys)/len(ys)
            r=max(math.hypot(u-x,v-y) for u,v in zip(xs,ys))
        for i in range(12):
            a=i*math.pi/6
            dx,dy=(r+63)*math.cos(a),(r+63)*math.sin(a)
            start=(x+dx,y+dy)
            valid=nav.walk(*start)
            end=(x-dx,y-dy)
            if valid:
                hit=nav.sweep(start,end)
                dest=nav.slide(start,end)
                assert nav.walk(*dest), (kind,start,end,dest)
                if hit:
                    # Even a dash aimed beyond the far side must stop on first contact.
                    stop=nav.slide(start,end,stop=True)
                    assert math.dist(start,stop)<=math.dist(start,end)*hit[0]+1e-6
                    assert nav.clear(start,stop)
                fly=nav.slide(start,end,flying=True)
                trials.append([kind,*start,*end,dest,fly,bool(hit)])
            else:trials.append([kind,*start])
    out.append([nav.data,trials])
print(json.dumps(out))
`;
const cases=JSON.parse(execFileSync("python",["-B","-c",source],{maxBuffer:12<<20}));
let checked=0,hits=0,steps=0;
for(const [data,trials] of cases){
  const field=new CampaignField(data);
  for(const [kind,x,y,u,v,dest,fly,hit] of trials){
    checked++;
    assert.equal(field.walk(x,y),!!dest,kind);
    if(!dest)continue;
    const dx=u-x,dy=v-y;
    assert.equal(!!field.sweep(x,y,dx,dy),hit,kind);
    if(hit)hits++;
    for(const airborne of [false,true]){
      const [a,b]=field.slide(x,y,dx,dy,airborne);
      const [i,j]=airborne?fly:dest;
      assert(Math.hypot(a-i,b-j)<.00001,`${kind}: ${x} ${y} -> ${a} ${b} != ${i} ${j}`);
      assert(field.walk(a,b,airborne),kind);
      steps++;
    }
  }
}
assert(hits>1000);
console.log("Campaign client/server parity",{checked,steps,hits});

// A legal blink or landing should never strand the player between fixtures.
// Flood the island at one tenth of a player diameter. Sweep each link, so a
// diagonal with two dry endpoints can't jump over a narrow strip of stone.
for(const index of [0,3]){
  const field=new CampaignField(cases[index][0]);
  const stride=field.data.radius/5;
  const edge=Math.max(...field.data.boundary.flat());
  const size=Math.ceil(edge/stride)+2;
  const open=new Uint8Array(size*size);
  let total=0;
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    if(field.walk(x*stride,y*stride)){open[x+y*size]=1;total++}
  }
  const queue=new Uint32Array(total),first=open.indexOf(1);
  assert(first>=0);
  queue[0]=first;open[first]=0;
  const deltas=[1,-1,size,-size,size+1,size-1,-size+1,-size-1];
  let reached=1;
  for(let i=0;i<reached;i++){
    const u=queue[i],x=u%size,y=Math.floor(u/size);
    for(const delta of deltas){
      const v=u+delta;
      if(!open[v])continue;
      const dx=(v%size-x)*stride,dy=(Math.floor(v/size)-y)*stride;
      if(field.sweep(x*stride,y*stride,dx,dy))continue;
      open[v]=0;queue[reached++]=v;
    }
  }
  const missed=open.indexOf(1);
  assert.equal(reached,total,`Isolated pocket at ${missed%size*stride}, ${Math.floor(missed/size)*stride}`);
  console.log("Campaign connected floor",{stride,reached,total});
}
