import {isChallenge} from "./challenges.js";
import {prepareBell} from "./final-bell.js";
import {sfx} from "./audio.js";
import {loadVoices} from "./rift-audio.js";
import {chart} from "./harbor.js";
import {loadScenery,packed,sceneryProgress} from "./harbor-sprites.js";
import {preloadSatchel} from "./satchel-pass.js";

// Exported from ModelMap.overviewImage(). Start the small chart before the
// match requests its terrain atlases, including when joining by invitation.
let preview;
export function preloadFfaChart(){
  if(!preview){
    preview=new Image();
    preview.src="img/model-map/ffa-overview.webp";
  }
  return preview;
}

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
  prepareBell();
  sfx.prepareMatch();
  const job=g.loading={token:msg.loading,loaded:msg.loaded,byId:msg.progress,started:performance.now(),frames:0,
    progress:0,stage:msg.port?.standalone?"Preparing the arena":"Preparing the island"};
  const task=(name,work)=>Promise.resolve(work).catch(error=>{
    console.warn("Campaign asset fallback",name,error);
    job.fallback=true;
  }).finally(()=>{job[name]=true});
  const artwork=src=>{const img=new Image();img.src=src;return img};
  job.trial=!!msg.port?.standalone;
  const island=g.layout?.[7]?.island;
  job.challenge=isChallenge(island)?island:null;
  task("heroes",g.prepareRoster?.(g.fighters.map(f=>f.look.key)));
  if(g.layout?.[7]?.model){
    job.model=job.satchel=job.terrain=true;
    if(island==="model"){
      job.rift=true;
      return;
    }
    if(island==="hero")job.preview=preloadFfaChart();
  }
  if(!job.trial&&!job.model)job.map=artwork("img/harbor/pacific.webp");
  job.title=artwork("img/ship/moonrise.webp");
  g.riftLord=artwork("img/harbor/abyssal-judge.png");
  task("rift",Promise.allSettled([loadVoices(job.trial),g.prepareTrial?.(),g.riftLord.decode(),job.map?.decode(),job.title.decode()]).then(results=>{
    job.fallback||=results.some(r=>r.status==="rejected");
    if(job.trial&&g.trialScene){
      job.arena=g.trialScene.preview();
      job.chartPoint=g.trialScene.chartPoint;
    }
  }));
  if(!job.trial&&!job.model){
    task("scenery",loadScenery());
    task("satchel",preloadSatchel());
    task("terrain",g.prepareForest(g.layout));
  }
}

export function loadingFrame(g){
  const job=g.loading;
  if(job.sent)return job;
  const age=performance.now()-job.started;
  if(job.model&&g.model?.renderer.error){
    job.stage="Map graphics failed to load. Reload to retry.";
    job.progress=0;
    return job;
  }
  if(job.model)job.scenery=!!g.model?.renderer.ready;
  if(job.preview){
    // The local minimap also works on the very first frame or a failed fetch.
    if(!job.chart)job.chart=chart(g.layout);
    if(!job.chartPoint&&g.model&&(job.preview.naturalWidth||job.scenery)){
      const model=g.model,{left,top,width,height}=model.overviewBounds();
      job.chartPoint=(x,y)=>[(x-left)/width,(y-top-model.height(x,y))/height];
      job.chart=job.preview.naturalWidth?job.preview:model.overviewImage();
    }
    if(job.scenery&&job.chart===job.preview)job.chart=g.model.overviewImage();
  }
  const baked=job.model||job.trial?job.rift:job.terrain&&!g.forestPending(g.layout);
  const ready=baked&&job.rift&&job.heroes&&(job.trial||job.satchel&&job.scenery);
  if(ready)job.frames++;
  job.progress=job.trial?(job.rift?.64:0)+(job.heroes?.3:0)+Math.min(3,job.frames)*.02:
    (job.rift?.1:0)+(job.scenery?1:job.model?0:sceneryProgress())*.32+(job.heroes?.14:0)+
    (job.satchel?.06:0)+(job.terrain?.08:0)+(baked?.24:0)+Math.min(3,job.frames)*.02;
  job.stage=job.trial?(!job.rift?"Preparing the arena":!job.heroes?"Preparing captains":"Warming up the arena"):
    !job.scenery?"Loading textures and creatures":!job.heroes||!job.satchel?
    "Preparing captains and equipment":!baked?"Building terrain and lighting":"Warming up the island";
  if(job.model)job.stage=!job.scenery?"Loading 2K materials":job.heroes?"Building terrain":"Preparing heroes";
  const progress=Math.min(99,Math.floor(job.progress*100));
  if(progress!==job.reported){
    job.reported=progress;
    g.net.send({t:"asset_progress",token:job.token,progress});
  }
  if(job.frames>=3&&age>=1850){
    job.sent=true;
    if(!job.model)job.fallback||=job.trial?!g.trialScene:!packed()||!g.forestCover;
    job.stage=job.challenge==="model"?"Joining the shared map":job.fallback?"Using fallback artwork":"Waiting for the crew";
    g.net.send({t:"assets_ready",token:job.token});
  }
  return job;
}
