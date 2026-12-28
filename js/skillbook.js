// Q, E, R and optional movement. Each entry is [name, description, cooldown, icon].
export const arsenal = {
  "rogue":[
    ["Shadow Repulsion","Repel a foe and backflip 185 away.",8,"repulse"],
    ["Shadow Clone","Form a double for 8s. It echoes 75% of M2. Recast to swap.",14,"double"],
    ["Phantom Ambush","Aim near an enemy to dive. Dash away from the marked strike to evade.",32,"ambush"],
    ["Shadow Flash","Blink 220 units in the aimed direction. Stops at cover.",7,"flash"]
  ],
  "king":[
    ["Shadowform","Faster volleys, +8% speed and 20% shorter M2 cooldown for 5s. Shots ricochet to two nearby monsters.",16,"shade"],
    ["Black Vortex","Slow by 37% for 1s. Pull and stun those still inside.",9,"singularity"],
    ["Darkfall","13 marked eruptions across 5s. Each warns for 1s and deals extra damage to airborne targets.",36,"darkfall"],
    ["Shadowstep","Become invulnerable for up to 2s. After 0.5s press Shift again to teleport up to 720 away.",6,"vortex"]],
  "corsair":[null,null,["Midnight Salvo","Stand still for up to 6s. Aim and click M1 for each of 3 shots, dealing 70% of max HP per hit. Cover blocks shots.",50,"scope"]],
  "ember":[["Cinderfall","Strike the marked area after 1s.",5.5,"eruption"],["Dragon's Breath","100° cone. Further damage breaks disorient.",9,"breath"],["Firestorm","Two seekers at 0s and 3s, each hitting for 3s at 0.25s intervals. For 7s M1 ends in a lance (36% of M2 in PvP, 55% vs crew) and M2 is locked.",38,"twister"],["Blaze Run","Run 35% faster for 2 seconds, leaving a fiery trail.",8,"jet"]],
  "hex":[
    ["Singularity","Q again to collapse the orb and pull enemies in.",7,"vortex"],
    ["Rift Needle","Pierce a line. Each successive target takes 50% more damage.",5,"pierce"],
    ["Gravity Rift","Hold R and drag. After 0.6s the rift pulls to its midpoint, then erupts.",25,"vortex"]],
  "rift":[
    ["Upheaval","Launch nearby enemies.",7.5,"vortex"],
    ["Groundbreaker","Leap and stun enemies within 130 of landing.",8,"anchor"],
    ["Shipbreaker","Wind up for 0.65s. Outer ring deals 10 less. Slow by 25% for 1.5s.",24,"hull"],
    ["Hellrush","Rush 630 and launch enemies for 0.36s. Two charges, 2s per charge.",2,"jet"]],
  "jarl":[
    ["Storm Spiral","Lift enemies in a line. Follow with Thunderfall for bonus damage while airborne.",7,"vortex"],
    ["Thunderfall","Call lightning after 1s. Casting roots you for 0.45s.",6,"arc"],
    ["Thunder God's Wrath","Channel a steerable beam. Charge for 0.4s, then strike every 0.2s for 2.4s.",34,"wrath"],
    ["Stormflight","Sprint 35% faster for 2 seconds.",8,"jet"]],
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
  "wick":[null,null,["Soul Prison","Slow by 26% for 5s. Damage each second. Breaking out costs about 6% HP before defenses.",32,"prison"]],
  "dredge":[null,null,["Abyssal Barrage","Three overlapping depth blasts across your aim line.",25,"bomb"]],
  "jet":[null,["Venom Star","Throw a piercing star that slows targets for 2s.",6,"pierce"],["Jade Tempest","Three staggered fans of throwing stars.",22,"barrage"],["Rocket Boots","Sprint for 1s at 235% speed.",8,"jet"]],
  "astra":[null,["Tidal Wall","A wave launches enemies for 0.75s.",10,"wave"],["Shellquake","Pull enemies in, then stun them with a second shockwave.",25,"slam"],["Sky Ascension","Fly for 2s with invulnerability and 55% extra speed.",16,"wave"]]
};
