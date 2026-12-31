import {menuSend,heroProtocol,snapshotFormat} from "./net.js";
import {captainFace} from "./picker.js";

const el=id=>document.getElementById(id);

export function matchmaking(game,social,options,hide){
  const root=el("port-menu"),play=el("find-match"),strip=el("crew-slots");
  const invitation=el("crew-invite"),leave=el("quit-crew"),invite=el("invite-crew");
  const log=el("crew-log"),chat=el("crew-chat"),channel=el("crew-channel");
  const input=chat.querySelector("input"),send=chat.querySelector("button");
  const banner=el("match-search"),title=banner.querySelector("strong");
  const cancel=banner.querySelector("button");
  let self,players=[],queued=false,clear,expire;
  const dock=choosing=>menuSend({t:"dock",heroProtocol,snapshots:snapshotFormat(),
    look:options.selectedHero(),skin:options.selectedSkin(),choosing});
  const search=cancel=>(game.phase==="play"?game.net.send:menuSend)({t:"search",mode:"hero",cancel});
  function line(label,text,kind){
    const row=document.createElement("div"),name=document.createElement("b");
    row.className=kind;name.textContent=label;
    row.append(name,"  ",text);log.append(row);
    if(log.childElementCount>50)log.firstElementChild.remove();
    log.scrollTop=log.scrollHeight;
  }
  function channelChanged(){
    const available=!!channel.value;
    input.disabled=send.disabled=!available;
    input.placeholder=available?"Write a message":"Invite a friend or select a player";
  }
  function render(){
    const party=self?.party||[],members=players.filter(p=>p===self||party.includes(p.id));
    const previous=channel.value;
    strip.replaceChildren();
    const label=document.createElement("strong");
    label.textContent=party.length?"Party  ·  "+party.length+"/4":"Solo";
    strip.append(label);
    for(const p of members){
      const portrait=new Image(),slot=document.createElement("button"),name=document.createElement("span");
      portrait.src=captainFace(p.look.key,p.skin);portrait.alt="";
      name.textContent=p===self?p.look.name:p.name;
      slot.title=p.name+" · "+p.look.name;
      slot.append(portrait,name);
      slot.onclick=()=>p===self?el("pick-captain").click():game.whisper(p.id);
      strip.append(slot);
    }
    leave.hidden=!party.length;
    invite.hidden=party.length>=4;
    const dest=new Option(party.length?"Party":"Whisper",party.length?"party":"");
    channel.replaceChildren(dest);
    for(const p of players)if(p!==self)channel.add(new Option("To "+p.name,p.id));
    if(previous){
      if([...channel.options].some(o=>o.value===previous))channel.value=previous;
      else input.value=""; // Never send a draft to a different recipient.
    }
    channelChanged();
    play.disabled=!self||queued;
    for(const b of [el("board-ship"),el("model-map"),el("switch-hero"),el("pick-captain"),invite,leave])
      b.disabled=queued;
  }
  function status(msg){
    clearTimeout(clear);
    banner.hidden=!!(msg.cancelled||msg.pick);
    banner.classList.toggle("found",!!msg.found);
    queued=!(msg.cancelled||msg.error||msg.found);
    cancel.hidden=!queued;
    banner.querySelector("span").textContent=msg.count?" · "+msg.count+" / 4":"";
    title.textContent=msg.found?"Match found":msg.error||"Looking for more players";
    if(queued)invitation.hidden=true;
    else if(!msg.cancelled)clear=setTimeout(()=>banner.hidden=true,msg.found?1750:3300);
    render();
    if(msg.pick||msg.found){
      game.closeChat();
      for(const dialog of document.querySelectorAll("dialog[open]"))if(dialog!==root)dialog.close();
      if(root.open)hide();
      document.body.append(banner);
      if(msg.pick){
        const submit=(look,skin)=>(game.phase==="play"?game.net.send:menuSend)({t:"search",pick:msg.pick,look,skin});
        options.chooseMatchHero(msg.seconds,submit);
        return;
      }
      options.closeMatchPicker();
      if(game.phase!=="play")options.matched();
    }else if(!queued&&options.closeMatchPicker()&&game.phase!=="play"&&msg.error){
      options.returnToMenu();
    }
  }
  function receive(msg){
    if(msg.t==="search")return status(msg);
    if(msg.t==="dock"){
      players=msg.crew.map(p=>({...p,look:options.looks[p.look],isPlayer:p.id===msg.id}));
      self=players.find(p=>p.isPlayer);
      self.party=msg.party;
      if(self.party.length)invitation.hidden=true;
      render();
      social.roster(players);
    }
    if(msg.t==="party"){
      invitation.hidden=false;
      invitation.querySelector("span").textContent=msg.name+" invited you";
      invitation.querySelectorAll("button").forEach((b,i)=>b.onclick=()=>{
        invitation.hidden=true;
        menuSend({t:"party",action:i?"decline":"accept",id:msg.id});
      });
      clearTimeout(expire);
      expire=setTimeout(()=>invitation.hidden=true,30000);
    }
    if(msg.t==="say"){
      const other=players.find(p=>p.id===(self?.id===msg.id?msg.to:msg.id));
      const label=msg.channel==="whisper"?(self?.id===msg.id?"To "+(other?.name||"captain"):"From "+msg.name):
        msg.channel==="party"?"[Party] "+msg.name:msg.name;
      line(label,msg.text,msg.channel);
      if(!input.value&&!channel.value&&other){channel.value=other.id;channelChanged()}
    }
  }
  play.onclick=()=>{root.querySelector("dialog[open]")?.close();search(false)};
  cancel.onclick=()=>search(true);
  el("pick-captain").onclick=()=>{hide();pick("choose")};
  invite.onclick=()=>social.show();
  leave.onclick=()=>menuSend({t:"party",action:"leave"});
  channel.onchange=()=>{channelChanged();input.focus()};
  chat.onsubmit=e=>{
    e.preventDefault();
    if(!channel.value||!input.value.trim())return;
    menuSend({t:"say",text:input.value,channel:channel.value==="party"?"party":"whisper",id:channel.value});
    input.value="";input.focus();
  };
  game.whisper=id=>{channel.value=id;channelChanged();input.focus()};
  game.searchUpdate=status;
  root.addEventListener("close",()=>{if(!root.open)document.body.append(banner)});
  function pick(mode){dock(true);options.pick(mode)}
  return {
    receive,pick,
    show(inRange){
      play.hidden=inRange;root.append(banner);
      if(!inRange)dock(false);
    },
    reset(){
      self=null;players=[];log.replaceChildren();input.value="";
      clearTimeout(expire);invitation.hidden=true;
      status({cancelled:true});
    }
  };
}
