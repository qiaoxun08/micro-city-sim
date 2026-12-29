import { createRng } from './rng';
import { signalPhaseAt, signalStateAt } from './signals';
import type { Axis, PedestrianAgent, SimulationControls, SimulationSnapshot, VehicleAgent, WeatherKind } from './types';
import { weatherSpeedFactor } from './weather';

export const WORLD_SIZE = 1000;
export const ROAD_LINES = [120, 360, 600, 840];
const ROAD_WIDTH = 54;
const CAR_BASE_SPEED = 46;

function approach(current: number, target: number, dt: number, acceleration: number, deceleration: number) {
  const rate = target > current ? acceleration : deceleration;
  return current + Math.max(-rate * dt, Math.min(rate * dt, target - current));
}

function wrap(value: number): number {
  return ((value % WORLD_SIZE) + WORLD_SIZE) % WORLD_SIZE;
}

function forwardGap(a: number, b: number, direction: number): number {
  return direction > 0 ? wrap(b - a) : wrap(a - b);
}

function roadPoint(axis: Axis, road: number, direction: number): { x: number; y: number } {
  return axis === 'horizontal'
    ? { x: 0, y: road + direction * 10 }
    : { x: road - direction * 10, y: 0 };
}

function carColor(random: number): string {
  const colors = ['#e96b5b', '#4e89c7', '#f4c95d', '#8b73d5', '#4eb59c', '#f28bb3', '#e8e4da'];
  return colors[Math.floor(random * colors.length)];
}

export interface SimulationOptions {
  seed: number;
  trafficDensity?: number;
  pedestrians?: boolean;
  buses?: boolean;
  weather?: WeatherKind;
}

export class CitySimulation {
  private readonly random: () => number;
  private readonly vehicles: VehicleAgent[] = [];
  private readonly pedestrianAgents: PedestrianAgent[] = [];
  private nextId = 1;
  private time = 0;

  constructor(options: SimulationOptions) {
    this.random = createRng(options.seed);
    this.setTrafficDensity(options.trafficDensity ?? 32);
    if (options.pedestrians !== false) this.createPedestrians(34);
    if (options.buses !== false) this.createBuses();
  }

  private createVehicle(axis: Axis, road: number, direction: 1 | -1, kind: VehicleAgent['kind'] = 'car'): VehicleAgent {
    const point = roadPoint(axis, road, direction);
    const randomPosition = this.random() * WORLD_SIZE;
    const vehicle: VehicleAgent = {
      id: this.nextId++,
      kind,
      axis,
      direction,
      road,
      x: axis === 'horizontal' ? randomPosition : point.x,
      y: axis === 'horizontal' ? point.y : randomPosition,
      speed: 12 + this.random() * 22,
      targetSpeed: 0,
      length: kind === 'bus' ? 44 : 22,
      width: kind === 'bus' ? 17 : 12,
      color: kind === 'bus' ? '#17202a' : carColor(this.random()),
      stoppedFor: 0,
      busStopTimer: 0,
      passengers: kind === 'bus' ? Math.floor(8 + this.random() * 22) : 0,
    };
    this.vehicles.push(vehicle);
    return vehicle;
  }

  private createBuses(): void {
    for (let i = 0; i < 4; i += 1) {
      this.createVehicle(i % 2 === 0 ? 'horizontal' : 'vertical', ROAD_LINES[(i + 1) % ROAD_LINES.length], i % 3 === 0 ? -1 : 1, 'bus');
    }
  }

  private createPedestrians(count: number): void {
    for (let i = 0; i < count; i += 1) {
      const roadX = ROAD_LINES[Math.floor(this.random() * ROAD_LINES.length)];
      const roadY = ROAD_LINES[Math.floor(this.random() * ROAD_LINES.length)];
      const horizontal = this.random() > 0.5;
      this.pedestrianAgents.push({
        id: this.nextId++,
        x: roadX + (this.random() - 0.5) * 48,
        y: roadY + (this.random() - 0.5) * 48,
        vx: horizontal ? (this.random() > 0.5 ? 1 : -1) * (7 + this.random() * 8) : 0,
        vy: horizontal ? 0 : (this.random() > 0.5 ? 1 : -1) * (7 + this.random() * 8),
        waiting: this.random() > 0.65,
        crossing: this.random() > 0.35,
        color: this.random() > 0.5 ? '#e96b5b' : '#4e89c7',
      });
    }
  }

  setTrafficDensity(count: number): void {
    const target = Math.max(0, Math.round(count));
    const cars = this.vehicles.filter((vehicle) => vehicle.kind !== 'bus');
    while (cars.length > target) {
      const removed = cars.pop();
      const index = this.vehicles.indexOf(removed!);
      if (index >= 0) this.vehicles.splice(index, 1);
    }
    while (cars.length < target) {
      const axis: Axis = this.random() > 0.5 ? 'horizontal' : 'vertical';
      const road = ROAD_LINES[Math.floor(this.random() * ROAD_LINES.length)];
      cars.push(this.createVehicle(axis, road, this.random() > 0.5 ? 1 : -1));
    }
  }

  setGroups({ buses, pedestrians }: Pick<SimulationControls, 'buses' | 'pedestrians'>): void {
    if (!pedestrians) this.pedestrianAgents.length = 0;
    else if (!this.pedestrianAgents.length) this.createPedestrians(34);

    if (buses && !this.vehicles.some(vehicle => vehicle.kind === 'bus')) this.createBuses();
    if (!buses) {
      // Hidden buses must not block cars in the following-distance model.
      for (let i = this.vehicles.length - 1; i >= 0; i -= 1) {
        if (this.vehicles[i].kind === 'bus') this.vehicles.splice(i, 1);
      }
    }
  }

  private nearestVehicleAhead(vehicle: VehicleAgent): number {
    let nearest = Number.POSITIVE_INFINITY;
    for (const other of this.vehicles) {
      if (other === vehicle || other.axis !== vehicle.axis || other.direction !== vehicle.direction) continue;
      const sameLane = vehicle.axis === 'horizontal'
        ? Math.abs(other.y - vehicle.y) < 4
        : Math.abs(other.x - vehicle.x) < 4;
      if (!sameLane) continue;
      const position = vehicle.axis === 'horizontal' ? vehicle.x : vehicle.y;
      const otherPosition = other.axis === 'horizontal' ? other.x : other.y;
      const gap = forwardGap(position, otherPosition, vehicle.direction) - vehicle.length / 2 - other.length / 2;
      nearest = Math.min(nearest, gap);
    }
    return nearest;
  }

  private distanceToNextSignal(vehicle: VehicleAgent): number {
    const position = vehicle.axis === 'horizontal' ? vehicle.x : vehicle.y;
    let nearest = Number.POSITIVE_INFINITY;
    for (const road of ROAD_LINES) {
      const gap = forwardGap(position, road, vehicle.direction);
      if (gap > 3) nearest = Math.min(nearest, gap);
    }
    return nearest;
  }

  private busShouldStop(vehicle: VehicleAgent): boolean {
    if (vehicle.kind !== 'bus' || vehicle.busStopTimer > 0) return false;
    const position = vehicle.axis === 'horizontal' ? vehicle.x : vehicle.y;
    return ROAD_LINES.some((road) => {
      const gap = forwardGap(position, road, vehicle.direction);
      return gap > 1 && gap < 18;
    });
  }

  step(dt: number, controls: SimulationControls): SimulationSnapshot {
    const delta = Math.min(0.1, Math.max(0, dt)) * Math.max(0, controls.simSpeed);
    this.time += delta;
    const weatherFactor = weatherSpeedFactor(controls.weather, controls.weatherIntensity);

    for (const vehicle of this.vehicles) {
      const maxSpeed = (vehicle.kind === 'bus' ? 32 : CAR_BASE_SPEED) * weatherFactor;
      let target = maxSpeed;

      const gap = this.nearestVehicleAhead(vehicle);
      if (gap < 32) target = Math.min(target, Math.max(0, gap - 8) * 1.25);

      const signal = signalStateAt(this.time, vehicle.axis);
      const signalGap = this.distanceToNextSignal(vehicle);
      if (signal !== 'green' && signalGap < 78) target = Math.min(target, Math.max(0, signalGap - 24) * 0.8);

      if (vehicle.kind === 'bus' && vehicle.busStopTimer > 0) {
        vehicle.busStopTimer = Math.max(0, vehicle.busStopTimer - delta);
        target = 0;
      } else if (this.busShouldStop(vehicle)) {
        vehicle.busStopTimer = 2.2;
        target = 0;
        vehicle.passengers = Math.max(0, vehicle.passengers + (this.random() > 0.5 ? 1 : -1));
      }

      vehicle.targetSpeed = target;
      vehicle.speed = approach(vehicle.speed, target, delta, 19, 36);
      vehicle.stoppedFor = vehicle.speed < 1.2 ? vehicle.stoppedFor + delta : 0;

      if (vehicle.axis === 'horizontal') vehicle.x = wrap(vehicle.x + vehicle.direction * vehicle.speed * delta);
      else vehicle.y = wrap(vehicle.y + vehicle.direction * vehicle.speed * delta);
    }

    if (controls.pedestrians) {
      for (const pedestrian of this.pedestrianAgents) {
        const canCross = signalStateAt(this.time, pedestrian.vx !== 0 ? 'vertical' : 'horizontal') === 'red';
        if (pedestrian.waiting && canCross) {
          pedestrian.waiting = false;
          pedestrian.crossing = true;
        }
        if (!pedestrian.waiting) {
          pedestrian.x = wrap(pedestrian.x + pedestrian.vx * delta);
          pedestrian.y = wrap(pedestrian.y + pedestrian.vy * delta);
          if (this.random() < 0.0008) pedestrian.waiting = true;
        }
      }
    }

    return this.snapshot(controls);
  }

  snapshot(controls: SimulationControls): SimulationSnapshot {
    const activeVehicles = controls.buses ? this.vehicles : this.vehicles.filter((vehicle) => vehicle.kind !== 'bus');
    const averageSpeed = activeVehicles.length
      ? activeVehicles.reduce((sum, vehicle) => sum + vehicle.speed, 0) / activeVehicles.length
      : 0;
    return {
      time: this.time,
      phase: signalPhaseAt(this.time),
      vehicles: activeVehicles.map((vehicle) => ({ ...vehicle })),
      pedestrians: controls.pedestrians ? this.pedestrianAgents.map((pedestrian) => ({ ...pedestrian })) : [],
      metrics: {
        vehicleCount: activeVehicles.length,
        averageSpeed,
        stoppedVehicles: activeVehicles.filter((vehicle) => vehicle.speed < 1.2).length,
        pedestrianCount: controls.pedestrians ? this.pedestrianAgents.length : 0,
        buses: activeVehicles.filter((vehicle) => vehicle.kind === 'bus').length,
      },
    };
  }
}

export function roadWidth(): number {
  return ROAD_WIDTH;
}
