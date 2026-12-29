// Bind physical inputs at the browser boundary. Simulation, touch controls and
// the wire protocol always see the same logical actions.
export const rows=[
  ["Move","KeyW","KeyA","KeyS","KeyD"],["Primary attack","Mouse1"],
  ["Secondary attack","Mouse2"],["Ability 1","KeyQ"],["Ability 2 / Use","KeyE"],
  ["Ultimate","KeyR"],["Movement","ShiftLeft"],["Dash","Space"],["Interact","KeyF"],
  ["Map","KeyM"],["Menu","Escape"]
];
const actions=rows.flatMap(row=>row.slice(1));
const defaults=Object.fromEntries(actions.map(k=>[k,k]));
const allowed=code=>/^(Key[ABDEFGHIJMNOQRSTUWY]|Mouse[1-5]|Space|ShiftLeft|Arrow(Left|Right|Up|Down)|Escape)$/.test(code);
export const normalize=code=>code==="ShiftRight"?"ShiftLeft":code;
export function keyName(code,long=false){
  return code.replace(/^Key/,"").replace(/^Mouse/,long?"Mouse ":"M").replace("ShiftLeft","Shift").replace("Escape","Esc").replace("Arrow","").toUpperCase();
}
export const standardSight={size:12,opacity:100,color:"#71ffed",shape:"Compass",dot:true,edge:true};
const storage="dreadwake.controls.1";
function load(){
  const cfg={keys:{all:{...defaults}},sight:{...standardSight},sound:{mix:100,music:40,theme:"Default"},calm:false};
  try{
    const saved=JSON.parse(localStorage.getItem(storage));
    if(!saved)return cfg;
    for(const [id,map] of Object.entries(saved.keys)){
      if(!/^[a-z]+$/.test(id)||id==="constructor")continue;
      const codes=actions.map(k=>map[k]);
      if(new Set(codes).size===actions.length&&codes.every(k=>typeof k==="string"&&allowed(k))&&
        actions.every(k=>map[k]!=="Escape"||k==="Escape"))cfg.keys[id]=Object.fromEntries(actions.map(k=>[k,map[k]]));
    }
    const s=saved.sight;
    if(/^#[a-f0-9]{6}$/i.test(s.color)&&s.size>=6&&s.size<=30&&s.opacity>=15&&s.opacity<=100&&
      ["Circle","Compass","Dot"].includes(s.shape))cfg.sight={...standardSight,...s};
    if(saved.sound.mix>=0&&saved.sound.mix<=100&&saved.sound.music>=0&&saved.sound.music<=100&&
       ["Default","Off","On"].includes(saved.sound.theme))cfg.sound=saved.sound;
    cfg.calm=saved.calm===true;
  }catch{}
  return cfg;
}
export const controlPrefs=load();
export function binding(map,scope){
  return map[scope]??map.all;
}
export function assign(map,scope,action,code){
  code=normalize(code);
  if(!actions.includes(action)||!allowed(code)||code==="Escape"&&action!=="Escape")return false;
  const keys={...binding(map,scope)};
  const other=actions.find(a=>keys[a]===code);
  if(other===action)return "";
  // Escape must remain available for closing dialogs, even after a swap.
  if(other&&keys[action]==="Escape")return false;
  if(other)keys[other]=keys[action];
  keys[action]=code;
  map[scope]=keys;
  return other||"";
}
export function resetRow(map,scope,ids){
  const source=scope==="all"?defaults:map.all;
  for(const action of ids)assign(map,scope,action,source[action]);
}
export function resetScope(map,scope){
  if(scope==="all")map.all={...defaults};
  else delete map[scope];
}
export function resolveKey(hero,physical){
  const map=binding(controlPrefs.keys,hero);
  const code=normalize(physical);
  if(code==="Escape")return code;
  return actions.find(k=>map[k]===code)??(actions.includes(code)?null:code);
}
export function mappedLabel(hero,action,fallback){
  const code=binding(controlPrefs.keys,hero)[action];
  return code?keyName(code):fallback;
}
export function shotLabel(hero){
  return mappedLabel(hero,"Mouse1")+"/"+mappedLabel(hero,"Mouse2");
}
export function saveControls(data){
  Object.assign(controlPrefs,data);
  try{localStorage.setItem(storage,JSON.stringify(controlPrefs));return true}catch{return false}
}
