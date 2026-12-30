import { createRng } from './rng';
import { signalPhaseAt, signalStateAt } from './signals';
import type { Axis, PedestrianAgent, SimulationControls, SimulationSnapshot, VehicleAgent, WeatherKind } from './types';
import { weatherSpeedFactor } from './weather';

export const WORLD_SIZE = 1000;
export const ROAD_LINES = [120, 360, 600, 840];
export const BUS_STOPS = { horizontal: [220, 720], vertical: [220, 720] } as const;
export const BUS_CAPACITY = 44;
const ROAD_WIDTH = 54;
const CAR_BASE_SPEED = 46;

function approach(current: number, target: number, dt: number, acceleration: number, deceleration: number) {
  const rate = target > current ? acceleration : deceleration;
  return current + Math.max(-rate * dt, Math.min(rate * dt, target - current));
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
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
  private busesEnabled: boolean;
  private pedestriansEnabled: boolean;
  private nextId = 1;
  private time = 0;

  constructor(options: SimulationOptions) {
    this.random = createRng(options.seed);
    this.busesEnabled = options.buses !== false;
    this.pedestriansEnabled = options.pedestrians !== false;
    this.setTrafficDensity(options.trafficDensity ?? 32);
    // Keep disabled groups alive so toggling a layer does not reset its state.
    this.createPedestrians(34);
    this.createBuses();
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
        crossingDistance: 0,
        color: this.random() > 0.5 ? '#e96b5b' : '#4e89c7',
      });
    }
  }

  setTrafficDensity(count: number): void {
    if (!Number.isFinite(count)) throw new TypeError('trafficDensity must be a finite number.');
    if (count > 1000) throw new RangeError('trafficDensity must be less than or equal to 1000.');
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
    this.busesEnabled = buses;
    this.pedestriansEnabled = pedestrians;
    if (!this.pedestrianAgents.length) this.createPedestrians(34);
    if (!this.vehicles.some(vehicle => vehicle.kind === 'bus')) this.createBuses();
  }

  private nearestVehicleAhead(vehicle: VehicleAgent): number {
    let nearest = Number.POSITIVE_INFINITY;
    for (const other of this.vehicles) {
      if (other === vehicle || other.axis !== vehicle.axis || other.direction !== vehicle.direction) continue;
      if (other.kind === 'bus' && !this.busesEnabled) continue;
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
    return BUS_STOPS[vehicle.axis].some((stop) => {
      const gap = forwardGap(position, stop, vehicle.direction);
      return gap > 1 && gap < 18;
    });
  }

  private vehicleWouldConflict(
    pedestrian: PedestrianAgent,
    nextX: number,
    nextY: number,
    delta: number,
  ): boolean {
    const pedestrianBox = {
      left: nextX - 5,
      right: nextX + 5,
      top: nextY - 5,
      bottom: nextY + 5,
    };
    for (const vehicle of this.vehicles) {
      if (vehicle.kind === 'bus' && !this.busesEnabled) continue;
      const movement = vehicle.direction * vehicle.speed * delta;
      const x = vehicle.axis === 'horizontal' ? vehicle.x + movement : vehicle.x;
      const y = vehicle.axis === 'horizontal' ? vehicle.y : vehicle.y + movement;
      const halfLength = vehicle.length / 2 + 4;
      const halfWidth = vehicle.width / 2 + 4;
      const left = x - (vehicle.axis === 'horizontal' ? halfLength : halfWidth);
      const right = x + (vehicle.axis === 'horizontal' ? halfLength : halfWidth);
      const top = y - (vehicle.axis === 'horizontal' ? halfWidth : halfLength);
      const bottom = y + (vehicle.axis === 'horizontal' ? halfWidth : halfLength);
      if (pedestrianBox.left < right && pedestrianBox.right > left
        && pedestrianBox.top < bottom && pedestrianBox.bottom > top) return true;
    }
    return false;
  }

  step(dt: number, controls: SimulationControls): SimulationSnapshot {
    const delta = Math.min(0.1, Math.max(0, dt)) * Math.max(0, controls.simSpeed);
    this.time += delta;
    const weatherFactor = weatherSpeedFactor(controls.weather, controls.weatherIntensity);

    for (const vehicle of this.vehicles) {
      if (vehicle.kind === 'bus' && !this.busesEnabled) continue;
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
        vehicle.passengers = clamp(vehicle.passengers + (this.random() > 0.5 ? 1 : -1), 0, BUS_CAPACITY);
      }

      vehicle.targetSpeed = target;
      vehicle.speed = approach(vehicle.speed, target, delta, 19, 36);
      vehicle.stoppedFor = vehicle.speed < 1.2 ? vehicle.stoppedFor + delta : 0;

      if (vehicle.axis === 'horizontal') vehicle.x = wrap(vehicle.x + vehicle.direction * vehicle.speed * delta);
      else vehicle.y = wrap(vehicle.y + vehicle.direction * vehicle.speed * delta);
    }

    if (this.pedestriansEnabled) {
      for (const pedestrian of this.pedestrianAgents) {
        const canCross = signalStateAt(this.time, pedestrian.vx !== 0 ? 'vertical' : 'horizontal') === 'red';
        if (pedestrian.waiting && canCross) {
          pedestrian.waiting = false;
          pedestrian.crossing = true;
          pedestrian.crossingDistance = 0;
        }
        if (!pedestrian.waiting) {
          const nextX = wrap(pedestrian.x + pedestrian.vx * delta);
          const nextY = wrap(pedestrian.y + pedestrian.vy * delta);
          if (this.vehicleWouldConflict(pedestrian, nextX, nextY, delta)) continue;
          pedestrian.x = nextX;
          pedestrian.y = nextY;
          pedestrian.crossingDistance += Math.hypot(pedestrian.vx, pedestrian.vy) * delta;
          if (pedestrian.crossing && pedestrian.crossingDistance >= ROAD_WIDTH) {
            pedestrian.waiting = true;
            pedestrian.crossing = false;
            pedestrian.crossingDistance = 0;
          } else if (this.random() < 0.0008) {
            pedestrian.waiting = true;
            pedestrian.crossing = false;
            pedestrian.crossingDistance = 0;
          }
        }
      }
    }

    return this.snapshot(controls);
  }

  snapshot(controls: SimulationControls): SimulationSnapshot {
    const activeVehicles = this.busesEnabled
      ? this.vehicles
      : this.vehicles.filter((vehicle) => vehicle.kind !== 'bus');
    const averageSpeed = activeVehicles.length
      ? activeVehicles.reduce((sum, vehicle) => sum + vehicle.speed, 0) / activeVehicles.length
      : 0;
    return {
      time: this.time,
      phase: signalPhaseAt(this.time),
      vehicles: activeVehicles.map((vehicle) => ({ ...vehicle })),
      pedestrians: this.pedestriansEnabled ? this.pedestrianAgents.map((pedestrian) => ({ ...pedestrian })) : [],
      metrics: {
        vehicleCount: activeVehicles.length,
        averageSpeed,
        stoppedVehicles: activeVehicles.filter((vehicle) => vehicle.speed < 1.2).length,
        pedestrianCount: this.pedestriansEnabled ? this.pedestrianAgents.length : 0,
        buses: activeVehicles.filter((vehicle) => vehicle.kind === 'bus').length,
      },
    };
  }
}

export function roadWidth(): number {
  return ROAD_WIDTH;
}
