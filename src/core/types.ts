export type Axis = 'horizontal' | 'vertical';
export type WeatherKind = 'clear' | 'rain' | 'snow' | 'fog' | 'storm';

export interface SimulationControls {
  weather: WeatherKind;
  weatherIntensity: number;
  timeOfDay: number;
  simSpeed: number;
  trafficDensity: number;
  pedestrians: boolean;
  buses: boolean;
}

export interface VehicleAgent {
  id: number;
  kind: 'car' | 'taxi' | 'bus';
  axis: Axis;
  direction: 1 | -1;
  road: number;
  x: number;
  y: number;
  speed: number;
  targetSpeed: number;
  length: number;
  width: number;
  color: string;
  stoppedFor: number;
  busStopTimer: number;
  passengers: number;
}

export interface PedestrianAgent {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  waiting: boolean;
  crossing: boolean;
  crossingDistance: number;
  color: string;
}

export interface SimulationSnapshot {
  time: number;
  phase: 'east-west' | 'north-south';
  vehicles: VehicleAgent[];
  pedestrians: PedestrianAgent[];
  metrics: {
    vehicleCount: number;
    averageSpeed: number;
    stoppedVehicles: number;
    pedestrianCount: number;
    buses: number;
  };
}
