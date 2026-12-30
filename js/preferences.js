import {assign,binding,controlPrefs,keyName,resetRow,resetScope,rows,saveControls,standardSight} from "./controls.js";
import {compassSight} from "./draw.js";
import {sfx} from "./audio.js";

const el=id=>document.getElementById(id);
export const mouseCode=button=>["Mouse1","Mouse3","Mouse2","Mouse4","Mouse5"][button];
function audio({mix,music,theme}){
  sfx.gameVolume=mix/100;
  if(sfx.master)sfx.master.gain.value=.55*sfx.gameVolume;
  sfx.tap.volume=.43*sfx.gameVolume;
  sfx.musicMuteOverride=theme==="Default"?null:theme==="Off";
  sfx.setMusicVolume(music/100);
  if(sfx.musicMuted)sfx.music.pause();
  else sfx.startMusic();
}

export function preferencesFor(game,panel,choices,onApply){
  const scope=el("binding-scope"),list=el("bind-list"),notice=el("bind-status");
  const tabs=[...panel.querySelectorAll("[data-page]")];
  const fields=[...panel.querySelectorAll("[data-camera],#quality,#calm,#show-fps,#blood-intensity")];
  const scale=panel.querySelector('[data-camera="scale"]');
  function previewScale(value){
    game.uiScalePreview=value;
    document.documentElement.style.setProperty("--ui-scale",game.uiScale);
  }
  previewScale(null);
  const read=input=>input.type==="checkbox"?input.checked:input.value;
  const write=(input,value)=>{if(input.type==="checkbox")input.checked=value;else input.value=value};
  const get=id=>el(id).value;
  const set=(id,value)=>write(el(id),value);
  let page="bindings",draft,pending,old;
  for(const button of choices)scope.add(new Option(button.querySelector("span").textContent,button.dataset.pirate));
  game.calm=el("calm").checked=controlPrefs.calm;
  audio(controlPrefs.sound);
  function paintKeys(){
    const keys=binding(draft.keys,scope.value);
    el("scope-state").textContent=scope.value==="all"?"Default controls":draft.keys[scope.value]?"Hero override":"Using defaults";
    for(const b of list.querySelectorAll("[data-action]")){
      const active=b.dataset.action===pending;
      b.classList.toggle("listening",active);
      b.textContent=active?"…":keyName(keys[b.dataset.action],b.parentElement.childElementCount===1);
    }
  }
  function listen(action,msg=""){
    pending=action;notice.textContent=msg;paintKeys();
  }
  for(const [name,...ids] of rows){
    const row=document.createElement("div"),group=document.createElement("div");
    row.append(name,group);
    ids.forEach((action,i)=>{
      const b=document.createElement("button");
      b.dataset.action=action;
      b.setAttribute("aria-label",name+(ids.length>1?" "+["up","left","down","right"][i]:""));
      b.onclick=()=>listen(action,"Press a key or mouse button · Esc cancels");
      group.append(b);
    });
    const undo=document.createElement("button");
    undo.textContent="↺";undo.title="Reset "+name.toLowerCase();
    undo.setAttribute("aria-label",undo.title);
    undo.onclick=()=>{resetRow(draft.keys,scope.value,ids);listen(null)};
    row.append(undo);list.append(row);
  }
  scope.onchange=()=>listen(null);
  function record(event){
    if(!pending||!panel.open)return;
    event.preventDefault();event.stopImmediatePropagation();
    if(event.repeat)return;
    if(event.code==="Escape"){listen(null);return}
    const code=event.type==="keydown"?event.code:mouseCode(event.button);
    const other=assign(draft.keys,scope.value,pending,code);
    if(other===false){notice.textContent="Key unavailable. Choose a free letter, arrow, Shift, Space or mouse button.";return}
    const label=rows.find(row=>row.includes(other))?.[0];
    listen(null,other?"Key conflict · Swapped with "+label+".":"");
  }
  window.addEventListener("keydown",record,true);
  panel.addEventListener("pointerdown",e=>{
    if(!pending)return;
    // Suppress the synthetic click following a mouse binding.
    const block=ev=>{ev.preventDefault();ev.stopImmediatePropagation()};
    panel.addEventListener("click",block,{once:true,capture:true});
    window.addEventListener("pointerup",()=>setTimeout(()=>panel.removeEventListener("click",block,true),0),{once:true});
    record(e);
  },true);
  panel.oncontextmenu=e=>e.preventDefault();
  function preview(){
    previewScale(scale.valueAsNumber);
    const sight=draft.sight;
    for(const k of Object.keys(standardSight)){
      const field=el("aim-"+k);
      sight[k]=field.type==="range"?field.valueAsNumber:read(field);
    }
    el("aim-dot").disabled=sight.shape==="Dot";
    for(const range of panel.querySelectorAll("input[type=range]")){
      const unit=range.id==="aim-size"?"":range.dataset.camera==="smoothing"?" ms":"%";
      range.nextElementSibling.textContent=range.value+unit;
      const low=Number(range.min),high=Number(range.max||100);
      range.style.setProperty("--amount",100*(range.valueAsNumber-low)/(high-low)+"%");
    }
    const c=el("aim-preview").getContext("2d");
    c.clearRect(0,0,160,160);
    c.save();c.scale(2,2);
    compassSight(c,{x:40,y:40},false,false,false,sight);
    c.restore();
  }
  function display(){
    for(const [k,v] of Object.entries(draft.sight))set("aim-"+k,v);
    set("theme",draft.sound.theme);set("game-level",draft.sound.mix);set("music-level",draft.sound.music);
    listen(null);preview();
  }
  function tab(name){
    page=name;
    for(const b of tabs){
      const active=b.dataset.page===name;
      b.setAttribute("aria-pressed",active);
      el(b.dataset.page).hidden=!active;
    }
    panel.querySelector("main").scrollTop=0;
    listen(null);
  }
  tabs.forEach(b=>b.onclick=()=>tab(b.dataset.page));
  // Existing graphics and camera handlers persist on input. Hold their events
  // until Apply, so Back and Escape can discard the entire draft.
  for(const type of ["input","change"])panel.addEventListener(type,e=>{
    if(!draft)return;
    if(fields.includes(e.target))e.stopPropagation();
    preview();
    draft.sound={mix:+get("game-level"),music:+get("music-level"),theme:get("theme")};
  },true);
  el("reset-page").onclick=()=>{
    if(page==="bindings")resetScope(draft.keys,scope.value);
    if(page==="aim")draft.sight={...standardSight};
    if(page==="volume")draft.sound={mix:100,music:40,theme:"Default"};
    if(page==="general"){
      const defaults={mode:"adaptive",sensitivity:100,smoothing:150,scale:100,shake:100};
      for(const field of fields)if(field.dataset.camera)field.value=defaults[field.dataset.camera];
    }
    if(page==="video"){set("quality","Default");set("show-fps",false)}
    if(page==="access"){set("calm",false);set("blood-intensity","Medium")}
    display();
  };
  el("apply-page").onclick=()=>{
    const changed=fields.map(read);
    game.calm=draft.calm=el("calm").checked;
    audio(draft.sound);
    const stored=saveControls(draft);
    draft=null;
    // Camera inputs refresh their siblings, so restore each pending value.
    fields.forEach((field,i)=>{
      write(field,changed[i]);
      if(old[i]!==changed[i])field.dispatchEvent(new Event(field.dataset.camera?"input":"change"));
    });
    game.input.clear();onApply();
    if(!stored)console.warn("Settings applied for this session only.");
    panel.close();
  };
  panel.addEventListener("close",()=>{
    if(draft)fields.forEach((field,i)=>write(field,old[i]));
    previewScale(null);
    pending=draft=null;
  });
  return (selectedPage="bindings")=>{
    draft=structuredClone(controlPrefs);
    old=fields.map(read);
    draft.sound.music=Math.round(sfx.musicVolume*100);
    draft.sound.theme=sfx.musicMuteOverride==null?"Default":sfx.musicMuted?"Off":"On";
    scope.value="all";display();tab(selectedPage);
    panel.showModal();
  };
}
