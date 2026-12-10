import * as THREE from 'three';
import {
  CMM_MATERIAL_BLOCKS,
  EXPLODED_PARTS,
  XRAY_HOTSPOTS,
  type ShaderViewMode,
  type ZoneId,
} from '../data/cncData';
import {
  createCncControllerTexture,
  createGranitePlateTexture,
  createRadialShadowTexture,
} from './proceduralTextures';

export interface SpatialAnchor {
  id: string;
  zone: ZoneId;
  kind: 'part' | 'hotspot' | 'material';
  label: string;
  sublabel: string;
  object: THREE.Object3D;
  offset: THREE.Vector3;
}

export interface CncSpatialWorld {
  root: THREE.Group;
  interactables: THREE.Object3D[];
  anchors: SpatialAnchor[];
  setShaderMode: (mode: ShaderViewMode) => void;
  setExplodeFactor: (factor: number) => void;
  setHoveredId: (id: string | null) => void;
  setSelectedId: (id: string | null) => void;
  getZoneFocusPoint: (id: string) => THREE.Vector3 | null;
  update: (elapsed: number, scrollT: number) => void;
  dispose: () => void;
}

function createExtrudedBracketGeometry(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-0.26, -0.18);
  shape.lineTo(0.26, -0.18);
  shape.lineTo(0.26, 0.06);
  shape.lineTo(0.14, 0.22);
  shape.lineTo(-0.14, 0.22);
  shape.lineTo(-0.26, 0.06);
  shape.closePath();

  const hole = new THREE.Path();
  hole.absarc(0, 0.02, 0.085, 0, Math.PI * 2, true);
  shape.holes.push(hole);

  return new THREE.ExtrudeGeometry(shape, {
    depth: 0.14,
    bevelEnabled: true,
    bevelThickness: 0.015,
    bevelSize: 0.015,
    bevelSegments: 2,
  });
}

function createLatheSpindleNoseGeometry(): THREE.LatheGeometry {
  const pts = [
    new THREE.Vector2(0.015, 0.0),
    new THREE.Vector2(0.035, 0.04),
    new THREE.Vector2(0.035, 0.14),
    new THREE.Vector2(0.075, 0.19),
    new THREE.Vector2(0.075, 0.26),
    new THREE.Vector2(0.115, 0.29),
    new THREE.Vector2(0.115, 0.42),
    new THREE.Vector2(0.14, 0.46),
    new THREE.Vector2(0.14, 0.68),
    new THREE.Vector2(0.0, 0.68),
  ];
  return new THREE.LatheGeometry(pts, 28);
}

function createImpellerGroup(mat: THREE.Material, bladeCount = 12, scale = 1): THREE.Group {
  const g = new THREE.Group();
  g.scale.setScalar(scale);

  const lathePts = [
    new THREE.Vector2(0.045, 0),
    new THREE.Vector2(0.25, 0),
    new THREE.Vector2(0.24, 0.045),
    new THREE.Vector2(0.15, 0.14),
    new THREE.Vector2(0.08, 0.24),
    new THREE.Vector2(0.045, 0.24),
  ];
  const hubGeo = new THREE.LatheGeometry(lathePts, 28);
  const hub = new THREE.Mesh(hubGeo, mat);
  hub.castShadow = true;
  g.add(hub);

  const bladeGeo = new THREE.BoxGeometry(0.016, 0.16, 0.17);
  for (let i = 0; i < bladeCount; i += 1) {
    const pivot = new THREE.Group();
    pivot.rotation.y = (i / bladeCount) * Math.PI * 2;
    const blade = new THREE.Mesh(bladeGeo, mat);
    blade.position.set(0.025, 0.11, 0.13);
    blade.rotation.y = 0.42;
    blade.rotation.x = -0.18;
    blade.castShadow = true;
    pivot.add(blade);
    g.add(pivot);
  }
  return g;
}

export function buildCncSpatialWorld(maxAnisotropy: number): CncSpatialWorld {
  const root = new THREE.Group();
  const interactables: THREE.Object3D[] = [];
  const anchors: SpatialAnchor[] = [];
  const disposables: Array<{ dispose: () => void }> = [];

  const originalMaterials = new Map<THREE.Mesh, THREE.Material | THREE.Material[]>();
  const edgeHighlightMap = new Map<string, THREE.LineSegments[]>();
  const xrayPanels: THREE.MeshPhysicalMaterial[] = [];

  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  // =========================================================================
  // CORE PBR MATERIALS & INTERACTIVE SHADERS (WIREFRAME / THERMAL)
  // =========================================================================
  const gunmetalMat = track(
    new THREE.MeshStandardMaterial({
      color: '#1A1E26',
      metalness: 0.62,
      roughness: 0.42,
    }),
  );
  const obsidianFrameMat = track(
    new THREE.MeshStandardMaterial({
      color: '#10141C',
      metalness: 0.55,
      roughness: 0.52,
    }),
  );
  const brushedSteelMat = track(
    new THREE.MeshPhysicalMaterial({
      color: '#B0B8C4',
      metalness: 0.92,
      roughness: 0.2,
      clearcoat: 0.15,
    }),
  );
  const titaniumMat = track(
    new THREE.MeshPhysicalMaterial({
      color: '#A59E92',
      metalness: 0.88,
      roughness: 0.25,
      clearcoat: 0.1,
    }),
  );
  const aluminum7075Mat = track(
    new THREE.MeshPhysicalMaterial({
      color: '#D4DBE4',
      metalness: 0.9,
      roughness: 0.22,
      clearcoat: 0.18,
    }),
  );
  const orangeSafetyMat = track(
    new THREE.MeshStandardMaterial({
      color: '#FF5500',
      emissive: '#FF5500',
      emissiveIntensity: 0.35,
      metalness: 0.35,
      roughness: 0.32,
    }),
  );
  const cyanEmissiveMat = track(
    new THREE.MeshStandardMaterial({
      color: '#00F0FF',
      emissive: '#00F0FF',
      emissiveIntensity: 0.85,
      roughness: 0.2,
    }),
  );

  // Real-time Wireframe Shader Material
  const cadWireframeMat = track(
    new THREE.MeshBasicMaterial({
      color: '#00F0FF',
      wireframe: true,
      transparent: true,
      opacity: 0.68,
    }),
  );

  // Real-time Custom GLSL Thermal / Stress Shader Material
  const thermalUniforms = {
    uTime: { value: 0 },
  };
  const thermalShaderMat = track(
    new THREE.ShaderMaterial({
      uniforms: thermalUniforms,
      vertexShader: `
        varying vec3 vWorldPos;
        varying vec3 vNormalDir;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          vNormalDir = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        varying vec3 vWorldPos;
        varying vec3 vNormalDir;
        void main() {
          float heatWave = 0.5 + 0.5 * sin(vWorldPos.y * 2.8 - uTime * 2.2 + vWorldPos.x * 0.7);
          float spindleSpot = exp(-distance(vWorldPos, vec3(0.0, 1.25, 0.1)) * 0.75);
          float xraySpot = exp(-distance(vWorldPos, vec3(16.5, 1.25, 2.0)) * 0.65);
          float temp = clamp(0.18 + heatWave * 0.34 + spindleSpot * 0.68 + xraySpot * 0.65, 0.0, 1.0);

          vec3 cold = vec3(0.05, 0.18, 0.45);
          vec3 mid = vec3(0.0, 0.82, 0.85);
          vec3 warm = vec3(1.0, 0.58, 0.04);
          vec3 hot = vec3(1.0, 0.22, 0.02);

          vec3 col = mix(cold, mid, smoothstep(0.0, 0.4, temp));
          col = mix(col, warm, smoothstep(0.4, 0.72, temp));
          col = mix(col, hot, smoothstep(0.72, 1.0, temp));

          float fresnel = pow(1.0 - abs(dot(normalize(vNormalDir), vec3(0.0, 0.35, 0.93))), 2.0);
          col += vec3(0.25, 0.12, 0.0) * fresnel;
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    }),
  );

  const shadowTex = track(createRadialShadowTexture());
  const shadowMat = track(
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
    }),
  );

  const addShadow = (x: number, z: number, sx: number, sz: number) => {
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(sx, sz), shadowMat);
    plane.rotation.x = -Math.PI / 2;
    plane.position.set(x, 0.005, z);
    plane.userData.skipShaderSwap = true;
    root.add(plane);
  };

  const addVolumetricBeam = (x: number, z: number, color = '#00F0FF', radius = 2.0) => {
    const beamMat = track(
      new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.06,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    const beam = new THREE.Mesh(new THREE.ConeGeometry(radius, 5.2, 24, 1, true), beamMat);
    beam.position.set(x, 2.6, z);
    beam.userData.skipShaderSwap = true;
    root.add(beam);
  };

  const addEdgeHighlight = (mesh: THREE.Mesh, id: string, color = '#00F0FF') => {
    const edges = new THREE.EdgesGeometry(mesh.geometry, 24);
    const lineMat = track(
      new THREE.LineBasicMaterial({
        color,
        transparent: true,
        opacity: 0.25,
      }),
    );
    const seg = new THREE.LineSegments(edges, lineMat);
    mesh.add(seg);
    const arr = edgeHighlightMap.get(id) ?? [];
    arr.push(seg);
    edgeHighlightMap.set(id, arr);
  };

  const tagInteractive = (obj: THREE.Object3D, zone: ZoneId, itemId: string) => {
    obj.userData.zone = zone;
    obj.userData.itemId = itemId;
    obj.traverse((c) => {
      c.userData.zone = zone;
      c.userData.itemId = itemId;
    });
  };

  // =========================================================================
  // ZONE 1 (0, 0, 0): 5-AXIS CNC MILLING CENTER
  // =========================================================================
  const z1 = new THREE.Group();
  z1.position.set(0, 0, 0);

  const z1Base = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.44, 2.1), obsidianFrameMat);
  z1Base.position.y = 0.22;
  z1Base.castShadow = true;
  z1Base.receiveShadow = true;
  z1.add(z1Base);

  const z1Back = new THREE.Mesh(new THREE.BoxGeometry(2.55, 2.05, 0.6), gunmetalMat);
  z1Back.position.set(0, 1.44, -0.74);
  z1Back.castShadow = true;
  z1.add(z1Back);

  const z1SideL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.05, 1.46), gunmetalMat);
  z1SideL.position.set(-1.18, 1.44, 0.28);
  z1.add(z1SideL);

  const z1SideR = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.05, 1.46), gunmetalMat);
  z1SideR.position.set(1.18, 1.44, 0.28);
  z1.add(z1SideR);

  const z1Header = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.26, 2.1), obsidianFrameMat);
  z1Header.position.set(0, 2.58, 0);
  z1.add(z1Header);

  const z1OrangeBar = new THREE.Mesh(new THREE.BoxGeometry(2.62, 0.055, 0.05), orangeSafetyMat);
  z1OrangeBar.position.set(0, 2.48, 1.04);
  z1.add(z1OrangeBar);

  // Tilting A/C Trunnion + Aerospace Impeller
  const z1Trunnion = new THREE.Group();
  z1Trunnion.position.set(0, 0.85, 0.14);
  z1.add(z1Trunnion);

  const z1Cradle = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.09, 0.56), brushedSteelMat);
  z1Trunnion.add(z1Cradle);

  const z1Rotary = new THREE.Group();
  z1Rotary.position.y = 0.05;
  z1Trunnion.add(z1Rotary);

  const z1Chuck = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.3, 0.09, 28), obsidianFrameMat);
  z1Chuck.position.y = 0.045;
  z1Rotary.add(z1Chuck);

  const z1Impeller = createImpellerGroup(titaniumMat, 12, 1.05);
  z1Impeller.position.y = 0.09;
  z1Rotary.add(z1Impeller);

  // G-Code Toolpath Loop
  const tpPts: THREE.Vector3[] = [];
  for (let i = 0; i <= 72; i += 1) {
    const a = (i / 72) * Math.PI * 2;
    tpPts.push(
      new THREE.Vector3(
        Math.cos(a) * (0.16 + 0.07 * Math.sin(a * 6)),
        0.22 + 0.06 * Math.cos(a * 6),
        Math.sin(a) * (0.16 + 0.07 * Math.sin(a * 6)),
      ),
    );
  }
  const tpGeo = track(new THREE.BufferGeometry().setFromPoints(tpPts));
  const tpMat = track(new THREE.LineBasicMaterial({ color: '#00F0FF', transparent: true, opacity: 0.9 }));
  const tpLine = new THREE.LineLoop(tpGeo, tpMat);
  tpLine.userData.skipShaderSwap = true;
  z1Rotary.add(tpLine);

  // LatheGeometry Spindle Nose & Spinning Carbide Tool
  const z1SpindleHead = new THREE.Group();
  z1SpindleHead.position.set(0, 1.98, 0.14);
  z1.add(z1SpindleHead);

  const z1SpindleLathe = new THREE.Mesh(createLatheSpindleNoseGeometry(), brushedSteelMat);
  z1SpindleLathe.rotation.x = Math.PI;
  z1SpindleLathe.position.y = 0.05;
  z1SpindleHead.add(z1SpindleLathe);

  const z1Tool = new THREE.Group();
  z1Tool.position.y = -0.62;
  z1SpindleHead.add(z1Tool);
  const z1Endmill = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.015, 0.16, 12), orangeSafetyMat);
  z1Endmill.position.y = -0.06;
  z1Tool.add(z1Endmill);

  // Coolant Mist Particles
  const mistCount = 60;
  const mistPos = new Float32Array(mistCount * 3);
  for (let i = 0; i < mistCount; i += 1) {
    const a = (i / mistCount) * Math.PI * 2;
    const r = 0.08 + (i % 5) * 0.05;
    mistPos[i * 3] = Math.cos(a) * r;
    mistPos[i * 3 + 1] = 1.05 + (i % 6) * 0.045;
    mistPos[i * 3 + 2] = 0.14 + Math.sin(a) * r;
  }
  const mistGeo = track(new THREE.BufferGeometry());
  mistGeo.setAttribute('position', new THREE.BufferAttribute(mistPos, 3));
  const mistMat = track(
    new THREE.PointsMaterial({ color: '#00F0FF', size: 0.032, transparent: true, opacity: 0.78 }),
  );
  const mistPoints = new THREE.Points(mistGeo, mistMat);
  mistPoints.userData.skipShaderSwap = true;
  z1.add(mistPoints);

  root.add(z1);
  addShadow(0, 0, 3.2, 2.6);
  addVolumetricBeam(0, 0.1, '#00F0FF', 2.2);

  // =========================================================================
  // ZONE 2 (8.5, 0, -2.5): HOLOGRAPHIC EXPLODED ASSEMBLY CHAMBER
  // =========================================================================
  const z2 = new THREE.Group();
  z2.position.set(8.5, 0, -2.5);

  const z2Plinth = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.7, 0.36, 36), obsidianFrameMat);
  z2Plinth.position.y = 0.18;
  z2Plinth.receiveShadow = true;
  z2.add(z2Plinth);

  const z2Ring = new THREE.Mesh(new THREE.TorusGeometry(1.55, 0.025, 12, 48), cyanEmissiveMat);
  z2Ring.rotation.x = Math.PI / 2;
  z2Ring.position.y = 0.37;
  z2.add(z2Ring);

  const explodedGroup = new THREE.Group();
  explodedGroup.position.set(0, 1.35, 0);
  z2.add(explodedGroup);

  // Exploded Part 1: Outer Titanium Stator Housing (Extruded bracket ring)
  const partHousing = new THREE.Group();
  const housingMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.55, 0.58, 0.28, 32, 1, true),
    titaniumMat,
  );
  addEdgeHighlight(housingMesh, 'part-housing', '#00F0FF');
  partHousing.add(housingMesh);
  tagInteractive(partHousing, 'zone2', 'part-housing');
  interactables.push(partHousing);
  explodedGroup.add(partHousing);

  // Exploded Part 2: 12-Blade Propulsion Rotor
  const partImpeller = createImpellerGroup(aluminum7075Mat, 12, 1.35);
  partImpeller.traverse((m) => {
    if ((m as THREE.Mesh).isMesh) addEdgeHighlight(m as THREE.Mesh, 'part-impeller', '#FF5500');
  });
  tagInteractive(partImpeller, 'zone2', 'part-impeller');
  interactables.push(partImpeller);
  explodedGroup.add(partImpeller);

  // Exploded Part 3: Ceramic Bearing Retainer Sleeve
  const partSleeve = new THREE.Group();
  const sleeveMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.42, 28), brushedSteelMat);
  addEdgeHighlight(sleeveMesh, 'part-sleeve', '#00F0FF');
  partSleeve.add(sleeveMesh);
  tagInteractive(partSleeve, 'zone2', 'part-sleeve');
  interactables.push(partSleeve);
  explodedGroup.add(partSleeve);

  // Exploded Part 4: Extruded UHV Interface Flange
  const partFlange = new THREE.Group();
  const flangeMesh = new THREE.Mesh(createExtrudedBracketGeometry(), aluminum7075Mat);
  flangeMesh.rotation.x = Math.PI / 2;
  flangeMesh.scale.setScalar(1.65);
  addEdgeHighlight(flangeMesh, 'part-flange', '#00F0FF');
  partFlange.add(flangeMesh);
  tagInteractive(partFlange, 'zone2', 'part-flange');
  interactables.push(partFlange);
  explodedGroup.add(partFlange);

  const explodedItems = [
    { obj: partHousing, baseY: 0, explodeVec: new THREE.Vector3(-0.78, 0.42, 0.2), spec: EXPLODED_PARTS[0] },
    { obj: partImpeller, baseY: 0, explodeVec: new THREE.Vector3(0.0, 0.62, 0.0), spec: EXPLODED_PARTS[1] },
    { obj: partSleeve, baseY: 0, explodeVec: new THREE.Vector3(0.76, 0.25, -0.15), spec: EXPLODED_PARTS[2] },
    { obj: partFlange, baseY: 0, explodeVec: new THREE.Vector3(0.0, -0.45, 0.45), spec: EXPLODED_PARTS[3] },
  ];

  explodedItems.forEach((item) => {
    anchors.push({
      id: item.spec.id,
      zone: 'zone2',
      kind: 'part',
      label: item.spec.name,
      sublabel: item.spec.tolerance,
      object: item.obj,
      offset: new THREE.Vector3(0, 0.36, 0),
    });
  });

  root.add(z2);
  addShadow(8.5, -2.5, 3.6, 3.6);
  addVolumetricBeam(8.5, -2.5, '#00F0FF', 2.4);

  // =========================================================================
  // ZONE 3 (16.5, 0, 2.0): X-RAY MACHINE TOOL DIAGNOSTICS & HOTSPOTS
  // =========================================================================
  const z3 = new THREE.Group();
  z3.position.set(16.5, 0, 2.0);
  z3.rotation.y = -0.3;

  const z3Base = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.45, 2.1), obsidianFrameMat);
  z3Base.position.y = 0.225;
  z3.add(z3Base);

  // Semi-transparent X-Ray Cutaway Shell Panels
  const makeXrayPanel = (w: number, h: number, d: number, x: number, y: number, z: number) => {
    const mat = track(
      new THREE.MeshPhysicalMaterial({
        color: '#1E293B',
        transparent: true,
        opacity: 0.88,
        roughness: 0.25,
        metalness: 0.35,
        depthWrite: false,
      }),
    );
    xrayPanels.push(mat);
    const panel = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    panel.position.set(x, y, z);
    const edges = new THREE.LineSegments(
      new THREE.EdgesGeometry(panel.geometry),
      track(new THREE.LineBasicMaterial({ color: '#00F0FF', transparent: true, opacity: 0.32 })),
    );
    panel.add(edges);
    z3.add(panel);
  };

  makeXrayPanel(2.65, 2.05, 0.08, 0, 1.47, 1.02);
  makeXrayPanel(0.08, 2.05, 2.0, -1.3, 1.47, 0);
  makeXrayPanel(0.08, 2.05, 2.0, 1.3, 1.47, 0);
  makeXrayPanel(2.65, 0.08, 2.0, 0, 2.5, 0);

  // Internal Sub-Assembly 1: Spindle Cartridge
  const hsSpindle = new THREE.Group();
  hsSpindle.position.set(0, 1.85, 0.1);
  const hsSpindleBody = new THREE.Mesh(createLatheSpindleNoseGeometry(), brushedSteelMat);
  hsSpindleBody.rotation.x = Math.PI;
  hsSpindleBody.position.y = 0.32;
  hsSpindle.add(hsSpindleBody);
  const hsSpindleGlow = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.02, 10, 24), orangeSafetyMat);
  hsSpindleGlow.rotation.x = Math.PI / 2;
  hsSpindleGlow.position.y = -0.1;
  hsSpindle.add(hsSpindleGlow);
  tagInteractive(hsSpindle, 'zone3', 'hotspot-spindle');
  interactables.push(hsSpindle);
  z3.add(hsSpindle);

  // Internal Sub-Assembly 2: X/Y/Z Ball Screws
  const hsBallScrew = new THREE.Group();
  hsBallScrew.position.set(0, 0.72, 0.15);
  const screwRod = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 1.9, 16), brushedSteelMat);
  screwRod.rotation.z = Math.PI / 2;
  hsBallScrew.add(screwRod);
  const screwNut = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.18, 0.22), cyanEmissiveMat);
  hsBallScrew.add(screwNut);
  tagInteractive(hsBallScrew, 'zone3', 'hotspot-ballscrew');
  interactables.push(hsBallScrew);
  z3.add(hsBallScrew);

  // Internal Sub-Assembly 3: ATC 60-Pocket Carousel
  const hsAtc = new THREE.Group();
  hsAtc.position.set(-0.88, 1.75, -0.35);
  const atcWheel = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.12, 20), gunmetalMat);
  atcWheel.rotation.x = Math.PI / 2;
  hsAtc.add(atcWheel);
  for (let i = 0; i < 10; i += 1) {
    const a = (i / 10) * Math.PI * 2;
    const holder = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.02, 0.16, 10), orangeSafetyMat);
    holder.position.set(Math.cos(a) * 0.41, Math.sin(a) * 0.41, 0);
    holder.rotation.z = a - Math.PI / 2;
    hsAtc.add(holder);
  }
  tagInteractive(hsAtc, 'zone3', 'hotspot-atc');
  interactables.push(hsAtc);
  z3.add(hsAtc);

  // Internal Sub-Assembly 4: Servo Drives & Amplifier Rack
  const hsServo = new THREE.Group();
  hsServo.position.set(0.86, 1.25, -0.58);
  const servoCabinet = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.95, 0.34), gunmetalMat);
  hsServo.add(servoCabinet);
  [-0.16, 0, 0.16].forEach((sx) => {
    const driveLed = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.62, 0.04), cyanEmissiveMat);
    driveLed.position.set(sx, 0, 0.18);
    hsServo.add(driveLed);
  });
  tagInteractive(hsServo, 'zone3', 'hotspot-servo');
  interactables.push(hsServo);
  z3.add(hsServo);

  const hotspotAnchorObjs = [
    { obj: hsSpindle, spec: XRAY_HOTSPOTS[0], offset: new THREE.Vector3(0, 0.25, 0) },
    { obj: hsBallScrew, spec: XRAY_HOTSPOTS[1], offset: new THREE.Vector3(0, 0.22, 0) },
    { obj: hsAtc, spec: XRAY_HOTSPOTS[2], offset: new THREE.Vector3(0, 0.45, 0) },
    { obj: hsServo, spec: XRAY_HOTSPOTS[3], offset: new THREE.Vector3(0, 0.55, 0) },
  ];
  hotspotAnchorObjs.forEach((h) => {
    anchors.push({
      id: h.spec.id,
      zone: 'zone3',
      kind: 'hotspot',
      label: h.spec.label,
      sublabel: h.spec.code,
      object: h.obj,
      offset: h.offset,
    });
  });

  root.add(z3);
  addShadow(16.5, 2.0, 3.4, 2.8);
  addVolumetricBeam(16.5, 2.0, '#FF5500', 2.3);

  // =========================================================================
  // ZONE 4 (24.5, 0, -2.0): BRIDGE CMM GRANITE BED & MATERIAL BLOCKS
  // =========================================================================
  const z4 = new THREE.Group();
  z4.position.set(24.5, 0, -2.0);

  [
    [-1.1, -0.7],
    [1.1, -0.7],
    [-1.1, 0.7],
    [1.1, 0.7],
  ].forEach(([lx, lz]) => {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 0.65, 16), obsidianFrameMat);
    leg.position.set(lx, 0.325, lz);
    z4.add(leg);
  });

  const graniteTex = track(createGranitePlateTexture(maxAnisotropy));
  const graniteMat = track(
    new THREE.MeshStandardMaterial({ map: graniteTex, roughness: 0.22, metalness: 0.14 }),
  );
  const z4Bed = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.2, 1.75), graniteMat);
  z4Bed.position.y = 0.75;
  z4Bed.receiveShadow = true;
  z4.add(z4Bed);

  // Bridge CMM Gantry & Laser Ruby Probe
  const z4Bridge = new THREE.Group();
  z4Bridge.position.set(0, 0.85, 0);
  z4.add(z4Bridge);

  const z4PillarL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.05, 0.22), aluminum7075Mat);
  z4PillarL.position.set(-1.25, 0.525, 0);
  z4Bridge.add(z4PillarL);

  const z4PillarR = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.05, 0.22), aluminum7075Mat);
  z4PillarR.position.set(1.25, 0.525, 0);
  z4Bridge.add(z4PillarR);

  const z4Beam = new THREE.Mesh(new THREE.BoxGeometry(2.65, 0.16, 0.22), gunmetalMat);
  z4Beam.position.set(0, 1.04, 0);
  z4Bridge.add(z4Beam);

  const z4Carriage = new THREE.Group();
  z4Carriage.position.set(0, 1.04, 0);
  z4Bridge.add(z4Carriage);

  const z4Quill = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.62, 0.08), brushedSteelMat);
  z4Quill.position.y = -0.32;
  z4Carriage.add(z4Quill);

  const z4Ruby = new THREE.Mesh(new THREE.SphereGeometry(0.03, 14, 14), orangeSafetyMat);
  z4Ruby.position.y = -0.65;
  z4Carriage.add(z4Ruby);

  const laserFanMat = track(
    new THREE.MeshBasicMaterial({
      color: '#00F0FF',
      transparent: true,
      opacity: 0.28,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  const laserFan = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.34, 16, 1, true), laserFanMat);
  laserFan.position.y = -0.82;
  laserFan.userData.skipShaderSwap = true;
  z4Carriage.add(laserFan);

  // 5 Rotating Material Test Blocks on the CMM Granite Bed
  const materialBlockGroups: THREE.Group[] = [];
  CMM_MATERIAL_BLOCKS.forEach((matSpec, idx) => {
    const blkGroup = new THREE.Group();
    const xPos = (idx - 2) * 0.48;
    blkGroup.position.set(xPos, 0.99, 0.15);

    const blkMat = track(
      new THREE.MeshPhysicalMaterial({
        color: matSpec.color,
        metalness: matSpec.metalness,
        roughness: matSpec.roughness,
        clearcoat: 0.18,
      }),
    );
    const cube = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.22, 0.24), blkMat);
    addEdgeHighlight(cube, matSpec.id, '#00F0FF');
    blkGroup.add(cube);

    const boss = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.06, 20), blkMat);
    boss.position.y = 0.14;
    blkGroup.add(boss);

    tagInteractive(blkGroup, 'zone4', matSpec.id);
    interactables.push(blkGroup);
    materialBlockGroups.push(blkGroup);
    z4.add(blkGroup);

    anchors.push({
      id: matSpec.id,
      zone: 'zone4',
      kind: 'material',
      label: matSpec.shortCode,
      sublabel: matSpec.tolerance,
      object: blkGroup,
      offset: new THREE.Vector3(0, 0.28, 0),
    });
  });

  root.add(z4);
  addShadow(24.5, -2.0, 3.6, 2.4);
  addVolumetricBeam(24.5, -2.0, '#00F0FF', 2.4);

  // =========================================================================
  // ZONE 5 (32.5, 0, 1.5): ILLUMINATED CNC OPERATOR & DISPATCH CONSOLE
  // =========================================================================
  const z5 = new THREE.Group();
  z5.position.set(32.5, 0, 1.5);
  z5.rotation.y = -0.35;

  const consolePedestal = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.05, 0.72), obsidianFrameMat);
  consolePedestal.position.y = 0.525;
  z5.add(consolePedestal);

  const consoleDesk = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.12, 0.92), gunmetalMat);
  consoleDesk.position.set(0, 1.08, 0.08);
  consoleDesk.rotation.x = 0.18;
  z5.add(consoleDesk);

  const hmiTex = track(createCncControllerTexture(maxAnisotropy));
  const screenMat = track(new THREE.MeshBasicMaterial({ map: hmiTex }));

  const screenBezel = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.88, 0.08), obsidianFrameMat);
  screenBezel.position.set(0, 1.62, -0.15);
  screenBezel.rotation.x = -0.12;
  z5.add(screenBezel);

  const screenPlane = new THREE.Mesh(new THREE.PlaneGeometry(1.26, 0.76), screenMat);
  screenPlane.position.set(0, 1.62, -0.105);
  screenPlane.rotation.x = -0.12;
  screenPlane.userData.skipShaderSwap = true;
  z5.add(screenPlane);

  const dialL = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.04, 18), brushedSteelMat);
  dialL.position.set(-0.48, 1.15, 0.25);
  z5.add(dialL);

  const dialR = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.04, 18), orangeSafetyMat);
  dialR.position.set(0.48, 1.15, 0.25);
  z5.add(dialR);

  const z5FloorRing = new THREE.Mesh(new THREE.TorusGeometry(1.35, 0.025, 10, 48), cyanEmissiveMat);
  z5FloorRing.rotation.x = Math.PI / 2;
  z5FloorRing.position.y = 0.02;
  z5.add(z5FloorRing);

  root.add(z5);
  addShadow(32.5, 1.5, 2.5, 2.0);
  addVolumetricBeam(32.5, 1.5, '#00F0FF', 2.0);

  // =========================================================================
  // AMBIENT MICRO-PARTICLE ATMOSPHERE
  // =========================================================================
  const atmosCount = 160;
  const atmosPos = new Float32Array(atmosCount * 3);
  for (let i = 0; i < atmosCount; i += 1) {
    atmosPos[i * 3] = -3 + ((i * 0.23) % 40);
    atmosPos[i * 3 + 1] = 0.3 + ((i * 0.41) % 3.8);
    atmosPos[i * 3 + 2] = Math.sin(i * 5.7) * 5.2;
  }
  const atmosGeo = track(new THREE.BufferGeometry());
  atmosGeo.setAttribute('position', new THREE.BufferAttribute(atmosPos, 3));
  const atmosMat = track(
    new THREE.PointsMaterial({ color: '#00F0FF', size: 0.028, transparent: true, opacity: 0.38 }),
  );
  const atmosPoints = new THREE.Points(atmosGeo, atmosMat);
  atmosPoints.userData.skipShaderSwap = true;
  root.add(atmosPoints);

  // Snapshot original materials on all meshes for dynamic shader swapping
  root.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh && !obj.userData.skipShaderSwap) {
      const m = obj as THREE.Mesh;
      originalMaterials.set(m, m.material);
    }
  });

  // =========================================================================
  // REAL-TIME CONTROLS & ANIMATION UPDATE
  // =========================================================================
  let targetExplode = 1.0;
  let currentExplode = 0.0;
  let activeHoverId: string | null = null;
  let activeSelectedId: string | null = null;

  const refreshEdgeHighlights = () => {
    edgeHighlightMap.forEach((lines, id) => {
      const isFocused = id === activeHoverId || id === activeSelectedId;
      lines.forEach((line) => {
        const mat = line.material as THREE.LineBasicMaterial;
        mat.color.set(id === activeSelectedId ? '#FF5500' : '#00F0FF');
        mat.opacity = isFocused ? 0.98 : 0.22;
      });
    });
  };

  const setShaderMode = (mode: ShaderViewMode) => {
    originalMaterials.forEach((origMat, mesh) => {
      if (mode === 'pbr') {
        mesh.material = origMat;
      } else if (mode === 'wireframe') {
        mesh.material = cadWireframeMat;
      } else {
        mesh.material = thermalShaderMat;
      }
    });
  };

  const setExplodeFactor = (factor: number) => {
    targetExplode = factor;
  };

  const setHoveredId = (id: string | null) => {
    if (activeHoverId !== id) {
      activeHoverId = id;
      refreshEdgeHighlights();
    }
  };

  const setSelectedId = (id: string | null) => {
    if (activeSelectedId !== id) {
      activeSelectedId = id;
      refreshEdgeHighlights();
    }
  };

  const getZoneFocusPoint = (id: string): THREE.Vector3 | null => {
    const found = anchors.find((a) => a.id === id);
    if (!found) return null;
    const wp = new THREE.Vector3();
    found.object.getWorldPosition(wp);
    return wp;
  };

  const update = (elapsed: number, scrollT: number) => {
    thermalUniforms.uTime.value = elapsed;

    // Zone 1: 5-Axis Mill Kinematics
    z1Trunnion.rotation.x = Math.sin(elapsed * 0.68) * 0.34;
    z1Rotary.rotation.y = elapsed * 0.85;
    z1SpindleHead.position.x = Math.sin(elapsed * 1.15) * 0.16;
    z1SpindleHead.position.y = 1.98 + Math.cos(elapsed * 1.4) * 0.08;
    z1Tool.rotation.y = elapsed * 24;
    mistPoints.rotation.y = elapsed * 2.2;

    // Zone 2: Smooth Exploded Assembly
    const nearZone2 = 1.0 - Math.min(1.0, Math.abs(scrollT - 0.25) / 0.22);
    const desiredEx = Math.max(targetExplode * 0.35, nearZone2 * targetExplode);
    currentExplode = THREE.MathUtils.lerp(currentExplode, desiredEx, 0.08);

    explodedGroup.rotation.y = elapsed * 0.22;
    explodedItems.forEach((item, idx) => {
      item.obj.position.copy(item.explodeVec).multiplyScalar(currentExplode);
      item.obj.position.y += Math.sin(elapsed * 1.4 + idx) * 0.035;
    });

    // Zone 3: Smooth X-Ray Opacity Transition as Camera Approaches Zone 3
    const nearZone3 = 1.0 - Math.min(1.0, Math.abs(scrollT - 0.5) / 0.22);
    const xrayOpacity = THREE.MathUtils.lerp(0.86, 0.14, nearZone3);
    xrayPanels.forEach((mat) => {
      mat.opacity = xrayOpacity;
    });
    hsAtc.rotation.z = elapsed * 0.55;
    screwNut.position.x = Math.sin(elapsed * 1.1) * 0.55;

    // Zone 4: CMM Bridge Sweep & Rotating Material Test Blocks
    z4Bridge.position.z = Math.sin(elapsed * 0.65) * 0.42;
    z4Carriage.position.x = Math.sin(elapsed * 0.85) * 0.95;
    materialBlockGroups.forEach((blk, idx) => {
      const isFocused = CMM_MATERIAL_BLOCKS[idx].id === activeSelectedId;
      blk.rotation.y = elapsed * (isFocused ? 1.4 : 0.48) + idx * 0.7;
    });
  };

  const dispose = () => {
    root.traverse((obj) => {
      if ((obj as THREE.Mesh).geometry) {
        (obj as THREE.Mesh).geometry.dispose();
      }
    });
    disposables.forEach((d) => d.dispose());
  };

  return {
    root,
    interactables,
    anchors,
    setShaderMode,
    setExplodeFactor,
    setHoveredId,
    setSelectedId,
    getZoneFocusPoint,
    update,
    dispose,
  };
}
