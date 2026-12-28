import {
  ROAD_LINES,
  SIGNAL_CYCLE_SECONDS,
  WORLD_SIZE,
  roadWidth,
  signalStateAt,
  type SimulationControls,
  type SimulationSnapshot,
} from '../core';

const roadWidthValue = roadWidth();

function roundedRect(ctx: CanvasRenderingContext2D, x: number, y: number, width: number, height: number, radius: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, radius);
}

function drawBuilding(ctx: CanvasRenderingContext2D, x: number, y: number, width: number, height: number, seed: number, night: number) {
  const palette = ['#d9b48b', '#b7c7bd', '#c6b4d7', '#d9a58f', '#9ab4c6'];
  ctx.fillStyle = palette[Math.abs(seed) % palette.length];
  roundedRect(ctx, x, y, width, height, 12);
  ctx.fill();
  ctx.fillStyle = night > 0.45 ? '#f4c95d' : 'rgba(23,32,42,.12)';
  const cols = Math.max(2, Math.floor(width / 24));
  const rows = Math.max(2, Math.floor(height / 26));
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      if ((row * 7 + col * 11 + seed) % 4 !== 0) {
        ctx.fillRect(x + 11 + col * 22, y + 12 + row * 23, 7, 9);
      }
    }
  }
}

function drawRoads(ctx: CanvasRenderingContext2D) {
  ctx.fillStyle = '#b9b8b1';
  for (const road of ROAD_LINES) {
    ctx.fillRect(road - roadWidthValue / 2, 0, roadWidthValue, WORLD_SIZE);
    ctx.fillRect(0, road - roadWidthValue / 2, WORLD_SIZE, roadWidthValue);
  }

  ctx.strokeStyle = 'rgba(255,253,248,.62)';
  ctx.lineWidth = 2;
  ctx.setLineDash([12, 15]);
  for (const road of ROAD_LINES) {
    ctx.beginPath();
    ctx.moveTo(road, 0);
    ctx.lineTo(road, WORLD_SIZE);
    ctx.moveTo(0, road);
    ctx.lineTo(WORLD_SIZE, road);
    ctx.stroke();
  }
  ctx.setLineDash([]);

  ctx.fillStyle = 'rgba(255,253,248,.72)';
  for (const x of ROAD_LINES) {
    for (const y of ROAD_LINES) {
      for (let i = -2; i <= 2; i += 1) {
        ctx.fillRect(x - 31 + i * 12, y - 43, 6, 17);
        ctx.fillRect(x - 31 + i * 12, y + 26, 6, 17);
        ctx.fillRect(x - 43, y - 31 + i * 12, 17, 6);
        ctx.fillRect(x + 26, y - 31 + i * 12, 17, 6);
      }
    }
  }
}

let backdrop: HTMLCanvasElement | null = null;
let backdropKey = '';

function getBackdrop(night: number): HTMLCanvasElement {
  const key = String(Math.round(night * 20));
  if (backdrop && backdropKey === key) return backdrop;
  const canvas = document.createElement('canvas');
  canvas.width = WORLD_SIZE;
  canvas.height = WORLD_SIZE;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#9fc7ad';
  ctx.fillRect(0, 0, WORLD_SIZE, WORLD_SIZE);
  for (let xIndex = 0; xIndex < ROAD_LINES.length - 1; xIndex += 1) {
    for (let yIndex = 0; yIndex < ROAD_LINES.length - 1; yIndex += 1) {
      const x = ROAD_LINES[xIndex] + 36;
      const y = ROAD_LINES[yIndex] + 36;
      const widthBlock = ROAD_LINES[xIndex + 1] - ROAD_LINES[xIndex] - 72;
      const heightBlock = ROAD_LINES[yIndex + 1] - ROAD_LINES[yIndex] - 72;
      drawBuilding(ctx, x, y, widthBlock, heightBlock, xIndex * 17 + yIndex * 31, night);
    }
  }
  drawRoads(ctx);
  backdrop = canvas;
  backdropKey = key;
  return canvas;
}

function drawSignals(ctx: CanvasRenderingContext2D, time: number) {
  for (const x of ROAD_LINES) {
    for (const y of ROAD_LINES) {
      const horizontal = signalStateAt(time, 'horizontal');
      const vertical = signalStateAt(time, 'vertical');
      for (const [dx, dy, state] of [
        [-37, -37, horizontal],
        [37, 37, horizontal],
        [37, -37, vertical],
        [-37, 37, vertical],
      ] as const) {
        ctx.fillStyle = '#17202a';
        roundedRect(ctx, x + dx - 8, y + dy - 8, 16, 16, 5);
        ctx.fill();
        ctx.fillStyle = state === 'green' ? '#4eb59c' : state === 'amber' ? '#f4c95d' : '#e96b5b';
        ctx.beginPath();
        ctx.arc(x + dx, y + dy, 4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}

function drawVehicle(ctx: CanvasRenderingContext2D, vehicle: SimulationSnapshot['vehicles'][number]) {
  ctx.save();
  ctx.translate(vehicle.x, vehicle.y);
  if (vehicle.axis === 'vertical') ctx.rotate(Math.PI / 2);
  if (vehicle.direction < 0) ctx.rotate(Math.PI);

  const width = vehicle.length;
  const height = vehicle.width;
  ctx.fillStyle = 'rgba(23,32,42,.16)';
  roundedRect(ctx, -width / 2 + 2, -height / 2 + 3, width, height, 5);
  ctx.fill();

  ctx.fillStyle = vehicle.color;
  roundedRect(ctx, -width / 2, -height / 2, width, height, vehicle.kind === 'bus' ? 5 : 6);
  ctx.fill();

  if (vehicle.kind === 'bus') {
    ctx.fillStyle = 'rgba(255,253,248,.82)';
    for (let x = -14; x <= 14; x += 9) ctx.fillRect(x, -5, 6, 10);
    ctx.fillStyle = '#f4c95d';
    ctx.fillRect(width / 2 - 5, -height / 2 + 2, 3, height - 4);
  } else {
    ctx.fillStyle = 'rgba(255,253,248,.78)';
    roundedRect(ctx, -width * 0.18, -height * 0.33, width * 0.38, height * 0.66, 3);
    ctx.fill();
  }
  ctx.restore();
}

function drawPedestrian(ctx: CanvasRenderingContext2D, pedestrian: SimulationSnapshot['pedestrians'][number]) {
  ctx.fillStyle = pedestrian.waiting ? '#f4c95d' : pedestrian.color;
  ctx.beginPath();
  ctx.arc(pedestrian.x, pedestrian.y, 5.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#17202a';
  ctx.fillRect(pedestrian.x - 1, pedestrian.y + 5, 2, 7);
}

function drawWeather(ctx: CanvasRenderingContext2D, controls: SimulationControls, time: number) {
  const intensity = Math.max(0, Math.min(1, controls.weatherIntensity));
  if (controls.weather === 'rain' || controls.weather === 'storm') {
    ctx.strokeStyle = `rgba(130,190,225,${0.22 + intensity * 0.38})`;
    ctx.lineWidth = 2;
    const count = Math.floor(70 + intensity * 170);
    for (let i = 0; i < count; i += 1) {
      const x = (i * 97 + time * 220) % WORLD_SIZE;
      const y = (i * 53 + time * 520) % WORLD_SIZE;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - 10, y + 24);
      ctx.stroke();
    }
  } else if (controls.weather === 'snow') {
    ctx.fillStyle = `rgba(255,255,255,${0.36 + intensity * 0.5})`;
    const count = Math.floor(55 + intensity * 130);
    for (let i = 0; i < count; i += 1) {
      const x = (i * 83 + Math.sin(time + i) * 28 + time * 24) % WORLD_SIZE;
      const y = (i * 61 + time * (28 + (i % 9))) % WORLD_SIZE;
      ctx.beginPath();
      ctx.arc(x, y, 2 + (i % 4), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  if (controls.weather === 'fog') {
    ctx.fillStyle = `rgba(225,231,226,${0.18 + intensity * 0.3})`;
    ctx.fillRect(0, 0, WORLD_SIZE, WORLD_SIZE);
  }

  if (controls.weather === 'storm') {
    const flash = Math.pow(Math.max(0, Math.sin(time * 0.73)), 38) * intensity;
    if (flash > 0.03) {
      ctx.fillStyle = `rgba(255,255,255,${Math.min(0.55, flash)})`;
      ctx.fillRect(0, 0, WORLD_SIZE, WORLD_SIZE);
    }
  }
}

function drawNight(ctx: CanvasRenderingContext2D, timeOfDay: number) {
  const sun = Math.max(0, Math.sin(((timeOfDay - 6) / 12) * Math.PI));
  const night = 1 - sun;
  if (night <= 0.02) return;
  ctx.fillStyle = `rgba(14,25,45,${night * 0.52})`;
  ctx.fillRect(0, 0, WORLD_SIZE, WORLD_SIZE);
}

export function drawCity(
  canvas: HTMLCanvasElement,
  snapshot: SimulationSnapshot,
  controls: SimulationControls,
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  if (canvas.width !== Math.floor(width * dpr) || canvas.height !== Math.floor(height * dpr)) {
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
  }

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, width, height);
  const scale = Math.min(width / WORLD_SIZE, height / WORLD_SIZE);
  const offsetX = (width - WORLD_SIZE * scale) / 2;
  const offsetY = (height - WORLD_SIZE * scale) / 2;
  ctx.translate(offsetX, offsetY);
  ctx.scale(scale, scale);

  const night = 1 - Math.max(0, Math.sin(((controls.timeOfDay - 6) / 12) * Math.PI));
  ctx.drawImage(getBackdrop(night), 0, 0, WORLD_SIZE, WORLD_SIZE);
  drawSignals(ctx, snapshot.time);
  for (const pedestrian of snapshot.pedestrians) drawPedestrian(ctx, pedestrian);
  for (const vehicle of snapshot.vehicles) drawVehicle(ctx, vehicle);
  drawWeather(ctx, controls, snapshot.time);
  drawNight(ctx, controls.timeOfDay);
}
