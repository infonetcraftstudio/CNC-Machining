import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Layers,
  Plus,
  RotateCcw,
} from 'lucide-react';
import {
  CMM_MATERIAL_BLOCKS,
  EXPLODED_PARTS,
  SPATIAL_ZONES,
  XRAY_HOTSPOTS,
  type ShaderViewMode,
  type ZoneId,
} from '../data/cncData';
import type { DrawerTab } from './DispatchDrawer';

interface SpatialHudProps {
  scrollT: number;
  activeZoneId: ZoneId;
  onJumpToZone: (zone: ZoneId) => void;
  shaderMode: ShaderViewMode;
  onShaderModeChange: (mode: ShaderViewMode) => void;
  explodeAssembly: boolean;
  onToggleExplode: () => void;
  selectedItemId: string | null;
  onClearSelectedItem: () => void;
  onResetOrbit: () => void;
  telemetry: { x: number; y: number; z: number; rpm: number };
  hudMinimized: boolean;
  onToggleHudMinimized: () => void;
  onOpenDrawer: (tab: DrawerTab, opts?: { materialId?: string; hotspotId?: string }) => void;
}

export function SpatialHud({
  scrollT,
  activeZoneId,
  onJumpToZone,
  shaderMode,
  onShaderModeChange,
  explodeAssembly,
  onToggleExplode,
  selectedItemId,
  onClearSelectedItem,
  onResetOrbit,
  telemetry,
  hudMinimized,
  onToggleHudMinimized,
  onOpenDrawer,
}: SpatialHudProps) {
  const activeZone =
    SPATIAL_ZONES.find((z) => z.id === activeZoneId) ?? SPATIAL_ZONES[0];

  const selectedPart = EXPLODED_PARTS.find((p) => p.id === selectedItemId);
  const selectedHotspot = XRAY_HOTSPOTS.find((h) => h.id === selectedItemId);
  const selectedMaterial = CMM_MATERIAL_BLOCKS.find((m) => m.id === selectedItemId);

  const depthPct = Math.round(scrollT * 100);

  const stepZone = (dir: -1 | 1) => {
    const idx = SPATIAL_ZONES.findIndex((z) => z.id === activeZoneId);
    const next = Math.min(SPATIAL_ZONES.length - 1, Math.max(0, idx + dir));
    onJumpToZone(SPATIAL_ZONES[next].id);
  };

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between">
      {/* TOP HUD BAR */}
      <header className="pointer-events-auto border-b border-white/10 bg-[#07090C]/88 px-4 py-2.5 sm:px-6">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3">
          {/* Logo + Active Zone Indicator */}
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => onJumpToZone('zone1')}
              className="flex items-center gap-2.5 text-left"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded border border-[#00F0FF]/40 bg-[#11161F] text-[#FF5500]">
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.2">
                  <circle cx="12" cy="12" r="7" />
                  <path d="M12 2v4M12 18v4M2 12h4M18 12h4" />
                  <circle cx="12" cy="12" r="2" fill="currentColor" />
                </svg>
              </span>
              <span className="font-display text-sm font-bold tracking-wide text-white sm:text-base whitespace-nowrap">
                VANGUARD CNC
              </span>
            </button>

            <span className="hidden font-mono text-xs text-[#00F0FF] lg:inline whitespace-nowrap">
              {activeZone.hudTag}
            </span>
          </div>

          {/* Quick-Jump Camera Waypoints [01]..[05] */}
          <nav className="hidden items-center gap-1 xl:flex" aria-label="3D Zone Waypoints">
            {SPATIAL_ZONES.map((z) => {
              const active = z.id === activeZoneId;
              return (
                <button
                  key={z.id}
                  type="button"
                  onClick={() => onJumpToZone(z.id)}
                  className={`rounded px-2.5 py-1 font-mono text-xs transition whitespace-nowrap ${
                    active
                      ? 'bg-[#00F0FF]/18 text-[#00F0FF] border border-[#00F0FF]/60'
                      : 'text-[#94A3B8] border border-transparent hover:border-white/15 hover:text-white'
                  }`}
                >
                  [{z.code}] {z.navLabel}
                </button>
              );
            })}
          </nav>

          {/* Shader Mode Switcher + Prominent Upload CAD / Book Service CTA */}
          <div className="flex items-center gap-2">
            <div className="hidden sm:flex items-center rounded border border-white/15 bg-[#0F141D] p-0.5">
              {(
                [
                  ['pbr', 'PBR'],
                  ['wireframe', 'CAD WIRE'],
                  ['thermal', 'THERMAL'],
                ] as const
              ).map(([mode, label]) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => onShaderModeChange(mode)}
                  className={`rounded px-2 py-1 font-mono text-[11px] font-medium transition whitespace-nowrap ${
                    shaderMode === mode
                      ? mode === 'thermal'
                        ? 'bg-[#FF5500] text-white'
                        : 'bg-[#00F0FF] text-[#07090C]'
                      : 'text-[#94A3B8] hover:text-white'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => onOpenDrawer('quote')}
              className="inline-flex items-center gap-1.5 rounded bg-[#FF5500] px-3 py-1.5 font-mono text-xs font-semibold text-white transition hover:bg-[#E04B00] whitespace-nowrap shrink-0"
            >
              <Plus className="h-3.5 w-3.5" />
              UPLOAD CAD / BOOK SERVICE
            </button>
          </div>
        </div>
      </header>

      {/* MIDDLE FLOATING ZONE CARD & SELECTED ITEM DIAGNOSTIC PANEL */}
      <div className="mx-auto flex w-full max-w-[1440px] flex-1 items-end justify-between px-4 py-4 sm:px-6">
        {!hudMinimized ? (
          <div className="pointer-events-auto w-full max-w-sm rounded-lg border border-white/15 bg-[#07090C]/90 p-5 shadow-2xl">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[11px] font-semibold text-[#00F0FF]">
                {activeZone.hudTag}
              </span>
              <button
                type="button"
                onClick={onToggleHudMinimized}
                className="inline-flex items-center gap-1 font-mono text-[11px] text-[#94A3B8] hover:text-white"
              >
                HIDE <ChevronDown className="h-3 w-3" />
              </button>
            </div>

            {/* Context Detail when User Clicks a 3D Part, Hotspot, or Material Block */}
            {selectedPart ? (
              <div className="mt-3">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs text-[#FF5500]">COMPONENT CALLOUT</span>
                  <button
                    type="button"
                    onClick={onClearSelectedItem}
                    className="font-mono text-[11px] text-[#94A3B8] hover:text-white"
                  >
                    ← Zone Overview
                  </button>
                </div>
                <h2 className="mt-1 font-display text-xl font-bold text-white">
                  {selectedPart.name}
                </h2>
                <p className="mt-1.5 text-xs leading-relaxed text-[#CBD5E1]">
                  {selectedPart.description}
                </p>
                <div className="mt-3 grid grid-cols-2 gap-2 border-t border-white/10 pt-3 font-mono text-xs">
                  <div>
                    <div className="text-[10px] text-[#94A3B8]">ALLOY</div>
                    <div className="text-white">{selectedPart.alloy}</div>
                  </div>
                  <div>
                    <div className="text-[10px] text-[#94A3B8]">TOLERANCE</div>
                    <div className="text-[#00F0FF]">{selectedPart.tolerance}</div>
                  </div>
                </div>
              </div>
            ) : selectedHotspot ? (
              <div className="mt-3">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs text-[#FF5500]">
                    DIAGNOSTIC // {selectedHotspot.code}
                  </span>
                  <button
                    type="button"
                    onClick={onClearSelectedItem}
                    className="font-mono text-[11px] text-[#94A3B8] hover:text-white"
                  >
                    ← Back
                  </button>
                </div>
                <h2 className="mt-1 font-display text-xl font-bold text-white">
                  {selectedHotspot.label}
                </h2>
                <p className="mt-1.5 text-xs leading-relaxed text-[#CBD5E1]">
                  {selectedHotspot.description}
                </p>
                <div className="mt-3 space-y-1.5 border-t border-white/10 pt-3 font-mono text-xs">
                  {selectedHotspot.specs.map((s) => (
                    <div key={s.label} className="flex justify-between">
                      <span className="text-[#94A3B8]">{s.label}</span>
                      <span className="text-white">{s.value}</span>
                    </div>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => onOpenDrawer('repair', { hotspotId: selectedHotspot.id })}
                  className="mt-4 w-full rounded bg-[#00F0FF] py-2 font-mono text-xs font-semibold text-[#07090C]"
                >
                  Schedule {selectedHotspot.repairAction}
                </button>
              </div>
            ) : selectedMaterial ? (
              <div className="mt-3">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs text-[#00F0FF]">
                    SPECIMEN // {selectedMaterial.shortCode}
                  </span>
                  <button
                    type="button"
                    onClick={onClearSelectedItem}
                    className="font-mono text-[11px] text-[#94A3B8] hover:text-white"
                  >
                    ← All Blocks
                  </button>
                </div>
                <h2 className="mt-1 font-display text-xl font-bold text-white">
                  {selectedMaterial.name}
                </h2>
                <p className="mt-1.5 text-xs leading-relaxed text-[#CBD5E1]">
                  {selectedMaterial.notes}
                </p>
                <div className="mt-3 space-y-1.5 border-t border-white/10 pt-3 font-mono text-xs">
                  <div className="flex justify-between">
                    <span className="text-[#94A3B8]">Machinability</span>
                    <span className="text-white">{selectedMaterial.machinability}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#94A3B8]">Surface Finish</span>
                    <span className="text-[#00F0FF]">{selectedMaterial.surfaceFinish}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#94A3B8]">Stock Status</span>
                    <span className="text-[#10B981]">{selectedMaterial.stockStatus}</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenDrawer('quote', { materialId: selectedMaterial.id })}
                  className="mt-4 w-full rounded bg-[#FF5500] py-2 font-mono text-xs font-semibold text-white"
                >
                  Quote Part in {selectedMaterial.shortCode}
                </button>
              </div>
            ) : (
              /* Default Zone Headline & Controls */
              <div className="mt-2.5">
                <h1 className="font-display text-xl font-bold tracking-tight text-white sm:text-2xl">
                  {activeZone.title}
                </h1>
                <p className="mt-2 text-xs leading-relaxed text-[#CBD5E1]">
                  {activeZone.subtitle}
                </p>

                <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-white/10 pt-3">
                  {activeZoneId === 'zone2' && (
                    <button
                      type="button"
                      onClick={onToggleExplode}
                      className="inline-flex items-center gap-1.5 rounded border border-[#00F0FF]/50 bg-[#00F0FF]/15 px-3 py-1.5 font-mono text-xs font-semibold text-[#00F0FF]"
                    >
                      <Layers className="h-3.5 w-3.5" />
                      {explodeAssembly ? 'Collapse Assembly' : 'Explode Assembly'}
                    </button>
                  )}

                  {activeZoneId === 'zone3' && (
                    <button
                      type="button"
                      onClick={() => onOpenDrawer('repair')}
                      className="rounded bg-[#00F0FF] px-3 py-1.5 font-mono text-xs font-semibold text-[#07090C]"
                    >
                      Book Field Service
                    </button>
                  )}

                  {activeZoneId === 'zone5' && (
                    <button
                      type="button"
                      onClick={() => onOpenDrawer('quote')}
                      className="rounded bg-[#FF5500] px-3 py-1.5 font-mono text-xs font-semibold text-white"
                    >
                      Launch CAD Quote Terminal
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={onResetOrbit}
                    className="inline-flex items-center gap-1 rounded border border-white/15 bg-[#11161F] px-2.5 py-1.5 font-mono text-xs text-[#CBD5E1] hover:border-white/35"
                    title="Re-center camera onto spline rail"
                  >
                    <RotateCcw className="h-3 w-3" />
                    Snap Rail
                  </button>
                </div>
              </div>
            )}
          </div>
        ) : (
          <button
            type="button"
            onClick={onToggleHudMinimized}
            className="pointer-events-auto inline-flex items-center gap-1.5 rounded border border-white/15 bg-[#07090C]/90 px-3 py-1.5 font-mono text-xs text-white hover:border-[#00F0FF]"
          >
            <ChevronUp className="h-3.5 w-3.5 text-[#00F0FF]" />
            SHOW HUD (H)
          </button>
        )}
      </div>

      {/* BOTTOM TELEMETRY CORNER WIDGET + SCROLL DEPTH GAUGE */}
      <footer className="pointer-events-auto border-t border-white/10 bg-[#07090C]/90 px-4 py-2.5 sm:px-6">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 font-mono text-xs">
          {/* Live Simulated 3D Coordinates & Spindle RPM */}
          <div className="flex flex-wrap items-center gap-4 tabular-nums">
            <div className="flex items-center gap-2 text-[#CBD5E1]">
              <span className="text-[#00F0FF]">X:</span>
              <span>{telemetry.x.toFixed(3)}</span>
              <span className="text-[#00F0FF]">Y:</span>
              <span>{telemetry.y.toFixed(3)}</span>
              <span className="text-[#00F0FF]">Z:</span>
              <span>{telemetry.z.toFixed(3)}</span>
            </div>
            <div className="hidden md:flex items-center gap-1.5 text-[#FF5500]">
              <span>SPINDLE:</span>
              <span>{telemetry.rpm.toLocaleString()} RPM</span>
            </div>
          </div>

          {/* Scroll Depth Progress Gauge + Prev/Next Rail Buttons */}
          <div className="flex items-center gap-3">
            <div className="hidden sm:flex items-center gap-2">
              <span className="text-[11px] text-[#94A3B8]">RAIL DEPTH</span>
              <div className="h-1.5 w-28 overflow-hidden rounded-full bg-[#1E293B]">
                <div
                  className="h-full bg-[#00F0FF] transition-all duration-150"
                  style={{ width: `${depthPct}%` }}
                />
              </div>
              <span className="w-9 text-right tabular-nums text-[#00F0FF]">{depthPct}%</span>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => stepZone(-1)}
                disabled={activeZoneId === 'zone1'}
                className="flex h-7 w-7 items-center justify-center rounded border border-white/15 bg-[#11161F] text-white disabled:opacity-35 hover:border-[#00F0FF]"
                aria-label="Previous 3D Zone"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => stepZone(1)}
                disabled={activeZoneId === 'zone5'}
                className="flex h-7 w-7 items-center justify-center rounded border border-white/15 bg-[#11161F] text-white disabled:opacity-35 hover:border-[#00F0FF]"
                aria-label="Next 3D Zone"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
