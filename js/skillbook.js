// Q, E, R and optional movement. Each entry is [name, description, cooldown, icon].
export const arsenal = {
  "rogue":[
    ["Shadow Repulsion","Repel one enemy within 170 for 16 damage and a 1s stun. Backflip 185 away.",8,"repulse"],
    ["Shadow Clone","Leave a double for 8s. It fires Phantom Shot at your aim point. Recast to teleport to it.",14,"double"],
    ["Phantom Ambush","Leap to a targeted enemy within 570. Strike for 70% of their maximum HP.",45,"ambush"],
    ["Shadow Flash","Blink 220 units in the aimed direction. Stops at cover.",7,"flash"]
  ],
  "wraith":[
    ["Soul Feast","Consume all Fury to heal up to 45 HP after 0.2s.",10,"feast"],
    ["Phantom Cyclone","Spin forward for 0.4s. Hit each enemy once for 24 base damage. M1 hits refund 0.5s.",8,"vortex"],
    ["Deathless","Passive. Survive lethal damage at 1 HP for 3s. Each soul heals 8 HP at the end.",60,"curse"]],
  "king":[
    ["Shadowform","For 10s fire up to 5 bursts/s. Each shot ricochets to 3 nearby monsters. Move 15% faster and halve Dark Matter's cooldown.",15,"shade"],
    ["Black Vortex","Slow by 37% for 1s. Deal 35 damage to enemies still inside, pull them in and stun for 1.5s.",8,"singularity"],
    ["Darkfall","13 eruptions in 5s target low-HP and nearby foes. 44 damage (+10 airborne) and 0.8s stun each.",40,"darkfall"],
    ["Shadowstep","Become invulnerable for up to 2s. After 0.5s press Shift again to teleport up to 720 away.",6,"vortex"]],
  "corsair":[null,null,["Midnight Salvo","Stand still for up to 6s. Aim and click M1 for each of 3 shots, dealing 70% of max HP per hit. Cover blocks shots.",50,"scope"]],
  "ember":[["Cinderfall","After 1s, erupt in flame for 20 damage and stun enemies for 0.8s.",5,"eruption"],["Dragon's Breath","Breathe fire in a 100° cone up to 350 away. Deal 15 damage, then disorient for 2s. Further damage breaks the effect.",9,"breath"],["Firestorm","Target the on-screen enemy closest to your cursor. Two tornadoes at 0s and 3s. If the target dies, seek the nearest visible enemy · 3s on target each · 3 damage every 0.25s. For 7s, M1 fires two fireballs and an Inferno Lance. M2 locked.",40,"twister"],["Blaze Run","Run 80% faster for 2 seconds, leaving a fiery trail.",8,"jet"]],
  "hex":[
    ["Singularity","Q again to collapse the orb and pull enemies in.",7,"vortex"],
    ["Rift Needle","Pierce a line. Each successive target takes 50% more damage.",5,"pierce"],
    ["Gravity Rift","Hold R and drag. After 0.6s the rift pulls to its midpoint, then erupts.",25,"vortex"]],
  "rift":[
    ["Upheaval","Launch enemies within 160 for 0.65s, then stun for 0.3s.",7.5,"vortex"],
    ["Groundbreaker","Leap up to 450. Stun within 130 for 0.75s.",8,"anchor"],
    ["Shipbreaker","Charge 0.65s. Slam within 280 and slow by 35% for 1.5s.",20,"hull"],
    ["Hellrush","Rush 210 and launch enemies for 0.6s. Shift and Space share 2 charges.",2,"jet"]],
  "jarl":[
    ["Storm Spiral","Wide whirlwind · 19 damage · Lift for 0.95s · +10 on airborne Thunderfall.",7,"vortex"],
    ["Wind Cut","Dash through enemies. Air hits reset E and extend the next cut by 30%.",6,"blade"],
    ["Thunder God's Wrath","Stand still. Aim to steer after a 0.4s charge. 15 damage every 0.2s for 2.4s.",50,"wrath"],
    ["Stormflight","Sprint 80% faster for 2 seconds.",8,"jet"]],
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
  "wick":[null,null,["Soul Prison","Trap an area for 5s. Enemies move 40% slower and take 8 damage each second. Leaving early costs 50% of max HP, even when pulled out.",30,"prison"]],
  "dredge":[null,null,["Abyssal Barrage","Three overlapping depth blasts across your aim line.",25,"bomb"]],
  "jet":[null,["Venom Star","Throw a piercing star that slows targets for 2s.",6,"pierce"],["Jade Tempest","Three staggered fans of throwing stars.",22,"barrage"],["Rocket Boots","Sprint for 1s at 235% speed.",8,"jet"]],
  "astra":[null,["Tidal Wall","A wave launches enemies for 0.75s.",10,"wave"],["Shellquake","Pull enemies in, then stun them with a second shockwave.",25,"slam"],["Sky Ascension","Fly for 2s with invulnerability and 55% extra speed.",16,"wave"]]
};
