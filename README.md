# Micro City Sim

How does a storm change traffic on the same street? Switch between five skies in a TypeScript and Canvas simulation, then share the starting conditions with a link.

[Live demo](https://demo.xunqiao.xyz/micro-city-sim/?lang=en) ([GitHub Pages fallback](https://qiaoxun08.github.io/micro-city-sim/?lang=en)) · [More projects](https://xunqiao.xyz/projects) · [简体中文](README_CN.md) · [Quick start](#quick-start) · [![CI](https://github.com/qiaoxun08/micro-city-sim/actions/workflows/ci.yml/badge.svg)](https://github.com/qiaoxun08/micro-city-sim/actions/workflows/ci.yml) [![MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

[![Traffic and weather changing on the city grid](assets/demo.gif)](https://demo.xunqiao.xyz/micro-city-sim/?seed=42&density=46&intensity=1&lang=en&weather=storm&time=18)

**Start with seed 42** · [Clear morning](https://demo.xunqiao.xyz/micro-city-sim/?seed=42&density=46&intensity=1&lang=en&weather=clear&time=8) · [Storm at dusk](https://demo.xunqiao.xyz/micro-city-sim/?seed=42&density=46&intensity=1&lang=en&weather=storm&time=18) · [Snow at night](https://demo.xunqiao.xyz/micro-city-sim/?seed=42&density=46&intensity=1&lang=en&weather=snow&time=21)

## Quick start

Use Node.js 20+ and npm 10+. Open the URL printed by Vite.

```bash
git clone https://github.com/qiaoxun08/micro-city-sim.git
cd micro-city-sim
npm ci
npm run dev
```

## Weather and speed limits

1. Set weather intensity to `1`. Press **1** for clear skies and watch average speed.
2. Press **5** for a storm. The [weather model](src/core/weather.ts) lowers the speed cap to **55%** of the clear-weather value. Gaps and lights still affect each vehicle.
3. Press **Space** to pause. Export a JSON snapshot with the seed, controls and current state. **R** generates a new city.

On mobile, tap a weather button under the map. **Copy scene link** saves the seed and all controls. The [link](src/scenario.ts) starts at time zero. Use the JSON snapshot for current vehicle positions. To compare runs exactly, replay the same time steps and control changes. All data is synthetic.

[Simulation loop](src/core/simulation.ts) · [Signal timing](src/core/signals.ts) · [Canvas renderer](src/render/canvas.ts) · [Tests](tests/core.test.ts)

Run `npm run check` for type checking, tests and a production build.

[Architecture](ARCHITECTURE.md) · [Contributing](CONTRIBUTING.md) · [Security](SECURITY.md) · [Changelog](CHANGELOG.md) · [MIT](LICENSE)
