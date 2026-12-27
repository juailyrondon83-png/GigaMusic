import { EQ_FREQUENCIES, getMasteringProfile } from './eqConfig';
import type { MasteringMode, Track } from '../types/music';

/** Build safe CORS-free proxy URL for real remote streams so Web Audio Mastering, EQ & Analyser work cleanly */
export function resolvePlaybackUrl(track: Track): string {
  if (!track.previewUrl) return '';
  if (
    track.previewUrl.startsWith('blob:') ||
    track.previewUrl.startsWith('/api/')
  ) {
    return track.previewUrl;
  }
  return `/api/music/audio?url=${encodeURIComponent(track.previewUrl)}`;
}

/**
 * Real Studio Mastering Web Audio engine:
 * Sub-rumble HPF -> Warmth Lowshelf -> Mud Cut -> Vocal Presence -> Air Exciter
 * -> 5-Band Graphic EQ -> Subtle Stereo Spatializer -> Transparent Peak Limiter -> Analyser
 */
export class AuraAudioEngine {
  private audio: HTMLAudioElement;
  private ctx: AudioContext | null = null;
  private sourceNode: MediaElementAudioSourceNode | null = null;

  // Mastering DSP nodes
  private hpFilter: BiquadFilterNode | null = null;
  private warmthNode: BiquadFilterNode | null = null;
  private mudCutNode: BiquadFilterNode | null = null;
  private vocalNode: BiquadFilterNode | null = null;
  private airNode: BiquadFilterNode | null = null;
  private headroomNode: GainNode | null = null;

  // User 5-band EQ
  private eqNodes: BiquadFilterNode[] = [];

  // Subtle stereo width (Haas cross-feed)
  private drySpatialGain: GainNode | null = null;
  private wetSpatialGain: GainNode | null = null;
  private spatialDelay: DelayNode | null = null;
  private spatialHighpass: BiquadFilterNode | null = null;

  // Transparent mastering limiter (replaces harsh over-compression)
  private limiter: DynamicsCompressorNode | null = null;
  private gainNode: GainNode | null = null;
  private analyser: AnalyserNode | null = null;
  private freqData: Uint8Array<ArrayBuffer> | null = null;
  private activeBlobUrl: string | null = null;

  private volume = 0.88;
  private muted = false;
  private eqGains: [number, number, number, number, number] = [0, 0, 0, 0, 0];
  private normalize = true;
  private masteringMode: MasteringMode = 'studio';

  constructor() {
    this.audio = new Audio();
    this.audio.crossOrigin = 'anonymous';
    this.audio.preload = 'auto';
  }

  public get element(): HTMLAudioElement {
    return this.audio;
  }

  private ensureGraph() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {});
      }
      return;
    }

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    try {
      this.ctx = new AudioCtx();
      this.sourceNode = this.ctx.createMediaElementSource(this.audio);

      // 1. Sub-rumble clean high-pass (eliminates muddy low distortion)
      this.hpFilter = this.ctx.createBiquadFilter();
      this.hpFilter.type = 'highpass';
      this.hpFilter.Q.value = 0.707;

      // 2. Tight warmth / punch low shelf
      this.warmthNode = this.ctx.createBiquadFilter();
      this.warmthNode.type = 'lowshelf';
      this.warmthNode.frequency.value = 95;

      // 3. Mud / cardboard box cut at 280 Hz
      this.mudCutNode = this.ctx.createBiquadFilter();
      this.mudCutNode.type = 'peaking';
      this.mudCutNode.frequency.value = 280;
      this.mudCutNode.Q.value = 1.4;

      // 4. Vocal presence / clarity enhancer at 3.1 kHz
      this.vocalNode = this.ctx.createBiquadFilter();
      this.vocalNode.type = 'peaking';
      this.vocalNode.frequency.value = 3100;
      this.vocalNode.Q.value = 1.05;

      // 5. Silky studio air / brilliance exciter at 11.5 kHz
      this.airNode = this.ctx.createBiquadFilter();
      this.airNode.type = 'highshelf';
      this.airNode.frequency.value = 11500;

      // 6. Clean digital headroom gain before EQ & limiter
      this.headroomNode = this.ctx.createGain();

      // 7. User 5-band graphic EQ
      this.eqNodes = EQ_FREQUENCIES.map((freq, idx) => {
        const filter = this.ctx!.createBiquadFilter();
        filter.type =
          idx === 0 ? 'lowshelf' : idx === EQ_FREQUENCIES.length - 1 ? 'highshelf' : 'peaking';
        filter.frequency.value = freq;
        filter.Q.value = 1.1;
        filter.gain.value = this.eqGains[idx];
        return filter;
      });

      // 8. Subtle spatial ambient stereo depth (high-passed so bass stays tight & mono-centered)
      this.drySpatialGain = this.ctx.createGain();
      this.drySpatialGain.gain.value = 1;
      this.wetSpatialGain = this.ctx.createGain();
      this.spatialDelay = this.ctx.createDelay(0.05);
      this.spatialDelay.delayTime.value = 0.013;
      this.spatialHighpass = this.ctx.createBiquadFilter();
      this.spatialHighpass.type = 'highpass';
      this.spatialHighpass.frequency.value = 420;

      // 9. Transparent soft peak limiter (stops clipping without squashing music)
      this.limiter = this.ctx.createDynamicsCompressor();

      // 10. Output gain & FFT analyser
      this.gainNode = this.ctx.createGain();
      this.gainNode.gain.value = this.muted ? 0 : this.volume;

      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 128;
      this.analyser.smoothingTimeConstant = 0.82;
      this.freqData = new Uint8Array(new ArrayBuffer(this.analyser.frequencyBinCount));

      // Connect series mastering chain
      this.sourceNode.connect(this.hpFilter);
      this.hpFilter.connect(this.warmthNode);
      this.warmthNode.connect(this.mudCutNode);
      this.mudCutNode.connect(this.vocalNode);
      this.vocalNode.connect(this.airNode);
      this.airNode.connect(this.headroomNode);

      let node: AudioNode = this.headroomNode;
      for (const eq of this.eqNodes) {
        node.connect(eq);
        node = eq;
      }

      // Spatial parallel blend (high-passed air delay adds spaciousness cleanly)
      node.connect(this.drySpatialGain);
      this.drySpatialGain.connect(this.limiter);

      node.connect(this.spatialHighpass);
      this.spatialHighpass.connect(this.spatialDelay);
      this.spatialDelay.connect(this.wetSpatialGain);
      this.wetSpatialGain.connect(this.limiter);

      // Final output stage
      this.limiter.connect(this.gainNode);
      this.gainNode.connect(this.analyser);
      this.analyser.connect(this.ctx.destination);

      this.applyMasteringMode(this.masteringMode);
      this.applyNormalization(this.normalize);
    } catch {
      // Direct HTMLAudioElement fallback
    }
  }

  public applyMasteringMode(mode: MasteringMode): void {
    this.masteringMode = mode;
    if (!this.ctx || !this.hpFilter || !this.warmthNode || !this.mudCutNode || !this.vocalNode || !this.airNode || !this.headroomNode || !this.wetSpatialGain) {
      return;
    }
    const profile = getMasteringProfile(mode);
    const now = this.ctx.currentTime;
    this.hpFilter.frequency.setTargetAtTime(profile.subCutHz, now, 0.04);
    this.warmthNode.gain.setTargetAtTime(profile.warmthDb, now, 0.04);
    this.mudCutNode.gain.setTargetAtTime(profile.mudCutDb, now, 0.04);
    this.vocalNode.gain.setTargetAtTime(profile.vocalBoostDb, now, 0.04);
    this.airNode.gain.setTargetAtTime(profile.airDb, now, 0.04);
    this.headroomNode.gain.setTargetAtTime(profile.headroomGain, now, 0.04);
    this.wetSpatialGain.gain.setTargetAtTime(profile.spatialWidth, now, 0.05);
  }

  public async loadTrack(track: Track, offlineBlob?: Blob | null, crossfadeSec = 0): Promise<void> {
    this.ensureGraph();

    if (crossfadeSec > 0 && !this.audio.paused && this.gainNode && this.ctx) {
      const now = this.ctx.currentTime;
      const fadeDur = Math.min(0.4, crossfadeSec * 0.14);
      this.gainNode.gain.cancelScheduledValues(now);
      this.gainNode.gain.setValueAtTime(this.gainNode.gain.value, now);
      this.gainNode.gain.linearRampToValueAtTime(0.02, now + fadeDur);
    }

    if (this.activeBlobUrl) {
      URL.revokeObjectURL(this.activeBlobUrl);
      this.activeBlobUrl = null;
    }

    if (offlineBlob) {
      const blobUrl = URL.createObjectURL(offlineBlob);
      this.activeBlobUrl = blobUrl;
      this.audio.src = blobUrl;
    } else if (track.previewUrl) {
      this.audio.src = resolvePlaybackUrl(track);
    } else {
      this.audio.removeAttribute('src');
      throw new Error('Esta pista no tiene fuente de audio disponible.');
    }

    this.audio.load();

    if (this.gainNode && this.ctx) {
      const now = this.ctx.currentTime;
      const target = this.muted ? 0 : this.volume;
      const fadeIn = crossfadeSec > 0 ? Math.min(0.7, crossfadeSec * 0.22) : 0.06;
      this.gainNode.gain.cancelScheduledValues(now);
      this.gainNode.gain.setValueAtTime(0.05, now);
      this.gainNode.gain.linearRampToValueAtTime(target, now + fadeIn);
    }
  }

  public async play(): Promise<void> {
    this.ensureGraph();
    await this.audio.play();
  }

  public pause(): void {
    this.audio.pause();
  }

  public seek(timeSec: number): void {
    if (!Number.isFinite(timeSec)) return;
    const max = Number.isFinite(this.audio.duration) ? this.audio.duration : 9999;
    this.audio.currentTime = Math.max(0, Math.min(max, timeSec));
  }

  public setVolume(vol: number): void {
    this.volume = Math.max(0, Math.min(1, vol));
    this.audio.volume = this.muted ? 0 : this.volume;
    if (this.gainNode && this.ctx) {
      this.gainNode.gain.setTargetAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime, 0.03);
    }
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    this.audio.muted = muted;
    if (this.gainNode && this.ctx) {
      this.gainNode.gain.setTargetAtTime(muted ? 0 : this.volume, this.ctx.currentTime, 0.03);
    }
  }

  public setPlaybackRate(rate: number): void {
    this.audio.playbackRate = Math.max(0.5, Math.min(2, rate));
  }

  public setEqGains(gains: [number, number, number, number, number]): void {
    this.eqGains = gains;
    this.eqNodes.forEach((node, idx) => {
      if (this.ctx) {
        node.gain.setTargetAtTime(gains[idx] ?? 0, this.ctx.currentTime, 0.04);
      } else {
        node.gain.value = gains[idx] ?? 0;
      }
    });
  }

  public applyNormalization(enabled: boolean): void {
    this.normalize = enabled;
    if (!this.limiter) return;
    if (enabled) {
      // Gentle transparent broadcast-style leveling + peak ceiling
      this.limiter.threshold.value = -10;
      this.limiter.knee.value = 14;
      this.limiter.ratio.value = 2.6;
      this.limiter.attack.value = 0.012;
      this.limiter.release.value = 0.22;
    } else {
      // Pure peak safety limiter only (preserves full dynamic punch)
      this.limiter.threshold.value = -1.5;
      this.limiter.knee.value = 4;
      this.limiter.ratio.value = 14;
      this.limiter.attack.value = 0.003;
      this.limiter.release.value = 0.12;
    }
  }

  public getSpectrumData(isPlaying: boolean, fallbackPhase: number): Uint8Array {
    const out = new Uint8Array(64);
    if (this.analyser && this.freqData && isPlaying && !this.audio.paused) {
      this.analyser.getByteFrequencyData(this.freqData);
      let energy = 0;
      for (let i = 0; i < Math.min(out.length, this.freqData.length); i++) {
        out[i] = this.freqData[i];
        energy += this.freqData[i];
      }
      if (energy > 20) return out;
    }

    for (let i = 0; i < out.length; i++) {
      const arch = Math.sin((i / out.length) * Math.PI);
      const wave =
        0.5 +
        0.3 * Math.sin(fallbackPhase * 2.2 + i * 0.35) +
        0.2 * Math.cos(fallbackPhase * 3.1 - i * 0.55);
      out[i] = Math.round(Math.max(12, Math.min(235, (isPlaying ? 185 : 70) * arch * wave)));
    }
    return out;
  }

  public sampleFrequencyData(bars: number): number[] {
    if (!this.analyser || !this.freqData || this.audio.paused) {
      return new Array(bars).fill(0);
    }
    this.analyser.getByteFrequencyData(this.freqData);
    const out: number[] = [];
    const usable = Math.max(1, Math.floor(this.freqData.length * 0.85));
    const step = usable / bars;
    for (let i = 0; i < bars; i++) {
      const idx = Math.min(this.freqData.length - 1, Math.floor(i * step));
      out.push(this.freqData[idx] / 255);
    }
    return out;
  }
}

export const audioEngine = new AuraAudioEngine();
