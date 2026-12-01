import { CloudMoon, Moon } from "lucide-preact";

import { Icon } from "../../shared/icons/Icon/Icon";
import { getWeatherPresentation } from "../../shared/weather/conditions";
import { WeatherIcon } from "../WeatherIcon";

export const ConditionIcon = ({ code, isDay }: { code: number | null; isDay: boolean }) => {
  const { symbol } = getWeatherPresentation(code);
  if (!isDay && (symbol === "sun" || symbol === "partly")) {
    return <Icon icon={symbol === "sun" ? Moon : CloudMoon} />;
  }
  return <WeatherIcon code={code} />;
};
