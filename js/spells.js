// Shared by Arena and the HUD: name, description, damage, reuse, icon,
// footprint, cast reach, radius or half-width, wind-up.
export const spells = {
  "wick":["Soul Tax","Siphon the first soul in a line. Heal for up to 14 HP.",26,7,"curse","bolt",475,25,0.22],
  "rook":["Royal Salute","A close broadside pushes enemies back. +12 against targets below half HP.",27,6,"barrage","fan",235,0,0.24],
  "hex":["Ink Seal","A delayed rune pins enemies for 0.6s. Set it beneath Vortex.",24,8,"vortex","pool",490,105,0.59],
  "brine":["Frost Fault","Split the deck with ice. Slow for 1.6s or briefly freeze chilled enemies.",25,7,"mist","lane",495,49,0.41],
  "pearl":["Moonfall","Leap to your cursor and release a lunar shockwave. Walls stop the leap.",22,8,"twin","pool",206,99,0.34],
  "dredge":["Depth Charge","Delayed blast. Detonate any Short Fuse barrel caught inside.",34,7,"bomb","pool",440,128,0.78],
  "riptide":["Undertow","Pull enemies toward a whirlpool. Follow with Tidal Wall.",23,7,"wave","pool",435,135,0.46],
  "jarl":["Fork Lightning","Lightning forks into a V. Each enemy can only be hit once.",33,6,"pierce","fork",525,31,0.32],
  "jet":["Crosswind","Throw three cutting rays and spring backward. One hit per target.",27,5,"jet","trident",395,20,0.16],
  "astra":["Shell Bash","Rush forward and shove enemies aside. Gain 12 armor if you hit.",22,7,"hull","lane",185,54,0.23],
  "echo":["Night Pounce","Leap forward. Strike a narrow cone, dealing +10 at its tip.",28,6,"slam","fan",218,0,0.21],
  "tick":["Second Hand","A clock strikes twice at the same spot, 0.65s apart.",19,7,"rewind","pool",500,115,0.38]
};
