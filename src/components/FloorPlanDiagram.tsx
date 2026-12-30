import React from 'react';
import { ApartmentCode, ApartmentSpec, TowerUnitSpec } from '../data/communityData';

interface FloorPlanDiagramProps {
  tower: TowerUnitSpec;
  selectedCode: ApartmentCode;
  onSelectCode: (code: ApartmentCode) => void;
}

const KEY_PLAN_RECTS: Record<
  ApartmentCode,
  { x: number; y: number; w: number; h: number }
> = {
  '01': { x: 18, y: 14, w: 50, h: 36 },
  '02': { x: 12, y: 54, w: 48, h: 36 },
  '03': { x: 14, y: 94, w: 44, h: 42 },
  '04': { x: 60, y: 98, w: 36, h: 38 },
  '05': { x: 104, y: 98, w: 36, h: 38 },
  '06': { x: 142, y: 94, w: 44, h: 42 },
  '07': { x: 140, y: 54, w: 48, h: 36 },
  '08': { x: 132, y: 14, w: 50, h: 36 },
};

export const FloorPlanDiagram: React.FC<FloorPlanDiagramProps> = ({
  tower,
  selectedCode,
  onSelectCode,
}) => {
  const activeApt: ApartmentSpec = tower.apartments[selectedCode];
  const rotDeg = Math.round((-tower.rotationY * 180) / Math.PI);

  return (
    <div className="floorplan-box">
      <div className="floorplan-grid">
        {/* Left: Interactive Butterfly 01-08 Key Plan */}
        <div className="keyplan-card">
          <div className="keyplan-head">
            <span>蝶式标准层（点选户号）</span>
            <span className="mono-num">2梯8户</span>
          </div>
          <svg viewBox="0 0 200 152" className="keyplan-svg" role="img" aria-label="标准层01至08户分布图">
            {/* Compass North Arrow adjusted to tower rotation */}
            <g transform={`translate(100, 26) rotate(${rotDeg})`}>
              <circle cx="0" cy="0" r="11" fill="rgba(255,255,255,0.04)" stroke="rgba(223,185,122,0.35)" />
              <polygon points="0,-8 3.5,4 0,1.5 -3.5,4" fill="#dfb97a" />
            </g>

            {/* Central Elevator Core & Corridor */}
            <rect
              x="64"
              y="52"
              width="72"
              height="40"
              rx="4"
              fill="rgba(255,255,255,0.07)"
              stroke="rgba(255,255,255,0.18)"
            />
            <text x="100" y="75" textAnchor="middle" fill="#9aa8b8" fontSize="9">
              核心筒电梯厅
            </text>

            {(Object.keys(KEY_PLAN_RECTS) as ApartmentCode[]).map((code) => {
              const r = KEY_PLAN_RECTS[code];
              const spec = tower.apartments[code];
              const isSelected = code === selectedCode;
              return (
                <g
                  key={code}
                  className="keyplan-cell"
                  onClick={() => onSelectCode(code)}
                >
                  <rect
                    x={r.x}
                    y={r.y}
                    width={r.w}
                    height={r.h}
                    rx="4"
                    fill={isSelected ? 'rgba(223, 185, 122, 0.34)' : `${spec.colorTag}44`}
                    stroke={isSelected ? '#f3ca7e' : spec.colorTag}
                    strokeWidth={isSelected ? 2 : 1.1}
                  />
                  <text
                    x={r.x + r.w / 2}
                    y={r.y + r.h / 2 - 2}
                    textAnchor="middle"
                    fill="#f7f4ee"
                    fontSize="10.5"
                    fontWeight="700"
                  >
                    {code}
                  </text>
                  <text
                    x={r.x + r.w / 2}
                    y={r.y + r.h / 2 + 10}
                    textAnchor="middle"
                    fill="#cbd5e1"
                    fontSize="8"
                  >
                    {spec.areaSqm}㎡{spec.accessible ? '·无障' : ''}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        {/* Right: Architectural Room Layout Diagram for 70㎡ / 90㎡ / Accessible */}
        <div className="keyplan-card">
          <div className="keyplan-head">
            <span>空间格局示意</span>
            <span className="mono-num">约{activeApt.areaSqm}㎡</span>
          </div>
          {activeApt.areaSqm === 90 ? (
            <svg viewBox="0 0 200 152" className="roomplan-svg" role="img" aria-label="90平方米三房两厅一卫示意">
              <rect x="14" y="12" width="172" height="128" rx="4" fill="#131e2b" stroke="#dfb97a" strokeWidth="1.4" />
              {/* Living & Dining Vertical Hall */}
              <rect x="74" y="16" width="54" height="94" fill="rgba(223,185,122,0.1)" stroke="rgba(223,185,122,0.35)" />
              <text x="101" y="54" textAnchor="middle" fill="#f4f1ea" fontSize="9.5" fontWeight="600">餐客一体厅</text>
              <text x="101" y="67" textAnchor="middle" fill="#9aa8b8" fontSize="7.5">约3.6m开间</text>
              {/* Landscape Balcony */}
              <rect x="74" y="110" width="54" height="26" fill="rgba(70,184,156,0.18)" stroke="#46b89c" />
              <text x="101" y="126" textAnchor="middle" fill="#8ce3cd" fontSize="8.5">宽景阳台</text>
              {/* Master Bedroom */}
              <rect x="128" y="64" width="54" height="72" fill="rgba(255,255,255,0.04)" stroke="rgba(255,255,255,0.22)" />
              <text x="155" y="100" textAnchor="middle" fill="#e2e8f0" fontSize="9">主卧+飘窗</text>
              {/* Bedroom 2 */}
              <rect x="18" y="72" width="56" height="64" fill="rgba(255,255,255,0.04)" stroke="rgba(255,255,255,0.22)" />
              <text x="46" y="106" textAnchor="middle" fill="#e2e8f0" fontSize="8.5">阳光次卧</text>
              {/* Bedroom 3 / Study */}
              <rect x="128" y="16" width="54" height="48" fill="rgba(255,255,255,0.04)" stroke="rgba(255,255,255,0.22)" />
              <text x="155" y="43" textAnchor="middle" fill="#cbd5e1" fontSize="8.5">多功能房/书房</text>
              {/* Kitchen & Bath */}
              <rect x="18" y="16" width="56" height="28" fill="rgba(94,168,230,0.12)" stroke="rgba(94,168,230,0.4)" />
              <text x="46" y="33" textAnchor="middle" fill="#b8d9f8" fontSize="8">U型厨房</text>
              <rect x="18" y="44" width="56" height="28" fill="rgba(255,255,255,0.03)" stroke="rgba(255,255,255,0.2)" />
              <text x="46" y="61" textAnchor="middle" fill="#cbd5e1" fontSize="8">干湿分离卫</text>
            </svg>
          ) : (
            <svg viewBox="0 0 200 152" className="roomplan-svg" role="img" aria-label="70平方米两房两厅一卫示意">
              <rect x="20" y="12" width="160" height="128" rx="4" fill="#131e2b" stroke={activeApt.accessible ? '#4cb4c9' : '#dfb97a'} strokeWidth="1.4" />
              {/* Living & Dining */}
              <rect x="24" y="16" width="76" height="92" fill="rgba(223,185,122,0.1)" stroke="rgba(223,185,122,0.35)" />
              <text x="62" y="56" textAnchor="middle" fill="#f4f1ea" fontSize="9.5" fontWeight="600">餐客一体厅</text>
              <text x="62" y="70" textAnchor="middle" fill="#9aa8b8" fontSize="7.5">约3.4m面宽</text>
              {/* Balcony */}
              <rect x="24" y="108" width="76" height="28" fill="rgba(70,184,156,0.18)" stroke="#46b89c" />
              <text x="62" y="125" textAnchor="middle" fill="#8ce3cd" fontSize="8.5">景观阳台</text>
              {/* Master Bedroom */}
              <rect x="100" y="74" width="76" height="62" fill="rgba(255,255,255,0.04)" stroke="rgba(255,255,255,0.22)" />
              <text x="138" y="107" textAnchor="middle" fill="#e2e8f0" fontSize="9">全明主卧</text>
              {/* Second Bedroom */}
              <rect x="100" y="38" width="76" height="36" fill="rgba(255,255,255,0.04)" stroke="rgba(255,255,255,0.22)" />
              <text x="138" y="59" textAnchor="middle" fill="#e2e8f0" fontSize="8.5">方正次卧</text>
              {/* Kitchen & Accessible/Standard Bath */}
              <rect x="100" y="16" width="38" height="22" fill="rgba(94,168,230,0.12)" stroke="rgba(94,168,230,0.4)" />
              <text x="119" y="30" textAnchor="middle" fill="#b8d9f8" fontSize="7.5">精装厨</text>
              <rect x="138" y="16" width="38" height="22" fill={activeApt.accessible ? 'rgba(76,180,201,0.22)' : 'rgba(255,255,255,0.04)'} stroke={activeApt.accessible ? '#4cb4c9' : 'rgba(255,255,255,0.22)'} />
              <text x="157" y="30" textAnchor="middle" fill="#e2e8f0" fontSize="7.5">
                {activeApt.accessible ? '无障碍卫' : '明卫'}
              </text>
              {activeApt.accessible && (
                <circle cx="62" cy="88" r="11" fill="none" stroke="#4cb4c9" strokeDasharray="3 2" />
              )}
            </svg>
          )}
        </div>
      </div>
    </div>
  );
};
