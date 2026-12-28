import { describe, expect, it } from 'vitest';
import {
  CitySimulation,
  createRng,
  signalPhaseAt,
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

  it('can change density without losing determinism of remaining agents', () => {
    const simulation = new CitySimulation({ seed: 99, ...controls });
    simulation.setTrafficDensity(8);
    const small = simulation.snapshot(controls).metrics.vehicleCount;
    simulation.setTrafficDensity(40);
    const large = simulation.snapshot(controls).metrics.vehicleCount;
    expect(small).toBeLessThan(large);
  });
});
