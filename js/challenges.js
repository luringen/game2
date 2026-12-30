export const challenges=Object.freeze({
  hero:"Dreadwake 4 FFA Hero Challenge",
  model:"Model Map"
});
export const isChallenge=mode=>Object.hasOwn(challenges,mode);
export const isVoyage=mode=>isChallenge(mode)||mode==="harbor"||mode==="trial";
export const challengeTitle=mode=>challenges[mode].toUpperCase();
