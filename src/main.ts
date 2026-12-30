import { CitySimulation, weatherLabel, weatherSpeedFactor, type WeatherKind } from './core';
import { clockLabel, readScenario, scenarioLink, weatherOptions } from './scenario';
import { drawCity } from './render/canvas';
import './styles.css';

const weatherZh = { clear: '晴天', rain: '小雨', snow: '下雪', fog: '浓雾', storm: '风暴' };

const copy = {
  zh: {
    titleA: '一座小城，',
    titleB: '五种天气。',
    lede: '把晴天换成风暴，看看同一条路上的车如何减速、等灯、重新出发。',
    share: '复制场景链接',
    home: '← 寻桥',
    limit: '车速上限',
    controls: '调整城市参数',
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
    how: '一辆车为什么会停下？',
    howBody: '每次运行都由 seed 决定。车辆通过速度、前车距离、红绿灯和天气共同决定下一步；相同的 seed 与参数会得到相同的初始世界。',
    cards: [
      ['确定性种子', '相同 seed 可复现同一座城市，适合测试、录制和调试。'],
      ['车辆跟车模型', '车辆会根据前车距离、道路方向、红绿灯和天气调整速度。'],
      ['城市级天气', '雨、雪、雾、风暴会改变速度、能见度、路面和昼夜氛围。'],
    ],
    footer: 'Micro City Sim / deterministic urban motion',
  },
  en: {
    titleA: 'One city.',
    titleB: 'Five skies.',
    lede: 'Turn clear skies into a storm. Follow the cars as they brake, wait at lights and pick up speed again.',
    share: 'Copy scene link',
    home: '← Xunqiao',
    limit: 'Speed limit',
    controls: 'Shape the city',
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
    how: 'What makes a car stop?',
    howBody: 'Every run is determined by a seed. Cars combine speed, leading-vehicle distance, signals, and weather to choose their next step. The same seed and controls create the same initial world.',
    cards: [
      ['Deterministic seeds', 'Reproduce the same city for tests, recordings, and debugging.'],
      ['Vehicle following', 'Cars respond to gaps, lane direction, traffic lights, and weather braking.'],
      ['City-scale weather', 'Rain, snow, fog, and storms alter speed, visibility, roads, and daylight.'],
    ],
    footer: 'Micro City Sim / deterministic urban motion',
  },
} as const;

function format(value: number, digits = 1) {
  return value.toFixed(digits);
}

function bindRange(id: string, initial: number, onChange: (value: number) => void) {
  const input = document.querySelector<HTMLInputElement>(`#${id}`)!;
  const output = document.querySelector<HTMLElement>(`[data-output="${id}"]`)!;
  input.value = String(initial);
  const update = () => {
    const value = Number(input.value);
    output.textContent = id === 'time' ? clockLabel(value) : format(value, id === 'intensity' ? 2 : id === 'density' ? 0 : 1);
    onChange(value);
  };
  input.addEventListener('input', update);
  update();
}

function initialize() {
  const app = document.querySelector<HTMLDivElement>('#app')!;
  const scenario = readScenario(location.search, navigator.language);
  const { controls } = scenario;
  let { seed, lang } = scenario;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let paused = reducedMotion.matches;
  let lastTime = performance.now();
  let fps = 60;
  let frameCount = 0;
  let fpsTime = lastTime;
  let rafId: number | null = null;
  let singleDrawId: number | null = null;
  let canvasVisible = true;
  const visibleReadouts = new Set<Element>();
  const shouldAnimate = () => !paused && documentVisible && (canvasVisible || visibleReadouts.size > 0);
  let documentVisible = !document.hidden;
  let ready = false;
  const isLocalBundle =
    (location.hostname === '127.0.0.1' || location.hostname === 'localhost') &&
    location.port === '4191';
  const homeBase = isLocalBundle ? 'http://127.0.0.1:3010' : 'https://xunqiao.xyz';
  // Only the original same-tab visit can use browser history.
  const entryUrl = new URL(location.href);
  const fromParam = entryUrl.searchParams.get('from');
  const cameFromXunqiao = entryUrl.searchParams.get('back') === '1' &&
    (fromParam === 'home' || fromParam === 'projects');
  if (entryUrl.searchParams.has('back')) {
    entryUrl.searchParams.delete('back');
    window.history.replaceState(window.history.state, '', entryUrl);
  }
  const homeHref = `${homeBase}${fromParam === 'projects' ? '/projects' : '/'}`;
  const entryHistoryLength = window.history.length;

  let simulation = new CitySimulation({ seed, ...controls });
  app.innerHTML = `
    <header class="topbar">
      <a class="brand" href="#top"><span class="brand__mark">MC</span><span>micro-city-sim</span></a>
      <div class="topbar__right"><span class="run-state" data-run-state></span><span class="seed">seed <strong data-seed>${seed}</strong></span><button class="copy-seed" type="button" data-copy-seed></button><a class="home-link" href="${homeHref}" data-home-link></a><a class="source" href="https://github.com/qiaoxun08/micro-city-sim">GitHub ↗</a><button class="language" type="button" data-language>EN</button></div>
    </header>
    <main id="top">
      <section class="hero">
        <div class="hero__copy">
          <p class="eyebrow" data-eyebrow></p>
          <h1><span data-title-a></span><br><em data-title-b></em></h1>
          <p class="lede" data-lede></p>
          <div class="hero__actions">
            <button class="button button--light" type="button" data-share></button>
            <button class="button button--ghost" type="button" data-run></button>
            <button class="button button--ghost" type="button" data-random></button>
          </div>
          <input data-copy-fallback hidden readonly>
        </div>
        <div class="stage">
          <div class="stage__map">
            <canvas aria-label="Interactive city simulation"></canvas>
            <div class="stage__badge"><span data-weather-label></span><strong data-clock></strong></div>
          </div>
          <div class="skies" role="group" data-skies>${weatherOptions.map((kind) => `<button type="button" data-sky="${kind}"></button>`).join('')}</div>
        </div>
      </section>
      <section class="lab">
        <aside class="controls panel">
          <div class="panel__title"><span>CONTROL ROOM</span><h2 data-control-title></h2></div>
          <label class="select"><span data-weather></span><select data-weather-select>${weatherOptions.map((item) => `<option value="${item}">${item}</option>`).join('')}</select></label>
          <label class="range"><span><b data-time-label></b><output data-output="time"></output></span><input id="time" type="range" min="0" max="23.9" step="0.1"></label>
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
  const progress = app.querySelector<HTMLElement>('[data-progress]')!;
  const labels = new Map<string, HTMLElement>();
  const setText = (selector: string, text: string) => {
    let element = labels.get(selector);
    if (!element) {
      element = app.querySelector<HTMLElement>(selector) ?? undefined;
      if (element) labels.set(selector, element);
    }
    if (element && element.textContent !== text) element.textContent = text;
  };

  function renderFrame(snapshot: ReturnType<CitySimulation['snapshot']>) {
    if (canvasVisible) drawCity(canvas, snapshot, controls);
    updateReadouts(snapshot);
  }

  function requestSingleDraw() {
    if (!ready || singleDrawId !== null) return;
    singleDrawId = requestAnimationFrame(() => {
      singleDrawId = null;
      renderFrame(simulation.snapshot(controls));
    });
  }

  function syncLoop() {
    if (!ready) return;
    if (shouldAnimate()) {
      if (rafId === null) {
        lastTime = performance.now();
        fpsTime = lastTime;
        frameCount = 0;
        rafId = requestAnimationFrame(frame);
      }
      return;
    }
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  const weatherSelect = app.querySelector<HTMLSelectElement>('[data-weather-select]')!;
  const skies = app.querySelectorAll<HTMLButtonElement>('[data-sky]');
  const skyLabel = (kind: WeatherKind) => lang === 'zh' ? weatherZh[kind] : weatherLabel(kind);

  function setWeather(kind: WeatherKind) {
    controls.weather = kind;
    weatherSelect.value = kind;
    for (const button of skies) button.setAttribute('aria-pressed', String(button.dataset.sky === kind));
    const cap = Math.round(weatherSpeedFactor(kind, controls.weatherIntensity) * 100);
    setText('[data-weather-label]', `${skyLabel(kind)} · ${copy[lang].limit} ${cap}%`);
    if (paused) requestSingleDraw();
  }

  skies.forEach((button, i) => button.addEventListener('click', () => setWeather(weatherOptions[i])));
  app.querySelector<HTMLAnchorElement>('[data-home-link]')?.addEventListener('click', (event) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
    if (cameFromXunqiao && window.history.length === entryHistoryLength && window.history.length > 1) {
      event.preventDefault();
      window.history.back();
    }
  });
  function applyLanguage() {
    const t = copy[lang];
    document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en';
    document.title = lang === 'zh' ? 'Micro City Sim — 一座小城，五种天气' : 'Micro City Sim — One city, five skies';
    setText('[data-control-title]', t.controls);
    setText('[data-share]', t.share);
    app.querySelector('[data-skies]')!.setAttribute('aria-label', t.weather);
    canvas.setAttribute('aria-label', lang === 'zh' ? '小城车流模拟' : 'Interactive city simulation');
    weatherOptions.forEach((kind, i) => {
      weatherSelect.options[i].textContent = skyLabel(kind);
      skies[i].textContent = skyLabel(kind);
    });
    setWeather(controls.weather);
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
    setText('[data-home-link]', t.home);
    setText('[data-language]', lang === 'zh' ? 'EN' : '中文');
    app.querySelector<HTMLElement>('[data-cards]')!.innerHTML = t.cards.map(([title, body]) => `<article><h3>${title}</h3><p>${body}</p></article>`).join('');
    updateReadouts(simulation.snapshot(controls));
    if (paused) requestSingleDraw();
  }

  function updateReadouts(snapshot: ReturnType<CitySimulation['snapshot']>) {
    setText('[data-v]', String(snapshot.metrics.vehicleCount));
    setText('[data-avg]', format(snapshot.metrics.averageSpeed));
    setText('[data-stopped]', String(snapshot.metrics.stoppedVehicles));
    setText('[data-people]', String(snapshot.metrics.pedestrianCount));
    setText('[data-bus-count]', String(snapshot.metrics.buses));
    setText('[data-fps]', String(Math.round(fps)));
    setText('[data-phase]', snapshot.phase === 'east-west' ? copy[lang].phaseEw : copy[lang].phaseNs);
    setText('[data-clock]', clockLabel(controls.timeOfDay));
    progress.style.transform = `scaleX(${(snapshot.time % 12) / 12})`;
    setText('[data-run-state]', paused ? copy[lang].pausedState : copy[lang].running);
  }

  bindRange('time', controls.timeOfDay, (value) => {
    controls.timeOfDay = value;
    if (paused) requestSingleDraw();
  });
  bindRange('density', controls.trafficDensity, (value) => {
    controls.trafficDensity = value;
    simulation.setTrafficDensity(value);
    if (paused) requestSingleDraw();
  });
  bindRange('speed', controls.simSpeed, (value) => {
    controls.simSpeed = value;
    if (paused) requestSingleDraw();
  });
  bindRange('intensity', controls.weatherIntensity, (value) => {
    controls.weatherIntensity = value;
    setWeather(controls.weather);
  });

  weatherSelect.addEventListener('change', () => setWeather(weatherSelect.value as WeatherKind));
  for (const key of ['pedestrians', 'buses'] as const) {
    const toggle = app.querySelector<HTMLInputElement>(`[data-${key}]`)!;
    toggle.checked = controls[key];
    toggle.addEventListener('change', () => {
      controls[key] = toggle.checked;
      simulation.setGroups(controls);
      if (paused) requestSingleDraw();
    });
  }

  const fallback = app.querySelector<HTMLInputElement>('[data-copy-fallback]')!;
  async function copyText(value: string, selector: string, label: 'share' | 'copySeed') {
    fallback.hidden = true;
    try {
      await navigator.clipboard.writeText(value);
      setText(selector, lang === 'zh' ? '已复制' : 'Copied');
      window.setTimeout(() => setText(selector, copy[lang][label]), 1300);
    } catch {
      fallback.setAttribute('aria-label', copy[lang][label]);
      fallback.value = value;
      fallback.hidden = false;
      fallback.select();
    }
  }
  app.querySelector('[data-share]')!.addEventListener('click', () =>
    copyText(scenarioLink(location.href, { seed, lang, controls }), '[data-share]', 'share'));
  app.querySelector('[data-copy-seed]')!.addEventListener('click', () =>
    copyText(String(seed), '[data-copy-seed]', 'copySeed'));
  const pendingBlobUrls = new Set<string>();
  const releaseBlobUrl = (url: string) => {
    pendingBlobUrls.delete(url);
    URL.revokeObjectURL(url);
  };
  window.addEventListener('pagehide', () => {
    for (const url of pendingBlobUrls) releaseBlobUrl(url);
  });
  app.querySelector<HTMLButtonElement>('[data-export]')!.addEventListener('click', () => {
    const payload = { seed, controls, snapshot: simulation.snapshot(controls) };
    const url = URL.createObjectURL(new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }));
    pendingBlobUrls.add(url);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `micro-city-${seed}.json`;
    anchor.click();
    // Give the browser time to start the download before releasing the blob.
    window.setTimeout(() => releaseBlobUrl(url), 10_000);
  });
  app.querySelector<HTMLButtonElement>('[data-language]')!.addEventListener('click', () => {
    lang = lang === 'zh' ? 'en' : 'zh';
    applyLanguage();
  });
  app.querySelector<HTMLButtonElement>('[data-random]')!.addEventListener('click', () => {
    seed = Math.floor(Math.random() * 99_999_999);
    simulation = new CitySimulation({ seed, ...controls });
    setText('[data-seed]', String(seed));
    if (paused) requestSingleDraw();
  });
  app.querySelector<HTMLButtonElement>('[data-reset]')!.addEventListener('click', () => {
    simulation = new CitySimulation({ seed, ...controls });
    if (paused) requestSingleDraw();
  });
  const togglePause = () => {
    paused = !paused;
    applyLanguage();
    syncLoop();
  };
  for (const selector of ['[data-run]', '[data-pause]']) {
    app.querySelector<HTMLButtonElement>(selector)!.addEventListener('click', togglePause);
  }

  window.addEventListener('keydown', (event) => {
    const target = event.target as HTMLElement | null;
    if (event.repeat || event.isComposing || event.ctrlKey || event.altKey || event.metaKey || target?.matches('input, select, textarea, [contenteditable]')) return;
    if (event.code === 'Space' && target?.closest('button, a')) return;
    if (event.code === 'Space') {
      event.preventDefault();
      togglePause();
    } else if (event.key.toLowerCase() === 'r') {
      app.querySelector<HTMLButtonElement>('[data-random]')!.click();
    } else if (/^[1-5]$/.test(event.key)) {
      setWeather(weatherOptions[Number(event.key) - 1]);
    }
  });

  const frame = (now: number) => {
    rafId = null;
    if (!shouldAnimate()) return;
    const dt = Math.min(0.1, (now - lastTime) / 1000);
    lastTime = now;
    frameCount += 1;
    if (now - fpsTime > 500) {
      fps = (frameCount * 1000) / (now - fpsTime);
      frameCount = 0;
      fpsTime = now;
    }
    const snapshot = simulation.step(dt, controls);
    renderFrame(snapshot);
    rafId = requestAnimationFrame(frame);
  };

  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver((entries) => {
      const wasVisible = canvasVisible;
      for (const entry of entries) {
        if (entry.target === canvas) canvasVisible = entry.isIntersecting;
        else if (entry.isIntersecting) visibleReadouts.add(entry.target);
        else visibleReadouts.delete(entry.target);
      }
      syncLoop();
      if (paused && !wasVisible && canvasVisible) requestSingleDraw();
    });
    observer.observe(canvas);
    // On a narrow screen the instruments can be a viewport below the map.
    app.querySelectorAll('.metrics, .signal-track').forEach(node => observer.observe(node));
  }

  if ('ResizeObserver' in window) {
    const resizeObserver = new ResizeObserver(() => {
      if (paused) requestSingleDraw();
    });
    resizeObserver.observe(canvas);
  }

  window.addEventListener('resize', () => {
    if (paused) requestSingleDraw();
  });

  reducedMotion.addEventListener('change', (event) => {
    if (event.matches && !paused) togglePause();
  });

  document.addEventListener('visibilitychange', () => {
    documentVisible = !document.hidden;
    syncLoop();
    if (paused && documentVisible && canvasVisible) requestSingleDraw();
  });

  ready = true;
  applyLanguage();
  renderFrame(simulation.snapshot(controls));
  syncLoop();

  (window as typeof window & { __MICRO_CITY_DEMO__?: unknown }).__MICRO_CITY_DEMO__ = {
    setWeather,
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
