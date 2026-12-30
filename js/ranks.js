export const ranks=[
  ["Bronze","#ef9957","⬟"],["Silver","#d5e5f4","✧"],["Gold","#ffda62","★"],
  ["Platinum","#75ffe2","✦"],["Diamond","#76caff","♦"],["Pirate King","#ffbd50","♛"]
];
export const tierSize=100;
export const rankOf=points=>Number.isFinite(points)?
  ranks[Math.min(ranks.length-1,Math.max(0,Math.floor(points/tierSize)))]:null;
export function rankLabel(points){
  if(!rankOf(points))return "Unranked";
  const [name,,symbol]=rankOf(points);
  return symbol+" "+name;
}

export function rankProgress(points){
  if(!Number.isFinite(points))return null;
  const tier=Math.floor(points/tierSize);
  const next=ranks[tier+1];
  const current=points-Math.min(tier,ranks.length-1)*tierSize;
  return {rank:rankOf(points),next,current,limit:next?(tier+1)*tierSize:null,
    fraction:next?current/tierSize:1};
}

// Keep the full score for leaderboard order. Show only progress in this tier.
export function rankScore(points){
  const tier=rankProgress(points);
  if(!tier)return "—";
  return tier.next?tier.current+"/"+tierSize:String(tier.current);
}

// Account XP is derived from lifetime matches, separately from hero XP and
// SR. XP crossing level 70 carries over into the longer levels.
export function accountProgress(games,wins){
  const total=games*100+wins*25;
  const slow=total>=6900,step=slow?175:100;
  const xp=slow?total-6900:total;
  return {level:(slow?70:1)+Math.floor(xp/step),current:xp%step,step};
}

// Only the server's acknowledgement can award points. Keep showing the last
// known account balance for unranked matches and while a save is pending.
export function matchProgress({result,rating},id,guest,balance){
  const verdict=result.draw?"Draw":result.winners.includes(id)?"Victory":"Defeat";
  const ranked=!guest&&result.ranked&&!result.draw;
  const saved=ranked&&rating?.total!=null;
  const total=guest?null:saved?rating.total:balance??null;
  const delta=saved?rating.points:0;
  const previous=total==null||saved&&rating.placement?null:total-delta;
  const promoted=delta>0&&rankOf(previous)!==rankOf(total);
  const reason=guest?"Guest match":!ranked?"Unranked match":!rating?"Saving SR…":
    !saved?"Could not save SR":rating.placement?"Placement complete":promoted?"Rank up":
    delta<0&&rankOf(previous)!==rankOf(total)?"Rank down":verdict==="Victory"?"Match win":"Match completed";
  return {verdict,total,delta,previous,promoted,reason,pending:ranked&&!rating};
}
