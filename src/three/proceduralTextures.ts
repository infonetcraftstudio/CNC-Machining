import * as THREE from 'three';

function createCanvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not acquire 2D canvas context');
  }
  return [canvas, ctx];
}

export function createCadFloorTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(512);

  // Deep obsidian reflective epoxy base
  ctx.fillStyle = '#07090C';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle epoxy texture noise
  for (let i = 0; i < 600; i += 1) {
    const x = (Math.sin(i * 23.1) * 0.5 + 0.5) * 512;
    const y = (Math.cos(i * 41.7) * 0.5 + 0.5) * 512;
    ctx.fillStyle = 'rgba(176, 184, 196, 0.025)';
    ctx.fillRect(x, y, 2, 2);
  }

  // Minor CAD coordinate grid
  ctx.strokeStyle = '#11161F';
  ctx.lineWidth = 1;
  for (let i = 0; i <= 512; i += 64) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 512);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(512, i);
    ctx.stroke();
  }

  // Major tile boundary
  ctx.strokeStyle = '#1B2432';
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, 510, 510);

  // Metrology cyan X/Y axis crosshairs & coordinate markers
  ctx.strokeStyle = 'rgba(0, 240, 255, 0.45)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(244, 256);
  ctx.lineTo(268, 256);
  ctx.moveTo(256, 244);
  ctx.lineTo(256, 268);
  ctx.stroke();

  ctx.fillStyle = 'rgba(0, 240, 255, 0.35)';
  ctx.font = '11px monospace';
  ctx.fillText('+X', 272, 252);
  ctx.fillText('+Y', 260, 240);

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(16, 16);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = Math.min(8, maxAnisotropy);
  return texture;
}

export function createGranitePlateTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(512);
  ctx.fillStyle = '#161A22';
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 3600; i += 1) {
    const x = Math.abs((Math.sin(i * 12.9898) * 43758.5453) % 1) * 512;
    const y = Math.abs((Math.sin(i * 78.233) * 19341.231) % 1) * 512;
    ctx.fillStyle = i % 5 === 0 ? '#4B5563' : i % 3 === 0 ? '#2A303C' : '#0E1117';
    ctx.fillRect(x, y, 2, 2);
  }

  ctx.fillStyle = '#00F0FF';
  ctx.globalAlpha = 0.25;
  for (let gx = 64; gx <= 448; gx += 64) {
    for (let gy = 64; gy <= 448; gy += 64) {
      ctx.beginPath();
      ctx.arc(gx, gy, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = Math.min(8, maxAnisotropy);
  return texture;
}

export function createCncControllerTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(512);
  ctx.fillStyle = '#07090C';
  ctx.fillRect(0, 0, 512, 512);

  ctx.fillStyle = '#111722';
  ctx.fillRect(0, 0, 512, 62);
  ctx.fillStyle = '#FF5500';
  ctx.fillRect(0, 60, 512, 3);

  ctx.fillStyle = '#F8FAFC';
  ctx.font = 'bold 20px monospace';
  ctx.fillText('VANGUARD // OS-CNC v4.2', 20, 38);

  const axes = [
    ['X', '+142.084'],
    ['Y', '-048.210'],
    ['Z', '+000.005'],
    ['A', '+032.450'],
    ['C', '+214.800'],
  ];

  axes.forEach(([axis, val], idx) => {
    const y = 104 + idx * 42;
    ctx.fillStyle = '#0F151F';
    ctx.fillRect(20, y - 26, 224, 34);
    ctx.fillStyle = '#00F0FF';
    ctx.font = 'bold 22px monospace';
    ctx.fillText(axis, 30, y);
    ctx.fillStyle = '#F8FAFC';
    ctx.fillText(val, 68, y);
  });

  const gcode = [
    'N110 G43.4 H04 Z55.0',
    'N115 S24000 M03',
    'N120 G01 X142.08 Y-48.21',
    'N125 A32.45 C214.8 F2800',
    'N130 G01 Z0.005 M08',
    'N135 M09 // PROBE OK',
  ];
  ctx.fillStyle = '#0B1018';
  ctx.fillRect(256, 78, 236, 220);
  gcode.forEach((line, idx) => {
    ctx.fillStyle = idx === 3 ? '#FF5500' : '#94A3B8';
    ctx.font = '14px monospace';
    ctx.fillText(line, 266, 108 + idx * 32);
  });

  ctx.fillStyle = '#0F151F';
  ctx.fillRect(20, 326, 472, 160);
  ctx.fillStyle = '#00F0FF';
  ctx.font = '16px monospace';
  ctx.fillText('SPINDLE: 24,000 RPM   LOAD: 34%   TEMP: 41.2°C', 34, 360);

  ctx.fillStyle = '#1E293B';
  ctx.fillRect(34, 382, 444, 24);
  ctx.fillStyle = '#00F0FF';
  ctx.fillRect(34, 382, 195, 24);
  ctx.fillStyle = '#FF5500';
  ctx.fillRect(229, 382, 46, 24);

  ctx.fillStyle = '#E2E8F0';
  ctx.font = '15px monospace';
  ctx.fillText('70 BAR CHILLED COOLANT // DISPATCH TERMINAL READY', 34, 446);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = Math.min(8, maxAnisotropy);
  return texture;
}

export function createRadialShadowTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256);
  const gradient = ctx.createRadialGradient(128, 128, 12, 128, 128, 124);
  gradient.addColorStop(0, 'rgba(0, 0, 0, 0.55)');
  gradient.addColorStop(0.55, 'rgba(0, 0, 0, 0.22)');
  gradient.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 256, 256);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}
