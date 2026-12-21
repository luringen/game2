export const duels = {
  "hex":{
    "color":"#dc84ff","passive":"Ink Debt","trait":"Mark for 4s. A different spell consumes ink for +9 and heals 6.",
    "a":["Ink Lance","Fire a narrow cursed quill for 22 damage.",22,0,1.5,"jet"],
    "m":["Black Seal","Set a 2s rune. Recast after 0.4s to detonate early for 17 and root for 0.35s.",17,0,7,"curse"],
    "q":["Veil Step","Blink up to 175. Your afterimage explodes for 16 after 0.48s.",16,0,8,"twin"],
    "e":["Vortex","Drag enemies inward for 2s. Hook to escape.",0,0,10,"vortex"],
    "r":["Eclipse","An outer ring hits for 18, then the center implodes for 42.",42,0,19,"vision"]
  },
  "jet":{
    "color":"#b9fa4d","passive":"Slipstream","trait":"Dash or sprint to charge your next star for 3s. +8 on hit.",
    "a":["Razor Star","Throw a single fast shuriken for 22 damage.",22,0,1.5,"jet"],
    "m":["Crosswind","Throw a piercing blade for 13 each way. Move to angle its return.",13,0,6,"rewind"],
    "q":["Backdraft","Cut a cone for 18 and kick back 108 units to disengage.",18,0,5,"blade"],
    "e":["Rocket Boots","Sprint at 235% speed for 1s and charge Slipstream.",0,0,8,"boots"],
    "r":["Tempest Run","Three cuts sweep the aimed lane for 15 each. Step sideways to escape.",15,0,17,"barrage"]
  },
  "brine":{
    "color":"#90dfff","passive":"Brittle","trait":"Hit a chilled enemy with Frostspike or Calving for +10 and a brief freeze.",
    "a":["Frostspike","A crystal spear deals 23 and chills for 1.8s.",23,0,1.5,"pierce"],
    "m":["Glacial Fault","Ice erupts down a lane after 0.5s, dealing 15 and chilling enemies.",15,0,6,"slam"],
    "q":["Icebound","Gain 18 temporary armor for 1.1s. A frost nova knocks enemies away.",12,0,8,"wall"],
    "e":["Blizzard","A snowstorm slows and damages enemies for 4s.",0,0,9,"mist"],
    "r":["Calving","After 1.1s a glacier shatters for 43 in the core or 23 near the edge.",43,0,20,"blast"]
  }
};
