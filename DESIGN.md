# Design System — 深铁熙府 A 地块三维数字孪生沙盘

## Physical Scene & Color Strategy

业主与访客在桌面或移动浏览器中操作全屏三维建筑沙盘，日间观察赤湾山翠绿山脊、伶仃洋海面与米白香槟色阶梯立面的日照阴影，夜间观察深蓝暮空下的琥珀暖金竖向灯带与屋顶发光格栅。

采用 **Restrained Architectural Slate & Champagne** 策略：三维视口占满 100% 画布作为视觉主体；控制面板采用深青石板色（`#0f1720` / `rgba(15, 23, 32, 0.86)`）与温润香槟金（`#d8b278`）、山海青绿（`#3ba58b`）构建高对比度建筑仪器级（Operate Mode）浮层界面，确保在明亮白昼天空与深邃夜景两套三维背景下均具备 ≥ 7:1 的正文对比度。

## Color Tokens

- `--bg-canvas`: `#0b1219`
- `--surface-panel`: `rgba(14, 22, 31, 0.88)`
- `--surface-elevated`: `#162231`
- `--surface-subtle`: `#1d2c3f`
- `--border-hairline`: `rgba(216, 178, 120, 0.22)`
- `--border-strong`: `rgba(216, 178, 120, 0.52)`
- `--text-primary`: `#f4f1ea`
- `--text-secondary`: `#c2cbd6`
- `--text-muted`: `#8d9bab`
- `--accent-champagne`: `#dfb97a`
- `--accent-champagne-soft`: `rgba(223, 185, 122, 0.16)`
- `--accent-jade`: `#46b89c`
- `--accent-coral`: `#e07b67`
- `--accent-sky`: `#5ea8e6`

## Typography

- **UI & Chinese Body**: `"Noto Sans SC", "PingFang SC", "Microsoft YaHei UI", sans-serif`
- **Coordinates, Elevation, Solar Time & Tabular Metrics**: `"JetBrains Mono", monospace` (`font-variant-numeric: tabular-nums`)
- **Scale**:
  - Title: `1.125rem` (`18px`), weight `700`, tracking `-0.01em`
  - Panel Heading: `0.95rem` (`15.2px`), weight `600`
  - Body: `0.85rem` (`13.6px`), line-height `1.6`
  - Metadata / Numeric Readout: `0.78rem` (`12.5px`), tabular numerals

## Spatial & Component Rules

- 全屏 WebGL 三维视口始终为第一层级，所有 HUD 浮层沿视口四周克制锚定，留出中央 ≥ 72% 纯净建筑与园林交互区。
- 控件采用完整闭合的 `1px` 细边框与偏移柔和阴影（`0 18px 42px -14px rgba(4, 9, 15, 0.68)`），不使用单侧色条边框、渐变文字或眉标（eyebrow）。
- 所有图标统一采用 `1.75px` 线宽的矢量图标与自绘建筑朝向罗盘/户型矢量平面图。
