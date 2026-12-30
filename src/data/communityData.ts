export type ApartmentCode = '01' | '02' | '03' | '04' | '05' | '06' | '07' | '08';

export interface ApartmentSpec {
  code: ApartmentCode;
  areaSqm: 70 | 90;
  roomsLabel: string;
  accessible?: boolean;
  orientation: string;
  azimuthDeg: number;
  wingSide: 'west' | 'east';
  localOffset: [number, number];
  localViewNormal: [number, number];
  colorTag: string;
  highlights: string[];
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
  localPos: [number, number]; // [localX, localZ] inside 1F pilotis
  size: [number, number]; // [width, depth] in meters
  upgradedFromChess?: boolean; // True where former 棋牌室 was converted to 会客厅
  details: string;
}

export interface TowerUnitSpec {
  id: string;
  unitNumber: number; // 1..8
  cadCode: string; // 1A..1H from CAD PDF
  name: string;
  shortLabel: string;
  totalFloors: number; // 34 for 1,2; 32 for 3; 35 for 4..8
  pilotisHeight: number;
  floorHeight: number;
  position: [number, number];
  rotationY: number;
  compassFacing: string;
  lobbySide: 'north' | 'south' | 'east'; // Direction of protruding 新增大堂 from CAD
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

const BASE_LOCAL_LAYOUT: Record<
  ApartmentCode,
  { wingSide: 'west' | 'east'; offset: [number, number]; normal: [number, number] }
> = {
  '01': { wingSide: 'west', offset: [-10.2, -9.2], normal: [-0.35, -0.94] },
  '02': { wingSide: 'west', offset: [-11.8, -1.0], normal: [-0.96, -0.28] },
  '03': { wingSide: 'west', offset: [-11.4, 8.2], normal: [-0.38, 0.92] },
  '04': { wingSide: 'west', offset: [-4.8, 9.8], normal: [0.0, 1.0] },
  '05': { wingSide: 'east', offset: [4.8, 9.8], normal: [0.0, 1.0] },
  '06': { wingSide: 'east', offset: [11.4, 8.2], normal: [0.38, 0.92] },
  '07': { wingSide: 'east', offset: [11.8, -1.0], normal: [0.96, -0.28] },
  '08': { wingSide: 'east', offset: [10.2, -9.2], normal: [0.35, -0.94] },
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

function buildApartmentsForUnit(
  unitNum: number,
  rotY: number,
  viewOverrides: Partial<Record<ApartmentCode, string>>
): Record<ApartmentCode, ApartmentSpec> {
  const isSouthEastGroup = unitNum >= 1 && unitNum <= 3;
  const codes: ApartmentCode[] = ['01', '02', '03', '04', '05', '06', '07', '08'];
  const result = {} as Record<ApartmentCode, ApartmentSpec>;

  for (const code of codes) {
    const base = BASE_LOCAL_LAYOUT[code];
    const bearing = compassFromNormal(base.normal[0], base.normal[1], rotY);

    let areaSqm: 70 | 90 = 70;
    let accessible = false;
    let colorTag = '#d79b4b';

    if (isSouthEastGroup) {
      if (code === '03' || code === '06') {
        areaSqm = 90;
        colorTag = '#3b4e87';
      } else if (code === '04' || code === '05') {
        areaSqm = unitNum === 1 ? 90 : 70;
        colorTag = '#3b4e87';
      } else if (code === '02' || code === '07') {
        areaSqm = 70;
        colorTag = '#b63439';
      } else {
        areaSqm = 70;
        colorTag = '#7d786f';
      }
    } else if (unitNum >= 4 && unitNum <= 7) {
      if (unitNum === 7 && (code === '05' || code === '06')) {
        areaSqm = 70;
        accessible = true;
        colorTag = '#4cb4c9';
      } else if (code === '02' || code === '07') {
        areaSqm = 70;
        colorTag = '#9c3d7c';
      } else if (code === '01' || code === '08') {
        areaSqm = unitNum === 4 || unitNum === 6 ? 90 : 70;
        colorTag = '#dcb658';
      } else {
        areaSqm = 90;
        colorTag = '#d28e54';
      }
    } else {
      if (code === '03' || code === '04' || code === '05') {
        areaSqm = 70;
        accessible = true;
        colorTag = '#4cb4c9';
      } else if (code === '06') {
        areaSqm = 90;
        colorTag = '#9e5d47';
      } else if (code === '01' || code === '08') {
        areaSqm = 90;
        colorTag = '#dcb658';
      } else {
        areaSqm = 70;
        colorTag = '#d46b5a';
      }
    }

    const roomsLabel = accessible
      ? '约70㎡ 两房两厅一卫（无障碍适老/关怀户型）'
      : areaSqm === 90
      ? '约90㎡ 三房两厅一卫（通透舒居主力户型）'
      : '约70㎡ 两房两厅一卫（方正全明实用户型）';

    const estTotalPriceWan = areaSqm === 90 ? '518–556 万' : accessible ? '398–425 万' : '405–436 万';

    const defaultView =
      bearing.deg > 110 && bearing.deg < 245
        ? '中高层远眺赤湾港与伶仃洋海景，低层俯瞰社区园林绿意'
        : bearing.deg >= 295 || bearing.deg <= 65
        ? '近赏赤湾山层林叠翠，静谧负氧离子山景视野'
        : '俯瞰社区中央阳光草坪、云境水景或东侧开阔校园绿茵场';

    const highlights =
      areaSqm === 90
        ? [
            '约 3.6m 开间餐客一体竖厅，衔接宽景玻璃栏板阳台',
            '三开间采光面，动静分区清晰，主卧带大尺度转角飘窗',
            '装配式精装交付，配备玄关收纳柜、品牌厨卫五金',
          ]
        : accessible
        ? [
            '全屋无高差门槛通行设计，加宽门洞与轮椅回转半径',
            '卫浴间预装安全扶手与紧急呼叫按钮，兼顾适老与家庭关怀',
            '餐客一体通透采光，配售均价约 5.94 万元/㎡（含精装）',
          ]
        : [
            '紧凑方正零浪费过道，约 3.4m 客厅连接观景阳台',
            '双卧全明大窗采光，U 型高利用率精装厨房动线',
            '装配式精装交付，总价门槛友好，高性价比南山 TOD 两房',
          ];

    result[code] = {
      code,
      areaSqm,
      roomsLabel,
      accessible,
      orientation: `${bearing.label} (${bearing.deg}°)`,
      azimuthDeg: bearing.deg,
      wingSide: base.wingSide,
      localOffset: base.offset,
      localViewNormal: base.normal,
      colorTag,
      highlights,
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
    totalFloors: 34,
    pilotisHeight: 4.8,
    floorHeight: 3.0,
    position: [-1.4, 76.2],
    rotationY: 0.323,
    lobbySide: 'north',
    compassFacing: '南偏东 18°（背园面海·近南主入口公共提升大堂）',
    pilotisTheme: '一单元架空层 · 插花区 / 儿童游乐天地 / 开放式休闲区 / 休闲会客厅',
    pilotisSummaryTags: ['插花区', '儿童游乐天地', '开放式休闲区', '休闲会客厅'],
    pilotisBlueprintImg: '/references/shentie-xifu-plot-a/pilotis/01-unit-1-pilotis.jpg',
    pilotisFacilities: [
      '插花区（东北翼花房）：配置 8 人花艺长桌、操作水吧台与园艺展示架',
      '儿童游乐天地（西北翼）：含摇摇马、超级积木桌、儿童攀岩墙与海洋泡泡池',
      '开放式休闲区（东侧通廊）：衔接户外园林景观，集中配置智能快递柜与信报箱',
      '休闲会客厅（东南翼）：配置弧形围合沙发组、双四人圆桌洽谈区及独立卫生间',
      '北侧新增大堂：酒店式精装归家门厅，设 2 部客梯 + 1 部消防兼无障碍担架梯',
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
    sunlightScore: '全天采光极佳（南向无高层遮挡，冬至日满窗日照 > 6h）',
    noiseNote: '南临赤湾路，低楼层配双层中空隔音Low-E玻璃；中高区视野豁然开朗',
    viewSummary: '北看百米中央水景大草坪，南向中高区直眺左炮台东站与赤湾港海景',
    apartments: buildApartmentsForUnit(1, 0.323, {
      '01': '正对A地块中央水景与阳光大草坪，静谧内园核心景观',
      '08': '北望中心弧形会客廊架与园林腹地，视野纵深超百米',
      '03': '南向无遮挡视野，20层以上可直望赤湾港码头与伶仃洋海景',
      '06': '南偏东俯瞰主入口提升大堂礼序广场，高层享开阔海天一线',
    }),
  },
  {
    id: 'unit-2',
    unitNumber: 2,
    cadCode: '1B',
    name: '1栋2单元',
    shortLabel: '2单元 · 34F',
    totalFloors: 34,
    pilotisHeight: 4.8,
    floorHeight: 3.0,
    position: [35.4, 31.7],
    rotationY: 0.384,
    lobbySide: 'north',
    compassFacing: '南偏东 22°（园林腹地·揽中心草坪与海景）',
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
    sunlightScore: '东南向开阔（东侧为3层幼儿园，中低层即享充沛晨光）',
    noiseNote: '深入地块内侧，远离主干道车流，东南侧紧邻幼儿园，夜间极静',
    viewSummary: '西揽中央阳光大草坪与中心廊架，东南越过幼儿园屋顶花园远眺海湾',
    apartments: buildApartmentsForUnit(2, 0.384, {
      '02': '正看中心花园弧形提升廊架与大草坪，下楼即达核心景观带',
      '03': '南偏西错开1单元视线，兼得中心水景与南向海湾远景',
      '06': '东南向越过3层幼儿园空中花园，10层以上即享无遮挡开阔视野',
    }),
  },
  {
    id: 'unit-3',
    unitNumber: 3,
    cadCode: '1C',
    name: '1栋3单元',
    shortLabel: '3单元 · 32F',
    totalFloors: 32,
    pilotisHeight: 4.8,
    floorHeight: 3.0,
    position: [70.1, -14.2],
    rotationY: 0.358,
    lobbySide: 'north',
    compassFacing: '南偏东 20°（东侧全明·俯瞰学校绿茵运动场）',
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
    sunlightScore: '东向与南向极佳（东侧紧邻C地块学校操场，百米级永久无高层遮挡）',
    noiseNote: '东临规划支路与学校操场，晚间及周末安静开阔',
    viewSummary: '全盘32层舒居高度，东向永久无遮挡俯瞰绿茵足球场，北赏东入口叠水广场',
    apartments: buildApartmentsForUnit(3, 0.358, {
      '06': '东南向永久开阔视野，近看学校标准绿茵场，远看D地块与海湾天际线',
      '07': '正东俯瞰学校绿茵运动场与红蓝跑道，清晨第一缕阳光入户',
      '01': '西北望东入口现代叠水广场与5单元园林绿谷',
    }),
  },
  {
    id: 'unit-4',
    unitNumber: 4,
    cadCode: '1D',
    name: '1栋4单元',
    shortLabel: '4单元 · 35F',
    totalFloors: 35,
    pilotisHeight: 4.8,
    floorHeight: 3.0,
    position: [91.9, -86.8],
    rotationY: 0.62,
    lobbySide: 'south',
    compassFacing: '东南向 144°（北依赤湾山·南瞰叠水与校园海景）',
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
    sunlightScore: '东南向迎晨光与午后暖阳，夏季穿堂东南海风凉爽',
    noiseNote: '处于地块东北静谧山麓角，三面绿树环绕，居住私密性与安静度极高',
    viewSummary: '35层高区地标，北侧薄片山拆除后直揽2万㎡赤湾运动公园与840m空中连桥，东南俯瞰叠水广场与大海',
    apartments: buildApartmentsForUnit(4, 0.62, {
      '01': '北向开阔俯瞰薄片山拆除后新建的隔声棚高线公园、赤湾运动公园球场与复绿山体栈道',
      '08': '东北直望2万㎡赤湾运动公园、海上升明月圆环地标与阶梯复绿山景',
      '04': '正东南俯瞰东入口蓝色叠水景墙与育才求真学校绿茵场，高层远眺伶仃洋',
      '05': '东南向主力三房，前排叠水园林、中景育才求真校园、远景海天交汇',
    }),
  },
  {
    id: 'unit-5',
    unitNumber: 5,
    cadCode: '1E',
    name: '1栋5单元',
    shortLabel: '5单元 · 35F',
    totalFloors: 35,
    pilotisHeight: 4.8,
    floorHeight: 3.0,
    position: [31.8, -65.9],
    rotationY: 0.59,
    lobbySide: 'south',
    compassFacing: '东南向 146°（背山面园·双水景核心楼栋）',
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
    sunlightScore: '东南正对园林腹地与2/3单元大间距豁口，全楼层日照充沛',
    noiseNote: '深居社区北排内环，背靠山林隔绝城市喧嚣，公认静谧宜居单元',
    viewSummary: '北侧薄片山拆除升级为高线绿廊与赤湾运动公园，南拥中央大草坪与东侧叠水双园景，高区看海',
    apartments: buildApartmentsForUnit(5, 0.59, {
      '03': '正对百米中央阳光大草坪与弧形廊架，园林景观轴线C位',
      '04': '东南向俯瞰中央园林与水系交汇处，高层越过低区直望海面',
      '01': '北向告别原薄片山压迫，开阔近赏隔声棚顶高线花园、赤湾运动公园与复绿山林',
      '08': '东北向直眺赤湾运动公园空中慢跑连桥与复绿崖壁登山栈道',
    }),
  },
  {
    id: 'unit-6',
    unitNumber: 6,
    cadCode: '1F',
    name: '1栋6单元',
    shortLabel: '6单元 · 35F',
    totalFloors: 35,
    pilotisHeight: 4.8,
    floorHeight: 3.0,
    position: [-23.3, -45.3],
    rotationY: 0.61,
    lobbySide: 'east',
    compassFacing: '东南向 145°（公认楼王位·百米楼距揽山园海三重景）',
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
    sunlightScore: '正前方为超110米纵深中央花园，从低层到35层顶楼均享奢阔日照与通风',
    noiseNote: '远离周边主干道，处于山麓与中心园林之间，静谧度满分',
    viewSummary: 'A地块核心景观王座：北享薄片山拆除后的生态山体公园，前拥超百米中心草坪，高层直眺赤湾海港',
    apartments: buildApartmentsForUnit(6, 0.61, {
      '03': '东南向无敌内园楼王视野，超百米楼间距直看中心水景、草坪与远海',
      '04': '正对中心弧形提升大堂廊架与阳光大草坪，高区山海园三景合一',
      '05': '东南向阔景三房，视线穿过2单元与1单元豁口直达海湾',
      '01': '西北直面薄片山拆除后豁然开朗的岩石花园与阶梯复绿山体公园',
    }),
  },
  {
    id: 'unit-7',
    unitNumber: 7,
    cadCode: '1G',
    name: '1栋7单元',
    shortLabel: '7单元 · 35F',
    totalFloors: 35,
    pilotisHeight: 4.8,
    floorHeight: 3.0,
    position: [-89.8, -22.7],
    rotationY: 0.57,
    lobbySide: 'east',
    compassFacing: '东南向 147°（西麓林语·俯瞰蜿蜒镜面水系）',
    pilotisTheme: '七单元架空层 · 会客厅 / 综合健身区 / 乒乓球区',
    pilotisSummaryTags: ['会客厅(原棋牌升级)', '综合健身区', '乒乓球区'],
    pilotisBlueprintImg: '/references/shentie-xifu-plot-a/pilotis/07-unit-7-pilotis.jpg',
    pilotisFacilities: [
      '会客厅（西翼 · 已由原规划“棋牌室/棋牌区”全面升级为会客厅）：配茶水柜、多组会客茶座、沙发组及卫生间',
      '综合健身区（北翼）：含力量器械区、有氧跑步区、饮水柜及男女独立更衣间、卫生间',
      '乒乓球区（南翼）：独立室内双标准球台乒乓球运动馆，直望中心水景花园',
      '东侧新增大堂：配双侧开放休闲廊与无障碍平缓坡道（衔接本栋 05/06 无障碍户型）',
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
    sunlightScore: '东南向正看中心花园西侧水院，午后阳光通透充足',
    noiseNote: '西北临规划威武街支路，被外围浓密乔木林带环抱，十分幽静',
    viewSummary: '含05/06户无障碍关怀房源，东南俯瞰中心蜿蜒蓝色水院，西北望赤湾山余脉',
    apartments: buildApartmentsForUnit(7, 0.57, {
      '03': '东南向正看中心蜿蜒溪流水院，中高区越过地铁综合楼远眺赤湾港',
      '05': '70㎡无障碍关怀两房，东南向直看中心蓝色水景与草坪，采光通透',
      '06': '70㎡无障碍关怀两房，东南向全明端头视野，电梯厅无高差直达',
    }),
  },
  {
    id: 'unit-8',
    unitNumber: 8,
    cadCode: '1H',
    name: '1栋8单元',
    shortLabel: '8单元 · 35F',
    totalFloors: 35,
    pilotisHeight: 4.8,
    floorHeight: 3.0,
    position: [-100.6, 36.1],
    rotationY: 0.288,
    lobbySide: 'north',
    compassFacing: '南偏东 16°（西翼瞰海·近赏水院与综合楼空中绿顶）',
    pilotisTheme: '八单元架空层 · 休闲会客厅 / 综合健身区 / 插花区',
    pilotisSummaryTags: ['休闲会客厅', '综合健身区', '插花区'],
    pilotisBlueprintImg: '/references/shentie-xifu-plot-a/pilotis/08-unit-8-pilotis.jpg',
    pilotisFacilities: [
      '休闲会客厅（南翼）：围合式沙发主会客厅，三面采光俯瞰南侧园林绿意',
      '综合健身区（东翼）：配置 3 台动感单车、2 台椭圆机、综合力量器、饮水柜及卫生间',
      '插花区（中东厅）：8 人花艺长桌与邻里休闲沙发角，与东侧中心水院景观渗透',
      '北侧新增大堂：无障碍平缓坡道入户（配本栋 03/04/05 无障碍户型），门厅外设集中信报箱与快递柜',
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
    sunlightScore: '南侧为11层地铁综合楼，13层以上南向彻底无遮挡，西晒有双层Low-E玻璃隔热',
    noiseNote: '西临规划营盘街支路，东拥中心水系景观，15层以上开阔通透',
    viewSummary: '含03/04/05无障碍户型，东揽中心蜿蜒水景，13层以上南向直眺赤湾港巨轮与海景',
    apartments: buildApartmentsForUnit(8, 0.288, {
      '06': '东南向边户90㎡三房，东看中心蓝色水院，南眺赤湾港海面',
      '07': '正东直面A地块中心蜿蜒水景与阳光大草坪，园景层次极佳',
      '04': '70㎡无障碍关怀两房，南向俯瞰地铁综合楼屋顶草坪花园，高区看海',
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
      '深铁熙府标志性 TOD 垂直归家枢纽（还原实拍图深古铜弧形挑檐玻璃大堂与总平图双公共提升大堂），连接赤湾路市政标高（0m）与社区 5.2m 抬升园林盖板。',
    metrics: [
      { label: '高差衔接', value: '0m → +5.2m 盖板' },
      { label: '外立面材质', value: '深灰古铜氟碳铝板 + 超白玻璃幕墙' },
      { label: '距左炮台东站', value: '步行约 180 米' },
    ],
    details: [
      '南主入口设公共提升大堂(1)与(2)，内置自动扶梯与无障碍垂直电梯，北侧 5/6 单元间另设次入口环形提升大堂。',
      '社区中央同步设置弧形金属挑檐“云境户外会客厅”（见实拍图04及架空层总平图），挑檐内嵌暖光灯槽，环抱中心阳光草坪与镜面水院。',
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
      '占地超万平方米的围合式中心大花园，以蜿蜒流淌的浅蓝镜面叠水、微地形阳光草坪、弧形木栈廊架与多层亚热带乔木棕榈营造度假式归家动线。',
    metrics: [
      { label: '南北最大楼距', value: '约 112 米' },
      { label: '首层泛会所', value: '1–8单元全架空（棋牌室已全改为会客厅）' },
      { label: '慢跑环线', value: '约 650m 林荫有氧跑道' },
    ],
    details: [
      '中心水系自 6/7 单元林谷蜿蜒流向 1/8 单元南侧镜面水院，另于 3/4/5 单元东入口设阶梯叠水迎宾广场。',
      '园林与各栋 4.8m 挑高首层架空层（会客厅、四点半学堂、健身瑜伽、儿童游乐天地、插花区、台球/乒乓球区）无缝渗透。',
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
      '位于 A 地块东南角的独立 3 层奶黄色圆弧转角退台式幼儿园（实景已建成），配白色菱形网格护栏、户外塑胶游乐场与屋顶生态花园。',
    metrics: [
      { label: '建筑风貌', value: '3层奶黄圆弧退台挑板 + 白色菱形网栏' },
      { label: '方位', value: 'A地块东南角（紧邻育才求真学校球场西侧）' },
      { label: '独立出入口', value: '南临赤湾路/文忠路独立接送口' },
    ],
    details: [
      '采用温润奶黄色圆弧转角层间挑板与白色通透网格栏板，造型柔和活泼，与东侧育才求真学校形成一站式目送教育圈。',
      '低矮的 3 层退台绿顶设计使 1、2、3 单元低中区即可越过屋顶花园享开阔采光。',
    ],
  },
  {
    id: 'metro-complex',
    name: '地铁综合楼（西南角 TOD 办公配套）',
    category: 'tod',
    categoryLabel: '轨道综合配套',
    position: [-62, 22, 92],
    cameraOffset: [-112, 46, 152],
    summary:
      '位于地块西南角赤湾路旁的 11 层现代深灰金属网格幕墙办公楼（见夜景实拍图左下角），配 U 型空中绿顶裙房。',
    metrics: [
      { label: '建筑形态', value: '11 层立体铝框塔楼 + 绿顶裙房' },
      { label: '立面特征', value: '深灰氟碳铝框 + 蓝灰Low-E幕墙' },
      { label: '功能定位', value: '地铁运营管理与综合办公配套' },
    ],
    details: [
      '独立市政车行与办公进出动线，与住宅园林盖板互不干扰。',
      '裙房屋顶覆土绿化形成整洁的空中草坪庭院，提升 1 单元与 8 单元低中区俯瞰观感。',
    ],
  },
  {
    id: 'c-plot-school',
    name: '蛇口育才教育集团 · 育才求真学校',
    category: 'education',
    categoryLabel: '75班公办九年一贯制（2026.9已开学）',
    position: [288, 12, 22],
    cameraOffset: [358, 38, 112],
    summary:
      '深铁交付规模最大的 TOD 轨道配建学校（占地约 3.5 万㎡，总建面约 9.2 万㎡，规划 75 个教学班，已于 2026 年 9 月正式开学）：学校红砖正大门位于校园东侧归航路（正对深铁熙府 D 地块商品房），采用红砖白框方格立面、纯白百叶空中连廊与连续屋顶花园。',
    metrics: [
      { label: '办学规模', value: '占地3.5万㎡ / 建面9.2万㎡ / 75班' },
      { label: '正大门方位', value: '东门临归航路（正对D地块商品房）' },
      { label: '开学状态', value: '2026年9月首届已正式开学' },
    ],
    details: [
      '学校礼仪红砖主校门坐落于东侧归航路西岸，与深铁熙府 D 地块商品房隔街相对，配宽敞红砖花岗岩校前接送广场，南邻地铁 12 号线左炮台东站 B/C 出口。',
      '创新采用“一班双室”人性化布局（75间标准教室 + 92间多功能室/科创艺术室 + 双层图书馆 + 综合体育馆），底层架空衔接红砖微地形坡地与圆形绿茵岛。',
      '标准砖红色 6 道环形跑道足球场与两片蓝绿球场紧贴 A 地块东侧布置（配高耸白色菱形球场防护围网），保障 A 地块东向百米永久开阔采光。',
    ],
  },
  {
    id: 'zuopaotai-metro',
    name: '深圳地铁 12 号线 · 左炮台东站（A/B/C三出口）',
    category: 'tod',
    categoryLabel: '地铁12号线起点枢纽',
    position: [255, 3.0, 112],
    cameraOffset: [248, 46, 196],
    summary:
      '中国大陆最南端地铁站——12 号线“左炮台东站”（WGS84: 22.4725°N, 113.8925°E），沿赤湾路/文忠路北侧共设 A、B、C 三个出入口（无 D 出口），串联深铁熙府 A 地块、育才求真学校与 D 地块约 3,400㎡ 下沉商业广场。',
    metrics: [
      { label: 'A 出口（西段）', value: '距熙府A地块最近（步行约百米）' },
      { label: 'B / C 出口', value: 'B口邻育才求真学校 · C口配无障碍直梯' },
      { label: '换乘通达', value: '1站太子湾，速达蛇口邮轮母港/前海/科技园' },
    ],
    details: [
      'A 出口位于赤湾路北侧西段，紧邻深铁熙府 A 地块东南侧（幼儿园与南主入口提升大堂旁），是业主日常通勤首选口。',
      'B 出口位于文忠路中段（归航路交叉口西侧、育才求真学校南广场前）；C 出口位于归航路交叉口东侧下沉 TOD 商业广场旁，配备无障碍垂直电梯与扶梯。',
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
      '深铁熙府北侧赤湾薄片山拆除后，依托地铁车辆段隔声棚上盖打造的 20,000㎡ 多维立体生态体育公园：以 840m 纯白流线空中慢跑连桥与 25m「海上升明月」发光圆环地标串联 A/C/D 地块与文体中心。',
    metrics: [
      { label: '公园总面积', value: '约 20,000 ㎡（覆土1.5m）' },
      { label: '空中慢跑环廊', value: '840m 流线GRC连桥 + 25m明月圆环' },
      { label: '球类与极限场', value: '2篮球+2网球+2五人足球+滑板碗池' },
    ],
    details: [
      '隔声棚顶高线公园（配光伏采光带）设有 A 地块专属人行入口，从 4/5 单元北侧步行即可无障碍直达运动公园。',
      '归航路山海通廊对景处耸立 25m 高「海上升明月」白色圆环地标与镜面水景广场（夜间开启“月映赤湾”星光投影灯效），后方衔接低碳雨水花园自然课堂。',
      '全园配置 2 片国际标准硅 PU 篮球场、2 片标准网球场、现浇混凝土碗池滑板极限运动场、800㎡ 自然儿童游乐区、2 片五人制绿茵足球场（1,800㎡）及 300㎡ 伴山阶梯草坪剧场（直通文体中心 GF/1F 层）。',
    ],
  },
  {
    id: 'chiwan-mountain',
    name: '栖山海境山体公园 & 600m 悬崖登山栈道',
    category: 'surroundings',
    categoryLabel: '山体生态复绿 & 瞰海栈道',
    position: [228, 76, -305],
    cameraOffset: [232, 206, 48],
    summary:
      '针对原山体开挖裸岩进行 B/C/D/E 四区阶梯格构梁喷播与约 1.64 万㎡岩质平台乔灌草复合复绿，并新建约 600m 登高瞰海栈道直达海拔 218.3m 文天祥山顶观景平台。',
    metrics: [
      { label: '新建登山路径', value: '250m崖壁架空栈道 + 350m镀锌格栅径' },
      { label: '特色观海挑台', value: '3座仿集装箱压型钢锈板悬崖挑台' },
      { label: '山顶观景极点', value: '海拔 218.3m 文天祥山顶观景大平台' },
    ],
    details: [
      '登山入口紧邻运动公园北侧连桥（设亮黄色“赤湾山径”精神堡垒标识），串联崖壁架空镀锌格栅栈道、高耐竹木扶手与手作步道。',
      '沿山崖转折处悬挑多座仿集装箱压型钢锈板观海平台，登顶文天祥观景台可 270° 俯瞰深铁熙府全盘、运动公园明月圆环、赤湾港与伶仃洋海景。',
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
    position: [358, 38, 112],
    target: [288, 12, 22],
  },
  {
    id: 'sunset-harbor',
    label: '高区看海落日',
    position: [-124, 108, 72],
    target: [-395, 34, 420],
  },
];
