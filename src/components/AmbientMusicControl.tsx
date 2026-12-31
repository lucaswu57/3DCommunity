import React, { useEffect, useState } from 'react';
import { CarFront, ChevronUp, Music, Volume2, VolumeX, Waves, Wind, X } from 'lucide-react';
import {
  mountainSeaAudio,
  MUSIC_STYLES,
  MusicStyleId,
} from '../audio/mountainSeaAudioEngine';

interface AmbientMusicControlProps {
  activeZoneLabel: string;
}

const MUTE_PREF_KEY = 'xifu_3d_audio_muted';
const STYLE_PREF_KEY = 'xifu_3d_audio_style';
const TRAFFIC_PREF_KEY = 'xifu_3d_audio_traffic';

export const AmbientMusicControl: React.FC<AmbientMusicControlProps> = ({ activeZoneLabel }) => {
  const [userMuted, setUserMuted] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(MUTE_PREF_KEY) === '1';
    } catch {
      return false;
    }
  });

  const [styleId, setStyleId] = useState<MusicStyleId>(() => {
    try {
      const saved = window.localStorage.getItem(STYLE_PREF_KEY) as MusicStyleId | null;
      if (saved && MUSIC_STYLES.some((s) => s.id === saved)) return saved;
    } catch {
      // ignore
    }
    return 'coastal-piano';
  });

  const [trafficEnabled, setTrafficEnabled] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(TRAFFIC_PREF_KEY) !== '0';
    } catch {
      return true;
    }
  });

  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [panelOpen, setPanelOpen] = useState<boolean>(false);
  const [musicVolume, setMusicVolume] = useState<number>(36);
  const [natureVolume, setNatureVolume] = useState<number>(54);

  useEffect(() => {
    mountainSeaAudio.setStyle(styleId);
    mountainSeaAudio.setMusicVolume(musicVolume / 100);
    mountainSeaAudio.setNatureVolume(natureVolume / 100);
    mountainSeaAudio.setTrafficEnabled(trafficEnabled);
  }, []);

  // First-Interaction Gentle Fade-In (2.2s) unless user manually muted!
  useEffect(() => {
    if (userMuted || isPlaying) return;

    let unlocked = false;
    const unlockOnFirstGesture = async () => {
      if (unlocked) return;
      unlocked = true;
      const ok = await mountainSeaAudio.play(2.2);
      if (ok) {
        setIsPlaying(true);
      } else {
        unlocked = false;
      }
    };

    window.addEventListener('pointerdown', unlockOnFirstGesture, { passive: true });
    window.addEventListener('wheel', unlockOnFirstGesture, { passive: true });
    window.addEventListener('keydown', unlockOnFirstGesture, { passive: true });

    return () => {
      window.removeEventListener('pointerdown', unlockOnFirstGesture);
      window.removeEventListener('wheel', unlockOnFirstGesture);
      window.removeEventListener('keydown', unlockOnFirstGesture);
    };
  }, [userMuted, isPlaying]);

  const handleTogglePlay = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (isPlaying) {
      mountainSeaAudio.pause();
      setIsPlaying(false);
      setUserMuted(true);
      try {
        window.localStorage.setItem(MUTE_PREF_KEY, '1');
      } catch {
        // ignore
      }
    } else {
      setUserMuted(false);
      try {
        window.localStorage.setItem(MUTE_PREF_KEY, '0');
      } catch {
        // ignore
      }
      const ok = await mountainSeaAudio.play(1.2);
      if (ok) setIsPlaying(true);
    }
  };

  const handleSelectStyle = async (nextId: MusicStyleId) => {
    setStyleId(nextId);
    mountainSeaAudio.setStyle(nextId);
    try {
      window.localStorage.setItem(STYLE_PREF_KEY, nextId);
      window.localStorage.setItem(MUTE_PREF_KEY, '0');
    } catch {
      // ignore
    }
    setUserMuted(false);
    if (!isPlaying) {
      const ok = await mountainSeaAudio.play(1.2);
      if (ok) setIsPlaying(true);
    }
  };

  const handleToggleTraffic = () => {
    const next = !trafficEnabled;
    setTrafficEnabled(next);
    mountainSeaAudio.setTrafficEnabled(next);
    try {
      window.localStorage.setItem(TRAFFIC_PREF_KEY, next ? '1' : '0');
    } catch {
      // ignore
    }
  };

  const activeStyle = MUSIC_STYLES.find((s) => s.id === styleId) || MUSIC_STYLES[0];

  return (
    <div className="ambient-audio-dock" aria-label="山海背景音乐与3D空间远近音效控制">
      {panelOpen && (
        <section className="audio-studio-popover" aria-label="山海声景曲风与3D空间混音调节">
          <div className="audio-popover-head">
            <div className="audio-popover-title">
              <Waves size={15} strokeWidth={1.9} />
              <span>山海 3D 远近空间声景</span>
            </div>
            <div className="audio-popover-actions">
              <button
                type="button"
                className={`audio-power-chip ${isPlaying ? 'audio-power-chip-on' : ''}`}
                onClick={handleTogglePlay}
              >
                {isPlaying ? '已开启 · 点击关闭' : '已静音 · 点击播放'}
              </button>
              <button
                type="button"
                className="icon-close-btn"
                style={{ width: '26px', height: '26px' }}
                aria-label="收起声景面板"
                onClick={() => setPanelOpen(false)}
              >
                <X size={14} />
              </button>
            </div>
          </div>

          <div className="audio-zone-live-bar" role="status">
            <span className="audio-zone-dot" aria-hidden="true" />
            <span>镜头当前声场：</span>
            <strong>{activeZoneLabel}</strong>
          </div>

          <div className="audio-style-list" role="radiogroup" aria-label="背景音乐类型选择">
            {MUSIC_STYLES.map((st) => {
              const selected = st.id === styleId;
              return (
                <button
                  key={st.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  className={`audio-style-card ${selected ? 'audio-style-card-active' : ''}`}
                  onClick={() => handleSelectStyle(st.id)}
                >
                  <div className="audio-style-top">
                    <span className="audio-style-name">{st.name}</span>
                    <span className="audio-style-tag">{st.shortTag}</span>
                  </div>
                  <p className="audio-style-desc">{st.description}</p>
                </button>
              );
            })}
          </div>

          <div className="audio-sliders-box">
            <div className="audio-slider-row">
              <label htmlFor="nature-vol-range" className="audio-slider-label">
                <Wind size={13} strokeWidth={1.8} />
                <span>自然山海声效（海浪/海鸥/山鸟）</span>
              </label>
              <span className="mono-num audio-slider-val">{natureVolume}%</span>
            </div>
            <input
              id="nature-vol-range"
              type="range"
              min={0}
              max={100}
              step={1}
              value={natureVolume}
              onChange={(e) => {
                const v = Number(e.target.value);
                setNatureVolume(v);
                mountainSeaAudio.setNatureVolume(v / 100);
              }}
              className="hud-range"
            />

            <div
              className={`audio-slider-group ${
                styleId === 'waves-only' ? 'audio-slider-disabled' : ''
              }`}
            >
              <div className="audio-slider-row" style={{ marginTop: '8px' }}>
                <label htmlFor="music-vol-range" className="audio-slider-label">
                  <Music size={13} strokeWidth={1.8} />
                  <span>
                    {styleId === 'waves-only' ? '纯实景原声（无乐器旋律）' : '背景音乐旋律音量'}
                  </span>
                </label>
                <span className="mono-num audio-slider-val">
                  {styleId === 'waves-only' ? '0%' : `${musicVolume}%`}
                </span>
              </div>
              <input
                id="music-vol-range"
                type="range"
                min={0}
                max={100}
                step={1}
                disabled={styleId === 'waves-only'}
                value={musicVolume}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  setMusicVolume(v);
                  mountainSeaAudio.setMusicVolume(v / 100);
                }}
                className="hud-range"
              />
            </div>

            <div className="audio-traffic-toggle-row">
              <span className="audio-slider-label">
                <CarFront size={13.5} strokeWidth={1.8} />
                <span>近景交通与港湾音（车声/鸣笛/地铁）</span>
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={trafficEnabled}
                className={`audio-mini-switch ${trafficEnabled ? 'audio-mini-switch-on' : ''}`}
                onClick={handleToggleTraffic}
              >
                {trafficEnabled ? '已开启' : '已关闭'}
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Compact Bottom-Left Floating Capsule */}
      <div className={`audio-float-capsule ${isPlaying ? 'audio-float-capsule-playing' : ''}`}>
        <button
          type="button"
          className="audio-mute-btn"
          onClick={handleTogglePlay}
          aria-label={isPlaying ? '关闭背景音乐与空间音效' : '开启背景音乐与空间音效'}
          title={isPlaying ? '点击静音关闭全部声音' : '点击播放山海空间声景'}
        >
          {isPlaying ? <Volume2 size={16} strokeWidth={1.9} /> : <VolumeX size={16} strokeWidth={1.9} />}
          <span className="audio-eq-bars" aria-hidden="true">
            <i />
            <i />
            <i />
            <i />
          </span>
        </button>

        <button
          type="button"
          className="audio-expand-btn"
          onClick={() => setPanelOpen((v) => !v)}
          aria-expanded={panelOpen}
          aria-label="展开或收起山海空间声景面板"
        >
          <span className="audio-capsule-copy">
            <span className="audio-capsule-title">{activeStyle.name}</span>
            <span className="audio-capsule-sub">
              {isPlaying
                ? activeZoneLabel
                : userMuted
                ? '声音已关闭 · 点击切换'
                : '点击画面唤醒 3D 远近声景'}
            </span>
          </span>
          <ChevronUp
            size={14}
            strokeWidth={1.9}
            className={`audio-chevron ${panelOpen ? 'audio-chevron-open' : ''}`}
          />
        </button>
      </div>
    </div>
  );
};
