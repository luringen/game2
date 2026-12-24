import {makeSea} from "./login-sea.js";

// Keep context creation, shader compilation and texture upload off the input thread.
self.onmessage=({data:{canvas,image}})=>{
  const sea=makeSea(canvas,image);
  image.close();
  if(!sea)throw Error("Login WebGL unavailable");
  canvas.addEventListener("webglcontextlost",()=>self.postMessage(false));
  let next,live=false;
  function tick(now){
    requestAnimationFrame(tick);
    if(now+.5<next)return;
    next=Math.max((next??now)+1000/30,now+1000/60);
    sea.draw(now/1000);
    if(!live){live=true;self.postMessage(true)}
  }
  requestAnimationFrame(tick);
};
