import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { ShaderViewMode, ZoneId } from '../data/cncData';
import {
  buildCncSpatialWorld,
  type CncSpatialWorld,
  type SpatialAnchor,
} from '../three/cncModels';
import { createCadFloorTexture } from '../three/proceduralTextures';

export interface SpatialViewport3DProps {
  targetScrollT: number;
  onScrollDelta: (deltaT: number) => void;
  activeZone: ZoneId;
  shaderMode: ShaderViewMode;
  explodeAssembly: boolean;
  selectedItemId: string | null;
  onSelectItem: (id: string | null, zone: ZoneId) => void;
  onTelemetryTick: (coords: { x: number; y: number; z: number; rpm: number }) => void;
  drawerOpen: boolean;
  orbitResetKey: number;
}

export function SpatialViewport3D({
  targetScrollT,
  onScrollDelta,
  activeZone,
  shaderMode,
  explodeAssembly,
  selectedItemId,
  onSelectItem,
  onTelemetryTick,
  drawerOpen,
  orbitResetKey,
}: SpatialViewport3DProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const worldRef = useRef<CncSpatialWorld | null>(null);
  const labelElsRef = useRef<Map<string, HTMLButtonElement>>(new Map());
  const [anchorsMeta, setAnchorsMeta] = useState<
    Array<{ id: string; zone: ZoneId; kind: string; label: string; sublabel: string }>
  >([]);
  const [webglError, setWebglError] = useState(false);

  const targetScrollTRef = useRef(targetScrollT);
  const activeZoneRef = useRef(activeZone);
  const selectedItemIdRef = useRef(selectedItemId);
  const drawerOpenRef = useRef(drawerOpen);

  targetScrollTRef.current = targetScrollT;
  activeZoneRef.current = activeZone;
  selectedItemIdRef.current = selectedItemId;
  drawerOpenRef.current = drawerOpen;

  const orbitOffsetRef = useRef({ yaw: 0, pitch: 0, zoom: 0 });
  const parallaxRef = useRef({ x: 0, y: 0 });

  useEffect(() => {
    orbitOffsetRef.current = { yaw: 0, pitch: 0, zoom: 0 };
  }, [orbitResetKey, targetScrollT]);

  useEffect(() => {
    worldRef.current?.setShaderMode(shaderMode);
  }, [shaderMode]);

  useEffect(() => {
    worldRef.current?.setExplodeFactor(explodeAssembly ? 1.0 : 0.0);
  }, [explodeAssembly]);

  useEffect(() => {
    worldRef.current?.setSelectedId(selectedItemId);
  }, [selectedItemId]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    let scene: THREE.Scene;
    let camera: THREE.PerspectiveCamera;
    let pmremGenerator: THREE.PMREMGenerator | null = null;
    let envRT: THREE.WebGLRenderTarget | null = null;
    let world: CncSpatialWorld | null = null;
    let isSoftwareGl = false;
    let frameId = 0;
    let disposed = false;

    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        powerPreference: 'high-performance',
      });

      const gl = renderer.getContext();
      if (!gl) {
        setWebglError(true);
        return;
      }

      const debugExt = gl.getExtension('WEBGL_debug_renderer_info');
      const gpuRenderer = debugExt
        ? String(gl.getParameter(debugExt.UNMASKED_RENDERER_WEBGL))
        : '';
      isSoftwareGl = /SwiftShader|llvmpipe|Software|Mesa/i.test(gpuRenderer);

      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isSoftwareGl ? 1 : 2));
      renderer.setSize(window.innerWidth, window.innerHeight);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.15;
      renderer.shadowMap.enabled = !isSoftwareGl;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      container.appendChild(renderer.domElement);

      scene = new THREE.Scene();
      scene.background = new THREE.Color('#07090C');
      scene.fog = new THREE.Fog('#07090C', 15, 36);

      camera = new THREE.PerspectiveCamera(
        46,
        window.innerWidth / Math.max(1, window.innerHeight),
        0.1,
        75,
      );

      // Studio HDRI reflections via RoomEnvironment
      try {
        pmremGenerator = new THREE.PMREMGenerator(renderer);
        const roomEnv = new RoomEnvironment();
        envRT = pmremGenerator.fromScene(roomEnv, 0.04);
        scene.environment = envRT.texture;
        roomEnv.dispose();
      } catch {
        // Direct lights handle illumination cleanly
      }

      const maxAniso = renderer.capabilities.getMaxAnisotropy();
      const floorTex = createCadFloorTexture(maxAniso);
      const floorGeo = new THREE.PlaneGeometry(76, 44);
      const floorMat = new THREE.MeshStandardMaterial({
        map: floorTex,
        roughness: 0.35,
        metalness: 0.42,
      });
      const floorMesh = new THREE.Mesh(floorGeo, floorMat);
      floorMesh.rotation.x = -Math.PI / 2;
      floorMesh.position.set(16, 0, 0);
      floorMesh.receiveShadow = true;
      scene.add(floorMesh);

      // Architectural Lighting
      const hemi = new THREE.HemisphereLight('#7DD3FC', '#0F1520', 0.85);
      scene.add(hemi);

      const key = new THREE.DirectionalLight('#FFF3E0', 2.45);
      key.position.set(16, 12, 10);
      key.castShadow = !isSoftwareGl;
      key.shadow.mapSize.set(isSoftwareGl ? 512 : 1024, isSoftwareGl ? 512 : 1024);
      scene.add(key);

      const cyanRim = new THREE.DirectionalLight('#00F0FF', 1.15);
      cyanRim.position.set(-4, 6, -8);
      scene.add(cyanRim);

      const orangeAccent = new THREE.PointLight('#FF5500', 2.2, 18);
      orangeAccent.position.set(16.5, 3.2, 2.5);
      scene.add(orangeAccent);

      world = buildCncSpatialWorld(maxAniso);
      worldRef.current = world;
      scene.add(world.root);

      setAnchorsMeta(
        world.anchors.map((a) => ({
          id: a.id,
          zone: a.zone,
          kind: a.kind,
          label: a.label,
          sublabel: a.sublabel,
        })),
      );

      renderer.compile(scene, camera);

      // =========================================================================
      // CATMULL-ROM SPLINE CAMERA RAIL + LOOKAT RAIL ACROSS ALL 5 ZONES
      // =========================================================================
      const camSpline = new THREE.CatmullRomCurve3([
        new THREE.Vector3(3.6, 2.35, 3.9),    // Zone 1: 5-Axis Mill
        new THREE.Vector3(11.1, 2.05, 1.05),  // Zone 2: Exploded Chamber
        new THREE.Vector3(18.9, 2.15, 5.45),  // Zone 3: X-Ray Machine
        new THREE.Vector3(24.8, 2.55, 1.55),  // Zone 4: CMM Materials
        new THREE.Vector3(33.55, 1.88, 4.15), // Zone 5: Operator Terminal
      ]);

      const lookSpline = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.35, 1.15, 0.05), // Zone 1
        new THREE.Vector3(8.15, 1.32, -2.5),  // Zone 2
        new THREE.Vector3(16.2, 1.25, 2.0),   // Zone 3
        new THREE.Vector3(24.3, 1.02, -1.9),  // Zone 4
        new THREE.Vector3(32.15, 1.38, 1.5),  // Zone 5
      ]);

      // Pointer drag-orbit + raycasting + parallax + wheel scroll progression
      const raycaster = new THREE.Raycaster();
      const pointer = new THREE.Vector2();
      let isDragging = false;
      let dragMoved = false;
      let downPos = { x: 0, y: 0 };
      let lastPos = { x: 0, y: 0 };

      const onPointerDown = (e: PointerEvent) => {
        isDragging = true;
        dragMoved = false;
        downPos = { x: e.clientX, y: e.clientY };
        lastPos = { x: e.clientX, y: e.clientY };
      };

      const onPointerMove = (e: PointerEvent) => {
        const nx = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
        const ny = (e.clientY / Math.max(1, window.innerHeight)) * 2 - 1;
        parallaxRef.current = { x: nx * 0.22, y: -ny * 0.14 };

        if (isDragging) {
          const dx = e.clientX - lastPos.x;
          const dy = e.clientY - lastPos.y;
          if (Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y) > 5) {
            dragMoved = true;
          }
          orbitOffsetRef.current.yaw = THREE.MathUtils.clamp(
            orbitOffsetRef.current.yaw - dx * 0.0045,
            -1.35,
            1.35,
          );
          orbitOffsetRef.current.pitch = THREE.MathUtils.clamp(
            orbitOffsetRef.current.pitch + dy * 0.0035,
            -0.45,
            0.65,
          );
          lastPos = { x: e.clientX, y: e.clientY };
        } else if (world) {
          pointer.x = nx;
          pointer.y = -ny;
          raycaster.setFromCamera(pointer, camera);
          const hits = raycaster.intersectObjects(world.interactables, true);
          if (hits.length > 0) {
            const itemId = hits[0].object.userData.itemId as string | undefined;
            world.setHoveredId(itemId ?? null);
            renderer.domElement.style.cursor = 'pointer';
          } else {
            world.setHoveredId(null);
            renderer.domElement.style.cursor = isDragging ? 'grabbing' : 'grab';
          }
        }
      };

      const onPointerUp = (e: PointerEvent) => {
        if (!isDragging) return;
        isDragging = false;
        if (!dragMoved && world) {
          pointer.x = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
          pointer.y = -(e.clientY / Math.max(1, window.innerHeight)) * 2 + 1;
          raycaster.setFromCamera(pointer, camera);
          const hits = raycaster.intersectObjects(world.interactables, true);
          if (hits.length > 0) {
            const itemId = hits[0].object.userData.itemId as string | undefined;
            const zone = hits[0].object.userData.zone as ZoneId | undefined;
            if (itemId && zone) {
              onSelectItem(itemId, zone);
            }
          } else if (selectedItemIdRef.current) {
            onSelectItem(null, activeZoneRef.current);
          }
        }
      };

      const onWheel = (e: WheelEvent) => {
        if (drawerOpenRef.current) return;
        e.preventDefault();
        onScrollDelta(e.deltaY * 0.00045);
      };

      const domEl = renderer.domElement;
      domEl.addEventListener('pointerdown', onPointerDown);
      window.addEventListener('pointermove', onPointerMove);
      window.addEventListener('pointerup', onPointerUp);
      window.addEventListener('wheel', onWheel, { passive: false });

      const onResize = () => {
        if (disposed) return;
        camera.aspect = window.innerWidth / Math.max(1, window.innerHeight);
        camera.updateProjectionMatrix();
        renderer.setSize(window.innerWidth, window.innerHeight);
      };
      window.addEventListener('resize', onResize);

      const afterDraw = (cb: () => void) => {
        if (!isSoftwareGl) {
          frameId = requestAnimationFrame(cb);
          return;
        }
        const rawGl = renderer.getContext() as WebGL2RenderingContext;
        if (!rawGl || typeof rawGl.fenceSync !== 'function') {
          frameId = window.setTimeout(cb, 80);
          return;
        }
        const sync = rawGl.fenceSync(rawGl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        if (!sync) {
          frameId = window.setTimeout(cb, 80);
          return;
        }
        rawGl.flush();
        const poll = () => {
          if (disposed) return;
          const status = rawGl.clientWaitSync(sync, 0, 0);
          if (status === rawGl.TIMEOUT_EXPIRED) {
            frameId = window.setTimeout(poll, 16);
          } else {
            rawGl.deleteSync(sync);
            frameId = window.setTimeout(cb, 24);
          }
        };
        frameId = window.setTimeout(poll, 16);
      };

      let smoothScrollT = targetScrollTRef.current;
      const currentCamPos = camSpline.getPoint(smoothScrollT);
      const currentLookAt = lookSpline.getPoint(smoothScrollT);
      camera.position.copy(currentCamPos);
      camera.lookAt(currentLookAt);

      const startTime = performance.now();
      let lastTelemetryAt = 0;
      const tempVec = new THREE.Vector3();
      const anchorWorldVec = new THREE.Vector3();

      const animate = () => {
        if (disposed) return;
        const now = performance.now();
        const elapsed = (now - startTime) * 0.001;

        smoothScrollT = THREE.MathUtils.lerp(smoothScrollT, targetScrollTRef.current, 0.075);

        const baseCam = camSpline.getPoint(THREE.MathUtils.clamp(smoothScrollT, 0, 1));
        const baseLook = lookSpline.getPoint(THREE.MathUtils.clamp(smoothScrollT, 0, 1));

        // Zoom closer to focused hotspot / part / material block when clicked
        const selId = selectedItemIdRef.current;
        const focusWorld = selId && world ? world.getZoneFocusPoint(selId) : null;
        if (focusWorld) {
          baseLook.lerp(focusWorld, 0.85);
          baseCam.lerp(
            new THREE.Vector3(focusWorld.x + 1.15, focusWorld.y + 0.72, focusWorld.z + 1.65),
            0.78,
          );
        }

        // Apply drag-orbit offset around lookAt target + subtle mouse parallax
        const offsetVec = baseCam.clone().sub(baseLook);
        const spherical = new THREE.Spherical().setFromVector3(offsetVec);
        spherical.theta += orbitOffsetRef.current.yaw;
        spherical.phi = THREE.MathUtils.clamp(
          spherical.phi - orbitOffsetRef.current.pitch,
          0.35,
          Math.PI / 2 - 0.08,
        );
        offsetVec.setFromSpherical(spherical);

        const desiredCam = baseLook.clone().add(offsetVec);
        desiredCam.x += parallaxRef.current.x;
        desiredCam.y += parallaxRef.current.y;

        currentCamPos.lerp(desiredCam, 0.09);
        currentLookAt.lerp(baseLook, 0.09);

        camera.position.copy(currentCamPos);
        camera.lookAt(currentLookAt);

        world?.update(elapsed, smoothScrollT);
        renderer.render(scene, camera);

        // Project 3D Spatial Annotations for active zone directly to DOM for 60fps tracking
        if (world) {
          const curZone = activeZoneRef.current;
          const w = window.innerWidth;
          const h = window.innerHeight;
          world.anchors.forEach((anchor: SpatialAnchor) => {
            const btn = labelElsRef.current.get(anchor.id);
            if (!btn) return;
            if (anchor.zone !== curZone) {
              btn.style.opacity = '0';
              btn.style.pointerEvents = 'none';
              return;
            }
            anchor.object.getWorldPosition(anchorWorldVec);
            anchorWorldVec.add(anchor.offset);
            tempVec.copy(anchorWorldVec).project(camera);

            const inFront = tempVec.z >= -1 && tempVec.z <= 1;
            const px = (tempVec.x * 0.5 + 0.5) * w;
            const py = (-tempVec.y * 0.5 + 0.5) * h;

            if (!inFront || px < 40 || px > w - 40 || py < 70 || py > h - 85) {
              btn.style.opacity = '0';
              btn.style.pointerEvents = 'none';
            } else {
              btn.style.opacity = '1';
              btn.style.pointerEvents = 'auto';
              btn.style.transform = `translate3d(${px}px, ${py}px, 0) translate(-50%, -100%)`;
            }
          });
        }

        // Update Live Telemetry Corner Widget ~10Hz
        if (now - lastTelemetryAt > 90) {
          lastTelemetryAt = now;
          onTelemetryTick({
            x: 142.084 + Math.sin(elapsed * 1.15) * 18.4,
            y: -48.21 + Math.cos(elapsed * 0.85) * 9.6,
            z: 0.005 + Math.abs(Math.sin(elapsed * 1.4)) * 2.4,
            rpm: Math.round(23940 + Math.sin(elapsed * 3.2) * 65),
          });
        }

        afterDraw(animate);
      };

      animate();

      return () => {
        disposed = true;
        cancelAnimationFrame(frameId);
        clearTimeout(frameId);
        domEl.removeEventListener('pointerdown', onPointerDown);
        window.removeEventListener('pointermove', onPointerMove);
        window.removeEventListener('pointerup', onPointerUp);
        window.removeEventListener('wheel', onWheel);
        window.removeEventListener('resize', onResize);
        world?.dispose();
        floorGeo.dispose();
        floorMat.dispose();
        floorTex.dispose();
        envRT?.dispose();
        pmremGenerator?.dispose();
        renderer.dispose();
        if (domEl.parentNode === container) {
          container.removeChild(domEl);
        }
        worldRef.current = null;
      };
    } catch {
      setWebglError(true);
    }
  }, [onScrollDelta, onSelectItem, onTelemetryTick]);

  if (webglError) {
    return (
      <div className="fixed inset-0 z-0 bg-[#07090C]">
        <img
          src="/src/assets/images/cnc_aerospace_impeller_1796914147500.jpg"
          alt="5-axis CNC machined aerospace titanium impeller"
          className="h-full w-full object-cover opacity-50"
          referrerPolicy="no-referrer"
        />
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-0 h-screen w-screen overflow-hidden">
      <div ref={containerRef} className="h-full w-full" />

      {/* Projected 3D Spatial Annotations Layer */}
      <div className="pointer-events-none fixed inset-0 z-10 overflow-hidden">
        {anchorsMeta.map((anchor) => {
          const isSelected = selectedItemId === anchor.id;
          return (
            <button
              key={anchor.id}
              ref={(el) => {
                if (el) labelElsRef.current.set(anchor.id, el);
                else labelElsRef.current.delete(anchor.id);
              }}
              type="button"
              onClick={() => onSelectItem(isSelected ? null : anchor.id, anchor.zone)}
              style={{ opacity: 0 }}
              className={`absolute top-0 left-0 flex items-center gap-2 rounded border px-2.5 py-1 text-left transition-colors ${
                isSelected
                  ? 'border-[#FF5500] bg-[#07090C]/95 text-white shadow-[0_0_20px_rgba(255,85,0,0.4)]'
                  : 'border-[#00F0FF]/55 bg-[#07090C]/88 text-[#E2E8F0] hover:border-[#00F0FF]'
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  isSelected ? 'bg-[#FF5500]' : 'bg-[#00F0FF]'
                }`}
              />
              <div>
                <div className="text-[11px] font-semibold leading-tight whitespace-nowrap">
                  {anchor.label}
                </div>
                <div className="font-mono text-[10px] leading-tight text-[#00F0FF] whitespace-nowrap">
                  {anchor.sublabel}
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
