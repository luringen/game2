// Friends are private bookmarks, scoped to this captain on this device.
// Invitations and party membership come from the live lobby.
export function socialMenu(game,canvas){
  const el=id=>document.getElementById(id);
  const dialog=el("social"),open=el("friends"),form=el("friend-add"),input=form.querySelector("input");
  let owner,contacts=[],offer,signature,visible=false,account,crew=[];
  const meNow=()=>visible?game.player:account;
  const roster=()=>visible?game.fighters:crew;
  const norm=s=>s.trim().toLowerCase();
  const send=(action,id)=>game.net.send({t:"party",action,id});
  const feedback=msg=>el("friend-feedback").textContent=msg;
  function save(list){
    contacts=list;
    try{localStorage.setItem(owner,JSON.stringify(list));feedback("")}
    catch{feedback("Storage disabled. Friends saved for this session.")}
    render();
  }
  function add(name){
    if(!name.trim()||norm(name)===norm(meNow().name))return feedback("Choose another captain.");
    if(contacts.some(s=>norm(s)===norm(name)))return feedback("Already on your list.");
    input.value="";
    save([...contacts,name.trim()]);
  }
  function row(parent,name,info,actions=[]){
    const item=document.createElement("div"),title=document.createElement("span");
    title.textContent=name;item.append(title);
    const status=document.createElement("small");status.textContent=info;item.append(status);
    for(const [text,callback] of actions){
      const button=document.createElement("button");
      button.type="button";button.textContent=text;button.onclick=callback;
      item.append(button);
    }
    parent.append(item);
  }
  function section(id,heading){
    const panel=el(id),title=document.createElement("h3");
    title.textContent=heading;panel.replaceChildren(title);return panel;
  }
  function render(){
    const me=meNow(),party=visible?me.party||[me.id]:[],all=roster();
    const mates=section("party-members","Party   ·   "+party.length+" / 4");
    if(!visible)mates.textContent="Enter the lobby to send party invitations.";
    if(offer){
      const reply=accept=>{send(accept?"accept":"decline",offer.id);offer=null;render()};
      row(mates,offer.name,"Invited you",[["Join",()=>reply(true)],["Decline",()=>reply(false)]]);
    }
    for(const id of party){
      const f=all.find(f=>f.id===id);
      row(mates,f?.name||"Away",f?f.hp+" / "+(f.hero?.cap||100)+" HP":"In match",
        id===me.id&&party.length>1?[["Leave",()=>send("leave")]]:[]);
    }
    function invite(f){
      if(!visible||!f||f.party?.length||party.length>=4)return [];
      return [["Invite",()=>{send("invite",f.id);feedback("Party invitation requested for "+f.name+".")}]];
    }
    const saved=section("friend-list","Friends   ·   "+contacts.length);
    if(!contacts.length)row(saved,"Add a name or choose a player below.","");
    for(const name of contacts){
      const f=all.find(p=>norm(p.name)===norm(name));
      row(saved,name,f?"In lobby":"Away",[...invite(f),["Remove",()=>save(contacts.filter(n=>n!==name))]]);
    }
    const others=section("other-players","In the lobby");
    for(const f of all){
      if(f.isPlayer||contacts.some(n=>norm(n)===norm(f.name)))continue;
      row(others,f.name,f.look.name,[["Add",()=>add(f.name)],...invite(f)]);
    }
    if(others.childElementCount===1)row(others,"No other captains here yet.","");
  }
  game.partyOffer=msg=>{offer={...msg,expires:performance.now()+30000};signature=null};
  function toggle(){
    if(dialog.open)return dialog.close();
    if(!visible||game.menuOpen||document.querySelector("dialog[open]"))return;
    game.menuOpen=true;game.input.clear();feedback("");render();dialog.showModal();
  }
  open.onclick=toggle;
  el("social-close").onclick=()=>dialog.close();
  form.onsubmit=e=>{e.preventDefault();add(input.value)};
  dialog.onclose=()=>{
    game.menuOpen=game.phase==="play"&&el("port-menu").open;
    game.input.clear();
    if(!game.menuOpen&&!el("port-menu").open)canvas.focus();
  };
  dialog.onpointerdown=e=>e.stopPropagation();
  function load(me){
    const key=me.rating==null&&/^Guest-[\da-f]{6}$/i.test(me.name)
      ?"dreadwake-guest-friends":"dreadwake-friends-"+norm(me.name);
    if(owner===key)return;
    owner=key;contacts=[];
    try{contacts=JSON.parse(localStorage.getItem(key)||"[]").filter(s=>typeof s==="string")}catch{}
  }
  return {
    account(name,guest){
      account={name,rating:guest?null:0};
      load(account);crew=[];
    },
    roster(players){
      crew=players;
      if(!visible&&dialog.open)render();
    },
    friends(){
      const all=roster();
      return contacts.map(name=>({name,player:all.find(p=>norm(p.name)===norm(name))}))
        .sort((a,b)=>Number(!!b.player)-Number(!!a.player));
    },
    show(focus=false){
      feedback("");render();dialog.showModal();
      if(focus)input.focus();
    },
    key(event){
      if(event.code==="KeyP"&&visible&&event.target!==input&&!event.ctrlKey&&!event.altKey&&!event.metaKey){
        event.preventDefault();if(!event.repeat)toggle();return true;
      }
      return dialog.open;
    },
    update(hub){
      visible=hub&&!!game.player;
      open.hidden=!visible;
      if(!visible){
        if(dialog.open&&!el("port-menu").open)dialog.close();
        if(game.phaseName!=="hub")offer=null;
        return;
      }
      // Anonymous guests receive a random display name on each reconnect.
      load(game.player);
      if(offer&&performance.now()>offer.expires){offer=null;signature=null}
      const title=offer?"P   ·   Invite from "+offer.name:"P   ·   Friends    /    Party "+(game.player.party?.length||1)+"/4";
      if(open.textContent!==title)open.textContent=title;
      open.classList.toggle("invited",!!offer);
      if(!dialog.open)return;
      const next=game.fighters.map(f=>[f.id,f.name,f.party,f.hp,f.look.key].join(":")).join("|");
      if(next!==signature){signature=next;render()}
    }
  };
}
