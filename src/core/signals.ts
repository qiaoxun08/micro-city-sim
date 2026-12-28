import type { Axis } from './types';

export const SIGNAL_CYCLE_SECONDS = 12;
export const AMBER_SECONDS = 2;

export function signalPhaseAt(time: number): 'east-west' | 'north-south' {
  return Math.floor(Math.max(0, time) / SIGNAL_CYCLE_SECONDS) % 2 === 0 ? 'east-west' : 'north-south';
}

export function signalStateAt(time: number, axis: Axis): 'green' | 'amber' | 'red' {
  const cycleTime = Math.max(0, time) % SIGNAL_CYCLE_SECONDS;
  const greenAxis = signalPhaseAt(time);
  const active = axis === 'horizontal' ? 'east-west' : 'north-south';
  if (cycleTime >= SIGNAL_CYCLE_SECONDS - AMBER_SECONDS) {
    return greenAxis === active ? 'amber' : 'red';
  }
  return greenAxis === active ? 'green' : 'red';
}
