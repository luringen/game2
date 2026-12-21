export const stormFade=(t,duration=40)=>Math.max(0,Math.min(1,(duration-t)/3));

function envGain(ctx, time, duration, peak) {
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, time);
  gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), time + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);
  return gain;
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
    // Gomu, Gear, lottery, five. 12–17 extra life, power, SNES, bell, TIE, defeat.
    // 18–22 are the five consecutive frag cues. 23 eating, 24 Phantom Blade.
    // 25 Arc Cannon, 26 Void Sniper.
    this.buffers=[];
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
  }

  setMusicVolume(amount) {
    this.musicVolume = Math.max(0, Math.min(1, amount));
    if (this.music) this.music.volume = this.musicVolume;
  }

  // One shared soundscape per local listener. Fade out at the range door.
  loungeSound(player,t){
    const c=this.ctx;
    if(!c||!this.noise)return;
    const now=c.currentTime;
    if(!player||player.x>2780||document.hidden){
      if(this.cabin){
        this.cabin.bus.gain.setTargetAtTime(0,now,.08);
        for(const src of this.cabin.sources)src.stop(now+.45);
        this.cabin=null;
      }
      return;
    }
    if(!this.cabin){
      const bus=c.createGain(),sources=[];
      bus.gain.value=0;bus.connect(this.master);
      // A long independent loop avoids repeating the short weapon noise burst.
      if(!this.seaNoise){
        this.seaNoise=c.createBuffer(1,c.sampleRate*5,c.sampleRate);
        const samples=this.seaNoise.getChannelData(0);
        for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1;
      }
      const layer=(hz,q,rate)=>{
        const src=c.createBufferSource(),bp=c.createBiquadFilter(),gain=c.createGain();
        src.buffer=this.seaNoise;src.loop=true;src.playbackRate.value=rate;
        bp.type="bandpass";bp.frequency.value=hz;bp.Q.value=q;
        gain.gain.value=0;src.connect(bp).connect(gain).connect(bus);
        sources.push(src);src.start();return gain.gain;
      };
      this.cabin={bus,sources,sea:layer(145,.69,.43),wind:layer(488,1.38,.67),
        hearth:layer(760,.54,.88),next:0,crackle:now+.8,arc:0};
    }
    const a=this.cabin;
    if(now<a.next)return;
    a.next=now+.10;
    const distance=(x,y,r)=>Math.max(0,1-Math.hypot(player.x-x,player.y-y)/r);
    const warmth=distance(1284,315,750),magic=distance(1820,711,530);
    const mix=Math.min(1,(2780-player.x)/400);
    a.bus.gain.setTargetAtTime(mix,now,.28);
    a.sea.setTargetAtTime(.055+.021*Math.sin(t*.86)+.012*Math.sin(t*1.35),now,.34);
    a.wind.setTargetAtTime(.011+.008*Math.sin(t*.53)+.02*distance(1820,1260,610),now,.4);
    a.hearth.setTargetAtTime(.024*warmth,now,.16);
    if(now>a.crackle){
      a.crackle=now+.35+Math.random()*1.14;
      if(warmth>.08)this.brush(.045+Math.random()*.06,1360+Math.random()*690,370,.072*warmth);
    }
    if((t+3)%14<.25&&now>a.arc&&magic>.1){
      a.arc=now+3;
      this.brush(.23,2100,680,.035*magic);
      this.brush(.14,1600,2400,.019*magic,.05);
    }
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
      if(this.wind){this.wind.stop();this.wind=null}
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
    if(i===2 || i===8 || i===13){
      // Limit peaks on boosted announcements and pickups.
      node.level.gain.value=i===8 ? 1.8 : i===13 ? .95 : 1.6;
      const limiter=c.createDynamicsCompressor();
      limiter.threshold.value=-4;
      limiter.knee.value=0;
      limiter.ratio.value=16;
      limiter.attack.value=.002;
      node.level.connect(limiter);
      limiter.connect(c.destination);
    }else node.level.connect(c.destination);
    node.start(when,i===9?.5:offset);
    if(i===4)node.stop(c.currentTime+.65);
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
    this.lastFive?.stop();
    this.lastFive=null;
  }

  phaseSound(phase,remaining=5){
    this.resetFinalSeconds();
    const when=(this.ctx?.currentTime||0)+.015;
    this.inBoss=phase==="chase";
    if(!this.inBoss){
      this.boss?.stop();
      this.boss=null;
    }else if(!this.boss)this.boss=this.cue(5,0,when);
    // Let GO ring out across the ready -> play boundary.
    if(phase!=="play"&&phase!=="chase")this.sequence?.stop();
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
      this.sequence={stop:()=>bus.disconnect()};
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

  // Filtered friction and short damped impacts, without pitched menu notes.
  menuTexture(from,to,peak,attack,duration,delay=0){
    const c=this.ctx;
    if(!c||!this.noise)return;
    const t=c.currentTime+delay,src=c.createBufferSource(),filter=c.createBiquadFilter(),amp=c.createGain();
    src.buffer=this.noise;
    src.loop=true;
    filter.type="bandpass";
    filter.Q.value=.85;
    filter.frequency.setValueAtTime(from,t);
    filter.frequency.exponentialRampToValueAtTime(to,t+duration);
    amp.gain.setValueAtTime(0,t);
    amp.gain.linearRampToValueAtTime(peak,t+attack);
    amp.gain.exponentialRampToValueAtTime(.0001,t+duration);
    src.connect(filter).connect(amp).connect(this.master);
    src.start(t,Math.random()*this.noise.duration);
    src.stop(t+duration);
  }

  browsePirate(){
    this.unlock();
    const c=this.ctx;
    if(!c||c.currentTime<(this.nextBrowse||0))return;
    this.nextBrowse=c.currentTime+.105;
    this.menuTexture(1100,440,.105,.024,.135);
  }

  gateSlide(){
    this.menuTexture(480,165,.32,.55,1.27);
    this.menuTexture(160,85,.42,.8,1.28);
  }

  latch(){
    this.menuTexture(320,90,.63,.014,.48);
    this.menuTexture(670,210,.17,.009,.21,.045);
    const c=this.ctx;
    if(!c)return;
    const t=c.currentTime,body=c.createOscillator(),gain=envGain(c,t,.44,.155);
    body.frequency.setValueAtTime(115,t);
    body.frequency.exponentialRampToValueAtTime(49,t+.15);
    body.connect(gain).connect(this.master);
    body.start(t);body.stop(t+.45);
  }

  openSeal(){
    this.menuTexture(160,580,.25,.49,1.38);
  }

  menuSound(voice=false){
    this.unlock();
    if(voice){
      this.choose.volume=.68;
      this.choose.currentTime=0;
      this.choose.play().catch(()=>{});
      return;
    }
    this.menuTexture(610,245,.29,.007,.135);
    this.menuTexture(285,140,.20,.009,.16,.012);
  }

  startMusic() {
    if (this.backgroundPaused || this.musicMuted || !this.music.paused) return;
    const pending = this.music.play();
    if (pending && pending.catch) pending.catch(() => {});
  }

  setVictory(active) {
    this.results?.stop();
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
      for(const [i,name] of [[30,"challenger.mp3"],[32,"play.mp3"],[33,"Wick-Triple.wav"],[34,"Dash1-solo.wav"],[35,"Star-Tide.wav"]]){
        fetch("sfx/update/"+name).then(r=>r.arrayBuffer()).then(b=>ctx.decodeAudioData(b))
          .then(buffer=>this.buffers[i]=buffer).catch(()=>console.warn("Missing clip",name));
      }
      const clips={25:"arc-pulse",26:"void-strike",28:"results",29:"go"};
      for(let i=1;i<=29;i++)if(![3,10,15,17,27].includes(i))fetch("sfx/update/"+(clips[i]??i)+".mp3")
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

  dodge() {
    this.playEffect(34);
  }

  powerup() {
    if(!this.buffers[35])return this.chime([440,659,880]);
    this.playEffect(35);
  }

  playEffect(index) {
    const buffer=this.buffers[index];
    if(!buffer)return;
    const source=this.ctx.createBufferSource();
    source.buffer=buffer;
    source.connect(this.master);
    source.start();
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
