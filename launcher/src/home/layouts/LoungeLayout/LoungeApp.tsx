import { Flame } from "lucide-preact";

import type { InstalledApp } from "../../../contracts/launcher";
import { useImageSequence } from "../../../shared/hooks/useImageSequence";
import { useStoreSelector } from "../../../shared/hooks/useStore";
import { Icon } from "../../../shared/icons/Icon/Icon";
import { HomeControl } from "../../components/HomeControl/HomeControl";
import { ReorderControls } from "../../components/ReorderControls/ReorderControls";
import type { HomeEnvironment } from "../../types";

import styles from "./LoungeHome.module.css";
import { loungeBrand } from "./loungePresentation";

export const LoungeApp = ({ env, app }: { env: HomeEnvironment; app: InstalledApp }) => {
  const presentation = env.describe(app);
  const brand = loungeBrand(app.name);
  const sources = [brand.source, presentation.appIcon, ...presentation.artwork].filter((source): source is string =>
    Boolean(source),
  );
  const artwork = useImageSequence(sources, true);
  const moving = useStoreSelector(env.state, (state) => state.moving === app.id);
  const fireplace = app.id === env.runtime.config.FIREPLACE_ID;
  return (
    <HomeControl
      env={env}
      controlKey={"app:" + app.id}
      dataId={app.id}
      title={presentation.title}
      className={styles.app}
      moving={moving}
      selectOnHover
    >
      <span class={styles.logo} data-brand={brand.source ? "true" : undefined} style={{ color: brand.colour }}>
        {artwork.src && !fireplace ? (
          <img
            ref={artwork.ref}
            src={artwork.src}
            alt=""
            hidden={!artwork.loaded}
            onLoad={artwork.onLoad}
            onError={artwork.onError}
          />
        ) : null}
        {fireplace ? <Icon icon={Flame} /> : null}
        {!artwork.loaded && !fireplace ? <span class={styles.wordmarkLogo}>{presentation.title}</span> : null}
      </span>
      <span class={styles.appName}>{presentation.title}</span>
      {moving ? <ReorderControls env={env} id={app.id} /> : null}
    </HomeControl>
  );
};
