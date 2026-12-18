export const ranks=[
  ["Bronze","#f3ab76","◆"],["Silver","#d5e5f4","◆"],["Gold","#ffda62","★"],
  ["Diamond","#65e9ff","♦"],["Master","#ed9aff","✦"],["Pirate King","#ffac4c","♛"]
];
export const rankOf=points=>ranks[Math.min(5,Math.floor(points/500))];
export function rankLabel(points){
  const [name,,symbol]=rankOf(points);
  return symbol+" "+name;
}
