import React, { useMemo, useState } from 'react';
import {
  Building2,
  Camera,
  Compass,
  Eye,
  Images,
  Info,
  Layers,
  MapPin,
  Moon,
  Mountain,
  RotateCcw,
  Sun,
  Sunrise,
  Trees,
  X,
} from 'lucide-react';
import {
  ApartmentCode,
  CAMERA_PRESETS,
  COMMUNITY_FACILITIES,
  PODIUM_ELEVATION,
  TOWER_UNITS,
} from './data/communityData';
import {
  CommunityScene,
  computeShenzhenSun,
  SeasonKey,
} from './three/CommunityScene';
import { UnitSelection } from './three/ResidentialTower';
import { FloorPlanDiagram } from './components/FloorPlanDiagram';

const REFERENCE_ARCHIVES = [
  {
    title: 'A地块彩色园林与01–08户型总平图',
    src: '/references/shentie-xifu-plot-a/01-master-plan-landscape.jpg',
    note: '展示1栋1–8单元分布、中心云境水景、弧形提升大堂廊架、幼儿园、地铁综合楼及东侧学校球场。',
  },
  {
    title: '1栋1–8单元精确轮廓与指北方位图',
    src: '/references/shentie-xifu-plot-a/02-unit-footprints-orientation.jpg',
    note: '蝶式双翼塔楼平面轮廓、红线边界及正北方位基准（用于三维场景 1:1 坐标解算）。',
  },
  {
    title: '社区夜景亮化实拍图（暖金竖向灯带）',
    src: '/references/shentie-xifu-plot-a/03-facade-night-lighting.jpg',
    note: '还原竖向琥珀暖金轮廓灯带、屋顶发光格栅冠冕及左下角地铁综合楼深灰幕墙。',
  },
  {
    title: '日间中心园林与弧形大堂雨棚实拍',
    src: '/references/shentie-xifu-plot-a/04-facade-day-courtyard-canopy.jpg',
    note: '浅米灰香槟色阶梯外立面、深灰铝框Low-E窗与深古铜色弧形金属挑檐大堂。',
  },
  {
    title: '深铁熙府全盘山海 TOD 鸟瞰效果图',
    src: '/references/shentie-xifu-plot-a/05-aerial-tod-context-chiwan-mountain.jpg',
    note: '北依赤湾山、南临12号线左炮台东站与港口海景，东接C地块学校与D/G/H地块。',
  },
];

export const App: React.FC = () => {
  const [solarHour, setSolarHour] = useState<number>(15.5);
  const [season, setSeason] = useState<SeasonKey>('winter');
  const [showLabels, setShowLabels] = useState<boolean>(true);
  const [showColorMap, setShowColorMap] = useState<boolean>(false);
  const [balconyMode, setBalconyMode] = useState<boolean>(false);
  const [showGallery, setShowGallery] = useState<boolean>(false);
  const [activePresetId, setActivePresetId] = useState<string>('overview');

  const [unitSelection, setUnitSelection] = useState<UnitSelection | null>({
    unitId: 'unit-6',
    floor: 26,
    apartmentCode: '03',
  });
  const [selectedFacilityId, setSelectedFacilityId] = useState<string | null>(null);

  const [cameraGoal, setCameraGoal] = useState<{
    position: [number, number, number];
    target: [number, number, number];
    key: number;
  }>({
    position: CAMERA_PRESETS[0].position,
    target: CAMERA_PRESETS[0].target,
    key: 1,
  });

  const solar = useMemo(() => computeShenzhenSun(solarHour, season), [solarHour, season]);

  const selectedTower = useMemo(
    () => (unitSelection ? TOWER_UNITS.find((u) => u.id === unitSelection.unitId) || null : null),
    [unitSelection]
  );

  const selectedFacility = useMemo(
    () =>
      selectedFacilityId
        ? COMMUNITY_FACILITIES.find((f) => f.id === selectedFacilityId) || null
        : null,
    [selectedFacilityId]
  );

  const formatTimeLabel = (hr: number) => {
    const h = Math.floor(hr);
    const m = Math.round((hr - h) * 60);
    return `${String(h).padStart(2, '0')}:${String(m === 60 ? 59 : m).padStart(2, '0')}`;
  };

  const flyToPreset = (presetId: string) => {
    const preset = CAMERA_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setBalconyMode(false);
    setActivePresetId(presetId);
    setCameraGoal((prev) => ({
      position: preset.position,
      target: preset.target,
      key: prev.key + 1,
    }));
  };

  const handleSelectUnit = (sel: UnitSelection, focusCamera = false) => {
    setSelectedFacilityId(null);
    setUnitSelection(sel);
    if (focusCamera) {
      const tw = TOWER_UNITS.find((t) => t.id === sel.unitId);
      if (tw) {
        setBalconyMode(false);
        setActivePresetId('');
        const fy =
          PODIUM_ELEVATION +
          (sel.floor === 1 ? 3 : tw.pilotisHeight + (sel.floor - 1.5) * tw.floorHeight);
        // Offset camera toward south/garden viewing angle
        setCameraGoal((prev) => ({
          position: [tw.position[0] - 42, Math.max(46, fy + 38), tw.position[1] + 108],
          target: [tw.position[0], Math.max(18, fy * 0.65), tw.position[1]],
          key: prev.key + 1,
        }));
      }
    }
  };

  const handleSelectFacility = (id: string) => {
    const fac = COMMUNITY_FACILITIES.find((f) => f.id === id);
    if (!fac) return;
    setBalconyMode(false);
    setUnitSelection(null);
    setSelectedFacilityId(id);
    setActivePresetId('');
    setCameraGoal((prev) => ({
      position: fac.cameraOffset,
      target: fac.position,
      key: prev.key + 1,
    }));
  };

  return (
    <div className="app-shell">
      {/* Full-Viewport Interactive WebGL 3D Digital Twin */}
      <main className="canvas-stage" aria-label="深铁熙府 A 地块三维交互沙盘">
        <CommunityScene
          solarHour={solarHour}
          season={season}
          showLabels={showLabels}
          showColorMap={showColorMap}
          balconyMode={balconyMode}
          unitSelection={unitSelection}
          selectedFacilityId={selectedFacilityId}
          cameraGoal={cameraGoal}
          onSelectUnit={(sel) => handleSelectUnit(sel, false)}
          onSelectFacility={handleSelectFacility}
        />
      </main>

      {/* Top HUD Header & Camera Presets */}
      <header className="hud-topbar">
        <div className="brand-block">
          <div className="brand-icon">
            <Building2 size={18} strokeWidth={1.8} />
          </div>
          <div>
            <h1 className="brand-title">深铁熙府 A 地块 · 山海 TOD 数字孪生</h1>
            <p className="brand-meta">
              南山赤湾 · 1栋1–8单元（32–35F / 首层全架空）· 总配售 <span className="mono-num">2080</span> 套
            </p>
          </div>
        </div>

        <nav className="preset-bar" aria-label="三维视角快捷切换">
          {CAMERA_PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              className={`hud-pill ${activePresetId === p.id && !balconyMode ? 'hud-pill-active' : ''}`}
              onClick={() => flyToPreset(p.id)}
            >
              <Camera size={13.5} strokeWidth={1.8} />
              <span>{p.label}</span>
            </button>
          ))}
        </nav>

        <div className="top-actions">
          <button
            type="button"
            className={`hud-pill ${showColorMap ? 'hud-pill-active' : ''}`}
            onClick={() => setShowColorMap((v) => !v)}
            title="按总平图色彩映射 01–08 户型分布"
          >
            <Layers size={14} strokeWidth={1.8} />
            <span>户型色块</span>
          </button>
          <button
            type="button"
            className={`hud-pill ${showLabels ? 'hud-pill-active' : ''}`}
            onClick={() => setShowLabels((v) => !v)}
          >
            <MapPin size={14} strokeWidth={1.8} />
            <span>三维标签</span>
          </button>
          <button
            type="button"
            className={`hud-pill ${showGallery ? 'hud-pill-active' : ''}`}
            onClick={() => setShowGallery((v) => !v)}
          >
            <Images size={14} strokeWidth={1.8} />
            <span>实拍与总平资料</span>
          </button>
        </div>
      </header>

      {/* Balcony First-Person View Banner when active */}
      {balconyMode && selectedTower && unitSelection && (
        <div className="balcony-banner" role="status">
          <Eye size={16} strokeWidth={1.8} />
          <span>
            当前处于 <strong>{selectedTower.name} {unitSelection.floor}层 {unitSelection.apartmentCode}户</strong> 阳台第一视角（海拔约{' '}
            <span className="mono-num">
              {(
                PODIUM_ELEVATION +
                selectedTower.pilotisHeight +
                (unitSelection.floor - 1.35) * selectedTower.floorHeight
              ).toFixed(1)}
              m
            </span>
            ，拖拽画面可左右环视山海与楼距）
          </span>
          <button
            type="button"
            className="banner-exit-btn"
            onClick={() => flyToPreset('overview')}
          >
            <RotateCcw size={13.5} />
            <span>返回全盘鸟瞰</span>
          </button>
        </div>
      )}

      {/* Left Spatial Navigation Dock: 1-8 Units & Key TOD Landmarks */}
      <aside className="hud-left-dock" aria-label="楼栋与配套导览">
        <section className="dock-section">
          <h2 className="dock-heading">
            <Building2 size={14.5} strokeWidth={1.8} />
            <span>住宅塔楼（点击定位）</span>
          </h2>
          <div className="unit-chip-grid">
            {TOWER_UNITS.map((tw) => {
              const active = unitSelection?.unitId === tw.id;
              return (
                <button
                  key={tw.id}
                  type="button"
                  className={`unit-nav-btn ${active ? 'unit-nav-btn-active' : ''}`}
                  onClick={() =>
                    handleSelectUnit(
                      {
                        unitId: tw.id,
                        floor: unitSelection?.unitId === tw.id ? unitSelection.floor : Math.min(25, tw.totalFloors),
                        apartmentCode: unitSelection?.unitId === tw.id ? unitSelection.apartmentCode : '03',
                      },
                      true
                    )
                  }
                >
                  <span className="unit-nav-title">{tw.unitNumber}单元</span>
                  <span className="unit-nav-sub mono-num">{tw.totalFloors}F</span>
                </button>
              );
            })}
          </div>
        </section>

        <section className="dock-section">
          <h2 className="dock-heading">
            <Trees size={14.5} strokeWidth={1.8} />
            <span>社区园林与周边 TOD</span>
          </h2>
          <div className="poi-list">
            {COMMUNITY_FACILITIES.map((fac) => {
              const active = selectedFacilityId === fac.id;
              return (
                <button
                  key={fac.id}
                  type="button"
                  className={`poi-btn ${active ? 'poi-btn-active' : ''}`}
                  onClick={() => handleSelectFacility(fac.id)}
                >
                  <span className="poi-name">{fac.name}</span>
                  <span className="poi-cat">{fac.categoryLabel}</span>
                </button>
              );
            })}
          </div>
        </section>
      </aside>

      {/* Right Detail Inspector Drawer (Selected Tower/Floor/Apartment OR Selected Facility) */}
      {(selectedTower && unitSelection) || selectedFacility ? (
        <aside className="hud-inspector" aria-label="三维选中对象详情">
          {selectedTower && unitSelection && (
            <div className="inspector-content">
              <div className="inspector-header">
                <div>
                  <h2 className="inspector-title">
                    {selectedTower.name} ·{' '}
                    {unitSelection.floor === 1
                      ? '1层架空层'
                      : `${unitSelection.floor}层 ${unitSelection.apartmentCode}户`}
                  </h2>
                  <p className="inspector-subtitle">{selectedTower.compassFacing}</p>
                </div>
                <button
                  type="button"
                  className="icon-close-btn"
                  aria-label="关闭详情面板"
                  onClick={() => {
                    setBalconyMode(false);
                    setUnitSelection(null);
                  }}
                >
                  <X size={16} />
                </button>
              </div>

              {/* Floor Selector Slider (1F 架空层 .. 32/34/35F) */}
              <div className="floor-control-card">
                <div className="floor-control-row">
                  <label htmlFor="floor-slider" className="floor-label">
                    楼层选择（1层架空 / 共 <span className="mono-num">{selectedTower.totalFloors}</span> 层）
                  </label>
                  <span className="floor-readout mono-num">
                    {unitSelection.floor === 1
                      ? '1F 架空层'
                      : `${unitSelection.floor}F · 标高 +${(
                          PODIUM_ELEVATION +
                          selectedTower.pilotisHeight +
                          (unitSelection.floor - 2) * selectedTower.floorHeight
                        ).toFixed(1)}m`}
                  </span>
                </div>
                <input
                  id="floor-slider"
                  type="range"
                  min={1}
                  max={selectedTower.totalFloors}
                  step={1}
                  value={unitSelection.floor}
                  onChange={(e) =>
                    setUnitSelection({
                      ...unitSelection,
                      floor: Number(e.target.value),
                    })
                  }
                  className="hud-range"
                />
                <div className="floor-quick-picks">
                  {[
                    { label: '1F 架空层', f: 1 },
                    { label: '8F 低区看园', f: 8 },
                    { label: '20F 中高区', f: 20 },
                    { label: `${selectedTower.totalFloors}F 顶层云端`, f: selectedTower.totalFloors },
                  ].map((q) => (
                    <button
                      key={q.f}
                      type="button"
                      className={`mini-chip ${unitSelection.floor === q.f ? 'mini-chip-active' : ''}`}
                      onClick={() =>
                        setUnitSelection({
                          ...unitSelection,
                          floor: q.f,
                        })
                      }
                    >
                      {q.label}
                    </button>
                  ))}
                </div>
              </div>

              {unitSelection.floor === 1 ? (
                /* 1F 架空层泛会所详情视图 */
                <div className="pilotis-detail-card">
                  <h3 className="section-subhead">{selectedTower.pilotisTheme}</h3>
                  <p className="body-copy">
                    深铁熙府 A 地块住宅首层全部采用约 <span className="mono-num">4.8m</span>{' '}
                    挑高架空设计，建于 <span className="mono-num">+5.2m</span> TOD 生态盖板之上，实现风雨无阻的全龄邻里互动第二客厅。
                  </p>
                  <ul className="feature-list">
                    {selectedTower.pilotisFacilities.map((item, idx) => (
                      <li key={idx}>{item}</li>
                    ))}
                    {selectedTower.propertyNote && <li>{selectedTower.propertyNote}</li>}
                  </ul>
                  <button
                    type="button"
                    className="primary-action-btn"
                    onClick={() =>
                      setUnitSelection({
                        ...unitSelection,
                        floor: Math.min(26, selectedTower.totalFloors),
                      })
                    }
                  >
                    <span>切换至标准住宅层查看 01–08 户型</span>
                  </button>
                </div>
              ) : (
                /* 2F..Top 具体户号详情 + 户型图 + 阳台看景切换 */
                (() => {
                  const apt = selectedTower.apartments[unitSelection.apartmentCode];
                  return (
                    <>
                      <div className="metrics-strip">
                        <div className="metric-box">
                          <span className="metric-label">建筑面积</span>
                          <span className="metric-val mono-num">约 {apt.areaSqm} ㎡</span>
                        </div>
                        <div className="metric-box">
                          <span className="metric-label">主采光朝向</span>
                          <span className="metric-val">{apt.orientation}</span>
                        </div>
                        <div className="metric-box">
                          <span className="metric-label">配售总价参考</span>
                          <span className="metric-val mono-num">{apt.estTotalPriceWan}</span>
                        </div>
                      </div>

                      <div className="apt-type-banner">
                        <Compass size={15} strokeWidth={1.8} />
                        <span>{apt.roomsLabel}</span>
                      </div>

                      {/* Balcony First-Person Vista Action */}
                      <button
                        type="button"
                        className={`primary-action-btn ${balconyMode ? 'primary-action-active' : ''}`}
                        onClick={() => {
                          if (balconyMode) {
                            flyToPreset('overview');
                          } else {
                            setBalconyMode(true);
                          }
                        }}
                      >
                        <Eye size={15} strokeWidth={1.9} />
                        <span>
                          {balconyMode
                            ? '退出阳台视角 · 返回全盘三维沙盘'
                            : `进入 ${unitSelection.floor}F ${apt.code}户 阳台第一视角看山海景观`}
                        </span>
                      </button>

                      {/* Interactive Butterfly Key Plan + Room Layout SVG */}
                      <FloorPlanDiagram
                        tower={selectedTower}
                        selectedCode={unitSelection.apartmentCode}
                        onSelectCode={(code: ApartmentCode) =>
                          setUnitSelection({ ...unitSelection, apartmentCode: code })
                        }
                      />

                      <div className="detail-group">
                        <h3 className="section-subhead">景观视野与采光评估</h3>
                        <p className="body-copy">{apt.landscapeView}</p>
                        <p className="body-copy muted-copy">{selectedTower.sunlightScore}</p>
                        <p className="body-copy muted-copy">{selectedTower.noiseNote}</p>
                      </div>

                      <div className="detail-group">
                        <h3 className="section-subhead">室内精装与户型亮点</h3>
                        <ul className="feature-list">
                          {apt.highlights.map((h, i) => (
                            <li key={i}>{h}</li>
                          ))}
                        </ul>
                      </div>

                      <div className="detail-group">
                        <h3 className="section-subhead">本单元首层架空配套</h3>
                        <p className="body-copy">{selectedTower.pilotisTheme}</p>
                      </div>
                    </>
                  );
                })()
              )}
            </div>
          )}

          {selectedFacility && (
            <div className="inspector-content">
              <div className="inspector-header">
                <div>
                  <h2 className="inspector-title">{selectedFacility.name}</h2>
                  <p className="inspector-subtitle">{selectedFacility.categoryLabel}</p>
                </div>
                <button
                  type="button"
                  className="icon-close-btn"
                  aria-label="关闭配套详情"
                  onClick={() => setSelectedFacilityId(null)}
                >
                  <X size={16} />
                </button>
              </div>

              <p className="body-copy">{selectedFacility.summary}</p>

              <div className="metrics-strip">
                {selectedFacility.metrics.map((m, idx) => (
                  <div key={idx} className="metric-box">
                    <span className="metric-label">{m.label}</span>
                    <span className="metric-val">{m.value}</span>
                  </div>
                ))}
              </div>

              <div className="detail-group">
                <h3 className="section-subhead">规划与实景细节</h3>
                <ul className="feature-list">
                  {selectedFacility.details.map((d, idx) => (
                    <li key={idx}>{d}</li>
                  ))}
                </ul>
              </div>
            </div>
          )}
        </aside>
      ) : (
        <div className="hud-hint-chip">
          <Info size={14} />
          <span>点击三维场景中的任意楼栋楼层、户号翼楼或配套建筑可查看深度详情</span>
        </div>
      )}

      {/* Bottom Solar Trajectory & Day/Night Lighting Control Dock */}
      <footer className="hud-bottom-bar" aria-label="真实日照与昼夜亮化控制">
        <div className="season-tabs" role="group" aria-label="日照节气切换">
          {(
            [
              { id: 'winter', label: '冬至测光' },
              { id: 'equinox', label: '春秋分' },
              { id: 'summer', label: '夏至日' },
            ] as { id: SeasonKey; label: string }[]
          ).map((s) => (
            <button
              key={s.id}
              type="button"
              className={`mini-chip ${season === s.id ? 'mini-chip-active' : ''}`}
              onClick={() => setSeason(s.id)}
            >
              {s.label}
            </button>
          ))}
        </div>

        <div className="time-scrubber">
          <span className="time-clock mono-num">{formatTimeLabel(solarHour)}</span>
          <input
            type="range"
            min={6.25}
            max={21.5}
            step={0.1}
            value={solarHour}
            aria-label="太阳时间轴滑块"
            onChange={(e) => setSolarHour(Number(e.target.value))}
            className="hud-range"
          />
          <span className="solar-telemetry mono-num">
            {solar.isNight
              ? '夜景亮化开启（竖向暖金灯带）'
              : `太阳高度角 ${solar.altitudeDeg}° · 方位 ${solar.azimuthDeg}°`}
          </span>
        </div>

        <div className="lighting-presets">
          <button
            type="button"
            className={`hud-pill ${!solar.isNight && !solar.isGoldenHour ? 'hud-pill-active' : ''}`}
            onClick={() => setSolarHour(10.5)}
          >
            <Sun size={13.5} />
            <span>晴空日照</span>
          </button>
          <button
            type="button"
            className={`hud-pill ${solar.isGoldenHour ? 'hud-pill-active' : ''}`}
            onClick={() => setSolarHour(17.3)}
          >
            <Sunrise size={13.5} />
            <span>夕照鎏金</span>
          </button>
          <button
            type="button"
            className={`hud-pill ${solar.isNight ? 'hud-pill-active' : ''}`}
            onClick={() => setSolarHour(20.2)}
          >
            <Moon size={13.5} />
            <span>实景夜景</span>
          </button>
        </div>
      </footer>

      {/* Reference Images Archive Modal / Drawer */}
      {showGallery && (
        <div className="gallery-backdrop" onClick={() => setShowGallery(false)}>
          <section
            className="gallery-panel"
            aria-label="深铁熙府 A 地块规划与实景参考资料库"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="inspector-header">
              <div>
                <h2 className="inspector-title">深铁熙府 A 地块 · 规划图与实拍对照资料库</h2>
                <p className="inspector-subtitle">
                  已归档至项目子目录 references/shentie-xifu-plot-a，用于三维建筑与周边山海建模校准
                </p>
              </div>
              <button
                type="button"
                className="icon-close-btn"
                aria-label="关闭资料库"
                onClick={() => setShowGallery(false)}
              >
                <X size={16} />
              </button>
            </div>

            <div className="gallery-grid">
              {REFERENCE_ARCHIVES.map((item, idx) => (
                <figure key={idx} className="gallery-card">
                  <img src={item.src} alt={item.title} loading="lazy" className="gallery-img" />
                  <figcaption className="gallery-caption">
                    <strong>{item.title}</strong>
                    <p>{item.note}</p>
                  </figcaption>
                </figure>
              ))}
            </div>
          </section>
        </div>
      )}
    </div>
  );
};

export default App;
