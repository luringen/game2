import {contactRequest} from "./net.js";
import {showPortPanel} from "./port.js";
import {captainFace} from "./picker.js";

// Registered friends need both captains' consent. Preserve the old private
// bookmarks separately, including guest lists, without sending any requests.
export function socialMenu(game,canvas){
  const el=id=>document.getElementById(id);
  const dialog=el("social"),open=el("friends"),form=el("friend-add"),input=form.querySelector("input");
  const norm=s=>s.trim().toLowerCase();
  let owner,saved=[],links=[],matches=[],offer,signature,visible=false,account,crew=[],timer,next=0;
  let guest=true,changed=()=>{};
  const choosing=()=>!el("picker").hidden&&!el("lobby").classList.contains("hidden");
  const roster=()=>visible?game.fighters:crew;
  const party=(action,id)=>game.net.send({t:"party",action,id});
  const feedback=msg=>el("friend-feedback").textContent=msg;
  const fetchList=()=>{
    next=performance.now()+12000;
    if(!guest)contactRequest("list");
  };
  function save(list){
    saved=list;
    try{localStorage.setItem(owner,JSON.stringify(list));feedback("")}
    catch{feedback("Storage disabled. Bookmarks saved for this session.")}
    render();changed();
  }
  function friends(){
    const list=guest?saved.map(name=>{
      const player=roster().find(p=>norm(p.name)===norm(name));
      return {name,player,status:player?"In lobby":"Offline",key:player?.look.key};
    }):links.filter(f=>f[1]==="friend").map(([name,,status="Offline",key,id])=>{
      const player=visible&&id?game.fighters.find(p=>p.id===id):null;
      return {name,status,key,player};
    });
    return list.sort((a,b)=>Number(b.status!=="Offline")-Number(a.status!=="Offline")||a.name.localeCompare(b.name));
  }
  function request(name){
    if(!name||norm(name)===norm(account))return feedback("Choose another captain.");
    if(guest){
      if(saved.some(n=>norm(n)===norm(name)))return feedback("Already bookmarked.");
      input.value="";save([...saved,name]);return;
    }
    const link=links.find(f=>norm(f[0])===norm(name));
    if(link)return feedback(link[1]==="friend"?"Already friends.":"Request already pending.");
    clearTimeout(timer);
    contactRequest("request",name);
  }
  function row(parent,name,info,actions=[],key){
    const item=document.createElement("div"),title=document.createElement("span");
    if(key){
      const image=new Image();image.src=captainFace(key);image.alt="";item.append(image);
    }
    title.title=title.textContent=name;item.append(title);
    const status=document.createElement("small");status.textContent=info;status.classList.toggle("away",info==="Offline");item.append(status);
    for(const [text,callback] of actions){
      const b=document.createElement("button");
      b.type="button";b.textContent=text;b.onclick=callback;
      b.setAttribute("aria-label",text+" "+name);item.append(b);
    }
    parent.append(item);
  }
  function section(id,heading,count){
    const panel=el(id),title=document.createElement("h3");
    title.textContent=heading;
    if(count!=null){
      const n=document.createElement("b");n.textContent=" · "+count;title.append(n);
    }
    panel.replaceChildren(title);return panel;
  }
  function render(){
    if(!dialog.open)return;
    const me=game.player,group=visible?me.party||[me.id]:[],players=roster();
    const members=section("party-members","Party",group.length+" / 4");
    if(!visible)members.textContent="Enter the lobby to send party invitations.";
    if(offer&&visible){
      const reply=accept=>{party(accept?"accept":"decline",offer.id);offer=null;render()};
      row(members,offer.name,"Invited you",[["Join",()=>reply(true)],["Decline",()=>reply(false)]]);
    }
    for(const id of group){
      const f=players.find(f=>f.id===id);
      row(members,f?.name||"Away",f?f.look.name:"In match",
        id===me.id&&group.length>1?[["Leave",()=>party("leave")]]:[],f?.look.key);
    }
    function invite(f){
      if(!visible||!f||f.isPlayer||f.party?.length||group.length>=4)return [];
      return [["Invite",()=>{party("invite",f.id);feedback("Party invitation requested for "+f.name+".")}]];
    }
    const query=norm(input.value),known=new Set(links.map(f=>norm(f[0])));
    const results=section("friend-search","Search");
    results.hidden=!query||guest;
    if(!results.hidden){
      for(const name of matches||[]){
        const connected=known.has(norm(name));
        row(results,name,connected?"On list":"",connected?[]:[["Add",()=>request(name)]]);
      }
      if(!matches?.length)row(results,matches?"No matching accounts.":"Searching…","");
    }
    const pending=section("friend-requests","Requests");
    for(const [name,state] of links){
      if(state==="friend")continue;
      const incoming=state==="received";
      const actions=[[incoming?"Decline":"Cancel",()=>contactRequest("remove",name)]];
      if(incoming)actions.unshift(["Accept",()=>contactRequest("accept",name)]);
      row(pending,name,incoming?"Incoming":"Sent",actions);
    }
    pending.hidden=pending.childElementCount===1;
    const list=friends(),main=section("friend-list","Friends",list.length);
    if(!list.length){
      const empty=document.createElement("p");
      empty.append(el("manage-mates").firstElementChild.cloneNode(true),guest?"Save names here or sign in for friend requests.":"Add a name or choose a player below.");main.append(empty);
    }
    for(const {name,status,player,key} of list){
      row(main,name,status,[...invite(player),["Remove",()=>guest?save(saved.filter(n=>n!==name)):contactRequest("remove",name)]],key);
    }
    const local=section("friend-bookmarks","Bookmarks");
    if(!guest)for(const name of saved)if(!known.has(norm(name))){
      row(local,name,"",[["Request",()=>request(name)],["Remove",()=>save(saved.filter(n=>n!==name))]]);
    }
    local.hidden=local.childElementCount===1;
    const others=section("other-players","In the lobby");
    for(const f of players){
      if(f.isPlayer||list.some(friend=>friend.player===f||norm(friend.name)===norm(f.name)))continue;
      const extra=known.has(norm(f.name))?[]:[[guest?"Save":"Add",()=>request(f.name)]];
      row(others,f.name,f.look.name,[...extra,...invite(f)],f.look.key);
    }
    if(others.childElementCount===1)row(others,"No other captains here yet.","");
  }
  game.contacts=msg=>{
    if(guest)return;
    if(msg.refresh){next=performance.now()+420;return}
    if(msg.error){matches=[];feedback(msg.error);render();return}
    links=msg.links;
    if(msg.action==="search"&&msg.query===input.value.trim())matches=msg.found;
    if(msg.action==="request"){
      feedback(msg.changed?"Friend request sent.":"Account unavailable or already on your list.");
      if(msg.changed){input.value="";matches=[]}
    }else if(msg.action==="accept"||msg.action==="remove")feedback("");
    render();changed();
  };
  game.partyOffer=msg=>{offer={...msg,expires:performance.now()+30000};signature=null};
  function show(focus=false){
    input.maxLength=guest?32:16;
    input.value="";matches=[];feedback("");showPortPanel(dialog);render();fetchList();
    dialog.querySelector(".contact-lists").scrollTop=0;
    if(focus)input.focus();
  }
  function toggle(){
    if(dialog.open)return dialog.close();
    if(!visible||game.menuOpen||document.querySelector("dialog[open]"))return;
    game.menuOpen=true;game.input.clear();show();
  }
  open.onclick=toggle;
  el("social-close").onclick=()=>dialog.close();
  form.onsubmit=e=>{e.preventDefault();request(input.value.trim())};
  input.oninput=()=>{
    clearTimeout(timer);matches=null;feedback("");render();
    dialog.querySelector(".contact-lists").scrollTop=0;
    if(!guest&&input.value.trim())timer=setTimeout(()=>contactRequest("search",input.value.trim()),220);
  };
  dialog.onclose=()=>{
    clearTimeout(timer);
    game.menuOpen=game.phase==="play"&&(el("port-menu").open||choosing());
    game.input.clear();
    if(!game.menuOpen&&!el("port-menu").open&&!choosing())canvas.focus();
  };
  dialog.onpointerdown=e=>e.stopPropagation();
  return {
    account(name,isGuest,onChange){
      account=name;guest=isGuest;changed=onChange;crew=[];links=[];saved=[];offer=null;
      owner=guest&&/^Guest-[\da-f]{6}$/i.test(name)?"dreadwake-guest-friends":"dreadwake-friends-"+norm(name);
      try{saved=JSON.parse(localStorage.getItem(owner)||"[]").filter(s=>typeof s==="string")}catch{}
      form.querySelector("button").textContent=guest?"Save name":"Add friend";
      input.maxLength=guest?32:16;
      fetchList();
    },
    roster(players){crew=players;if(!visible){render();changed()}},
    friends,show,refresh:fetchList,
    incoming:()=>links.filter(f=>f[1]==="received").length,
    key(event){
      if(event.code==="KeyP"&&visible&&event.target!==input&&!event.ctrlKey&&!event.altKey&&!event.metaKey){
        event.preventDefault();if(!event.repeat)toggle();return true;
      }
      return dialog.open;
    },
    update(hub){
      visible=hub&&!!game.player;
      open.hidden=!visible;
      if(account&&!guest&&performance.now()>next&&(dialog.open||el("port-menu").open))fetchList();
      if(!visible){
        if(dialog.open&&!el("port-menu").open&&!choosing())dialog.close();
        if(game.phaseName!=="hub")offer=null;
        return;
      }
      if(offer&&performance.now()>offer.expires){offer=null;signature=null}
      const title=offer?"P   ·   Invite from "+offer.name:"P   ·   Friends    /    Party "+(game.player.party?.length||1)+"/4";
      if(open.textContent!==title)open.textContent=title;
      open.classList.toggle("invited",!!offer);
      if(!dialog.open)return;
      const state=game.fighters.map(f=>[f.id,f.name,f.party,f.look.key].join(":")).join("|");
      if(state!==signature){signature=state;render()}
    }
  };
}
