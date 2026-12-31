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
    description: '温柔毡槌钢琴分解和弦伴随3D远近空间海风与潮汐声景，契合晴空看房与漫步',
  },
  {
    id: 'waves-only',
    name: '纯享赤湾实景原声',
    shortTag: '纯3D环境音 · 无背景乐',
    description: '关闭器乐旋律，纯粹聆听随镜头远近变化的海岸浪涌、海鸥、山林鸟鸣与城市实景',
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

export interface SpatialProximityFrame {
  /** 0..1: Distance-attenuated coastline & ocean surf level (0.08 far high -> 1.0 close shore) */
  seaWaveProximity: number;
  /** -1..+1: Stereo pan toward the sea relative to camera orientation */
  seaPan: number;
  /** 0..1: >0 ONLY when a 3D seagull is inside the camera view frustum & within range */
  visibleGullProximity: number;
  /** -1..+1: Screen-space horizontal stereo pan of the closest visible seagull */
  gullPan: number;
  /** 0..1: Proximity to Chiwan Mountain forest / soaring birds / low garden canopy */
  forestBirdProximity: number;
  /** -1..+1: Stereo pan toward nearest mountain/forest bird */
  birdPan: number;
  /** 0..1: Airy wind level (gentle in courtyard, stronger on high balcony / summit / coast) */
  breezeLevel: number;
  /** 0..1: Low-altitude (<45m) proximity (<85m) to moving cars, insulated inside Plot A courtyard/balcony */
  carProximity: number;
  /** -1..+1: Stereo pan of the nearest moving car */
  carPan: number;
  /** ID of closest moving vehicle (used to trigger Doppler pass-by whoosh on close switch) */
  closestCarId: string;
  /** 0..1: Proximity to 左炮台东站 6-car Line 12 train */
  metroProximity: number;
  /** 0..1: Current Line 12 train motion/acceleration envelope */
  metroSpeedFactor: number;
  /** -1..+1: Stereo pan of the Line 12 train */
  metroPan: number;
  /** 0..1: Proximity to Chiwan container harbor piers */
  portProximity: number;
  /** Human-readable active soundfield badge shown in HUD */
  zoneLabel: string;
}

export const DEFAULT_PROXIMITY_FRAME: SpatialProximityFrame = {
  seaWaveProximity: 0.18,
  seaPan: 0,
  visibleGullProximity: 0,
  gullPan: 0,
  forestBirdProximity: 0.15,
  birdPan: 0,
  breezeLevel: 0.36,
  carProximity: 0,
  carPan: 0,
  closestCarId: '',
  metroProximity: 0,
  metroSpeedFactor: 0,
  metroPan: 0,
  portProximity: 0,
  zoneLabel: '高空全盘微风',
};

class MountainSeaAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private natureBus: GainNode | null = null;
  private trafficBus: GainNode | null = null;
  private reverbNode: ConvolverNode | null = null;
  private reverbSend: GainNode | null = null;

  // Continuous 3D Spatial Nature & Traffic Nodes
  private surfSpatialGain: GainNode | null = null;
  private surfCloseFoamFilter: BiquadFilterNode | null = null;
  private surfPanner: StereoPannerNode | null = null;
  private breezeSpatialGain: GainNode | null = null;
  private breezeFilter: BiquadFilterNode | null = null;

  private roadRumbleGain: GainNode | null = null;
  private roadRumblePanner: StereoPannerNode | null = null;
  private metroHumGain: GainNode | null = null;
  private metroHumOsc: OscillatorNode | null = null;
  private metroHumPanner: StereoPannerNode | null = null;

  private padNodes: { osc: OscillatorNode; gain: GainNode }[] = [];
  private sharedNoiseBuf: AudioBuffer | null = null;

  private schedulerTimer: number | null = null;
  private sfxLoopTimer: number | null = null;
  private stepIndex = 0;

  private isPlaying = false;
  private style: MusicStyleId = 'coastal-piano';
  private musicVolume = 0.36;
  private natureVolume = 0.54;
  private trafficEnabled = true;

  private frame: SpatialProximityFrame = { ...DEFAULT_PROXIMITY_FRAME };
  private prevClosestCarId = '';
  private lastPassByAt = 0;
  private nextGullAllowedAt = 0;
  private nextBirdAllowedAt = 0;
  private nextHornAllowedAt = 0;
  private nextShipHornAllowedAt = 0;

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

    const trafficBus = ctx.createGain();
    trafficBus.gain.setValueAtTime(this.trafficEnabled ? this.natureVolume : 0.0001, ctx.currentTime);
    trafficBus.connect(master);
    this.trafficBus = trafficBus;

    const convolver = ctx.createConvolver();
    convolver.buffer = this.createStereoReverbBuffer(ctx, 2.6);
    const reverbSend = ctx.createGain();
    reverbSend.gain.setValueAtTime(0.56, ctx.currentTime);
    reverbSend.connect(convolver);
    convolver.connect(master);
    this.reverbNode = convolver;
    this.reverbSend = reverbSend;

    this.setupSpatialNatureAndTrafficLayers(ctx, natureBus, trafficBus);
    this.rebuildWarmPad();
    return ctx;
  }

  private setupSpatialNatureAndTrafficLayers(
    ctx: AudioContext,
    natureBus: GainNode,
    trafficBus: GainNode
  ) {
    const noiseBuf1 = this.createPinkNoiseBuffer(ctx, 8.0, 1);
    const noiseBuf2 = this.createPinkNoiseBuffer(ctx, 9.5, 2);
    this.sharedNoiseBuf = noiseBuf1;

    // 1) Distance-Attenuated Rolling Stereo Ocean Surf + Close-Shore Foam Filter
    const surfSpatial = ctx.createGain();
    surfSpatial.gain.setValueAtTime(0.16, ctx.currentTime);
    const surfFoam = ctx.createBiquadFilter();
    surfFoam.type = 'lowpass';
    surfFoam.frequency.setValueAtTime(420, ctx.currentTime);
    const surfPan = ctx.createStereoPanner();
    surfPan.pan.setValueAtTime(0, ctx.currentTime);

    surfSpatial.connect(surfFoam);
    surfFoam.connect(surfPan);
    surfPan.connect(natureBus);

    this.surfSpatialGain = surfSpatial;
    this.surfCloseFoamFilter = surfFoam;
    this.surfPanner = surfPan;

    const buildWaveChannel = (buf: AudioBuffer, panVal: number, swellHz: number) => {
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(420, ctx.currentTime);
      filter.Q.setValueAtTime(0.9, ctx.currentTime);

      const waveGain = ctx.createGain();
      waveGain.gain.setValueAtTime(0.38, ctx.currentTime);

      const panner = ctx.createStereoPanner();
      panner.pan.setValueAtTime(panVal, ctx.currentTime);

      const lfo = ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.setValueAtTime(swellHz, ctx.currentTime);

      const lfoAmp = ctx.createGain();
      lfoAmp.gain.setValueAtTime(0.28, ctx.currentTime);
      lfo.connect(lfoAmp);
      lfoAmp.connect(waveGain.gain);

      const lfoFreq = ctx.createGain();
      lfoFreq.gain.setValueAtTime(360, ctx.currentTime);
      lfo.connect(lfoFreq);
      lfoFreq.connect(filter.frequency);

      src.connect(filter);
      filter.connect(waveGain);
      waveGain.connect(panner);
      panner.connect(surfSpatial);

      src.start();
      lfo.start();
    };

    buildWaveChannel(noiseBuf1, -0.42, 0.105);
    buildWaveChannel(noiseBuf2, 0.42, 0.088);

    // 2) Gusting Coastal & Mountain Breeze Layer
    const breezeSpatial = ctx.createGain();
    breezeSpatial.gain.setValueAtTime(0.34, ctx.currentTime);
    breezeSpatial.connect(natureBus);
    this.breezeSpatialGain = breezeSpatial;

    const bSrc = ctx.createBufferSource();
    bSrc.buffer = noiseBuf2;
    bSrc.loop = true;

    const bFilter = ctx.createBiquadFilter();
    bFilter.type = 'bandpass';
    bFilter.frequency.setValueAtTime(460, ctx.currentTime);
    bFilter.Q.setValueAtTime(2.5, ctx.currentTime);
    this.breezeFilter = bFilter;

    const bGain = ctx.createGain();
    bGain.gain.setValueAtTime(0.26, ctx.currentTime);

    const gustLfo1 = ctx.createOscillator();
    gustLfo1.type = 'sine';
    gustLfo1.frequency.setValueAtTime(0.068, ctx.currentTime);
    const gustAmp = ctx.createGain();
    gustAmp.gain.setValueAtTime(0.18, ctx.currentTime);
    gustLfo1.connect(gustAmp);
    gustAmp.connect(bGain.gain);

    const gustLfo2 = ctx.createOscillator();
    gustLfo2.type = 'sine';
    gustLfo2.frequency.setValueAtTime(0.115, ctx.currentTime);
    const gustFreq = ctx.createGain();
    gustFreq.gain.setValueAtTime(185, ctx.currentTime);
    gustLfo2.connect(gustFreq);
    gustLfo2.connect(bFilter.frequency);

    bSrc.connect(bFilter);
    bFilter.connect(bGain);
    bGain.connect(breezeSpatial);
    bSrc.start();
    gustLfo1.start();
    gustLfo2.start();

    // 3) Close-Up Street Tire-on-Asphalt Rolling Hum (0.0 at overview/courtyard; swells smoothly <45m alt & <85m road!)
    const roadSrc = ctx.createBufferSource();
    roadSrc.buffer = noiseBuf1;
    roadSrc.loop = true;

    const roadBp = ctx.createBiquadFilter();
    roadBp.type = 'bandpass';
    roadBp.frequency.setValueAtTime(260, ctx.currentTime);
    roadBp.Q.setValueAtTime(1.1, ctx.currentTime);

    const roadGain = ctx.createGain();
    roadGain.gain.setValueAtTime(0.0001, ctx.currentTime);
    const roadPan = ctx.createStereoPanner();
    roadPan.pan.setValueAtTime(0, ctx.currentTime);

    roadSrc.connect(roadBp);
    roadBp.connect(roadGain);
    roadGain.connect(roadPan);
    roadPan.connect(trafficBus);
    roadSrc.start();

    this.roadRumbleGain = roadGain;
    this.roadRumblePanner = roadPan;

    // 4) Close-Up Shenzhen Metro Line 12 Departure Traction Hum (VVVF + Rail Glide near 左炮台东站!)
    const metroOsc = ctx.createOscillator();
    metroOsc.type = 'triangle';
    metroOsc.frequency.setValueAtTime(135, ctx.currentTime);

    const metroLp = ctx.createBiquadFilter();
    metroLp.type = 'lowpass';
    metroLp.frequency.setValueAtTime(420, ctx.currentTime);

    const metroGain = ctx.createGain();
    metroGain.gain.setValueAtTime(0.0001, ctx.currentTime);
    const metroPan = ctx.createStereoPanner();
    metroPan.pan.setValueAtTime(0, ctx.currentTime);

    metroOsc.connect(metroLp);
    metroLp.connect(metroGain);
    metroGain.connect(metroPan);
    metroPan.connect(trafficBus);
    metroOsc.start();

    this.metroHumOsc = metroOsc;
    this.metroHumGain = metroGain;
    this.metroHumPanner = metroPan;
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
        ? [130.81, 196.0, 246.94, 293.66]
        : this.style === 'sunset-lounge'
        ? [110.0, 164.81, 196.0, 261.63]
        : [146.83, 220.0, 293.66];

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

  // ==========================================================================
  // Discrete 3D Proximity Event Synthesizers (Seagulls, Forest Birds, Car Pass-By, Polite Horn, Ship Horn)
  // ==========================================================================

  private playVisibleSeagullCall(proximity: number, panVal: number) {
    if (!this.ctx || !this.natureBus || !this.isPlaying) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const vol = (0.012 + proximity * 0.032) * (0.7 + Math.random() * 0.3);

    // Authentic 2-call coastal seagull cry ("kee-yah, kee-yah") panned to the visible gull's screen X!
    const syllables = Math.random() < 0.65 ? [0, 0.54] : [0];
    syllables.forEach((off, idx) => {
      const t0 = now + off;
      const dur = idx === 0 ? 0.44 : 0.38;
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      const topHz = (1340 + Math.random() * 140) * (idx === 1 ? 0.94 : 1);
      osc.frequency.setValueAtTime(topHz * 0.84, t0);
      osc.frequency.linearRampToValueAtTime(topHz, t0 + 0.08);
      osc.frequency.exponentialRampToValueAtTime(topHz * 0.58, t0 + dur);

      const formant = ctx.createBiquadFilter();
      formant.type = 'bandpass';
      formant.frequency.setValueAtTime(1320, t0);
      formant.Q.setValueAtTime(3.6, t0);

      const env = ctx.createGain();
      env.gain.setValueAtTime(0.0001, t0);
      env.gain.linearRampToValueAtTime(vol, t0 + 0.06);
      env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

      const pan = ctx.createStereoPanner();
      pan.pan.setValueAtTime(Math.max(-0.92, Math.min(0.92, panVal)), t0);

      osc.connect(formant);
      formant.connect(env);
      env.connect(pan);
      pan.connect(this.natureBus!);
      if (this.reverbSend) pan.connect(this.reverbSend);

      osc.start(t0);
      osc.stop(t0 + dur + 0.04);
    });
  }

  private playForestSongbirdCall(proximity: number, panVal: number) {
    if (!this.ctx || !this.natureBus || !this.isPlaying) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const vol = 0.012 + proximity * 0.03;

    // Alternating crisp triple mountain-tit chirp & warbling forest bulbul phrase
    const notes =
      Math.random() < 0.55
        ? [
            { dt: 0, f1: 2420, f2: 2880, d: 0.11 },
            { dt: 0.14, f1: 2560, f2: 3050, d: 0.11 },
            { dt: 0.29, f1: 2920, f2: 2340, d: 0.16 },
          ]
        : [
            { dt: 0, f1: 1980, f2: 2380, d: 0.15 },
            { dt: 0.18, f1: 2450, f2: 2120, d: 0.18 },
          ];

    const pan = ctx.createStereoPanner();
    pan.pan.setValueAtTime(
      Math.max(-0.92, Math.min(0.92, panVal + (Math.random() - 0.5) * 0.25)),
      now
    );
    pan.connect(this.natureBus);
    if (this.reverbSend) pan.connect(this.reverbSend);

    notes.forEach((n) => {
      const t0 = now + n.dt;
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(n.f1, t0);
      osc.frequency.exponentialRampToValueAtTime(n.f2, t0 + n.d * 0.65);
      osc.frequency.exponentialRampToValueAtTime(n.f1 * 0.92, t0 + n.d);

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(vol, t0 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + n.d);

      osc.connect(g);
      g.connect(pan);
      osc.start(t0);
      osc.stop(t0 + n.d + 0.03);
    });
  }

  private playCarPassByWhoosh(proximity: number, panCenter: number) {
    if (!this.ctx || !this.trafficBus || !this.sharedNoiseBuf || !this.isPlaying || !this.trafficEnabled) {
      return;
    }
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const dur = 1.15;

    const src = ctx.createBufferSource();
    src.buffer = this.sharedNoiseBuf;
    src.loop = true;

    // Doppler frequency drop as the car sweeps past the lens!
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.setValueAtTime(1.4, now);
    bp.frequency.setValueAtTime(640, now);
    bp.frequency.exponentialRampToValueAtTime(280, now + dur);

    const g = ctx.createGain();
    const peak = Math.min(0.22, proximity * 0.24);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(peak, now + dur * 0.38);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    const pan = ctx.createStereoPanner();
    const dir = Math.random() < 0.5 ? 1 : -1;
    const pStart = Math.max(-0.95, Math.min(0.95, panCenter - dir * 0.55));
    const pEnd = Math.max(-0.95, Math.min(0.95, panCenter + dir * 0.55));
    pan.pan.setValueAtTime(pStart, now);
    pan.pan.linearRampToValueAtTime(pEnd, now + dur);

    src.connect(bp);
    bp.connect(g);
    g.connect(pan);
    pan.connect(this.trafficBus);

    src.start(now, Math.random() * 3.0);
    src.stop(now + dur + 0.05);
  }

  private playPoliteCarHorn(proximity: number, panVal: number) {
    if (!this.ctx || !this.trafficBus || !this.isPlaying || !this.trafficEnabled) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const vol = (0.012 + proximity * 0.028) * 0.85;

    // Realistic dual-tone automotive horn (F4 349.23 Hz + A4 440.0 Hz major third)
    const taps =
      Math.random() < 0.55
        ? [
            { dt: 0, dur: 0.11 },
            { dt: 0.16, dur: 0.19 },
          ]
        : [{ dt: 0, dur: 0.18 }];

    const pan = ctx.createStereoPanner();
    pan.pan.setValueAtTime(Math.max(-0.9, Math.min(0.9, panVal)), now);
    pan.connect(this.trafficBus);
    if (this.reverbSend) pan.connect(this.reverbSend);

    taps.forEach((tap) => {
      const t0 = now + tap.dt;
      [349.23, 440.0].forEach((freq) => {
        const osc = ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(freq, t0);

        const hornBell = ctx.createBiquadFilter();
        hornBell.type = 'bandpass';
        hornBell.frequency.setValueAtTime(1150, t0);
        hornBell.Q.setValueAtTime(1.8, t0);

        const env = ctx.createGain();
        env.gain.setValueAtTime(0.0001, t0);
        env.gain.linearRampToValueAtTime(vol, t0 + 0.016);
        env.gain.setValueAtTime(vol * 0.92, t0 + Math.max(0.02, tap.dur - 0.03));
        env.gain.exponentialRampToValueAtTime(0.0001, t0 + tap.dur);

        osc.connect(hornBell);
        hornBell.connect(env);
        env.connect(pan);

        osc.start(t0);
        osc.stop(t0 + tap.dur + 0.03);
      });
    });
  }

  private playDistantHarborShipHorn(proximity: number) {
    if (!this.ctx || !this.trafficBus || !this.isPlaying || !this.trafficEnabled) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const vol = 0.015 + proximity * 0.022;
    const dur = 2.1;

    const pan = ctx.createStereoPanner();
    pan.pan.setValueAtTime(-0.35 + Math.random() * 0.7, now);
    pan.connect(this.trafficBus);
    if (this.reverbSend) pan.connect(this.reverbSend);

    [98.0, 146.83].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, now);

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(310, now);

      const env = ctx.createGain();
      const gPeak = i === 0 ? vol : vol * 0.55;
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(gPeak, now + 0.35);
      env.gain.setValueAtTime(gPeak * 0.88, now + dur - 0.55);
      env.gain.exponentialRampToValueAtTime(0.0001, now + dur);

      osc.connect(lp);
      lp.connect(env);
      env.connect(pan);
      osc.start(now);
      osc.stop(now + dur + 0.08);
    });
  }

  private evaluateSpatialEvents() {
    if (!this.ctx || !this.isPlaying) return;
    const nowMs = performance.now();
    const f = this.frame;

    // 1) Seagull in View Frustum -> occasional distance-scaled stereo gull call!
    if (f.visibleGullProximity > 0.14 && nowMs >= this.nextGullAllowedAt) {
      this.playVisibleSeagullCall(f.visibleGullProximity, f.gullPan);
      const waitMs = 6500 + (1 - f.visibleGullProximity) * 9000 + Math.random() * 5500;
      this.nextGullAllowedAt = nowMs + waitMs;
    }

    // 2) Close to Chiwan Mountain Forest / Low Garden Canopy -> crisp stereo songbirds!
    const effectiveBirdProx =
      this.style === 'mountain-zen' ? Math.max(0.38, f.forestBirdProximity) : f.forestBirdProximity;
    if (effectiveBirdProx > 0.18 && nowMs >= this.nextBirdAllowedAt) {
      this.playForestSongbirdCall(effectiveBirdProx, f.birdPan);
      const waitMs = 4200 + (1 - effectiveBirdProx) * 7500 + Math.random() * 4500;
      this.nextBirdAllowedAt = nowMs + waitMs;
    }

    // 3) Low-Altitude Close to Street Traffic -> occasional polite dual-tone car horn!
    if (this.trafficEnabled && f.carProximity > 0.32 && nowMs >= this.nextHornAllowedAt) {
      if (Math.random() < 0.45) {
        this.playPoliteCarHorn(f.carProximity, f.carPan);
      }
      this.nextHornAllowedAt = nowMs + 13_000 + Math.random() * 14_000;
    }

    // 4) Close to Chiwan Port Piers -> rare distant deep container vessel horn!
    if (this.trafficEnabled && f.portProximity > 0.36 && nowMs >= this.nextShipHornAllowedAt) {
      if (Math.random() < 0.5) {
        this.playDistantHarborShipHorn(f.portProximity);
      }
      this.nextShipHornAllowedAt = nowMs + 26_000 + Math.random() * 18_000;
    }
  }

  // ==========================================================================
  // Generative Musical Instrument Voices (Piano / Rhodes Lounge / Zen Guqin)
  // ==========================================================================

  private triggerMusicalNote() {
    if (!this.ctx || !this.musicBus || !this.isPlaying || this.style === 'waves-only') return;
    const ctx = this.ctx;
    const now = ctx.currentTime;

    if (this.style === 'coastal-piano') {
      const progressions = [
        [261.63, 329.63, 392.0, 493.88, 587.33, 659.25],
        [174.61, 261.63, 349.23, 440.0, 523.25, 659.25],
        [220.0, 261.63, 329.63, 392.0, 523.25, 587.33],
        [196.0, 246.94, 293.66, 392.0, 440.0, 587.33],
      ];
      const bar = Math.floor(this.stepIndex / 8) % progressions.length;
      const chord = progressions[bar];
      const pattern = [0, 2, 3, 5, 4, 3, 1, 2];
      const noteIdx = pattern[this.stepIndex % pattern.length];
      if (this.stepIndex % 11 === 7) {
        this.stepIndex++;
        return;
      }
      const freq = chord[noteIdx];
      this.playFeltPianoNote(ctx, now, freq, noteIdx === 0 ? 0.14 : 0.1, 2.8);
    } else if (this.style === 'sunset-lounge') {
      const chords = [
        [174.61, 261.63, 329.63, 440.0, 587.33],
        [164.81, 246.94, 293.66, 392.0, 493.88],
        [146.83, 220.0, 261.63, 349.23, 440.0],
        [130.81, 196.0, 246.94, 329.63, 392.0],
      ];
      const stepInBar = this.stepIndex % 8;
      const chord = chords[Math.floor(this.stepIndex / 8) % chords.length];
      if (stepInBar === 0) {
        chord.slice(0, 4).forEach((f, i) => {
          this.playRhodesNote(ctx, now + i * 0.055, f, 0.075, 3.6);
        });
      } else if (stepInBar === 3 || stepInBar === 5 || stepInBar === 6) {
        const leadFreq = chord[2 + (this.stepIndex % 3)] * (stepInBar === 5 ? 2 : 1);
        this.playRhodesNote(ctx, now, leadFreq, 0.07, 2.4);
      }
    } else if (this.style === 'mountain-zen') {
      const guqinScale = [146.83, 164.81, 196.0, 220.0, 246.94, 293.66, 329.63, 392.0, 440.0];
      const step = this.stepIndex % 10;
      if (step === 0 || step === 3 || step === 6) {
        const f = guqinScale[(this.stepIndex * 3) % guqinScale.length];
        this.playGuqinPluck(ctx, now, f, 0.12, 3.8);
      } else if (step === 8) {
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

  private startLoops() {
    this.stopLoops();
    const stepMs =
      this.style === 'sunset-lounge' ? 680 : this.style === 'mountain-zen' ? 760 : 620;
    this.schedulerTimer = window.setInterval(() => this.triggerMusicalNote(), stepMs);
    this.sfxLoopTimer = window.setInterval(() => this.evaluateSpatialEvents(), 1400);
  }

  private stopLoops() {
    if (this.schedulerTimer !== null) {
      clearInterval(this.schedulerTimer);
      this.schedulerTimer = null;
    }
    if (this.sfxLoopTimer !== null) {
      clearInterval(this.sfxLoopTimer);
      this.sfxLoopTimer = null;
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

    this.updateProximityFrame(this.frame);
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
      const v = Math.max(0.0001, this.natureVolume);
      this.natureBus.gain.setTargetAtTime(v, this.ctx.currentTime, 0.08);
      if (this.trafficBus) {
        this.trafficBus.gain.setTargetAtTime(
          this.trafficEnabled ? v : 0.0001,
          this.ctx.currentTime,
          0.1
        );
      }
    }
  }

  public setTrafficEnabled(enabled: boolean) {
    this.trafficEnabled = enabled;
    if (this.ctx && this.trafficBus) {
      this.trafficBus.gain.setTargetAtTime(
        enabled ? Math.max(0.0001, this.natureVolume) : 0.0001,
        this.ctx.currentTime,
        0.15
      );
    }
  }

  /**
   * Real-time 3D Camera-to-Scene Distance & Frustum Update (~5 Hz direct call from CameraRig!)
   */
  public updateProximityFrame(next: SpatialProximityFrame) {
    const prevCarId = this.prevClosestCarId;
    this.frame = next;
    this.prevClosestCarId = next.closestCarId;

    if (!this.ctx) return;
    const now = this.ctx.currentTime;

    // 1) Ocean Surf Distance Attenuation & Close-Shore Foam Detail
    if (this.surfSpatialGain && this.surfCloseFoamFilter && this.surfPanner) {
      const surfGain = 0.06 + Math.pow(next.seaWaveProximity, 1.35) * 0.98;
      const foamCutoff = 320 + Math.pow(next.seaWaveProximity, 1.5) * 1450;
      this.surfSpatialGain.gain.setTargetAtTime(surfGain, now, 0.25);
      this.surfCloseFoamFilter.frequency.setTargetAtTime(foamCutoff, now, 0.28);
      this.surfPanner.pan.setTargetAtTime(next.seaPan * 0.65, now, 0.25);
    }

    // 2) Breeze Altitude & Openness
    if (this.breezeSpatialGain && this.breezeFilter) {
      const bGain = 0.16 + next.breezeLevel * 0.56;
      const bHz = 360 + next.breezeLevel * 310;
      this.breezeSpatialGain.gain.setTargetAtTime(bGain, now, 0.28);
      this.breezeFilter.frequency.setTargetAtTime(bHz, now, 0.32);
    }

    // 3) Close-Up Street Vehicle Tire Hum + Doppler Pass-By Trigger
    if (this.roadRumbleGain && this.roadRumblePanner) {
      const rGain =
        this.trafficEnabled && next.carProximity > 0.05
          ? Math.pow(next.carProximity, 1.7) * 0.42
          : 0.0001;
      this.roadRumbleGain.gain.setTargetAtTime(Math.max(0.0001, rGain), now, 0.18);
      this.roadRumblePanner.pan.setTargetAtTime(next.carPan, now, 0.18);

      const nowMs = performance.now();
      if (
        this.isPlaying &&
        this.trafficEnabled &&
        next.carProximity > 0.42 &&
        next.closestCarId &&
        prevCarId &&
        next.closestCarId !== prevCarId &&
        nowMs - this.lastPassByAt > 2600
      ) {
        this.lastPassByAt = nowMs;
        this.playCarPassByWhoosh(next.carProximity, next.carPan);
      }
    }

    // 4) Close-Up Line 12 Metro Train Departure Traction Inverter & Rail Hum
    if (this.metroHumGain && this.metroHumOsc && this.metroHumPanner) {
      const mGain =
        this.trafficEnabled && next.metroProximity > 0.08 && next.metroSpeedFactor > 0.04
          ? Math.pow(next.metroProximity, 1.5) * next.metroSpeedFactor * 0.055
          : 0.0001;
      const mFreq = 115 + next.metroSpeedFactor * 165;
      this.metroHumGain.gain.setTargetAtTime(Math.max(0.0001, mGain), now, 0.2);
      this.metroHumOsc.frequency.setTargetAtTime(mFreq, now, 0.25);
      this.metroHumPanner.pan.setTargetAtTime(next.metroPan, now, 0.2);
    }
  }
}

export const mountainSeaAudio = new MountainSeaAudioEngine();
