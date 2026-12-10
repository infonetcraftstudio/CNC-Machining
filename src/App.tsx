import { Component, useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { DispatchDrawer, type DrawerTab } from './components/DispatchDrawer';
import { SpatialHud } from './components/SpatialHud';
import { SpatialViewport3D } from './components/SpatialViewport3D';
import {
  SPATIAL_ZONES,
  type ShaderViewMode,
  type ZoneId,
} from './data/cncData';

class AppErrorBoundary extends Component<
  { children: ReactNode },
  { hasError: boolean }
> {
  constructor(props: { children: ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex h-screen w-screen items-center justify-center bg-[#07090C] p-6 text-center text-white">
          <div className="max-w-md rounded-xl border border-white/15 bg-[#0B0F16] p-8">
            <h2 className="font-display text-xl font-bold">3D Spatial Context Reset</h2>
            <p className="mt-2 text-sm text-[#94A3B8]">
              Reload to re-initialize the interactive WebGL precision machining facility.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-4 rounded bg-[#FF5500] px-4 py-2 font-mono text-xs font-semibold text-white"
            >
              Reload 3D World
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  const [scrollT, setScrollT] = useState(0);
  const [shaderMode, setShaderMode] = useState<ShaderViewMode>('pbr');
  const [explodeAssembly, setExplodeAssembly] = useState(true);
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [hudMinimized, setHudMinimized] = useState(false);
  const [orbitResetKey, setOrbitResetKey] = useState(0);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerTab, setDrawerTab] = useState<DrawerTab>('quote');
  const [drawerMaterialId, setDrawerMaterialId] = useState<string | undefined>(undefined);
  const [drawerHotspotId, setDrawerHotspotId] = useState<string | undefined>(undefined);

  const [telemetry, setTelemetry] = useState({
    x: 142.084,
    y: -48.21,
    z: 0.005,
    rpm: 24000,
  });

  // Derive active zone from nearest spline waypoint
  const activeZoneId: ZoneId = useMemo(() => {
    let closest = SPATIAL_ZONES[0];
    let minDiff = Infinity;
    for (const z of SPATIAL_ZONES) {
      const d = Math.abs(scrollT - z.splineT);
      if (d < minDiff) {
        minDiff = d;
        closest = z;
      }
    }
    return closest.id;
  }, [scrollT]);

  const handleScrollDelta = useCallback((deltaT: number) => {
    setSelectedItemId(null);
    setScrollT((prev) => Math.min(1, Math.max(0, prev + deltaT)));
  }, []);

  const handleJumpToZone = useCallback((zone: ZoneId) => {
    const target = SPATIAL_ZONES.find((z) => z.id === zone);
    if (!target) return;
    setSelectedItemId(null);
    setScrollT(target.splineT);
    setOrbitResetKey((k) => k + 1);
  }, []);

  const handleSelectItem = useCallback((id: string | null, zone: ZoneId) => {
    const target = SPATIAL_ZONES.find((z) => z.id === zone);
    if (target) {
      setScrollT(target.splineT);
    }
    setSelectedItemId(id);
  }, []);

  const handleOpenDrawer = useCallback(
    (tab: DrawerTab, opts?: { materialId?: string; hotspotId?: string }) => {
      setDrawerTab(tab);
      setDrawerMaterialId(opts?.materialId);
      setDrawerHotspotId(opts?.hotspotId);
      setDrawerOpen(true);
    },
    [],
  );

  // Keyboard shortcuts: H toggles HUD, ArrowRight/Left steps zones
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) {
        return;
      }
      if (e.key === 'h' || e.key === 'H') {
        setHudMinimized((v) => !v);
      } else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
        const idx = SPATIAL_ZONES.findIndex((z) => z.id === activeZoneId);
        if (idx < SPATIAL_ZONES.length - 1) {
          handleJumpToZone(SPATIAL_ZONES[idx + 1].id);
        }
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
        const idx = SPATIAL_ZONES.findIndex((z) => z.id === activeZoneId);
        if (idx > 0) {
          handleJumpToZone(SPATIAL_ZONES[idx - 1].id);
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeZoneId, handleJumpToZone]);

  return (
    <AppErrorBoundary>
      <div className="relative h-screen w-screen overflow-hidden bg-[#07090C] text-[#F1F5F9]">
        <SpatialViewport3D
          targetScrollT={scrollT}
          onScrollDelta={handleScrollDelta}
          activeZone={activeZoneId}
          shaderMode={shaderMode}
          explodeAssembly={explodeAssembly}
          selectedItemId={selectedItemId}
          onSelectItem={handleSelectItem}
          onTelemetryTick={setTelemetry}
          drawerOpen={drawerOpen}
          orbitResetKey={orbitResetKey}
        />

        <SpatialHud
          scrollT={scrollT}
          activeZoneId={activeZoneId}
          onJumpToZone={handleJumpToZone}
          shaderMode={shaderMode}
          onShaderModeChange={setShaderMode}
          explodeAssembly={explodeAssembly}
          onToggleExplode={() => setExplodeAssembly((v) => !v)}
          selectedItemId={selectedItemId}
          onClearSelectedItem={() => setSelectedItemId(null)}
          onResetOrbit={() => {
            setSelectedItemId(null);
            setOrbitResetKey((k) => k + 1);
          }}
          telemetry={telemetry}
          hudMinimized={hudMinimized}
          onToggleHudMinimized={() => setHudMinimized((v) => !v)}
          onOpenDrawer={handleOpenDrawer}
        />

        <DispatchDrawer
          key={`${drawerTab}-${drawerMaterialId ?? ''}-${drawerHotspotId ?? ''}-${drawerOpen}`}
          open={drawerOpen}
          initialTab={drawerTab}
          preselectedMaterialId={drawerMaterialId}
          preselectedHotspotId={drawerHotspotId}
          onClose={() => setDrawerOpen(false)}
        />
      </div>
    </AppErrorBoundary>
  );
}
