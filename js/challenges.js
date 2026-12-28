// The two islands share combat and treasure rules, but have different charts.
export const challenges=Object.freeze({
  maelstrom:"Dreadwake 4v4 Gold Challenge",
  hero:"Dreadwake 4v4 Hero Challenge"
});
export const isChallenge=mode=>Object.hasOwn(challenges,mode);
export const isVoyage=mode=>isChallenge(mode)||mode==="harbor"||mode==="trial";
export const challengeTitle=mode=>challenges[mode].toUpperCase().replace("4V4","4v4");
