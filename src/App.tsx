import React, { useEffect, useMemo, useState } from 'react';
import {
  Building2,
  Camera,
  Compass,
  Eye,
  Images,
  Info,
  Layers,
  LayoutGrid,
  MapPin,
  Moon,
  QrCode,
  RotateCcw,
  Sun,
  Sunrise,
  Trees,
  Upload,
  Users,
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
import { PilotisZoneDiagram } from './components/PilotisZoneDiagram';
import { PhotoUploadModal } from './components/PhotoUploadModal';
import { AmbientMusicControl } from './components/AmbientMusicControl';

const REFERENCE_ARCHIVES = [
  {
    title: '《深铁熙府售房说明书》官方总平与 A–K 户型色块落位全图',
    src: '/references/shentie-xifu-plot-a/sales-manual/00-master-color-plan.jpg',
    note: '官方公示总平面示意图：完整标注1–3单元工字双翼（G/H/I/J/K户型）、4–7单元45°核心筒十字四翼风车（A/B/C/D户型）及8单元错位四翼风车（A/D/E/F户型）落位。',
  },
  {
    title: '赤湾运动公园方案总平图（薄片山拆除新建 20,000㎡ 体育公园）',
    src: '/references/shentie-xifu-plot-a/sports-park/02-sports-park-master-plan.jpg',
    note: '涵盖840m空中慢跑连桥、25m“海上升明月”圆环地标、2篮+2网+极限滑板碗池、2片五人足球场及300㎡伴山草坪剧场。',
  },
  {
    title: '隔声棚顶高线公园与 A/C/D 地块立体串联鸟瞰',
    src: '/references/shentie-xifu-plot-a/sports-park/01-highline-park-acd-connection.jpg',
    note: '隔声棚顶高线公园直接设置 A 地块人行入口，将深铁熙府人才房、育才求真学校、运动公园与文体中心无缝串联。',
  },
  {
    title: '运动公园中心地标 ·「海上升明月」夜间星光投影效果',
    src: '/references/shentie-xifu-plot-a/sports-park/05-moon-over-chiwan-ring-night.jpg',
    note: '位于归航路山海视觉通廊主入口的25m发光圆环构筑物与镜面水池倒影。',
  },
  {
    title: '栖山海境 · 600m 悬崖架空登山栈道与钢锈板观海挑台',
    src: '/references/shentie-xifu-plot-a/sports-park/07-cliff-corten-sea-viewing-deck.jpg',
    note: '山体阶梯复绿后新建的镀锌格栅之字形悬崖栈道、仿集装箱压型钢锈板观海挑台，直通218.3m文天祥山顶观景台。',
  },
  {
    title: '栖山海境 · 登山栈道总路线与边坡复绿图',
    src: '/references/shentie-xifu-plot-a/sports-park/06-mountain-hiking-plank-trail-map.jpg',
    note: '250m崖壁架空段 + 350m生态镀锌格栅段 + 200m手作步道完整登顶动线。',
  },
  {
    title: '实拍 · 深圳市蛇口育才教育集团「育才求真学校」主校门',
    src: '/references/shentie-xifu-plot-a/yucai-and-vistas/12-yucai-qiuzhen-school-main-gate-sign.jpg',
    note: '东侧紧邻的公办九年一贯制名校：经典红砖墙体搭配银灰铝框门头、白色立体校徽大字与屋顶立体绿化。',
  },
  {
    title: '实拍 · 育才求真学校红砖白框立面与微地形圆形草坪',
    src: '/references/shentie-xifu-plot-a/yucai-and-vistas/10-yucai-qiuzhen-redbrick-grid-circular-lawn.jpg',
    note: '红砖方格遮阳立面、纯白内凹眉板、底层架空通廊，衔接起伏的红砖微地形广场与圆形翠绿草坪岛。',
  },
  {
    title: '实拍 · 育才求真学校纯白竖向百叶空中连廊与折线楼梯间',
    src: '/references/shentie-xifu-plot-a/yucai-and-vistas/11-yucai-qiuzhen-white-louver-skybridge-stairs.jpg',
    note: '多翼红砖教学楼通过多层纯白竖向百叶空中连廊、白色敞开折线楼梯塔及下沉庭院立体串联。',
  },
  {
    title: '育才求真学校全景鸟瞰图（连续屋顶花园与运动场）',
    src: '/references/shentie-xifu-plot-a/yucai-and-vistas/06-yucai-qiuzhen-school-aerial-rooftop-park.jpg',
    note: '展示多翼风车状校园屋顶漫步生态花园、蓝色环形跑道足球场、双蓝球场及高围网。',
  },
  {
    title: '实拍 · 奶黄圆弧退台幼儿园与双翼中央透空玻璃塔冠',
    src: '/references/shentie-xifu-plot-a/yucai-and-vistas/01-cream-rounded-kindergarten-twin-crown-towers.jpg',
    note: '前景为3层奶黄色圆弧转角退台幼儿园与球场白色菱形围网，背景为双翼对称玻璃塔冠与中央透空连梁。',
  },
  {
    title: '实拍 · 赤湾路主入口「深铁熙府」巨型石材门楼与高区发光字',
    src: '/references/shentie-xifu-plot-a/yucai-and-vistas/02-main-entrance-stone-portal-shentie-xifu.jpg',
    note: '沿街主入口巨型米白洞石门柱镌刻“深铁熙府”与圆角古铜金属大挑檐。',
  },
  {
    title: '实拍 · 高区点阵发光「熙府」标识与赤湾港暮色远景',
    src: '/references/shentie-xifu-plot-a/yucai-and-vistas/09-rooftop-illuminated-xifu-sign-harbor-dusk.jpg',
    note: '塔楼高区外立面暖白点阵发光“熙府”标识，与远方赤湾集装箱码头岸桥暮光交相辉映。',
  },
  {
    title: '全盘正式市政路名规划鸟瞰图（赤湾路/文忠路/归航路等）',
    src: '/references/shentie-xifu-plot-a/yucai-and-vistas/03-official-road-names-tod-master-aerial.jpg',
    note: '标注营盘路、威武路、赤湾路、文忠路、南海大道、归航路及福佑路完整市政路网关系。',
  },
  {
    title: '最新1F架空层总平功能区分析图（棋牌室已全改为会客厅）',
    src: '/references/shentie-xifu-plot-a/pilotis/00-pilotis-master-layout.jpg',
    note: '《熙府A地块架空层平面图最新.pdf》总平页：涵盖插花区、儿童玩乐天地、台球/乒乓球室、瑜伽健身、青年自习室、四点半学堂及全部升级后的会客厅。',
  },
  {
    title: '深铁城服公示 · 1–8单元架空层设施对照表',
    src: '/references/shentie-xifu-plot-a/07-pilotis-facilities-list.jpg',
    note: '一至八单元预设设施清单（其中四、六、七单元原棋牌室均已按最新变更升级为会客厅）。',
  },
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
    title: '实拍 · 园林鸟瞰：蓝青双道跑道与双叶条带草坪花池',
    src: '/references/shentie-xifu-plot-a/site-photos/03-courtyard-aerial-cyan-track-leaf-planters.jpg',
    note: '高区俯拍银灰花岗岩条石广场、蓝青色 RUNNING 双道环形跑道及双叶形条带草坪花池。',
  },
  {
    title: '实拍 · 粉花风铃木、每3层圆弧阶梯腰线与玻璃塔冠',
    src: '/references/shentie-xifu-plot-a/site-photos/04-pink-trumpet-tree-stepped-facade-canopy.jpg',
    note: '盛放的粉花风铃木、香槟古铜圆弧转角阶梯腰线与天空蓝玻璃幕墙塔冠。',
  },
  {
    title: '实拍 · 蓝调暮色下的密集竖向古铜格栅弧形廊架',
    src: '/references/shentie-xifu-plot-a/site-photos/05-dusk-curved-louver-pavilion-wet-stone.jpg',
    note: '中央弧形会客廊架内嵌暖金灯带、竖向古铜格栅柱列、玻璃核心筒与石材地面暖光倒影。',
  },
  {
    title: '实拍 · 窗间横向金属百叶与双色波浪不锈钢滑梯',
    src: '/references/shentie-xifu-plot-a/site-photos/15-kids-slide-epdm-facade-louvers.jpg',
    note: '近景展示4扇平开窗上方横向金属百叶格栅、圆弧腰线、古铜立柱庭院灯与不锈钢儿童滑梯。',
  },
  {
    title: '实拍 · 社区东望「世茂前海中心」与赤湾学校里仁楼',
    src: '/references/shentie-xifu-plot-a/site-photos/08-courtyard-qianhai-shimao-tower-vista.jpg',
    note: '从园区石材广场北东向远眺 330m 扭转玻璃幕墙世茂前海中心与红砖里仁教学楼。',
  },
  {
    title: '实拍 · 室内转角窗看左炮台山顶铁塔、储罐与港口落日',
    src: '/references/shentie-xifu-plot-a/site-photos/09-interior-corner-window-zuopaotai-sunset.jpg',
    note: '高区西南向转角视野：近看左炮台山苍翠山脊与山顶信号塔，远眺赤湾港岸桥与伶仃洋落日。',
  },
  {
    title: '实拍 · 赤湾集装箱码头堆场、岸桥与对岸香港青山晚霞',
    src: '/references/shentie-xifu-plot-a/site-photos/13-container-yard-stacks-hongkong-ridge.jpg',
    note: '高区南向/西南向视野：多层彩色集装箱堆场、红白岸桥、海上蚝排矩阵及对岸香港屯门青山尖峰。',
  },
  {
    title: '实拍 · 港湾金色暮光与妈湾三烟囱远景',
    src: '/references/shentie-xifu-plot-a/site-photos/10-twilight-port-lights-mawan-chimneys.jpg',
    note: '华灯初上时的赤湾港金辉海面与西侧标志性红白三烟囱天际线。',
  },
];

export const App: React.FC = () => {
  const [solarHour, setSolarHour] = useState<number>(15.5);
  const [season, setSeason] = useState<SeasonKey>('winter');
  const [showLabels, setShowLabels] = useState<boolean>(true);
  const [showPilotisTags, setShowPilotisTags] = useState<boolean>(false);
  const [showColorMap, setShowColorMap] = useState<boolean>(false);
  const [balconyMode, setBalconyMode] = useState<boolean>(false);
  const [showGallery, setShowGallery] = useState<boolean>(false);
  const [showUploadModal, setShowUploadModal] = useState<boolean>(false);
  const [showWechatQr, setShowWechatQr] = useState<boolean>(false);
  const [uploadedPhotoCount, setUploadedPhotoCount] = useState<number>(0);
  const [visitorStats, setVisitorStats] = useState<{
    todayVisitors: number;
    totalVisitors: number;
  } | null>(null);
  const [activeSoundZone, setActiveSoundZone] = useState<string>('高空全盘微风');
  const [lightboxDoc, setLightboxDoc] = useState<{
    src: string;
    title: string;
    note: string;
  } | null>(null);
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

  useEffect(() => {
    fetch('/api/uploads')
      .then((r) => r.json())
      .then((d) => {
        if (d?.ok && typeof d.count === 'number') {
          setUploadedPhotoCount(d.count);
        }
      })
      .catch(() => {});

    // Count each newly opened browser session/tab (+1 on close & reopen, stable across in-tab reloads via sessionStorage)
    let sessionVisitorId = `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
    try {
      const sessionKey = 'xifu_3d_session_uid';
      const existing = window.sessionStorage.getItem(sessionKey);
      if (existing) {
        sessionVisitorId = existing;
      } else {
        window.sessionStorage.setItem(sessionKey, sessionVisitorId);
      }
    } catch {
      // When sessionStorage is unavailable, each fresh page load uses its generated sessionVisitorId
    }

    fetch('/api/visitors/hit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ visitorId: sessionVisitorId }),
    })
      .then((r) => r.json())
      .then((d) => {
        if (d?.ok && typeof d.todayVisitors === 'number' && typeof d.totalVisitors === 'number') {
          setVisitorStats({
            todayVisitors: d.todayVisitors,
            totalVisitors: d.totalVisitors,
          });
        }
      })
      .catch(() => {});
  }, []);

  const handleSelectSeason = (nextSeason: SeasonKey) => {
    setSeason(nextSeason);
    // If currently in dark night/late dusk (sun below horizon), jump to 14:30 afternoon sunlight
    // so the user immediately sees the solstice/equinox sun angle, trajectory arc & building shadows!
    const nextSolar = computeShenzhenSun(solarHour, nextSeason);
    if (nextSolar.altitudeDeg < 2.0) {
      setSolarHour(14.5);
    }
  };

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
    if (presetId === 'sunset-harbor') {
      setSolarHour(17.3);
    }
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
        if (sel.floor === 1) {
          // Low-angle garden view looking directly into this unit's 1F pilotis pan-clubhouse!
          setCameraGoal((prev) => ({
            position: [tw.position[0] + 18, PODIUM_ELEVATION + 12, tw.position[1] + 38],
            target: [tw.position[0], PODIUM_ELEVATION + 2.6, tw.position[1]],
            key: prev.key + 1,
          }));
        } else {
          const fy =
            PODIUM_ELEVATION + tw.pilotisHeight + (sel.floor - 1.5) * tw.floorHeight;
          setCameraGoal((prev) => ({
            position: [tw.position[0] - 42, Math.max(46, fy + 38), tw.position[1] + 108],
            target: [tw.position[0], Math.max(18, fy * 0.65), tw.position[1]],
            key: prev.key + 1,
          }));
        }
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
      <main className="canvas-stage" aria-label="深铁熙府 A 地块三维交互沙盘">
        <CommunityScene
          solarHour={solarHour}
          season={season}
          showLabels={showLabels}
          showPilotisTags={showPilotisTags}
          showColorMap={showColorMap}
          balconyMode={balconyMode}
          unitSelection={unitSelection}
          selectedFacilityId={selectedFacilityId}
          cameraGoal={cameraGoal}
          onSelectUnit={(sel) => handleSelectUnit(sel, false)}
          onSelectFacility={handleSelectFacility}
          onSoundZoneChange={setActiveSoundZone}
        />
      </main>

      {/* Top HUD Header & Camera Presets */}
      <header className="hud-topbar">
        <div className="brand-block">
          <div className="brand-icon">
            <Building2 size={18} strokeWidth={1.8} />
          </div>
          <div className="brand-text-col">
            <h1 className="brand-title">深铁熙府 A 地块 · 山海 TOD 数字孪生</h1>
            <div className="brand-subrow">
              <span className="brand-meta">
                南山赤湾 · 1栋1–8单元 · 总配售 <span className="mono-num">2080</span> 套
              </span>
              <span className="visitor-stats-inline" aria-label="网站访问人数统计">
                <Users size={11.5} strokeWidth={1.9} />
                <span>
                  今日访问{' '}
                  <strong className="mono-num">
                    {visitorStats ? visitorStats.todayVisitors.toLocaleString() : '--'}
                  </strong>{' '}
                  人
                </span>
                <span className="visitor-dot" aria-hidden="true">·</span>
                <span>
                  历史总人数{' '}
                  <strong className="mono-num">
                    {visitorStats ? visitorStats.totalVisitors.toLocaleString() : '--'}
                  </strong>{' '}
                  人
                </span>
              </span>
            </div>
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
              <Camera size={13} strokeWidth={1.8} />
              <span>{p.label}</span>
            </button>
          ))}
        </nav>

        <div className="top-actions">
          <button
            type="button"
            className={`hud-pill ${showPilotisTags ? 'hud-pill-active' : ''}`}
            onClick={() => {
              const next = !showPilotisTags;
              setShowPilotisTags(next);
              if (next && unitSelection) {
                setUnitSelection({ ...unitSelection, floor: 1 });
              }
            }}
            title="在三维场景中显示1–8单元首层架空层功能分布标签"
          >
            <LayoutGrid size={13.5} strokeWidth={1.8} />
            <span>架空层分布</span>
          </button>
          <button
            type="button"
            className={`hud-pill ${showColorMap ? 'hud-pill-active' : ''}`}
            onClick={() => setShowColorMap((v) => !v)}
            title="按总平图色彩映射 01–08 户型分布"
          >
            <Layers size={13.5} strokeWidth={1.8} />
            <span>户型色块</span>
          </button>
          <button
            type="button"
            className={`hud-pill ${showLabels ? 'hud-pill-active' : ''}`}
            onClick={() => setShowLabels((v) => !v)}
          >
            <MapPin size={13.5} strokeWidth={1.8} />
            <span>三维标签</span>
          </button>
          <button
            type="button"
            className={`hud-pill ${showGallery ? 'hud-pill-active' : ''}`}
            onClick={() => setShowGallery((v) => !v)}
          >
            <Images size={13.5} strokeWidth={1.8} />
            <span>资料与CAD图</span>
          </button>
          <button
            type="button"
            className={`hud-pill hud-pill-upload ${showUploadModal ? 'hud-pill-active' : ''}`}
            onClick={() => setShowUploadModal(true)}
            title="上传小区或周边现场实景照片至后台图库，用于持续优化三维模型"
          >
            <Upload size={13.5} strokeWidth={1.9} />
            <span>上传实景图</span>
            {uploadedPhotoCount > 0 && (
              <span className="upload-count-pill mono-num">{uploadedPhotoCount}</span>
            )}
          </button>
        </div>
      </header>

      {/* Balcony First-Person View Banner */}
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
            ，拖拽画面可 360° 原地环视山海，滚轮可光学变焦）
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

      {/* Left Spatial Navigation Dock */}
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
                        floor:
                          showPilotisTags
                            ? 1
                            : unitSelection?.unitId === tw.id
                            ? unitSelection.floor
                            : Math.min(25, tw.totalFloors),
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
          <button
            type="button"
            className="pilotis-quick-tour-btn"
            onClick={() =>
              setLightboxDoc({
                src: '/references/shentie-xifu-plot-a/pilotis/00-pilotis-master-layout.jpg',
                title: '深铁熙府 A 地块 · 1F 架空层总平功能区分析图',
                note: '最新更新说明：原总平图与各单元底图中的“棋牌室”已全部取消并统一调整为“会客厅”，其余插花区、儿童游乐天地、四点半学堂、青年自习区、健身瑜伽、台球及乒乓球区按最新平面执行。',
              })
            }
          >
            <LayoutGrid size={13.5} />
            <span>查看1–8单元架空层总平图</span>
          </button>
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

      {/* Right Detail Inspector Drawer */}
      {(selectedTower && unitSelection) || selectedFacility ? (
        <aside className="hud-inspector" aria-label="三维选中对象详情">
          {selectedTower && unitSelection && (
            <div className="inspector-content">
              <div className="inspector-header">
                <div>
                  <h2 className="inspector-title">
                    {selectedTower.name} ·{' '}
                    {unitSelection.floor === 1
                      ? '1层架空层泛会所'
                      : selectedTower.refugeFloor === unitSelection.floor
                      ? `${unitSelection.floor}层 避难层（消防与设备层）`
                      : `${unitSelection.floor}层 ${unitSelection.apartmentCode}户（${
                          selectedTower.apartments[unitSelection.apartmentCode].planType
                        }户型）`}
                  </h2>
                  <p className="inspector-subtitle">{selectedTower.towerShapeLabel}</p>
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

              {/* Floor Selector Slider */}
              <div className="floor-control-card">
                <div className="floor-control-row">
                  <label htmlFor="floor-slider" className="floor-label">
                    楼层选择（1层架空 / 共 <span className="mono-num">{selectedTower.totalFloors}</span> 层）
                  </label>
                  <span className="floor-readout mono-num">
                    {unitSelection.floor === 1
                      ? `1F 架空层 (${selectedTower.cadCode})`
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
                    ...(selectedTower.refugeFloor
                      ? [{ label: `${selectedTower.refugeFloor}F 避难层`, f: selectedTower.refugeFloor }]
                      : []),
                    { label: '25F 中高区', f: 25 },
                    { label: `${selectedTower.totalFloors}F 顶层`, f: selectedTower.totalFloors },
                  ].map((q) => (
                    <button
                      key={q.f}
                      type="button"
                      className={`mini-chip ${unitSelection.floor === q.f ? 'mini-chip-active' : ''}`}
                      onClick={() =>
                        handleSelectUnit(
                          {
                            ...unitSelection,
                            floor: q.f,
                          },
                          q.f === 1
                        )
                      }
                    >
                      {q.label}
                    </button>
                  ))}
                </div>
              </div>

              {unitSelection.floor === 1 ? (
                /* 1F 最新架空层泛会所详情 + 交互分区图 + 高清CAD图纸按钮 */
                <div className="pilotis-detail-card">
                  <h3 className="section-subhead">{selectedTower.pilotisTheme}</h3>

                  <div className="pilotis-tag-row">
                    {selectedTower.pilotisSummaryTags.map((tag, ti) => (
                      <span
                        key={ti}
                        className={`pilotis-tag-pill ${
                          tag.includes('原棋牌') ? 'pilotis-tag-pill-upgraded' : ''
                        }`}
                      >
                        {tag}
                      </span>
                    ))}
                  </div>

                  <PilotisZoneDiagram
                    tower={selectedTower}
                    onOpenBlueprint={(src, title, note) =>
                      setLightboxDoc({ src, title, note })
                    }
                  />

                  <ul className="feature-list">
                    {selectedTower.pilotisFacilities.map((item, idx) => (
                      <li key={idx}>{item}</li>
                    ))}
                    {selectedTower.propertyNote && <li>{selectedTower.propertyNote}</li>}
                  </ul>

                  <button
                    type="button"
                    className="primary-action-btn"
                    style={{ marginTop: '10px' }}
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
              ) : selectedTower.refugeFloor === unitSelection.floor ? (
                /* 16F (1-2单元) / 17F (4-8单元) 官方公示避难层详情 */
                <div className="pilotis-detail-card">
                  <h3 className="section-subhead">
                    {selectedTower.name} {unitSelection.floor}F 超高层消防避难与设备转换层
                  </h3>
                  <p className="body-copy">
                    依据《深铁熙府售房说明书》公示，本单元建筑高度超 100 米，第{' '}
                    <span className="mono-num">{unitSelection.floor}</span>{' '}
                    层为消防避难层及设备机房层，不设置可售住宅房源（本栋标准住宅分布于{' '}
                    <span className="mono-num">2–{unitSelection.floor - 1}层、{unitSelection.floor + 1}–{selectedTower.totalFloors}层</span>
                    ，共 <span className="mono-num">{selectedTower.totalHouseholds}</span> 套）。
                  </p>
                  <ul className="feature-list">
                    <li>外立面特征：环通深古铜金属防雨通风百叶带，无住宅生活发光窗，局部设有挑檐遮阳结构。</li>
                    <li>对下层采光提示：避难层局部出挑范围对紧邻下一层及以下楼层部分户型的厨房或卫生间采光有一定遮阳影响。</li>
                  </ul>
                  <div style={{ display: 'flex', gap: '8px', marginTop: '10px' }}>
                    <button
                      type="button"
                      className="secondary-blueprint-btn"
                      style={{ marginTop: 0 }}
                      onClick={() =>
                        setLightboxDoc({
                          src: selectedTower.standardFloorBlueprintImg,
                          title: `${selectedTower.name} ·《售房说明书》标准层平面图`,
                          note: `${selectedTower.towerShapeLabel}（总套数 ${selectedTower.totalHouseholds} 套）。`,
                        })
                      }
                    >
                      <LayoutGrid size={13.5} />
                      <span>查看本栋标准层 CAD 图</span>
                    </button>
                    <button
                      type="button"
                      className="primary-action-btn"
                      onClick={() =>
                        setUnitSelection({
                          ...unitSelection,
                          floor: unitSelection.floor + 1,
                        })
                      }
                    >
                      <span>上移至 {unitSelection.floor + 1}F 住宅层</span>
                    </button>
                  </div>
                </div>
              ) : (
                /* 2F..Top 具体户号详情 + 真实房间格局图 + 官方CAD详图 + 阳台看景切换 */
                (() => {
                  const apt = selectedTower.apartments[unitSelection.apartmentCode];
                  return (
                    <>
                      <div className="metrics-strip">
                        <div className="metric-box">
                          <span className="metric-label">建筑面积</span>
                          <span className="metric-val mono-num">{apt.grossAreaSqm.toFixed(2)} ㎡</span>
                        </div>
                        <div className="metric-box">
                          <span className="metric-label">套内 / 使用率</span>
                          <span className="metric-val mono-num">
                            {apt.usableAreaSqm.toFixed(2)}㎡ · {apt.efficiencyRate}
                          </span>
                        </div>
                        <div className="metric-box">
                          <span className="metric-label">阳台主朝向</span>
                          <span className="metric-val">{apt.orientation}</span>
                        </div>
                      </div>

                      <div className="apt-type-banner">
                        <Compass size={15} strokeWidth={1.8} />
                        <span>{apt.roomsLabel}</span>
                      </div>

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
                            : `进入 ${unitSelection.floor}F ${apt.code}户(${apt.planType}) 阳台 360° 看山海`}
                        </span>
                      </button>

                      <FloorPlanDiagram
                        tower={selectedTower}
                        selectedCode={unitSelection.apartmentCode}
                        onSelectCode={(code: ApartmentCode) =>
                          setUnitSelection({ ...unitSelection, apartmentCode: code })
                        }
                        onOpenBlueprint={(src, title, note) =>
                          setLightboxDoc({ src, title, note })
                        }
                      />

                      <div className="detail-group">
                        <h3 className="section-subhead">景观视野与《售房说明书》专项提示</h3>
                        <p className="body-copy">{apt.landscapeView}</p>
                        <p className="body-copy muted-copy">{apt.specialNotice}</p>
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
                        <h3 className="section-subhead">本单元 1F 架空层最新配置</h3>
                        <div className="pilotis-tag-row">
                          {selectedTower.pilotisSummaryTags.map((tag, ti) => (
                            <span
                              key={ti}
                              className={`pilotis-tag-pill ${
                                tag.includes('原棋牌') ? 'pilotis-tag-pill-upgraded' : ''
                              }`}
                            >
                              {tag}
                            </span>
                          ))}
                        </div>
                        <button
                          type="button"
                          className="secondary-blueprint-btn"
                          style={{ marginTop: '6px' }}
                          onClick={() =>
                            handleSelectUnit(
                              {
                                ...unitSelection,
                                floor: 1,
                              },
                              true
                            )
                          }
                        >
                          <LayoutGrid size={13.5} />
                          <span>进入本单元 1F 架空层查看功能分区与 CAD 图</span>
                        </button>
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

              {selectedFacility.id === 'chiwan-mountain' && (
                <button
                  type="button"
                  className="primary-action-btn"
                  onClick={() => {
                    setBalconyMode(false);
                    setActivePresetId('');
                    setCameraGoal((prev) => ({
                      position: [216, 118, -434],
                      target: [148, 16, 125],
                      key: prev.key + 1,
                    }));
                  }}
                >
                  <Eye size={15} strokeWidth={1.9} />
                  <span>登顶 218.3m 文天祥观景台 · 270° 俯瞰山海全城</span>
                </button>
              )}
            </div>
          )}
        </aside>
      ) : (
        <div className="hud-hint-chip">
          <Info size={14} />
          <span>点击三维场景中的任意楼栋楼层、首层架空层或配套建筑可查看深度详情</span>
        </div>
      )}

      {/* Bottom-Left 3D Stage Floating WeChat Official Account Rounded QR Prompt */}
      <button
        type="button"
        className="wechat-oa-float-card"
        onClick={() => setShowWechatQr(true)}
        aria-label="点击放大公众号二维码扫码关注"
      >
        <img
          src="/references/shentie-xifu-plot-a/wechat-official-account-qr.jpg"
          alt="社区公众号二维码缩略图"
          className="wechat-oa-thumb"
        />
        <span className="wechat-oa-copy">
          <span className="wechat-oa-title">
            <QrCode size={13} strokeWidth={1.9} />
            <span>扫码关注公众号</span>
          </span>
          <span className="wechat-oa-sub">点击放大 · 获取实景进展</span>
        </span>
      </button>

      {/* Bottom-Left 3D Stage Floating Mountain-Sea Ambient Music & 3D Proximity Soundscape Studio */}
      <AmbientMusicControl activeZoneLabel={activeSoundZone} />

      {/* Bottom Solar Trajectory & Day/Night Lighting Control Dock */}
      <footer className="hud-bottom-bar" aria-label="真实日照与昼夜亮化控制">
        <div className="season-radio-group" role="radiogroup" aria-label="日照节气单选切换">
          {(
            [
              { id: 'winter', label: '冬至测光', peak: '正午44°' },
              { id: 'equinox', label: '春秋分', peak: '正午68°' },
              { id: 'summer', label: '夏至日', peak: '正午89°' },
            ] as { id: SeasonKey; label: string; peak: string }[]
          ).map((s) => {
            const isSelected = season === s.id;
            return (
              <button
                key={s.id}
                type="button"
                role="radio"
                aria-checked={isSelected}
                title={`${s.label}（深圳赤湾 ${s.peak}）`}
                className={`season-radio-btn ${isSelected ? 'season-radio-btn-active' : ''}`}
                onClick={() => handleSelectSeason(s.id)}
              >
                <span className="season-radio-dot" aria-hidden="true" />
                <span>{s.label}</span>
              </button>
            );
          })}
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
            {solar.nightFactor >= 0.92
              ? '深蓝夜景亮化（竖向暖金灯带 100%）'
              : solar.nightFactor > 0.08
              ? `暮色渐暗过渡中（天光余晖 · 灯光 ${Math.round(solar.lampFactor * 100)}%）`
              : solar.goldenFactor > 0.45
              ? `${season === 'winter' ? '冬至' : season === 'summer' ? '夏至' : '春秋分'}夕阳 · 高度 ${solar.altitudeDeg}° / 方位 ${solar.azimuthDeg}°`
              : `${season === 'winter' ? '冬至测光' : season === 'summer' ? '夏至日照' : '春秋分日照'} · 高度 ${solar.altitudeDeg}° / 方位 ${solar.azimuthDeg}°`}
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

      {/* Reference Images & Unit CAD Blueprints Archive Modal */}
      {showGallery && (
        <div className="gallery-backdrop" onClick={() => setShowGallery(false)}>
          <section
            className="gallery-panel"
            aria-label="深铁熙府 A 地块规划、实景与架空层CAD资料库"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="inspector-header">
              <div>
                <h2 className="inspector-title">深铁熙府 A 地块 · 规划图、实拍与最新架空层 CAD 资料库</h2>
                <p className="inspector-subtitle">
                  已归档至 references/shentie-xifu-plot-a（含 1–8 单元最新架空层详图，原棋牌室已全部变更为会客厅）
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
                <figure
                  key={idx}
                  className="gallery-card gallery-card-clickable"
                  onClick={() => setLightboxDoc(item)}
                >
                  <img src={item.src} alt={item.title} loading="lazy" className="gallery-img" />
                  <figcaption className="gallery-caption">
                    <strong>{item.title}</strong>
                    <p>{item.note}</p>
                  </figcaption>
                </figure>
              ))}
            </div>

            <h3 className="section-subhead" style={{ marginTop: '18px' }}>
              《深铁熙府售房说明书》1–8 单元官方标准层 CAD 平面图（点击放大查阅）
            </h3>
            <div className="cad-unit-strip">
              {TOWER_UNITS.map((tw) => (
                <button
                  key={`std-${tw.id}`}
                  type="button"
                  className="cad-unit-card"
                  onClick={() =>
                    setLightboxDoc({
                      src: tw.standardFloorBlueprintImg,
                      title: `${tw.name} · 官方标准层 CAD 平面图`,
                      note: `${tw.towerShapeLabel}（总套数 ${tw.totalHouseholds} 套${
                        tw.refugeFloor ? ` · ${tw.refugeFloor}F为避难层` : ' · 无避难层'
                      }）。`,
                    })
                  }
                >
                  <span className="cad-unit-title">
                    {tw.name} · {tw.towerShape === 'h-wing' ? '工字双翼' : '十字四翼风车'} ({tw.totalHouseholds}套)
                  </span>
                  <span className="cad-unit-tags">
                    {(['01', '02', '03', '05', '06'] as ApartmentCode[])
                      .map((c) => `${c}:${tw.apartments[c].planType}(${Math.round(tw.apartments[c].grossAreaSqm)}㎡)`)
                      .join(' · ')}
                  </span>
                </button>
              ))}
            </div>

            <h3 className="section-subhead" style={{ marginTop: '18px' }}>
              分单元 1F 架空层高清 CAD 平面详图（点击放大查阅）
            </h3>
            <div className="cad-unit-strip">
              {TOWER_UNITS.map((tw) => (
                <button
                  key={tw.id}
                  type="button"
                  className="cad-unit-card"
                  onClick={() =>
                    setLightboxDoc({
                      src: tw.pilotisBlueprintImg,
                      title: `${tw.name}（${tw.cadCode}）首层架空层 CAD 平面图`,
                      note: `${tw.pilotisTheme}（注：原图纸中所有“棋牌室/棋牌区”均已按最新变更升级为“会客厅”）。`,
                    })
                  }
                >
                  <span className="cad-unit-title">{tw.name} ({tw.cadCode})</span>
                  <span className="cad-unit-tags">{tw.pilotisSummaryTags.join(' · ')}</span>
                </button>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* User Real-Scene Photo Upload & Backend Archive Modal */}
      <PhotoUploadModal
        open={showUploadModal}
        defaultLocationHint={
          selectedTower && unitSelection
            ? `${selectedTower.name} ${unitSelection.floor}层 ${unitSelection.apartmentCode}户`
            : selectedFacility
            ? selectedFacility.name
            : ''
        }
        onClose={() => setShowUploadModal(false)}
        onOpenLightbox={(doc) => setLightboxDoc(doc)}
        onCountChange={(c) => setUploadedPhotoCount(c)}
      />

      {/* WeChat Official Account Enlarged QR Scan Modal */}
      {showWechatQr && (
        <div className="gallery-backdrop" onClick={() => setShowWechatQr(false)}>
          <section
            className="wechat-qr-modal"
            aria-label="微信扫码关注公众号"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="wechat-qr-header">
              <div className="wechat-qr-title-wrap">
                <QrCode size={17} strokeWidth={1.9} />
                <h2 className="inspector-title">关注社区公众号</h2>
              </div>
              <button
                type="button"
                className="icon-close-btn"
                aria-label="关闭公众号二维码弹窗"
                onClick={() => setShowWechatQr(false)}
              >
                <X size={16} />
              </button>
            </div>

            <div className="wechat-qr-frame">
              <img
                src="/references/shentie-xifu-plot-a/wechat-official-account-qr.jpg"
                alt="深铁熙府及片区公众号二维码"
                className="wechat-qr-large-img"
              />
            </div>

            <p className="wechat-qr-desc">
              使用微信扫一扫（手机端可长按识别二维码），持续获取深铁熙府实景进度、周边配套动态与三维模型更新
            </p>
          </section>
        </div>
      )}

      {/* High-Res Blueprint / Photo Lightbox */}
      {lightboxDoc && (
        <div className="gallery-backdrop" onClick={() => setLightboxDoc(null)}>
          <section
            className="lightbox-panel"
            aria-label={lightboxDoc.title}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="inspector-header">
              <div>
                <h2 className="inspector-title">{lightboxDoc.title}</h2>
                <p className="inspector-subtitle">{lightboxDoc.note}</p>
              </div>
              <button
                type="button"
                className="icon-close-btn"
                aria-label="关闭大图预览"
                onClick={() => setLightboxDoc(null)}
              >
                <X size={16} />
              </button>
            </div>
            <div className="lightbox-img-box">
              <img src={lightboxDoc.src} alt={lightboxDoc.title} className="lightbox-img" />
            </div>
          </section>
        </div>
      )}
    </div>
  );
};

export default App;
