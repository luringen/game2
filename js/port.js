import {watchBriefing} from "./net.js";
import {rankOf,ranks} from "./ranks.js";
import {captainFace} from "./picker.js";
import {mappedLabel} from "./controls.js";

const el=id=>document.getElementById(id);
const symbols={
  trophy:"M6 3H18V8C18 17 6 17 6 8ZM6 5H2Q2 12 7 12M18 5H22Q22 12 17 12M12 15V19L7 21H17L12 19",
  anchor:"M14.4 4.5a2.4 2.4 0 1 1-4.8 0 2.4 2.4 0 1 1 4.8 0M12 7V22M5 10H19M2 14Q3 19 12 22Q21 19 22 14L18 17M2 14L6 17",
  search:"M16 10a6 6 0 1 1-12 0 6 6 0 0 1 12 0M14 14L21 21",
  exit:"M9 4H21V20H9M14 12H2L6 8M2 12L6 16",
  add:"M16 21v-2a7 5 0 0 0-14 0v2M12 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0M19 7v7m-3.5-3.5h7",
  crew:"M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0M5 21v-2c0-7 14-7 14 0v2ZM5 5a4 4 0 0 0 0 7m14-7a4 4 0 0 1 0 7M1 20v-3q0-2 3-3m19 6v-3q0-2-3-3",
  power:"M12 2v10M6 5a9 9 0 1 0 12 0",
  gear:"m10 2-.6 2.4-2 .9-2.2-1.2-2 2.4L4.4 9l-.6 1.4L1.7 11v3l2.5.6.7 1.8-1 2.1 2 2 2.4-1.2 1.7.7.7 2h3l.7-2 1.9-.9 2.1 1.1 2-2.1-1.2-2.2.7-1.8 2.4-.7v-3L20 10l-.9-2.1 1.1-2.1-2.3-2-2 1.3-1.9-.7L13.5 2ZM16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0",
  scroll:"M6 18V5q0-3 3-3h11q3 0 2 5h-5V5q0-3 3-3m-3 5v12q0 3-3 3H4q-3 0-2-5h10q-1 5 2 5M9 8h5m-5 4h5",
  target:"M20 12a8 8 0 1 1-16 0 8 8 0 0 1 16 0M12 1v6m0 10v6M1 12h6m10 0h6M12 12h.1",
  pad:"M7 6H17Q21 6 22 17T16 15H8Q0 24 2 15T7 6ZM6 10v4m-2-2h4m8 0h.1M19 10h.1",
  video:"M2 4H22V18H2ZM12 18v3m-4 0h8",
  sound:"M3 9h5l5-5v16l-5-5H3zM16 8q4 4 0 8m3-11q7 7 0 14",
  access:"M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M7 9l5 1 5-1m-5 1v3l-3 5m3-5 3 5M12 6v.5",
  helm:"M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M12 1v22M1 12h22M4 4l16 16M4 20 20 4"
};

export async function preparePort(game,saloon){
  const root=el("boarding"),status=root.querySelector("output");
  const art=["corsair.webp","tempest-deck.webp","bullseye.webp","muster.png","tide-gate.png"]
    .map(file=>{const image=new Image();image.src="img/entry/"+file;return image.decode().catch(()=>{})});
  let done=0,failed=false;
  const tasks=[...art,saloon,game.prepareWorld().then(ok=>{if(!ok)throw Error("WebGL2 unavailable")})];
  try{
    await Promise.all(tasks.map(async task=>{
      await task;
      if(failed)return;
      const percent=Math.round(++done/tasks.length*100);
      root.querySelector("i").style.width=percent+"%";
      status.textContent="Preparing the lobby  ·  "+percent+"%";
    }));
    root.hidden=true;
  }catch(e){
    failed=true;
    console.warn(e);
    status.textContent="Lobby unavailable. Check WebGL2 and your connection.";
    const button=root.querySelector("button");
    button.hidden=false;button.onclick=()=>location.reload();
  }
}

export function portMenu(game,social,options){
  const root=el("port-menu"),key=el("port-key"),enter=el("board-ship");
  let guest,name,live=false,refresh,lastRecords,timer,lastList;
  for(const node of document.querySelectorAll(".wordmark")){
    node.innerHTML='<svg aria-hidden="true" viewBox="0 0 80 86" fill="currentColor"><path fill-rule="evenodd" d="M40 1L53 20Q67 27 59 43L53 48L52 55L47 53L46 66L42 57L40 82L37 57L34 66L33 53L28 55L27 48L21 43Q13 27 27 20ZM22 32Q28 52 38 38ZM58 32Q52 52 42 38ZM40 43L36 51H44Z"/><path d="M2 45L17 39L23 45L18 49ZM78 45L63 39L57 45L62 49ZM20 50L26 53L30 71ZM60 50L54 53L50 71ZM14 38Q12 27 25 15L17 35ZM66 38Q68 27 55 15L63 35Z"/></svg>Dreadwake';
  }
  for(const group of document.querySelectorAll(".quick-actions")){
    group.querySelector("[data-icon=crew]").onclick=()=>social.show();
    group.querySelector("[data-icon=gear]").onclick=()=>options.settings();
    group.querySelector("[data-icon=power]").onclick=()=>el("exit-game").showModal();
  }
  const motion=matchMedia("(prefers-reduced-motion: reduce)");
  for(const panel of [root,el("picker")]){
    const scene=panel.querySelector(".ocean-scene");
    panel.addEventListener("pointermove",e=>{
      if(e.pointerType!=="mouse"||game.calm||motion.matches||panel.classList.contains("live"))return;
      scene.style.translate=(.5-e.clientX/innerWidth)*1.25+"% "+(.5-e.clientY/innerHeight)*1.25+"%";
    },{passive:true});
  }
  for(const node of document.querySelectorAll("[data-icon]")){
    const svg=document.createElementNS("http://www.w3.org/2000/svg","svg");
    svg.setAttribute("viewBox","0 0 24 24");svg.setAttribute("aria-hidden","true");
    const path=document.createElementNS(svg.namespaceURI,"path");
    path.setAttribute("d",symbols[node.dataset.icon]);svg.append(path);node.prepend(svg);
  }
  function update(data){
    if(data?.rows||data?.error)lastRecords=data;
    const profile=data?.personal?.[0];
    const rating=guest?null:profile?.[5]??(live?game.player?.rating:null);
    const rank=rating==null?null:rankOf(rating);
    root.dataset.tier=rank?ranks.indexOf(rank):"none";
    for(const node of root.querySelectorAll(".standing strong"))node.textContent=rank?.[0]??(guest?"Unranked":"—");
    el("skill-rating").textContent=rank?rating+" SR":"Rank";
    const games=profile?.[1],wins=profile?.[2];
    // Career levels are a view over persistent results. Never award match XP here.
    const xp=games*100+wins*50;
    el("level-name").textContent=guest?"Guest":profile?"Level "+(1+Math.floor(xp/500)):"Level —";
    el("level-xp").textContent=guest?"Sign in to save progress":profile?(xp%500)+" / 500 XP":data?.error??"Loading records…";
    el("level-name").title="100 XP per ranked match · 50 bonus XP per win";
    root.querySelector(".tide-track i").style.width=(profile?xp%500/5:0)+"%";
    const total=el("win-loss");
    total.textContent=guest?"Guest":profile?"":"—";
    if(profile){
      const w=document.createElement("b"),l=document.createElement("b");
      w.textContent=wins+"W";l.textContent=games-wins+"L";total.append(w," – ",l);
    }
  }
  function friends(){
    const node=el("shipmates"),list=social.friends();
    const incoming=social.incoming();
    const signature=JSON.stringify([incoming,...list.map(f=>[f.name,f.key,f.status,f.player?.party?.length])]);
    if(signature===lastList)return;
    lastList=signature;
    el("mate-count").textContent="· "+list.length;
    for(const node of document.querySelectorAll(".quick-actions [data-icon=crew],#manage-mates")){
      node.classList.toggle("notice",incoming>0);
      node.title=incoming?incoming+" incoming friend requests":"Friends and party";
    }
    node.replaceChildren();
    if(!list.length){
      const b=document.createElement("button");
      b.className="empty-crew";b.dataset.icon="crew";b.append(el("manage-mates").firstElementChild.cloneNode(true),incoming?incoming+" friend request"+(incoming>1?"s":""):guest?"Save a captain on this device":"Find your crew");b.onclick=()=>social.show(true);node.append(b);
      return;
    }
    for(const {name,player,status,key} of list){
      const row=document.createElement("button"),label=document.createElement("span"),tag=document.createElement("small");
      row.className="mate";row.onclick=()=>social.show();
      if(key){
        const face=new Image();face.src=captainFace(key);face.alt="";row.append(face);
      }else{
        const initial=document.createElement("i");initial.textContent=name.slice(0,1).toUpperCase();row.append(initial);
      }
      label.textContent=name;tag.textContent=status;
      row.classList.toggle("online",status!=="Offline");
      label.append(tag);row.append(label);
      if(live&&player&&!player.party?.length){
        const invite=document.createElement("b");invite.textContent="+";row.append(invite);
        row.title="Invite "+name;
        row.onclick=()=>{game.net.send({t:"party",action:"invite",id:player.id});invite.textContent="✓";row.disabled=true};
      }
      node.append(row);
    }
  }
  function show(inLobby){
    live=inLobby;lastList=null;
    root.classList.toggle("live",live);
    el("switch-hero").hidden=!live;
    enter.textContent=live?"Resume lobby":"Enter lobby";
    const heading=root.querySelector("h1");
    heading.title=heading.textContent=name;
    root.classList.toggle("guest",guest);
    if(live)social.refresh();
    if(live){
      game.input.clear();game.menuOpen=true;game.canvas.inert=true;
      if(!guest)game.net.send({t:"stats"});
    }else refresh();
    friends();
    root.showModal();enter.focus({preventScroll:true});
    clearInterval(timer);
    timer=setInterval(()=>{if(live)friends();else refresh()},live?1000:15000);
  }
  function hide(){
    clearInterval(timer);
    root.close();
    game.menuOpen=false;game.input.clear();
    if(live){
      game.canvas.inert=false;game.canvas.focus();
    }
  }
  root.oncancel=e=>{e.preventDefault();if(live)hide()};
  root.onpointerdown=e=>e.stopPropagation();
  key.onclick=()=>show(true);
  enter.onclick=()=>{hide();if(!live)options.pick()};
  el("switch-hero").onclick=()=>{hide();el("outfit").click()};
  el("career").onclick=()=>options.records();
  el("show-crew").onclick=el("manage-mates").onclick=()=>social.show();
  el("add-mate").onclick=()=>social.show(true);
  el("port-options").onclick=()=>options.settings();
  el("port-quit").onclick=()=>el("exit-game").showModal();
  el("sign-out").onclick=()=>{hide();options.signOut(live)};
  el("social").addEventListener("close",()=>{if(root.open)friends()});
  return {
    login(label,isGuest){
      guest=isGuest;name=label;lastRecords=null;
      social.account(name,guest,friends);
      refresh=watchBriefing(({crew,records})=>{
        social.roster(crew.map(([name,key])=>({name,look:options.looks[key]??options.looks.jarl})));
        if(records){update(records);options.update(records)}
        if(root.open)friends();
      },()=>{clearInterval(timer);options.lost()},game.contacts);
      update();show(false);
    },
    back:()=>show(false),
    records(){if(lastRecords)options.update(lastRecords);refresh(true)},
    open:()=>root.open,
    live:()=>root.open&&live,
    update,
    frame(enabled){
      key.hidden=!enabled||game.menuOpen||game.consoleOpen;
      if(!enabled&&root.open&&live){
        for(const d of document.querySelectorAll("#preferences[open],#records[open],#social[open],#exit-game[open]"))d.close();
        hide();
      }
      if(!key.hidden){
        const text="☰　Menu · "+mappedLabel(game.player?.look.key,"Escape");
        if(key.textContent!==text)key.textContent=text;
      }
    }
  };
}
