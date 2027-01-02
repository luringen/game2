import {campaign} from "./campaign-rules.js";

// Short cuts of the existing Dreadwake effects. Clip, gain, playback rate,
// sample duration, minimum retrigger interval and priority.
const feedbackClips={
  swing:["swing-2",.19,1.21,.33,.14,0],
  launch:["strike-1",.18,1.24,.26,.15,0],
  critical:["storm-bolt-2",.40,1.22,.32,.13,3],
  mob:["mob-tap",.57,1,.21,.115,1],
  gold:["purse",.73,1,.406,.19,4],
  campCoins:["camp-coins",.68,1,.294,.16,4],
  plunder:["plunder",.70,1,.675,.29,5],
  ...Object.fromEntries([1,2,3,4,5].map(i=>["kill"+i,["takedown-"+i,.86,1,Infinity,.10,6]])),
  mend:["mend",.33,1,.31,.16,4],
  rebirth:["respawn",.48,1,.882,.45,5]
};

// Short healing transient, rendered once per audio context.
function mend(ctx,length){
  const [base,sweep,decay]=[380,490,14];
  const buffer=ctx.createBuffer(1,Math.ceil(length*ctx.sampleRate),ctx.sampleRate);
  const samples=buffer.getChannelData(0);
  for(let i=0;i<samples.length;i++){
    const t=i/ctx.sampleRate;
    const phase=2*Math.PI*(base*t+sweep*(t+Math.expm1(-10*t)/10));
    const env=Math.min(t*280,1)*Math.exp(-t*decay);
    samples[i]=env*(.65*Math.sin(phase)+.23*Math.sin(phase*1.516)+.12*Math.sin(phase*2.71));
  }
  return buffer;
}

export const stormFade=(t,duration=40)=>Math.max(0,Math.min(1,(duration-t)/3));

const tempestClips=["thunderpiercer","storm-spiral","storm-beam"];

const ghostClips=[
  "swing-1","swing-2","swing-3","shockwave","upheaval","groundbreaker","shipbreaker","hellrush","veil-step"
];

const heroClips={
  rogue:["bolt","phantom","repulse","clone","swap","ambush","execute","flash","dash"],
  dreadbeard:["shot"],
  siren:["tide-lance","q","e","r","move"],
  shadowgem:["arrow","starflight","snare","bind","meteor-rain","meteor"],
  amora:["kiss","spiral","heartfall","bloom","soulmates","rush"]
};

// Keep one event per attack. Alternate the actual takes, including impacts
// scheduled together for a volley, before applying the existing pitch variation.
const takeCounts={
  "dreadbeard-shot":2, "siren-tide-lance":3, "rogue-phantom":2,
  "shadowgem-arrow":3, "shadowgem-meteor":3, "amora-kiss":2
};
// Local casts only. Match short-term levels across kits while keeping the
// wind-up, release and tails within each recording intact. Remote casts use
// their own measured excerpts and distance falloff in nearby-audio.js.
const castGain={
  34:1.75,38:.54,"dreadbeard-shot":.8,"siren-tide-lance":1.18,
  shockwave:1.65,"crescent-lance":1.18,"thunderpiercer":.83,"storm-spiral":.78,
  "storm-beam":.93,"siren-e":1.26,"siren-move":1.18,"siren-q":1.12,
  "rogue-execute":.8,"dragon-breath":.9,"amora-soulmates":.9,
  "shadowgem-bind":.84,"hook-catch":.8
};

// Keep the signal linear below the loudest overlaps. Only round peaks
// when several casters, a takedown and the Trial score coincide.
function peakGuard(ctx){
  const guard=ctx.createWaveShaper();
  guard.curve=Float32Array.from({length:2049},(_,i)=>{
    const x=i/1024-1,a=Math.abs(x);
    return a<=.62?x:Math.sign(x)*(.62+.31*Math.tanh((a-.62)/.31));
  });
  return guard;
}
const heroFiles=Object.entries(heroClips).flatMap(([hero,names])=>
  names.flatMap(name=>{
    const key=hero+"-"+name;
    return Array.from({length:takeCounts[key]??1},(_,i)=>{
      const suffix=i?"-"+(i+1):"";
      const version=hero==="rogue"?5:key==="siren-tide-lance"?8:4;
      return [key+suffix,hero+"/"+name+suffix+".wav?v="+version];
    });
  })
);

function envGain(ctx, time, duration, peak) {
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, time);
  gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), time + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);
  return gain;
}

// Stopping mid-wave creates a click. Hold the current envelope (including
// an in-progress attack) and release on the audio clock, not the next frame.
function release(level) {
  const now=level.context.currentTime, gain=level.gain;
  if(gain.cancelAndHoldAtTime)gain.cancelAndHoldAtTime(now);
  else{
    const value=gain.value;
    gain.cancelScheduledValues(now);
    gain.setValueAtTime(value,now);
  }
  gain.setTargetAtTime(0,now,.003);
  return now+.03;
}

function stopCue(node) {
  if(!node)return;
  const end=release(node.level);
  node.stop?.(end);
}

export class Sfx {
  rewind(step,volume){
    const ctx=this.ctx;
    if(!ctx||!this.master)return;
    const start=Math.max(ctx.currentTime,this.nextBlink||0);
    this.nextBlink=start+.072;
    const pitch=[659,554,440,330][step];
    for(const ratio of [1,2.01]){
      const osc=ctx.createOscillator(),gain=envGain(ctx,start,.115,.14*volume/ratio);
      osc.frequency.setValueAtTime(pitch*ratio*.46,start);
      osc.frequency.exponentialRampToValueAtTime(pitch*ratio*1.52,start+.038);
      osc.frequency.exponentialRampToValueAtTime(pitch*ratio,start+.092);
      osc.connect(gain);gain.connect(this.master);osc.start(start);osc.stop(start+.12);
    }
  }

  constructor() {
    this.feedbackVoices=new Set();
    this.feedbackTimes=new Map();
    this.buffers=Object.create(null);
    this.nextTake=Object.create(null);
    this.ctx = null;
    this.master = null;
    this.noise = null;
    this.voices = {
      saber: this.makeClip("sfx/lightsaber-clash-04.mp3"),
      equip: this.makeClip("sfx/equip.mp3"),
    };
    this.voicesReady = false;
    this.musicMuteOverride = null;
    this.trialMusic = null;
    this.musicVolume = 0.4;
    this.backgroundPaused=false;
    this.music=new Audio("sfx/update/theme.mp3");
    this.music.preload="none";
    this.music.loop=true;
    this.music.volume=this.musicVolume;
    this.tap=this.makeClip("sfx/update/HelmClick.wav");
    this.tap.volume=.43;
  }

  // The lobby theme starts muted. The Trial has its own score, audible by
  // default unless the player has explicitly muted music.
  get musicMuted() {
    return this.musicMuteOverride ?? !this.trialMusic;
  }

  setMusicVolume(amount) {
    this.musicVolume = Math.max(0, Math.min(1, amount));
    if (this.music) this.music.volume = this.musicVolume;
    if (this.trialMusic) this.trialMusic.volume.gain.value = this.musicMuted ? 0 : this.musicVolume;
  }

  startTrialMusic(buffer,elapsed,voiceEnd) {
    const ctx=this.ctx;
    if(this.trialMusic||!buffer||!ctx||!this.master)return;
    // Skip the MP3's leading silence. Negative elapsed schedules the downbeat
    // on the audio clock instead of waiting for another server snapshot.
    const offset=Math.max(0,elapsed),when=ctx.currentTime+Math.max(0,-elapsed);
    const seek=.4+offset;
    if(seek>=buffer.duration)return;
    const source=ctx.createBufferSource(),mix=ctx.createGain(),volume=ctx.createGain();
    source.buffer=buffer;
    source.connect(mix);mix.connect(volume);volume.connect(this.master);
    this.trialMusic={source,volume};
    volume.gain.value=this.musicMuted?0:this.musicVolume;
    // Keep the voice in front, then bring up the score as the pirates scatter.
    const level=t=>.4+.34*Math.min(1,Math.max(0,(t-voiceEnd)/.55));
    mix.gain.setValueAtTime(0,when);
    mix.gain.linearRampToValueAtTime(level(offset+.025),when+.025);
    if(offset+.025<voiceEnd)mix.gain.setValueAtTime(.4,when+voiceEnd-offset);
    if(offset+.025<voiceEnd+.55)mix.gain.linearRampToValueAtTime(.74,when+voiceEnd+.55-offset);
    source.start(when,seek);
  }

  stopTrialMusic() {
    if(!this.trialMusic)return;
    const {source,volume}=this.trialMusic,now=this.ctx.currentTime;
    this.trialMusic=null;
    volume.gain.setValueAtTime(volume.gain.value,now);
    volume.gain.linearRampToValueAtTime(0,now+.18);
    source.stop(now+.18);
  }

  cinematic(slow,t,duration){
    const c=this.ctx;if(!c||!this.filter)return;
    const now=c.currentTime;
    if(this.slow!==slow){
      this.slow=slow;
      this.filter.frequency.setTargetAtTime(slow?1050:20000,now,.08);
    }
    if(t==null||t<4.5){
      if(this.wind){this.wind.stop(release(this.windLevel));this.wind=null}
      this.creakAt=0;return;
    }
    if(!this.wind){
      const noise=c.createBufferSource(),bp=c.createBiquadFilter(),level=c.createGain();
      noise.buffer=this.noise;noise.loop=true;noise.playbackRate.value=.56;
      bp.type="bandpass";bp.frequency.value=460;bp.Q.value=.75;
      level.gain.value=0;noise.connect(bp);bp.connect(level);level.connect(this.master);
      noise.start();this.wind=noise;this.windLevel=level;
      this.rumble();
    }
    this.windLevel.gain.setTargetAtTime(.32*stormFade(t,duration)*(.77+.22*Math.sin(t*2)),now,.23);
    if(!(t<this.creakAt)){
      this.creakAt=t+3.4;
      for(let j=0;j<6;j++){
        const o=c.createOscillator(),start=now+j*.06;
        o.type="triangle";o.frequency.value=180+j*13;
        const v=envGain(c,start,.17,.055);
        o.connect(v);v.connect(this.master);o.start(start);o.stop(start+.18);
      }
    }
  }

  rumble(){
    const c=this.ctx;if(!c)return;
    const t=c.currentTime;
    for(const hz of [48,69,105]){
      const o=c.createOscillator(),v=envGain(c,t,2.2,.23);
      o.type="sawtooth";o.frequency.setValueAtTime(hz,t);
      o.frequency.linearRampToValueAtTime(hz*1.6,t+.45);
      o.frequency.exponentialRampToValueAtTime(29,t+2);
      const low=c.createBiquadFilter();low.frequency.value=188;
      o.connect(low);low.connect(v);v.connect(this.master);o.start(t);o.stop(t+2.25);
    }
    const src=c.createBufferSource(),v=envGain(c,t,1.8,.72);
    src.buffer=this.noise;src.loop=true;src.playbackRate.value=.34;
    const low=c.createBiquadFilter();low.frequency.value=340;
    src.connect(low);low.connect(v);v.connect(this.master);src.start(t);src.stop(t+1.85);
  }

  cue(i,offset=0,when=0) {
    if(!this.buffers[i])return;
    const c=this.ctx, node=c.createBufferSource();
    node.buffer=this.buffers[i];
    node.playbackRate.value=this.slow ? .68 : 1;
    node.loop=i===5;
    node.level=c.createGain();
    node.level.gain.value=i==="anchor" ? .75 : i==="last-bell" ? .53 : i===5 ? .85 : i===25||i===26 ? .58 : .4;
    if(i>=30)node.level.gain.value=1;
    node.connect(node.level);
    node.level.connect(this.output);
    const start=Math.max(c.currentTime,when),seek=i===9?.5:offset;
    const duration=Math.min(i===4?.65:Infinity,(node.buffer.duration-seek)/node.playbackRate.value);
    if(duration<=0)return;
    const level=node.level.gain,peak=level.value;
    level.setValueAtTime(0,start);
    level.linearRampToValueAtTime(peak,start+Math.min(.002,duration*.25));
    if(!node.loop){
      level.setValueAtTime(peak,start+duration-Math.min(.008,duration*.5));
      level.linearRampToValueAtTime(0,start+duration);
    }
    node.start(start,seek);
    if(i===4)node.stop(start+duration);
    return node;
  }

  phaseSound(phase,remaining=5){
    if(phase==="chase"||phase==="freeze")this.prepareMatch();
    const when=(this.ctx?.currentTime||0)+.015;
    this.inBoss=phase==="chase";
    if(!this.inBoss){
      stopCue(this.boss);
      this.boss=null;
    }else if(!this.boss)this.boss=this.cue(5,0,when);
    stopCue(this.sequence);
    this.sequence=null;
    this.pauseBackground(phase!=="hub");
    if(phase==="freeze"&&this.ctx){
      // A ratcheting wheel speeds up into a brass chord at the reveal.
      const ctx=this.ctx, bus=ctx.createGain(), end=ctx.currentTime+remaining;
      bus.connect(this.master);
      const note=(at,hz,length,volume,type)=>{
        if(at<ctx.currentTime)return;
        const osc=ctx.createOscillator(), gain=envGain(ctx,at,length,volume);
        osc.type=type;
        osc.frequency.setValueAtTime(hz,at);
        osc.frequency.exponentialRampToValueAtTime(hz*.75,at+length);
        osc.connect(gain);gain.connect(bus);
        osc.start(at);osc.stop(at+length);
      };
      for(let t=0;t<4.82;t+=.245-.039*t){
        note(end-5+t,460+t*130,.067,.25,"triangle");
        note(end-5+t,96+t*12,.12,.32,"sine");
      }
      for(const hz of [196,294,392,494])note(end-.165,hz,.165,.22,"triangle");
      // These short oscillators already have individual stop times.
      this.sequence={level:bus};
      return;
    }
    const i={chase:6}[phase];
    if(i!=null)this.sequence=this.cue(i,0,when);
  }

  golden(){
    this.boom();
    this.laserShot(true);
    this.pulse(78,.42,.42);
  }

  pauseBackground(active) {
    if (this.backgroundPaused===active) return;
    this.backgroundPaused=active;
    if(active)this.music.pause();
    else this.startMusic();
  }

  // Each phase follows its animation clock, including after a slow login.
  async sealMotion(phase,animation){
    const c=this.ctx;
    if(!c)return;
    if(phase==="open"){
      this.brush(.58,235,2850,.37);
      this.brush(.56,2450,180,.33,.06);
    }
    const buffer=await this.shutterClips?.[phase==="open"?"open":"close"];
    if(!buffer)return;
    if(c.state==="suspended")await c.resume().catch(()=>{});
    if(c.state!=="running"||animation.playState!=="running")return;
    const elapsed=animation.currentTime/1000,now=c.currentTime;
    const duration=animation.effect.getTiming().duration/1000;
    if(phase==="close"||phase==="sealed"){
      // One recording, split just before the impact. Only the frame that
      // lights the eyes can trigger the lock, even during a slow first load.
      const impact=.505,sliding=phase==="close";
      const rate=sliding?impact/duration:1;
      // The document timeline can still show the last frame during decoding.
      const age=sliding&&animation.startTime!=null?Math.max(elapsed,(performance.now()-animation.startTime)/1000):elapsed;
      const offset=sliding?age*rate:impact;
      const length=sliding?duration-age:buffer.duration-impact;
      if(length<.012)return;
      const src=c.createBufferSource(),level=c.createGain();
      src.buffer=buffer;
      src.playbackRate.value=rate;
      level.gain.setValueAtTime(0,now);
      level.gain.linearRampToValueAtTime(.64,now+.006);
      if(sliding){
        level.gain.setValueAtTime(.64,now+length-.006);
        level.gain.linearRampToValueAtTime(0,now+length);
      }
      src.connect(level).connect(this.master);
      src.start(now,offset,length*rate);
      return;
    }
    // Seek into both the recording and its envelope if decoding took a frame.
    const glide=(offset,rate,attack,length,volume,hz,endPan)=>{
      if(elapsed+.005>=length)return;
      const src=c.createBufferSource(),tone=c.createBiquadFilter(),level=c.createGain(),side=c.createStereoPanner();
      const end=now+length-elapsed;
      src.buffer=buffer;
      src.playbackRate.value=rate;
      tone.frequency.value=hz;
      side.pan.setValueAtTime(endPan*elapsed/length,now);
      side.pan.linearRampToValueAtTime(endPan,end);
      const at=elapsed+.005;
      level.gain.setValueAtTime(0,now);
      level.gain.linearRampToValueAtTime(volume*Math.min(at/attack,(length-at)/(length-attack)),now+.005);
      if(at<attack)level.gain.linearRampToValueAtTime(volume,now+attack-elapsed);
      level.gain.linearRampToValueAtTime(0,end);
      src.connect(tone).connect(side).connect(level).connect(this.master);
      src.start(now,offset+elapsed*rate);
      src.stop(end);
    };
    glide(.05,.86,duration*.3,duration,.49,3500,-.84);
    glide(.12,.57,duration*.39,duration,.46,2200,.84);
  }

  fighterHover(){
    const t=this.ctx?.currentTime;
    if(t==null||t<this.nextHover)return;
    this.nextHover=t+.07;
    this.playEffect("brass",.14,{fadeAt:.05});
    this.thump(820,610,.09,.037);
  }

  fighterSelect(){
    this.unlock();
    this.playEffect("latch",.44,{fadeAt:.21});
    this.thump(171,43,.32,.4);
    this.brush(.23,1900,240,.26);
    this.thump(665,643,.38,.06);
  }

  menuSound(){
    this.unlock();
    this.tap.currentTime=0;
    this.tap.play().catch(()=>{});
  }

  startMusic() {
    if (this.backgroundPaused || this.trialMusic || this.musicMuted || !this.music.paused) return;
    const pending = this.music.play();
    if (pending && pending.catch) pending.catch(() => {});
  }

  matchCue(name) {
    stopCue(this.results);
    this.results=name?this.cue(name):null;
  }

  toggleMusic() {
    this.musicMuteOverride = !this.musicMuted;
    this.setMusicVolume(this.musicVolume);
    if (this.musicMuted) {
      this.music.pause();
      return;
    }
    this.startMusic();
  }

  makeClip(src) {
    const audio = new Audio(src);
    audio.preload = "auto";
    return audio;
  }

  prepareMatch(){
    if(!this.ctx)return;
    return this.matchReady??=Promise.all([
      ...this.matchClips.map(([id,path])=>this.loadClip(id,path)),
      ...[5,6].map(id=>this.loadClip(id,"update/"+id+".mp3"))
    ]).then(()=>{if(this.inBoss&&!this.boss)this.boss=this.cue(5)});
  }

  async loadClip(id,path){
    try{
      const r=await fetch("sfx/"+path,{priority:id==="brass"||id==="oak"?"high":"low"});
      this.buffers[id]=await this.ctx.decodeAudioData(await r.arrayBuffer());
    }catch{console.warn("Missing clip",path)}
  }

  unlock() {
    this.startMusic();
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    if (!this.ctx) {
      const ctx = new AudioCtx();
      this.ctx = ctx;
      const loadMenu=name=>fetch("sfx/update/"+name+".wav")
        .then(r=>r.arrayBuffer()).then(data=>ctx.decodeAudioData(data))
        .catch(()=>console.warn("Missing menu sound",name));
      this.shutterClips={
        close:loadMenu("SkullClose"),
        open:loadMenu("SkullLatch")
      };
      this.shutterClips.open.then(buffer=>this.buffers.latch=buffer);
      this.matchClips=[
        ...["last-bell","treasure","anchor"].map(name=>[name,"finish/"+name+".wav"]),
        ["health-potion","health/potion.wav"],["purse","feedback/purse.wav"],
        ["plunder","feedback/plunder.wav"],["camp-coins","feedback/camp-coins.wav"],
        ["respawn","feedback/respawn.wav"],
        ...[1,2,3,4,5].map(i=>["takedown-"+i,"feedback/takedown-"+i+".wav?v=2"])
      ];
      // The practice range on the ship still needs casts and hit feedback.
      for(const [i,path] of [
        ["portal","portal.mp3"],
        ["oak","update/OakTap.wav"],["brass","update/HelmClick.wav"],
        [33,"update/Wick-Triple.wav"],
        [34,"update/Dash1-solo.wav"],[35,"update/Star-Tide.wav"],
        [36,"update/floraphonic-fireball-whoosh-1-179125.mp3"],[37,"update/floraphonic-fireball-whoosh-2-179126.mp3"],
        [38,"update/yodguard-fire-magic-6-378641.mp3"],
        ["dragon-breath","ember/dragon-breath.wav"],
        ["mob-tap","feedback/tap.wav"],
        ["inferna-beam","ember/inferna-beam.wav"],
        ["cinderfall-descent","ember/cinderfall-descent.wav"],
        ["cinderfall-impact","ember/cinderfall-impact.wav"],
        ...heroFiles.filter(([id])=>!id.startsWith("amora-")),
        ["soul-prison","wick/soul-prison.wav"],
        ["crescent-lance","wick/crescent-lance.wav"],
        ["hook-cast","wick/hook-cast.wav"],
        ["hook-catch","wick/hook-catch.wav"],
        ...["strike-1","storm-bolt-2","gather","thunderfall","stormflight","slipstream"]
          .map(name=>[name,"tempest/"+name+".wav"]),
        ...ghostClips.map(name=>[name,"ghoststep/"+name+".wav"]),
        ...tempestClips.map(name=>[name,"tempest/lightning/"+name+".wav"])
      ]){
        this.loadClip(i,path);
      }
      const clips={25:"arc-pulse",26:"void-strike"};
      for(const i of [1,4,7,23,24,25,26])this.loadClip(i,"update/"+(clips[i]??i)+".mp3");
      this.master = ctx.createGain();
      this.master.gain.value = 0.55*(this.gameVolume??1);
      this.filter=ctx.createBiquadFilter();this.filter.frequency.value=20000;
      this.output=peakGuard(ctx);
      this.master.connect(this.filter);
      this.filter.connect(this.output);
      this.output.connect(ctx.destination);
      const len = Math.floor(ctx.sampleRate * 0.25);
      const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      this.noise = buffer;
    }
    if (["suspended","interrupted"].includes(this.ctx.state)) {
      this.ctx.resume().catch(() => {}); // Retry on the next gesture.
    }
    if (this.voicesReady) return;
    this.voicesReady = true;
    for (const audio of Object.values(this.voices)) {
      audio.volume = 0.001;
      const pending = audio.play();
      if (pending && pending.then) {
        pending.then(() => {
          if (audio.dataset.live === "1") return;
          audio.pause();
          audio.currentTime = 0;
          audio.volume = 1;
        }).catch(() => {
          audio.volume = 1;
        });
      }
    }
  }

  playClip(audio, delayMs = 0, volume = 1) {
    const start = () => {
      audio.dataset.live = "1";
      audio.volume = volume;
      audio.currentTime = 0;
      audio.play().catch(() => {});
    };
    if (delayMs > 0) window.setTimeout(start, delayMs);
    else start();
  }

  equip() {
    this.playClip(this.voices.equip);
  }

  rewind() {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(180, t);
    osc.frequency.exponentialRampToValueAtTime(980, t + 0.22);
    const gain = envGain(ctx, t, 0.28, 0.2);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(t);
    osc.stop(t + 0.3);
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const noiseGain = envGain(ctx, t, 0.2, 0.14);
    const band = ctx.createBiquadFilter();
    band.type = "bandpass";
    band.frequency.setValueAtTime(400, t);
    band.frequency.exponentialRampToValueAtTime(2200, t + 0.2);
    src.connect(band);
    band.connect(noiseGain);
    noiseGain.connect(this.master);
    src.start(t);
    src.stop(t + 0.22);
  }

  dodge(look) {
    if(look==="rogue")return this.playEffect("rogue-dash",.74);
    this.playEffect(look==="jarl"?"slipstream":34);
  }

  soulGrapple(attached){
    this.playEffect("hook-cast",.87,{offset:.036,rate:.90});
    if(attached)this.playEffect("hook-catch",.47,{delay:.16,rate:.91});
  }

  // A low D drone, glass partials and filtered noise. Schedule on the audio
  // clock so individual attacks and tails stay smooth at low frame rates.
  kingCast(action){
    const c=this.ctx;
    if(!c)return;
    const note=(start,end,length,volume,delay=0,attack=.012)=>{
      const t=c.currentTime+delay,voice=c.createOscillator(),gain=c.createGain();
      voice.frequency.setValueAtTime(start,t);
      voice.frequency.exponentialRampToValueAtTime(end,t+length);
      gain.gain.setValueAtTime(.0001,t);
      gain.gain.linearRampToValueAtTime(volume,t+attack);
      gain.gain.exponentialRampToValueAtTime(.0001,t+length);
      voice.connect(gain).connect(this.master);
      voice.start(t);voice.stop(t+length);
    };
    // Filtered noise with separate onset and decay for each layer.
    const air=(from,to,length,peak,attack,delay=0,q=.65)=>{
      const t=c.currentTime+delay,src=c.createBufferSource(),filter=c.createBiquadFilter(),gain=c.createGain();
      src.buffer=this.noise;src.loop=true;
      filter.type="bandpass";filter.Q.value=q;
      filter.frequency.setValueAtTime(from,t);
      filter.frequency.exponentialRampToValueAtTime(to,t+length);
      gain.gain.setValueAtTime(0,t);
      gain.gain.linearRampToValueAtTime(peak,t+attack);
      gain.gain.exponentialRampToValueAtTime(.0001,t+length);
      src.connect(filter).connect(gain).connect(this.master);
      src.start(t,Math.random()*.2);src.stop(t+length);
    };
    switch(action){
      case "matter":
        this.brush(.43,1870,90,.32);
        this.thump(153,39,.51,.23);
        note(350,55,.52,.11,.025,.048);
        note(512,73,.41,.057,.032,.066);
        break;
      case "gather":
        air(182,920,1.08,.24,.84,0,1.6);
        note(110,55,1.14,.11,0,.79);
        note(146.83,110,1.08,.06,0,.74);
        break;
      case "collapse":
        air(930,75,.48,.28,.04);
        note(147,42,.49,.22,.006,.037);
        break;
      case "darkCharge":
        air(200,640,1.09,.135,.82,0,1.5);
        note(73.42,110,1.12,.08,0,.72);
        note(110,146.83,1.1,.043,.04,.68);
        break;
      case "fall":
        air(230,970,.49,.19,.09,0,1.3);
        air(760,95,.65,.16,.053,.08);
        note(124,42,.52,.185,0,.024);
        note(110,220,.61,.056,.022,.13);
        break;
      case "shade":
        this.brush(1.22,1700,74,.24);
        for(const hz of [73.42,110,174.61,220])note(hz*1.35,hz,1.8,.075,0,.19);
        break;
      case "sink":
        note(175,41,.24,.135,0,.052);note(350,55,.21,.045,0,.035);
        air(1180,93,.25,.25,.035);
        break;
      case "rise":
        note(46,147,.31,.14,0,.074);note(110,440,.26,.055,0,.093);
        air(170,1820,.28,.21,.06);
        break;
    }
  }

  powerup() {
    if(!this.buffers[35])return this.chime([440,659,880]);
    this.playEffect(35);
  }

  // One shared retrigger limit for cleaves, bounced shots and PvP damage ticks.
  confirmHit(damage,heavy=false){
    if(damage>0)this.feedback("mob",heavy||damage>=campaign.effects.heavyDamage?1.13:1);
  }

  feedback(kind,volume=1,delay=0){
    const ctx=this.ctx;
    if(!ctx||ctx.state!=="running"||volume<=0)return;
    const [key,gain,rate,length,interval,priority]=feedbackClips[kind];
    if(key==="mend")this.buffers[key]??=mend(ctx,length);
    const buffer=this.buffers[key],now=ctx.currentTime;
    if(!buffer||now<(this.feedbackTimes.get(kind)??0))return;
    const {effects}=campaign,voices=this.feedbackVoices;
    const takedown=key.startsWith("takedown-");
    // Let the full stereo clip ring out between kills. A rapid follow-up
    // replaces the previous tail instead of summing two bass transients.
    if(takedown)for(const voice of voices){
      if(!voice.takedown)continue;
      voice.node.stop(release(voice.gain));
      voices.delete(voice);
    }
    // Let a kill or bounty cut through a crowd without stacking hits.
    if(voices.size>=effects.voices){
      let quiet;
      for(const voice of voices){
        if(voice.priority<(quiet?.priority??priority))quiet=voice;
      }
      if(!quiet)return;
      release(quiet.gain);
      quiet.node.stop(now+.018);
      voices.delete(quiet);
    }
    this.feedbackTimes.set(kind,now+interval);
    const node=ctx.createBufferSource(),level=ctx.createGain();
    node.buffer=buffer;
    const pitch=takedown?1:rate*(1+(Math.random()*2-1)*effects.pitchVariation);
    node.playbackRate.value=pitch;
    const start=now+delay,end=start+Math.min(length,buffer.duration)/pitch;
    const peak=volume*gain*effects.volume*(takedown?1:.93+Math.random()*.14);
    level.gain.setValueAtTime(0,start);
    level.gain.linearRampToValueAtTime(peak,start+.003);
    level.gain.setValueAtTime(peak,end-.044);
    level.gain.linearRampToValueAtTime(0,end);
    node.connect(level);level.connect(this.master);
    const voice={node,gain:level,priority,takedown};
    voices.add(voice);
    node.onended=()=>voices.delete(voice);
    node.start(start);node.stop(end);
    return true;
  }

  fireball(alternate,volume=1) {
    const index=alternate?37:36;
    this.playEffect(this.buffers[index]?index:alternate?36:37,volume*.7);
  }

  infernoLance(volume=1) {
    // The effect decays in one second. Fade out the long noise floor.
    this.playEffect(38,volume*.76,{fadeAt:1});
  }

  playEffect(index,volume=1,{fadeAt,offset=0,interruptible=false,delay=0,rate=1,pan}={}) {
    if(pan==null)volume*=castGain[index]??1;
    let buffer=this.buffers[index];
    // Distant casts should not advance the local player's take sequence.
    const count=pan==null&&takeCounts[index];
    if(count&&volume>0){
      // The first cast can arrive before all the alternate WAVs have loaded.
      for(let i=0;i<count;i++){
        const take=this.nextTake[index]??1;
        this.nextTake[index]=take%count+1;
        buffer=this.buffers[take===1?index:index+"-"+take];
        if(buffer)break;
      }
    }
    if(!buffer||offset>=buffer.duration||volume<=0)return;
    const source=this.ctx.createBufferSource();
    source.buffer=buffer;
    const start=this.ctx.currentTime+delay;
    if(rate!==1)source.playbackRate.value=rate;
    let gain,output=this.master;
    if(pan!=null&&this.ctx.createStereoPanner){
      output=this.ctx.createStereoPanner();
      output.pan.value=pan;
      output.connect(this.master);
    }
    if(volume===1&&fadeAt==null&&!offset&&!interruptible)source.connect(output);
    else{
      gain=this.ctx.createGain();
      gain.gain.value=volume;
      if(offset){
        gain.gain.setValueAtTime(0,start);
        gain.gain.linearRampToValueAtTime(volume,start+.012);
      }
      if(fadeAt!=null){
        const fade=start+fadeAt;
        gain.gain.setValueAtTime(volume,fade);
        gain.gain.linearRampToValueAtTime(0,fade+.25);
      }
      source.connect(gain);gain.connect(output);
    }
    source.start(start,offset);
    if(fadeAt!=null)source.stop(start+fadeAt+.25);
    if(interruptible)return ()=>{
      const now=this.ctx.currentTime;
      gain.gain.cancelScheduledValues(now);
      gain.gain.setTargetAtTime(0,now,.018);
      source.stop(now+.09);
    };
  }

  shotgun(volume=1) {
    if(!this.ctx)return;
    const buffer=this.buffers[33];
    if(!buffer){
      // Same three Wick pulses while the sample is loading.
      for(const hz of [260,245,275])this.pulse(hz,.09,.11*1.45*volume);
      return;
    }
    const node=this.ctx.createBufferSource(),gain=this.ctx.createGain();
    node.buffer=buffer;
    gain.gain.value=volume;
    node.connect(gain);gain.connect(this.master);
    node.start();
  }

  shoot(volume = 1) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = "triangle";
    const start = 460 + Math.random() * 90;
    osc.frequency.setValueAtTime(start, t);
    osc.frequency.exponentialRampToValueAtTime(150, t + 0.09);
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(2200, t);
    const gain = envGain(ctx, t, 0.1, 0.22 * volume);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    osc.start(t);
    osc.stop(t + 0.11);

    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const noiseGain = envGain(ctx, t, 0.045, 0.28 * volume);
    const highpass = ctx.createBiquadFilter();
    highpass.type = "highpass";
    highpass.frequency.value = 700;
    src.connect(highpass);
    highpass.connect(noiseGain);
    noiseGain.connect(this.master);
    src.start(t);
    src.stop(t + 0.05);
  }

  heal() {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(520, t);
    osc.frequency.exponentialRampToValueAtTime(880, t + 0.12);
    const gain = envGain(ctx, t, 0.18, 0.2);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(t);
    osc.stop(t + 0.2);

    const osc2 = ctx.createOscillator();
    osc2.type = "sine";
    osc2.frequency.setValueAtTime(784, t + 0.06);
    osc2.frequency.exponentialRampToValueAtTime(1174, t + 0.16);
    const gain2 = envGain(ctx, t + 0.06, 0.16, 0.12);
    osc2.connect(gain2);
    gain2.connect(this.master);
    osc2.start(t + 0.06);
    osc2.stop(t + 0.24);
  }

  splinter(volume){
    const c=this.ctx;
    if(!c||!this.noise||volume<=0)return;
    this.pulse(148,.19,.23*volume);
    for(const [delay,hz] of [[0,1450],[.026,2850],[.061,810]]){
      const t=c.currentTime+delay,src=c.createBufferSource(),filter=c.createBiquadFilter();
      src.buffer=this.noise;
      filter.type="bandpass";filter.frequency.value=hz;filter.Q.value=1.6;
      const gain=envGain(c,t,.094,.36*volume);
      src.connect(filter);filter.connect(gain);gain.connect(this.master);
      src.start(t);src.stop(t+.1);
    }
  }

  crack() {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = "square";
    osc.frequency.setValueAtTime(180, t);
    osc.frequency.exponentialRampToValueAtTime(60, t + 0.12);
    const gain = envGain(ctx, t, 0.12, 0.16);
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 900;
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    osc.start(t);
    osc.stop(t + 0.13);
  }

  boom() {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(140, t);
    osc.frequency.exponentialRampToValueAtTime(40, t + 0.28);
    const gain = envGain(ctx, t, 0.3, 0.4);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(t);
    osc.stop(t + 0.32);
  }

  whoosh() {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(220, t);
    osc.frequency.exponentialRampToValueAtTime(880, t + 0.18);
    const gain = envGain(ctx, t, 0.18, 0.12);
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 1400;
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    osc.start(t);
    osc.stop(t + 0.2);
  }

  zip() {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(880, t);
    osc.frequency.exponentialRampToValueAtTime(220, t + 0.22);
    const gain = envGain(ctx, t, 0.22, 0.16);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(t);
    osc.stop(t + 0.24);
  }

  brush(duration,from,to,volume,delay=0){
    const c=this.ctx;
    if(!c||!this.noise)return;
    const t=c.currentTime+delay,src=c.createBufferSource(),band=c.createBiquadFilter();
    src.buffer=this.noise;src.loop=true;
    band.type="bandpass";band.Q.value=.85;
    band.frequency.setValueAtTime(from,t);
    band.frequency.exponentialRampToValueAtTime(to,t+duration);
    src.connect(band).connect(envGain(c,t,duration,volume)).connect(this.master);
    src.start(t);src.stop(t+duration);
  }

  thump(hz,end,duration,volume){
    const c=this.ctx;
    if(!c)return;
    const t=c.currentTime,o=c.createOscillator();
    o.frequency.setValueAtTime(hz,t);
    o.frequency.exponentialRampToValueAtTime(end,t+duration);
    o.connect(envGain(c,t,duration,volume)).connect(this.master);
    o.start(t);o.stop(t+duration);
  }

  eclipseCast(slot,volume){
    if(!this.ctx)return;
    if(slot==="s"){
      // A struck bowl. Close, slightly detuned modes beat over the low tail.
      const c=this.ctx,t=c.currentTime;
      this.thump(131,61,.64,.14*volume);
      this.brush(.82,1700,220,.072*volume);
      for(const [hz,life,gain] of [[292,3,.066],[294.3,2.7,.045],[764,1.9,.038],[1365,1.14,.026],[2183,.55,.013]]){
        const o=c.createOscillator();
        o.frequency.value=hz;
        o.connect(envGain(c,t,life,gain*volume)).connect(this.master);
        o.start(t);o.stop(t+life);
      }
    }else if(slot==="r"){
      this.brush(.74,315,2840,.15*volume);
      this.brush(.54,2400,156,.21*volume,.1);
      this.thump(164,38,.68,.29*volume);
      this.thump(76,44,1.05,.14*volume);
    }else if(slot==="e"||slot==="move"||slot==="flip"){
      this.brush(.32,320,4600,.18*volume);
      this.brush(.26,3200,610,.11*volume,.115);
    }else if(slot==="q")this.jadeSweep(volume);
    else this.brush(.17,530,2480,.08*volume);
  }

  eclipseImpact(slot,volume,swing){
    if(slot==="a"){
      if(swing!=null)this.jadeStrike(swing,true,volume);
      this.thump(swing===1?138:164,52,.16,.135*volume);
      this.brush(.076,2600,720,.064*volume);
      return;
    }
    const force=(slot==="e"?1:.76)*volume;
    this.brush(.26,4200,185,.24*force);
    this.thump(243,44,.32,.27*force);
    this.thump(95,40,.51,.13*force);
  }

  jadeStrike(swing,landed,volume){
    // One attack transient per contact frame. A miss only displaces air.
    const kick=swing===2, pitch=swing===0?1.1:.93;
    this.brush(kick?.165:.085,kick?2400:3400*pitch,kick?235:430,
      (landed?.17:.075)*volume);
    if(!landed)return;
    if(kick)this.thump(205,51,.18,.22*volume);
    else this.thump(310*pitch,91*pitch,.105,.15*volume);
  }

  jadeSweep(volume){
    this.brush(.24,320,3700,.12*volume);
    this.brush(.18,4400,390,.18*volume,.17);
    this.thump(235,78,.14,.10*volume);
  }

  impact(volume=1){
    const v=.94+Math.random()*.12;
    this.thump(320*v,103*v,.135,.115*volume);
    this.thump(710*v,395*v,.076,.044*volume);
    this.brush(.108,2100*v,490,.15*volume);
  }

  hook(travel=.28,volume=1){
    this.thump(290,85,.17,.135*volume);
    this.brush(.11,1700,420,.15*volume);
    this.brush(Math.min(.7,Math.max(.09,travel)),550,1550,.13*volume,.04);
  }

  themeLoud() {
    this.theme = "loud";
    this.themeStep = 0;
    this.themeWait = 0;
  }

  themeQuiet() {
    this.theme = "quiet";
    if (this.themeStep == null) this.themeStep = 0;
    this.themeWait = this.themeWait || 0;
  }

  themeStop() {
    this.theme = "";
  }

  tickTheme(dt) {
    if (!this.theme || !this.ctx) return;
    this.themeWait -= dt;
    if (this.themeWait > 0) return;
    this.themeWait = 0.14;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const lead = [392, 440, 494, 587, 494, 440, 392, 349, 392, 494, 587, 659];
    const bass = [196, 196, 220, 175];
    const note = lead[this.themeStep % lead.length];
    const peak = this.theme === "quiet" ? 0.035 : 0.07;
    const osc = ctx.createOscillator();
    osc.type = "square";
    osc.frequency.value = note;
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 1400;
    const gain = envGain(ctx, t, 0.12, peak);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    osc.start(t);
    osc.stop(t + 0.13);
    if (this.themeStep % 2 === 0) {
      const low = ctx.createOscillator();
      low.type = "triangle";
      low.frequency.value = bass[(this.themeStep / 2) % bass.length];
      const lg = envGain(ctx, t, 0.18, peak * 0.8);
      low.connect(lg);
      lg.connect(this.master);
      low.start(t);
      low.stop(t + 0.18);
    }
    this.themeStep += 1;
  }

  laserStart() {
    if (!this.ctx) return;
    this.laserStop();
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    osc.type = "sawtooth";
    osc.frequency.value = 90;
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = 740;
    filter.Q.value = 4;
    const gain = ctx.createGain();
    gain.gain.value = 0.15;
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    osc.start();
    this.laser = { osc, gain };
  }

  laserStop() {
    if (!this.laser || !this.ctx) return;
    const t = this.ctx.currentTime;
    try {
      this.laser.gain.gain.setValueAtTime(this.laser.gain.gain.value, t);
      this.laser.gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
      this.laser.osc.stop(t + 0.06);
    } catch { /* already stopped */ }
    this.laser = null;
  }

  coinHum(strength) {
    if(!this.ctx)return;
    const c=this.ctx,t=c.currentTime;
    const gain=c.createGain();
    gain.gain.setValueAtTime(0,t);
    gain.gain.linearRampToValueAtTime(.018*strength,t+.06);
    gain.gain.setValueAtTime(.018*strength,t+.46);
    gain.gain.linearRampToValueAtTime(0,t+.55);
    gain.connect(this.master);
    for(const hz of [188,196]){
      const o=c.createOscillator();
      o.type="triangle";o.frequency.value=hz;o.connect(gain);o.start(t);o.stop(t+.56);
    }
  }

  pulse(hz,length,volume) {
    if(!this.ctx)return;
    const c=this.ctx, t=c.currentTime, o=c.createOscillator();
    o.type="sine";
    o.frequency.setValueAtTime(hz,t);
    o.frequency.exponentialRampToValueAtTime(hz*.45,t+length);
    const gain=envGain(c,t,length,volume);
    o.connect(gain); gain.connect(this.master);
    o.start(t); o.stop(t+length);
  }

  laserShot(heavy) {
    this.pulse(heavy?760:1780,heavy?.4:.1,.15);
    this.pulse(heavy?150:540,heavy?.55:.14,heavy?.36:.08);
    if(heavy)this.chime([196,392,784]);
  }

  chime(notes) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const start = ctx.currentTime;
    notes.forEach((hz,i) => {
      const t = start + i*.064;
      const osc = ctx.createOscillator();
      osc.type = "triangle";
      osc.frequency.value = hz;
      const gain = envGain(ctx,t,.24,.14);
      osc.connect(gain);
      gain.connect(this.master);
      osc.start(t);
      osc.stop(t+.25);
    });
  }

  useBlip() {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = "square";
    osc.frequency.setValueAtTime(520, t);
    osc.frequency.exponentialRampToValueAtTime(880, t + 0.08);
    const gain = envGain(ctx, t, 0.1, 0.08);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(t);
    osc.stop(t + 0.11);
  }

  surf() {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(220, t);
    osc.frequency.exponentialRampToValueAtTime(660, t + 0.25);
    const gain = envGain(ctx, t, 0.32, 0.1);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(t);
    osc.stop(t + 0.34);
  }


}

export const sfx = new Sfx();
