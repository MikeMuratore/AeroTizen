import type { SettingsSnapshot } from "../../../../contracts/preferences";
import type { WeatherSnapshot } from "../../../../contracts/status";
import { useStoreSelector } from "../../../../shared/hooks/useStore";
import { useTranslation } from "../../../../shared/i18n/useTranslation";
import { MERCED_WEATHER_LOCATION } from "../../../../shared/weather/merced";
import { WeatherSummary } from "../../../../status/WeatherCard/WeatherSummary";
import { HomeControl } from "../../../components/HomeControl/HomeControl";
import type { HomeEnvironment } from "../../../types";
import { WEATHER_CONTROL_KEY } from "../loungePresentation";

import styles from "./LoungeWeather.module.css";
import { WeatherPopover } from "./WeatherPopover";

export const LoungeWeather = ({
  env,
  weather,
  settings,
  now,
  buttonClass,
}: {
  env: HomeEnvironment;
  weather: WeatherSnapshot;
  settings: SettingsSnapshot;
  now: number;
  buttonClass: string;
}) => {
  const { t } = useTranslation();
  const open = useStoreSelector(env.state, (state) => state.weatherOpen && state.active);
  const title = t("lounge.weatherLabel", { location: MERCED_WEATHER_LOCATION.name });
  const close = () => {
    env.activate(WEATHER_CONTROL_KEY);
    env.select(WEATHER_CONTROL_KEY);
  };
  return (
    <div class={styles.anchor}>
      <HomeControl
        env={env}
        controlKey={WEATHER_CONTROL_KEY}
        title={title}
        className={buttonClass + " " + styles.button}
        expanded={open}
        dataAttributes={{ "data-weather-button": "" }}
      >
        <WeatherSummary weather={weather} settings={{ ...settings, weatherLocation: MERCED_WEATHER_LOCATION }} />
      </HomeControl>
      {open ? <WeatherPopover env={env} weather={weather} settings={settings} now={now} onClose={close} /> : null}
    </div>
  );
};
