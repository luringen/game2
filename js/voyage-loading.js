import {loadScenery,packed,sceneryProgress} from "./harbor-sprites.js";
import {preloadSatchel} from "./satchel-pass.js";

// Rendering continues behind the roster. The terrain upload runs in the
// existing draw pass, which also primes the visible rigs, shadows and lights.
export function syncLoading(g,msg){
  if(!msg.loading){
    if(g.loading)g.input.clear();
    g.loading=null;
    return;
  }
  if(g.loading?.token===msg.loading){
    g.loading.loaded=msg.loaded;
    return;
  }
  g.input.clear();
  const job=g.loading={token:msg.loading,loaded:msg.loaded,started:performance.now(),frames:0,
    progress:0,stage:"Preparing the island"};
  const task=(name,work)=>Promise.resolve(work).catch(error=>{
    console.warn("Campaign asset fallback",name,error);
    job.fallback=true;
  }).finally(()=>{job[name]=true});
  task("scenery",loadScenery());
  task("satchel",preloadSatchel());
  task("heroes",g.prepareRoster?.(g.fighters.map(f=>f.look.key)));
  task("terrain",g.prepareForest(g.layout));
}

export function loadingFrame(g){
  const job=g.loading;
  if(job.sent)return job;
  const age=performance.now()-job.started;
  const baked=job.terrain&&!g.forestPending(g.layout);
  const ready=baked&&job.satchel&&job.heroes&&job.scenery;
  if(ready)job.frames++;
  job.progress=(job.scenery?1:sceneryProgress())*.42+(job.heroes?.14:0)+
    (job.satchel?.06:0)+(job.terrain?.08:0)+(baked?.24:0)+Math.min(3,job.frames)*.02;
  job.stage=!job.scenery?"Loading textures and creatures":!job.heroes||!job.satchel?
    "Preparing captains and equipment":!baked?"Building terrain and lighting":"Warming up the island";
  // A failed WebGL driver or a missing asset must not strand the other clients.
  if((job.frames>=3&&age>=1000)||age>45000){
    job.sent=true;
    job.fallback||=!ready||!packed()||!g.forestCover;
    job.stage=job.fallback?"Using fallback artwork":"Waiting for the crew";
    g.net.send({t:"assets_ready",token:job.token});
  }
  return job;
}
