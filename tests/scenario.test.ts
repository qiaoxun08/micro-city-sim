import { expect, it } from 'vitest';
import { CitySimulation } from '../src/core';
import { clockLabel, readScenario, scenarioLink } from '../src/scenario';

it('shares only the setup, retaining a deployed subpath and all controls', () => {
  const setup = readScenario('?lang=en&seed=0&weather=storm&intensity=1&time=19.9&density=60&speed=2.5&people=0&buses=0');
  const link = new URL(scenarioLink('https://example.org/city/?ref=test#top', setup));
  expect(link.pathname).toBe('/city/');
  expect(scenarioLink('file:///private/draft/city.html', setup)).toMatch(/^https:\/\/qiaoxun08\.github\.io\/micro-city-sim\/\?/);
  expect(scenarioLink('FILE:///private/draft/city.html', setup)).toMatch(/^https:\/\/qiaoxun08\.github\.io\/micro-city-sim\/\?/);
  expect(() => scenarioLink('../city/?old=1', setup)).not.toThrow();
  expect(scenarioLink('city/?old=1', setup)).toMatch(/^https:\/\/qiaoxun08\.github\.io\/micro-city-sim\/city\/\?/);
  expect(scenarioLink({ href: 'city/?old=1' }, setup)).toMatch(/^https:\/\/qiaoxun08\.github\.io\/micro-city-sim\/city\/\?/);
  expect(link.hash).toBe('');
  expect(link.searchParams.has('ref')).toBe(false);
  expect(readScenario(link.search)).toEqual(setup);
  expect(setup.seed).toBe(0);
  expect(setup.controls).toMatchObject({ weather: 'storm', weatherIntensity: 1, timeOfDay: 19.9, trafficDensity: 60, simSpeed: 2.5, pedestrians: false, buses: false });
});

it('rejects out-of-range and off-step parameters before they reach the simulation', () => {
  const setup = readScenario('?seed=-1&density=1000000&time=24&speed=1.13&intensity=NaN&weather=hail');
  expect(setup).toEqual(readScenario(''));
  expect(clockLabel(setup.controls.timeOfDay)).toBe('16:30');
  expect(clockLabel(19.9)).toBe('19:54');
});

it('re-enables groups even when the shared city started without them', () => {
  const { seed, controls } = readScenario('?people=0&buses=0');
  const city = new CitySimulation({ seed, ...controls });
  const on = { ...controls, pedestrians: true, buses: true };
  city.setGroups(on);
  city.setGroups(on);
  expect(city.snapshot(on).metrics).toMatchObject({ buses: 4, pedestrianCount: 34 });
  city.setGroups(controls);
  expect(city.snapshot(on).metrics).toMatchObject({ buses: 0, pedestrianCount: 0 });
});
