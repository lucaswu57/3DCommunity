export type ApartmentCode = '01' | '02' | '03' | '04' | '05' | '06' | '07' | '08';

export type OfficialFloorplanCode =
  | 'A'
  | 'B'
  | 'C'
  | 'D'
  | 'E'
  | 'F'
  | 'G-1'
  | 'G-2'
  | 'H-1'
  | 'H-2'
  | 'I-1'
  | 'I-2'
  | 'J-1'
  | 'J-2'
  | 'K';

export type TowerShapeType = 'h-wing' | 'pinwheel-45' | 'pinwheel-8';

export interface WingVolumeSpec {
  /** Center [localX, localZ] of this apartment's 3D structural volume in meters */
  pos: [number, number];
  /** [widthX, depthZ] of this apartment's 3D volume in meters */
  size: [number, number];
  /** Center [localX, localZ] of the cantilevered living-room glass balcony */
  balconyOffset: [number, number];
  /** [widthX, depthZ] of the living-room balcony */
  balconySize: [number, number];
  /** Cantilevered bedroom bay windows (凸窗) & VRV AC louver platforms from official CAD */
  bayWindows: {
    offset: [number, number];
    size: [number, number];
    isVrv?: boolean;
  }[];
}

export interface ApartmentSpec {
  code: ApartmentCode;
  planType: OfficialFloorplanCode;
  areaSqm: 70 | 90;
  /** Exact official gross floor area (建筑面积 m²) from 《深铁熙府售房说明书》 */
  grossAreaSqm: number;
  /** Exact official interior usable area (套内面积 m²) from 《深铁熙府售房说明书》 */
  usableAreaSqm: number;
  /** Official efficiency rate (使用率) */
  efficiencyRate: string;
  /** Floor range string, e.g. '02-15、17-34层' */
  floorDistribution: string;
  roomsLabel: string;
  accessible?: boolean;
  orientation: string;
  azimuthDeg: number;
  wingSide: 'west' | 'east' | 'north' | 'south';
  localOffset: [number, number];
  localViewNormal: [number, number];
  wingBlock: WingVolumeSpec;
  colorTag: string;
  blueprintImg: string;
  highlights: string[];
  specialNotice: string;
  landscapeView: string;
  estTotalPriceWan: string;
}

export type PilotisZoneType =
  | 'lounge'      // 休闲会客厅 / 会客厅（含原棋牌室升级）
  | 'kids'        // 儿童游乐天地 / 儿童活动区
  | 'floral'      // 插花区（花房）
  | 'fitness'     // 综合健身区 / 专属健身区 + 瑜伽室
  | 'school430'   // 四点半学堂
  | 'study'       // 青年自习区
  | 'billiards'   // 台球区
  | 'pingpong'    // 乒乓球区
  | 'open'        // 开放式休闲区
  | 'service';    // 信报箱 / 快递柜 / 外卖柜 / 新增大堂

export interface PilotisZoneSpec {
  id: string;
  name: string;
  zoneType: PilotisZoneType;
  color: string;
  localPos: [number, number];
  size: [number, number];
  upgradedFromChess?: boolean;
  details: string;
}

export interface TowerUnitSpec {
  id: string;
  unitNumber: number; // 1..8
  cadCode: string; // 1A..1H
  name: string;
  shortLabel: string;
  towerShape: TowerShapeType;
  towerShapeLabel: string;
  totalFloors: number; // 34 for 1,2; 32 for 3; 35 for 4..8
  /** Refuge floor (避难层): 16 for Units 1-2, null for Unit 3, 17 for Units 4-8 */
  refugeFloor: number | null;
  totalHouseholds: number;
  envelopeDims: [number, number]; // Overall CAD [width, depth] in meters
  coreSpec: {
    pos: [number, number];
    size: [number, number];
    rotY: number;
  };
  pilotisHeight: number;
  floorHeight: number;
  position: [number, number];
  rotationY: number;
  compassFacing: string;
  lobbySide: 'north' | 'south' | 'east';
  standardFloorBlueprintImg: string;
  pilotisTheme: string;
  pilotisSummaryTags: string[];
  pilotisFacilities: string[];
  pilotisZones: PilotisZoneSpec[];
  pilotisBlueprintImg: string;
  propertyNote?: string;
  sunlightScore: string;
  noiseNote: string;
  viewSummary: string;
  apartments: Record<ApartmentCode, ApartmentSpec>;
}

export interface FacilityPOI {
  id: string;
  name: string;
  category: 'tod' | 'landscape' | 'education' | 'civic' | 'surroundings';
  categoryLabel: string;
  position: [number, number, number];
  cameraOffset: [number, number, number];
  summary: string;
  metrics: { label: string; value: string }[];
  details: string[];
}

export const PODIUM_ELEVATION = 5.2;

export const PARCEL_POLYGON: [number, number][] = [
  [-168.0, -15.6],
  [-142.4, -46.0],
  [-115.2, -62.4],
  [-86.4, -79.2],
  [-59.6, -94.4],
  [-30.0, -111.6],
  [-10.4, -122.4],
  [9.2, -133.6],
  [36.0, -148.8],
  [67.2, -158.0],
  [93.6, -146.0],
  [121.2, -132.4],
  [144.8, -105.6],
  [111.2, -68.4],
  [104.0, -36.8],
  [110.4, -18.4],
  [119.6, 0.8],
  [130.4, 26.0],
  [141.2, 52.8],
  [133.2, 82.4],
  [106.0, 95.6],
  [76.0, 99.6],
  [50.8, 103.2],
  [5.6, 108.8],
  [-35.6, 114.0],
  [-63.6, 120.0],
  [-94.8, 123.6],
  [-119.2, 108.0],
  [-129.6, 81.2],
  [-141.2, 52.8],
  [-150.4, 28.4],
  [-160.4, 2.4],
];

// Official Color Palette from 《深铁熙府售房说明书》 Page 07-08 Master Legend!
export const OFFICIAL_PLAN_COLORS: Record<OfficialFloorplanCode, string> = {
  A: '#dfb85c',      // 暖金黄 (90㎡ 三房两厅一卫)
  B: '#9e3e7a',      // 紫罗兰 (70㎡ 两房两厅一卫)
  C: '#d69054',      // 琥珀橙 (90㎡ 三房两厅一卫)
  D: '#4cb6cc',      // 青蓝 (70㎡ 两房两厅一卫)
  E: '#9e5d47',      // 赭石棕 (90㎡ 三房两厅一卫 · 8单元06专属)
  F: '#df7261',      // 珊瑚橘 (70㎡ 两房两厅一卫 · 8单元02/07专属)
  'G-1': '#7f7a70',  // 暖灰褐 (90㎡ 三房两厅一卫 · 1-2单元01/08)
  'G-2': '#7f7a70',  // 暖灰褐 (90㎡ 三房两厅一卫 · 3单元01/08)
  'H-1': '#ba3236',  // 朱砂红 (70㎡ 两房两厅一卫 · 1-2单元02/07)
  'H-2': '#ba3236',  // 朱砂红 (70㎡ 两房两厅一卫 · 3单元02/07)
  'I-1': '#5c6985',  // 钢蓝灰 (70㎡ 两房两厅一卫 · 2单元03/06)
  'I-2': '#5c6985',  // 钢蓝灰 (70㎡ 两房两厅一卫 · 3单元03/06)
  'J-1': '#2d387a',  // 宝石蓝 (70㎡ 两房两厅一卫 · 1-2单元04/05)
  'J-2': '#2d387a',  // 宝石蓝 (70㎡ 两房两厅一卫 · 3单元04/05)
  K: '#4f8f82',      // 翡翠青 (70㎡ 无障碍两房两厅一卫 · 1单元03/06共64套)
};

export const PLAN_BLUEPRINT_IMG: Record<OfficialFloorplanCode, string> = {
  A: '/references/shentie-xifu-plot-a/sales-manual/type-A.jpg',
  B: '/references/shentie-xifu-plot-a/sales-manual/type-B.jpg',
  C: '/references/shentie-xifu-plot-a/sales-manual/type-C.jpg',
  D: '/references/shentie-xifu-plot-a/sales-manual/type-D.jpg',
  E: '/references/shentie-xifu-plot-a/sales-manual/type-E.jpg',
  F: '/references/shentie-xifu-plot-a/sales-manual/type-F.jpg',
  'G-1': '/references/shentie-xifu-plot-a/sales-manual/type-G.jpg',
  'G-2': '/references/shentie-xifu-plot-a/sales-manual/type-G.jpg',
  'H-1': '/references/shentie-xifu-plot-a/sales-manual/type-H.jpg',
  'H-2': '/references/shentie-xifu-plot-a/sales-manual/type-H.jpg',
  'I-1': '/references/shentie-xifu-plot-a/sales-manual/type-I.jpg',
  'I-2': '/references/shentie-xifu-plot-a/sales-manual/type-I.jpg',
  'J-1': '/references/shentie-xifu-plot-a/sales-manual/type-J.jpg',
  'J-2': '/references/shentie-xifu-plot-a/sales-manual/type-J.jpg',
  K: '/references/shentie-xifu-plot-a/sales-manual/type-K.jpg',
};

// ============================================================================
// 1:1 CAD 3D Wing Volumes, Cantilevered Balconies & Bay Windows per Tower Type
// (Strictly non-overlapping boxes with 10cm clean architectural seams!)
// ============================================================================

// Type I: 1栋 1、2、3 单元 — 工字形对称双翼楼型 (CAD 27.30m × 28.25m)
const H_WING_GEOM: Record<
  ApartmentCode,
  { wingSide: ApartmentSpec['wingSide']; viewNormal: [number, number]; block: WingVolumeSpec }
> = {
  '01': {
    wingSide: 'north',
    viewNormal: [0, -1],
    block: {
      pos: [-8.0, -9.2],
      size: [10.8, 9.2],
      balconyOffset: [-4.2, -14.15],
      balconySize: [3.2, 0.85],
      bayWindows: [
        { offset: [-13.68, -7.2], size: [0.58, 4.6] }, // 卧室1/2 西向飘窗
        { offset: [-11.6, -14.08], size: [2.4, 0.56] }, // 卧室3 北向凸窗
      ],
    },
  },
  '02': {
    wingSide: 'west',
    viewNormal: [-1, 0],
    block: {
      pos: [-9.0, -0.05],
      size: [9.1, 6.85],
      balconyOffset: [-13.95, 1.5],
      balconySize: [0.85, 3.1],
      bayWindows: [
        { offset: [-13.85, -1.6], size: [0.62, 2.7], isVrv: true }, // 主卧凸窗 + VRV机位
      ],
    },
  },
  '03': {
    wingSide: 'south',
    viewNormal: [0, 1],
    block: {
      pos: [-10.55, 8.8],
      size: [6.0, 10.6],
      balconyOffset: [-9.1, 14.48],
      balconySize: [3.0, 0.88],
      bayWindows: [
        { offset: [-12.0, 14.38], size: [2.4, 0.56] }, // 主卧南向凸窗
        { offset: [-13.82, 5.2], size: [0.55, 2.2], isVrv: true }, // 厨房外VRV机位
      ],
    },
  },
  '04': {
    wingSide: 'south',
    viewNormal: [0, 1],
    block: {
      pos: [-4.45, 9.5],
      size: [6.0, 9.2],
      balconyOffset: [-5.9, 14.48],
      balconySize: [3.0, 0.86],
      bayWindows: [
        { offset: [-2.85, 14.38], size: [2.6, 0.58], isVrv: true }, // 主卧南向凸窗+VRV
      ],
    },
  },
  '05': {
    wingSide: 'south',
    viewNormal: [0, 1],
    block: {
      pos: [4.45, 9.5],
      size: [6.0, 9.2],
      balconyOffset: [5.9, 14.48],
      balconySize: [3.0, 0.86],
      bayWindows: [
        { offset: [2.85, 14.38], size: [2.6, 0.58], isVrv: true },
      ],
    },
  },
  '06': {
    wingSide: 'south',
    viewNormal: [0, 1],
    block: {
      pos: [10.55, 8.8],
      size: [6.0, 10.6],
      balconyOffset: [9.1, 14.48],
      balconySize: [3.0, 0.88],
      bayWindows: [
        { offset: [12.0, 14.38], size: [2.4, 0.56] },
        { offset: [13.82, 5.2], size: [0.55, 2.2], isVrv: true },
      ],
    },
  },
  '07': {
    wingSide: 'east',
    viewNormal: [1, 0],
    block: {
      pos: [9.0, -0.05],
      size: [9.1, 6.85],
      balconyOffset: [13.95, 1.5],
      balconySize: [0.85, 3.1],
      bayWindows: [
        { offset: [13.85, -1.6], size: [0.62, 2.7], isVrv: true },
      ],
    },
  },
  '08': {
    wingSide: 'north',
    viewNormal: [0, -1],
    block: {
      pos: [8.0, -9.2],
      size: [10.8, 9.2],
      balconyOffset: [4.2, -14.15],
      balconySize: [3.2, 0.85],
      bayWindows: [
        { offset: [13.68, -7.2], size: [0.58, 4.6] },
        { offset: [11.6, -14.08], size: [2.4, 0.56] },
      ],
    },
  },
};

// Type II: 1栋 4、5、6、7 单元 — 45°斜向核心筒 · 十字四翼风车楼型 (CAD 38.68m × 38.68m)
function getPinwheel45Geom(
  isUnit7: boolean
): Record<
  ApartmentCode,
  { wingSide: ApartmentSpec['wingSide']; viewNormal: [number, number]; block: WingVolumeSpec }
> {
  return {
    '01': {
      wingSide: 'west',
      viewNormal: [0, 1],
      block: {
        pos: [-14.65, 1.1],
        size: [9.1, 10.2],
        balconyOffset: [-14.5, 6.6],
        balconySize: [3.1, 0.88],
        bayWindows: [
          { offset: [-19.48, 2.8], size: [0.58, 3.8] }, // 主卧端头转角飘窗
          { offset: [-11.5, -4.28], size: [2.3, 0.56], isVrv: true }, // 卧室3北侧VRV凸窗
        ],
      },
    },
    '02': {
      wingSide: 'west',
      viewNormal: [0, 1],
      block: {
        pos: [-6.4, 4.4],
        size: [7.1, 7.8],
        balconyOffset: [-6.4, 8.7],
        balconySize: [3.1, 0.85],
        bayWindows: [
          { offset: [-8.6, 8.58], size: [2.3, 0.55] }, // 卧室1南向凸窗
        ],
      },
    },
    '03': {
      wingSide: 'south',
      viewNormal: [0, 1],
      block: {
        pos: [-4.15, 13.7],
        size: [8.2, 10.6],
        balconyOffset: [-1.65, 19.4],
        balconySize: [3.1, 0.88],
        bayWindows: [
          { offset: [-8.52, 16.0], size: [0.58, 4.2] }, // 卧室2西向大飘窗
          { offset: [-5.8, 19.28], size: [2.6, 0.56], isVrv: true }, // 南向凸窗
        ],
      },
    },
    '04': {
      wingSide: 'south',
      viewNormal: [0, 1],
      block: {
        pos: [4.15, 13.7],
        size: [8.2, 10.6],
        balconyOffset: [1.65, 19.4],
        balconySize: [3.1, 0.88],
        bayWindows: [
          { offset: [8.52, 16.0], size: [0.58, 4.2] }, // 卧室2东向大飘窗
          { offset: [5.8, 19.28], size: [2.6, 0.56], isVrv: true },
        ],
      },
    },
    '05': isUnit7
      ? {
          // 7单元 05户为 D户型 (9.6m × 6.8m 两房)
          wingSide: 'east',
          viewNormal: [1, 0],
          block: {
            pos: [13.15, 3.48],
            size: [9.5, 6.8],
            balconyOffset: [18.3, 4.9],
            balconySize: [0.88, 3.1],
            bayWindows: [
              { offset: [15.4, 7.15], size: [3.4, 0.56], isVrv: true },
            ],
          },
        }
      : {
          // 4/5/6单元 05户为 C户型 (10.6m × 8.2m 三房)
          wingSide: 'east',
          viewNormal: [1, 0],
          block: {
            pos: [13.7, 4.15],
            size: [10.6, 8.2],
            balconyOffset: [19.4, 1.65],
            balconySize: [0.88, 3.1],
            bayWindows: [
              { offset: [16.0, 8.52], size: [4.2, 0.58] },
              { offset: [19.28, 5.8], size: [0.56, 2.6], isVrv: true },
            ],
          },
        },
    '06': isUnit7
      ? {
          // 7单元 06户为 D户型 (9.6m × 6.8m 两房)
          wingSide: 'east',
          viewNormal: [1, 0],
          block: {
            pos: [13.15, -3.48],
            size: [9.5, 6.8],
            balconyOffset: [18.3, -4.9],
            balconySize: [0.88, 3.1],
            bayWindows: [
              { offset: [15.4, -7.15], size: [3.4, 0.56], isVrv: true },
            ],
          },
        }
      : {
          // 4/5/6单元 06户为 C户型 (10.6m × 8.2m 三房)
          wingSide: 'east',
          viewNormal: [1, 0],
          block: {
            pos: [13.7, -4.15],
            size: [10.6, 8.2],
            balconyOffset: [19.4, -1.65],
            balconySize: [0.88, 3.1],
            bayWindows: [
              { offset: [16.0, -8.52], size: [4.2, 0.58] },
              { offset: [19.28, -5.8], size: [0.56, 2.6], isVrv: true },
            ],
          },
        },
    '07': {
      wingSide: 'north',
      viewNormal: [1, 0],
      block: {
        pos: [4.4, -6.4],
        size: [7.8, 7.1],
        balconyOffset: [8.7, -6.4],
        balconySize: [0.85, 3.1],
        bayWindows: [
          { offset: [8.58, -8.6], size: [0.55, 2.3] },
        ],
      },
    },
    '08': {
      wingSide: 'north',
      viewNormal: [1, 0],
      block: {
        pos: [1.1, -14.65],
        size: [10.2, 9.1],
        balconyOffset: [6.6, -14.5],
        balconySize: [0.88, 3.1],
        bayWindows: [
          { offset: [2.8, -19.48], size: [3.8, 0.58] },
          { offset: [-4.28, -11.5], size: [0.56, 2.3], isVrv: true },
        ],
      },
    },
  };
}

// Type III: 1栋 8 单元 — 正交核心筒 · 错位四翼风车楼型 (CAD 38.40m × 34.70m)
const PINWHEEL_8_GEOM: Record<
  ApartmentCode,
  { wingSide: ApartmentSpec['wingSide']; viewNormal: [number, number]; block: WingVolumeSpec }
> = {
  '01': {
    wingSide: 'north',
    viewNormal: [-1, 0],
    block: {
      pos: [-0.55, -13.25],
      size: [9.1, 8.1],
      balconyOffset: [-5.5, -13.1],
      balconySize: [0.88, 3.1],
      bayWindows: [
        { offset: [-1.4, -17.58], size: [3.8, 0.58] },
        { offset: [4.28, -11.6], size: [0.56, 2.3], isVrv: true },
      ],
    },
  },
  '02': {
    wingSide: 'north',
    viewNormal: [-1, 0],
    block: {
      pos: [-4.9, -4.65],
      size: [7.0, 8.9],
      balconyOffset: [-8.8, -4.8],
      balconySize: [0.85, 3.1],
      bayWindows: [
        { offset: [-8.68, -7.8], size: [0.56, 2.5], isVrv: true },
      ],
    },
  },
  '03': {
    wingSide: 'west',
    viewNormal: [-1, 0],
    block: {
      pos: [-14.4, -3.45],
      size: [9.6, 6.75],
      balconyOffset: [-19.6, -4.7],
      balconySize: [0.88, 3.1],
      bayWindows: [
        { offset: [-16.2, -7.1], size: [3.4, 0.56], isVrv: true },
      ],
    },
  },
  '04': {
    wingSide: 'west',
    viewNormal: [-1, 0],
    block: {
      pos: [-14.4, 3.45],
      size: [9.6, 6.75],
      balconyOffset: [-19.6, 4.7],
      balconySize: [0.88, 3.1],
      bayWindows: [
        { offset: [-16.2, 7.1], size: [3.4, 0.56], isVrv: true },
      ],
    },
  },
  '05': {
    wingSide: 'south',
    viewNormal: [0, 1],
    block: {
      pos: [-3.45, 12.5],
      size: [6.75, 9.6],
      balconyOffset: [-4.7, 17.7],
      balconySize: [3.1, 0.88],
      bayWindows: [
        { offset: [-7.1, 14.3], size: [0.56, 3.4], isVrv: true },
      ],
    },
  },
  '06': {
    wingSide: 'south',
    viewNormal: [0, 1],
    block: {
      pos: [4.45, 12.6],
      size: [8.75, 9.4],
      balconyOffset: [1.9, 17.7],
      balconySize: [3.1, 0.88],
      bayWindows: [
        { offset: [9.1, 14.8], size: [0.58, 3.8] }, // 卧室2转角大飘窗
        { offset: [6.8, 17.58], size: [2.7, 0.56] }, // 卧室1南向凸窗
      ],
    },
  },
  '07': {
    wingSide: 'east',
    viewNormal: [0, 1],
    block: {
      pos: [7.7, 4.0],
      size: [7.0, 7.6],
      balconyOffset: [7.8, 8.2],
      balconySize: [3.1, 0.85],
      bayWindows: [
        { offset: [10.2, 8.08], size: [2.4, 0.55] },
      ],
    },
  },
  '08': {
    wingSide: 'east',
    viewNormal: [0, 1],
    block: {
      pos: [15.25, -0.55],
      size: [7.9, 9.1],
      balconyOffset: [15.1, 4.4],
      balconySize: [3.1, 0.88],
      bayWindows: [
        { offset: [19.48, 1.2], size: [0.58, 3.8] },
        { offset: [13.5, -5.38], size: [2.4, 0.56], isVrv: true },
      ],
    },
  },
};

// Official Exact CAD Area & Plan Type Matrix per Unit (100% from 《深铁熙府售房说明书》!)
interface RawUnitAptRow {
  planType: OfficialFloorplanCode;
  gross: number;
  usable: number;
  eff: string;
}

const UNIT_APT_TABLES: Record<number, Record<ApartmentCode, RawUnitAptRow>> = {
  1: {
    '01': { planType: 'G-1', gross: 89.51, usable: 64.77, eff: '约72.4%' },
    '02': { planType: 'H-1', gross: 70.05, usable: 50.69, eff: '约72.4%' },
    '03': { planType: 'K', gross: 69.87, usable: 50.56, eff: '约72.4%' },
    '04': { planType: 'J-1', gross: 69.96, usable: 50.62, eff: '约72.4%' },
    '05': { planType: 'J-1', gross: 69.97, usable: 50.63, eff: '约72.4%' },
    '06': { planType: 'K', gross: 69.87, usable: 50.56, eff: '约72.4%' },
    '07': { planType: 'H-1', gross: 70.05, usable: 50.69, eff: '约72.4%' },
    '08': { planType: 'G-1', gross: 89.51, usable: 64.77, eff: '约72.4%' },
  },
  2: {
    '01': { planType: 'G-1', gross: 89.34, usable: 64.77, eff: '约72.5%' },
    '02': { planType: 'H-1', gross: 69.91, usable: 50.69, eff: '约72.5%' },
    '03': { planType: 'I-1', gross: 69.97, usable: 50.73, eff: '约72.5%' },
    '04': { planType: 'J-1', gross: 69.79, usable: 50.61, eff: '约72.5%' },
    '05': { planType: 'J-1', gross: 69.80, usable: 50.61, eff: '约72.5%' },
    '06': { planType: 'I-1', gross: 69.96, usable: 50.73, eff: '约72.5%' },
    '07': { planType: 'H-1', gross: 69.91, usable: 50.69, eff: '约72.5%' },
    '08': { planType: 'G-1', gross: 89.34, usable: 64.77, eff: '约72.5%' },
  },
  3: {
    '01': { planType: 'G-2', gross: 89.04, usable: 65.15, eff: '约73.2%' },
    '02': { planType: 'H-2', gross: 69.49, usable: 50.84, eff: '约73.2%' },
    '03': { planType: 'I-2', gross: 69.95, usable: 51.17, eff: '约73.2%' },
    '04': { planType: 'J-2', gross: 69.17, usable: 50.61, eff: '约73.2%' },
    '05': { planType: 'J-2', gross: 69.18, usable: 50.61, eff: '约73.2%' },
    '06': { planType: 'I-2', gross: 69.94, usable: 51.17, eff: '约73.2%' },
    '07': { planType: 'H-2', gross: 69.50, usable: 50.85, eff: '约73.2%' },
    '08': { planType: 'G-2', gross: 89.04, usable: 65.15, eff: '约73.2%' },
  },
  4: {
    '01': { planType: 'A', gross: 88.84, usable: 65.21, eff: '约73.4%' },
    '02': { planType: 'B', gross: 69.06, usable: 50.69, eff: '约73.4%' },
    '03': { planType: 'C', gross: 88.86, usable: 65.22, eff: '约73.4%' },
    '04': { planType: 'C', gross: 88.88, usable: 65.24, eff: '约73.4%' },
    '05': { planType: 'C', gross: 88.86, usable: 65.22, eff: '约73.4%' },
    '06': { planType: 'C', gross: 88.88, usable: 65.24, eff: '约73.4%' },
    '07': { planType: 'B', gross: 69.06, usable: 50.69, eff: '约73.4%' },
    '08': { planType: 'A', gross: 88.84, usable: 65.21, eff: '约73.4%' },
  },
  5: {
    '01': { planType: 'A', gross: 88.78, usable: 65.21, eff: '约73.5%' },
    '02': { planType: 'B', gross: 69.02, usable: 50.69, eff: '约73.4%' },
    '03': { planType: 'C', gross: 88.80, usable: 65.22, eff: '约73.4%' },
    '04': { planType: 'C', gross: 88.83, usable: 65.24, eff: '约73.4%' },
    '05': { planType: 'C', gross: 88.80, usable: 65.22, eff: '约73.4%' },
    '06': { planType: 'C', gross: 88.83, usable: 65.24, eff: '约73.4%' },
    '07': { planType: 'B', gross: 69.02, usable: 50.69, eff: '约73.4%' },
    '08': { planType: 'A', gross: 88.78, usable: 65.21, eff: '约73.5%' },
  },
  6: {
    '01': { planType: 'A', gross: 88.93, usable: 65.21, eff: '约73.3%' },
    '02': { planType: 'B', gross: 69.13, usable: 50.69, eff: '约73.3%' },
    '03': { planType: 'C', gross: 88.95, usable: 65.22, eff: '约73.3%' },
    '04': { planType: 'C', gross: 88.98, usable: 65.24, eff: '约73.3%' },
    '05': { planType: 'C', gross: 88.95, usable: 65.22, eff: '约73.3%' },
    '06': { planType: 'C', gross: 88.98, usable: 65.24, eff: '约73.3%' },
    '07': { planType: 'B', gross: 69.13, usable: 50.69, eff: '约73.3%' },
    '08': { planType: 'A', gross: 88.93, usable: 65.21, eff: '约73.3%' },
  },
  7: {
    '01': { planType: 'A', gross: 89.60, usable: 65.21, eff: '约72.8%' },
    '02': { planType: 'B', gross: 69.65, usable: 50.69, eff: '约72.8%' },
    '03': { planType: 'C', gross: 89.62, usable: 65.22, eff: '约72.8%' },
    '04': { planType: 'C', gross: 89.65, usable: 65.24, eff: '约72.8%' },
    '05': { planType: 'D', gross: 69.83, usable: 50.81, eff: '约72.8%' },
    '06': { planType: 'D', gross: 69.82, usable: 50.81, eff: '约72.8%' },
    '07': { planType: 'B', gross: 69.65, usable: 50.69, eff: '约72.8%' },
    '08': { planType: 'A', gross: 89.60, usable: 65.21, eff: '约72.8%' },
  },
  8: {
    '01': { planType: 'A', gross: 89.87, usable: 65.21, eff: '约72.6%' },
    '02': { planType: 'F', gross: 69.70, usable: 50.57, eff: '约72.6%' },
    '03': { planType: 'D', gross: 70.03, usable: 50.81, eff: '约72.6%' },
    '04': { planType: 'D', gross: 70.04, usable: 50.81, eff: '约72.6%' },
    '05': { planType: 'D', gross: 70.03, usable: 50.81, eff: '约72.6%' },
    '06': { planType: 'E', gross: 89.47, usable: 64.91, eff: '约72.5%' },
    '07': { planType: 'F', gross: 69.70, usable: 50.57, eff: '约72.6%' },
    '08': { planType: 'A', gross: 89.87, usable: 65.20, eff: '约72.5%' },
  },
};

function compassFromNormal(nx: number, nz: number, rotY: number): { deg: number; label: string } {
  const cos = Math.cos(rotY);
  const sin = Math.sin(rotY);
  const wx = nx * cos + nz * sin;
  const wz = -nx * sin + nz * cos;
  let deg = (Math.atan2(wx, -wz) * 180) / Math.PI;
  if (deg < 0) deg += 360;
  const dirs = [
    '正北',
    '东北偏北',
    '东北',
    '东北偏东',
    '正东',
    '东南偏东',
    '东南',
    '东南偏南',
    '正南',
    '西南偏南',
    '西南',
    '西南偏西',
    '正西',
    '西北偏西',
    '西北',
    '西北偏北',
  ];
  const idx = Math.round(deg / 22.5) % 16;
  return { deg: Math.round(deg), label: dirs[idx] };
}

function getPlanHighlights(planType: OfficialFloorplanCode): string[] {
  switch (planType) {
    case 'A':
      return [
        '约 10.20m × 9.15m 阔绰三开间朝向：主卧(2.9×4.35m) + 客厅阳台(3.1m宽) + 次卧三面采光',
        '约 4.6m 纵深餐客一体竖厅直通 3.1m×1.4m 观景阳台，U 型明厨(3.1×1.55m)动线流畅',
        '动静分区清晰：三间卧室集中布置，配备干湿分离明卫与独立多联机 VRV 室外机平台',
      ];
    case 'B':
      return [
        '约 8.70m 大面宽三开间全明两房：主卧(2.8×4.35m)、客厅阳台(3.1m)与次卧(2.8×3.15m)同向采光',
        '转角明厨(1.9m)紧邻餐厅，零过道面积浪费，套内使用率高达约 73.4%',
        '干湿分离卫生间居中服务双卧，是 4–7 单元稀缺的低总价南/东向两房',
      ];
    case 'C':
      return [
        '深铁熙府主力王牌三房（约 8.40m × 10.65m）：约 3.1m 开间 × 6.15m 餐客一体通厅直连宽景阳台',
        '主卧(3.0×4.75m)带大尺度转角凸窗，与卧室3(2.3×3.05m)、卧室1(2.7×2.8m)呈品字形高效排布',
        'U 型厨房(2.4×2.35m)外接独立 VRV 机位平台，干湿分离明卫，视野与通风俱佳',
      ];
    case 'D':
      return [
        '约 9.60m × 6.80m 横向宽景两房：双卧(4.0×2.9m 大主卧 + 2.2×2.8m 次卧)与明卫全明采光',
        '约 4.1m 阔绰客餐厅衔接 1.5m×3.1m 宽景阳台，L 型明厨(2.4×1.8m)预留冰箱位',
        '多联机 VRV 室外机位巧妙隐藏于卧室凸窗/设备平台外侧，室内空间方正实用',
      ];
    case 'E':
      return [
        '1栋8单元 06户专属稀缺端头三房（89.47㎡，套内64.91㎡）：三面采光兼揽中心水院与南向海景',
        '约 3.1m 竖厅直通南向看海阳台，L 型厨房(2.5×2.4m)与餐厅紧密联动',
        '双南向卧室（卧室1 2.7×2.6m + 转角大主卧 3.0×3.9m）搭配静谧书房(卧室3 2.7×2.6m)',
      ];
    case 'F':
      return [
        '1栋8单元 02/07户专属方正两房（69.70㎡）：约 4.35m×3.0m 大横厅连接 3.1m 宽景阳台',
        '4.35m×2.8m 阔绰主卧 + 2.35m×2.8m 次卧分列客厅两侧，互不干扰私密性强',
        '独立明厨(2.2×1.75m)与干湿分离卫浴紧凑有序，空间感媲美更大面积段',
      ];
    case 'G-1':
    case 'G-2':
      return [
        '1–3单元稀缺端头三房（89.04–89.51㎡）：直面社区百米中央阳光草坪与水院核心视野',
        '约 3.18m 开间客餐厅衔接 3.18m×1.6m 观景阳台，U 型大厨房(3.18×1.65m)操作台充裕',
        '三卧尺度均衡（主卧 4.25×3.0m、次卧 4.25×2.9m、书房 2.8×2.75m），干湿分离明卫',
      ];
    case 'H-1':
    case 'H-2':
      return [
        '1–3单元东西翼端头通透两房（69.49–70.05㎡）：约 9.23m × 6.90m 舒展格局',
        '约 3.05m 客厅直通 1.8m×3.1m 观景大阳台，主卧(3.0×3.0m)与次卧(2.15×2.9m)双明采光',
        '独立明厨与干湿分离卫生间分区明确，2单元看中心花园、3单元正看学校绿茵场',
      ];
    case 'I-1':
    case 'I-2':
      return [
        '2–3单元南向端头看海两房（69.94–69.97㎡）：主卧(2.95×3.95m)与客厅阳台双开间朝南偏东',
        '约 3.05m 纵深客餐厅直连 3.05m×1.8m 南向宽景阳台，中高区无遮挡远眺赤湾港海景',
        '入户玄关衔接 U 型明厨(2.3×1.5m)，干湿分离卫生间紧邻双卧，动线丝滑',
      ];
    case 'J-1':
    case 'J-2':
      return [
        '1–3单元正南偏东主力两房（69.17–69.97㎡）：客厅阳台(3.05m)与主卧(3.05×3.6m)双南向满窗日照',
        '次卧(3.05×2.2m)方正明亮，L 型厨房(3.25×1.7m)宽敞好用，零走道浪费',
        '冬至日满窗日照超 6 小时，中高区直享左炮台东站 TOD 与赤湾港海湾视野',
      ];
    case 'K':
      return [
        '全盘唯一 64 套无障碍关怀两房（1栋1单元 03 & 06户专属，69.87㎡）：双开间正南偏东采光',
        '全屋无高差平缓通行、加宽门洞与走道，无障碍卫生间(1.85m宽)预留轮椅回转与安全扶手',
        '约 3.45m×4.1m 超大南向主卧 + 2.65m×2.0m 宽敞南向阳台，兼顾适老关怀与海景舒居',
      ];
  }
}

function getSpecialNotice(unitNum: number, code: ApartmentCode, planType: OfficialFloorplanCode): string {
  const notices: string[] = [];
  if (unitNum === 3) {
    notices.push('《售房说明书》提示：1栋3单元为32层高层住宅（无避难层），户内不设自动消防喷淋系统，净高更舒朗。');
  }
  if ((unitNum === 1 || unitNum === 2) && (code === '03' || code === '06')) {
    notices.push('《售房说明书》提示：多联机室外机置于厨房外机平台；顶层上方塔冠造型挑出可能对高区厨房采光略有影响。');
  } else if ((unitNum === 1 || unitNum === 2) && (code === '04' || code === '05')) {
    notices.push('《售房说明书》提示：多联机室外机置于主卧凸窗上方；2–15层受16F避难层局部出挑影响厨房采光。');
  } else if ((unitNum === 1 || unitNum === 2) && (code === '01' || code === '02' || code === '07' || code === '08')) {
    notices.push('《售房说明书》提示：2–15层局部受16F避难层出挑影响厨卫采光；01/08室外机位于前室外机位。');
  } else if (unitNum >= 4 && unitNum <= 7) {
    if (code === '04' || code === '05') {
      notices.push('《售房说明书》提示：本单元17F为避难层；04/05户多联机空调室外机放置于主卧凸窗上方。');
    } else if (code === '03' || code === '06') {
      notices.push('《售房说明书》提示：本单元17F为避难层（2–16层局部受出挑影响）；03/06户室外机置于厨房外机平台。');
    } else {
      notices.push('《售房说明书》提示：本单元17F为避难层，2–16层02/07户厨房局部受17F避难层出挑遮阳影响。');
    }
  } else if (unitNum === 8) {
    notices.push('《售房说明书》提示：1栋8单元17F为避难层；01户室外机置于厨房外，02/03户置于主卧凸窗上方，04户置于厨卫间平台。');
  }
  if (planType === 'K') {
    notices.push('本户为《售房说明书》公示 K 型无障碍户型（全小区仅1栋1单元03、06户共64套）。');
  }
  return notices.join(' ');
}

function buildApartmentsForUnit(
  unitNum: number,
  towerShape: TowerShapeType,
  rotY: number,
  refugeFloor: number | null,
  totalFloors: number,
  viewOverrides: Partial<Record<ApartmentCode, string>>
): Record<ApartmentCode, ApartmentSpec> {
  const geomMap =
    towerShape === 'h-wing'
      ? H_WING_GEOM
      : towerShape === 'pinwheel-45'
      ? getPinwheel45Geom(unitNum === 7)
      : PINWHEEL_8_GEOM;

  const floorDist =
    refugeFloor === 16
      ? `02-15、17-${totalFloors}层`
      : refugeFloor === 17
      ? `02-16、18-${totalFloors}层`
      : `02-${totalFloors}层`;

  const codes: ApartmentCode[] = ['01', '02', '03', '04', '05', '06', '07', '08'];
  const result = {} as Record<ApartmentCode, ApartmentSpec>;

  for (const code of codes) {
    const row = UNIT_APT_TABLES[unitNum][code];
    const g = geomMap[code];
    const bearing = compassFromNormal(g.viewNormal[0], g.viewNormal[1], rotY);
    const is90 = row.gross >= 80;
    const accessible = row.planType === 'K';
    const colorTag = OFFICIAL_PLAN_COLORS[row.planType];

    const roomsLabel = accessible
      ? `${row.planType}户型 · ${row.gross.toFixed(2)}㎡ 两房两厅一卫（官方无障碍户型）`
      : is90
      ? `${row.planType}户型 · ${row.gross.toFixed(2)}㎡ 三房两厅一卫（套内${row.usable.toFixed(2)}㎡）`
      : `${row.planType}户型 · ${row.gross.toFixed(2)}㎡ 两房两厅一卫（套内${row.usable.toFixed(2)}㎡）`;

    const estTotalPriceWan = is90 ? '518–556 万' : accessible ? '398–425 万' : '402–436 万';

    const defaultView =
      bearing.deg > 110 && bearing.deg < 245
        ? '中高层远眺赤湾港与伶仃洋海景，低层俯瞰社区园林绿意'
        : bearing.deg >= 295 || bearing.deg <= 65
        ? '近赏赤湾山/运动公园绿意或俯瞰百米中央阳光草坪水院'
        : '俯瞰社区中央阳光草坪、云境水景或东侧育才求真学校绿茵场';

    result[code] = {
      code,
      planType: row.planType,
      areaSqm: is90 ? 90 : 70,
      grossAreaSqm: row.gross,
      usableAreaSqm: row.usable,
      efficiencyRate: row.eff,
      floorDistribution: floorDist,
      roomsLabel,
      accessible,
      orientation: `${bearing.label} (${bearing.deg}°)`,
      azimuthDeg: bearing.deg,
      wingSide: g.wingSide,
      localOffset: g.block.pos,
      localViewNormal: g.viewNormal,
      wingBlock: g.block,
      colorTag,
      blueprintImg: PLAN_BLUEPRINT_IMG[row.planType],
      highlights: getPlanHighlights(row.planType),
      specialNotice: getSpecialNotice(unitNum, code, row.planType),
      landscapeView: viewOverrides[code] || defaultView,
      estTotalPriceWan,
    };
  }

  return result;
}

export const TOWER_UNITS: TowerUnitSpec[] = [
  {
    id: 'unit-1',
    unitNumber: 1,
    cadCode: '1A',
    name: '1栋1单元',
    shortLabel: '1单元 · 34F',
    towerShape: 'h-wing',
    towerShapeLabel: '工字对称双翼超高层（16F设避难层 · 含64套K型无障碍房）',
    totalFloors: 34,
    refugeFloor: 16,
    totalHouseholds: 256,
    envelopeDims: [27.5, 28.25],
    coreSpec: { pos: [0, -0.4], size: [8.4, 7.2], rotY: 0 },
    pilotisHeight: 4.8,
    floorHeight: 3.0,
    position: [-1.4, 76.2],
    rotationY: 0.33,
    lobbySide: 'north',
    standardFloorBlueprintImg: '/references/shentie-xifu-plot-a/sales-manual/unit-1-standard-floor.jpg',
    compassFacing: '南偏东 19°（工字双翼 · 01/08为89.5㎡三房，03/06为K型无障碍两房）',
    pilotisTheme: '一单元架空层 · 插花区 / 儿童游乐天地 / 开放式休闲区 / 休闲会客厅',
    pilotisSummaryTags: ['插花区', '儿童游乐天地', '开放式休闲区', '休闲会客厅'],
    pilotisBlueprintImg: '/references/shentie-xifu-plot-a/pilotis/01-unit-1-pilotis.jpg',
    pilotisFacilities: [
      '插花区（东北翼花房）：配置 8 人花艺长桌、操作水吧台与园艺展示架',
      '儿童游乐天地（西北翼）：含摇摇马、超级积木桌、儿童攀岩墙与海洋泡泡池',
      '开放式休闲区（东侧通廊）：衔接户外园林景观，集中配置智能快递柜与信报箱',
      '休闲会客厅（东南翼）：配置弧形围合沙发组、双四人圆桌洽谈区及独立卫生间',
      '北侧新增大堂：酒店式精装归家门厅，设 3 部电梯（衔接本单元 03/06 共 64 套 K 型无障碍房源）',
    ],
    pilotisZones: [
      {
        id: 'u1-kids',
        name: '儿童游乐天地',
        zoneType: 'kids',
        color: '#e5b84b',
        localPos: [-9.2, -7.8],
        size: [8.4, 7.6],
        details: '配置摇摇马、超级积木、攀岩墙与泡泡池，紧邻北侧新增大堂',
      },
      {
        id: 'u1-floral',
        name: '插花区（花房）',
        zoneType: 'floral',
        color: '#6ca85e',
        localPos: [9.2, -7.8],
        size: [8.4, 7.6],
        details: '东北翼阳光花艺坊，配 8 座插花长桌与操作台',
      },
      {
        id: 'u1-open',
        name: '开放式休闲区',
        zoneType: 'open',
        color: '#5fa89c',
        localPos: [10.2, 0.4],
        size: [7.6, 6.4],
        details: '半户外景观休闲廊，配快递柜与集中信报箱',
      },
      {
        id: 'u1-lounge',
        name: '休闲会客厅',
        zoneType: 'lounge',
        color: '#5b7aa6',
        localPos: [8.6, 8.4],
        size: [9.2, 8.2],
        details: '东南翼精装会客厅，含弧形主沙发区、双洽谈圆桌及独立卫生间',
      },
    ],
    sunlightScore: '南向03/04/05/06四开间无遮挡（冬至日满窗日照 > 6h），01/08北向直揽百米中心大草坪',
    noiseNote: '南临赤湾路配双层中空隔音Low-E玻璃；16层设有避难层，中高区海景开阔',
    viewSummary: '01/08户（G-1三房）北看百米中央水景大草坪，03–06户（K无障碍/J-1两房）南向高区直眺赤湾港海景',
    apartments: buildApartmentsForUnit(1, 'h-wing', 0.33, 16, 34, {
      '01': 'G-1型89.51㎡三房：阳台正对A地块百米中央水景与阳光大草坪，静谧内园核心视野',
      '08': 'G-1型89.51㎡三房：北望中心弧形会客廊架与园林腹地，视野纵深超百米',
      '03': 'K型69.87㎡官方无障碍两房：南偏东无遮挡，20层以上可直望赤湾港码头与伶仃洋海景',
      '06': 'K型69.87㎡官方无障碍两房：南偏东俯瞰主入口提升大堂礼序广场，高层享海天一线',
    }),
  },
  {
    id: 'unit-2',
    unitNumber: 2,
    cadCode: '1B',
    name: '1栋2单元',
    shortLabel: '2单元 · 34F',
    towerShape: 'h-wing',
    towerShapeLabel: '工字对称双翼超高层（16F设避难层 · G-1三房 + H-1/I-1/J-1两房）',
    totalFloors: 34,
    refugeFloor: 16,
    totalHouseholds: 256,
    envelopeDims: [27.3, 28.25],
    coreSpec: { pos: [0, -0.4], size: [8.4, 7.2], rotY: 0 },
    pilotisHeight: 4.8,
    floorHeight: 3.0,
    position: [35.4, 31.7],
    rotationY: 0.36,
    lobbySide: 'north',
    standardFloorBlueprintImg: '/references/shentie-xifu-plot-a/sales-manual/unit-2-standard-floor.jpg',
    compassFacing: '南偏东 21°（工字双翼 · 园林腹地揽中心草坪与3层幼儿园开阔海景）',
    pilotisTheme: '二单元架空层 · 儿童活动区 / 休闲会客厅 / 综合健身区 / 四点半学堂',
    pilotisSummaryTags: ['儿童活动区', '休闲会客厅', '综合健身区+瑜伽', '四点半学堂'],
    pilotisBlueprintImg: '/references/shentie-xifu-plot-a/pilotis/02-unit-2-pilotis.jpg',
    pilotisFacilities: [
      '休闲会客厅（西北翼）：弧形沙发会客卡座、独立茶水间与储藏间',
      '青年自习室 & 儿童活动区（东北翼及户外衔接带）：独立静音研习席与亲子互动空间',
      '综合健身区 & 瑜伽室（东南翼约 91㎡）：含独立瑜伽室、男女更衣室及无障碍卫生间',
      '四点半学堂（西南翼）：含独立小课堂、多组课后阅读方桌、储物间与儿童卫生间',
      '便民配套：西侧通廊集中配置外卖柜、智能快递柜，北向设精装新增大堂',
    ],
    pilotisZones: [
      {
        id: 'u2-lounge',
        name: '休闲会客厅',
        zoneType: 'lounge',
        color: '#5b7aa6',
        localPos: [-9.4, -7.2],
        size: [8.2, 8.2],
        details: '西北翼会客厅，配弧形沙发卡座与独立茶水间',
      },
      {
        id: 'u2-kids-study',
        name: '儿童活动 & 自习区',
        zoneType: 'kids',
        color: '#8f6cb8',
        localPos: [9.4, -7.2],
        size: [8.2, 8.2],
        details: '东北翼静音自习研习席及林荫儿童活动衔接区',
      },
      {
        id: 'u2-school',
        name: '四点半学堂',
        zoneType: 'school430',
        color: '#469e74',
        localPos: [-8.6, 8.2],
        size: [9.0, 8.4],
        details: '西南翼四点半学堂，含独立小课堂、分组阅读桌与专用卫生间',
      },
      {
        id: 'u2-fitness',
        name: '综合健身区(含瑜伽)',
        zoneType: 'fitness',
        color: '#cc645a',
        localPos: [8.8, 7.6],
        size: [9.0, 9.2],
        details: '东南翼约 91㎡ 康体健身与独立瑜伽室，配双更衣室',
      },
    ],
    sunlightScore: '东南侧紧邻3层奶黄圆弧幼儿园，6层以上南偏东03–06户即享无遮挡晨光与海景',
    noiseNote: '深居地块园林内侧，远离主干道车流，居住静谧度极佳',
    viewSummary: '02户西揽中央大草坪与弧形廊架，03–06户越过3层幼儿园屋顶花园远眺伶仃洋',
    apartments: buildApartmentsForUnit(2, 'h-wing', 0.36, 16, 34, {
      '01': 'G-1型89.34㎡三房：北向俯瞰中心园林腹地与粉花风铃木林带，静谧宜居',
      '02': 'H-1型69.91㎡两房：西向阳台正看中心花园弧形廊架与阳光大草坪',
      '03': 'I-1型69.97㎡两房：南偏东错开1单元视线，兼得园林绿意与南向海湾远景',
      '06': 'I-1型69.96㎡两房：东南向越过3层幼儿园空中花园，10层以上即享开阔海天视野',
    }),
  },
  {
    id: 'unit-3',
    unitNumber: 3,
    cadCode: '1C',
    name: '1栋3单元',
    shortLabel: '3单元 · 32F',
    towerShape: 'h-wing',
    towerShapeLabel: '工字对称双翼高层（32F无避难层 · 得房率高达73.2%）',
    totalFloors: 32,
    refugeFloor: null,
    totalHouseholds: 248,
    envelopeDims: [27.3, 28.25],
    coreSpec: { pos: [0, -0.4], size: [8.4, 7.2], rotY: 0 },
    pilotisHeight: 4.8,
    floorHeight: 3.0,
    position: [70.1, -14.2],
    rotationY: 0.35,
    lobbySide: 'north',
    standardFloorBlueprintImg: '/references/shentie-xifu-plot-a/sales-manual/unit-3-standard-floor.jpg',
    compassFacing: '南偏东 20°（工字双翼 · 全盘唯一32F高层无避难层，东瞰学校绿茵场）',
    pilotisTheme: '三单元架空层 · 台球区 / 休闲会客厅 / 开放休闲区',
    pilotisSummaryTags: ['台球区', '休闲会客厅', '开放休闲区'],
    pilotisBlueprintImg: '/references/shentie-xifu-plot-a/pilotis/03-unit-3-pilotis.jpg',
    pilotisFacilities: [
      '台球区（西北翼台球室）：配置标准台球桌、专业球杆架与观球休闲卡座',
      '休闲会客厅（西南翼）：配置大型围合弧形沙发厅、双圆桌洽谈茶座、独立茶水间与卫生间',
      '开放休闲区（东侧架空景观廊）：通透无门禁邻里休闲带，直望东侧绿茵场与园林',
      '便民服务：西侧归家动线配智能快递柜与外卖柜',
    ],
    pilotisZones: [
      {
        id: 'u3-billiards',
        name: '台球区',
        zoneType: 'billiards',
        color: '#9e7752',
        localPos: [-9.2, -7.4],
        size: [8.4, 8.2],
        details: '西北翼室内台球室，配标准中式台球桌、球杆架与观赛座',
      },
      {
        id: 'u3-lounge',
        name: '休闲会客厅',
        zoneType: 'lounge',
        color: '#5b7aa6',
        localPos: [-8.6, 8.2],
        size: [9.4, 8.2],
        details: '西南翼大型邻里会客厅，含茶水间、双圆桌茶座、弧形沙发厅及卫生间',
      },
      {
        id: 'u3-open',
        name: '开放休闲区',
        zoneType: 'open',
        color: '#5fa89c',
        localPos: [9.4, 1.0],
        size: [8.2, 14.0],
        details: '东翼南北贯通开放式邻里休闲活动区，清风穿堂',
      },
    ],
    sunlightScore: '东侧紧邻育才求真学校绿茵运动场，百米级永久无遮挡采光；套内得房率约 73.2%',
    noiseNote: '东临文忠路与校园运动场，夜间及周末安静开阔；户内不设消防喷淋管线，层高更净朗',
    viewSummary: '全盘唯一32层高层（2–32层连续住宅无避难层），06/07/08户永久俯瞰校园绿茵足球场',
    apartments: buildApartmentsForUnit(3, 'h-wing', 0.35, null, 32, {
      '06': 'I-2型69.94㎡两房：东南向永久开阔视野，近看育才求真学校标准绿茵场，远看海湾',
      '07': 'H-2型69.50㎡两房：东偏北阳台直接俯瞰育才求真学校足球场与蓝跑道，晨光满屋',
      '01': 'G-2型89.04㎡三房：北偏西望东入口叠水迎宾广场与5单元林谷，使用率达73.2%',
    }),
  },
  {
    id: 'unit-4',
    unitNumber: 4,
    cadCode: '1D',
    name: '1栋4单元',
    shortLabel: '4单元 · 35F',
    towerShape: 'pinwheel-45',
    towerShapeLabel: '45°斜向核心筒 · 十字四翼风车超高层（17F设避难层 · 6套89㎡三房+2套69㎡两房/层）',
    totalFloors: 35,
    refugeFloor: 17,
    totalHouseholds: 264,
    envelopeDims: [38.68, 38.68],
    coreSpec: { pos: [0, 0], size: [9.4, 9.4], rotY: Math.PI / 4 },
    pilotisHeight: 4.8,
    floorHeight: 3.0,
    position: [91.9, -86.8],
    rotationY: -0.52,
    lobbySide: 'south',
    standardFloorBlueprintImg: '/references/shentie-xifu-plot-a/sales-manual/unit-4-standard-floor.jpg',
    compassFacing: '十字四翼风车布局（17F避难层 · 全部01–08户阳台均朝西南或东南，零朝北阳台）',
    pilotisTheme: '四单元架空层 · 四点半学堂 / 休闲会客厅 / 专属健身区+瑜伽室 / 会客厅',
    pilotisSummaryTags: ['四点半学堂', '休闲会客厅', '专属健身+瑜伽', '会客厅(原棋牌升级)'],
    pilotisBlueprintImg: '/references/shentie-xifu-plot-a/pilotis/04-unit-4-pilotis.jpg',
    pilotisFacilities: [
      '会客厅（西翼 · 已由原规划“棋牌室”升级为会客厅）：配置 6 组四人茶叙洽谈桌、休闲沙发及独立卫生间',
      '专属健身区 + 瑜伽室（北翼）：配置史密斯机、双哑铃床、3 台跑步机、3 台动感单车、茶水间及卫生间',
      '休闲会客厅 & 四点半学堂（东翼双开间）：含弧形沙发会客厅、青少年课后学堂、茶水间及卫生间',
      '南侧新增大堂：紧邻东入口叠水广场，入口旁设外卖柜与智能快递柜',
    ],
    pilotisZones: [
      {
        id: 'u4-fitness',
        name: '专属健身区+瑜伽室',
        zoneType: 'fitness',
        color: '#cc645a',
        localPos: [0.5, -10.2],
        size: [9.4, 8.8],
        details: '北翼全器械健身房与瑜伽空间（史密斯机、哑铃床、跑步机、动感单车）',
      },
      {
        id: 'u4-lounge-upgraded',
        name: '会客厅（原棋牌升级）',
        zoneType: 'lounge',
        color: '#4e8bc4',
        localPos: [-10.6, 0.8],
        size: [8.8, 9.2],
        upgradedFromChess: true,
        details: '原图纸“棋牌室”已统一取消并升级为安静雅致的邻里“会客厅”',
      },
      {
        id: 'u4-lounge-east',
        name: '休闲会客厅',
        zoneType: 'lounge',
        color: '#5b7aa6',
        localPos: [10.4, -0.5],
        size: [8.2, 7.6],
        details: '东翼中段沙发会客厅，配独立茶水间与卫生间',
      },
      {
        id: 'u4-school',
        name: '四点半学堂',
        zoneType: 'school430',
        color: '#469e74',
        localPos: [10.2, 7.6],
        size: [8.2, 7.4],
        details: '东翼南段儿童课后四点半学堂与阅读陪伴空间',
      },
    ],
    sunlightScore: '45°斜向风车四翼错位采光，全层8户阳台均朝东南(05–08)或西南(01–04)，套内使用率约73.4%',
    noiseNote: '东北侧紧接隔音棚高线跨桥入口与2万㎡赤湾运动公园，三面绿树环抱',
    viewSummary: '07/08户近赏2万㎡赤湾运动公园与海上升明月圆环，03–06户俯瞰东叠水广场、育才校园与远海',
    apartments: buildApartmentsForUnit(4, 'pinwheel-45', -0.52, 17, 35, {
      '01': 'A型88.84㎡三房：西翼三开间朝西南俯瞰社区内园绿谷，北窗兼赏运动公园绿廊',
      '08': 'A型88.84㎡三房：北翼三开间朝东南直眺2万㎡赤湾运动公园、海上升明月圆环与校园全景',
      '04': 'C型88.88㎡三房：南翼端头俯瞰东入口叠水广场与中心园林，高区远眺伶仃洋',
      '05': 'C型88.86㎡三房：东翼朝东南永久开阔视野，近看育才求真学校绿茵场、远眺海湾',
    }),
  },
  {
    id: 'unit-5',
    unitNumber: 5,
    cadCode: '1E',
    name: '1栋5单元',
    shortLabel: '5单元 · 35F',
    towerShape: 'pinwheel-45',
    towerShapeLabel: '45°斜向核心筒 · 十字四翼风车超高层（17F设避难层 · 最高使用率73.5%）',
    totalFloors: 35,
    refugeFloor: 17,
    totalHouseholds: 264,
    envelopeDims: [38.68, 38.68],
    coreSpec: { pos: [0, 0], size: [9.4, 9.4], rotY: Math.PI / 4 },
    pilotisHeight: 4.8,
    floorHeight: 3.0,
    position: [31.8, -65.9],
    rotationY: -0.53,
    lobbySide: 'south',
    standardFloorBlueprintImg: '/references/shentie-xifu-plot-a/sales-manual/unit-5-standard-floor.jpg',
    compassFacing: '十字四翼风车布局（17F避难层 · 背依运动公园高线绿廊，面朝百米中央草坪）',
    pilotisTheme: '五单元架空层 · 青年自习区 / 会客厅 / 儿童活动区 / 信报箱',
    pilotisSummaryTags: ['青年自习区', '会客厅(原棋牌升级)', '儿童活动区', '信报箱'],
    pilotisBlueprintImg: '/references/shentie-xifu-plot-a/pilotis/05-unit-5-pilotis.jpg',
    pilotisFacilities: [
      '青年自习区 & 会客厅（北翼 · 原图纸“棋牌室”已统一调整为会客厅与自习空间）：安静阅读与邻里茶叙共享',
      '儿童活动区（东翼大型童玩馆）：配置儿童攀岩墙、海洋泡泡池、摇摇马及双组超级积木桌',
      '信报箱 & 南侧新增大堂：精装归家大堂连接中心花园步道，设集中信报箱服务区',
    ],
    pilotisZones: [
      {
        id: 'u5-study-lounge',
        name: '青年自习区 & 会客厅',
        zoneType: 'study',
        color: '#8465b8',
        localPos: [0.4, -10.2],
        size: [9.4, 8.8],
        upgradedFromChess: true,
        details: '结合深铁城服清单与最新修改：原图纸北翼棋牌区已升级为会客厅与青年自习区',
      },
      {
        id: 'u5-kids',
        name: '儿童活动区',
        zoneType: 'kids',
        color: '#e5b84b',
        localPos: [10.4, 2.4],
        size: [8.8, 12.2],
        details: '东翼全龄儿童游乐馆，含攀岩墙、泡泡池、摇摇马与双积木互动台',
      },
      {
        id: 'u5-service',
        name: '新增大堂 & 信报箱',
        zoneType: 'service',
        color: '#5fa89c',
        localPos: [0.0, 9.6],
        size: [9.2, 6.8],
        details: '南向精装归家大堂与集中信报箱区',
      },
    ],
    propertyNote: '西北侧裙房衔接社区物业服务用房与北侧次入口环形广场',
    sunlightScore: '正前方对准2单元与3单元大间距豁口，套内使用率高达73.4%–73.5%',
    noiseNote: '深居社区北排内环，背靠复绿山林与体育公园，公认静谧宜居单元',
    viewSummary: '03/04/05/06四套C型三房环揽中央阳光草坪与双水景，08户直赏赤湾运动公园空中连桥',
    apartments: buildApartmentsForUnit(5, 'pinwheel-45', -0.53, 17, 35, {
      '03': 'C型88.80㎡三房：正看百米中央阳光大草坪与蓝青双道跑道，园林中轴视野',
      '04': 'C型88.83㎡三房：俯瞰中央大草坪与弧形廊架，高层越过1/2单元豁口直望大海',
      '05': 'C型88.80㎡三房：东南向穿过2/3单元大间距直眺育才运动场与伶仃洋海面',
      '08': 'A型88.78㎡三房（73.5%高得房率）：直眺北侧赤湾运动公园840m空中连桥与复绿山林',
    }),
  },
  {
    id: 'unit-6',
    unitNumber: 6,
    cadCode: '1F',
    name: '1栋6单元',
    shortLabel: '6单元 · 35F',
    towerShape: 'pinwheel-45',
    towerShapeLabel: '45°斜向核心筒 · 十字四翼风车楼王（17F设避难层 · 百米中央园景C位）',
    totalFloors: 35,
    refugeFloor: 17,
    totalHouseholds: 264,
    envelopeDims: [38.68, 38.68],
    coreSpec: { pos: [0, 0], size: [9.4, 9.4], rotY: Math.PI / 4 },
    pilotisHeight: 4.8,
    floorHeight: 3.0,
    position: [-23.3, -45.3],
    rotationY: -0.52,
    lobbySide: 'east',
    standardFloorBlueprintImg: '/references/shentie-xifu-plot-a/sales-manual/unit-6-standard-floor.jpg',
    compassFacing: '十字四翼风车楼王（17F避难层 · 超110m中央园林纵深，6套89㎡三房+2套69㎡两房/层）',
    pilotisTheme: '六单元架空层 · 会客厅 / 四点半学堂 / 信报箱',
    pilotisSummaryTags: ['会客厅(原棋牌升级)', '四点半学堂', '信报箱'],
    pilotisBlueprintImg: '/references/shentie-xifu-plot-a/pilotis/06-unit-6-pilotis.jpg',
    pilotisFacilities: [
      '会客厅（西翼 · 已由原预设“棋牌室”全面升级为会客厅，兼设静音阅读自习席）：视野直通中心花园林带',
      '四点半学堂（南翼三开间教育馆）：含东、西 2 间独立小教室、中央课桌辅导大厅及后勤区',
      '信报箱 & 东侧新增大堂：衔接北入口环形迎宾庭院与中心大草坪归家轴线',
    ],
    pilotisZones: [
      {
        id: 'u6-lounge',
        name: '会客厅（原棋牌升级）',
        zoneType: 'lounge',
        color: '#4e8bc4',
        localPos: [-10.6, 0.4],
        size: [9.0, 9.6],
        upgradedFromChess: true,
        details: '原预设“棋牌室”已全部升级为邻里会客厅（兼具书吧自习长桌与休闲会客席）',
      },
      {
        id: 'u6-school',
        name: '四点半学堂（双小教室）',
        zoneType: 'school430',
        color: '#469e74',
        localPos: [0.4, 9.4],
        size: [14.2, 7.6],
        details: '南翼超阔四点半学堂，配备2间独立小教室、中央辅导大厅与后勤区',
      },
      {
        id: 'u6-service',
        name: '新增大堂 & 信报箱',
        zoneType: 'service',
        color: '#5fa89c',
        localPos: [9.8, 0.2],
        size: [7.6, 8.2],
        details: '东向精装归家大堂与集中信报箱配套',
      },
    ],
    propertyNote: '东北侧连接北次入口礼仪广场与物业服务用房',
    sunlightScore: '正前方为超110米纵深中央大花园，四翼风车造型户户通透采光，使用率约73.3%',
    noiseNote: '远离市政主干道，处于低矮苍翠山麓与中心大草坪之间，静谧度满分',
    viewSummary: 'A地块公认楼王：03/04/05/06户前拥百米中心草坪、双叶花池与水院，高区山海园三景合一',
    apartments: buildApartmentsForUnit(6, 'pinwheel-45', -0.52, 17, 35, {
      '03': 'C型88.95㎡三房：西南偏南直看中心蜿蜒镜面水院、双叶草坪池与赤湾港海景',
      '04': 'C型88.98㎡三房：超百米楼距俯瞰中心阳光大草坪与弧形廊架，高区远眺香港青山',
      '05': 'C型88.95㎡三房：东南偏东穿过1/2单元豁口直达伶仃洋海湾，晨光满溢',
      '01': 'A型88.93㎡三房：三开间朝西南俯瞰西侧水院园林，北侧次卧静赏苍翠薄片山缓坡',
    }),
  },
  {
    id: 'unit-7',
    unitNumber: 7,
    cadCode: '1G',
    name: '1栋7单元',
    shortLabel: '7单元 · 35F',
    towerShape: 'pinwheel-45',
    towerShapeLabel: '45°斜向核心筒 · 十字四翼风车超高层（17F设避难层 · 4套三房A/C + 4套两房B/D）',
    totalFloors: 35,
    refugeFloor: 17,
    totalHouseholds: 264,
    envelopeDims: [37.33, 37.58],
    coreSpec: { pos: [0, 0], size: [9.4, 9.4], rotY: Math.PI / 4 },
    pilotisHeight: 4.8,
    floorHeight: 3.0,
    position: [-89.8, -22.7],
    rotationY: -0.54,
    lobbySide: 'east',
    standardFloorBlueprintImg: '/references/shentie-xifu-plot-a/sales-manual/unit-7-standard-floor.jpg',
    compassFacing: '十字四翼均衡布局（17F避难层 · 东翼05/06为69.8㎡D型两房正看中心水景）',
    pilotisTheme: '七单元架空层 · 会客厅 / 综合健身区 / 乒乓球区',
    pilotisSummaryTags: ['会客厅(原棋牌升级)', '综合健身区', '乒乓球区'],
    pilotisBlueprintImg: '/references/shentie-xifu-plot-a/pilotis/07-unit-7-pilotis.jpg',
    pilotisFacilities: [
      '会客厅（西翼 · 已由原规划“棋牌室/棋牌区”全面升级为会客厅）：配茶水柜、多组会客茶座、沙发组及卫生间',
      '综合健身区（北翼）：含力量器械区、有氧跑步区、饮水柜及男女独立更衣间、卫生间',
      '乒乓球区（南翼）：独立室内双标准球台乒乓球运动馆，直望中心水景花园',
      '东侧新增大堂：配双侧开放休闲廊与无障碍入户坡道，直通中心水院步道',
    ],
    pilotisZones: [
      {
        id: 'u7-fitness',
        name: '综合健身区',
        zoneType: 'fitness',
        color: '#cc645a',
        localPos: [0.4, -10.2],
        size: [9.0, 9.0],
        details: '北翼大型综合健身房，含器械区、有氧区、饮水柜及双更衣间',
      },
      {
        id: 'u7-lounge',
        name: '会客厅（原棋牌升级）',
        zoneType: 'lounge',
        color: '#4e8bc4',
        localPos: [-10.6, 0.8],
        size: [9.0, 9.4],
        upgradedFromChess: true,
        details: '原图纸“棋牌区”已全部升级改造为宽敞明亮的邻里“会客厅”，配茶水柜',
      },
      {
        id: 'u7-pingpong',
        name: '乒乓球区',
        zoneType: 'pingpong',
        color: '#a87d51',
        localPos: [1.2, 9.6],
        size: [12.4, 7.6],
        details: '南翼双标准球台室内乒乓球馆，动线独立、采光充沛',
      },
    ],
    sunlightScore: '东翼05/06（D型两房）正对超百米中央草坪与水院，南翼03/04（C型三房）午后暖阳通透',
    noiseNote: '西北临威武路支路与低矮山麓林带，环境清幽安静',
    viewSummary: '两房与三房各占一半（4套90㎡+4套70㎡/层）：05/06户70㎡D型两房独享楼王级东南中心水院视野',
    apartments: buildApartmentsForUnit(7, 'pinwheel-45', -0.54, 17, 35, {
      '03': 'C型89.62㎡三房：西南偏南俯瞰中心水院与地铁综合楼绿顶，中高区远眺左炮台山与港口落日',
      '05': 'D型69.83㎡宽景两房：东南偏东正对百米中心蓝色水景与阳光大草坪，70㎡亦享核心园景',
      '06': 'D型69.82㎡宽景两房：东南向全明端头视野，直揽中央双叶草坪池与弧形廊架',
    }),
  },
  {
    id: 'unit-8',
    unitNumber: 8,
    cadCode: '1H',
    name: '1栋8单元',
    shortLabel: '8单元 · 35F',
    towerShape: 'pinwheel-8',
    towerShapeLabel: '正交核心筒 · 错位四翼风车超高层（17F设避难层 · 独有E型三房与F型大横厅两房）',
    totalFloors: 35,
    refugeFloor: 17,
    totalHouseholds: 264,
    envelopeDims: [38.4, 34.7],
    coreSpec: { pos: [-1.5, 0.8], size: [8.8, 8.6], rotY: 0 },
    pilotisHeight: 4.8,
    floorHeight: 3.0,
    position: [-100.6, 36.1],
    rotationY: 0.34,
    lobbySide: 'north',
    standardFloorBlueprintImg: '/references/shentie-xifu-plot-a/sales-manual/unit-8-standard-floor.jpg',
    compassFacing: '正交错位四翼风车（17F避难层 · 06/07/08户揽园瞰海，01–04户赏左炮台落日港湾）',
    pilotisTheme: '八单元架空层 · 休闲会客厅 / 综合健身区 / 插花区',
    pilotisSummaryTags: ['休闲会客厅', '综合健身区', '插花区'],
    pilotisBlueprintImg: '/references/shentie-xifu-plot-a/pilotis/08-unit-8-pilotis.jpg',
    pilotisFacilities: [
      '休闲会客厅（南翼）：围合式沙发主会客厅，三面采光俯瞰南侧园林绿意',
      '综合健身区（东翼）：配置 3 台动感单车、2 台椭圆机、综合力量器、饮水柜及卫生间',
      '插花区（中东厅）：8 人花艺长桌与邻里休闲沙发角，与东侧中心水院景观渗透',
      '北侧新增大堂：平缓坡道入户，门厅外设集中信报箱与智能快递柜',
    ],
    pilotisZones: [
      {
        id: 'u8-floral',
        name: '插花区',
        zoneType: 'floral',
        color: '#6ca85e',
        localPos: [5.4, -1.2],
        size: [6.4, 7.6],
        details: '中东厅花艺美学区，配 8 人插花长桌与沙发茶座',
      },
      {
        id: 'u8-fitness',
        name: '综合健身区',
        zoneType: 'fitness',
        color: '#cc645a',
        localPos: [11.2, -1.2],
        size: [6.6, 8.8],
        details: '东翼观景健身房，配置动感单车、椭圆机、力量训练器与饮水柜',
      },
      {
        id: 'u8-lounge',
        name: '休闲会客厅',
        zoneType: 'lounge',
        color: '#5b7aa6',
        localPos: [1.8, 9.2],
        size: [8.4, 7.8],
        details: '南翼精装围合沙发会客厅，静享园林绿意',
      },
    ],
    sunlightScore: '南侧为11层地铁综合楼，13层以上05/06/07/08户南偏东海景彻底无遮挡，西翼赏港湾晚霞',
    noiseNote: '西隔营盘路望开阔绿地与左炮台山，东拥中心水院，15层以上视野壮阔',
    viewSummary: '全盘独有E型(89.47㎡端头三房)与F型(69.70㎡横厅两房)，东看中心蓝色水院，高区西赏港口火烧云落日',
    apartments: buildApartmentsForUnit(8, 'pinwheel-8', 0.34, 17, 35, {
      '06': 'E型89.47㎡专属端头三房：东揽中心蓝色镜面水院，南偏东高区直眺赤湾港巨轮与海景',
      '07': 'F型69.70㎡专属横厅两房：南偏东俯瞰水院与综合楼屋顶花园，东侧紧邻百米中心园林',
      '08': 'A型89.87㎡东翼端头三房：三开间朝南偏东，近看中心镜面水院、远眺伶仃洋海天一线',
      '03': 'D型70.03㎡宽景两房：西偏南远眺左炮台山信号塔、赤湾港集装箱岸桥与金色海上落日',
    }),
  },
];

export const COMMUNITY_FACILITIES: FacilityPOI[] = [
  {
    id: 'main-lobby',
    name: '南主入口提升大堂 & 中心弧形会客廊架',
    category: 'tod',
    categoryLabel: 'TOD 归家礼序',
    position: [18, 6.5, 96],
    cameraOffset: [26, 26, 138],
    summary:
      '深铁熙府标志性 TOD 垂直归家枢纽（《售房说明书》公示共设两处高约 5.2m 的公共提升大堂：一处位于1单元东南角，一处位于6单元西北角），连接市政标高（0m）与社区 +5.2m 抬升园林盖板。',
    metrics: [
      { label: '高差衔接', value: '0m → +5.2m 盖板（双提升大堂）' },
      { label: '外立面材质', value: '米白洞石门楼 + 深古铜氟碳铝板挑檐' },
      { label: '距左炮台东站', value: 'A出口步行约百米' },
    ],
    details: [
      '两处公共提升大堂分别坐落于 1 单元东南角赤湾路主入口及 6 单元西北角次入口，层高均约 5.2 米，内置扶梯与无障碍直梯。',
      '社区中央同步设置弧形竖向古铜格栅“云境户外会客厅”（见实拍图05），挑檐内嵌暖光灯带，环抱中心阳光草坪与双叶条带花池。',
    ],
  },
  {
    id: 'central-garden',
    name: '“复山应海”中央阳光草坪 & 云境水院',
    category: 'landscape',
    categoryLabel: '核心园林八景',
    position: [-14, 5.8, 16],
    cameraOffset: [-25, 48, 72],
    summary:
      '占地超万平方米的围合式中心大花园，以蓝青色 RUNNING 双道环形跑道、双叶形条带草坪花池、蜿蜒镜面水院、粉花风铃木与弧形廊架营造度假式归家体验。',
    metrics: [
      { label: '南北最大楼距', value: '约 112 米' },
      { label: '车位与充电桩', value: 'A地块 1,220 车位（含375充电桩）' },
      { label: '首层泛会所', value: '1–8单元全架空（棋牌室已全改为会客厅）' },
    ],
    details: [
      '中心水系自 6/7 单元林谷蜿蜒流向 1/8 单元南侧镜面水院，另于 3/4/5 单元东入口设阶梯叠水迎宾广场。',
      '园林与各栋 4.8m 挑高首层架空层（会客厅、四点半学堂、健身瑜伽、儿童游乐天地、插花区、台球/乒乓球区）无缝渗透；二层与架空层间外围设有钢结构防护雨棚。',
    ],
  },
  {
    id: 'kindergarten',
    name: 'A地块配建幼儿园（1栋9单元）',
    category: 'education',
    categoryLabel: '家门口实景幼儿园',
    position: [92, 9.0, 58],
    cameraOffset: [135, 34, 108],
    summary:
      '位于 A 地块东南角的 1 栋 9 单元独立 3 层奶黄色圆弧转角退台式幼儿园（实景已建成），配白色通透护栏、户外分色活动场地与屋顶生态花园。',
    metrics: [
      { label: '建筑风貌', value: '3层奶黄圆弧退台挑板（非独立用地）' },
      { label: '出入口配置', value: '南北两处出入口（北口衔接A地块）' },
      { label: '教育衔接', value: '紧邻东侧75班公办育才求真学校' },
    ],
    details: [
      '采用温润奶黄色圆弧转角层间挑板与通透栏板，南北共设两处出入口（其中北侧入口经 A 地块内部花园衔接）。',
      '低矮的 3 层退台绿顶设计使 1、2、3 单元低中区即可越过屋顶花园享开阔采光与海湾视野。',
    ],
  },
  {
    id: 'metro-complex',
    name: '地铁综合楼（B地块西南角 TOD 办公配套）',
    category: 'tod',
    categoryLabel: '轨道综合配套',
    position: [-62, 22, 92],
    cameraOffset: [-112, 46, 152],
    summary:
      '位于西南角赤湾路旁的 11 层现代深灰金属网格幕墙综合楼（B地块地铁综合楼），配覆土绿化空中草坪裙房。',
    metrics: [
      { label: '建筑形态', value: '11 层立体铝框塔楼 + 绿顶裙房' },
      { label: '立面特征', value: '深灰氟碳铝框 + 蓝灰Low-E幕墙' },
      { label: '功能定位', value: '地铁运营管理与综合办公配套' },
    ],
    details: [
      '独立市政车行与办公进出动线，裙房屋顶覆土绿化形成整洁的空中草坪庭院，1 单元与 8 单元 13 层以上南向视野完全越过其屋顶。',
    ],
  },
  {
    id: 'c-plot-school',
    name: '蛇口育才教育集团 · 育才求真学校',
    category: 'education',
    categoryLabel: '75班公办九年一贯制（2026.9已开学）',
    position: [295, 15.2, 30],
    cameraOffset: [374, 38, 106],
    summary:
      '深铁交付规模最大的 TOD 轨道配建学校（占地约 3.5 万㎡，总建面约 9.2 万㎡，规划 75 个教学班，已于 2026 年 9 月正式开学）：礼仪红砖东正门位于归航路西侧（正对 D 地块商品房），南邻左炮台东站 B 出口。',
    metrics: [
      { label: '办学规模', value: '占地3.5万㎡ / 建面9.2万㎡ / 75班' },
      { label: '正大门方位', value: '东门临归航路（正对D地块商品房）' },
      { label: '开学状态', value: '2026年9月首届已正式开学' },
    ],
    details: [
      '学校礼仪红砖主校门坐落于东侧归航路西岸，完整呈现“深圳市蛇口育才教育集团 / 育才求真学校”立体校牌，正门南侧紧邻左炮台东站 B 出口。',
      '多翼红砖白框教学楼通过多层纯白竖向百叶空中连廊与屋顶花园串联，西侧标准跑道足球场保障 A 地块东向百米永久开阔采光。',
    ],
  },
  {
    id: 'zuopaotai-metro',
    name: '深圳地铁 12 号线 · 左炮台东站（A/B/C三出口）',
    category: 'tod',
    categoryLabel: '地铁12号线起点枢纽',
    position: [295, 3.0, 92],
    cameraOffset: [288, 46, 178],
    summary:
      '中国大陆最南端地铁站——12 号线“左炮台东站”（未来规划与 5 号线南延换乘），共设 A、B、C 三个出入口，串联深铁熙府 A 地块、育才求真学校东正门与 D 地块下沉商业广场。',
    metrics: [
      { label: 'A 出口（西段）', value: '距熙府A地块最近（步行约百米）' },
      { label: 'B 出口（归航路西）', value: '育才求真学校东正门正南路西' },
      { label: 'C 出口（归航路东）', value: '配无障碍直梯 · 邻D地块商业广场' },
    ],
    details: [
      'A 出口位于赤湾路北侧西段，紧邻深铁熙府 A 地块东南侧（幼儿园与南主入口提升大堂旁）。',
      'B 出口位于育才求真学校东正门正南方、紧贴归航路西侧人行道；C 出口位于归航路东侧下沉商业广场旁，配备无障碍垂直电梯。',
    ],
  },
  {
    id: 'chiwan-sports-park',
    name: '赤湾运动公园（2万㎡上盖体育公园 & 海上升明月）',
    category: 'civic',
    categoryLabel: '薄片山拆除新建体育公园',
    position: [315, 13, -138],
    cameraOffset: [272, 92, 36],
    summary:
      '深铁熙府北侧赤湾薄片山移除后，依托车辆段有机叶脉隔音棚上盖打造的 20,000㎡ 立体体育公园：设多层空中跨桥人行通道、840m 空中慢跑连桥与 25m「海上升明月」圆环地标。',
    metrics: [
      { label: '公园总面积', value: '约 20,000 ㎡（配隔音棚跨桥通道）' },
      { label: '空中慢跑环廊', value: '840m 流线GRC连桥 + 25m明月圆环' },
      { label: '球类与极限场', value: '2篮球+2网球+2五人足球+滑板碗池' },
    ],
    details: [
      '西、东两段有机叶脉网格隔音棚上方架设多层空中跨桥人行通道，无缝串联 A 地块、育才求真学校、运动公园入口广场与 D/F 地块。',
      '配置 2 片篮球场、2 片网球场、滑板碗池、2 片五人足球场、300㎡ 草坪剧场及 25m「海上升明月」发光圆环水景。',
    ],
  },
  {
    id: 'chiwan-mountain',
    name: '栖山海境山体公园 & 600m 悬崖登山栈道',
    category: 'surroundings',
    categoryLabel: '山体生态复绿 & 瞰海栈道',
    position: [228, 76, -305],
    cameraOffset: [232, 168, 48],
    summary:
      '按真实高程比例还原北侧赤湾山与西侧低矮薄片山缓坡（高约32–42m），山体生态复绿后新建约 600m 悬崖架空栈道与 3 座钢锈板观海挑台直达文天祥山顶观景台。',
    metrics: [
      { label: '新建登山路径', value: '250m崖壁架空栈道 + 350m镀锌格栅径' },
      { label: '特色观海挑台', value: '3座仿集装箱压型钢锈板悬崖挑台' },
      { label: '山顶观景平台', value: '文天祥纪念公园山顶 270° 观海极点' },
    ],
    details: [
      '西侧紧邻 6/7/8 单元的薄片山余脉保持约 1/3 塔楼高度的自然苍翠山丘尺度，北主峰配备架空之字形登山栈道与六角山顶观景台。',
    ],
  },
];

export interface CameraPreset {
  id: string;
  label: string;
  position: [number, number, number];
  target: [number, number, number];
}

export const CAMERA_PRESETS: CameraPreset[] = [
  {
    id: 'overview',
    label: 'A地块鸟瞰',
    position: [-108, 174, 260],
    target: [12, 36, -6],
  },
  {
    id: 'full-tod',
    label: '全盘TOD总览',
    position: [195, 285, 475],
    target: [215, 24, -22],
  },
  {
    id: 'sports-park',
    label: '赤湾运动公园',
    position: [298, 96, 42],
    target: [305, 14, -142],
  },
  {
    id: 'yucai-school',
    label: '育才求真学校',
    position: [374, 38, 106],
    target: [295, 15.2, 30],
  },
  {
    id: 'sunset-harbor',
    label: '高区看海落日',
    position: [-124, 108, 72],
    target: [-395, 34, 420],
  },
];
