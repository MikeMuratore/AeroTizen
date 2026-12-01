import type { TemperatureUnit } from "../../contracts/preferences";
import type { SolarPhase, WeatherHour, WeatherReading } from "../../contracts/status";

export const MAX_AGE_MS = 2 * 60 * 60 * 1000;
const MAX_HOURLY_READINGS = 48;

export interface CachedWeather extends WeatherReading {
  readonly city: string;
  readonly day?: unknown;
  readonly hourly?: readonly WeatherHour[];
  readonly source: string;
  readonly temp: number;
  readonly unit: TemperatureUnit;
  readonly zone?: string;
}

export const convertTemperature = (value: number, from: TemperatureUnit, to: TemperatureUnit) => {
  if (from === to) {
    return value;
  }
  return to === "F" ? (value * 9) / 5 + 32 : ((value - 32) * 5) / 9;
};

export const record = (value: unknown): Record<string, unknown> | null =>
  value !== null && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : null;

export const finiteNumber = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);

const parseDay = (value: unknown) => {
  if (value === 1) {
    return true;
  }
  if (value === 0) {
    return false;
  }
  return undefined;
};

const hourlyReadings = (value: unknown): readonly WeatherHour[] => {
  if (!Array.isArray(value)) {
    return Object.freeze([]);
  }
  const seen = new Set<number>();
  const hours: WeatherHour[] = [];
  for (const item of value.slice(0, MAX_HOURLY_READINGS)) {
    const hour = record(item);
    if (
      hour &&
      finiteNumber(hour.at) &&
      hour.at > 0 &&
      Number.isFinite(new Date(hour.at).getTime()) &&
      finiteNumber(hour.temperature) &&
      finiteNumber(hour.code) &&
      typeof hour.isDay === "boolean" &&
      !seen.has(hour.at)
    ) {
      seen.add(hour.at);
      hours.push(Object.freeze({ at: hour.at, temperature: hour.temperature, code: hour.code, isDay: hour.isDay }));
    }
  }
  return Object.freeze(hours.sort((left, right) => left.at - right.at));
};

export const parseHourly = (value: unknown): readonly WeatherHour[] => {
  const hourly = record(value);
  const times = hourly?.time;
  const temperatures = hourly?.temperature_2m;
  const codes = hourly?.weather_code;
  const daylight = hourly?.is_day;
  if (!Array.isArray(times) || !Array.isArray(temperatures) || !Array.isArray(codes) || !Array.isArray(daylight)) {
    return Object.freeze([]);
  }
  return hourlyReadings(
    times.slice(0, MAX_HOURLY_READINGS).map((time, index) => ({
      at: typeof time === "string" ? Date.parse(time + (/[zZ]|[+-]\d\d:\d\d$/.test(time) ? "" : "Z")) : NaN,
      temperature: temperatures[index],
      code: codes[index],
      isDay: parseDay(daylight[index]),
    })),
  );
};

export const text = (value: unknown): string => (typeof value === "string" ? value : "");

export const locationCoordinates = (value: unknown) => {
  const geo = record(value);
  if (
    !geo ||
    geo.error ||
    !finiteNumber(geo.latitude) ||
    Math.abs(geo.latitude) > 90 ||
    !finiteNumber(geo.longitude) ||
    Math.abs(geo.longitude) > 180
  ) {
    return null;
  }
  return { latitude: geo.latitude, longitude: geo.longitude };
};

const solarDays = (value: unknown): NonNullable<WeatherReading["solar"]> => {
  if (!Array.isArray(value)) {
    return Object.freeze([]);
  }
  const days: { sunrise: number; sunset: number }[] = [];
  for (const item of value) {
    const day = record(item);
    if (day && finiteNumber(day.sunrise) && finiteNumber(day.sunset)) {
      days.push(Object.freeze({ sunrise: day.sunrise, sunset: day.sunset }));
    }
  }
  return Object.freeze(days);
};

export const cachedWeather = (value: unknown): CachedWeather | null => {
  const data = record(value);
  if (
    !data ||
    !finiteNumber(data.temp) ||
    !finiteNumber(data.code) ||
    !finiteNumber(data.at) ||
    (data.unit !== "C" && data.unit !== "F") ||
    typeof data.source !== "string"
  ) {
    return null;
  }
  return Object.freeze({
    temp: data.temp,
    code: data.code,
    at: data.at,
    city: text(data.city),
    zone: text(data.zone),
    unit: data.unit,
    source: data.source,
    day: data.day,
    solar: solarDays(data.solar),
    hourly: hourlyReadings(data.hourly),
  });
};

export const parseSolar = (value: unknown): NonNullable<WeatherReading["solar"]> => {
  const daily = record(value);
  if (!daily || !Array.isArray(daily.sunrise) || !Array.isArray(daily.sunset)) {
    return Object.freeze([]);
  }
  const days: { sunrise: number; sunset: number }[] = [];
  for (let index = 0; index < Math.min(daily.sunrise.length, daily.sunset.length); index++) {
    const rise = String(daily.sunrise[index] || "");
    const set = String(daily.sunset[index] || "");
    // Requests use UTC. Epochs keep the solar phase independent of the TV timezone.
    const sunrise = Date.parse(rise + (/[zZ]|[+-]\d\d:\d\d$/.test(rise) ? "" : "Z"));
    const sunset = Date.parse(set + (/[zZ]|[+-]\d\d:\d\d$/.test(set) ? "" : "Z"));
    if (Number.isFinite(sunrise) && Number.isFinite(sunset) && sunset > sunrise) {
      days.push(Object.freeze({ sunrise, sunset }));
    }
  }
  return Object.freeze(days);
};

export const solarPhase = (reading: WeatherReading | null, now: number): SolarPhase => {
  if (
    !reading ||
    !finiteNumber(reading.at) ||
    !finiteNumber(now) ||
    now < reading.at ||
    now - reading.at > MAX_AGE_MS
  ) {
    return "";
  }
  const days: readonly unknown[] = Array.isArray(reading.solar) ? reading.solar : [];
  for (const value of days) {
    const day = record(value);
    const rise = day?.sunrise;
    const set = day?.sunset;
    if (!finiteNumber(rise) || !finiteNumber(set) || rise <= 0 || set <= rise || set - rise >= 24 * 3600000) {
      continue;
    }
    // A solar pair describes the day centred on solar noon, not the TV's calendar day.
    const noon = rise + (set - rise) / 2;
    if (now < noon - 12 * 3600000 || now >= noon + 12 * 3600000) {
      continue;
    }
    if (now >= set - 45 * 60000 && now < set + 20 * 60000) {
      return "sunset";
    }
    if (now >= rise - 10 * 60000 && now < set - 45 * 60000) {
      return "day";
    }
    return "night";
  }
  return "";
};
