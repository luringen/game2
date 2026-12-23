import {cabin as original} from "./cabin.js";
import {cabin2} from "./cabin2.js";

// Choose once, before the static ship mesh, light maps and hitboxes are built.
export const lobby2=new URLSearchParams(globalThis.location?.search).get("lobby")==="2";
export const cabin=lobby2?{...cabin2,ship:original.ship,railDisplays:original.railDisplays}:original;
export const rearShift=cabin.rearShift??0;

export function sofaBoxes(s){
  if(!s.bend)return [s];
  // Follow the curved seat in strips, keeping the concave side walkable.
  const h=s.h/8;
  return Array.from({length:8},(_,i)=>({
    x:s.x+s.turn*s.bend*((i-3.5)/4)**2,y:s.y+i*h,w:s.w,h
  }));
}
