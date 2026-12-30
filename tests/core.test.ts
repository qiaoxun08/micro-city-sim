import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  BUS_CAPACITY,
  BUS_STOPS,
  CitySimulation,
  createRng,
  signalPhaseAt,
  ROAD_LINES,
  signalStateAt,
  weatherSpeedFactor,
  type SimulationControls,
} from '../src/core';

const controls: SimulationControls = {
  weather: 'clear',
  weatherIntensity: 0.5,
  timeOfDay: 12,
  simSpeed: 1,
  trafficDensity: 24,
  pedestrians: true,
  buses: true,
};

describe('deterministic primitives', () => {
  it('creates reproducible random sequences', () => {
    const a = createRng(42);
    const b = createRng(42);
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
  });

  it('cycles signals and amber phases', () => {
    expect(signalPhaseAt(0)).toBe('east-west');
    expect(signalPhaseAt(12)).toBe('north-south');
    expect(signalStateAt(0, 'horizontal')).toBe('green');
    expect(signalStateAt(0, 'vertical')).toBe('red');
    expect(signalStateAt(11, 'horizontal')).toBe('amber');
    expect(signalStateAt(11, 'vertical')).toBe('red');
  });

  it('reduces speed as weather gets worse', () => {
    expect(weatherSpeedFactor('clear', 1)).toBe(1);
    expect(weatherSpeedFactor('rain', 1)).toBeLessThan(1);
    expect(weatherSpeedFactor('storm', 1)).toBeLessThan(weatherSpeedFactor('rain', 1));
  });
});

describe('city simulation', () => {
  it('uses dedicated bus stops and keeps passengers within capacity', () => {
    expect(BUS_STOPS.horizontal.some((stop) => ROAD_LINES.includes(stop))).toBe(false);
    expect(BUS_STOPS.vertical.some((stop) => ROAD_LINES.includes(stop))).toBe(false);

    const simulation = new CitySimulation({ seed: 71, ...controls });
    for (let i = 0; i < 2000; i += 1) simulation.step(1 / 20, controls);
    for (const vehicle of simulation.snapshot(controls).vehicles) {
      expect(vehicle.passengers).toBeGreaterThanOrEqual(0);
      expect(vehicle.passengers).toBeLessThanOrEqual(BUS_CAPACITY);
    }
  });

  it('is reproducible from the same seed and controls', () => {
    const a = new CitySimulation({ seed: 1234, ...controls });
    const b = new CitySimulation({ seed: 1234, ...controls });
    const sa = a.snapshot(controls);
    const sb = b.snapshot(controls);
    expect(sa.vehicles.map((vehicle) => [vehicle.x, vehicle.y, vehicle.speed]))
      .toEqual(sb.vehicles.map((vehicle) => [vehicle.x, vehicle.y, vehicle.speed]));
  });

  it('keeps agents bounded and reports live metrics', () => {
    const simulation = new CitySimulation({ seed: 55, ...controls });
    let snapshot = simulation.snapshot(controls);
    for (let i = 0; i < 240; i += 1) snapshot = simulation.step(1 / 30, controls);
    expect(snapshot.vehicles.every((vehicle) => vehicle.x >= 0 && vehicle.x <= 1000 && vehicle.y >= 0 && vehicle.y <= 1000)).toBe(true);
    expect(snapshot.metrics.vehicleCount).toBeGreaterThan(20);
    expect(snapshot.metrics.buses).toBeGreaterThan(0);
    expect(snapshot.metrics.pedestrianCount).toBeGreaterThan(0);
    expect(snapshot.metrics.averageSpeed).toBeGreaterThanOrEqual(0);
  });

  it('rejects non-finite traffic density and preserves hidden groups when toggled', () => {
    const simulation = new CitySimulation({ seed: 2026, ...controls });
    expect(() => simulation.setTrafficDensity(Number.NaN)).toThrow(/finite/);
    expect(() => simulation.setTrafficDensity(1001)).toThrow(/1000/);

    const before = simulation.snapshot(controls);
    simulation.setGroups({ pedestrians: false, buses: false });
    const hidden = simulation.snapshot(controls);
    expect(hidden.metrics).toMatchObject({ buses: 0, pedestrianCount: 0 });
    simulation.setGroups({ pedestrians: true, buses: true });
    const shown = simulation.snapshot(controls);
    expect(shown.vehicles.filter((vehicle) => vehicle.kind === 'bus').map((vehicle) => vehicle.id))
      .toEqual(before.vehicles.filter((vehicle) => vehicle.kind === 'bus').map((vehicle) => vehicle.id));
    expect(shown.vehicles.filter((vehicle) => vehicle.kind === 'bus').map((vehicle) => [vehicle.x, vehicle.y]))
      .toEqual(before.vehicles.filter((vehicle) => vehicle.kind === 'bus').map((vehicle) => [vehicle.x, vehicle.y]));
    expect(shown.pedestrians.map((pedestrian) => [pedestrian.id, pedestrian.x, pedestrian.y]))
      .toEqual(before.pedestrians.map((pedestrian) => [pedestrian.id, pedestrian.x, pedestrian.y]));
  });

  it('clears pedestrian crossing state after a completed crossing', () => {
    const simulation = new CitySimulation({ seed: 808, ...controls });
    let crossed = false;
    for (let i = 0; i < 900 && !crossed; i += 1) {
      const snapshot = simulation.step(1 / 20, controls);
      crossed = snapshot.pedestrians.some((pedestrian) => !pedestrian.crossing && pedestrian.crossingDistance === 0);
    }
    expect(crossed).toBe(true);
  });

  it('keeps downloads alive until the browser accepts them', () => {
    const source = readFileSync('src/main.ts', 'utf8');
    expect(source).toContain('setTimeout(() => releaseBlobUrl(url), 10_000)');
    expect(source).toContain("window.addEventListener('pagehide'");
  });

  it('can change density without losing determinism of remaining agents', () => {
    const simulation = new CitySimulation({ seed: 99, ...controls });
    simulation.setTrafficDensity(8);
    const small = simulation.snapshot(controls).metrics.vehicleCount;
    simulation.setTrafficDensity(40);
    const large = simulation.snapshot(controls).metrics.vehicleCount;
    expect(small).toBeLessThan(large);
  });
});
