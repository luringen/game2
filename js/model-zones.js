// The Windows panel opens the shared world over loopback. Keep the actual
// editing session on the development server, with no account handoff.
const localHost=url=>url.protocol==="http:"&&["127.0.0.1","localhost"].includes(url.hostname);
export function localEditorLink(url){
  return localHost(url)&&url.port==="8736"?"http://127.0.0.1:8734/#model-editor":null;
}
export function editorEntry(url){
  return localHost(url)&&url.port==="8734"&&url.hash==="#model-editor";
}

// The server clips the real collision polygons. Only the drag preview is local.
export function zoneEditor(scene,root,content){
  const g=scene.g,canvas=g.canvas,tools=document.createElement("div");
  tools.className="zone-tools";
  tools.innerHTML=`
    <header>Walkability <output></output></header>
    <div><button data-tool="test">Play</button><button data-tool="block">Block</button><button data-tool="open">Open</button></div>
    <p>Drag on the ground to edit. Right-click to return to Play.</p>
    <div><button data-op="undo">Undo</button><button data-op="redo">Redo</button><button data-op="save">Save</button></div>
    <div role="status"></div>`;
  content.prepend(tools);
  const buttons=tools.querySelectorAll("[data-tool]"),status=tools.querySelector('[role="status"]');
  const op=name=>tools.querySelector('[data-op="'+name+'"]');
  const check=root.querySelector('[name="collisions"]');
  let mode="test",drag=null,busy=false;
  const editor=new AbortController(),opts={signal:editor.signal};
  function choose(tool){
    drag=null;mode=tool;
    for(const btn of buttons)btn.setAttribute("aria-pressed",btn.dataset.tool===tool);
    if(tool!=="test"){
      check.checked=true;scene.collisions=true;scene.chart=null;
      g.input.clear();
    }
    canvas.classList.toggle("editing-zones",tool!=="test");
  }
  function refresh(message){
    const world=g.layout[7],state=world.zoneState;
    if(!state)return;
    const count=world.collision[0].zones.length;
    tools.querySelector("output").value=count+" / 128";
    op("undo").disabled=busy||!count;
    op("redo").disabled=busy||!state.redo;
    op("save").disabled=busy||!state.dirty;
    status.textContent=message||(state.dirty?"Live · unsaved changes":"Saved map");
  }
  function send(action,zone){
    if(busy)return;
    busy=true;refresh("Updating…");
    g.net.send({t:"model_zone",action,zone,version:g.layout[7].zoneState.version});
  }
  for(const btn of buttons)btn.onclick=()=>choose(btn.dataset.tool);
  for(const btn of tools.querySelectorAll("[data-op]"))btn.onclick=()=>send(btn.dataset.op);
  check.addEventListener("change",()=>{if(!check.checked)choose("test")});
  root.addEventListener("toggle",()=>{if(!root.open)choose("test")});
  function point(e){
    const x=e.clientX,y=e.clientY;
    if(!scene.overview)return g.screenToWorld(x,y);
    const {w,h,width,height,left,top}=scene.overviewFrame;
    const u=left+((x-g.cssW/2)/w+.5)*width;
    const v=top+((y-g.cssH/2)/h+.5)*height;
    return {x:u,y:scene.aim(u,v)};
  }
  function down(e){
    if(mode==="test"||!root.open||root.hidden||e.target!==canvas)return false;
    e.preventDefault();e.stopImmediatePropagation();
    if(e.button!==0)choose("test");
    else if(!busy&&(!scene.overview||scene.overviewFrame)){
      const start=point(e);
      drag={id:e.pointerId,start,end:start,view:scene.overview?null:g.view()};
      canvas.setPointerCapture(e.pointerId);
    }
    return true;
  }
  canvas.addEventListener("pointermove",e=>{
    if(drag?.id===e.pointerId)drag.end=point(e);
  },opts);
  canvas.addEventListener("pointerup",e=>{
    if(drag?.id!==e.pointerId)return;
    const a=drag.start,b=point(e);
    drag=null;
    const coords=[Math.min(a.x,b.x),Math.min(a.y,b.y),Math.max(a.x,b.x),Math.max(a.y,b.y)];
    send("draw",[mode,...coords.map(n=>Math.round(n*10000/g.layout[2]))]);
  },opts);
  canvas.addEventListener("lostpointercapture",()=>{drag=null},opts);
  window.addEventListener("blur",()=>{drag=null},opts);
  function preview(c){
    if(!drag)return;
    const a=drag.start,b=drag.end;
    const corners=[[a.x,a.y],[b.x,a.y],[b.x,b.y],[a.x,b.y]];
    const color=mode==="block"?"#ff405e":"#28f6be";
    c.save();c.beginPath();
    for(const [x,y] of corners)c.lineTo(x,y-scene.height(x,y));
    c.closePath();c.fillStyle=color+"55";c.fill();
    c.lineWidth=3;c.strokeStyle=color;c.stroke();c.restore();
  }
  choose("test");refresh();
  return {down,preview,get view(){return drag?.view},
    update(message){busy=false;drag=null;refresh(message)},
    dispose(){editor.abort();canvas.classList.remove("editing-zones")}};
}
