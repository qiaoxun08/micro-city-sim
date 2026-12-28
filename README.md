# Micro City Sim

A traffic simulation built with TypeScript and Canvas. Press `1` for clear skies or `5` for a storm. The street layout stays the same.

[Live demo](https://qiaoxun08.github.io/micro-city-sim/) · [简体中文](README_CN.md) · [Quick start](#quick-start) · [![CI](https://github.com/qiaoxun08/micro-city-sim/actions/workflows/ci.yml/badge.svg)](https://github.com/qiaoxun08/micro-city-sim/actions/workflows/ci.yml) [![MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

![Traffic and weather changing on the city grid](assets/demo.gif)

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

The same seed and starting settings reproduce the initial scene. To compare runs exactly, replay the same time steps and control changes. All data is synthetic.

[Simulation loop](src/core/simulation.ts) · [Signal timing](src/core/signals.ts) · [Canvas renderer](src/render/canvas.ts) · [Tests](tests/core.test.ts)

Run `npm run check` for type checking, tests and a production build.

[Architecture](ARCHITECTURE.md) · [Contributing](CONTRIBUTING.md) · [Security](SECURITY.md) · [Changelog](CHANGELOG.md) · [MIT](LICENSE)
