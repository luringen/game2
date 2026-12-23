import {cabin} from "./cabin.js";
import {cabin2} from "./cabin2.js";

// Both scenes share the same ship. Only the furniture, walls and cover change.
export const matchDeck={...cabin2,ship:cabin.ship,railDisplays:cabin.railDisplays,sofas:[]};
export function shipPlan(kind){
  return kind==="deck"?matchDeck:cabin;
}
