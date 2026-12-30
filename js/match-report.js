import {portraitArt} from "./hud.js";
import {LOOKS} from "./draw.js";
import {rankLabel,rankScore} from "./ranks.js";

const fmt=n=>Math.round(n??0).toLocaleString("en-US");
const clock=n=>[Math.floor(n/60),n%60].map(v=>String(v).padStart(2,"0")).join(":");
const ord=n=>n+(["","ST","ND","RD"][n]||"TH");
const node=(tag,cls="",...children)=>{
  const el=document.createElement(tag);
  el.className=cls;
  el.append(...children);
  return el;
};
const box=(cls,...children)=>node("div",cls,...children);
const span=(cls,...children)=>node("span",cls,...children);

// Decorative regions of the reference atlas only. Player data is never
// rasterized with the artwork or interpreted as markup.
const regions={
  crown:[697,82,49,38],gold:[1200,566,33,31],kill:[1200,602,33,31],
  death:[1200,637,34,32],hit:[1199,673,35,32],shield:[1200,708,34,32],
  person:[1188,450,28,28],assist:[904,201,37,23],axes:[1184,136,30,30],
  support:[911,790,54,38],damage:[230,787,47,42]
};
function icon(key){
  const [x,y,w,h]=regions[key];
  const el=span("emblem "+key);
  el.style.backgroundSize=1672/w*100+"% "+941/h*100+"%";
  el.style.backgroundPosition=x/(1672-w)*100+"% "+y/(941-h)*100+"%";
  el.setAttribute("aria-hidden","true");
  return el;
}

function portrait(row){
  const look=LOOKS[row.look],frame=span("portrait");
  if(!look)return frame;
  const canvas=node("canvas");
  canvas.width=canvas.height=128;
  const art=portraitArt({look,skin:row.skin});
  const size=Math.min(art.width,art.height);
  if(size)canvas.getContext("2d").drawImage(art,(art.width-size)/2,0,size,size,0,0,128,128);
  frame.title=look.name;frame.append(canvas);
  return frame;
}
function name(row,me,small=false){
  const value=small?row.name.replace(/ \[BOT\]$/,""):row.name;
  const text=span("player-name",value);
  text.title=row.name;
  return box("pirate",portrait(row),text,...(me===row?[span("you","(YOU)")]:[]));
}
function section(title,symbol,content){
  return node("section","trim",node("h2","",icon(symbol),title),content);
}
function standings(rows,me,won,draw,trial){
  const place=rows.indexOf(me)+1;
  const verdict=draw?"DRAW":won?"YOU WON":"YOU LOST";
  const stat=trial?fmt(me.frags)+" KILLS":fmt(me.objective)+" GOLD SECURED";
  const banner=box("placement trim",icon(won?"crown":"axes"),ord(place)+" PLACE — "+verdict+" — "+stat);
  const fields=[["gold",trial?"TAKEN":"GOLD",trial?"damageTaken":"objective"],
    ["kill","K","frags"],["death","D","deaths"],["assist","A","assists"],["hit","DAMAGE","damage"]];
  if(trial)fields[0][0]="shield";
  const header=box("standing columns","#",span("who","Player"),
    ...fields.map(([key,label])=>span("stat",icon(key),label)));
  const table=box("standings trim",header);
  for(const [i,row] of rows.entries()){
    const entry=box("standing entry "+(i===0&&!draw?"first":row===me?"mine":""),
      span("place p"+(i+1),String(i+1)),name(row,me),
      ...fields.map(([,label,key])=>span("value "+key,fmt(row[key]))));
    entry.style.setProperty("--i",i);
    table.append(entry);
  }
  return box("leaders",banner,table);
}

function killMatrix(rows,me){
  const names=rows.map(r=>node("th","",name(r,null,true)));
  const legend=node("th","legend",span("","Victim →"),span("","Killer ↓"));
  const body=node("tbody","",...rows.map(row=>{
    const cells=rows.map(target=>row===target?node("td","same","—"):
      node("td","",fmt(row.killsByVictim?.[target.id])));
    return node("tr",row===me?"local-row":"",node("th","",name(row,me)),...cells);
  }));
  const table=node("table","",node("thead","",node("tr","",legend,...names)),body);
  const head=node("h2","matrix-heading","Kill Matrix",span("","Kills between players (killer → victim)"));
  return node("section","trim matrix",head,table);
}

function recent(rows,feed){
  const list=box("recent");
  const pirate=id=>name(rows.find(r=>r.id===id)??{name:"Departed"});
  if(!feed?.length)list.append(box("empty-feed","No pirate kills this match"));
  for(const [at,killer,victim] of feed??[]){
    list.append(box("duel",span("timestamp",clock(at)),pirate(killer),icon("axes"),pirate(victim)));
  }
  return section("Kill Feed","axes",list);
}
function personal(me,trial){
  const stats=[["gold","Gold collected","objective"],["kill","Kills","frags"],["death","Deaths","deaths"],
    ["hit","Damage dealt","damage"],["shield","Damage taken","damageTaken"]];
  if(trial)stats[0]=["assist","Assists","assists"];
  return section("Your Match","person",box("personal",name(me,me),...stats.map(([image,label,key])=>
    box("line",icon(image),span("",label),node("strong","",fmt(me[key]))))));
}
function award(rows,field,title,image){
  const max=Math.max(...rows.map(p=>p[field]));
  const names=rows.filter(p=>p[field]===max).map(p=>p.name);
  const label=max?names.map(n=>names.length>1?n.replace(/ \[BOT\]$/,""):n).join(" & "):"—";
  const winners=span("player-name",label);
  winners.title=label;
  return box("award",icon(image),node("strong","",title),winners,max?span("amount","("+fmt(max)+" "+field+")"):"");
}

export function matchReport(root,v,id,guest){
  const {rows,mode,winners,draw,killFeed,ranked}=v.result;
  const won=winners.includes(id),me=rows.find(p=>p.id===id)??rows[0],trial=mode==="trial";
  const verdict=draw?"Draw":won?"Victory":"Defeat";
  const header=node("header","report-banner",node("h1","",icon(won?"crown":"axes"),verdict));
  const board=box("ledger",standings(rows,me,won,draw,trial),killMatrix(rows,me),
    recent(rows,killFeed),personal(me,trial));
  const awards=box("laurels",award(rows,"damage","Damage MVP","damage"),award(rows,"assists","Support MVP","support"));
  const sheet=box("sheet "+verdict.toLowerCase(),header,board,awards);
  if(ranked&&!guest){
    const rank=node("output","rating");
    const rating=v.rating;
    rank.textContent=!rating?"Saving SR…":rating.total==null?"Could not save SR":
      rankLabel(rating.total)+" · "+rankScore(rating.total)+" SR  ("+
      (rating.placement?"Placed":(rating.points>0?"+":"")+rating.points)+")";
    sheet.append(rank);
  }
  root.replaceChildren(sheet);
}
