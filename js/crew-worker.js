import {makeCaptain} from "./captains.js";

// Keep WebGL startup and skinning off the menu's input thread. The caller
// requests one frame at a time, so slower GPUs never build up a frame queue.
const canvas=new OffscreenCanvas(1000,800);
const pen=canvas.getContext("2d");
const models=new Map();
const game={previewWorker:true};
let actor,selection;
self.onmessage=async({data:{id,hero,f,t,scale,ground,quiet}})=>{
  try{
    if(selection!==id){actor=f;selection=id}
    if(!models.has(hero))models.set(hero,makeCaptain(hero,game));
    const render=await models.get(hero);
    game.calm=quiet;
    pen.setTransform(scale,0,0,scale,500,715-ground*scale);
    render(pen,actor,t,null,0);
    const frame=canvas.transferToImageBitmap();
    self.postMessage({id,frame,t,quiet},[frame]);
  }catch(error){self.postMessage({id,error:String(error)})}
};
