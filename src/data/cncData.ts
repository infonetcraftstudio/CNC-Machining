export type ZoneId = 'zone1' | 'zone2' | 'zone3' | 'zone4' | 'zone5';

export type ShaderViewMode = 'pbr' | 'wireframe' | 'thermal';

export interface SpatialZoneMeta {
  id: ZoneId;
  index: number;
  code: string;
  navLabel: string;
  hudTag: string;
  title: string;
  subtitle: string;
  splineT: number;
}

export const SPATIAL_ZONES: SpatialZoneMeta[] = [
  {
    id: 'zone1',
    index: 1,
    code: '01',
    navLabel: 'Shop Floor',
    hudTag: 'ZONE 01 // 5-AXIS MILLING',
    title: 'Simultaneous 5-Axis Trunnion Cell',
    subtitle:
      '24,000 RPM HSK-A63 spindle roughing and finishing flight-grade Ti-6Al-4V impellers with 70-bar chilled through-coolant.',
    splineT: 0.0,
  },
  {
    id: 'zone2',
    index: 2,
    code: '02',
    navLabel: 'Parts',
    hudTag: 'ZONE 02 // EXPLODED TOLERANCE ASSEMBLY',
    title: 'Multi-Axis Billet Capability Chamber',
    subtitle:
      'Hover or click exploded sub-components in 3D space to inspect datum tolerances, concentricity, and surface Ra limits.',
    splineT: 0.25,
  },
  {
    id: 'zone3',
    index: 3,
    code: '03',
    navLabel: 'Machine Repair',
    hudTag: 'ZONE 03 // X-RAY DIAGNOSTICS & SERVICE',
    title: 'CNC Sub-Assembly Diagnostics & Rebuild',
    subtitle:
      'Inspect live X-ray machine internals. Click any glowing 3D hotspot for spindle rebuild, ball screw laser pitch, or servo diagnostics.',
    splineT: 0.5,
  },
  {
    id: 'zone4',
    index: 4,
    code: '04',
    navLabel: 'Materials',
    hudTag: 'ZONE 04 // CMM LASER METROLOGY',
    title: '20 °C Granite Bed & Material Test Lab',
    subtitle:
      'Click any rotating test specimen block under the CMM ruby laser scan to inspect alloy machinability and stock lead time.',
    splineT: 0.75,
  },
  {
    id: 'zone5',
    index: 5,
    code: '05',
    navLabel: 'Instant Quote',
    hudTag: 'ZONE 05 // DISPATCH & RFQ TERMINAL',
    title: 'CAD Quoting & 24/7 Field Dispatch',
    subtitle:
      'Upload STEP/IGES/STL models for rapid billet production or schedule certified OEM machine tool field engineering.',
    splineT: 1.0,
  },
];

export interface ExplodedPartSpec {
  id: string;
  name: string;
  alloy: string;
  tolerance: string;
  finish: string;
  description: string;
}

export const EXPLODED_PARTS: ExplodedPartSpec[] = [
  {
    id: 'part-housing',
    name: 'Outer Titanium Stator Housing',
    alloy: 'Ti-6Al-4V Grade 5',
    tolerance: '±0.005 mm true position',
    finish: '0.3 µm Ra · Passivated',
    description: 'Thin-wall 5-axis pocketed housing with 16 precision dowel bores.',
  },
  {
    id: 'part-impeller',
    name: '12-Blade Propulsion Rotor',
    alloy: '7075-T651 Billet',
    tolerance: '±0.004 mm blade profile',
    finish: '0.25 µm Ra · G1.0 Balanced',
    description: 'Point-milled splitter vanes with zero trailing-edge harmonic taper.',
  },
  {
    id: 'part-sleeve',
    name: 'Ceramic Bearing Retainer Sleeve',
    alloy: '17-4PH H900 Stainless',
    tolerance: '±0.002 mm cylindricity',
    finish: '0.15 µm Ra · Precision Ground',
    description: 'Swiss-turned and ID-ground sleeve maintaining H5 thermal interference fit.',
  },
  {
    id: 'part-flange',
    name: 'UHV Conflat Interface Flange',
    alloy: '6061-T651 Vacuum Grade',
    tolerance: '±0.008 mm seal flatness',
    finish: '0.2 µm Ra · Type III Hard Coat',
    description: 'Helical-interpolated O-ring sealing track verified to < 1×10⁻⁹ Torr.',
  },
];

export interface XRayHotspotSpec {
  id: string;
  label: string;
  code: string;
  severity: string;
  description: string;
  specs: { label: string; value: string }[];
  repairAction: string;
}

export const XRAY_HOTSPOTS: XRayHotspotSpec[] = [
  {
    id: 'hotspot-spindle',
    label: 'Spindle Cartridge',
    code: 'SPN-24K',
    severity: 'Vibration & Taper Check',
    description:
      'High-speed 24,000 RPM HSK-A63 integral motor spindle with hybrid Si₃N₄ ceramic angular contact bearings.',
    specs: [
      { label: 'Runout Spec', value: '< 0.002 mm @ Nose' },
      { label: 'Drawbar Force', value: '18.5 kN Clamped' },
      { label: 'Turnaround', value: '48h Cleanroom Rebuild' },
    ],
    repairAction: 'Spindle Bearing & Taper Grind',
  },
  {
    id: 'hotspot-ballscrew',
    label: 'X/Y/Z Ball Screws',
    code: 'AXS-C3',
    severity: 'Laser Pitch Calibration',
    description:
      'Hollow-cooled C3 class double-nut preloaded ball screws with linear glass scale feedback across 850 mm travel.',
    specs: [
      { label: 'Backlash Limit', value: '< 0.0015 mm' },
      { label: 'Repeatability', value: '±0.002 mm ISO 230-2' },
      { label: 'Field Service', value: 'Renishaw XL-80 Comp' },
    ],
    repairAction: 'Ball Screw Preload & Laser Pitch Comp',
  },
  {
    id: 'hotspot-atc',
    label: 'ATC Carousel (60-Pocket)',
    code: 'ATC-060',
    severity: 'Cam & Fork Indexing',
    description:
      'Servo-driven double-arm 0.9 s chip-to-chip automatic tool changer with optical tool-length breakage verifier.',
    specs: [
      { label: 'Chip-to-Chip', value: '1.4 sec' },
      { label: 'Max Tool Mass', value: '8.0 kg' },
      { label: 'Alignment', value: '±0.05 mm Arm Datum' },
    ],
    repairAction: 'ATC Double-Arm Cam Timing Service',
  },
  {
    id: 'hotspot-servo',
    label: 'Servo Drives & Amplifier',
    code: 'DRV-480V',
    severity: 'Closed-Loop Diagnostics',
    description:
      'Digital fiber-optic servo drives running 4 kHz current/velocity loops with regenerative bus braking.',
    specs: [
      { label: 'Loop Rate', value: '4,000 Hz' },
      { label: 'Thermal Headroom', value: '44 °C Nominal' },
      { label: 'Spare Stock', value: 'Same-Day Swap Ready' },
    ],
    repairAction: 'Servo Amplifier Swap & Gain Tuning',
  },
];

export interface MaterialBlockSpec {
  id: string;
  name: string;
  shortCode: string;
  color: string;
  metalness: number;
  roughness: number;
  machinability: string;
  surfaceFinish: string;
  tolerance: string;
  stockStatus: string;
  tensile: string;
  notes: string;
}

export const CMM_MATERIAL_BLOCKS: MaterialBlockSpec[] = [
  {
    id: 'mat-ti',
    name: 'Ti-6Al-4V Titanium',
    shortCode: 'TI-64',
    color: '#A59E92',
    metalness: 0.88,
    roughness: 0.28,
    machinability: '28% · Trochoidal Chilled',
    surfaceFinish: '0.30 µm Ra',
    tolerance: '±0.005 mm',
    stockStatus: 'In Stock · Bar & Forging',
    tensile: '950 MPa',
    notes: 'Aerospace & Grade 23 ELI medical stock with certified ultrasonic inspection.',
  },
  {
    id: 'mat-7075',
    name: '7075-T651 Aluminum',
    shortCode: 'AL-7075',
    color: '#D6DCE5',
    metalness: 0.91,
    roughness: 0.22,
    machinability: '90% · High-Speed 24k RPM',
    surfaceFinish: '0.25 µm Ra',
    tolerance: '±0.006 mm',
    stockStatus: 'In Stock · Stress-Relieved Plate',
    tensile: '572 MPa',
    notes: 'High strength-to-weight structural alloy ideal for pocketed ribs and uprights.',
  },
  {
    id: 'mat-316',
    name: 'Stainless 316L / 17-4PH',
    shortCode: 'SS-316L',
    color: '#B8C2CE',
    metalness: 0.94,
    roughness: 0.2,
    machinability: '45% · Carbide Coated',
    surfaceFinish: '0.25 µm Ra',
    tolerance: '±0.004 mm',
    stockStatus: 'In Stock · Lot-Traceable MTR',
    tensile: '1,310 MPa (H900)',
    notes: 'Passivated corrosion-resistant manifolds, shafts, and cryogenic fittings.',
  },
  {
    id: 'mat-inconel',
    name: 'Inconel 718 Superalloy',
    shortCode: 'INC-718',
    color: '#8D95A0',
    metalness: 0.86,
    roughness: 0.34,
    machinability: '18% · Ceramic Roughing',
    surfaceFinish: '0.40 µm Ra',
    tolerance: '±0.008 mm',
    stockStatus: 'In Stock · AMS 5662 Cert',
    tensile: '1,240 MPa',
    notes: 'High-temperature nickel alloy for rocket turbopumps and exhaust stators.',
  },
  {
    id: 'mat-peek',
    name: 'PEEK Cleanroom Polymer',
    shortCode: 'PEEK',
    color: '#C7A97B',
    metalness: 0.08,
    roughness: 0.38,
    machinability: '95% · Zero-Coolant PCD',
    surfaceFinish: '0.50 µm Ra',
    tolerance: '±0.012 mm',
    stockStatus: 'In Stock · Annealed Rod/Sheet',
    tensile: '100 MPa',
    notes: 'Diamond-milled burr-free semiconductor wafer handlers and RF insulators.',
  },
];
