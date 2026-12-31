import React, { useEffect, useState } from 'react';
import { ChevronUp, Music, Volume2, VolumeX, Waves, Wind, X } from 'lucide-react';
import {
  mountainSeaAudio,
  MUSIC_STYLES,
  MusicStyleId,
  SpatialAudioHint,
} from '../audio/mountainSeaAudioEngine';

interface AmbientMusicControlProps {
  spatialHint: SpatialAudioHint;
}

const MUTE_PREF_KEY = 'xifu_3d_audio_muted';
const STYLE_PREF_KEY = 'xifu_3d_audio_style';

export const AmbientMusicControl: React.FC<AmbientMusicControlProps> = ({ spatialHint }) => {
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
      // ignore storage restriction
    }
    return 'coastal-piano';
  });

  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [panelOpen, setPanelOpen] = useState<boolean>(false);
  const [musicVolume, setMusicVolume] = useState<number>(36);
  const [natureVolume, setNatureVolume] = useState<number>(48);

  // Sync initial style & volumes into engine
  useEffect(() => {
    mountainSeaAudio.setStyle(styleId);
    mountainSeaAudio.setMusicVolume(musicVolume / 100);
    mountainSeaAudio.setNatureVolume(natureVolume / 100);
  }, []);

  // Stream live 3D camera spatial mix hints smoothly into Web Audio engine
  useEffect(() => {
    mountainSeaAudio.updateSpatialHint(spatialHint);
  }, [spatialHint.seaPresence, spatialHint.mountainPresence, spatialHint.breezeAltitude]);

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

  const activeStyle = MUSIC_STYLES.find((s) => s.id === styleId) || MUSIC_STYLES[0];

  const spatialStatusText =
    spatialHint.breezeAltitude > 0.72
      ? '高区海风增强'
      : spatialHint.seaPresence > 0.62
      ? '赤湾海浪环绕'
      : spatialHint.mountainPresence > 0.58
      ? '山林微风鸟鸣'
      : '海风伴浪混音';

  return (
    <div className="ambient-audio-dock" aria-label="山海背景音乐与海风海浪声景控制">
      {panelOpen && (
        <section className="audio-studio-popover" aria-label="山海声景曲风与混音调节">
          <div className="audio-popover-head">
            <div className="audio-popover-title">
              <Waves size={15} strokeWidth={1.9} />
              <span>山海 TOD 空间声景</span>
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
                <span>海风与海浪声（{spatialStatusText}）</span>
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
                    {styleId === 'waves-only' ? '纯自然模式（无乐器旋律）' : '背景音乐旋律音量'}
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
          </div>
        </section>
      )}

      {/* Compact Bottom-Left Floating Capsule (One-Click Mute + Expandable Style Picker) */}
      <div className={`audio-float-capsule ${isPlaying ? 'audio-float-capsule-playing' : ''}`}>
        <button
          type="button"
          className="audio-mute-btn"
          onClick={handleTogglePlay}
          aria-label={isPlaying ? '关闭背景音乐与海浪声' : '开启背景音乐与海浪声'}
          title={isPlaying ? '点击静音关闭音乐' : '点击播放山海声景'}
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
          aria-label="展开或收起背景音乐曲风选择"
        >
          <span className="audio-capsule-copy">
            <span className="audio-capsule-title">{activeStyle.name}</span>
            <span className="audio-capsule-sub">
              {isPlaying ? spatialStatusText : userMuted ? '音乐已关闭 · 点击切换' : '点击画面自动轻柔播放'}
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
