import {makeCaptain} from "./captains.js?v=tide2";

// Keep WebGL startup and skinning off the menu's input thread. The caller
// requests one frame at a time, so slower GPUs never build up a frame queue.
const canvas=new OffscreenCanvas(700,800);
const pen=canvas.getContext("2d");
const models=new Map();
const game={previewWorker:true};
let actor,selection;
self.onmessage=async({data:{id,hero,f,t,scale,ground,quiet,density}})=>{
  try{
    const changed=selection!==id;
    if(changed){actor=f;selection=id}
    else if(hero==="monk"){
      actor.previewClip=f.previewClip;
      actor.previewStart=f.previewStart;
    }
    if(!models.has(hero))models.set(hero,makeCaptain(hero,game));
    const render=await models.get(hero);
    if(changed&&actor.skin)await render.prepareSkin?.(actor.skin);
    game.calm=quiet;
    if(canvas.width!==700*density){
      canvas.width=700*density;canvas.height=800*density;
    }
    pen.setTransform(density,0,0,density,0,0);
    pen.translate(350,715-ground*scale);
    pen.scale(scale,scale);
    render(pen,actor,t,null,0);
    const frame=canvas.transferToImageBitmap();
    self.postMessage({id,frame,t,quiet},[frame]);
  }catch(error){self.postMessage({id,error:String(error)})}
};
