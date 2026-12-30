import assert from "node:assert/strict";
import {rankOf,rankProgress,matchProgress,accountProgress,rankScore} from "../js/ranks.js";

const trial={ranked:true,winners:["victor"]};
const win={result:trial,rating:{total:150,points:30}};
const view=(match,guest=false)=>matchProgress(match,"victor",guest,120);

assert.deepEqual(view(win),{
  verdict:"Victory",total:150,delta:30,previous:120,promoted:false,reason:"Match win",pending:false
});
assert.equal(rankProgress(150).fraction,.5);
assert.equal(rankProgress(150).limit,200);
assert.equal(rankProgress(150).next[0],"Gold");
assert.equal(rankProgress(null),null);
assert.equal(rankOf(null),null);
assert.deepEqual([0,100,200,300,400,500].map(n=>rankOf(n)[0]),
  ["Bronze","Silver","Gold","Platinum","Diamond","Pirate King"]);
const first=view({result:trial,rating:{placement:true,total:225,points:0}});
assert.equal(first.previous,null);
assert.equal(first.reason,"Placement complete");
assert.equal(rankOf(first.total)[0],"Gold");
assert.equal(rankScore(null),"—");
assert.equal(rankScore(first.total),"25/100");
assert.equal(rankScore(299),"99/100");
assert.equal(rankScore(300),"0/100");
assert.equal(rankScore(299+30),"29/100");
assert.equal(rankScore(501),"1");
for(let n=0;n<500;n++){
  const tier=rankProgress(n);
  assert.equal(tier.limit-n,100-tier.current);
  assert.equal(rankOf(n+100),tier.next);
}
const loss=view({result:{...trial,winners:["rival"]},rating:{total:199,points:-10}});
assert.equal(loss.reason,"Rank down");
assert.equal(loss.previous,209);
assert.equal(loss.delta,-10);

const promotion=view({result:{...trial,winners:["rival"]},rating:{total:300,points:10}});
assert.equal(promotion.verdict,"Defeat");
assert.equal(promotion.previous,290);
assert.equal(promotion.promoted,true);
assert.equal(rankProgress(promotion.total).fraction,0);
assert.equal(rankProgress(promotion.total).rank[0],"Platinum");
assert.equal(rankProgress(2510).next,undefined);
assert.equal(rankProgress(2510).fraction,1);

const pending=view({result:trial});
assert.equal(pending.pending,true);
assert.equal(pending.total,120);
assert.equal(pending.delta,0);
const failed=view({result:trial,rating:{total:null,points:0}});
assert.equal(failed.reason,"Could not save SR");
assert.equal(failed.total,120);
assert.equal(failed.delta,0);

assert.equal(view(win,true).total,null);
assert.equal(view(win,true).delta,0);
const island=view({...win,result:{...trial,ranked:false}});
assert.equal(island.reason,"Unranked match");
assert.equal(island.total,120);
assert.equal(island.delta,0);
const draw=view({...win,result:{...trial,draw:true}});
assert.equal(draw.verdict,"Draw");
assert.equal(draw.delta,0);
assert.deepEqual(accountProgress(0,0),{level:1,current:0,step:100});
assert.deepEqual(accountProgress(1,1),{level:2,current:25,step:100});
assert.deepEqual(accountProgress(68,0),{level:69,current:0,step:100});
assert.deepEqual(accountProgress(69,0),{level:70,current:0,step:175});
assert.deepEqual(accountProgress(69,1),{level:70,current:25,step:175});
assert.deepEqual(accountProgress(70,3),{level:71,current:0,step:175});
