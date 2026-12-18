function envGain(ctx, time, duration, peak) {
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, time);
  gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), time + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);
  return gain;
}

export class Sfx {
  constructor() {
    // 0–4 double, launch, minute, laugh, stab. 5–11 boss, doom, comeback,
    // Gomu, Gear, ten, five. 12–17 extra life, power, SNES, bell, TIE, defeat.
    // 18–22 are the five consecutive frag cues.
    this.buffers=[];
    this.clips=new Set();
    this.ctx = null;
    this.master = null;
    this.noise = null;
    this.voices = {
      equip: this.makeClip("sfx/equip.mp3"),
    };
    this.voicesReady = false;
    this.musicMuted = false;
    this.musicVolume = 0.4;
    this.tracks = ["sfx/brawl.mp3", "sfx/ektor.mp3"];
    this.trackIndex = 0;
    this.victory = this.makeClip("sfx/winner.mp3");
    this.victory.addEventListener("ended", () => {
      if (this.celebrating) this.startMusic();
    });
    this.music = new Audio(this.tracks[0]);
    this.music.loop = false;
    this.music.preload = "auto";
    this.music.volume = this.musicVolume;
    this.music.addEventListener("ended", () => {
      this.trackIndex = (this.trackIndex + 1) % this.tracks.length;
      this.music.src = this.tracks[this.trackIndex];
      this.music.volume = this.musicVolume;
      if (!this.musicMuted) this.startMusic();
    });
  }

  setMusicVolume(amount) {
    this.musicVolume = Math.max(0, Math.min(1, amount));
    for(const node of this.clips)node.level.gain.value=this.musicMuted?0:this.musicVolume;
    if (this.music) this.music.volume = this.musicVolume;
    this.victory.volume = this.musicVolume;
  }

  cue(i,offset=0) {
    if(!this.buffers[i])return;
    const c=this.ctx, node=c.createBufferSource();
    node.buffer=this.buffers[i]; node.loop=i===5;
    node.level=c.createGain();
    node.level.gain.value=this.musicMuted?0:this.musicVolume;
    node.connect(node.level);node.level.connect(c.destination);
    this.clips.add(node);
    node.onended=()=>this.clips.delete(node);
    if(i===10)node.playbackRate.value=(node.buffer.duration-.18)/10;
    node.start(0,i===10?.18:offset);
    if(i===4)node.stop(c.currentTime+.65);
    return node;
  }

  phaseSound(phase){
    this.sequence?.stop();
    this.sequence=null;
    this.setFinale(["ready","freeze","versus","chase","triumph"].includes(phase));
    const i={ready:11,play:15,freeze:10,versus:6,chase:5,triumph:7}[phase];
    if(i!=null)this.sequence=this.cue(i);
  }

  setFinale(active) {
    if (this.finale===active) return;
    this.finale=active;
    if(active)this.music.pause();
    else this.startMusic();
  }

  startMusic() {
    if (this.finale || this.musicMuted || !this.music) return;
    const track = this.celebrating && !this.victory.ended ? this.victory : this.music;
    const pending = track.play();
    if (pending && pending.catch) pending.catch(() => {});
  }

  // Prime this separate audio element during the player's join gesture.
  prepareVictory() {
    const clip = this.victory;
    clip.volume = 0;
    clip.play().then(() => {
      if (this.celebrating) return;
      clip.pause();
      clip.currentTime = 0;
    }).catch(() => {});
  }

  setVictory(active,won=true) {
    this.loss?.stop();this.loss=null;
    if(active&&!won){
      this.setFinale(true);
      this.loss=this.cue(17);
      return;
    }
    this.setFinale(false);
    this.celebrating = active;
    this.music.pause();
    this.victory.pause();
    this.victory.currentTime = 0;
    this.victory.volume = this.musicVolume;
    this.startMusic();
  }

  toggleMusic() {
    this.musicMuted = !this.musicMuted;
    this.setMusicVolume(this.musicVolume);
    if (this.musicMuted) {
      this.music.pause();
      this.victory.pause();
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
      for(let i=0;i<23;i++)fetch("sfx/update/"+i+".mp3")
        .then(r=>r.arrayBuffer()).then(b=>ctx.decodeAudioData(b))
        .then(b=>this.buffers[i]=b).catch(()=>console.warn("Missing clip",i));
      this.master = ctx.createGain();
      this.master.gain.value = 0.55;
      this.master.connect(ctx.destination);
      const len = Math.floor(ctx.sampleRate * 0.25);
      const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      this.noise = buffer;
    }
    if (this.ctx.state === "suspended") this.ctx.resume();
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
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(240, t);
    osc.frequency.exponentialRampToValueAtTime(80, t + 0.16);
    const gain = envGain(ctx, t, 0.16, 0.1);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(t);
    osc.stop(t + 0.18);
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const noiseGain = envGain(ctx, t, 0.12, 0.16);
    const band = ctx.createBiquadFilter();
    band.type = "bandpass";
    band.frequency.setValueAtTime(900, t);
    band.frequency.exponentialRampToValueAtTime(280, t + 0.14);
    src.connect(band);
    band.connect(noiseGain);
    noiseGain.connect(this.master);
    src.start(t);
    src.stop(t + 0.14);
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

  hook() {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(540, t);
    osc.frequency.exponentialRampToValueAtTime(160, t + 0.12);
    const gain = envGain(ctx, t, 0.12, 0.14);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(t);
    osc.stop(t + 0.14);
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

  pulse(hz,length,volume,music=false) {
    if(!this.ctx || (music && this.musicMuted))return;
    const c=this.ctx, t=c.currentTime, o=c.createOscillator();
    o.type=music?"triangle":"sine";
    o.frequency.setValueAtTime(hz,t);
    o.frequency.exponentialRampToValueAtTime(hz*.45,t+length);
    const gain=envGain(c,t,length,volume*(music?this.musicVolume:1));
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
