import type { SimulationControls, WeatherKind } from './core';

export const weatherOptions: WeatherKind[] = ['clear', 'rain', 'snow', 'fog', 'storm'];
export interface Scenario {
  seed: number;
  lang: 'en' | 'zh';
  controls: SimulationControls;
}

export function readScenario(search: string, locale = 'zh'): Scenario {
  const params = new URLSearchParams(search);
  function number(name: string, min: number, max: number, step: number, fallback: number) {
    const raw = params.get(name);
    const value = Number(raw);
    if (!raw?.trim() || !Number.isFinite(value) || value < min || value > max) return fallback;
    const ticks = value / step;
    return Math.abs(ticks - Math.round(ticks)) < 1e-8 ? value : fallback;
  }
  const language = params.get('lang');
  return {
    seed: number('seed', 0, 4294967295, 1, 24681357),
    lang: language === 'en' || language === 'zh' ? language : locale.startsWith('zh') ? 'zh' : 'en',
    controls: {
      weather: weatherOptions.find(kind => kind === params.get('weather')) ?? 'rain',
      weatherIntensity: number('intensity', 0, 1, 0.05, 0.55),
      timeOfDay: number('time', 0, 23.9, 0.1, 16.5),
      simSpeed: number('speed', 0.2, 2.5, 0.1, 1),
      trafficDensity: number('density', 6, 70, 1, 34),
      pedestrians: params.get('people') !== '0',
      buses: params.get('buses') !== '0',
    },
  };
}

export function scenarioLink(location: string, { seed, lang, controls }: Scenario) {
  // A standalone file preview should never share the owner's local path.
  const url = new URL(location.startsWith('file:') ? 'https://qiaoxun08.github.io/micro-city-sim/' : location);
  url.hash = '';
  url.search = new URLSearchParams({
    seed: String(seed), lang, weather: controls.weather, intensity: String(controls.weatherIntensity),
    time: String(controls.timeOfDay), density: String(controls.trafficDensity), speed: String(controls.simSpeed),
    people: controls.pedestrians ? '1' : '0', buses: controls.buses ? '1' : '0',
  }).toString();
  return url.href;
}

export function clockLabel(time: number) {
  const minutes = Math.round(time * 60);
  return [Math.floor(minutes / 60), minutes % 60].map(part => String(part).padStart(2, '0')).join(':');
}
