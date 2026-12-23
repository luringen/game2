export const stormFade=(t,duration=40)=>Math.max(0,Math.min(1,(duration-t)/3));

const tempestClips=[
  "storm-bolt-1","storm-bolt-2","storm-bolt-3","thunderpiercer","storm-spiral",
  "gather","thunderfall","storm-beam","stormflight","slipstream"
];

const ghostClips=[
  "swing-1","swing-2","swing-3","shockwave","upheaval","groundbreaker","shipbreaker","hellrush","veil-step"
];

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
    // 0–4 unused, launch, minute, laugh, stab. 5–11 boss, doom, comeback,
    // unused, unused, lottery, five. 12–17 extra life, power, SNES, bell, TIE, defeat.
    // 18–22 are the five consecutive frag cues. 23 eating, 24 Phantom Blade.
    // 25 Arc Cannon, 26 Void Sniper.
    this.buffers=Object.create(null);
    this.ctx = null;
    this.master = null;
    this.noise = null;
    this.voices = {
      saber: this.makeClip("sfx/lightsaber-clash-04.mp3"),
      equip: this.makeClip("sfx/equip.mp3"),
    };
    this.voicesReady = false;
    this.musicMuted = true;
    this.musicVolume = 0.4;
    this.backgroundPaused=false;
    this.music=new Audio("sfx/update/theme.mp3");
    this.music.loop=true;
    this.music.volume=this.musicVolume;
    this.choose=this.makeClip("sfx/update/choose.mp3");
    this.tap=this.makeClip("sfx/update/HelmClick.wav");
    this.tap.volume=.43;
  }

  setMusicVolume(amount) {
    this.musicVolume = Math.max(0, Math.min(1, amount));
    if (this.music) this.music.volume = this.musicVolume;
  }

  cinematic(slow,t,duration){
    const c=this.ctx;if(!c||!this.filter)return;
    const now=c.currentTime;
    if(this.slow!==slow){
      this.slow=slow;
      this.filter.frequency.setTargetAtTime(slow?1050:20000,now,.08);
      if(slow){this.whoosh();this.pulse(78,2.7,.28)}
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
    node.playbackRate.value=i===32 ? 1 : this.slow ? .68 : 1;
    node.loop=i===5;
    node.level=c.createGain();
    node.level.gain.value=i>=18&&i<=22 ? .76 : i===5 ? .85 : i===25||i===26 ? .58 : .4;
    if(i>=30)node.level.gain.value=i===30?.13:1;
    node.connect(node.level);
    if(i===2 || i===13){
      // Limit peaks on boosted announcements and pickups.
      node.level.gain.value=i===13 ? .95 : 1.6;
      const limiter=c.createDynamicsCompressor();
      limiter.threshold.value=-4;
      limiter.knee.value=0;
      limiter.ratio.value=16;
      limiter.attack.value=.002;
      node.level.connect(limiter);
      limiter.connect(c.destination);
    }else node.level.connect(c.destination);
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

  frag(streak){
    this.cue(18+((streak||1)-1)%5);
  }

  finalSeconds(remaining){
    if(this.lastFive || !(remaining>0 && remaining<=5.25) || !this.buffers[11])return;
    // Schedule against the same deadline as the HUD. Skip elapsed audio on a late frame.
    const delta=remaining-5;
    this.lastFive=this.cue(11,Math.max(0,-delta),this.ctx.currentTime+Math.max(0,delta));
  }

  resetFinalSeconds(){
    stopCue(this.lastFive);
    this.lastFive=null;
  }

  phaseSound(phase,remaining=5){
    this.resetFinalSeconds();
    const when=(this.ctx?.currentTime||0)+.015;
    this.inBoss=phase==="chase";
    if(!this.inBoss){
      stopCue(this.boss);
      this.boss=null;
    }else if(!this.boss)this.boss=this.cue(5,0,when);
    // Let GO ring out across the ready -> play boundary.
    if(phase!=="play"&&phase!=="chase")stopCue(this.sequence);
    this.sequence=null;
    this.pauseBackground(true);
    this.goAt=null;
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
    if(phase==="ready")return this.countIn(remaining);
    const i={chase:6}[phase];
    if(i!=null)this.sequence=this.cue(i,0,when);
  }

  countIn(remaining){
    if(!this.ctx)return;
    this.goAt=this.ctx.currentTime+remaining;
    this.scheduleGo();
  }

  scheduleGo(){
    const start=this.goAt-3.48;
    this.sequence=this.cue(29,Math.max(0,this.ctx.currentTime-start),Math.max(start,this.ctx.currentTime));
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
    const buffer=await this.shutterClips?.[phase];
    if(!buffer)return;
    if(c.state==="suspended")await c.resume().catch(()=>{});
    if(c.state!=="running"||animation.playState!=="running")return;
    const elapsed=animation.currentTime/1000,now=c.currentTime;
    // Seek into both the recording and its envelope if decoding took a frame.
    function glide(offset,rate,attack,length,volume,hz,endPan){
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
      src.connect(tone).connect(side).connect(level).connect(c.destination);
      src.start(now,offset+elapsed*rate);
      src.stop(end);
    }
    if(phase==="open"){
      glide(.05,.71,.49,1.4,.24,3500,-.84);
      glide(.12,.45,.58,1.4,.25,2200,.84);
      return;
    }
    if(elapsed>=buffer.duration)return;
    const src=c.createBufferSource(),level=c.createGain();
    src.buffer=buffer;
    // Soften the initial thump without turning down the eyes' later swell.
    const offset=elapsed<.05?0:elapsed;
    const fade=Math.max(0,.3-offset);
    level.gain.setValueAtTime(0,now);
    level.gain.linearRampToValueAtTime(.48-.34*fade/.3,now+.005);
    if(fade>.005)level.gain.linearRampToValueAtTime(.48,now+fade);
    src.connect(level).connect(c.destination);
    src.start(now,offset);
  }

  playMenuClip(clip){
    clip.currentTime=0;
    clip.play().catch(()=>{});
  }

  menuSound(voice=false){
    this.unlock();
    if(voice){
      this.choose.volume=.68;
      this.playMenuClip(this.choose);
      return;
    }
    this.playMenuClip(this.tap);
  }

  startMusic() {
    if (this.backgroundPaused || this.musicMuted || !this.music.paused) return;
    const pending = this.music.play();
    if (pending && pending.catch) pending.catch(() => {});
  }

  setVictory(active) {
    stopCue(this.results);
    this.results=null;
    if(active){
      this.pauseBackground(true);
      this.results=this.cue(28);
    }
  }

  toggleMusic() {
    this.musicMuted = !this.musicMuted;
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
        sealed:loadMenu("SkullGlow"),
        open:loadMenu("SkullLatch")
      };
      for(const [i,path] of [
        [30,"update/challenger.mp3"],[32,"update/play.mp3"],[33,"update/Wick-Triple.wav"],
        [34,"update/Dash1-solo.wav"],[35,"update/Star-Tide.wav"],
        [36,"update/floraphonic-fireball-whoosh-1-179125.mp3"],[37,"update/floraphonic-fireball-whoosh-2-179126.mp3"],
        [38,"update/yodguard-fire-magic-6-378641.mp3"],
        ["dragon-breath","ember/dragon-breath.wav"],
        ["soul-prison","wick/soul-prison.wav"],
        ...ghostClips.map(name=>[name,"ghoststep/"+name+".wav"]),
        ...tempestClips.map(name=>[name,"tempest/"+name+".wav"])
      ]){
        fetch("sfx/"+path).then(r=>r.arrayBuffer()).then(b=>ctx.decodeAudioData(b))
          .then(buffer=>this.buffers[i]=buffer).catch(()=>console.warn("Missing clip",path));
      }
      const clips={25:"arc-pulse",26:"void-strike",28:"results",29:"go"};
      for(let i=1;i<=29;i++)if(![3,8,9,10,15,17,27].includes(i))fetch("sfx/update/"+(clips[i]??i)+".mp3")
        .then(r=>r.arrayBuffer()).then(b=>ctx.decodeAudioData(b))
        .then(b=>{
          this.buffers[i]=b;
          if(i===29&&this.goAt>ctx.currentTime)this.scheduleGo();
          if(i===5 && this.inBoss && !this.boss)this.boss=this.cue(5);
        }).catch(()=>console.warn("Missing clip",i));
      this.master = ctx.createGain();
      this.master.gain.value = 0.55;
      this.filter=ctx.createBiquadFilter();this.filter.frequency.value=20000;
      this.master.connect(this.filter);this.filter.connect(ctx.destination);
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
    if(look==="king")return this.kingCast("dash");
    this.playEffect(look==="jarl"?"slipstream":look==="rift"?"veil-step":34);
  }

  // Emerald steel: a short blade transient and a quieter E-minor overtone.
  wraithCast(action,heavy=false,side=1){
    const c=this.ctx;
    if(!c)return;
    const ring=(hz,end,duration,volume,delay=0)=>{
      const t=c.currentTime+delay,voice=c.createOscillator();
      voice.frequency.setValueAtTime(hz,t);
      voice.frequency.exponentialRampToValueAtTime(end,t+duration);
      voice.connect(envGain(c,t,duration,volume)).connect(this.master);
      voice.start(t);voice.stop(t+duration);
    };
    switch(action){
      case "a":
        this.brush(.18,side>0?2800:2130,heavy?105:340,heavy?.36:.25,.064);
        ring(heavy?420:655,heavy?68:155,.21,.095,.086);
        if(heavy)ring(128,49,.29,.16,.098);
        break;
      case "hit":
        this.thump(heavy?177:225,heavy?38:64,heavy?.29:.16,heavy?.25:.17);
        this.brush(.095,4800,710,.25);
        ring(1320,1318,.24,.048);ring(1976,1968,.17,.028);
        break;
      case "q":
        this.brush(.22,164,2150,.21);ring(165,659,.22,.11);break;
      case "feast":
        ring(659,660,.34,.086);ring(987,988,.33,.06,.044);break;
      case "s":
        ring(392,104,.34,.13);ring(398,109,.34,.09);break;
      case "dreadWave":
        this.brush(.35,2380,113,.24);this.thump(135,45,.4,.18);break;
      case "e":
        this.brush(.21,250,2650,.22);this.brush(.23,3100,190,.27,.17);
        ring(330,1318,.18,.082);ring(1318,165,.23,.087,.17);break;
      case "deathless":
        this.thump(164,34,.68,.27);this.brush(.55,155,2420,.2);
        for(const [i,hz] of [165,247,392,659].entries())ring(hz*.65,hz,.98,.088,i*.045);
        break;
      case "soulReturn":
        ring(659,330,.42,.09);ring(494,165,.51,.077,.055);
        this.brush(.28,1170,115,.13);break;
    }
  }

  // A low D drone, glass partials and filtered noise. Schedule on the audio
  // clock so individual attacks and tails stay smooth at low frame rates.
  kingCast(action,round=0){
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
    switch(action){
      case "ruby":{
        const pitch=1+.043*round;
        this.thump(298*pitch,72,.145,.16);
        this.brush(.124,3900*pitch,305,.27);
        note(1470*pitch,1175*pitch,.14,.045,.009);
        note(2200*pitch,1740*pitch,.115,.021,.013);
        break;
      }
      case "matter":
        this.brush(.43,1870,90,.32);
        this.thump(153,39,.51,.23);
        note(350,55,.52,.11,.025,.048);
        note(512,73,.41,.057,.032,.066);
        break;
      case "well":
        this.brush(.52,234,1410,.18);
        note(330,73,.58,.17);note(586,587,.66,.054,.056);
        note(882,880,.57,.034,.14);
        break;
      case "gather":
        this.brush(.94,130,2860,.22);
        note(94,294,.97,.094,0,.79);note(118,440,.95,.043,0,.82);
        break;
      case "fall":
        this.thump(171,38,.51,.28);this.brush(.49,3570,88,.35);
        this.brush(.36,900,77,.18,.094);note(620,147,.42,.065);
        break;
      case "shade":
        this.brush(1.22,1700,74,.24);
        for(const hz of [73.42,110,174.61,220])note(hz*1.35,hz,1.8,.075,0,.19);
        break;
      case "phase":
        this.thump(180,51,.36,.19);
        note(294,147,.95,.066);note(440,220,.94,.045);
        this.brush(.46,2700,144,.18);
        break;
      case "sink":
        note(175,41,1,.14,0,.31);note(350,55,.98,.054,0,.38);
        this.brush(.95,1150,93,.25);
        break;
      case "rise":
        note(46,147,.99,.14,0,.38);note(110,440,.92,.061,0,.53);
        note(587,587,.52,.055,.68);this.brush(.71,170,1820,.22,.14);
        break;
      case "dash":
        this.brush(.21,1530,180,.22);note(350,110,.25,.115);
    }
  }

  powerup() {
    if(!this.buffers[35])return this.chime([440,659,880]);
    this.playEffect(35);
  }

  fireball(alternate,volume=1) {
    const index=alternate?37:36;
    this.playEffect(this.buffers[index]?index:alternate?36:37,volume*.7);
  }

  infernoLance(volume=1) {
    // The effect decays in one second. Fade out the long noise floor.
    this.playEffect(38,volume*.76,{fadeAt:1});
  }

  playEffect(index,volume=1,{fadeAt,offset=0,interruptible=false}={}) {
    const buffer=this.buffers[index];
    if(!buffer||offset>=buffer.duration||volume<=0)return;
    const source=this.ctx.createBufferSource();
    source.buffer=buffer;
    let gain;
    if(volume===1&&fadeAt==null&&!offset&&!interruptible)source.connect(this.master);
    else{
      gain=this.ctx.createGain();
      gain.gain.value=volume;
      if(offset){
        gain.gain.setValueAtTime(0,this.ctx.currentTime);
        gain.gain.linearRampToValueAtTime(volume,this.ctx.currentTime+.012);
      }
      if(fadeAt!=null){
        const fade=this.ctx.currentTime+fadeAt;
        gain.gain.setValueAtTime(volume,fade);
        gain.gain.linearRampToValueAtTime(0,fade+.25);
      }
      source.connect(gain);gain.connect(this.master);
    }
    source.start(0,offset);
    if(fadeAt!=null)source.stop(this.ctx.currentTime+fadeAt+.25);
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

  kill() {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      osc.type = "triangle";
      osc.frequency.value = freq;
      const start = t + i * 0.065;
      const gain = envGain(ctx, start, 0.2, 0.2);
      osc.connect(gain);
      gain.connect(this.master);
      osc.start(start);
      osc.stop(start + 0.21);
    });
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const noiseGain = envGain(ctx, t, 0.08, 0.18);
    const band = ctx.createBiquadFilter();
    band.type = "bandpass";
    band.frequency.value = 1400;
    src.connect(band);
    band.connect(noiseGain);
    noiseGain.connect(this.master);
    src.start(t);
    src.stop(t + 0.08);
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

  down() {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(340, t);
    osc.frequency.exponentialRampToValueAtTime(90, t + 0.28);
    const gain = envGain(ctx, t, 0.3, 0.2);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(t);
    osc.stop(t + 0.32);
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
