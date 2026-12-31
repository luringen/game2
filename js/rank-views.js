import {accountProgress,matchProgress,rankProgress,rankOf,rankScore,ranks,tierSize} from "./ranks.js";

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
  if(!rank){cell.textContent="Unranked";return}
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
      "Gold after one ranked match · "+tierSize+" SR per tier · Matches 2–10 boosted · Two human finishers required";
    section.textContent=!enabled?"Records are unavailable in guest-only mode.":
      duels&&guest?"Sign in to track your rivals.":"Loading results…";
    section.scrollTop=section.scrollLeft=0;
  }
  function update(data){
    if(data.error){section.textContent=data.error;return;}
    const me=data.personal[0];
    if(me&&!guest){
      const points=me[5],tier=rankProgress(points);
      account.textContent=tier?tier.rank[0]+" · "+rankScore(points)+" SR"+(tier.next?" · "+sr(tier.limit-points)+" to "+tier.next[0]:" · Highest rank"):
        "Unranked · Play one ranked match";
      account.style.setProperty("--filled",(tier?.fraction??0)*100+"%");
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
        else if(!duels&&i===3)cell.textContent=rankScore(value);
        else if(i===1){
          cell.textContent=value;
          cell.title=value;
          if(!duels&&data.demos?.includes(value)){
            const tag=document.createElement("small");
            tag.className="demo";
            tag.textContent="Demo";
            cell.append(tag);
            cell.title=value+" · Demo account";
          }
        }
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
  const saved=!guest&&v.result.ranked&&!v.result.draw&&v.rating?.total!=null?v.rating:null;
  const place=saved?.place;
  const ordinal=place?place+((place>10&&place<14)?'th':({1:'st',2:'nd',3:'rd'}[place%10]??'th'))+" place":"";
  root.classList.toggle("loss",delta<0);
  set(".gain",pending?"…":saved?.placement?sr(tier.current):saved?(delta>0?"+":"")+sr(delta):"—");
  set(".reason",[reason,!saved?.placement&&ordinal,saved?.opening&&"Early boost"].filter(Boolean).join(" · "));
  set(".scale span:first-child",tier?.next?"0":"");
  set(".scale strong",tier?rankScore(total)+" SR":"");
  set(".scale span:last-child",tier?.next?String(tierSize):"");
  set(".next",tier?(tier.next?sr(tier.limit-total)+" to "+tier.next[0]:"Highest rank reached"):
    guest?(accountsEnabled?"Sign in to earn SR":"Guest mode · SR disabled"):"One ranked match to place");
  const before=rankProgress(previous);
  const from=promoted||!before?0:delta<0&&before.rank!==tier.rank?1:before.fraction;
  root.style.setProperty("--from",from*100+"%");
  root.style.setProperty("--filled",(tier?.fraction??0)*100+"%");
  const career=root.querySelector(".account-gain");
  career.hidden=!Number.isFinite(saved?.games);
  if(!career.hidden){
    const xp=accountProgress(saved.games,saved.wins);
    const old=accountProgress(saved.games-1,saved.wins-Number(saved.won));
    set(".account-gain strong","Account level "+xp.level);
    set(".account-gain b",saved.won?"+125 XP":"+100 XP");
    set(".account-gain span",xp.current+" / "+xp.step+" XP");
    career.style.setProperty("--xp",100*xp.current/xp.step+"%");
    career.classList.toggle("level-up",xp.level>old.level);
  }
  // A save can arrive while the screen is already visible. Start the meter
  // on acknowledgement too, without replaying the complete match report.
  root.classList.toggle("earned",delta!==0||!!saved?.placement);
}
