import * as THREE from "three";

/**
 * User-customisable weather / season / time-of-day model for the 3D city.
 * Purely cosmetic: drives sky, fog, lighting, foliage tint and particles.
 */

export type WeatherKind =
  | "sunny"
  | "cloudy"
  | "overcast"
  | "rain"
  | "storm"
  | "snow";

export type SeasonKind = "auto" | "spring" | "summer" | "autumn" | "winter";
export type ResolvedSeason = Exclude<SeasonKind, "auto">;
export type TimeOfDay = "day" | "dusk" | "night";

export interface WeatherSettings {
  weather: WeatherKind;
  season: SeasonKind;
  timeOfDay: TimeOfDay;
  /** Precipitation / particle density, 0..1. */
  intensity: number;
  /** Fog thickness, 0..1 (0.5 = preset default). */
  fog: number;
  /** Light multiplier, 0.5..1.5. */
  brightness: number;
  /** Wind strength, 0..1 — slants rain, drifts snow and leaves. */
  wind: number;
  /** Seasonal falling things: petals / leaves / light snow. */
  seasonalParticles: boolean;
}

export const DEFAULT_WEATHER: WeatherSettings = {
  weather: "sunny",
  season: "auto",
  timeOfDay: "day",
  intensity: 0.6,
  fog: 0.5,
  brightness: 1,
  wind: 0.3,
  seasonalParticles: true,
};

const STORAGE_KEY = "hermes-office-weather-v1";

export function loadWeatherSettings(): WeatherSettings {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_WEATHER };
    const parsed = JSON.parse(raw) as Partial<WeatherSettings> | null;
    if (!parsed) return { ...DEFAULT_WEATHER };
    return {
      weather:
        WEATHER_OPTIONS.find(({ id }) => id === parsed.weather)?.id ??
        DEFAULT_WEATHER.weather,
      season:
        SEASON_OPTIONS.find(({ id }) => id === parsed.season)?.id ??
        DEFAULT_WEATHER.season,
      timeOfDay:
        TIME_OPTIONS.find(({ id }) => id === parsed.timeOfDay)?.id ??
        DEFAULT_WEATHER.timeOfDay,
      intensity: readNumber(parsed.intensity, DEFAULT_WEATHER.intensity, 0, 1),
      fog: readNumber(parsed.fog, DEFAULT_WEATHER.fog, 0, 1),
      brightness: readNumber(
        parsed.brightness,
        DEFAULT_WEATHER.brightness,
        0.5,
        1.5,
      ),
      wind: readNumber(parsed.wind, DEFAULT_WEATHER.wind, 0, 1),
      seasonalParticles:
        typeof parsed.seasonalParticles === "boolean"
          ? parsed.seasonalParticles
          : DEFAULT_WEATHER.seasonalParticles,
    };
  } catch {
    return { ...DEFAULT_WEATHER };
  }
}

function readNumber(
  value: unknown,
  fallback: number,
  min: number,
  max: number,
): number {
  return typeof value === "number" && Number.isFinite(value)
    ? THREE.MathUtils.clamp(value, min, max)
    : fallback;
}

export function saveWeatherSettings(s: WeatherSettings): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(s));
  } catch {
    /* storage full / disabled — settings just won't persist */
  }
}

/** Northern-hemisphere meteorological seasons from the system clock. */
export function resolveSeason(
  season: SeasonKind,
  now: Date = new Date(),
): ResolvedSeason {
  if (season !== "auto") return season;
  const m = now.getMonth(); // 0 = Jan
  if (m >= 2 && m <= 4) return "spring";
  if (m >= 5 && m <= 7) return "summer";
  if (m >= 8 && m <= 10) return "autumn";
  return "winter";
}

export interface Atmosphere {
  sky: boolean;
  sunPosition: [number, number, number];
  turbidity: number;
  rayleigh: number;
  mieCoefficient: number;
  background: string;
  fogColor: string;
  fogNear: number;
  fogFar: number;
  lightScale: number;
  ambientScale: number;
  hemiScale: number;
  envScale: number;
  keyColor: string;
  hemiSky: string;
  hemiGround: string;
  /** Stable string that changes whenever the baked environment must re-bake. */
  envKey: string;
}

interface WeatherBase {
  sky: boolean;
  turbidity: number;
  rayleigh: number;
  background: string;
  fogColor: string;
  fogNear: number;
  fogFar: number;
  light: number;
  ambient: number;
  hemi: number;
  keyColor: string;
  hemiSky: string;
}

const WEATHER_BASE: Record<WeatherKind, WeatherBase> = {
  sunny: {
    sky: true,
    turbidity: 4,
    rayleigh: 0.5,
    background: "#bcd3ea",
    fogColor: "#d6dde5",
    fogNear: 70,
    fogFar: 280,
    light: 1,
    ambient: 1,
    hemi: 1,
    keyColor: "#fff4e2",
    hemiSky: "#ffffff",
  },
  cloudy: {
    sky: true,
    turbidity: 12,
    rayleigh: 1.4,
    background: "#c3ccd6",
    fogColor: "#cdd3da",
    fogNear: 55,
    fogFar: 230,
    light: 0.72,
    ambient: 1.2,
    hemi: 1.15,
    keyColor: "#f3f1ea",
    hemiSky: "#eef2f6",
  },
  overcast: {
    sky: false,
    turbidity: 20,
    rayleigh: 2,
    background: "#a3abb5",
    fogColor: "#a3abb5",
    fogNear: 40,
    fogFar: 190,
    light: 0.4,
    ambient: 1.6,
    hemi: 1.4,
    keyColor: "#e4e9ef",
    hemiSky: "#dfe4ea",
  },
  rain: {
    sky: false,
    turbidity: 20,
    rayleigh: 2,
    background: "#7f8994",
    fogColor: "#838d98",
    fogNear: 28,
    fogFar: 150,
    light: 0.32,
    ambient: 1.6,
    hemi: 1.35,
    keyColor: "#d5dde6",
    hemiSky: "#c9d2dc",
  },
  storm: {
    sky: false,
    turbidity: 20,
    rayleigh: 2,
    background: "#4e5661",
    fogColor: "#555d68",
    fogNear: 22,
    fogFar: 120,
    light: 0.22,
    ambient: 1.4,
    hemi: 1.2,
    keyColor: "#c3cbd6",
    hemiSky: "#a9b2be",
  },
  snow: {
    sky: false,
    turbidity: 20,
    rayleigh: 2,
    background: "#cdd5de",
    fogColor: "#d3dae2",
    fogNear: 30,
    fogFar: 165,
    light: 0.55,
    ambient: 1.7,
    hemi: 1.5,
    keyColor: "#eef3ff",
    hemiSky: "#f4f7fb",
  },
};

const SEASON_MOD: Record<
  ResolvedSeason,
  { key: string; fogTint: string; tintAmt: number; light: number }
> = {
  spring: { key: "#fff6ea", fogTint: "#e6efe2", tintAmt: 0.12, light: 1 },
  summer: { key: "#fff0d2", fogTint: "#e9eef5", tintAmt: 0.08, light: 1.1 },
  autumn: { key: "#ffdcae", fogTint: "#eadccb", tintAmt: 0.18, light: 0.95 },
  winter: { key: "#e6efff", fogTint: "#e3e9f2", tintAmt: 0.2, light: 0.88 },
};

const tmpA = new THREE.Color();
const tmpB = new THREE.Color();
function mix(a: string, b: string, t: number): string {
  tmpA.set(a);
  tmpB.set(b);
  return `#${tmpA.lerp(tmpB, THREE.MathUtils.clamp(t, 0, 1)).getHexString()}`;
}

export function computeAtmosphere(s: WeatherSettings): Atmosphere {
  const base = WEATHER_BASE[s.weather];
  const season = resolveSeason(s.season);
  const sm = SEASON_MOD[season];

  let sky = base.sky;
  let sunPosition: [number, number, number] = [14, 36, 16];
  let turbidity = base.turbidity;
  let rayleigh = base.rayleigh;
  let mieCoefficient = 0.005;
  let background = base.background;
  let fogColor = mix(base.fogColor, sm.fogTint, sm.tintAmt);
  let keyColor = mix(base.keyColor, sm.key, 0.6);
  let hemiSky = base.hemiSky;
  let hemiGround = season === "winter" ? "#d9dde3" : "#b9b4a8";
  let light = base.light * sm.light;
  let ambient = base.ambient;
  let hemi = base.hemi;

  if (s.weather === "snow" && season !== "winter") hemiGround = "#d3d7dd";

  if (s.timeOfDay === "dusk") {
    sunPosition = [60, 4, 18];
    rayleigh = sky ? 2.2 : rayleigh;
    turbidity = sky ? 8 : turbidity;
    mieCoefficient = 0.01;
    background = mix(background, "#e59a6b", sky ? 0.2 : 0.35);
    fogColor = mix(fogColor, "#e3a17a", 0.45);
    keyColor = mix(keyColor, "#ff9a52", 0.75);
    hemiSky = mix(hemiSky, "#ffc89c", 0.5);
    light *= 0.7;
    ambient *= 0.85;
  } else if (s.timeOfDay === "night") {
    sky = false;
    background = mix("#0a1220", background, 0.12);
    fogColor = mix("#0f1828", fogColor, 0.12);
    keyColor = "#9fb6ff";
    hemiSky = "#4a5a80";
    hemiGround = "#1c2230";
    light *= 0.2;
    ambient *= 0.9;
    hemi *= 0.7;
  }

  // Fog slider: 0 → much thinner, 0.5 → preset, 1 → much thicker.
  const fogMul = Math.pow(2.6, (0.5 - s.fog) * 2);
  const fogNear = base.fogNear * fogMul;
  const fogFar = base.fogFar * fogMul;

  const b = THREE.MathUtils.clamp(s.brightness, 0.3, 2);
  return {
    sky,
    sunPosition,
    turbidity,
    rayleigh,
    mieCoefficient,
    background,
    fogColor,
    fogNear,
    fogFar,
    lightScale: light * b,
    ambientScale: ambient * b,
    hemiScale: hemi * b,
    envScale: Math.max(0.15, Math.min(1.3, (light * 0.6 + 0.4) * b)),
    keyColor,
    hemiSky,
    hemiGround,
    envKey: `${s.weather}-${season}-${s.timeOfDay}-${b.toFixed(2)}`,
  };
}

export const WEATHER_OPTIONS: { id: WeatherKind; icon: string }[] = [
  { id: "sunny", icon: "☀️" },
  { id: "cloudy", icon: "⛅" },
  { id: "overcast", icon: "☁️" },
  { id: "rain", icon: "🌧️" },
  { id: "storm", icon: "⛈️" },
  { id: "snow", icon: "❄️" },
];

export const SEASON_OPTIONS: { id: SeasonKind; icon: string }[] = [
  { id: "auto", icon: "🗓️" },
  { id: "spring", icon: "🌸" },
  { id: "summer", icon: "🌻" },
  { id: "autumn", icon: "🍁" },
  { id: "winter", icon: "⛄" },
];

export const TIME_OPTIONS: { id: TimeOfDay; icon: string }[] = [
  { id: "day", icon: "🌤️" },
  { id: "dusk", icon: "🌇" },
  { id: "night", icon: "🌙" },
];
