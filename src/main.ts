import { CitySimulation, weatherLabel, type SimulationControls, type WeatherKind } from './core';
import { drawCity } from './render/canvas';
import './styles.css';

type Lang = 'zh' | 'en';

const copy = {
  zh: {
    titleA: '一座会思考的',
    titleB: '微型城市。',
    lede: '车辆会跟车、等灯、避让；行人会过街；公交会进站；天气、昼夜和密度都会改变整座城市的节奏。',
    eyebrow: '确定性交通 · 天气 · 人群模拟',
    run: '开始模拟',
    pause: '暂停',
    reset: '重置',
    random: '随机城市',
    copySeed: '复制 Seed',
    exportSnapshot: '导出快照',
    running: '运行中',
    pausedState: '已暂停',
    shortcuts: '快捷键：空格暂停 · R 随机 · 1–5 切换天气',
    weather: '天气',
    time: '时间',
    density: '车辆密度',
    speed: '模拟速度',
    intensity: '天气强度',
    pedestrians: '行人 / 骑行者',
    buses: '公交',
    metrics: {
      vehicles: '车辆',
      speed: '平均速度',
      stopped: '停车',
      people: '行人',
      buses: '公交',
      fps: 'FPS',
      phase: '信号',
    },
    phaseEw: '东西向',
    phaseNs: '南北向',
    how: '它不是随机闪烁的动画。',
    howBody: '每次运行都由 seed 决定。车辆通过速度、前车距离、红绿灯和天气共同决定下一步；相同的 seed 与参数会得到相同的初始世界。',
    cards: [
      ['确定性种子', '相同 seed 可复现同一座城市，适合测试、录制和调试。'],
      ['车辆跟车模型', '车辆会考虑前车距离、道路方向、红绿灯和天气制动。'],
      ['城市级天气', '雨、雪、雾、风暴会改变速度、能见度、路面和昼夜氛围。'],
    ],
    footer: 'Micro City Sim / deterministic urban motion',
  },
  en: {
    titleA: 'A tiny city',
    titleB: 'that thinks.',
    lede: 'Cars follow, brake, and wait. People cross. Buses stop. Weather, daylight, and density change the rhythm of the whole city.',
    eyebrow: 'Deterministic traffic · weather · crowd simulation',
    run: 'Run simulation',
    pause: 'Pause',
    reset: 'Reset',
    random: 'Randomize',
    copySeed: 'Copy seed',
    exportSnapshot: 'Export snapshot',
    running: 'Running',
    pausedState: 'Paused',
    shortcuts: 'Shortcuts: Space pause · R randomize · 1–5 weather',
    weather: 'Weather',
    time: 'Time of day',
    density: 'Traffic density',
    speed: 'Simulation speed',
    intensity: 'Weather intensity',
    pedestrians: 'Pedestrians / cyclists',
    buses: 'Buses',
    metrics: {
      vehicles: 'Vehicles',
      speed: 'Avg speed',
      stopped: 'Stopped',
      people: 'People',
      buses: 'Buses',
      fps: 'FPS',
      phase: 'Signal',
    },
    phaseEw: 'East–West',
    phaseNs: 'North–South',
    how: 'This is not a random animation.',
    howBody: 'Every run is determined by a seed. Cars combine speed, leading-vehicle distance, signals, and weather to choose their next step. The same seed and controls create the same initial world.',
    cards: [
      ['Deterministic seeds', 'Reproduce the same city for tests, recordings, and debugging.'],
      ['Vehicle following', 'Cars respond to gaps, lane direction, traffic lights, and weather braking.'],
      ['City-scale weather', 'Rain, snow, fog, and storms alter speed, visibility, roads, and daylight.'],
    ],
    footer: 'Micro City Sim / deterministic urban motion',
  },
} as const;

const weatherOptions: WeatherKind[] = ['clear', 'rain', 'snow', 'fog', 'storm'];

function format(value: number, digits = 1) {
  return value.toFixed(digits);
}

function bindRange(id: string, onChange: (value: number) => void) {
  const input = document.querySelector<HTMLInputElement>(`#${id}`)!;
  const output = document.querySelector<HTMLElement>(`[data-output="${id}"]`)!;
  const update = () => {
    const value = Number(input.value);
    output.textContent = id === 'time' ? `${String(Math.floor(value)).padStart(2, '0')}:00` : format(value, id === 'density' ? 0 : 1);
    onChange(value);
  };
  input.addEventListener('input', update);
  update();
}

function initialize() {
  const app = document.querySelector<HTMLDivElement>('#app')!;
  let lang: Lang = 'zh';
  let seed = 24681357;
  let paused = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let lastTime = performance.now();
  let fps = 60;
  let frameCount = 0;
  let fpsTime = lastTime;

  const controls: SimulationControls = {
    weather: 'rain',
    weatherIntensity: 0.55,
    timeOfDay: 16.5,
    simSpeed: 1,
    trafficDensity: 34,
    pedestrians: true,
    buses: true,
  };

  let simulation = new CitySimulation({ seed, ...controls });
  let lastSnapshot = simulation.snapshot(controls);
  app.innerHTML = `
    <header class="topbar">
      <a class="brand" href="#top"><span class="brand__mark">MC</span><span>micro-city-sim</span></a>
      <div class="topbar__right"><span class="run-state" data-run-state></span><span class="seed">seed <strong data-seed>${seed}</strong></span><button class="copy-seed" type="button" data-copy-seed></button><button class="language" type="button" data-language>EN</button></div>
    </header>
    <main id="top">
      <section class="hero">
        <div class="hero__copy">
          <p class="eyebrow" data-eyebrow></p>
          <h1><span data-title-a></span><br><em data-title-b></em></h1>
          <p class="lede" data-lede></p>
          <div class="hero__actions">
            <button class="button button--light" type="button" data-run></button>
            <button class="button button--ghost" type="button" data-random></button>
          </div>
        </div>
        <div class="stage">
          <canvas aria-label="Interactive city simulation"></canvas>
          <div class="stage__badge"><span data-weather-label></span><strong data-clock>16:30</strong></div>
        </div>
      </section>
      <section class="lab">
        <aside class="controls panel">
          <div class="panel__title"><span>CONTROL ROOM</span><h2>Shape the city.</h2></div>
          <label class="select"><span data-weather></span><select data-weather-select>${weatherOptions.map((item) => `<option value="${item}">${item}</option>`).join('')}</select></label>
          <label class="range"><span><b data-time-label></b><output data-output="time"></output></span><input id="time" type="range" min="0" max="23.8" step="0.2"></label>
          <label class="range"><span><b data-density-label></b><output data-output="density"></output></span><input id="density" type="range" min="6" max="70" step="1"></label>
          <label class="range"><span><b data-speed-label></b><output data-output="speed"></output></span><input id="speed" type="range" min="0.2" max="2.5" step="0.1"></label>
          <label class="range"><span><b data-intensity-label></b><output data-output="intensity"></output></span><input id="intensity" type="range" min="0" max="1" step="0.05"></label>
          <label class="switch"><input type="checkbox" data-pedestrians checked><span></span><b data-ped-label></b></label>
          <label class="switch"><input type="checkbox" data-buses checked><span></span><b data-bus-label></b></label>
          <div class="control-actions"><button class="button button--dark" type="button" data-pause></button><button class="button button--ghost" type="button" data-reset></button><button class="button button--ghost" type="button" data-export></button></div>
          <p class="shortcut-hint" data-shortcuts></p>
        </aside>
        <section class="dashboard">
          <div class="metrics">
            <article><span data-m-vehicles></span><strong data-v>0</strong></article>
            <article><span data-m-speed></span><strong data-avg>0.0</strong></article>
            <article><span data-m-stopped></span><strong data-stopped>0</strong></article>
            <article><span data-m-people></span><strong data-people>0</strong></article>
            <article><span data-m-buses></span><strong data-bus-count>0</strong></article>
            <article><span data-m-fps></span><strong data-fps>60</strong></article>
            <article class="phase"><span data-m-phase></span><strong data-phase></strong></article>
          </div>
          <div class="signal-track"><span class="signal-track__label">SIGNAL CYCLE</span><div><i data-progress></i></div></div>
          <section class="story">
            <p class="eyebrow">HOW IT WORKS</p>
            <h2 data-how></h2>
            <p data-how-body></p>
            <div class="cards" data-cards></div>
          </section>
        </section>
      </section>
      <footer class="footer"><span data-footer></span><span>MIT</span></footer>
    </main>
  `;

  const canvas = app.querySelector<HTMLCanvasElement>('canvas')!;
  const setText = (selector: string, text: string) => {
    const element = app.querySelector<HTMLElement>(selector);
    if (element) element.textContent = text;
  };

  function applyLanguage() {
    const t = copy[lang];
    document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en';
    document.title = lang === 'zh' ? 'Micro City Sim — 会思考的微型城市' : 'Micro City Sim — a tiny city that thinks';
    setText('[data-eyebrow]', t.eyebrow);
    setText('[data-title-a]', t.titleA);
    setText('[data-title-b]', t.titleB);
    setText('[data-lede]', t.lede);
    setText('[data-run]', paused ? t.run : t.pause);
    setText('[data-random]', t.random);
    setText('[data-copy-seed]', t.copySeed);
    setText('[data-export]', t.exportSnapshot);
    setText('[data-shortcuts]', t.shortcuts);
    setText('[data-weather]', t.weather);
    setText('[data-time-label]', t.time);
    setText('[data-density-label]', t.density);
    setText('[data-speed-label]', t.speed);
    setText('[data-intensity-label]', t.intensity);
    setText('[data-ped-label]', t.pedestrians);
    setText('[data-bus-label]', t.buses);
    setText('[data-pause]', paused ? t.run : t.pause);
    setText('[data-reset]', t.reset);
    setText('[data-m-vehicles]', t.metrics.vehicles);
    setText('[data-m-speed]', t.metrics.speed);
    setText('[data-m-stopped]', t.metrics.stopped);
    setText('[data-m-people]', t.metrics.people);
    setText('[data-m-buses]', t.metrics.buses);
    setText('[data-m-fps]', t.metrics.fps);
    setText('[data-m-phase]', t.metrics.phase);
    setText('[data-how]', t.how);
    setText('[data-how-body]', t.howBody);
    setText('[data-footer]', t.footer);
    setText('[data-run-state]', paused ? t.pausedState : t.running);
    setText('[data-language]', lang === 'zh' ? 'EN' : '中文');
    app.querySelector<HTMLElement>('[data-cards]')!.innerHTML = t.cards.map(([title, body]) => `<article><h3>${title}</h3><p>${body}</p></article>`).join('');
    updateReadouts(simulation.snapshot(controls));
  }

  function updateReadouts(snapshot: ReturnType<CitySimulation['snapshot']>) {
    lastSnapshot = snapshot;
    setText('[data-v]', String(snapshot.metrics.vehicleCount));
    setText('[data-avg]', format(snapshot.metrics.averageSpeed));
    setText('[data-stopped]', String(snapshot.metrics.stoppedVehicles));
    setText('[data-people]', String(snapshot.metrics.pedestrianCount));
    setText('[data-bus-count]', String(snapshot.metrics.buses));
    setText('[data-fps]', String(Math.round(fps)));
    setText('[data-phase]', snapshot.phase === 'east-west' ? copy[lang].phaseEw : copy[lang].phaseNs);
    setText('[data-weather-label]', weatherLabel(controls.weather));
    const hours = Math.floor(controls.timeOfDay);
    const minutes = Math.floor((controls.timeOfDay - hours) * 60);
    setText('[data-clock]', `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`);
    app.querySelector<HTMLElement>('[data-progress]')!.style.width = `${((snapshot.time % 12) / 12) * 100}%`;
    setText('[data-run-state]', paused ? copy[lang].pausedState : copy[lang].running);
  }

  bindRange('time', (value) => { controls.timeOfDay = value; });
  bindRange('density', (value) => { controls.trafficDensity = value; simulation.setTrafficDensity(value); });
  bindRange('speed', (value) => { controls.simSpeed = value; });
  bindRange('intensity', (value) => { controls.weatherIntensity = value; });

  app.querySelector<HTMLSelectElement>('[data-weather-select]')!.addEventListener('change', (event) => {
    controls.weather = (event.target as HTMLSelectElement).value as WeatherKind;
  });
  app.querySelector<HTMLInputElement>('[data-pedestrians]')!.addEventListener('change', (event) => {
    controls.pedestrians = (event.target as HTMLInputElement).checked;
  });
  app.querySelector<HTMLInputElement>('[data-buses]')!.addEventListener('change', (event) => {
    controls.buses = (event.target as HTMLInputElement).checked;
  });
  app.querySelector<HTMLButtonElement>('[data-copy-seed]')!.addEventListener('click', async () => {
    await navigator.clipboard.writeText(String(seed));
    setText('[data-copy-seed]', lang === 'zh' ? '已复制' : 'Copied');
    window.setTimeout(() => setText('[data-copy-seed]', copy[lang].copySeed), 900);
  });
  app.querySelector<HTMLButtonElement>('[data-export]')!.addEventListener('click', () => {
    const payload = { seed, controls, snapshot: lastSnapshot };
    const url = URL.createObjectURL(new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `micro-city-${seed}.json`;
    anchor.click();
    URL.revokeObjectURL(url);
  });
  app.querySelector<HTMLButtonElement>('[data-language]')!.addEventListener('click', () => {
    lang = lang === 'zh' ? 'en' : 'zh';
    applyLanguage();
  });
  app.querySelector<HTMLButtonElement>('[data-random]')!.addEventListener('click', () => {
    seed = Math.floor(Math.random() * 99_999_999);
    simulation = new CitySimulation({ seed, ...controls });
    setText('[data-seed]', String(seed));
  });
  app.querySelector<HTMLButtonElement>('[data-reset]')!.addEventListener('click', () => {
    simulation = new CitySimulation({ seed, ...controls });
  });
  for (const selector of ['[data-run]', '[data-pause]']) {
    app.querySelector<HTMLButtonElement>(selector)!.addEventListener('click', () => {
      paused = !paused;
      applyLanguage();
    });
  }

  window.addEventListener('keydown', (event) => {
    const target = event.target as HTMLElement | null;
    if (target?.matches('input, select, textarea')) return;
    if (event.code === 'Space') {
      event.preventDefault();
      paused = !paused;
      applyLanguage();
    } else if (event.key.toLowerCase() === 'r') {
      app.querySelector<HTMLButtonElement>('[data-random]')!.click();
    } else if (/^[1-5]$/.test(event.key)) {
      const weather = weatherOptions[Number(event.key) - 1];
      controls.weather = weather;
      app.querySelector<HTMLSelectElement>('[data-weather-select]')!.value = weather;
    }
  });

  const frame = (now: number) => {
    const dt = Math.min(0.1, (now - lastTime) / 1000);
    lastTime = now;
    frameCount += 1;
    if (now - fpsTime > 500) {
      fps = (frameCount * 1000) / (now - fpsTime);
      frameCount = 0;
      fpsTime = now;
    }
    const snapshot = paused ? simulation.snapshot(controls) : simulation.step(dt, controls);
    drawCity(canvas, snapshot, controls);
    updateReadouts(snapshot);
    requestAnimationFrame(frame);
  };

  applyLanguage();
  requestAnimationFrame(frame);

  (window as typeof window & { __MICRO_CITY_DEMO__?: unknown }).__MICRO_CITY_DEMO__ = {
    setWeather: (weather: WeatherKind) => {
      controls.weather = weather;
      app.querySelector<HTMLSelectElement>('[data-weather-select]')!.value = weather;
    },
    setTime: (time: number) => {
      controls.timeOfDay = time;
      const input = app.querySelector<HTMLInputElement>('#time')!;
      input.value = String(time);
      input.dispatchEvent(new Event('input'));
    },
    randomize: () => app.querySelector<HTMLButtonElement>('[data-random]')!.click(),
  };
}

initialize();
