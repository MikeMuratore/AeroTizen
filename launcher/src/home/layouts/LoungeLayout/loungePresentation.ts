import type { InputSource, InstalledApp } from "../../../contracts/launcher";
import type { LoungeArtwork } from "../../../services/loungeArtwork";
import { appCatalog } from "../../../shared/apps/appCatalog";
import { SAMSUNG_BROWSER_APP_ID } from "../../../shared/apps/builtInApps";

export const GAMING_HDMI_PORT = 2;
export const GAMING_CONTROL_KEY = "lounge-gaming";
export const BROWSER_CONTROL_KEY = "lounge-browser";
export const WEATHER_CONTROL_KEY = "lounge-weather";
export const LOUNGE_SETTINGS_CONTROL_KEY = "lounge-settings";
export const LOUNGE_SAMSUNG_HOME_CONTROL_KEY = "lounge-samsung-home";
export const LOUNGE_SHORTCUT_KEYS = ["apps-tab", LOUNGE_SETTINGS_CONTROL_KEY, LOUNGE_SAMSUNG_HOME_CONTROL_KEY] as const;

export const loungeInputItems = (inputs: readonly InputSource[]) => {
  const ordered = [...inputs].sort((left, right) => {
    if (left.type === "TV" && right.type !== "TV") {
      return -1;
    }
    if (right.type === "TV" && left.type !== "TV") {
      return 1;
    }
    return left.type.localeCompare(right.type) || (left.number ?? 0) - (right.number ?? 0);
  });
  const items: readonly { readonly key: string; readonly source?: InputSource }[] = ordered.map((source) => ({
    key:
      source.type === "HDMI" && source.number === GAMING_HDMI_PORT
        ? GAMING_CONTROL_KEY
        : "input:" + source.type + ":" + source.number,
    source,
  }));
  return items.some((item) => item.key === GAMING_CONTROL_KEY) ? items : [...items, { key: GAMING_CONTROL_KEY }];
};
export const browserShortcutKeys = (apps: readonly InstalledApp[], home: readonly string[]) =>
  apps.some((app) => app.id === SAMSUNG_BROWSER_APP_ID) && !home.includes(SAMSUNG_BROWSER_APP_ID)
    ? [BROWSER_CONTROL_KEY]
    : [];
export const LOUNGE_HEADER_KEYS = ["samsung-home-shortcut", "gear"] as const;

const BRANDS = [
  { pattern: /youtube/i, icon: "youtube", colour: "#ff0033" },
  { pattern: /netflix/i, icon: "netflix", colour: "#e50914" },
  { pattern: /spotify/i, icon: "spotify", colour: "#1db954" },
  { pattern: /apple\s*music/i, icon: "applemusic", colour: "#fa243c" },
  { pattern: /apple\s*tv/i, icon: "appletv", colour: "#ffffff" },
  { pattern: /stremio/i, icon: "stremio", colour: "#b7a1ff" },
  { pattern: /prime/i, icon: "primevideo", colour: "#00a8e1" },
  { pattern: /disney/i, icon: "disneyplus", colour: "#73d3ff" },
] as const;

export const loungeBrand = (name: string) => {
  const brand = BRANDS.find(({ pattern }) => pattern.test(name));
  return {
    colour: brand?.colour ?? "#ffffff",
    source: brand && "icon" in brand ? "assets/lounge/logos/" + brand.icon + ".svg" : undefined,
  };
};

export const LOUNGE_WALLPAPER = "assets/lounge/wallpaper.jpg";
export const LOUNGE_WALLPAPERS: readonly LoungeArtwork[] = [
  { kind: "wallpaper", source: LOUNGE_WALLPAPER, title: "", width: 8740, height: 3948 },
  { kind: "wallpaper", source: "assets/lounge/wallpapers/kawai.jpg", title: "", width: 2752, height: 1536 },
  { kind: "wallpaper", source: "assets/lounge/wallpapers/puerto-rico.jpg", title: "", width: 2752, height: 1536 },
  { kind: "wallpaper", source: "assets/lounge/wallpapers/san-francisco.jpg", title: "", width: 2752, height: 1536 },
];

export const gamingSource = (sources: readonly InputSource[]) =>
  sources.find((source) => source.type === "HDMI" && source.number === GAMING_HDMI_PORT);

const APPLE_TV_VARIANTS = appCatalog.apps.find((app) => app.key === "apple-tv")?.variants || [];

export const isLoungeDockApp = (id: string, app?: InstalledApp) =>
  !APPLE_TV_VARIANTS.some((variant) => variant.appId === id || variant.storeId === id) &&
  !/^apple\s*tv(?:\+)?$/i.test(app?.name.trim() || "");

export const loungeDockIds = (home: readonly string[], apps: readonly InstalledApp[]) => {
  const ids = home.filter((id) =>
    isLoungeDockApp(
      id,
      apps.find((app) => app.id === id),
    ),
  );
  const stremio = apps.find((app) => /^stremio$/i.test(app.name) && ids.includes(app.id));
  const music = apps.find((app) => /^apple\s*music$/i.test(app.name));
  if (!stremio || !music) {
    return ids;
  }
  const remaining = ids.filter((id) => id !== music.id);
  const afterStremio = remaining.indexOf(stremio.id) + 1;
  return [...remaining.slice(0, afterStremio), music.id, ...remaining.slice(afterStremio)];
};
