function envGain(ctx, time, duration, peak) {
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, time);
  gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), time + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);
  return gain;
}

export class Sfx {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.noise = null;
    this.voices = {
      power: this.makeClip("sfx/power-up.wav"),
      humiliation: this.makeClip("sfx/humiliation.mp3"),
      monster: this.makeClip("sfx/monster-kill.mp3"),
      scout: this.makeClip("sfx/scout.mp3"),
      equip: this.makeClip("sfx/equip.mp3"),
      knife: this.makeClip("sfx/knife.mp3"),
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
    if (this.music) this.music.volume = this.musicVolume;
    this.victory.volume = this.musicVolume;
    if (this.circusBus) this.circusBus.gain.value = this.musicMuted ? 0 : this.musicVolume;
  }

  startMusic() {
    if (this.circus || this.musicMuted || !this.music) return;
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

  setVictory(active) {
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

  powerUp() {
    this.playClip(this.voices.power, 0, 0.78);
  }

  humiliation() {
    this.playClip(this.voices.humiliation, 0, 0.32);
  }

  monsterKill(delayMs = 0) {
    this.playClip(this.voices.monster, delayMs, 0.32);
  }

  scout() {
    this.playClip(this.voices.scout, 0, 0.1);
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

  swing() {
    this.playClip(this.voices.knife, 0, 0.7);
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

  circusStart() {
    if (this.circus || !this.ctx) return;
    this.music.pause();
    this.circus = true;
    this.circusBus = this.ctx.createGain();
    this.circusBus.gain.value = this.musicMuted ? 0 : this.musicVolume;
    this.circusBus.connect(this.master);
    this.circusStep = 0;
    this.nextBeat = this.ctx.currentTime;
  }

  circusStop() {
    if (!this.circus) return;
    this.circus = false;
    this.circusBus.disconnect();
    this.circusBus = null;
    this.startMusic();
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

  tickCircus() {
    if (!this.circus) return;
    // A crooked minor-key carousel waltz, scheduled on the audio clock.
    const ctx = this.ctx;
    const melody = [74,77,81,80,81,77,76,73,69,72,73,76,
                    74,77,82,81,77,74,73,76,79,82,81,73];
    const roots = [50,45,46,45];
    const beat = 15 / 96;
    if (this.nextBeat < ctx.currentTime - beat) this.nextBeat = ctx.currentTime;
    while (this.nextBeat < ctx.currentTime + 0.1) {
      const t = Math.max(this.nextBeat,ctx.currentTime);
      const n = this.circusStep++;
      this.nextBeat += beat;
      const root = roots[Math.floor(n/6)%4];
      const note = melody[n%melody.length];
      const pipe = (midi,type,length,level,bend=0) => {
        const osc = ctx.createOscillator();
        osc.type = type;
        osc.frequency.value = 440 * 2 ** ((midi-69)/12);
        osc.detune.setValueAtTime(bend,t);
        osc.detune.linearRampToValueAtTime(-bend,t+length);
        const gain = envGain(ctx,t,length,level);
        osc.connect(gain);
        gain.connect(this.circusBus);
        osc.start(t);
        osc.stop(t+length);
      };
      pipe(note,"triangle",0.39,0.29,18);
      pipe(note,"square",0.27,0.06,-12);
      if (n%6 === 0) pipe(root-12,"triangle",0.8,0.48);
      else if (n%2 === 0) {
        pipe(root+7,"triangle",0.29,0.19);
        pipe(root+(root===50 ? 3 : 4),"triangle",0.29,0.19);
      }
      if (n%3 === 0) pipe(note+12,"sine",0.7,0.09,7);
    }
  }
}

export const sfx = new Sfx();
