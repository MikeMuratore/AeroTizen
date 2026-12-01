import type { InstalledApp } from "../contracts/launcher";
import { appCatalog } from "../shared/apps/appCatalog";

export const MIN_ARTWORK_WIDTH = 3840;
export const MIN_ARTWORK_HEIGHT = 2160;

const PROVIDERS = [
  { key: "netflix", pattern: /^netflix/i, names: ["Netflix", "Netflix Standard with Ads"] },
  {
    key: "prime-video",
    pattern: /^(amazon )?prime video/i,
    names: ["Amazon Prime Video", "Amazon Prime Video with Ads"],
  },
  { key: "disney+", pattern: /^disney/i, names: ["Disney Plus"] },
  { key: "hulu", pattern: /^hulu/i, names: ["Hulu"] },
  { key: "max", pattern: /^(hbo )?max$/i, names: ["HBO Max", "Max"] },
  { key: "paramount+", pattern: /^paramount/i, names: ["Paramount Plus", "Paramount+", "Paramount Plus Essential"] },
  { key: "crunchyroll", pattern: /^crunchyroll/i, names: ["Crunchyroll"] },
] as const;

export const artworkProvider = (app: InstalledApp) => {
  const identity = appCatalog.apps.find((entry) =>
    entry.variants.some((variant) => variant.appId === app.id || variant.storeId === app.id),
  );
  return PROVIDERS.find((provider) => provider.key === identity?.key || provider.pattern.test(app.name));
};

export interface LoungeArtwork {
  readonly height: number;
  readonly kind: "show" | "artist";
  readonly source: string;
  readonly title: string;
  readonly width: number;
}

interface Backdrop {
  readonly file_path: string;
  readonly height: number;
  readonly iso_639_1: string | null;
  readonly vote_average: number;
  readonly width: number;
}

export const select4KBackdrop = (images: readonly Backdrop[]): Backdrop | undefined =>
  images
    .filter(
      (image) =>
        image.width >= MIN_ARTWORK_WIDTH &&
        image.height >= MIN_ARTWORK_HEIGHT &&
        image.width / image.height >= 1.6 &&
        image.width / image.height <= 2 &&
        /^\/[a-zA-Z0-9]+\.jpg$/.test(image.file_path),
    )
    .sort(
      (left, right) =>
        Number(left.iso_639_1 !== null) - Number(right.iso_639_1 !== null) ||
        left.width * left.height - right.width * right.height ||
        right.vote_average - left.vote_average,
    )[0];

export const interleaveShows = <T extends { readonly id: number }>(
  recent: readonly T[],
  popular: readonly T[],
): T[] => {
  const shows = new Map<number, T>();
  for (let index = 0; index < Math.max(recent.length, popular.length); index++) {
    for (const show of [recent[index], popular[index]]) {
      if (show && !shows.has(show.id)) {
        shows.set(show.id, show);
      }
    }
  }
  return [...shows.values()];
};

const ARTIST_ARTWORK: readonly LoungeArtwork[] = [
  { kind: "artist", source: "assets/lounge/artists/bad-bunny.webp", title: "", width: 1960, height: 1104 },
  { kind: "artist", source: "assets/lounge/artists/drake.jpg", title: "", width: 678, height: 452 },
  { kind: "artist", source: "assets/lounge/artists/rosalia.webp", title: "", width: 1800, height: 1200 },
];

export const artistArtworkForApp = (app?: InstalledApp): readonly LoungeArtwork[] => {
  if (!app) {
    return [];
  }
  const music = appCatalog.apps.find((entry) => entry.key === "apple-music");
  const matches =
    /^apple\s*music$/i.test(app.name) ||
    music?.variants.some((variant) => variant.appId === app.id || variant.storeId === app.id);
  return matches ? ARTIST_ARTWORK : [];
};
