import type { WeatherKind } from './types';

export function weatherSpeedFactor(kind: WeatherKind, intensity = 0.5): number {
  const base: Record<WeatherKind, number> = {
    clear: 1,
    rain: 0.78,
    snow: 0.62,
    fog: 0.72,
    storm: 0.55,
  };
  return 1 - (1 - base[kind]) * Math.max(0, Math.min(1, intensity));
}

export function weatherLabel(kind: WeatherKind): string {
  return {
    clear: 'Clear',
    rain: 'Rain',
    snow: 'Snow',
    fog: 'Fog',
    storm: 'Storm',
  }[kind];
}
