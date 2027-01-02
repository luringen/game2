import {makeCaptain} from "./captains.js?v=unarmedenigma1";

// The worker and this bounded LRU live only while inspecting the roster.
// Include a reserve per context for the supersampled target, buffers and FX.
const roomy=navigator.deviceMemory>=8&&navigator.hardwareConcurrency>=8;
const limit=(roomy?960:320)*1048576;
const slots=roomy?9:4;
const canvas=new OffscreenCanvas(700,800);
const pen=canvas.getContext("2d");
const models=new Map();
let actor,selection,current,bytes=0,lastChange=-Infinity;

function discard(entry){
  models.delete(entry.hero);
  bytes-=entry.bytes;
  entry.controller.abort();
}

function accountTextures(entry,render){
  if(models.get(entry.hero)!==entry)return;
  const total=32*1048576+render.mapBytes;
  bytes+=total-entry.bytes;
  entry.bytes=total;
  while(bytes>limit&&models.size>1)discard(models.values().next().value);
}

function acquire(hero){
  if(current?.hero===hero)return current;
  // A stale request must never hold the next selection behind a network
  // round trip. Abort only unfinished rigs, keeping finished ones reusable.
  if(current&&!current.ready)discard(current);
  const cached=models.get(hero);
  if(cached){
    models.delete(hero);
    models.set(hero,cached);
    return current=cached;
  }
  while(models.size>=slots)discard(models.values().next().value);
  const controller=new AbortController();
  const game={previewWorker:true,signal:controller.signal};
  const entry=current={hero,controller,game,bytes:0};
  models.set(hero,entry);
  entry.loading=makeCaptain(hero,game).then(render=>{
    if(controller.signal.aborted)return;
    entry.ready=true;
    accountTextures(entry,render);
    return render;
  });
  return entry;
}

self.onmessage=async({data:{id,hero,f,t,scale,ground,quiet,density}})=>{
  try{
    const changed=selection!==id;
    if(changed){actor=f;selection=id}
    else if(hero==="monk"){
      actor.previewClip=f.previewClip;
      actor.previewStart=f.previewStart;
    }
    if(changed){
      const now=performance.now(),scrubbing=now-lastChange<145;
      lastChange=now;
      // Coalesce cold selections while the user is holding an arrow key.
      // Never delay an already resident model or an ordinary single click.
      if(scrubbing&&!models.has(hero)){
        await new Promise(resolve=>setTimeout(resolve,110));
        if(id!==selection)return;
      }
    }
    const entry=acquire(hero);
    const render=await entry.loading;
    if(id!==selection)return;
    if(changed&&actor.skin){
      await render.prepareSkin?.(actor.skin);
      // A lazy cape adds its PBR textures after the base rig has loaded.
      accountTextures(entry,render);
    }
    if(id!==selection)return;
    entry.game.calm=quiet;
    if(canvas.width!==700*density){
      canvas.width=700*density;canvas.height=800*density;
    }
    pen.setTransform(density,0,0,density,0,0);
    pen.translate(350,715-ground*scale);
    pen.scale(scale,scale);
    render(pen,actor,t,null,0);
    const frame=canvas.transferToImageBitmap();
    self.postMessage({id,frame,t,quiet},[frame]);
  }catch(error){
    if(id===selection)self.postMessage({id,error:String(error)});
  }
};
