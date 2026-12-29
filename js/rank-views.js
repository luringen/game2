import {matchProgress,rankProgress,rankOf,ranks} from "./ranks.js";

const fmt=n=>n.toLocaleString("en-US");
const sr=n=>fmt(n)+" SR";
const columns=["#","Player","Rank","SR","Matches","Wins","Kills","Deaths","K/D","Win %"];
const rivals=["#","Rival","Matches","Wins","Losses","Kills","Deaths","K/D","Win %"];

function entry([name,games,wins,kills,deaths,rating],index,duels){
  const kd=+(kills/Math.max(1,deaths)).toFixed(2);
  const win=games?Math.round(wins*100/games):null;
  const stats=[kills,deaths,kd,win];
  return duels?[index+1,name,games,wins,games-wins,...stats]:
    [index+1,name,rankOf(rating),rating,games,wins,...stats];
}

function rankCell(cell,rank){
  const icon=document.createElement("i");
  icon.setAttribute("aria-hidden","true");
  cell.dataset.tier=ranks.indexOf(rank);
  cell.style.color=rank[1];
  cell.append(icon,rank[0]);
}

export function crewRecords(root){
  const section=root.querySelector("section");
  const account=root.querySelector(".account");
  let duels,guest,sort=3,ascending=false;
  function open(atMachine,asGuest,enabled){
    if(duels!==atMachine){
      sort=atMachine?2:3;
      ascending=false;
    }
    duels=atMachine;
    guest=asGuest;
    root.querySelector("header .ruled").textContent=duels?"Rival history":"Global leaderboard";
    root.querySelectorAll("nav button").forEach((b,i)=>b.setAttribute("aria-pressed",(i===1)===duels));
    account.textContent=guest?(enabled?"Guest · sign in to save points":"Guest mode"):"";
    account.classList.toggle("guest",guest);
    root.querySelector("footer").textContent=duels?
      "Only ranked encounters with other accounts count.":
      "Two human finishers required. Winners +30 SR, others +10 SR. Draws unranked. K/D counts account duels.";
    section.textContent=!enabled?"Records are unavailable in guest-only mode.":
      duels&&guest?"Sign in to track your rivals.":"Loading results…";
    section.scrollTop=section.scrollLeft=0;
  }
  function update(data){
    if(data.error){section.textContent=data.error;return;}
    const me=data.personal[0];
    if(me&&!guest){
      const points=me[5],{rank,next,limit,fraction}=rankProgress(points);
      account.textContent=rank[0]+" · "+sr(points)+(next?" · "+sr(limit-points)+" to "+next[0]:" · Highest rank");
      account.style.setProperty("--filled",fraction*100+"%");
    }
    const headings=duels?rivals:columns;
    const rows=(duels?data.rivals:data.rows).map((row,i)=>entry(row,i,duels));
    const table=document.createElement("table");
    table.setAttribute("aria-label",duels?"Your duels":"Global top 100");
    const header=table.createTHead().insertRow();
    const focused=section.querySelector("button:focus")?.parentElement.cellIndex;
    headings.forEach((text,i)=>{
      const th=document.createElement("th");
      th.scope="col";
      header.append(th);
      if(i===0){th.textContent=text;return;}
      const button=document.createElement("button");
      button.type="button";
      button.textContent=text;
      if(i===sort)th.setAttribute("aria-sort",ascending?"ascending":"descending");
      button.onclick=()=>{
        ascending=i===sort?!ascending:i===1;
        sort=i;
        update(data);
        section.scrollTop=0;
      };
      th.append(button);
    });
    const body=table.createTBody();
    function add(row){
      const tr=body.insertRow();
      if(!duels&&row[1]===me?.[0])tr.className="self";
      row.forEach((value,i)=>{
        const cell=tr.insertCell();
        if(!duels&&i===2)rankCell(cell,value);
        else if(i===1){cell.textContent=value;cell.title=value;}
        else cell.textContent=value==null?"—":fmt(value)+(i===row.length-1?"%":"");
      });
    }
    rows.sort((a,b)=>{
      const x=a[sort],y=b[sort];
      if(x==null||y==null)return Number(x==null)-Number(y==null);
      const delta=sort===1?x.localeCompare(y):!duels&&sort===2?ranks.indexOf(x)-ranks.indexOf(y):x-y;
      return delta*(ascending?1:-1);
    });
    if(!duels){
      if(me&&!rows.some(row=>row[1]===me[0])){
        const own=entry(me,0,false);
        own[0]=null;
        add(own);
      }
    }
    rows.forEach(add);
    if(!body.rows.length){
      const empty=body.insertRow().insertCell();
      empty.colSpan=headings.length;
      empty.textContent=duels?"No ranked encounters yet.":"No results yet.";
    }
    section.replaceChildren(table);
    if(focused!=null)header.cells[focused].firstChild.focus({preventScroll:true});
  }
  return {open,update};
}

export function showProgress(root,v,id,guest,balance,accountsEnabled){
  const {verdict,delta,total,previous,reason,promoted,pending}=matchProgress(v,id,guest,balance);
  const tier=total==null?null:rankProgress(total);
  const set=(selector,value)=>{root.querySelector(selector).textContent=value;};
  root.dataset.tier=tier?ranks.indexOf(tier.rank):"none";
  root.dataset.outcome=verdict;
  set(".verdict",verdict);
  set(".plate strong",tier?.rank[0]??"Unranked");
  set(".gain",pending?"…":"+"+sr(delta));
  set(".reason",reason+(delta>0?"  +"+sr(delta):""));
  set(".scale span:first-child",tier&&delta>0?sr(previous):"");
  set(".scale strong",tier?sr(total):"");
  set(".scale span:last-child",tier?.next?sr(tier.limit):"");
  set(".next",tier?(tier.next?"Next rank · "+tier.next[0]:"Highest rank reached"):
    guest?(accountsEnabled?"Sign in to earn SR":"Guest mode · SR disabled"):"Rank unavailable");
  root.style.setProperty("--from",(tier&&!promoted?rankProgress(previous).fraction:0)*100+"%");
  root.style.setProperty("--filled",(tier?.fraction??0)*100+"%");
  // A save can arrive while the screen is already visible. Start the meter
  // on acknowledgement too, without replaying the complete match report.
  root.classList.toggle("earned",delta>0);
}
