import React from 'react';
import { FileSearch } from 'lucide-react';
import {
  ApartmentCode,
  ApartmentSpec,
  OfficialFloorplanCode,
  TowerUnitSpec,
} from '../data/communityData';

interface FloorPlanDiagramProps {
  tower: TowerUnitSpec;
  selectedCode: ApartmentCode;
  onSelectCode: (code: ApartmentCode) => void;
  onOpenBlueprint: (src: string, title: string, note: string) => void;
}

interface RoomRect {
  x: number;
  y: number;
  w: number;
  h: number;
  label: string;
  dim?: string;
  kind: 'living' | 'bed' | 'balcony' | 'kitchen' | 'bath' | 'vrv';
}

// Authentic Room-by-Room CAD Layouts for all 11 Official Floorplan Types in 《深铁熙府售房说明书》
function getOfficialRoomBoxes(planType: OfficialFloorplanCode): {
  envelope: string;
  rooms: RoomRect[];
  accessibleCircle?: [number, number];
} {
  switch (planType) {
    case 'A':
      // 10.20m × 9.15m 三房两厅一卫 (4-8单元 01/08)
      return {
        envelope: '10.20m × 9.15m',
        rooms: [
          { x: 12, y: 14, w: 52, h: 44, label: '卧室(2)', dim: '2.9×3.0m', kind: 'bed' },
          { x: 12, y: 58, w: 52, h: 74, label: '卧室(1)', dim: '2.9×4.35m', kind: 'bed' },
          { x: 64, y: 14, w: 54, h: 24, label: '厨房', dim: '3.1×1.55m', kind: 'kitchen' },
          { x: 64, y: 38, w: 54, h: 72, label: '餐客一体厅', dim: '3.1×5.7m', kind: 'living' },
          { x: 64, y: 110, w: 54, h: 24, label: '阳台', dim: '3.1×1.4m', kind: 'balcony' },
          { x: 118, y: 14, w: 30, h: 34, label: '卫生间', dim: '干湿分离', kind: 'bath' },
          { x: 148, y: 14, w: 40, h: 48, label: '卧室(3)', dim: '2.5×3.0m', kind: 'bed' },
          { x: 118, y: 62, w: 50, h: 52, label: '多用途区', dim: '2.8×2.85m', kind: 'bed' },
          { x: 168, y: 42, w: 20, h: 18, label: 'VRV', kind: 'vrv' },
        ],
      };

    case 'B':
      // 8.70m × 7.25m 三开间全明两房 (4-7单元 02/07)
      return {
        envelope: '8.70m × 7.25m',
        rooms: [
          { x: 12, y: 20, w: 56, h: 108, label: '卧室(1)', dim: '2.8×4.35m', kind: 'bed' },
          { x: 68, y: 20, w: 62, h: 86, label: '餐客一体厅', dim: '3.1×5.7m', kind: 'living' },
          { x: 68, y: 106, w: 62, h: 26, label: '阳台', dim: '3.1×1.5m', kind: 'balcony' },
          { x: 130, y: 20, w: 56, h: 30, label: '转角明厨', dim: '2.6×1.9m', kind: 'kitchen' },
          { x: 130, y: 50, w: 56, h: 28, label: '卫生间', dim: '干湿分离', kind: 'bath' },
          { x: 130, y: 78, w: 56, h: 54, label: '卧室(2)', dim: '2.8×3.15m', kind: 'bed' },
        ],
      };

    case 'C':
      // 8.40m × 10.65m 主力竖厅三房 (4-6单元 03-06, 7单元 03/04)
      return {
        envelope: '8.40m × 10.65m',
        rooms: [
          { x: 86, y: 12, w: 24, h: 26, label: 'VRV', kind: 'vrv' },
          { x: 110, y: 12, w: 52, h: 30, label: 'U型厨房', dim: '2.4×2.35m', kind: 'kitchen' },
          { x: 86, y: 38, w: 32, h: 30, label: '卫生间', dim: '明卫', kind: 'bath' },
          { x: 24, y: 36, w: 62, h: 36, label: '卧室(1)', dim: '2.7×2.8m', kind: 'bed' },
          { x: 16, y: 72, w: 58, h: 64, label: '卧室(2)', dim: '3.0×4.75m', kind: 'bed' },
          { x: 74, y: 72, w: 46, h: 64, label: '卧室(3)', dim: '2.3×3.05m', kind: 'bed' },
          { x: 120, y: 42, w: 64, h: 72, label: '餐客一体厅', dim: '3.1×6.15m', kind: 'living' },
          { x: 120, y: 114, w: 64, h: 24, label: '阳台', dim: '3.1×1.5m', kind: 'balcony' },
        ],
      };

    case 'D':
      // 9.60m × 6.80m 横向宽景两房 (7单元 05/06, 8单元 03/04/05)
      return {
        envelope: '9.60m × 6.80m',
        rooms: [
          { x: 12, y: 20, w: 16, h: 48, label: 'VRV', kind: 'vrv' },
          { x: 28, y: 20, w: 62, h: 52, label: '卧室(2)', dim: '4.0×2.9m', kind: 'bed' },
          { x: 90, y: 20, w: 30, h: 44, label: '卫生间', dim: '1.6×2.2m', kind: 'bath' },
          { x: 120, y: 20, w: 46, h: 48, label: '卧室(1)', dim: '2.2×2.8m', kind: 'bed' },
          { x: 12, y: 72, w: 30, h: 60, label: '阳台', dim: '1.5×3.1m', kind: 'balcony' },
          { x: 42, y: 68, w: 96, h: 64, label: '阔景客餐厅', dim: '4.1×3.1m', kind: 'living' },
          { x: 138, y: 68, w: 50, h: 52, label: 'L型厨房', dim: '2.4×1.8m', kind: 'kitchen' },
        ],
      };

    case 'E':
      // 8.80m × 9.40m 8单元06户专属端头三房
      return {
        envelope: '8.80m × 9.40m',
        rooms: [
          { x: 20, y: 14, w: 56, h: 28, label: '厨房', dim: '2.5×2.4m', kind: 'kitchen' },
          { x: 20, y: 42, w: 58, h: 72, label: '餐客一体厅', dim: '3.1×5.7m', kind: 'living' },
          { x: 20, y: 114, w: 58, h: 24, label: '看海阳台', dim: '3.1×1.5m', kind: 'balcony' },
          { x: 78, y: 28, w: 32, h: 36, label: '卫生间', dim: '2.1m干湿', kind: 'bath' },
          { x: 110, y: 28, w: 58, h: 42, label: '卧室(3)', dim: '2.7×2.6m', kind: 'bed' },
          { x: 142, y: 14, w: 26, h: 14, label: 'VRV', kind: 'vrv' },
          { x: 78, y: 78, w: 50, h: 56, label: '卧室(1)', dim: '2.7×2.6m', kind: 'bed' },
          { x: 128, y: 70, w: 58, h: 64, label: '卧室(2)', dim: '3.0×3.9m', kind: 'bed' },
        ],
      };

    case 'F':
      // 7.00m × 10.20m 8单元02/07户专属横厅两房
      return {
        envelope: '7.00m × 10.20m',
        rooms: [
          { x: 36, y: 12, w: 140, h: 34, label: '卧室(1)', dim: '4.35×2.8m', kind: 'bed' },
          { x: 16, y: 46, w: 32, h: 46, label: '阳台', dim: '1.5×3.1m', kind: 'balcony' },
          { x: 48, y: 46, w: 128, h: 46, label: '阔绰横厅+餐厅', dim: '4.35×3.0m', kind: 'living' },
          { x: 36, y: 92, w: 52, h: 44, label: '卧室(2)', dim: '2.35×2.8m', kind: 'bed' },
          { x: 88, y: 92, w: 42, h: 32, label: '卫生间', dim: '2.2×1.85m', kind: 'bath' },
          { x: 130, y: 92, w: 46, h: 46, label: '厨房', dim: '1.85×3.25m', kind: 'kitchen' },
        ],
      };

    case 'G-1':
    case 'G-2':
      // 9.08m × 9.45m 1-3单元01/08端头三房
      return {
        envelope: '9.08m × 9.45m',
        rooms: [
          { x: 118, y: 12, w: 62, h: 22, label: '园景阳台', dim: '3.18×1.6m', kind: 'balcony' },
          { x: 118, y: 34, w: 62, h: 74, label: '餐客一体厅', dim: '3.18×5.3m', kind: 'living' },
          { x: 118, y: 108, w: 62, h: 28, label: 'U型厨房', dim: '3.18×1.65m', kind: 'kitchen' },
          { x: 180, y: 86, w: 16, h: 18, label: 'VRV', kind: 'vrv' },
          { x: 64, y: 14, w: 54, h: 38, label: '卧室(3)', dim: '2.8×2.75m', kind: 'bed' },
          { x: 14, y: 52, w: 72, h: 38, label: '卧室(2)', dim: '4.25×2.9m', kind: 'bed' },
          { x: 14, y: 90, w: 72, h: 42, label: '卧室(1)', dim: '4.25×3.0m', kind: 'bed' },
          { x: 86, y: 90, w: 32, h: 38, label: '卫生间', dim: '1.65m干湿', kind: 'bath' },
        ],
      };

    case 'H-1':
    case 'H-2':
      // 9.23m × 6.90m 1-3单元02/07东西翼两房
      return {
        envelope: '9.23m × 6.90m',
        rooms: [
          { x: 12, y: 22, w: 18, h: 48, label: 'VRV', kind: 'vrv' },
          { x: 30, y: 22, w: 58, h: 50, label: '卧室(1)', dim: '3.0×3.0m', kind: 'bed' },
          { x: 88, y: 18, w: 42, h: 48, label: '卧室(2)', dim: '2.15×2.9m', kind: 'bed' },
          { x: 130, y: 24, w: 28, h: 42, label: '卫生间', dim: '1.7×1.75m', kind: 'bath' },
          { x: 12, y: 72, w: 34, h: 58, label: '阳台', dim: '1.8×3.1m', kind: 'balcony' },
          { x: 46, y: 72, w: 102, h: 58, label: '客餐一体厅', dim: '4.0×3.1m', kind: 'living' },
          { x: 148, y: 38, w: 38, h: 72, label: 'L型厨房', dim: '1.73×3.05m', kind: 'kitchen' },
        ],
      };

    case 'I-1':
    case 'I-2':
      // 6.00m × 10.70m 2-3单元03/06南向两房
      return {
        envelope: '6.00m × 10.70m',
        rooms: [
          { x: 76, y: 12, w: 22, h: 24, label: 'VRV', kind: 'vrv' },
          { x: 98, y: 12, w: 56, h: 28, label: '厨房', dim: '2.3×2.4m', kind: 'kitchen' },
          { x: 30, y: 34, w: 68, h: 32, label: '卧室(2)', dim: '2.2×2.35m', kind: 'bed' },
          { x: 30, y: 66, w: 46, h: 26, label: '卫生间', dim: '2.2m明卫', kind: 'bath' },
          { x: 30, y: 92, w: 68, h: 46, label: '卧室(1)', dim: '2.95×3.95m', kind: 'bed' },
          { x: 98, y: 40, w: 68, h: 74, label: '餐客一体厅', dim: '3.05×6.2m', kind: 'living' },
          { x: 98, y: 114, w: 68, h: 24, label: '南向阳台', dim: '3.05×1.8m', kind: 'balcony' },
        ],
      };

    case 'J-1':
    case 'J-2':
      // 6.90m × 9.20m 1-3单元04/05双南向两房
      return {
        envelope: '6.90m × 9.20m',
        rooms: [
          { x: 58, y: 14, w: 72, h: 24, label: 'L型厨房', dim: '3.25×1.7m', kind: 'kitchen' },
          { x: 98, y: 38, w: 56, h: 24, label: '卫生间', dim: '1.7m干湿', kind: 'bath' },
          { x: 98, y: 62, w: 74, h: 30, label: '卧室(2)', dim: '3.05×2.2m', kind: 'bed' },
          { x: 98, y: 92, w: 74, h: 44, label: '卧室(1)', dim: '3.05×3.6m', kind: 'bed' },
          { x: 116, y: 124, w: 36, h: 12, label: 'VRV', kind: 'vrv' },
          { x: 26, y: 38, w: 72, h: 74, label: '餐客一体厅', dim: '3.05×5.75m', kind: 'living' },
          { x: 26, y: 112, w: 72, h: 24, label: '南向阳台', dim: '3.05×1.75m', kind: 'balcony' },
        ],
      };

    case 'K':
      // 6.10m × 10.70m 1栋1单元03/06专属官方无障碍两房 (共64套)
      return {
        envelope: '6.10m × 10.70m',
        accessibleCircle: [56, 74],
        rooms: [
          { x: 74, y: 12, w: 22, h: 26, label: 'VRV', kind: 'vrv' },
          { x: 96, y: 12, w: 48, h: 30, label: '无障碍厨', dim: '2.4×2.6m', kind: 'kitchen' },
          { x: 26, y: 38, w: 70, h: 26, label: '卧室(2)', dim: '2.15m次卧', kind: 'bed' },
          { x: 26, y: 64, w: 60, h: 24, label: '无障碍卫', dim: '1.85m扶手', kind: 'bath' },
          { x: 26, y: 88, w: 78, h: 50, label: '无障碍主卧', dim: '3.45×4.1m', kind: 'bed' },
          { x: 104, y: 42, w: 64, h: 70, label: '宽敞客餐厅', dim: '2.65×5.95m', kind: 'living' },
          { x: 104, y: 112, w: 64, h: 26, label: '无障碍阳台', dim: '2.65×2.0m', kind: 'balcony' },
        ],
      };
  }
}

const ROOM_STYLE: Record<RoomRect['kind'], { fill: string; stroke: string; text: string }> = {
  living: { fill: 'rgba(223,185,122,0.13)', stroke: 'rgba(223,185,122,0.48)', text: '#f7f3eb' },
  bed: { fill: 'rgba(255,255,255,0.04)', stroke: 'rgba(255,255,255,0.25)', text: '#e2e8f0' },
  balcony: { fill: 'rgba(70,184,156,0.2)', stroke: '#46b89c', text: '#9cf0da' },
  kitchen: { fill: 'rgba(94,168,230,0.14)', stroke: 'rgba(94,168,230,0.45)', text: '#c2e0fc' },
  bath: { fill: 'rgba(182,148,238,0.13)', stroke: 'rgba(182,148,238,0.42)', text: '#e2d4fc' },
  vrv: { fill: 'rgba(148,163,184,0.14)', stroke: 'rgba(148,163,184,0.45)', text: '#94a3b8' },
};

export const FloorPlanDiagram: React.FC<FloorPlanDiagramProps> = ({
  tower,
  selectedCode,
  onSelectCode,
  onOpenBlueprint,
}) => {
  const activeApt: ApartmentSpec = tower.apartments[selectedCode];
  const rotDeg = Math.round((-tower.rotationY * 180) / Math.PI);
  const roomSpec = getOfficialRoomBoxes(activeApt.planType);

  // Project true 3D local [x, z] footprint coordinates onto 200×156 SVG canvas
  const scale = tower.towerShape === 'h-wing' ? 4.35 : 3.35;
  const cx = 100;
  const cy = 79;

  return (
    <div className="floorplan-box">
      <div className="floorplan-grid">
        {/* Left: True Morphology 01–08 Key Plan (H-Wing / 45° Pinwheel / Unit-8 Pinwheel!) */}
        <div className="keyplan-card">
          <div className="keyplan-head">
            <span>
              {tower.towerShape === 'h-wing'
                ? '工字双翼落位'
                : tower.towerShape === 'pinwheel-45'
                ? '45°风车四翼落位'
                : '错位四翼落位'}
            </span>
            <span className="mono-num">3梯8户</span>
          </div>

          <svg
            viewBox="0 0 200 158"
            className="keyplan-svg"
            role="img"
            aria-label={`${tower.name}标准层01至08户真实轮廓分布图`}
          >
            {/* Compass North Arrow adjusted to tower rotation */}
            <g transform={`translate(182, 18) rotate(${rotDeg})`}>
              <circle
                cx="0"
                cy="0"
                r="10"
                fill="rgba(255,255,255,0.04)"
                stroke="rgba(223,185,122,0.4)"
              />
              <polygon points="0,-7.5 3.2,3.8 0,1.4 -3.2,3.8" fill="#dfb97a" />
            </g>

            {/* Central Elevator Core (45° diamond on Units 4-7, orthogonal on Units 1-3 & 8!) */}
            <g
              transform={`translate(${cx + tower.coreSpec.pos[0] * scale}, ${
                cy + tower.coreSpec.pos[1] * scale
              }) rotate(${(tower.coreSpec.rotY * 180) / Math.PI})`}
            >
              <rect
                x={(-tower.coreSpec.size[0] * scale) / 2}
                y={(-tower.coreSpec.size[1] * scale) / 2}
                width={tower.coreSpec.size[0] * scale}
                height={tower.coreSpec.size[1] * scale}
                rx="2.5"
                fill="rgba(255,255,255,0.08)"
                stroke="rgba(255,255,255,0.22)"
              />
            </g>

            {(['01', '02', '03', '04', '05', '06', '07', '08'] as ApartmentCode[]).map((code) => {
              const spec = tower.apartments[code];
              const blk = spec.wingBlock;
              const rx = cx + (blk.pos[0] - blk.size[0] / 2) * scale;
              const ry = cy + (blk.pos[1] - blk.size[1] / 2) * scale;
              const rw = blk.size[0] * scale;
              const rh = blk.size[1] * scale;
              const bx = cx + (blk.balconyOffset[0] - blk.balconySize[0] / 2) * scale;
              const by = cy + (blk.balconyOffset[1] - blk.balconySize[1] / 2) * scale;
              const bw = Math.max(2.2, blk.balconySize[0] * scale);
              const bh = Math.max(2.2, blk.balconySize[1] * scale);
              const isSelected = code === selectedCode;

              return (
                <g
                  key={code}
                  className="keyplan-cell"
                  onClick={() => onSelectCode(code)}
                >
                  {/* Balcony Tip Indicator */}
                  <rect
                    x={bx}
                    y={by}
                    width={bw}
                    height={bh}
                    fill={isSelected ? '#46b89c' : 'rgba(70,184,156,0.45)'}
                  />
                  {/* Apartment Wing Polygon */}
                  <rect
                    x={rx}
                    y={ry}
                    width={rw}
                    height={rh}
                    rx="2.5"
                    fill={isSelected ? 'rgba(223, 185, 122, 0.4)' : `${spec.colorTag}66`}
                    stroke={isSelected ? '#ffe09e' : spec.colorTag}
                    strokeWidth={isSelected ? 1.9 : 1.05}
                  />
                  <text
                    x={rx + rw / 2}
                    y={ry + rh / 2 - 2}
                    textAnchor="middle"
                    fill="#ffffff"
                    fontSize="9.2"
                    fontWeight="700"
                  >
                    {code}·{spec.planType}
                  </text>
                  <text
                    x={rx + rw / 2}
                    y={ry + rh / 2 + 8}
                    textAnchor="middle"
                    fill="#e2e8f0"
                    fontSize="7.3"
                  >
                    {Math.round(spec.grossAreaSqm)}㎡
                  </text>
                </g>
              );
            })}
          </svg>

          <button
            type="button"
            className="cad-inline-link-btn"
            onClick={() =>
              onOpenBlueprint(
                tower.standardFloorBlueprintImg,
                `${tower.name} ·《售房说明书》官方标准层平面图`,
                `${tower.towerShapeLabel}（总套数 ${tower.totalHouseholds} 套 · 分布楼层 ${activeApt.floorDistribution}）。`
              )
            }
          >
            <FileSearch size={12.5} />
            <span>查看本单元官方标准层图</span>
          </button>
        </div>

        {/* Right: Official Room-by-Room CAD Floorplan for Type A..K */}
        <div className="keyplan-card">
          <div className="keyplan-head">
            <span>{activeApt.planType}户型房间格局</span>
            <span className="mono-num">{roomSpec.envelope}</span>
          </div>

          <svg
            viewBox="0 0 200 158"
            className="roomplan-svg"
            role="img"
            aria-label={`${activeApt.planType}户型真实房间尺寸图`}
          >
            {roomSpec.rooms.map((rm, idx) => {
              const st = ROOM_STYLE[rm.kind];
              return (
                <g key={idx}>
                  <rect
                    x={rm.x}
                    y={rm.y}
                    width={rm.w}
                    height={rm.h}
                    rx="2"
                    fill={st.fill}
                    stroke={st.stroke}
                    strokeWidth="1.15"
                    strokeDasharray={rm.kind === 'vrv' ? '2.5 1.8' : undefined}
                  />
                  <text
                    x={rm.x + rm.w / 2}
                    y={rm.y + rm.h / 2 - (rm.dim ? 2 : -3)}
                    textAnchor="middle"
                    fill={st.text}
                    fontSize={rm.kind === 'vrv' ? '7.2' : '8.2'}
                    fontWeight="600"
                  >
                    {rm.label}
                  </text>
                  {rm.dim && (
                    <text
                      x={rm.x + rm.w / 2}
                      y={rm.y + rm.h / 2 + 8.5}
                      textAnchor="middle"
                      fill="#9fb0c3"
                      fontSize="6.9"
                    >
                      {rm.dim}
                    </text>
                  )}
                </g>
              );
            })}

            {roomSpec.accessibleCircle && (
              <circle
                cx={roomSpec.accessibleCircle[0]}
                cy={roomSpec.accessibleCircle[1]}
                r="9"
                fill="none"
                stroke="#4fd1c5"
                strokeWidth="1.1"
                strokeDasharray="2.5 2"
              />
            )}
          </svg>

          <button
            type="button"
            className="cad-inline-link-btn"
            onClick={() =>
              onOpenBlueprint(
                activeApt.blueprintImg,
                `${tower.name} ${activeApt.code}户（${activeApt.planType}户型）官方 CAD 尺寸详图`,
                `建筑面积 ${activeApt.grossAreaSqm.toFixed(2)}㎡ · 套内面积 ${activeApt.usableAreaSqm.toFixed(
                  2
                )}㎡ · 使用率 ${activeApt.efficiencyRate} · 分布于 ${activeApt.floorDistribution}。`
              )
            }
          >
            <FileSearch size={12.5} />
            <span>查看 {activeApt.planType} 户型官方 CAD 详图</span>
          </button>
        </div>
      </div>
    </div>
  );
};
