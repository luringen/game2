import {lobby2} from "./lobby-plan.js";
// Lobby-only art direction. Colours are sRGB, gains multiply linear radiance.
// The shader constants are compiled once, with no per-frame uniform traffic.
export const mysticElectric={
  name:"Mystic Electric",
  palette:{
    midnight:"#080F23",indigo:"#312358",teal:"#00D9D3",
    violet:"#9146F5",gold:"#BD9150",burgundy:"#701D40"
  },
  lighting:{
    moon:1,lantern:lobby2 ? 1.45 : 1,hearth:1,railPools:lobby2 ? .32 : 1,portal:1,table:1,kraken:1,
    exposure:1,bloom:.52,threshold:.35
  },
  effects:{
    surf:1,streams:1.55,charge:1,arcs:1,motes:1,haze:1,shafts:1,drift:1
  }
};

const number=x=>x.toFixed(5);
function linear(hex){
  return [1,3,5].map(i=>{
    const c=parseInt(hex.slice(i,i+2),16)/255;
    return number(c<=.04045?c/12.92:((c+.055)/1.055)**2.4);
  }).join(",");
}
const {palette,lighting,effects}=mysticElectric;
export const atmosphere=[
  ...Object.entries(palette).map(([k,v])=>"const vec3 hue_"+k+"=vec3("+linear(v)+");"),
  ...Object.entries({...lighting,...effects}).map(([k,v])=>"const float gain_"+k+"="+number(v)+";")
].join("\n")+"\n";
