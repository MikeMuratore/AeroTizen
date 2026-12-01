import { Gamepad2, HdmiPort, House, LayoutGrid, Settings, Tv } from "lucide-preact";

import { useStore } from "../../../../shared/hooks/useStore";
import { useTranslation } from "../../../../shared/i18n/useTranslation";
import { Icon } from "../../../../shared/icons/Icon/Icon";
import { HomeControl } from "../../../components/HomeControl/HomeControl";
import type { HomeEnvironment } from "../../../types";
import {
  GAMING_CONTROL_KEY,
  GAMING_HDMI_PORT,
  LOUNGE_SAMSUNG_HOME_CONTROL_KEY,
  LOUNGE_SETTINGS_CONTROL_KEY,
  loungeInputItems,
} from "../loungePresentation";

import styles from "./LoungeMenu.module.css";

export const LoungeMenu = ({ env }: { env: HomeEnvironment }) => {
  const { t } = useTranslation();
  const { inputs } = useStore(env.inventory);
  const items = loungeInputItems(inputs);
  return (
    <nav class={styles.menu} aria-label={t("lounge.menu")} data-lounge-menu>
      <section class={styles.group} aria-label={t("common.inputs")}>
        <h2>{t("common.inputs")}</h2>
        <div class={styles.cards} style={{ "--menu-columns": String(items.length) }}>
          {items.map(({ key, source }) => {
            const gaming = key === GAMING_CONTROL_KEY;
            const port = source
              ? env.runtime.inputs.portName(source)
              : t("lounge.gamingPort", { port: GAMING_HDMI_PORT });
            const inputLabel = source
              ? env.runtime.inputs.label(source, source.type === "TV" ? t("inputs.liveTv") : undefined)
              : t("lounge.gaming");
            const label = gaming ? t("lounge.gaming") : inputLabel;
            const icon = source?.type === "TV" ? Tv : HdmiPort;
            return (
              <HomeControl
                key={key}
                env={env}
                controlKey={key}
                title={gaming ? t("lounge.gamingHint", { port: GAMING_HDMI_PORT }) : label}
                className={styles.card}
              >
                <Icon icon={gaming ? Gamepad2 : icon} />
                <span class={styles.label}>{label}</span>
                <small class={styles.detail}>{label === port ? t("lounge.input") : port}</small>
              </HomeControl>
            );
          })}
        </div>
      </section>
      <section class={styles.group} aria-label={t("lounge.shortcuts")}>
        <h2>{t("lounge.shortcuts")}</h2>
        <div class={styles.cards} style={{ "--menu-columns": "3" }}>
          <HomeControl env={env} controlKey="apps-tab" title={t("home.allApps")} className={styles.card}>
            <Icon icon={LayoutGrid} />
            <span class={styles.label}>{t("home.allApps")}</span>
          </HomeControl>
          <HomeControl
            env={env}
            controlKey={LOUNGE_SETTINGS_CONTROL_KEY}
            title={t("lounge.homeSettings")}
            className={styles.card}
          >
            <Icon icon={Settings} />
            <span class={styles.label}>{t("lounge.homeSettings")}</span>
          </HomeControl>
          <HomeControl
            env={env}
            controlKey={LOUNGE_SAMSUNG_HOME_CONTROL_KEY}
            title={t("lounge.openSamsungHome")}
            className={styles.card}
          >
            <Icon icon={House} />
            <span class={styles.label}>{t("common.samsungHome")}</span>
          </HomeControl>
        </div>
      </section>
    </nav>
  );
};
