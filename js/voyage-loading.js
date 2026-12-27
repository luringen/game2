import {loadVoices} from "./rift-audio.js";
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
    g.loading.loaded=msg.loaded;g.loading.byId=msg.progress;
    return;
  }
  g.input.clear();
  const job=g.loading={token:msg.loading,loaded:msg.loaded,byId:msg.progress,started:performance.now(),frames:0,
    progress:0,stage:"Preparing the island"};
  const task=(name,work)=>Promise.resolve(work).catch(error=>{
    console.warn("Campaign asset fallback",name,error);
    job.fallback=true;
  }).finally(()=>{job[name]=true});
  const artwork=src=>{const img=new Image();img.src=src;return img};
  job.map=artwork("img/harbor/pacific.webp");
  job.title=artwork("img/ship/moonrise.webp");
  g.riftLord=artwork("img/harbor/abyssal-judge.png");
  task("rift",Promise.allSettled([loadVoices(),g.prepareTrial?.(),g.riftLord.decode(),job.map.decode(),job.title.decode()]).then(results=>{
    job.fallback||=results.some(r=>r.status==="rejected");
  }));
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
  const ready=baked&&job.rift&&job.satchel&&job.heroes&&job.scenery;
  if(ready)job.frames++;
  job.progress=(job.rift?.1:0)+(job.scenery?1:sceneryProgress())*.32+(job.heroes?.14:0)+
    (job.satchel?.06:0)+(job.terrain?.08:0)+(baked?.24:0)+Math.min(3,job.frames)*.02;
  job.stage=!job.scenery?"Loading textures and creatures":!job.heroes||!job.satchel?
    "Preparing captains and equipment":!baked?"Building terrain and lighting":"Warming up the island";
  const progress=Math.min(99,Math.floor(job.progress*100));
  if(progress!==job.reported){
    job.reported=progress;
    g.net.send({t:"asset_progress",token:job.token,progress});
  }
  if(job.frames>=3&&age>=1850){
    job.sent=true;
    job.fallback||=!ready||!packed()||!g.forestCover;
    job.stage=job.fallback?"Using fallback artwork":"Waiting for the crew";
    g.net.send({t:"assets_ready",token:job.token});
  }
  return job;
}
