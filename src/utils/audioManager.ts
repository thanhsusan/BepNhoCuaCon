import { VOICE_MANIFEST } from '../data/voiceManifest';
import { HeatLevel } from '../types/game';

export interface VoiceStateSnapshot {
  voiceId: string | null;
  text: string;
  isPlaying: boolean;
  muted: boolean;
  hasReplayable: boolean;
}

type VoiceListener = (snapshot: VoiceStateSnapshot) => void;

class KitchenAudioManager {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private voiceEl: HTMLAudioElement | null = null;
  private currentVoiceId: string | null = null;
  private currentText = 'Chào mừng con đến với Bếp Nhỏ Của Con nha!';
  private isVoicePlaying = false;
  private muted = false;
  private sfxMuted = false;
  private unlocked = false;
  private listeners = new Set<VoiceListener>();
  private lastVoiceFallbackTimer: number | null = null;

  // Looping cooking foley nodes
  private waterGain: GainNode | null = null;
  private waterSource: AudioBufferSourceNode | null = null;
  private waterFilter: BiquadFilterNode | null = null;

  private sizzleGain: GainNode | null = null;
  private sizzleSource: AudioBufferSourceNode | null = null;
  private sizzleFilter: BiquadFilterNode | null = null;
  private sizzleCrackleTimer: number | null = null;
  private sizzleLevel: HeatLevel = 0;

  private boilGain: GainNode | null = null;
  private boilTimer: number | null = null;
  private boilLevel: HeatLevel = 0;

  constructor() {
    if (typeof window !== 'undefined') {
      const unlockOnce = () => {
        this.unlock();
        window.removeEventListener('pointerdown', unlockOnce, true);
        window.removeEventListener('keydown', unlockOnce, true);
      };
      window.addEventListener('pointerdown', unlockOnce, true);
      window.addEventListener('keydown', unlockOnce, true);
    }
  }

  public unlock(): void {
    if (this.unlocked && this.ctx && this.ctx.state === 'running') return;
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!this.ctx && AudioCtx) {
        this.ctx = new AudioCtx();
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {});
      }
      if (this.ctx && !this.noiseBuffer) {
        const sampleRate = this.ctx.sampleRate;
        const length = sampleRate * 2;
        const buffer = this.ctx.createBuffer(1, length, sampleRate);
        const data = buffer.getChannelData(0);
        // Pink-ish noise for warm kitchen textures
        let b0 = 0;
        let b1 = 0;
        let b2 = 0;
        for (let i = 0; i < length; i++) {
          const white = Math.random() * 2 - 1;
          b0 = 0.997 * b0 + white * 0.029;
          b1 = 0.985 * b1 + white * 0.032;
          b2 = 0.950 * b2 + white * 0.048;
          data[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + white * 0.18) * 1.4));
        }
        this.noiseBuffer = buffer;
      }
      this.unlocked = true;
    } catch {
      // Ignore if AudioContext cannot initialize
    }
  }

  public subscribe(listener: VoiceListener): () => void {
    this.listeners.add(listener);
    listener(this.getSnapshot());
    return () => {
      this.listeners.delete(listener);
    };
  }

  public getSnapshot(): VoiceStateSnapshot {
    return {
      voiceId: this.currentVoiceId,
      text: this.currentText,
      isPlaying: this.isVoicePlaying,
      muted: this.muted,
      hasReplayable: Boolean(this.currentVoiceId && VOICE_MANIFEST[this.currentVoiceId]),
    };
  }

  private emit(): void {
    const snap = this.getSnapshot();
    this.listeners.forEach((fn) => fn(snap));
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    this.sfxMuted = muted;
    if (muted) {
      this.stopVoice();
      this.stopAllCookingLoops();
    }
    this.emit();
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  public setSubtitle(text: string, voiceId?: string): void {
    this.currentText = text;
    if (voiceId) {
      this.currentVoiceId = voiceId;
    }
    this.emit();
  }

  public stopVoice(): void {
    if (this.lastVoiceFallbackTimer !== null) {
      window.clearTimeout(this.lastVoiceFallbackTimer);
      this.lastVoiceFallbackTimer = null;
    }
    if (this.voiceEl) {
      try {
        this.voiceEl.pause();
        this.voiceEl.currentTime = 0;
        this.voiceEl.onended = null;
        this.voiceEl.onerror = null;
      } catch {
        // ignore
      }
      this.voiceEl = null;
    }
    this.isVoicePlaying = false;
    this.emit();
  }

  public playVoice(voiceId: string, customSubtitle?: string): void {
    const entry = VOICE_MANIFEST[voiceId];
    this.stopVoice();
    this.currentVoiceId = voiceId;
    this.currentText = customSubtitle ?? entry?.text ?? this.currentText;
    if (!entry || this.muted) {
      this.isVoicePlaying = false;
      this.emit();
      return;
    }
    this.unlock();
    try {
      const audio = new Audio(entry.url);
      audio.preload = 'auto';
      audio.volume = 0.96;
      this.voiceEl = audio;
      this.isVoicePlaying = true;
      this.emit();

      audio.onended = () => {
        if (this.voiceEl === audio) {
          this.isVoicePlaying = false;
          this.voiceEl = null;
          this.emit();
        }
      };
      audio.onerror = () => {
        if (this.voiceEl === audio) {
          this.isVoicePlaying = false;
          this.voiceEl = null;
          this.emit();
        }
      };

      const playPromise = audio.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => {
          if (this.voiceEl === audio) {
            this.isVoicePlaying = false;
            this.emit();
          }
        });
      }
    } catch {
      this.isVoicePlaying = false;
      this.emit();
    }
  }

  public replayVoice(): void {
    if (this.currentVoiceId) {
      this.playVoice(this.currentVoiceId, this.currentText);
    }
  }

  // ===== Web Audio API Cooking Foley (100% procedural, zero external assets) =====

  private ensureReady(): AudioContext | null {
    if (this.sfxMuted) return null;
    this.unlock();
    return this.ctx && this.ctx.state === 'running' ? this.ctx : null;
  }

  public setWaterFlow(active: boolean, intensity = 1): void {
    if (!active || this.sfxMuted) {
      this.stopWater();
      return;
    }
    const ctx = this.ensureReady();
    if (!ctx || !this.noiseBuffer) return;

    if (!this.waterSource || !this.waterGain || !this.waterFilter) {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      src.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 1100;
      filter.Q.value = 0.7;

      const gain = ctx.createGain();
      gain.gain.value = 0.001;

      src.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      src.start();

      this.waterSource = src;
      this.waterFilter = filter;
      this.waterGain = gain;
    }

    const now = ctx.currentTime;
    const target = Math.max(0.01, Math.min(0.16, 0.11 * intensity));
    this.waterGain.gain.cancelScheduledValues(now);
    this.waterGain.gain.linearRampToValueAtTime(target, now + 0.08);
    this.waterFilter.frequency.linearRampToValueAtTime(950 + intensity * 450, now + 0.12);
  }

  public stopWater(): void {
    if (this.waterGain && this.ctx) {
      const now = this.ctx.currentTime;
      const g = this.waterGain;
      const s = this.waterSource;
      try {
        g.gain.cancelScheduledValues(now);
        g.gain.linearRampToValueAtTime(0.0001, now + 0.08);
        window.setTimeout(() => {
          try {
            s?.stop();
            s?.disconnect();
            g.disconnect();
          } catch {
            // ignore
          }
        }, 120);
      } catch {
        // ignore
      }
    }
    this.waterSource = null;
    this.waterFilter = null;
    this.waterGain = null;
  }

  public setSizzleLevel(heatLevel: HeatLevel): void {
    this.sizzleLevel = heatLevel;
    if (heatLevel === 0 || this.sfxMuted) {
      this.stopSizzle();
      return;
    }
    const ctx = this.ensureReady();
    if (!ctx || !this.noiseBuffer) return;

    if (!this.sizzleSource || !this.sizzleGain || !this.sizzleFilter) {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      src.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.value = 2600;

      const gain = ctx.createGain();
      gain.gain.value = 0.001;

      src.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      src.start();

      this.sizzleSource = src;
      this.sizzleFilter = filter;
      this.sizzleGain = gain;
    }

    const volMap: Record<HeatLevel, number> = { 0: 0, 1: 0.025, 2: 0.065, 3: 0.115 };
    const freqMap: Record<HeatLevel, number> = { 0: 2400, 1: 3200, 2: 2600, 3: 2100 };
    const now = ctx.currentTime;
    this.sizzleGain.gain.cancelScheduledValues(now);
    this.sizzleGain.gain.linearRampToValueAtTime(volMap[heatLevel], now + 0.15);
    this.sizzleFilter.frequency.linearRampToValueAtTime(freqMap[heatLevel], now + 0.15);

    if (this.sizzleCrackleTimer === null) {
      const tick = () => {
        if (this.sizzleLevel === 0 || this.sfxMuted) {
          this.sizzleCrackleTimer = null;
          return;
        }
        this.playMicroCrackle(this.sizzleLevel);
        const baseDelay = this.sizzleLevel === 3 ? 95 : this.sizzleLevel === 2 ? 165 : 290;
        this.sizzleCrackleTimer = window.setTimeout(tick, baseDelay + Math.random() * 140);
      };
      this.sizzleCrackleTimer = window.setTimeout(tick, 120);
    }
  }

  private playMicroCrackle(level: HeatLevel): void {
    const ctx = this.ensureReady();
    if (!ctx || !this.noiseBuffer) return;
    try {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 2600 + Math.random() * 2400;
      filter.Q.value = 4.0;
      const gain = ctx.createGain();
      const peak = level === 3 ? 0.065 : level === 2 ? 0.04 : 0.02;
      const now = ctx.currentTime;
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(peak, now + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.04);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      src.start(now, Math.random() * 1.2, 0.05);
    } catch {
      // ignore
    }
  }

  public stopSizzle(): void {
    this.sizzleLevel = 0;
    if (this.sizzleCrackleTimer !== null) {
      window.clearTimeout(this.sizzleCrackleTimer);
      this.sizzleCrackleTimer = null;
    }
    if (this.sizzleGain && this.ctx) {
      const now = this.ctx.currentTime;
      const g = this.sizzleGain;
      const s = this.sizzleSource;
      try {
        g.gain.cancelScheduledValues(now);
        g.gain.linearRampToValueAtTime(0.0001, now + 0.12);
        window.setTimeout(() => {
          try {
            s?.stop();
            s?.disconnect();
            g.disconnect();
          } catch {
            // ignore
          }
        }, 160);
      } catch {
        // ignore
      }
    }
    this.sizzleSource = null;
    this.sizzleFilter = null;
    this.sizzleGain = null;
  }

  public setBoilLevel(heatLevel: HeatLevel): void {
    this.boilLevel = heatLevel;
    if (heatLevel === 0 || this.sfxMuted) {
      this.stopBoil();
      return;
    }
    if (this.boilTimer === null) {
      const tick = () => {
        if (this.boilLevel === 0 || this.sfxMuted) {
          this.boilTimer = null;
          return;
        }
        this.playBubblePop(this.boilLevel);
        const delay = this.boilLevel === 3 ? 110 : this.boilLevel === 2 ? 200 : 340;
        this.boilTimer = window.setTimeout(tick, delay + Math.random() * 140);
      };
      this.boilTimer = window.setTimeout(tick, 140);
    }
  }

  private playBubblePop(level: HeatLevel): void {
    const ctx = this.ensureReady();
    if (!ctx) return;
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const now = ctx.currentTime;
      const base = 180 + Math.random() * 240;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(base, now);
      osc.frequency.exponentialRampToValueAtTime(base * 2.1, now + 0.055);
      const peak = level === 3 ? 0.055 : level === 2 ? 0.036 : 0.022;
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(peak, now + 0.014);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.07);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.08);
    } catch {
      // ignore
    }
  }

  public stopBoil(): void {
    this.boilLevel = 0;
    if (this.boilTimer !== null) {
      window.clearTimeout(this.boilTimer);
      this.boilTimer = null;
    }
    this.boilGain = null;
  }

  public stopAllCookingLoops(): void {
    this.stopWater();
    this.stopSizzle();
    this.stopBoil();
  }

  public playChop(quality = 0.8): void {
    const ctx = this.ensureReady();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      // Warm wooden board knock "cộc"
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const pitchBoost = 0.92 + quality * 0.16;
      osc.frequency.setValueAtTime(195 * pitchBoost, now);
      osc.frequency.exponentialRampToValueAtTime(88, now + 0.055);
      gain.gain.setValueAtTime(0.24, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.09);

      // Knife crisp transient
      if (this.noiseBuffer) {
        const src = ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.value = 1800;
        filter.Q.value = 1.6;
        const ng = ctx.createGain();
        ng.gain.setValueAtTime(0.11, now);
        ng.gain.exponentialRampToValueAtTime(0.001, now + 0.03);
        src.connect(filter);
        filter.connect(ng);
        ng.connect(ctx.destination);
        src.start(now, Math.random(), 0.04);
      }
    } catch {
      // ignore
    }
  }

  public playEggCrack(): void {
    const ctx = this.ensureReady();
    if (!ctx || !this.noiseBuffer) return;
    try {
      const now = ctx.currentTime;
      for (let i = 0; i < 2; i++) {
        const t = now + i * 0.045;
        const src = ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.value = 2600 + i * 900;
        filter.Q.value = 3.2;
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.18, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.045);
        src.connect(filter);
        filter.connect(gain);
        gain.connect(ctx.destination);
        src.start(t, Math.random(), 0.055);
      }
    } catch {
      // ignore
    }
  }

  public playCeramicClink(): void {
    const ctx = this.ensureReady();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      [1920 + Math.random() * 160, 3140 + Math.random() * 220].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now);
        gain.gain.setValueAtTime(idx === 0 ? 0.055 : 0.03, now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.085);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.095);
      });
    } catch {
      // ignore
    }
  }

  public playSpoonPour(): void {
    const ctx = this.ensureReady();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(420, now);
      osc.frequency.exponentialRampToValueAtTime(640, now + 0.11);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.15);
    } catch {
      // ignore
    }
  }

  public playStoveClick(on: boolean): void {
    const ctx = this.ensureReady();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(on ? 520 : 280, now);
      osc.frequency.exponentialRampToValueAtTime(on ? 780 : 180, now + 0.04);
      gain.gain.setValueAtTime(0.06, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.065);
    } catch {
      // ignore
    }
  }

  public playDishClatter(): void {
    const ctx = this.ensureReady();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      [620, 1280, 2140].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now + idx * 0.02);
        gain.gain.setValueAtTime(0.075 / (idx + 1), now + idx * 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.02 + 0.14);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + idx * 0.02);
        osc.stop(now + idx * 0.02 + 0.16);
      });
    } catch {
      // ignore
    }
  }

  public playSuccessChime(): void {
    const ctx = this.ensureReady();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      // Warm Vietnamese pentatonic chime (C5, D5, E5, G5, C6)
      [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
        const t = now + idx * 0.085;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.001, t);
        gain.gain.linearRampToValueAtTime(0.095, t + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.42);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.45);
      });
    } catch {
      // ignore
    }
  }

  public playSoftOops(): void {
    const ctx = this.ensureReady();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(360, now);
      osc.frequency.exponentialRampToValueAtTime(220, now + 0.22);
      gain.gain.setValueAtTime(0.09, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.27);
    } catch {
      // ignore
    }
  }
}

export const audioManager = new KitchenAudioManager();
