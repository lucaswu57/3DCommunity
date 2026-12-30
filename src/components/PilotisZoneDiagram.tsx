import React, { useState } from 'react';
import { FileText, Sparkles } from 'lucide-react';
import { PilotisZoneSpec, TowerUnitSpec } from '../data/communityData';

interface PilotisZoneDiagramProps {
  tower: TowerUnitSpec;
  onOpenBlueprint: (src: string, title: string, note: string) => void;
}

export const PilotisZoneDiagram: React.FC<PilotisZoneDiagramProps> = ({
  tower,
  onOpenBlueprint,
}) => {
  const [activeZoneId, setActiveZoneId] = useState<string>(
    tower.pilotisZones[0]?.id || ''
  );

  const activeZone: PilotisZoneSpec | undefined =
    tower.pilotisZones.find((z) => z.id === activeZoneId) || tower.pilotisZones[0];

  const hasChessUpgrade = tower.pilotisZones.some((z) => z.upgradedFromChess);

  // Map localPos [-16..+16] meters into SVG [16..204]
  const toSvgX = (lx: number) => 110 + lx * 5.4;
  const toSvgY = (lz: number) => 92 + lz * 4.8;

  const lobbyBadgePos =
    tower.lobbySide === 'north'
      ? { x: 82, y: 12, w: 56, h: 20 }
      : tower.lobbySide === 'east'
      ? { x: 166, y: 80, w: 46, h: 24 }
      : { x: 82, y: 150, w: 56, h: 20 };

  return (
    <div className="pilotis-diagram-wrap">
      {hasChessUpgrade && (
        <div className="upgrade-notice-box">
          <Sparkles size={14} strokeWidth={1.8} />
          <span>已按最新规划变更：本单元原预设“棋牌室”已全部升级改造为“会客厅”</span>
        </div>
      )}

      <div className="keyplan-card">
        <div className="keyplan-head">
          <span>1F 架空层功能落位（点击色块看配置）</span>
          <span className="mono-num">编号 {tower.cadCode}</span>
        </div>

        <svg
          viewBox="0 0 220 182"
          className="pilotis-svg"
          role="img"
          aria-label={`${tower.name}首层架空层功能分区图`}
        >
          {/* Outer 1F Pilotis Slab Footprint */}
          <rect
            x="16"
            y="16"
            width="188"
            height="150"
            rx="8"
            fill="rgba(255,255,255,0.03)"
            stroke="rgba(223,185,122,0.28)"
            strokeDasharray="4 3"
          />

          {/* Central Elevator & Stair Core */}
          <rect
            x="80"
            y="68"
            width="60"
            height="46"
            rx="5"
            fill="rgba(255,255,255,0.08)"
            stroke="rgba(255,255,255,0.22)"
          />
          <text x="110" y="90" textAnchor="middle" fill="#cbd5e1" fontSize="8.5" fontWeight="600">
            电梯核心筒
          </text>
          <text x="110" y="102" textAnchor="middle" fill="#93a1b2" fontSize="7.2">
            2客梯+1无障碍梯
          </text>

          {/* Protruding CAD 新增大堂 Vestibule */}
          <rect
            x={lobbyBadgePos.x}
            y={lobbyBadgePos.y}
            width={lobbyBadgePos.w}
            height={lobbyBadgePos.h}
            rx="4"
            fill="rgba(223, 185, 122, 0.24)"
            stroke="#dfb97a"
            strokeWidth="1.2"
          />
          <text
            x={lobbyBadgePos.x + lobbyBadgePos.w / 2}
            y={lobbyBadgePos.y + lobbyBadgePos.h / 2 + 3}
            textAnchor="middle"
            fill="#fbe5be"
            fontSize="8"
            fontWeight="600"
          >
            新增大堂
          </text>

          {/* Functional Pan-Clubhouse Zones */}
          {tower.pilotisZones.map((zone) => {
            const cleanLabel = zone.name.replace('（原棋牌升级）', '');
            const minW = Math.max(46, cleanLabel.length * 8.2 + 10);
            const w = Math.max(minW, zone.size[0] * 5.0);
            const h = Math.max(32, zone.size[1] * 3.9);
            const cx = Math.min(204 - w / 2, Math.max(16 + w / 2, toSvgX(zone.localPos[0])));
            const cy = Math.min(164 - h / 2, Math.max(18 + h / 2, toSvgY(zone.localPos[1])));
            const isSel = activeZone?.id === zone.id;

            return (
              <g
                key={zone.id}
                className="keyplan-cell"
                onClick={() => setActiveZoneId(zone.id)}
              >
                <rect
                  x={cx - w / 2}
                  y={cy - h / 2}
                  width={w}
                  height={h}
                  rx="6"
                  fill={isSel ? `${zone.color}88` : `${zone.color}4d`}
                  stroke={isSel ? '#fff3d6' : zone.color}
                  strokeWidth={isSel ? 2 : 1.3}
                />
                <text
                  x={cx}
                  y={cy + (zone.upgradedFromChess ? -2 : 3)}
                  textAnchor="middle"
                  fill="#ffffff"
                  fontSize="7.8"
                  fontWeight="700"
                >
                  {cleanLabel}
                </text>
                {zone.upgradedFromChess && (
                  <text
                    x={cx}
                    y={cy + 9}
                    textAnchor="middle"
                    fill="#ffe5a3"
                    fontSize="6.6"
                  >
                    原棋牌室升级
                  </text>
                )}
              </g>
            );
          })}
        </svg>

        {activeZone && (
          <div className="active-zone-readout">
            <div className="active-zone-title">
              <span
                className="pilotis-3d-dot"
                style={{ backgroundColor: activeZone.color }}
              />
              <strong>{activeZone.name}</strong>
            </div>
            <p className="muted-copy" style={{ margin: '4px 0 0' }}>
              {activeZone.details}
            </p>
          </div>
        )}
      </div>

      <button
        type="button"
        className="secondary-blueprint-btn"
        onClick={() =>
          onOpenBlueprint(
            tower.pilotisBlueprintImg,
            `${tower.name}（${tower.cadCode}）首层架空层 CAD 平面详图`,
            hasChessUpgrade
              ? '注：按最新公区落位方案，原CAD底图中的“棋牌室/棋牌区”已全部取消并升级为邻里“会客厅”。'
              : '对应最新归档《熙府A地块架空层平面图最新.pdf》分单元详图。'
          )
        }
      >
        <FileText size={14.5} strokeWidth={1.8} />
        <span>查看本单元高清架空层 CAD 平面图</span>
      </button>
    </div>
  );
};
