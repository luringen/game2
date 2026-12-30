export const ranks=[
  ["Bronze","#ef9957","⬟"],["Silver","#d5e5f4","✧"],["Gold","#ffda62","★"],
  ["Platinum","#75ffe2","✦"],["Diamond","#76caff","♦"],["Pirate King","#ffbd50","♛"]
];
export const tierSize=500;
export const rankOf=points=>ranks[Math.min(ranks.length-1,Math.floor(points/tierSize))];
export function rankLabel(points){
  const [name,,symbol]=rankOf(points);
  return symbol+" "+name;
}

export function rankProgress(points){
  const tier=Math.floor(points/tierSize);
  const next=ranks[tier+1];
  return {rank:rankOf(points),next,limit:next?(tier+1)*tierSize:null,
    fraction:next?(points%tierSize)/tierSize:1};
}

// Only the server's acknowledgement can award points. Keep showing the last
// known account balance for unranked matches and while a save is pending.
export function matchProgress({result,rating},id,guest,balance){
  const verdict=result.draw?"Draw":result.winners.includes(id)?"Victory":"Defeat";
  const ranked=!guest&&result.ranked&&!result.draw;
  const saved=ranked&&rating?.total!=null;
  const total=guest?null:saved?rating.total:balance;
  const delta=saved?rating.points:0;
  const previous=total==null?null:total-delta;
  const promoted=delta>0&&rankOf(previous)!==rankOf(total);
  const reason=guest?"Guest match":!ranked?"Unranked match":!rating?"Saving SR…":
    !saved?"Could not save SR":promoted?"Rank up":verdict==="Victory"?"Match win":"Match completed";
  return {verdict,total,delta,previous,promoted,reason,pending:ranked&&!rating};
}
