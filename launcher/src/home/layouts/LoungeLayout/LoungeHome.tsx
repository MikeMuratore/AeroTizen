import { ArrowLeft, ArrowUp, Gamepad2, Globe, House, LayoutGrid, Settings } from "lucide-preact";
import { useLayoutEffect, useState } from "preact/hooks";

import { SAMSUNG_BROWSER_APP_ID } from "../../../shared/apps/builtInApps";
import { useStore } from "../../../shared/hooks/useStore";
import { useTranslation } from "../../../shared/i18n/useTranslation";
import { Icon } from "../../../shared/icons/Icon/Icon";
import { useClock } from "../../../status/hooks/useClock";
import { WeatherCard } from "../../../status/WeatherCard/WeatherCard";
import { AppActionsMenu } from "../../components/AppActionsMenu/AppActionsMenu";
import { AppGrid } from "../../components/AppGrid/AppGrid";
import { HomeControl } from "../../components/HomeControl/HomeControl";
import { HorizontalScroller } from "../../components/HorizontalScroller/HorizontalScroller";
import type { HomeEnvironment } from "../../types";

import { LoungeApp } from "./LoungeApp";
import styles from "./LoungeHome.module.css";
import {
  BROWSER_CONTROL_KEY,
  browserShortcutKeys,
  GAMING_CONTROL_KEY,
  GAMING_HDMI_PORT,
  LOUNGE_SCENES,
  LOUNGE_WALLPAPER,
  sceneForApp,
} from "./loungePresentation";

export const LoungeHome = ({
  env,
  homeIds,
  onBackdropVisibilityChange,
}: {
  env: HomeEnvironment;
  homeIds: readonly string[];
  onBackdropVisibilityChange(visible: boolean): void;
}) => {
  const { t } = useTranslation();
  const settings = useStore(env.settings);
  const { apps } = useStore(env.inventory);
  const { page, selected, active, appOffset, scroll, appsEndOffset } = useStore(env.state);
  const weather = useStore(env.status.weather);
  const time = useClock(
    env.status.time,
    env.runtime.clock,
    settings,
    settings.timeZone === "weather" ? weather.timeZone : "",
  );
  const drawerOpen = page === "apps";
  const selectedApp = apps.find(
    (app) => "app:" + app.id === selected || (selected === BROWSER_CONTROL_KEY && app.id === SAMSUNG_BROWSER_APP_ID),
  );
  const [scene, setScene] = useState("alpine");
  useLayoutEffect(() => {
    onBackdropVisibilityChange(true);
    return () => onBackdropVisibilityChange(false);
  }, [onBackdropVisibilityChange]);
  useLayoutEffect(() => {
    if (selectedApp) {
      setScene(sceneForApp(selectedApp.name));
    } else if (selected === GAMING_CONTROL_KEY) {
      setScene("alpine");
    }
  }, [selected, selectedApp]);
  const title = selectedApp ? env.describe(selectedApp).title : t("lounge.ready");
  return (
    <div
      class={styles.home}
      data-home
      data-layout="lounge"
      data-drawer-open={drawerOpen ? "true" : "false"}
      data-weather-card-shown={settings.showWeather ? "true" : "false"}
    >
      <div class={styles.backdrop} data-home-content aria-hidden="true">
        <img class={styles.wallpaper} src={LOUNGE_WALLPAPER} alt="" />
        {LOUNGE_SCENES.map((art) => (
          <div
            key={art.id}
            class={styles.scene}
            data-lounge-scene={art.id}
            data-active={scene === art.id ? "true" : "false"}
            style={{ backgroundColor: art.tint }}
          />
        ))}
        <div class={styles.shade} />
      </div>
      <header class={styles.header} data-home-header>
        <span class={styles.wordmark}>
          {t("lounge.brand")}
          <small>{t("appearance.loungeLayout")}</small>
        </span>
        <div class={styles.tools}>
          <WeatherCard weather={weather} settings={settings} now={time.timestamp} />
          {drawerOpen ? (
            <HomeControl env={env} controlKey="home-tab" title={t("lounge.closeDrawer")} className={styles.tool}>
              <Icon icon={ArrowLeft} />
            </HomeControl>
          ) : null}
          <HomeControl
            env={env}
            controlKey="samsung-home-shortcut"
            title={t("common.samsungHome")}
            className={styles.tool}
          >
            <Icon icon={House} />
          </HomeControl>
          <span class={styles.time} hidden={!settings.showTime}>
            {time.text}
          </span>
          <HomeControl
            env={env}
            controlKey="gear"
            preserveSelection
            title={t("common.settings")}
            className={styles.tool}
          >
            <Icon icon={Settings} />
          </HomeControl>
        </div>
      </header>
      <div class={styles.content} data-home-content>
        <div class={styles.caption} hidden={drawerOpen}>
          <span class={styles.eyebrow}>
            {selected === GAMING_CONTROL_KEY ? t("lounge.gameNight") : t("lounge.yourSpace")}
          </span>
          <h1>{selected === GAMING_CONTROL_KEY ? t("lounge.gaming") : title}</h1>
          <p>
            {selected === GAMING_CONTROL_KEY
              ? t("lounge.gamingHint", { port: GAMING_HDMI_PORT })
              : t("lounge.selectHint")}
          </p>
        </div>
        {!drawerOpen ? (
          <main class={styles.dockPosition} ref={env.rows}>
            <nav class={styles.dock} aria-label={t("home.homeApps")}>
              <HorizontalScroller
                id="lounge-dock"
                label={t("home.homeApps")}
                offset={appOffset}
                onOffsetChange={(offset) => env.state.set({ ...env.state.getSnapshot(), appOffset: offset })}
                trackClass={styles.dockTrack}
                trackRef={env.appItems}
                viewportRef={env.appViewport}
              >
                {homeIds.map((id) => (
                  <LoungeApp
                    key={id}
                    env={env}
                    app={
                      apps.find((app) => app.id === id) || {
                        id,
                        name: id === env.runtime.config.FIREPLACE_ID ? t("common.fireplace") : id,
                      }
                    }
                  />
                ))}
                {browserShortcutKeys(apps, homeIds).length > 0 ? (
                  <HomeControl
                    env={env}
                    controlKey={BROWSER_CONTROL_KEY}
                    title={t("lounge.browser")}
                    className={styles.app + " " + styles.utility}
                  >
                    <span class={styles.logo} style={{ color: "#8ecfff" }}>
                      <Icon icon={Globe} />
                    </span>
                    <span class={styles.appName}>{t("lounge.browser")}</span>
                  </HomeControl>
                ) : null}
                <HomeControl
                  env={env}
                  controlKey={GAMING_CONTROL_KEY}
                  title={t("lounge.gamingHint", { port: GAMING_HDMI_PORT })}
                  className={styles.app + " " + styles.utility}
                >
                  <span class={styles.logo}>
                    <Icon icon={Gamepad2} />
                  </span>
                  <span class={styles.appName}>{t("lounge.gaming")}</span>
                  <span class={styles.port}>{t("lounge.gamingPort", { port: GAMING_HDMI_PORT })}</span>
                </HomeControl>
                <HomeControl
                  env={env}
                  controlKey="apps-tab"
                  title={t("home.allApps")}
                  className={styles.app + " " + styles.utility}
                >
                  <span class={styles.logo}>
                    <Icon icon={LayoutGrid} />
                  </span>
                  <span class={styles.appName}>{t("home.allApps")}</span>
                </HomeControl>
              </HorizontalScroller>
            </nav>
            <p class={styles.remoteHint}>{t("lounge.dockHint")}</p>
          </main>
        ) : (
          <section class={styles.drawer} aria-label={t("home.allApps")}>
            <div class={styles.drawerHeading}>
              <div>
                <span class={styles.eyebrow}>{t("lounge.library")}</span>
                <h1>{t("home.allApps")}</h1>
              </div>
              <span>{t("lounge.drawerHint")}</span>
            </div>
            <div class={styles.drawerViewport} ref={env.viewport} data-home-viewport>
              <main class={styles.drawerRows} ref={env.rows} style={{ transform: "translateY(" + -scroll + "px)" }}>
                <AppGrid
                  env={env}
                  ids={apps.map((app) => app.id)}
                  apps={apps}
                  settings={settings}
                  page="apps"
                  shown
                  active={active}
                  label={t("home.allApps")}
                />
                {apps.length === 0 ? (
                  <p>{t("home.emptyApps")}</p>
                ) : (
                  <HomeControl
                    env={env}
                    controlKey="back-to-top"
                    title={t("home.backToTop")}
                    className={styles.backToTop}
                    dataAttributes={{ "data-at-apps-end": scroll === appsEndOffset }}
                  >
                    <Icon icon={ArrowUp} />
                  </HomeControl>
                )}
              </main>
            </div>
          </section>
        )}
      </div>
      <AppActionsMenu env={env} />
    </div>
  );
};
