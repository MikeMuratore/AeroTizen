import type { TimeFormat } from "../../contracts/preferences";
import type { WeatherForecast } from "../../contracts/status";

const FORECAST_SLOTS = 6;

export type ForecastSlot =
  | Readonly<{
      at: number;
      code: number;
      isDay: boolean;
      kind: "hour";
      temperature: number;
    }>
  | Readonly<{
      at: number;
      code: null;
      isDay: boolean;
      kind: "sunset";
      temperature: null;
    }>;

export const forecastSlots = (forecast: WeatherForecast | undefined, now: number): readonly ForecastSlot[] => {
  if (!forecast) {
    return [];
  }
  const hours: ForecastSlot[] = forecast.hourly
    .filter((hour) => hour.at > now)
    .slice(0, FORECAST_SLOTS)
    .map((hour) => ({ ...hour, kind: "hour" as const }));
  const sunset = forecast.solar
    .map((day) => day.sunset)
    .find((at) => at > now && at <= (hours[hours.length - 1]?.at ?? now));
  if (sunset === undefined) {
    return hours;
  }
  return [
    ...hours.slice(0, FORECAST_SLOTS - 1),
    { at: sunset, kind: "sunset" as const, temperature: null, code: null, isDay: false },
  ].sort((left, right) => left.at - right.at);
};

export const forecastTime = (at: number, zone: string, language: string, format: TimeFormat, minutes: boolean) => {
  const options: Intl.DateTimeFormatOptions = {
    hour: "numeric",
    hour12: format === "12",
    ...(minutes ? { minute: "2-digit" } : {}),
  };
  try {
    return new Intl.DateTimeFormat(language, { ...options, ...(zone ? { timeZone: zone } : {}) }).format(new Date(at));
  } catch {
    return new Intl.DateTimeFormat("en", options).format(new Date(at));
  }
};
