import { useEffect, useMemo } from "preact/hooks";

import type { InstalledApp } from "../../../../contracts/launcher";
import { createLoungeArtworkService } from "../../../../services/createLoungeArtworkService";
import { useStore } from "../../../../shared/hooks/useStore";
import { LOUNGE_WALLPAPER, LOUNGE_WALLPAPERS } from "../loungePresentation";

import styles from "./LoungeBackdrop.module.css";

export const LoungeBackdrop = ({ app, showTitle = true }: { app?: InstalledApp; showTitle?: boolean }) => {
  const service = useMemo(
    () => createLoungeArtworkService({ fallback: LOUNGE_WALLPAPER, wallpapers: LOUNGE_WALLPAPERS }),
    [],
  );
  const { source, previous, title } = useStore(service);
  useEffect(() => () => service.dispose(), [service]);
  useEffect(() => service.select(app), [service, app]);
  return (
    <div class={styles.backdrop} data-lounge-backdrop data-home-content>
      {previous ? <img key={previous} class={styles.image} src={previous} alt="" /> : null}
      <img key={source} class={styles.image + " " + styles.incoming} src={source} alt="" data-show-title={title} />
      <div class={styles.shade} />
      {title && showTitle ? (
        <p key={source + ":title"} class={styles.title + " " + styles.incoming} data-lounge-show-title>
          {title}
        </p>
      ) : null}
    </div>
  );
};
