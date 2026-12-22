import type { WeaponId } from './types';

/**
 * Modern tactical FPS procedural Web Audio engine:
 * - Master dynamics compressor / limiter for punch without clipping
 * - Procedural stereo outdoor courtyard convolution reverb (harbor slapback!)
 * - Multi-layered gunshots (sub punch + propellant roar + supersonic crack + bolt clack + echo tail)
 * - Mechanical reload foley (mag latch, slide out, mag slap, charging handle rack)
 * - Crisp CoD-style hitmarkers, bass kill confirm, & metallic headshot helmet crunch
 * - Delayed brass shell casing clink on concrete
 */
class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private reverbNode: ConvolverNode | null = null;
  private reverbSend: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private ambientGain: GainNode | null = null;
  private muted = false;

  public unlock() {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();

      // Master dynamics chain (glues gunfire & boosts perceived loudness/punch)
      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.knee.value = 18;
      comp.ratio.value = 6;
      comp.attack.value = 0.003;
      comp.release.value = 0.14;

      const master = this.ctx.createGain();
      master.gain.value = this.muted ? 0 : 0.92;

      comp.connect(master);
      master.connect(this.ctx.destination);
      this.compressor = comp;
      this.masterGain = master;

      this.createNoiseBuffer();
      this.createHarborReverb();
      this.startAmbientHarbor();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  public setMuted(muted: boolean) {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.92, this.ctx.currentTime, 0.05);
    }
  }

  private createNoiseBuffer() {
    if (!this.ctx) return;
    const sr = this.ctx.sampleRate;
    const length = sr * 2.0;
    const buffer = this.ctx.createBuffer(1, length, sr);
    const data = buffer.getChannelData(0);
    // Slightly shaped white noise for crisp transients
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
  }

  /**
   * Builds a stereo synthetic impulse response simulating an open concrete harbor
   * flanked by shipping warehouses (crisp slapback + wide decaying tail).
   */
  private createHarborReverb() {
    if (!this.ctx || !this.compressor) return;
    const sr = this.ctx.sampleRate;
    const dur = 1.65;
    const len = Math.floor(sr * dur);
    const ir = this.ctx.createBuffer(2, len, sr);

    for (let ch = 0; ch < 2; ch++) {
      const d = ir.getChannelData(ch);
      for (let i = 0; i < len; i++) {
        const t = i / sr;
        const env = Math.pow(1 - t / dur, 2.7);
        // Subtle early reflections off warehouse walls
        let refl = 0;
        if (Math.abs(t - 0.065) < 0.004) refl += 0.55;
        if (Math.abs(t - 0.14 + ch * 0.015) < 0.005) refl += 0.35;
        if (Math.abs(t - 0.25 - ch * 0.02) < 0.007) refl += 0.22;
        d[i] = ((Math.random() * 2 - 1) * 0.72 + refl * (Math.random() * 2 - 1)) * env;
      }
    }

    const convolver = this.ctx.createConvolver();
    convolver.buffer = ir;

    const send = this.ctx.createGain();
    send.gain.value = 0.42;

    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 240;

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 3400;

    send.connect(hp);
    hp.connect(lp);
    lp.connect(convolver);
    convolver.connect(this.compressor);

    this.reverbNode = convolver;
    this.reverbSend = send;
  }

  private startAmbientHarbor() {
    if (!this.ctx || !this.noiseBuffer || !this.compressor) return;
    // Ocean wind bed
    const wind = this.ctx.createBufferSource();
    wind.buffer = this.noiseBuffer;
    wind.loop = true;

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 280;
    lp.Q.value = 0.8;

    const gain = this.ctx.createGain();
    gain.gain.value = 0.032;

    // Gentle ocean swell modulation
    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    lfo.frequency.value = 0.14;
    lfoGain.gain.value = 110;
    lfo.connect(lfoGain);
    lfoGain.connect(lp.frequency);

    wind.connect(lp);
    lp.connect(gain);
    gain.connect(this.compressor);
    wind.start();
    lfo.start();
    this.ambientGain = gain;
  }

  public playShot(weaponOrProfile: string, distanceFactor = 1) {
    if (this.muted || !this.ctx || !this.noiseBuffer || !this.compressor) return;
    const now = this.ctx.currentTime;
    const vol = Math.max(0.05, Math.min(1, distanceFactor));
    const jitter = 0.96 + Math.random() * 0.08;

    let profile = weaponOrProfile;
    if (weaponOrProfile === 'm4a1') profile = 'ar';
    else if (weaponOrProfile === 'ak74') profile = 'ak';
    else if (weaponOrProfile === 'psg1') profile = 'sniper';
    else if (weaponOrProfile === 'm92f') profile = 'pistol';

    const bus = this.ctx.createGain();
    bus.gain.value = vol;
    bus.connect(this.compressor);

    const isHeavy = profile === 'sniper' || profile === 'heavy_sniper';
    const isSuppressed = profile === 'suppressed';
    const isShotgun = profile === 'shotgun';

    if (this.reverbSend) {
      const revTap = this.ctx.createGain();
      revTap.gain.value = isSuppressed ? 0.14 : isHeavy ? 1.2 : isShotgun ? 0.95 : profile === 'ak' ? 0.65 : 0.45;
      bus.connect(revTap);
      revTap.connect(this.reverbSend);
    }

    const crack = this.ctx.createBufferSource();
    crack.buffer = this.noiseBuffer;
    const crackHp = this.ctx.createBiquadFilter();
    crackHp.type = 'highpass';
    crackHp.frequency.setValueAtTime((isHeavy ? 1300 : isSuppressed ? 2900 : 2100) * jitter, now);
    const crackGain = this.ctx.createGain();
    crackGain.gain.setValueAtTime(isSuppressed ? 0.18 : profile === 'pistol' ? 0.36 : 0.62, now);
    crackGain.gain.exponentialRampToValueAtTime(0.001, now + (isHeavy ? 0.09 : isSuppressed ? 0.024 : 0.038));
    crack.connect(crackHp);
    crackHp.connect(crackGain);
    crackGain.connect(bus);
    crack.start(now);
    crack.stop(now + 0.11);

    const body = this.ctx.createBufferSource();
    body.buffer = this.noiseBuffer;
    const bodyFilt = this.ctx.createBiquadFilter();
    const bodyGain = this.ctx.createGain();
    const sub = this.ctx.createOscillator();
    const subGain = this.ctx.createGain();

    if (isSuppressed) {
      bodyFilt.type = 'bandpass';
      bodyFilt.frequency.setValueAtTime(1600 * jitter, now);
      bodyFilt.frequency.exponentialRampToValueAtTime(420, now + 0.055);
      bodyFilt.Q.value = 1.2;
      bodyGain.gain.setValueAtTime(0.26, now);
      bodyGain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
      sub.type = 'sine';
      sub.frequency.setValueAtTime(165 * jitter, now);
      sub.frequency.exponentialRampToValueAtTime(52, now + 0.05);
      subGain.gain.setValueAtTime(0.24, now);
      subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    } else if (profile === 'heavy_sniper') {
      bodyFilt.type = 'lowpass';
      bodyFilt.frequency.setValueAtTime(3600 * jitter, now);
      bodyFilt.frequency.exponentialRampToValueAtTime(140, now + 0.62);
      bodyGain.gain.setValueAtTime(1.0, now);
      bodyGain.gain.exponentialRampToValueAtTime(0.001, now + 0.68);
      sub.type = 'sawtooth';
      sub.frequency.setValueAtTime(118 * jitter, now);
      sub.frequency.exponentialRampToValueAtTime(22, now + 0.36);
      subGain.gain.setValueAtTime(0.85, now);
      subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
    } else if (profile === 'sniper') {
      bodyFilt.type = 'lowpass';
      bodyFilt.frequency.setValueAtTime(3200 * jitter, now);
      bodyFilt.frequency.exponentialRampToValueAtTime(180, now + 0.48);
      bodyGain.gain.setValueAtTime(0.95, now);
      bodyGain.gain.exponentialRampToValueAtTime(0.001, now + 0.52);
      sub.type = 'sawtooth';
      sub.frequency.setValueAtTime(132 * jitter, now);
      sub.frequency.exponentialRampToValueAtTime(26, now + 0.28);
      subGain.gain.setValueAtTime(0.75, now);
      subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.31);
    } else if (isShotgun) {
      bodyFilt.type = 'lowpass';
      bodyFilt.frequency.setValueAtTime(2600 * jitter, now);
      bodyFilt.frequency.exponentialRampToValueAtTime(190, now + 0.32);
      bodyGain.gain.setValueAtTime(0.94, now);
      bodyGain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
      sub.type = 'triangle';
      sub.frequency.setValueAtTime(142 * jitter, now);
      sub.frequency.exponentialRampToValueAtTime(30, now + 0.18);
      subGain.gain.setValueAtTime(0.82, now);
      subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    } else if (profile === 'ak' || profile === 'mg' || profile === 'revolver') {
      bodyFilt.type = 'bandpass';
      bodyFilt.frequency.setValueAtTime((profile === 'revolver' ? 1280 : 1020) * jitter, now);
      bodyFilt.frequency.exponentialRampToValueAtTime(210, now + 0.19);
      bodyFilt.Q.value = 0.62;
      bodyGain.gain.setValueAtTime(0.82, now);
      bodyGain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      sub.type = 'sawtooth';
      sub.frequency.setValueAtTime(155 * jitter, now);
      sub.frequency.exponentialRampToValueAtTime(36, now + 0.125);
      subGain.gain.setValueAtTime(0.58, now);
      subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    } else if (profile === 'smg' || profile === 'gatling') {
      bodyFilt.type = 'bandpass';
      bodyFilt.frequency.setValueAtTime((profile === 'gatling' ? 1180 : 1780) * jitter, now);
      bodyFilt.frequency.exponentialRampToValueAtTime(380, now + 0.085);
      bodyFilt.Q.value = 0.85;
      bodyGain.gain.setValueAtTime(profile === 'gatling' ? 0.52 : 0.48, now);
      bodyGain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
      sub.type = 'triangle';
      sub.frequency.setValueAtTime((profile === 'gatling' ? 150 : 210) * jitter, now);
      sub.frequency.exponentialRampToValueAtTime(52, now + 0.06);
      subGain.gain.setValueAtTime(0.42, now);
      subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
    } else if (profile === 'pistol') {
      bodyFilt.type = 'bandpass';
      bodyFilt.frequency.setValueAtTime(1950 * jitter, now);
      bodyFilt.frequency.exponentialRampToValueAtTime(480, now + 0.095);
      bodyFilt.Q.value = 0.9;
      bodyGain.gain.setValueAtTime(0.52, now);
      bodyGain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      sub.type = 'triangle';
      sub.frequency.setValueAtTime(235 * jitter, now);
      sub.frequency.exponentialRampToValueAtTime(62, now + 0.06);
      subGain.gain.setValueAtTime(0.38, now);
      subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
    } else {
      bodyFilt.type = 'bandpass';
      bodyFilt.frequency.setValueAtTime(1450 * jitter, now);
      bodyFilt.frequency.exponentialRampToValueAtTime(320, now + 0.13);
      bodyFilt.Q.value = 0.72;
      bodyGain.gain.setValueAtTime(0.68, now);
      bodyGain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      sub.type = 'triangle';
      sub.frequency.setValueAtTime(190 * jitter, now);
      sub.frequency.exponentialRampToValueAtTime(44, now + 0.085);
      subGain.gain.setValueAtTime(0.55, now);
      subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    }

    body.connect(bodyFilt);
    bodyFilt.connect(bodyGain);
    bodyGain.connect(bus);
    body.start(now);
    body.stop(now + 0.72);

    sub.connect(subGain);
    subGain.connect(bus);
    sub.start(now);
    sub.stop(now + 0.45);

    if (distanceFactor > 0.65 && !isSuppressed) {
      const boltDelay = now + (isHeavy ? 0.055 : 0.032);
      const bolt = this.ctx.createOscillator();
      const bGain = this.ctx.createGain();
      bolt.type = 'square';
      bolt.frequency.setValueAtTime((profile === 'ak' ? 1480 : 1920) * jitter, boltDelay);
      bolt.frequency.exponentialRampToValueAtTime(420, boltDelay + 0.018);
      bGain.gain.setValueAtTime(0.11, boltDelay);
      bGain.gain.exponentialRampToValueAtTime(0.001, boltDelay + 0.022);
      bolt.connect(bGain);
      bGain.connect(bus);
      bolt.start(boltDelay);
      bolt.stop(boltDelay + 0.026);
    }
  }

  public playMeleeSwing(heavy = false) {
    if (this.muted || !this.ctx || !this.noiseBuffer || !this.compressor) return;
    const now = this.ctx.currentTime;
    const n = this.ctx.createBufferSource();
    n.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(heavy ? 620 : 1150, now);
    bp.frequency.exponentialRampToValueAtTime(heavy ? 240 : 420, now + (heavy ? 0.2 : 0.12));
    bp.Q.value = 1.4;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.01, now);
    g.gain.linearRampToValueAtTime(heavy ? 0.28 : 0.2, now + 0.04);
    g.gain.exponentialRampToValueAtTime(0.001, now + (heavy ? 0.22 : 0.14));
    n.connect(bp);
    bp.connect(g);
    g.connect(this.compressor);
    n.start(now);
    n.stop(now + 0.24);
  }

  public playMeleeHit() {
    if (this.muted || !this.ctx || !this.noiseBuffer || !this.compressor) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(280, now);
    osc.frequency.exponentialRampToValueAtTime(62, now + 0.1);
    g.gain.setValueAtTime(0.32, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    osc.connect(g);
    g.connect(this.compressor);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  public playPinPull() {
    if (this.muted || !this.ctx || !this.compressor) return;
    const now = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(2600, now);
    o.frequency.exponentialRampToValueAtTime(4100, now + 0.055);
    g.gain.setValueAtTime(0.11, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    o.connect(g);
    g.connect(this.compressor);
    o.start(now);
    o.stop(now + 0.08);
  }

  public playGrenadeBounce(vol = 0.2) {
    if (this.muted || !this.ctx || !this.compressor) return;
    const now = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'triangle';
    o.frequency.setValueAtTime(980 + Math.random() * 240, now);
    o.frequency.exponentialRampToValueAtTime(280, now + 0.045);
    g.gain.setValueAtTime(Math.min(0.28, vol), now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
    o.connect(g);
    g.connect(this.compressor);
    o.start(now);
    o.stop(now + 0.06);
  }

  public playExplosion(distanceFactor = 1) {
    if (this.muted || !this.ctx || !this.noiseBuffer || !this.compressor) return;
    const now = this.ctx.currentTime;
    const vol = Math.max(0.08, Math.min(1, distanceFactor));
    const n = this.ctx.createBufferSource();
    n.buffer = this.noiseBuffer;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(920, now);
    lp.frequency.exponentialRampToValueAtTime(95, now + 1.15);
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(0.95 * vol, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 1.25);
    n.connect(lp);
    lp.connect(ng);
    ng.connect(this.compressor);
    if (this.reverbSend) ng.connect(this.reverbSend);
    n.start(now);
    n.stop(now + 1.3);

    const sub = this.ctx.createOscillator();
    const sg = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(95, now);
    sub.frequency.exponentialRampToValueAtTime(20, now + 0.52);
    sg.gain.setValueAtTime(0.85 * vol, now);
    sg.gain.exponentialRampToValueAtTime(0.001, now + 0.58);
    sub.connect(sg);
    sg.connect(this.compressor);
    sub.start(now);
    sub.stop(now + 0.6);
  }

  public playFlashbang(blindStrength = 1) {
    if (this.muted || !this.ctx || !this.noiseBuffer || !this.compressor) return;
    const now = this.ctx.currentTime;
    const n = this.ctx.createBufferSource();
    n.buffer = this.noiseBuffer;
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 1800;
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(0.85, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
    n.connect(hp);
    hp.connect(ng);
    ng.connect(this.compressor);
    n.start(now);
    n.stop(now + 0.28);

    if (blindStrength > 0.15) {
      const ring = this.ctx.createOscillator();
      const rg = this.ctx.createGain();
      ring.type = 'sine';
      ring.frequency.value = 3900;
      rg.gain.setValueAtTime(0.18 * blindStrength, now);
      rg.gain.exponentialRampToValueAtTime(0.0005, now + 2.4 * blindStrength);
      ring.connect(rg);
      rg.connect(this.compressor);
      ring.start(now);
      ring.stop(now + 2.5 * blindStrength);
    }
  }

  public playGasHiss() {
    if (this.muted || !this.ctx || !this.noiseBuffer || !this.compressor) return;
    const now = this.ctx.currentTime;
    const n = this.ctx.createBufferSource();
    n.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 2600;
    bp.Q.value = 0.8;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.18, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 1.1);
    n.connect(bp);
    bp.connect(g);
    g.connect(this.compressor);
    n.start(now);
    n.stop(now + 1.15);
  }

  public playShellBounce() {
    if (this.muted || !this.ctx || !this.compressor) return;
    const now = this.ctx.currentTime;
    // Two tiny high-frequency brass rings mimicking concrete bounces
    for (let i = 0; i < 2; i++) {
      const t = now + i * (0.085 + Math.random() * 0.045);
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      const base = 3900 + Math.random() * 1400;
      osc.frequency.setValueAtTime(base, t);
      osc.frequency.exponentialRampToValueAtTime(base * 0.92, t + 0.028);
      g.gain.setValueAtTime(i === 0 ? 0.036 : 0.018, t);
      g.gain.exponentialRampToValueAtTime(0.0008, t + 0.032);
      osc.connect(g);
      g.connect(this.compressor);
      osc.start(t);
      osc.stop(t + 0.036);
    }
  }

  public playDryFire() {
    if (this.muted || !this.ctx || !this.compressor) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(1250, now);
    osc.frequency.exponentialRampToValueAtTime(340, now + 0.022);
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.028);
    osc.connect(g);
    g.connect(this.compressor);
    osc.start(now);
    osc.stop(now + 0.032);
  }

  /**
   * Layered mechanical reload foley: release latch + magazine slide + seat slap + charging handle rack.
   */
  public playReload(stage: 'start' | 'end') {
    if (this.muted || !this.ctx || !this.noiseBuffer || !this.compressor) return;
    const now = this.ctx.currentTime;

    const click = (offset: number, f0: number, f1: number, dur: number, amp: number, type: OscillatorType = 'triangle') => {
      if (!this.ctx || !this.compressor) return;
      const t = now + offset;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(f0, t);
      osc.frequency.exponentialRampToValueAtTime(f1, t + dur);
      g.gain.setValueAtTime(amp, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur + 0.01);
      osc.connect(g);
      g.connect(this.compressor);
      osc.start(t);
      osc.stop(t + dur + 0.015);
    };

    const scrape = (offset: number, freq: number, dur: number, amp: number) => {
      if (!this.ctx || !this.noiseBuffer || !this.compressor) return;
      const t = now + offset;
      const n = this.ctx.createBufferSource();
      n.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = freq;
      bp.Q.value = 1.6;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(amp, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      n.connect(bp);
      bp.connect(g);
      g.connect(this.compressor);
      n.start(t);
      n.stop(t + dur + 0.01);
    };

    if (stage === 'start') {
      click(0.0, 920, 320, 0.025, 0.16, 'square'); // mag release click
      scrape(0.05, 1650, 0.14, 0.12); // mag sliding out
      click(0.16, 410, 180, 0.055, 0.12, 'triangle');
    } else {
      click(0.0, 260, 88, 0.06, 0.28, 'triangle'); // firm mag slap seat
      scrape(0.02, 2200, 0.055, 0.14);
      // Charging handle rack (back-slide + metallic bolt snap!)
      scrape(0.14, 2400, 0.09, 0.15);
      click(0.14, 780, 420, 0.03, 0.15, 'square');
      click(0.24, 1780, 560, 0.038, 0.24, 'square');
    }
  }

  public playEquip() {
    if (this.muted || !this.ctx || !this.noiseBuffer || !this.compressor) return;
    const now = this.ctx.currentTime;
    const n = this.ctx.createBufferSource();
    n.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1100, now);
    bp.frequency.exponentialRampToValueAtTime(2400, now + 0.08);
    bp.Q.value = 1.4;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.08, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
    n.connect(bp);
    bp.connect(g);
    g.connect(this.compressor);
    n.start(now);
    n.stop(now + 0.11);

    const osc = this.ctx.createOscillator();
    const og = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(980, now + 0.06);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.085);
    og.gain.setValueAtTime(0.09, now + 0.06);
    og.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(og);
    og.connect(this.compressor);
    osc.start(now + 0.06);
    osc.stop(now + 0.095);
  }

  /**
   * Iconic modern FPS hitmarker feedback: crisp tick, meaty kill thump, ceramic headshot crunch.
   */
  public playHitmarker(kind: 'hit' | 'headshot' | 'kill') {
    if (this.muted || !this.ctx || !this.compressor) return;
    const now = this.ctx.currentTime;

    const tick = (freq: number, dur: number, amp: number) => {
      if (!this.ctx || !this.compressor) return;
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'triangle';
      o.frequency.setValueAtTime(freq, now);
      o.frequency.exponentialRampToValueAtTime(freq * 0.42, now + dur);
      g.gain.setValueAtTime(amp, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + dur + 0.008);
      o.connect(g);
      g.connect(this.compressor);
      o.start(now);
      o.stop(now + dur + 0.012);
    };

    if (kind === 'headshot') {
      // Sharp helmet crack + unmistakable high metallic dink!
      tick(2200, 0.045, 0.34);
      const ping = this.ctx.createOscillator();
      const pg = this.ctx.createGain();
      ping.type = 'sine';
      ping.frequency.setValueAtTime(3420, now);
      ping.frequency.exponentialRampToValueAtTime(2480, now + 0.14);
      pg.gain.setValueAtTime(0.24, now);
      pg.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      ping.connect(pg);
      pg.connect(this.compressor);
      ping.start(now);
      ping.stop(now + 0.19);
    } else if (kind === 'kill') {
      // Crisp hit tick + heavy dopamine low-end kill confirm thud
      tick(1650, 0.032, 0.24);
      const thud = this.ctx.createOscillator();
      const tg = this.ctx.createGain();
      thud.type = 'sine';
      thud.frequency.setValueAtTime(220, now);
      thud.frequency.exponentialRampToValueAtTime(52, now + 0.15);
      tg.gain.setValueAtTime(0.32, now);
      tg.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
      thud.connect(tg);
      tg.connect(this.compressor);
      thud.start(now);
      thud.stop(now + 0.18);
    } else {
      tick(1720, 0.026, 0.18);
    }
  }

  public playDamageTaken() {
    if (this.muted || !this.ctx || !this.noiseBuffer || !this.compressor) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.13);
    g.gain.setValueAtTime(0.36, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    osc.connect(g);
    g.connect(this.compressor);
    osc.start(now);
    osc.stop(now + 0.16);

    const n = this.ctx.createBufferSource();
    n.buffer = this.noiseBuffer;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 620;
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(0.18, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    n.connect(lp);
    lp.connect(ng);
    ng.connect(this.compressor);
    n.start(now);
    n.stop(now + 0.1);
  }

  public playFootstep(intensity = 1) {
    if (this.muted || !this.ctx || !this.noiseBuffer || !this.compressor) return;
    const now = this.ctx.currentTime;
    const pitch = 0.88 + Math.random() * 0.24;

    // Boot heel impact on concrete
    const n = this.ctx.createBufferSource();
    n.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = (310 + Math.random() * 140) * pitch;
    filter.Q.value = 0.9;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.11 * intensity, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
    n.connect(filter);
    filter.connect(g);
    g.connect(this.compressor);
    n.start(now);
    n.stop(now + 0.075);

    // Subtle low thud weight
    const thud = this.ctx.createOscillator();
    const tg = this.ctx.createGain();
    thud.type = 'sine';
    thud.frequency.setValueAtTime(105 * pitch, now);
    thud.frequency.exponentialRampToValueAtTime(38, now + 0.055);
    tg.gain.setValueAtTime(0.08 * intensity, now);
    tg.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    thud.connect(tg);
    tg.connect(this.compressor);
    thud.start(now);
    thud.stop(now + 0.065);

    // Subtle tactical rig gear rustle
    const gear = this.ctx.createBufferSource();
    gear.buffer = this.noiseBuffer;
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 2800;
    const gg = this.ctx.createGain();
    gg.gain.setValueAtTime(0.018 * intensity, now + 0.015);
    gg.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    gear.connect(hp);
    hp.connect(gg);
    gg.connect(this.compressor);
    gear.start(now + 0.015);
    gear.stop(now + 0.08);
  }

  public playLand() {
    if (this.muted || !this.ctx || !this.noiseBuffer || !this.compressor) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(112, now);
    osc.frequency.exponentialRampToValueAtTime(32, now + 0.14);
    g.gain.setValueAtTime(0.28, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(g);
    g.connect(this.compressor);
    osc.start(now);
    osc.stop(now + 0.17);

    const n = this.ctx.createBufferSource();
    n.buffer = this.noiseBuffer;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 480;
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(0.14, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    n.connect(lp);
    lp.connect(ng);
    ng.connect(this.compressor);
    n.start(now);
    n.stop(now + 0.12);
  }

  public playScopeClick() {
    if (this.muted || !this.ctx || !this.compressor) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1520, now);
    osc.frequency.exponentialRampToValueAtTime(640, now + 0.025);
    g.gain.setValueAtTime(0.12, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.032);
    osc.connect(g);
    g.connect(this.compressor);
    osc.start(now);
    osc.stop(now + 0.036);
  }
}

export const soundEngine = new SoundEngine();
