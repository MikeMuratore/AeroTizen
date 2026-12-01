import type { SettingsSnapshot } from "../../contracts/preferences";
import type { WeatherSnapshot } from "../../contracts/status";
import { useTranslation } from "../../shared/i18n/useTranslation";

import { ConditionIcon } from "./ConditionIcon";
import styles from "./WeatherSummary.module.css";

export const WeatherSummary = ({ weather, settings }: { weather: WeatherSnapshot; settings: SettingsSnapshot }) => {
  const { t } = useTranslation();
  const city = weather.city || settings.weatherLocation?.name || t("lounge.weather");
  const available = weather.visible && weather.temperature !== null;
  return (
    <span class={styles.summary} data-weather-summary>
      <span class={styles.icon} hidden={!available}>
        <ConditionIcon code={weather.code} isDay={weather.forecast?.isDay ?? true} />
      </span>
      <span>{city}</span>
      <span class={styles.temperature} data-weather-temperature>
        {available ? Math.round(weather.temperature) : "--"}
        {t("lounge.degrees")}
        {settings.tempUnit}
      </span>
    </span>
  );
};
