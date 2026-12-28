# Micro City Sim
> **一座会自己思考、等灯、避雨的小城。**
>
> 确定性、天气感知的交通与人群模拟 Playground：车辆、红绿灯、公交、行人和昼夜共同构成一个可玩的微型城市。
>
> A deterministic, weather-aware traffic and crowd playground where vehicles, signals, buses, people, and daylight share one living city.

**A tiny city that thinks.**

Micro City Sim is a deterministic, weather-aware traffic and pedestrian simulation playground built with TypeScript and Canvas. Cars follow one another, brake at traffic lights, slow down in bad weather, and wrap around a synthetic city grid. Pedestrians cross at intersections, buses dwell at stops, and the whole scene changes with daylight and weather.

![Micro City Sim demo](assets/demo.gif)

## Why teams download it

- The first viewport proves the idea instead of describing it.
- The interaction exposes the mechanism instead of hiding it behind marketing copy.
- The repository is usable, testable, responsive, and safe to adapt.

## What is actually simulated

- **Traffic signals:** east–west and north–south phases with amber transitions.
- **Vehicle following:** each vehicle considers leading-vehicle gaps, lane direction, traffic lights, and braking distance.
- **Weather response:** clear, rain, snow, fog, and storm alter target speed and visibility.
- **Buses:** slower agents with stop dwell and passenger counts.
- **Pedestrians:** crosswalk agents that wait when traffic has the right of way.
- **Deterministic seeds:** the same seed and controls create the same initial world.
- **Day/night rendering:** time of day changes ambient color, windows, roads, and visibility.

## Live playground

```bash
npm install
npm run dev
```

Open the local URL printed by Vite. Change the seed, weather, time, density, simulation speed, and agent toggles. The metrics panel reports live vehicle counts, average speed, stopped vehicles, people, buses, FPS, and signal phase.

Production preview:

```bash
npm run preview
```

## Why it is useful

This project is a compact reference for:

- deterministic simulation state;
- simple car-following behavior;
- signal-aware movement;
- Canvas rendering loops;
- responsive technical playgrounds;
- testing time-based simulation without screenshots or private data.

The simulation core is independent from the renderer. The `CitySimulation` class can be reused in a game, visualization, teaching demo, or generative art project.

## Project shape

```text
src/core/
  rng.ts          deterministic seeded random
  signals.ts      traffic signal phases
  simulation.ts   vehicles, buses, pedestrians, metrics
  weather.ts      weather speed and labels
src/render/
  canvas.ts       top-down city renderer
src/main.ts       interactive playground
tests/            deterministic simulation tests
```

## Tests

```bash
npm test
```

The tests cover deterministic RNG, signal phases, weather speed factors, bounded agents, live metrics, and traffic-density updates.

## Privacy

The project has no backend, accounts, analytics, network requests, or private map data. The city is entirely synthetic and generated from seeds and local controls.

## Keyboard shortcuts

- `Space` — pause or resume
- `R` — generate a new seed
- `1`–`5` — switch clear, rain, snow, fog, and storm
- `Copy seed` — copy the current deterministic seed
- `Export snapshot` — download controls, seed, agents, and metrics as JSON

Static city geometry is cached separately from the animation layer, so roads and buildings are not repainted every frame.

## GitHub Pages

Vite uses `base: './'`, so the app works at a project Pages URL such as:

```text
https://<user>.github.io/micro-city-sim/
```

The included workflow deploys `dist/` through GitHub Actions.

## License

MIT.
