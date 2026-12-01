import { X } from "lucide-preact";
import { useLayoutEffect, useRef } from "preact/hooks";

import type { SettingsSnapshot } from "../../../../contracts/preferences";
import type { WeatherSnapshot } from "../../../../contracts/status";
import { useTranslation } from "../../../../shared/i18n/useTranslation";
import { Icon } from "../../../../shared/icons/Icon/Icon";
import { useInputScope } from "../../../../shared/input/useInputScope";
import { focusControl } from "../../../../shared/navigation/focusControl";
import { MERCED_WEATHER_LOCATION } from "../../../../shared/weather/merced";
import { WeatherCard } from "../../../../status/WeatherCard/WeatherCard";
import type { HomeEnvironment } from "../../../types";

import styles from "./LoungeWeather.module.css";

const TAB_KEY_CODE = 9;

export const WeatherPopover = ({
  env,
  weather,
  settings,
  now,
  onClose,
}: {
  env: HomeEnvironment;
  weather: WeatherSnapshot;
  settings: SettingsSnapshot;
  now: number;
  onClose(): void;
}) => {
  const { t } = useTranslation();
  const closeButton = useRef<HTMLButtonElement>(null);
  useInputScope({
    modal: true,
    subscribe: env.state.subscribe,
    isActive: () => env.state.getSnapshot().active && env.state.getSnapshot().weatherOpen,
    handle({ action, phase, code }) {
      if (phase === "up") {
        return "native";
      }
      if (action === "back" || action === "confirm" || code === TAB_KEY_CODE) {
        onClose();
        return "handled";
      }
      return ["left", "right", "up", "down"].includes(action) ? "handled" : "native";
    },
  });
  useLayoutEffect(() => focusControl(closeButton.current), []);
  return (
    <>
      <div class={styles.backdrop} onClick={onClose} aria-hidden="true" />
      <div
        class={styles.popover}
        role="dialog"
        aria-modal="true"
        aria-label={t("lounge.forecastTitle", { location: MERCED_WEATHER_LOCATION.name })}
      >
        <button
          ref={closeButton}
          class={styles.close}
          type="button"
          onClick={onClose}
          aria-label={t("lounge.closeForecast")}
        >
          <Icon icon={X} />
        </button>
        <WeatherCard weather={weather} settings={{ ...settings, weatherLocation: MERCED_WEATHER_LOCATION }} now={now} />
      </div>
    </>
  );
};
