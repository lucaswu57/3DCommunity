export type MusicStyleId = 'waves-only' | 'coastal-piano' | 'sunset-lounge' | 'mountain-zen';

export interface MusicStyleMeta {
  id: MusicStyleId;
  name: string;
  shortTag: string;
  description: string;
}

export const MUSIC_STYLES: MusicStyleMeta[] = [
  {
    id: 'coastal-piano',
    name: '暖阳海岸轻钢琴',
    shortTag: '海风海浪 · 现代轻钢琴',
    description: '温柔毡槌钢琴分解和弦伴随阵阵海风与潮汐涌浪，契合晴空看房与园林漫步',
  },
  {
    id: 'waves-only',
    name: '纯享赤湾海风海浪',
    shortTag: '纯自然白噪音 · 偶发海鸥',
    description: '纯粹伶仃洋潮汐拍岸、海风轻拂与远海偶发海鸥鸣叫，无乐器旋律干扰',
  },
  {
    id: 'sunset-lounge',
    name: '港湾落日松弛曲',
    shortTag: '暮色海风 · 微醺电钢',
    description: '慵懒温暖的电钢琴爵士七和弦与柔和低音，契合赤湾港夕阳火烧云与夜景',
  },
  {
    id: 'mountain-zen',
    name: '栖山听海禅意',
    shortTag: '海风林鸟 · 古琴风铃',
    description: '五声泛音古琴、随风轻响的空灵风铃与赤湾山林清脆鸟鸣，静谧疗愈',
  },
];

export interface SpatialAudioHint {
  /** 0..1: higher when standing on high balcony or facing/approaching southern sea */
  seaPresence: number;
  /** 0..1: higher when camera is near Chiwan Mountain / Sports Park / low garden */
  mountainPresence: number;
  /** 0..1: higher on high floors / balcony first-person mode (enhances airy sea breeze) */
  breezeAltitude: number;
}

class MountainSeaAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private natureBus: GainNode | null = null;
  private reverbNode: ConvolverNode | null = null;
  private reverbSend: GainNode | null = null;

  // Nature continuous nodes
  private surfSourceL: AudioBufferSourceNode | null = null;
  private surfSourceR: AudioBufferSourceNode | null = null;
  private breezeSource: AudioBufferSourceNode | null = null;
  private surfSpatialGain: GainNode | null = null;
  private breezeSpatialGain: GainNode | null = null;
  private breezeFilter: BiquadFilterNode | null = null;
  private padNodes: { osc: OscillatorNode; gain: GainNode }[] = [];

  private schedulerTimer: number | null = null;
  private birdTimer: number | null = null;
  private stepIndex = 0;

  private isPlaying = false;
  private style: MusicStyleId = 'coastal-piano';
  private musicVolume = 0.36; // 0..1
  private natureVolume = 0.48; // 0..1
  private spatial: SpatialAudioHint = {
    seaPresence: 0.65,
    mountainPresence: 0.35,
    breezeAltitude: 0.45,
  };

  private createPinkNoiseBuffer(ctx: AudioContext, seconds: number, seedOffset = 0): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(2, length, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = buf.getChannelData(ch);
      let b0 = 0,
        b1 = 0,
        b2 = 0,
        b3 = 0,
        b4 = 0,
        b5 = 0,
        b6 = 0;
      let s = 13579 + ch * 7919 + seedOffset * 3571;
      const rnd = () => {
        s = (s * 16807) % 2147483647;
        return (s - 1) / 1073741823.5 - 1.0;
      };
      // Cross-fade loop seam smoothly over 0.5s
      const fadeSamples = Math.floor(ctx.sampleRate * 0.5);
      for (let i = 0; i < length; i++) {
        const white = rnd();
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.969 * b2 + white * 0.153852;
        b3 = 0.8665 * b3 + white * 0.3104856;
        b4 = 0.55 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.016898;
        const pink = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.042;
        b6 = white * 0.115926;
        data[i] = pink;
      }
      for (let i = 0; i < fadeSamples; i++) {
        const a = i / fadeSamples;
        const tailIdx = length - fadeSamples + i;
        data[tailIdx] = data[tailIdx] * (1 - a) + data[i] * a;
      }
    }
    return buf;
  }

  private createStereoReverbBuffer(ctx: AudioContext, duration = 2.6): AudioBuffer {
    const len = Math.floor(ctx.sampleRate * duration);
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < len; i++) {
        const t = i / len;
        const env = Math.pow(1 - t, 2.75);
        const raw = (Math.random() * 2 - 1) * env;
        // Warm low-passed concert-hall decay
        lp = lp * 0.72 + raw * 0.28;
        d[i] = lp * 0.55;
      }
    }
    return buf;
  }

  private ensureContext(): AudioContext | null {
    if (this.ctx) return this.ctx;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;

    const ctx = new AudioCtx();
    this.ctx = ctx;

    const master = ctx.createGain();
    master.gain.setValueAtTime(0.0001, ctx.currentTime);
    master.connect(ctx.destination);
    this.masterGain = master;

    const musicBus = ctx.createGain();
    musicBus.gain.setValueAtTime(this.musicVolume, ctx.currentTime);
    musicBus.connect(master);
    this.musicBus = musicBus;

    const natureBus = ctx.createGain();
    natureBus.gain.setValueAtTime(this.natureVolume, ctx.currentTime);
    natureBus.connect(master);
    this.natureBus = natureBus;

    // Lush Stereo Convolution Reverb Bus
    const convolver = ctx.createConvolver();
    convolver.buffer = this.createStereoReverbBuffer(ctx, 2.6);
    const reverbSend = ctx.createGain();
    reverbSend.gain.setValueAtTime(0.58, ctx.currentTime);
    reverbSend.connect(convolver);
    convolver.connect(master);
    this.reverbNode = convolver;
    this.reverbSend = reverbSend;

    this.setupNatureLayers(ctx, natureBus);
    this.rebuildWarmPad();
    return ctx;
  }

  private setupNatureLayers(ctx: AudioContext, natureBus: GainNode) {
    const noiseBuf = this.createPinkNoiseBuffer(ctx, 8.0, 1);
    const noiseBuf2 = this.createPinkNoiseBuffer(ctx, 9.5, 2);

    // 1) Rolling Stereo Ocean Surf Layer (Tidal Swell LFOs modulating wave crash filter & amplitude!)
    const surfSpatial = ctx.createGain();
    surfSpatial.gain.setValueAtTime(0.75, ctx.currentTime);
    surfSpatial.connect(natureBus);
    this.surfSpatialGain = surfSpatial;

    const buildWaveChannel = (buf: AudioBuffer, panVal: number, swellHz: number) => {
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(340, ctx.currentTime);
      filter.Q.setValueAtTime(0.85, ctx.currentTime);

      const waveGain = ctx.createGain();
      waveGain.gain.setValueAtTime(0.32, ctx.currentTime);

      const panner = ctx.createStereoPanner();
      panner.pan.setValueAtTime(panVal, ctx.currentTime);

      // Slow ocean swell LFO (~9–11s per wave crest & foam recede!)
      const lfo = ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.setValueAtTime(swellHz, ctx.currentTime);

      const lfoAmpGain = ctx.createGain();
      lfoAmpGain.gain.setValueAtTime(0.24, ctx.currentTime);
      lfo.connect(lfoAmpGain);
      lfoAmpGain.connect(waveGain.gain);

      const lfoFreqGain = ctx.createGain();
      lfoFreqGain.gain.setValueAtTime(290, ctx.currentTime);
      lfo.connect(lfoFreqGain);
      lfoFreqGain.connect(filter.frequency);

      src.connect(filter);
      filter.connect(waveGain);
      waveGain.connect(panner);
      panner.connect(surfSpatial);

      src.start();
      lfo.start();
      return src;
    };

    this.surfSourceL = buildWaveChannel(noiseBuf, -0.45, 0.105); // ~9.5s left wave cycle
    this.surfSourceR = buildWaveChannel(noiseBuf2, 0.45, 0.088); // ~11.3s right wave cycle

    // 2) Gusting Coastal Sea Breeze Layer (Airy swept bandpass resonance!)
    const breezeSpatial = ctx.createGain();
    breezeSpatial.gain.setValueAtTime(0.45, ctx.currentTime);
    breezeSpatial.connect(natureBus);
    this.breezeSpatialGain = breezeSpatial;

    const bSrc = ctx.createBufferSource();
    bSrc.buffer = noiseBuf2;
    bSrc.loop = true;

    const bFilter = ctx.createBiquadFilter();
    bFilter.type = 'bandpass';
    bFilter.frequency.setValueAtTime(480, ctx.currentTime);
    bFilter.Q.setValueAtTime(2.4, ctx.currentTime);
    this.breezeFilter = bFilter;

    const bGain = ctx.createGain();
    bGain.gain.setValueAtTime(0.28, ctx.currentTime);

    // Dual incommensurate wind-gust LFOs so sea breeze rises & falls organically
    const gustLfo1 = ctx.createOscillator();
    gustLfo1.type = 'sine';
    gustLfo1.frequency.setValueAtTime(0.068, ctx.currentTime);
    const gustAmp = ctx.createGain();
    gustAmp.gain.setValueAtTime(0.19, ctx.currentTime);
    gustLfo1.connect(gustAmp);
    gustAmp.connect(bGain.gain);

    const gustLfo2 = ctx.createOscillator();
    gustLfo2.type = 'sine';
    gustLfo2.frequency.setValueAtTime(0.115, ctx.currentTime);
    const gustFreq = ctx.createGain();
    gustFreq.gain.setValueAtTime(195, ctx.currentTime);
    gustLfo2.connect(gustFreq);
    gustFreq.connect(bFilter.frequency);

    bSrc.connect(bFilter);
    bFilter.connect(bGain);
    bGain.connect(breezeSpatial);

    bSrc.start();
    gustLfo1.start();
    gustLfo2.start();
    this.breezeSource = bSrc;
  }

  private rebuildWarmPad() {
    this.padNodes.forEach((p) => {
      try {
        p.osc.stop();
        p.osc.disconnect();
      } catch {
        // ignore
      }
    });
    this.padNodes = [];

    if (!this.ctx || !this.musicBus || this.style === 'waves-only') return;

    const ctx = this.ctx;
    const freqs =
      this.style === 'coastal-piano'
        ? [130.81, 196.0, 246.94, 293.66] // Warm Cmaj9 airy coastal pad
        : this.style === 'sunset-lounge'
        ? [110.0, 164.81, 196.0, 261.63] // Mellow Am9 sunset harbor pad
        : [146.83, 220.0, 293.66]; // Pure D-A-D zen drone

    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f * (1 + (idx - 1) * 0.0012), ctx.currentTime);

      const g = ctx.createGain();
      g.gain.setValueAtTime(this.style === 'mountain-zen' ? 0.024 : 0.032, ctx.currentTime);

      osc.connect(g);
      g.connect(this.musicBus!);
      if (this.reverbSend) g.connect(this.reverbSend);
      osc.start();
      this.padNodes.push({ osc, gain: g });
    });
  }

  private triggerMusicalNote() {
    if (!this.ctx || !this.musicBus || !this.isPlaying || this.style === 'waves-only') return;
    const ctx = this.ctx;
    const now = ctx.currentTime;

    if (this.style === 'coastal-piano') {
      // Warm Felt Piano Lyrical Coastal Arpeggio Progression (Cmaj9 -> Fmaj9 -> Am7 -> G6)
      const progressions = [
        [261.63, 329.63, 392.0, 493.88, 587.33, 659.25], // Cmaj9
        [174.61, 261.63, 349.23, 440.0, 523.25, 659.25], // Fmaj9
        [220.0, 261.63, 329.63, 392.0, 523.25, 587.33], // Am9
        [196.0, 246.94, 293.66, 392.0, 440.0, 587.33], // G6/9
      ];
      const bar = Math.floor(this.stepIndex / 8) % progressions.length;
      const chord = progressions[bar];
      const pattern = [0, 2, 3, 5, 4, 3, 1, 2];
      const noteIdx = pattern[this.stepIndex % pattern.length];
      // Occasional gentle rest for breathing room
      if (this.stepIndex % 11 === 7) {
        this.stepIndex++;
        return;
      }
      const freq = chord[noteIdx];
      this.playFeltPianoNote(ctx, now, freq, noteIdx === 0 ? 0.14 : 0.1, 2.8);
    } else if (this.style === 'sunset-lounge') {
      // Sunset Harbor Rhodes Electric Piano Warm Extended Chords & Slow Melody
      const chords = [
        [174.61, 261.63, 329.63, 440.0, 587.33], // Fmaj13
        [164.81, 246.94, 293.66, 392.0, 493.88], // Em7
        [146.83, 220.0, 261.63, 349.23, 440.0], // Dm9
        [130.81, 196.0, 246.94, 329.63, 392.0], // Cmaj7
      ];
      const stepInBar = this.stepIndex % 8;
      const chord = chords[Math.floor(this.stepIndex / 8) % chords.length];
      if (stepInBar === 0) {
        // Rolled warm Rhodes chord
        chord.slice(0, 4).forEach((f, i) => {
          this.playRhodesNote(ctx, now + i * 0.055, f, 0.075, 3.6);
        });
      } else if (stepInBar === 3 || stepInBar === 5 || stepInBar === 6) {
        const leadFreq = chord[2 + (this.stepIndex % 3)] * (stepInBar === 5 ? 2 : 1);
        this.playRhodesNote(ctx, now, leadFreq, 0.07, 2.4);
      }
    } else if (this.style === 'mountain-zen') {
      // Mountain & Sea Zen Pentatonic Guqin Harmonics + Crystalline Wind Chimes
      const guqinScale = [146.83, 164.81, 196.0, 220.0, 246.94, 293.66, 329.63, 392.0, 440.0];
      const step = this.stepIndex % 10;
      if (step === 0 || step === 3 || step === 6) {
        const f = guqinScale[(this.stepIndex * 3) % guqinScale.length];
        this.playGuqinPluck(ctx, now, f, 0.12, 3.8);
      } else if (step === 8) {
        // Delicate wind chime overtone shimmer
        const chimeBase = [880, 987.77, 1174.66, 1318.51];
        const cf = chimeBase[Math.floor(Math.random() * chimeBase.length)];
        this.playWindChime(ctx, now, cf, 0.045);
        this.playWindChime(ctx, now + 0.24, cf * 1.125, 0.035);
      }
    }

    this.stepIndex++;
  }

  private playFeltPianoNote(
    ctx: AudioContext,
    time: number,
    freq: number,
    peakGain: number,
    dur: number
  ) {
    if (!this.musicBus) return;
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    osc1.type = 'triangle';
    osc2.type = 'sine';
    osc1.frequency.setValueAtTime(freq, time);
    osc2.frequency.setValueAtTime(freq * 2, time);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(Math.min(2200, freq * 4.5), time);
    filter.frequency.exponentialRampToValueAtTime(Math.max(240, freq * 1.3), time + dur * 0.75);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(peakGain, time + 0.028);
    env.gain.exponentialRampToValueAtTime(0.0001, time + dur);

    const subGain = ctx.createGain();
    subGain.gain.setValueAtTime(0.22, time);

    osc1.connect(filter);
    osc2.connect(subGain);
    subGain.connect(filter);
    filter.connect(env);

    env.connect(this.musicBus);
    if (this.reverbSend) env.connect(this.reverbSend);

    osc1.start(time);
    osc2.start(time);
    osc1.stop(time + dur + 0.05);
    osc2.stop(time + dur + 0.05);
  }

  private playRhodesNote(
    ctx: AudioContext,
    time: number,
    freq: number,
    peakGain: number,
    dur: number
  ) {
    if (!this.musicBus) return;
    const carrier = ctx.createOscillator();
    const mod = ctx.createOscillator();
    const modGain = ctx.createGain();

    carrier.type = 'sine';
    carrier.frequency.setValueAtTime(freq, time);

    // Classic Rhodes tine overtone (7x decaying FM bell)
    mod.type = 'sine';
    mod.frequency.setValueAtTime(freq * 7, time);
    modGain.gain.setValueAtTime(freq * 0.65, time);
    modGain.gain.exponentialRampToValueAtTime(0.5, time + 0.35);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(peakGain, time + 0.02);
    env.gain.exponentialRampToValueAtTime(0.0001, time + dur);

    mod.connect(modGain);
    modGain.connect(carrier.frequency);
    carrier.connect(env);

    env.connect(this.musicBus);
    if (this.reverbSend) env.connect(this.reverbSend);

    carrier.start(time);
    mod.start(time);
    carrier.stop(time + dur + 0.05);
    mod.stop(time + dur + 0.05);
  }

  private playGuqinPluck(
    ctx: AudioContext,
    time: number,
    freq: number,
    peakGain: number,
    dur: number
  ) {
    if (!this.musicBus) return;
    const osc = ctx.createOscillator();
    const harmonic = ctx.createOscillator();
    osc.type = 'sawtooth';
    harmonic.type = 'sine';

    // Subtle silk-string pitch slide into note
    osc.frequency.setValueAtTime(freq * 0.985, time);
    osc.frequency.exponentialRampToValueAtTime(freq, time + 0.09);
    harmonic.frequency.setValueAtTime(freq * 2, time);

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(freq * 4.2, time);
    lp.frequency.exponentialRampToValueAtTime(freq * 1.15, time + dur * 0.7);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(peakGain, time + 0.035);
    env.gain.exponentialRampToValueAtTime(0.0001, time + dur);

    osc.connect(lp);
    harmonic.connect(lp);
    lp.connect(env);

    env.connect(this.musicBus);
    if (this.reverbSend) env.connect(this.reverbSend);

    osc.start(time);
    harmonic.start(time);
    osc.stop(time + dur + 0.05);
    harmonic.stop(time + dur + 0.05);
  }

  private playWindChime(ctx: AudioContext, time: number, freq: number, peakGain: number) {
    if (!this.musicBus) return;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, time);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(peakGain, time + 0.012);
    env.gain.exponentialRampToValueAtTime(0.0001, time + 2.6);

    osc.connect(env);
    if (this.reverbSend) env.connect(this.reverbSend);
    env.connect(this.musicBus);

    osc.start(time);
    osc.stop(time + 2.65);
  }

  private triggerNaturalBirdCall() {
    if (!this.ctx || !this.natureBus || !this.isPlaying) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;

    const preferMountainBird =
      this.style === 'mountain-zen' || this.spatial.mountainPresence > this.spatial.seaPresence;

    if (preferMountainBird) {
      // Crisp double-note Chiwan Mountain songbird chirp
      [0, 0.16].forEach((offset, i) => {
        const t0 = now + offset;
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        const fStart = i === 0 ? 2350 : 2680;
        osc.frequency.setValueAtTime(fStart, t0);
        osc.frequency.exponentialRampToValueAtTime(fStart * 1.18, t0 + 0.065);
        osc.frequency.exponentialRampToValueAtTime(fStart * 0.92, t0 + 0.13);

        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.linearRampToValueAtTime(0.026, t0 + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.14);

        const pan = ctx.createStereoPanner();
        pan.pan.setValueAtTime((Math.random() - 0.5) * 1.2, t0);

        osc.connect(g);
        g.connect(pan);
        pan.connect(this.natureBus!);
        if (this.reverbSend) pan.connect(this.reverbSend);

        osc.start(t0);
        osc.stop(t0 + 0.16);
      });
    } else {
      // Distant gliding Lingdingyang seagull cry across the bay
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(1180, now);
      osc.frequency.linearRampToValueAtTime(1420, now + 0.11);
      osc.frequency.exponentialRampToValueAtTime(820, now + 0.48);

      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1250, now);
      bp.Q.setValueAtTime(3.2, now);

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.022, now + 0.08);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.52);

      const pan = ctx.createStereoPanner();
      pan.pan.setValueAtTime((Math.random() - 0.5) * 1.3, now);

      osc.connect(bp);
      bp.connect(g);
      g.connect(pan);
      if (this.reverbSend) pan.connect(this.reverbSend);

      osc.start(now);
      osc.stop(now + 0.56);
    }
  }

  private startLoops() {
    this.stopLoops();
    const stepMs =
      this.style === 'sunset-lounge' ? 680 : this.style === 'mountain-zen' ? 760 : 620;
    this.schedulerTimer = window.setInterval(() => this.triggerMusicalNote(), stepMs);
    this.birdTimer = window.setInterval(
      () => this.triggerNaturalBirdCall(),
      9500 + Math.floor(Math.random() * 5500)
    );
  }

  private stopLoops() {
    if (this.schedulerTimer !== null) {
      clearInterval(this.schedulerTimer);
      this.schedulerTimer = null;
    }
    if (this.birdTimer !== null) {
      clearInterval(this.birdTimer);
      this.birdTimer = null;
    }
  }

  public async play(softFadeSeconds = 1.6): Promise<boolean> {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return false;

    if (ctx.state === 'suspended') {
      try {
        await ctx.resume();
      } catch {
        return false;
      }
    }
    if (ctx.state !== 'running') return false;

    this.isPlaying = true;
    const now = ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setValueAtTime(Math.max(0.0001, this.masterGain.gain.value), now);
    this.masterGain.gain.linearRampToValueAtTime(0.85, now + softFadeSeconds);

    this.startLoops();
    return true;
  }

  public pause() {
    this.isPlaying = false;
    this.stopLoops();
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setValueAtTime(Math.max(0.0001, this.masterGain.gain.value), now);
    this.masterGain.gain.linearRampToValueAtTime(0.0001, now + 0.38);
  }

  public setStyle(nextStyle: MusicStyleId) {
    if (this.style === nextStyle) return;
    this.style = nextStyle;
    this.stepIndex = 0;

    if (this.ctx && this.musicBus) {
      const now = this.ctx.currentTime;
      const target = nextStyle === 'waves-only' ? 0.0001 : Math.max(0.0001, this.musicVolume);
      this.musicBus.gain.setTargetAtTime(target, now, 0.35);
      this.rebuildWarmPad();
      if (this.isPlaying) {
        this.startLoops();
      }
    }
  }

  public setMusicVolume(vol: number) {
    this.musicVolume = Math.max(0, Math.min(1, vol));
    if (this.ctx && this.musicBus) {
      const target = this.style === 'waves-only' ? 0.0001 : Math.max(0.0001, this.musicVolume);
      this.musicBus.gain.setTargetAtTime(target, this.ctx.currentTime, 0.08);
    }
  }

  public setNatureVolume(vol: number) {
    this.natureVolume = Math.max(0, Math.min(1, vol));
    if (this.ctx && this.natureBus) {
      this.natureBus.gain.setTargetAtTime(
        Math.max(0.0001, this.natureVolume),
        this.ctx.currentTime,
        0.08
      );
    }
  }

  /**
   * Smoothly adapts sea-surf swell vs airy balcony breeze based on live 3D camera viewpoint!
   */
  public updateSpatialHint(hint: SpatialAudioHint) {
    this.spatial = hint;
    if (!this.ctx || !this.surfSpatialGain || !this.breezeSpatialGain || !this.breezeFilter) {
      return;
    }
    const now = this.ctx.currentTime;
    // Stronger rolling surf when looking out over the sea or on south balconies
    const surfGain = 0.45 + hint.seaPresence * 0.55;
    // Airier whistling coastal breeze on high balconies / mountain summit
    const breezeGain = 0.32 + hint.breezeAltitude * 0.48 + hint.mountainPresence * 0.15;
    const breezeCenterHz = 380 + hint.breezeAltitude * 280;

    this.surfSpatialGain.gain.setTargetAtTime(surfGain, now, 0.45);
    this.breezeSpatialGain.gain.setTargetAtTime(breezeGain, now, 0.45);
    this.breezeFilter.frequency.setTargetAtTime(breezeCenterHz, now, 0.5);
  }
}

export const mountainSeaAudio = new MountainSeaAudioEngine();
