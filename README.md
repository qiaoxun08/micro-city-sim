# Micro City Sim

[![CI](https://github.com/qiaoxun08/micro-city-sim/actions/workflows/ci.yml/badge.svg)](https://github.com/qiaoxun08/micro-city-sim/actions/workflows/ci.yml) [![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

> **一座会自己思考、等灯、避雨的小城。**
>
> 确定性、天气感知的交通与人群模拟 Playground：车辆、红绿灯、公交、行人与昼夜共同运行。
>
> A tiny city that thinks. A deterministic, weather-aware traffic and crowd simulation playground where signals, vehicles, buses, people, and daylight share one living city.

![Micro City Sim demo](assets/demo.gif)

## Why teams download it

- The city is a real stateful simulation, not a looping background.
- Traffic signals, vehicle following, weather, buses, and pedestrians interact.
- Seeds make the initial world reproducible.
- Controls expose the parameters that change behavior.
- Canvas rendering keeps the demo lightweight and easy to inspect.

## Quick start

```bash
npm install
npm run dev
```

## How it works

1. A seed creates a deterministic synthetic city.
2. Vehicles calculate target speed from gaps, signals, and weather.
3. Buses dwell at stops and pedestrians wait for safe crossings.
4. Weather changes speed, visibility, and surface treatment.
5. Day/night changes light, windows, roads, and atmosphere.

## What is inside

| Area | What you get |
|---|---|
| Simulation | Seeded vehicles, car following, traffic signals, buses, pedestrians |
| Weather | Clear, rain, snow, fog, storm |
| Rendering | Canvas city grid, buildings, roads, crosswalks, particles, daylight |
| Controls | Seed, density, speed, time, weather, agent toggles |
| Metrics | Vehicles, speed, stopped agents, people, buses, FPS, signal phase |
| Quality | Tests, CI, Pages workflow, responsive playground |

## Minimal usage

```ts
const city = new CitySimulation({ seed: 24681357 });
const snapshot = city.step(dt, controls);
```

## Privacy and boundaries

The city, buildings, agents, weather, and data are synthetic. The project makes no network requests.

## Requirements

- Node.js 20+
- npm 10+
- A modern evergreen browser for the playground or demo

## Project status

Active. The public scope is intentionally focused, documented, tested, and safe to adapt.

## Documentation

- `README_CN.md` — Chinese introduction
- `LICENSE` — MIT
- `CONTRIBUTING.md` — contribution boundaries
- `SECURITY.md` — security reporting
- `ARCHITECTURE.md` — project structure and boundaries
- `CONTRIBUTING.md` — contribution boundaries
- `SECURITY.md` — security reporting
- `CODE_OF_CONDUCT.md` — community expectations
- `CHANGELOG.md` — release history

## License

MIT.
