export interface SettingValues {
  sensitivity: number;
  volume: number;
  brightness: number;
  subtitles: boolean;
  headBob: boolean;
  grain: boolean;
  scares: boolean;
}
const DEFAULTS: SettingValues = { sensitivity: 1, volume: 0.9, brightness: 1, subtitles: true, headBob: true, grain: true, scares: true };
const KEY = 'dont-wake-the-house';

/** Player preferences, kept between visits where the browser allows it. */
export class Settings {
  readonly values: SettingValues = { ...DEFAULTS };
  onChange: (v: SettingValues) => void = () => {};

  constructor() {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Record<string, unknown>;
      for (const k of Object.keys(DEFAULTS) as (keyof SettingValues)[]) if (typeof saved[k] === typeof DEFAULTS[k]) Object.assign(this.values, { [k]: saved[k] });
    } catch { /* private browsing: defaults are fine */ }
  }

  set<K extends keyof SettingValues>(key: K, value: SettingValues[K]) {
    this.values[key] = value;
    try { localStorage.setItem(KEY, JSON.stringify(this.values)); } catch { /* nothing to do */ }
    this.onChange(this.values);
  }
}
