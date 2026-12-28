// Q, E, R and optional movement. Each entry is [name, description, cooldown, icon].
export const arsenal = {
  "rogue":[
    ["Shadow Repulsion","Push a foe up to 260 away. Wall hits stun for 1.5s. Backflip 185 away.",8,"repulse"],
    ["Shadow Clone","Form a double for 8s. It echoes 50% of your shot. Recast to swap.",14,"double"],
    ["Phantom Ambush","Aim near an enemy to dive. Dash away from the marked strike to evade.",32,"ambush"],
    ["Shadow Flash","Blink to the cursor up to 550 units away. Stops at cover.",7,"flash"]
  ],
  "king":[
    ["Undertow","A stepped wave of shadow hands. Each target is hit once. Cover breaks the wave.",16,"shade"],
    ["Black Vortex","Slow by 37% for 1s. Pull and stun those still inside for 2s.",9,"singularity"],
    ["Shadowform","Three spectral pistols fire twice, pause, then fire together again. Each bullet pierces enemies and cover.",36,"darkfall"],
    ["Shadowstep","Become invulnerable for up to 2s. After 0.5s press Shift again to teleport up to 720 away.",6,"vortex"]],
  "corsair":[null,null,["Midnight Salvo","Stand still for up to 6s. Aim and click M1 for each of 3 shots, dealing 70% of max HP per hit. Cover blocks shots.",50,"scope"]],
  "ember":[["Cinderfall","Strike the marked area after 1s.",5.5,"eruption"],["Dragon's Breath","Disorient enemies for 2s in a 100° cone and mark each for +5 on your next meteor.",9,"breath"],["Inferno Beam","Charge for 0.4s, then steer a jet of fire for 2.4s.",38,"twister"],["Blaze Run","Run 100% faster for 2 seconds, leaving a fiery trail.",8,"jet"]],
  "hex":[
    ["Singularity","Q again to collapse the orb and pull enemies in.",7,"vortex"],
    ["Rift Needle","Pierce a line. Each successive target takes 50% more damage.",5,"pierce"],
    ["Gravity Rift","Hold R and drag. After 0.6s the rift pulls to its midpoint, then erupts.",25,"vortex"]],
  "rift":[
    ["Upheaval","Cleave and launch nearby enemies.",7.5,"vortex"],
    ["Groundbreaker","Immune to stuns in flight. Stun enemies within 130 on landing.",8,"anchor"],
    ["Shipbreaker","Immune to stuns during the 0.65s wind-up. Slow by 25% for 1.5s.",24,"hull"],
    ["Hellrush","Rush 630. Deal 10 damage and launch enemies for 0.36s. Hitting an enemy resets Hellrush.",8,"jet"]],
  "runeshell":[
    ["Fault Line","Crack the ground in a wide arc.",5,"slam"],
    ["Runestone","Raise a stone at your cursor, stunning foes for 1.35s.",9,"eruption"],
    ["Aftershocks","Unleash four quakes that move with you.",32,"wave"],
    ["Boulder Rush","Charge swiftly toward the cursor.",7,"jet"]],
  "lyra":[
    ["Sun Disc","Cast a burning sun disc that pierces enemies in a straight line.",5.5,"pierce"],
    ["Gilded Bind","Lock enemies in a solar seal at the cursor for 1.5s.",10,"prison"],
    ["High Noon","Radiate three waves of sunlight as you move.",33,"wave"],
    ["Dawnstride","Rush toward your cursor in a streak of gold.",8,"jet"]],
  "shadowgem":[
    ["Starflight","Pierce a line of enemies with a volley of arrows.",5.5,"pierce"],
    ["Night Snare","Spring a star trap at the target, stunning foes for 1.55s.",10,"prison"],
    ["Meteor Rain","Rain down four volleys of astral arrows.",33,"barrage"],
    ["Eclipse Step","Roll forward, then blink farther along your aim. Walls stop both.",8,"mist"]],
  "samurai":[
    ["Ash Splitter","Slice through a line of enemies.",5,"pierce"],
    ["Iron Bell","Stun nearby enemies for 1.5s.",9,"slam"],
    ["Thousand Cuts","Carve three crossing strikes into a marked circle.",31,"barrage"],
    ["Sheath Step","Burst forward in a flash of embers.",7,"jet"]],
  "kalestra":[
    ["Double Hex","A blood seal erupts twice at the target.",6,"curse"],
    ["Crimson Bind","Drag foes toward the seal and stun them for 1.3s.",10,"prison"],
    ["Forbidden Tome","A widening vortex pulls enemies into five pulses.",34,"twister"],
    ["Rose Veil","Slip toward your cursor in a swirl of pages.",8,"mist"]],
  "aelthira":[
    ["Moonfall","Call down a silver star at your cursor.",5.5,"eruption"],
    ["Winterglass","Freeze enemies in a line for 1.7s.",10,"wave"],
    ["Celestial Tide","Three overlapping starfalls advance toward your aim.",32,"bomb"],
    ["Comet Trail","Glide along a beam of starlight.",8,"jet"]],
  "drake":[
    ["Scale Rake","Rend all foes in a wide arc.",5,"breath"],
    ["Skybreaker","Roar, repel and stun nearby foes for 1.4s.",9,"wave"],
    ["Storm Breath","Breathe six surges of lightning into a cone. Move to chase.",33,"barrage"],
    ["Wingbeat","Surge toward your aim on outstretched wings.",8,"jet"]],
  "amora":[
    ["Rose Spiral","Send a whirlwind of petals forward, lifting and stunning foes for 2s.",7,"vortex"],
    ["Heartfall","Call down a heartstone after 1s. You can move during the cast.",6,"eruption"],
    ["Soulmates","Steer a beam of rose light. Charge for 0.4s, then strike every 0.2s for 2.4s.",34,"wrath"],
    ["Heart Rush","Sprint 100% faster for 2 seconds in a trail of petals.",8,"jet"]],
  "magma":[
    ["Ash Cyclone","Send a column of ash and lava forward, lifting and stunning enemies.",7,"vortex"],
    ["Eruption","Split the ground after 1s. You can move during the cast.",6,"eruption"],
    ["Molten Core","Steer a jet of lava. Charge for 0.4s, then strike every 0.2s for 2.4s.",34,"wrath"],
    ["Lava Rush","Rush forward at 100% extra speed for 2 seconds.",8,"jet"]],
  "siren":[
    ["Geyser","Burst from below with a column of seawater.",5.5,"eruption"],
    ["Riptide","Freeze enemies in a line for 1.7s.",10,"wave"],
    ["Tidal Surge","Send three overlapping breakers toward your aim.",32,"barrage"],
    ["Surf","Glide toward your aim on a crest of foam.",8,"jet"]],
  "jarl":[
    ["Storm Spiral","Strike, lift and stun enemies in a line.",7,"vortex"],
    ["Thunderfall","Call lightning after 1s. You can move during the cast.",6,"arc"],
    ["Thunder God's Wrath","Channel a steerable beam. Charge for 0.4s, then strike every 0.2s for 2.4s.",34,"wrath"],
    ["Stormflight","Sprint 100% faster for 2 seconds.",8,"jet"]],
  "rook":[
    ["Blood Harpoon","Chain the first victim to a nearby enemy for 4s.",8,"hook"],
    ["Ruby Ricochet","Bounce up to three times for extra speed and damage. Hits echo across chains.",5,"bomb"],
    ["Crimson Tide","Sweep a crescent forward. All victims share incoming damage for 4s.",26,"wave"]],
  "riptide":[
    ["Breaker Kick","Launch enemies backward. Collisions knock other enemies airborne.",7,"slam"],
    ["Meteor Dive","Land after 0.4s. The center crits and stuns.",8,"bomb"],
    ["Kinetic Comet","Charge for 0.4s, drag enemies across the deck and detonate at the end.",27,"jet"],
    ["Reef Rush","Lunge in your aim direction.",8,"wave"]],
  "tick":[
    ["Stasis Grenade","Freeze the dome after 0.8s. Stops enemies for 1.2s.",9,"rewind"],
    ["Clock Knife","Recast to blink and spin. Double spin damage against frozen targets.",6,"blade"],
    ["Chrono Beam","Freeze for 2s. A second beam releases stored damage at the same spot.",28,"rewind"],
    ["Rewind","Return to your position and health 3 seconds ago.",10,"rewind"]],
  "pearl":[
    ["Lunar Pulse","Hold Q and drag to choose the push direction of your wave.",7,"wave"],
    ["Prism Laser","Split a laser into three rays at a wall or mirror.",5,"pierce"],
    ["Mirror Gate","For 4s, shots crossing this mirror fan into three faster projectiles.",23,"twin"],
    ["Mirror Veil","Hide for 3s. Your double fires with you. Recast Shift to return.",11,"twin"]],
  "brine":[
    ["Crystal Rampart","Raise a curved wall for 4s and displace enemies.",9,"hull"],
    ["Ice Volley","Five shards. Break your wall to send a hailstorm through it.",5,"mist"],
    ["Cataclysm","Throw a hammer. A crystal prison closes and bursts inward after 1.2s.",26,"slam"]],
  "echo":[
    ["Gravity Spear","Carry a victim backward. Pin against terrain for 1.5s.",7,"pierce"],
    ["Void Volley","Seven orbs. Pin first or close the distance for maximum damage.",5,"barrage"],
    ["Omega Beam","Pierce the whole map after 0.7s. Execute pinned or stunned targets.",27,"sniper"],
    ["Night Pounce","Leap forward toward your aim.",7,"jet"]],
  "wick":[null,null,["Soul Prison","A 5s cage. Leaving deals 25 damage and slows by 20% for 1.5s.",32,"prison"]],
  "dredge":[null,null,["Abyssal Barrage","Three overlapping depth blasts across your aim line.",25,"bomb"]],
  "jet":[null,["Venom Star","Throw a piercing star that slows targets for 2s.",6,"pierce"],["Jade Tempest","Three staggered fans of throwing stars.",22,"barrage"],["Rocket Boots","Sprint for 1s at 235% speed.",8,"jet"]],
  "astra":[null,["Tidal Wall","A wave launches enemies for 0.75s.",10,"wave"],["Shellquake","Pull enemies in, then stun them with a second shockwave.",25,"slam"],["Sky Ascension","Fly for 2s with invulnerability and 55% extra speed.",16,"wave"]]
};
