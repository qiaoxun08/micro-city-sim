# Architecture

## Simulation core

`src/core/` owns deterministic RNG, signal phases, vehicle following, bus dwell, pedestrians, weather speed factors, and live metrics. It has no DOM dependency.

## Renderer

`src/render/canvas.ts` maps the simulation snapshot to a synthetic city. Static city geometry is cached separately from dynamic agents, signals, weather, and daylight.

## Playground

`src/main.ts` binds controls, keyboard shortcuts, language state, snapshot export, and animation scheduling.

## Quality boundary

The city is generated from seeds and local controls. There are no accounts, network requests, maps, private locations, or telemetry.
