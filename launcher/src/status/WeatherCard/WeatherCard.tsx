import { Sunset } from "lucide-preact";

import type { SettingsSnapshot } from "../../contracts/preferences";
import type { WeatherSnapshot } from "../../contracts/status";
import { useTranslation } from "../../shared/i18n/useTranslation";
import { Icon } from "../../shared/icons/Icon/Icon";
import { getWeatherPresentation } from "../../shared/weather/conditions";

import { ConditionIcon } from "./ConditionIcon";
import { forecastSlots, forecastTime } from "./forecastSlots";
import styles from "./WeatherCard.module.css";

export const WeatherCard = ({
  weather,
  settings,
  now,
}: {
  weather: WeatherSnapshot;
  settings: SettingsSnapshot;
  now: number;
}) => {
  const { t, language } = useTranslation();
  const city = weather.city || settings.weatherLocation?.name || t("lounge.weather");
  const available = weather.visible && weather.temperature !== null;
  const { condition } = getWeatherPresentation(weather.code);
  const slots = available ? forecastSlots(weather.forecast, now) : [];
  const zone = weather.timeZone || settings.weatherLocation?.timezone || "";
  return (
    <section
      class={styles.card}
      data-weather-card
      aria-label={t("lounge.weatherLabel", { location: city })}
      hidden={!settings.showWeather}
    >
      <div class={styles.top}>
        <span class={styles.city}>{city}</span>
        <span class={styles.currentIcon} hidden={!available}>
          <ConditionIcon code={weather.code} isDay={weather.forecast?.isDay ?? true} />
        </span>
      </div>
      <div class={styles.current}>
        <span class={styles.temperature} data-weather-temperature>
          {available ? Math.round(weather.temperature) : "--"}
          <span>{t("lounge.degrees")}</span>
          <small>{settings.tempUnit}</small>
        </span>
        <span class={styles.condition}>{t(available ? condition : "weather.unavailable")}</span>
      </div>
      {slots.length ? (
        <div class={styles.hours} data-weather-hours>
          {slots.map((slot) => (
            <div key={slot.kind + slot.at} class={styles.hour} data-weather-slot={slot.kind}>
              <time dateTime={new Date(slot.at).toISOString()}>
                {forecastTime(slot.at, zone, language, settings.timeFormat, slot.kind === "sunset")}
              </time>
              <span class={styles.hourIcon}>
                {slot.kind === "sunset" ? (
                  <Icon icon={Sunset} />
                ) : (
                  <ConditionIcon code={slot.code} isDay={slot.isDay} />
                )}
              </span>
              <span class={styles.hourTemperature}>
                {slot.kind === "sunset" ? t("lounge.sunset") : Math.round(slot.temperature) + t("lounge.degrees")}
              </span>
            </div>
          ))}
        </div>
      ) : (
        <p class={styles.empty}>{t("lounge.forecastUnavailable")}</p>
      )}
      <small class={styles.credit}>{t("lounge.weatherCredit")}</small>
    </section>
  );
};
