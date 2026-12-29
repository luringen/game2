import assert from "node:assert/strict";
import {rankProgress,matchProgress} from "../js/ranks.js";

const trial={ranked:true,winners:["victor"]};
const win={result:trial,rating:{total:150,points:30}};
const view=(match,guest=false)=>matchProgress(match,"victor",guest,120);

assert.deepEqual(view(win),{
  verdict:"Victory",total:150,delta:30,previous:120,promoted:false,reason:"Match win",pending:false
});
assert.equal(rankProgress(150).fraction,.3);
assert.equal(rankProgress(150).limit,500);
assert.equal(rankProgress(150).next[0],"Silver");

const promotion=view({result:{...trial,winners:["rival"]},rating:{total:500,points:10}});
assert.equal(promotion.verdict,"Defeat");
assert.equal(promotion.previous,490);
assert.equal(promotion.promoted,true);
assert.equal(rankProgress(promotion.total).fraction,0);
assert.equal(rankProgress(promotion.total).rank[0],"Silver");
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
