export type ApartmentCode = '01' | '02' | '03' | '04' | '05' | '06' | '07' | '08';

export interface ApartmentSpec {
  code: ApartmentCode;
  areaSqm: 70 | 90;
  roomsLabel: string;
  accessible?: boolean;
  orientation: string;
  azimuthDeg: number; // Outward viewing compass bearing (0=N, 90=E, 180=S, 270=W)
  wingSide: 'west' | 'east';
  localOffset: [number, number]; // [localX, localZ] from tower center in meters
  localViewNormal: [number, number]; // [nx, nz] outward normal in local tower space
  colorTag: string; // Matches Image 01 masterplan color coding
  highlights: string[];
  landscapeView: string;
  estTotalPriceWan: string;
}

export interface TowerUnitSpec {
  id: string;
  unitNumber: number; // 1..8
  name: string;
  shortLabel: string;
  totalFloors: number; // 34 for 1,2; 32 for 3; 35 for 4..8
  pilotisHeight: number; // 1F 架空层 height (m)
  floorHeight: number; // Standard floor height (m)
  position: [number, number]; // [x, z] on podium (meters)
  rotationY: number; // radians in Three.js
  compassFacing: string;
  pilotisTheme: string;
  pilotisFacilities: string[];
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
  position: [number, number, number]; // [x, y, z]
  cameraOffset: [number, number, number];
  summary: string;
  metrics: { label: string; value: string }[];
  details: string[];
}

export const PODIUM_ELEVATION = 5.2; // TOD 盖板抬升标高 (m)

// Parcel boundary polygon derived directly from 02-unit-footprints-orientation.jpg (meters)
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

// Local offsets of the 8 apartments inside each butterfly twin-wing tower (width ~33m, depth ~29m)
// Local -Z is back (North/NW), Local +Z is front (South/SE), Local -X is West wing, Local +X is East wing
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
  // Rotate local vector by rotY around Y axis:
  // x' = x*cos(rotY) + z*sin(rotY), z' = -x*sin(rotY) + z*cos(rotY)
  const cos = Math.cos(rotY);
  const sin = Math.sin(rotY);
  const wx = nx * cos + nz * sin;
  const wz = -nx * sin + nz * cos;
  // Bearing: North (-Z) = 0, East (+X) = 90, South (+Z) = 180, West (-X) = 270
  let deg = (Math.atan2(wx, -wz) * 180) / Math.PI;
  if (deg < 0) deg += 360;
  const dirs = ['正北', '东北偏北', '东北', '东北偏东', '正东', '东南偏东', '东南', '东南偏南', '正南', '西南偏南', '西南', '西南偏西', '正西', '西北偏西', '西北', '西北偏北'];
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
      // Units 1, 2, 3 (matching Image 01: 01/08 grey-taupe, 02/07 crimson, 03/04/05/06 navy)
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
      // Units 4, 5, 6, 7 (matching Image 01: 01/08 warm gold, 02/07 plum, 03-06 amber; 7单元 05/06 cyan accessible)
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
      // Unit 8 (matching Image 01: 01/08 gold, 02/07 coral, 03/04/05 cyan accessible, 06 warm brown 90m2)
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
    name: '1栋1单元',
    shortLabel: '1单元 · 34F',
    totalFloors: 34,
    pilotisHeight: 4.8,
    floorHeight: 3.0,
    position: [-1.4, 76.2],
    rotationY: 0.323,
    compassFacing: '南偏东 18°（背园面海·近主入口提升大堂）',
    pilotisTheme: '首层架空层 · 归家礼序迎宾厅 & 邻里微书吧',
    pilotisFacilities: ['酒店式精装单元入户大堂', '慢调阅读书吧与共享会客卡座', '风雨连廊无雨归家接驳口'],
    sunlightScore: '全天采光极佳（南向无高层遮挡，冬至日满窗日照 > 6h）',
    noiseNote: '南临赤湾路，低楼层受市政道路轻微车流影响，配双层中空隔音Low-E玻璃；中高区视野豁然开朗',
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
    name: '1栋2单元',
    shortLabel: '2单元 · 34F',
    totalFloors: 34,
    pilotisHeight: 4.8,
    floorHeight: 3.0,
    position: [35.4, 31.7],
    rotationY: 0.384,
    compassFacing: '南偏东 22°（园林腹地·揽中心草坪与海景）',
    pilotisTheme: '首层架空层 · 童梦星球亲子游乐馆',
    pilotisFacilities: ['防磕碰软包低龄儿童探索区', '家长看护伴读休闲长椅', '直通户外儿童戏水与草坪花园'],
    sunlightScore: '东南向开阔（东侧为3层幼儿园，中低层即享充沛晨光）',
    noiseNote: '深入地块内侧，远离主干道车流，东南侧紧邻幼儿园（工作日白天有校园活力声，夜间极静）',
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
    name: '1栋3单元',
    shortLabel: '3单元 · 32F',
    totalFloors: 32,
    pilotisHeight: 4.8,
    floorHeight: 3.0,
    position: [70.1, -14.2],
    rotationY: 0.358,
    compassFacing: '南偏东 20°（东侧全明·俯瞰学校绿茵运动场）',
    pilotisTheme: '首层架空层 · 活力律动轻健身舱',
    pilotisFacilities: ['有氧拉伸与乒乓/体能互动区', '环区慢跑道能量补给驿站', '直望东入口叠水景观广场'],
    sunlightScore: '东向与南向极佳（东侧紧邻C地块学校操场，百米级永久无高层遮挡）',
    noiseNote: '东临规划支路与学校操场，白天课间有运动声响，晚间及周末安静开阔',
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
    name: '1栋4单元',
    shortLabel: '4单元 · 35F',
    totalFloors: 35,
    pilotisHeight: 4.8,
    floorHeight: 3.0,
    position: [91.9, -86.8],
    rotationY: 0.62,
    compassFacing: '东南向 144°（北依赤湾山·南瞰叠水与校园海景）',
    pilotisTheme: '首层架空层 · 山林氧吧茶叙空间',
    pilotisFacilities: ['森系木质邻里品茗棋弈区', '登山归家休憩雅座', '衔接东北角环山漫步道'],
    sunlightScore: '东南向迎晨光与午后暖阳，夏季穿堂东南海风凉爽',
    noiseNote: '处于地块东北静谧山麓角，三面绿树环绕，居住私密性与安静度极高',
    viewSummary: '35层高区地标，西北贴近赤湾山原生林海，东南俯瞰东入口叠水广场与大海',
    apartments: buildApartmentsForUnit(4, 0.62, {
      '01': '推窗即见赤湾山原生苍翠山林，私享山麓鲜氧静音视野',
      '04': '正东南俯瞰东入口蓝色叠水景墙与学校绿茵场，高层远眺深圳湾与伶仃洋',
      '05': '东南向主力三房，前排叠水园林、中景绿茵校园、远景海天交汇',
    }),
  },
  {
    id: 'unit-5',
    unitNumber: 5,
    name: '1栋5单元',
    shortLabel: '5单元 · 35F',
    totalFloors: 35,
    pilotisHeight: 4.8,
    floorHeight: 3.0,
    position: [31.8, -65.9],
    rotationY: 0.59,
    compassFacing: '东南向 146°（背山面园·双水景核心楼栋）',
    pilotisTheme: '首层架空层 · 全龄共享会客厅（邻物业服务用房）',
    pilotisFacilities: ['社区便民管家服务衔接点', '四点半学堂与邻里手工长桌', '直通东侧叠水与中央花园双动线'],
    propertyNote: '北侧裙房衔接社区物业服务用房，日常管家响应便捷',
    sunlightScore: '东南正对园林腹地与2/3单元大间距豁口，全楼层日照充沛',
    noiseNote: '深居社区北排内环，背靠山林隔绝城市喧嚣，公认静谧宜居单元',
    viewSummary: '北揽赤湾山薄片山体，南拥中央大草坪与东侧叠水双园景，高区看海',
    apartments: buildApartmentsForUnit(5, 0.59, {
      '03': '正对百米中央阳光大草坪与弧形廊架，园林景观轴线C位',
      '04': '东南向俯瞰中央园林与水系交汇处，高层越过低区直望海面',
      '08': '北向近赏赤湾山林四季青翠，夏凉静谧',
    }),
  },
  {
    id: 'unit-6',
    unitNumber: 6,
    name: '1栋6单元',
    shortLabel: '6单元 · 35F',
    totalFloors: 35,
    pilotisHeight: 4.8,
    floorHeight: 3.0,
    position: [-23.3, -45.3],
    rotationY: 0.61,
    compassFacing: '东南向 145°（公认楼王位·百米楼距揽山园海三重景）',
    pilotisTheme: '首层架空层 · 颐乐康养长者雅集坊',
    pilotisFacilities: ['无障碍平缓归家坡道与休憩茶座', '长者书画棋艺交流角', '南向敞开式观景外廊直面中心草坪'],
    propertyNote: '东北侧裙房连接物业服务用房与北侧次入口礼仪门楼',
    sunlightScore: '正前方为超110米纵深中央花园，从低层到35层顶楼均享奢阔日照与通风',
    noiseNote: '远离周边主干道，处于山麓与中心园林之间，静谧度满分',
    viewSummary: 'A地块核心景观王座：背倚赤湾山，前拥超百米中心水景草坪，高层直眺赤湾海港',
    apartments: buildApartmentsForUnit(6, 0.61, {
      '03': '东南向无敌内园楼王视野，超百米楼间距直看中心水景、草坪与远海',
      '04': '正对中心弧形提升大堂廊架与阳光大草坪，高区山海园三景合一',
      '05': '东南向阔景三房，视线穿过2单元与1单元豁口直达海湾',
      '01': '西北直面赤湾山薄片山体公园，满目苍翠林海',
    }),
  },
  {
    id: 'unit-7',
    unitNumber: 7,
    name: '1栋7单元',
    shortLabel: '7单元 · 35F',
    totalFloors: 35,
    pilotisHeight: 4.8,
    floorHeight: 3.0,
    position: [-89.8, -22.7],
    rotationY: 0.57,
    compassFacing: '东南向 147°（西麓林语·俯瞰蜿蜒镜面水系）',
    pilotisTheme: '首层架空层 · 森系自然科普与青年社交吧',
    pilotisFacilities: ['无障碍电梯厅直达通道（配05/06无障碍户）', '植物标本自然美育角', '林荫休闲吧台'],
    sunlightScore: '东南向正看中心花园西侧水院，午后阳光通透充足',
    noiseNote: '西北临规划威武街（支路车流极少），被外围浓密乔木林带环抱，十分幽静',
    viewSummary: '含05/06户无障碍关怀房源，东南俯瞰中心蜿蜒蓝色水院，西北望赤湾山与小南山余脉',
    apartments: buildApartmentsForUnit(7, 0.57, {
      '03': '东南向正看中心蜿蜒溪流水院，中高区越过地铁综合楼远眺赤湾港',
      '05': '70㎡无障碍关怀两房，东南向直看中心蓝色水景与草坪，采光通透',
      '06': '70㎡无障碍关怀两房，东南向全明端头视野，电梯厅无高差直达',
    }),
  },
  {
    id: 'unit-8',
    unitNumber: 8,
    name: '1栋8单元',
    shortLabel: '8单元 · 35F',
    totalFloors: 35,
    pilotisHeight: 4.8,
    floorHeight: 3.0,
    position: [-100.6, 36.1],
    rotationY: 0.288,
    compassFacing: '南偏东 16°（西翼瞰海·近赏水院与综合楼空中绿顶）',
    pilotisTheme: '首层架空层 · 康体无障碍关怀驿站 & 邻里棋牌角',
    pilotisFacilities: ['全无障碍宽敞归家门厅（配03/04/05无障碍户）', '户外林荫花园外摆座', '近西侧营盘街人行便捷出口'],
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
      '深铁熙府标志性 TOD 垂直归家枢纽（还原实拍图深古铜弧形挑檐玻璃大堂），连接赤湾路市政标高（0m）与社区 5.2m 抬升园林盖板。',
    metrics: [
      { label: '高差衔接', value: '0m → +5.2m 盖板' },
      { label: '外立面材质', value: '深灰古铜氟碳铝板 + 超白玻璃幕墙' },
      { label: '距左炮台东站', value: '步行约 180 米' },
    ],
    details: [
      '南主入口提升大堂内置双自动扶梯与无障碍垂直电梯，实现地铁出站到社区园林的全天候无雨归家。',
      '社区中央同步设置弧形金属挑檐“云境会客廊架”（见实拍图04），挑檐内嵌暖光灯槽，环抱中心阳光草坪与镜面水院。',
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
      '占地超万平方米的围合式中心大花园，以蜿蜒流淌的浅蓝镜面叠水、微地形阳光草坪、弧形木栈廊架与多层热带乔木营造度假式归家动线。',
    metrics: [
      { label: '南北最大楼距', value: '约 112 米' },
      { label: '景观主题', value: '一园四景 · 园藏八景' },
      { label: '慢跑环线', value: '约 650m 林荫有氧跑道' },
    ],
    details: [
      '中心水系自 6/7 单元林谷蜿蜒流向 1/8 单元南侧镜面水院，另于 3/4/5 单元东入口设阶梯叠水迎宾广场。',
      '甄选小叶榄仁、香樟、朴树、凤凰木与多层次灌木花境，夜间配备低位防眩暖光草坪灯与水底星光灯。',
    ],
  },
  {
    id: 'kindergarten',
    name: 'A地块配建幼儿园（1栋9单元）',
    category: 'education',
    categoryLabel: '家门口学前教育',
    position: [92, 9.0, 58],
    cameraOffset: [135, 38, 108],
    summary:
      '位于 A 地块东南角的独立 3 层现代退台式幼儿园（9单元），自带彩色塑胶活动场地、沙水游戏池与屋顶生态种植花园。',
    metrics: [
      { label: '建筑规模', value: '地上 3 层（退台屋顶花园）' },
      { label: '方位', value: 'A地块东南角（2单元东侧）' },
      { label: '独立出入口', value: '南临赤湾路独立接送口' },
    ],
    details: [
      '与住宅区物理分隔并设有独立校园接送缓冲区，业主幼儿不出地块即可安心入托。',
      '低矮的 3 层退台绿顶设计不仅成为 1、2、3 单元低楼层的俯瞰第五立面风景，也确保了东向与东南向毫无采光遮挡。',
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
      { label: '建筑形态', value: '11 层塔楼 + 围合绿顶裙房' },
      { label: '立面特征', value: '深灰铝框网格幕墙' },
      { label: '功能定位', value: '地铁运营管理与综合办公配套' },
    ],
    details: [
      '独立市政车行与办公进出动线，与住宅园林盖板互不干扰。',
      '裙房屋顶覆土绿化形成整洁的空中草坪庭院，提升 1 单元与 8 单元低中区俯瞰观感。',
    ],
  },
  {
    id: 'c-plot-school',
    name: 'C地块九年一贯制学校 & 标准田径运动场',
    category: 'education',
    categoryLabel: '九年制教育配套',
    position: [225, 12, 10],
    cameraOffset: [255, 95, 155],
    summary:
      '紧邻 A 地块东侧规划市政路的大型九年一贯制学校（在建/兑现中），采用标志性风车状多翼连廊教学楼、屋顶花园与标准环形跑道绿茵足球场。',
    metrics: [
      { label: '运动配套', value: '标准环形跑道足球场 + 2片蓝球场' },
      { label: '建筑特色', value: '红褐陶板多翼连廊 + 生态绿顶' },
      { label: '对A地块价值', value: '保障东侧 3/4 单元百米永久开阔视野' },
    ],
    details: [
      '操场紧贴 A 地块东侧边界布置，使 3 单元、2 单元与 4 单元东向拥有极佳的视觉纵深与晨光视野。',
      '与 A 地块配建幼儿园共同构成从学前到初中的一站式目送教育圈。',
    ],
  },
  {
    id: 'zuopaotai-metro',
    name: '深圳地铁 12 号线 · 左炮台东站',
    category: 'tod',
    categoryLabel: '地铁12号线枢纽',
    position: [195, 2.5, 132],
    cameraOffset: [215, 36, 198],
    summary:
      '中国大陆最南端地铁站——地铁 12 号线起点站“左炮台东站”（WGS84: 22.4725°N, 113.8925°E），A 出口紧邻深铁熙府南侧赤湾路。',
    metrics: [
      { label: '地铁线路', value: '深圳地铁 12 号线（左炮台东站）' },
      { label: '邻近换乘', value: '1站至太子湾，便捷换乘 2/5/9/11 号线' },
      { label: '通达核心区', value: '快速直达蛇口邮轮母港、前海、南山科技园' },
    ],
    details: [
      '真正意义上的“轨道+物业”上盖综合体，从左炮台东站 A 出口沿赤湾路步行约 2–3 分钟即达 A 地块南主入口提升大堂。',
    ],
  },
  {
    id: 'chiwan-mountain',
    name: '赤湾山生态山体 & 规划运动公园',
    category: 'surroundings',
    categoryLabel: '自然山海屏障',
    position: [-15, 78, -260],
    cameraOffset: [40, 145, 165],
    summary:
      '项目北侧紧贴苍翠连绵的赤湾山薄片山体与主峰（小南山片区最高海拔约 287m），形成“背山面海、藏风聚气”的天然生态屏障。',
    metrics: [
      { label: '方位关系', value: 'A地块正北 / 西北天然靠山' },
      { label: '邻近配套', value: '威武街山麓步道 & 规划运动公园' },
      { label: '微气候效应', value: '冬季阻挡北风，四季提供高负氧离子山林鲜氧' },
    ],
    details: [
      '4、5、6、7 单元沿赤湾山南麓等高线呈约 35° 顺山势展开，实现北向户户看翠绿山林、东南向户户揽园林与海风。',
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
    label: '山海鸟瞰',
    position: [-110, 182, 268],
    target: [12, 38, -6],
  },
  {
    id: 'courtyard',
    label: '园林仰视',
    position: [-26, 11.5, 92],
    target: [10, 82, -46],
  },
  {
    id: 'lobby',
    label: '主入口大堂',
    position: [28, 13.5, 144],
    target: [16, 36, 54],
  },
  {
    id: 'tod-east',
    label: '学校与地铁',
    position: [305, 146, 232],
    target: [95, 30, 15],
  },
  {
    id: 'mountain-back',
    label: '赤湾山北麓',
    position: [-165, 165, -230],
    target: [5, 42, 10],
  },
];
