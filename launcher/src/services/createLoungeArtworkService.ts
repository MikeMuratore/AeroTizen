import type { InstalledApp } from "../contracts/launcher";
import { createStore } from "../shared/state/createStore";

import type { LoungeArtwork } from "./loungeArtwork";
import {
  artistArtworkForApp,
  artworkProvider,
  interleaveShows,
  MIN_ARTWORK_HEIGHT,
  MIN_ARTWORK_WIDTH,
  select4KBackdrop,
} from "./loungeArtwork";

declare const __TMDB_READ_ACCESS_TOKEN__: string;

const API_BASE = "https://api.themoviedb.org/3/";
const IMAGE_BASE = "https://image.tmdb.org/t/p/original";
const REQUEST_TIMEOUT_MS = 8000;
const SELECTION_DELAY_MS = 2000;
const SHOW_ROTATION_INTERVAL_MS = 30000;
const ARTIST_ROTATION_INTERVAL_MS = 10000;
const CACHE_LIFETIME_MS = 6 * 60 * 60 * 1000;
const RECENT_WINDOW_MS = 365 * 24 * 60 * 60 * 1000;
const MAX_CANDIDATES = 12;
const MAX_SHOWS = 3;

interface Options {
  createImage?(): HTMLImageElement;
  createRequest?(): XMLHttpRequest;
  fallback: string;
  token?: string;
  wallpapers?: readonly LoungeArtwork[];
}
interface ProviderResponse {
  results: { provider_id: number; provider_name: string }[];
}
interface ShowsResponse {
  results: { id: number; name: string }[];
}
interface ImagesResponse {
  backdrops: Parameters<typeof select4KBackdrop>[0];
}

export const createLoungeArtworkService = ({
  fallback,
  wallpapers = [],
  token = typeof __TMDB_READ_ACCESS_TOKEN__ === "string" ? __TMDB_READ_ACCESS_TOKEN__ : "",
  createRequest = () => new XMLHttpRequest(),
  createImage = () => new Image(),
}: Options) => {
  const store = createStore({ source: fallback, previous: "", title: "" });
  const requests = new Set<XMLHttpRequest>();
  const cache = new Map<string, { expires: number; shows: readonly LoungeArtwork[] }>();
  let providers: ProviderResponse | null = null;
  let generation = 0;
  let selected = "";
  let timer: ReturnType<typeof setTimeout> | undefined;
  let image: HTMLImageElement | undefined;
  let disposed = false;

  const cancel = () => {
    generation++;
    clearTimeout(timer);
    timer = undefined;
    for (const request of requests) {
      request.abort();
    }
    requests.clear();
    if (image) {
      image.onload = null;
      image.onerror = null;
      image.src = "";
    }
    image = undefined;
  };
  const request = <T>(path: string): Promise<T | null> =>
    new Promise((resolve) => {
      const xhr = createRequest();
      requests.add(xhr);
      const finish = (value: T | null) => {
        requests.delete(xhr);
        resolve(value);
      };
      xhr.open("GET", API_BASE + path);
      xhr.timeout = REQUEST_TIMEOUT_MS;
      xhr.setRequestHeader("Authorization", "Bearer " + token);
      xhr.onload = () => {
        if (xhr.status !== 200) {
          finish(null);
          return;
        }
        try {
          finish(JSON.parse(xhr.responseText) as T);
        } catch {
          finish(null);
        }
      };
      xhr.onerror = xhr.ontimeout = xhr.onabort = () => finish(null);
      xhr.send();
    });
  const display = (shows: readonly LoungeArtwork[], index: number, version: number) => {
    if (disposed || generation !== version) {
      return;
    }
    const show = shows[index];
    const source = show?.source || fallback;
    const rotationInterval = show?.kind === "artist" ? ARTIST_ROTATION_INTERVAL_MS : SHOW_ROTATION_INTERVAL_MS;
    if (source === store.getSnapshot().source) {
      if (shows.length > 1) {
        timer = setTimeout(() => display(shows, (index + 1) % shows.length, version), rotationInterval);
      }
      return;
    }
    const next = createImage();
    image = next;
    const finish = (loaded: boolean) => {
      next.onload = null;
      next.onerror = null;
      if (!loaded) {
        next.src = "";
      }
      if (disposed || generation !== version) {
        return;
      }
      clearTimeout(timer);
      image = undefined;
      if (
        loaded &&
        (!show ||
          show.kind !== "show" ||
          (next.naturalWidth >= MIN_ARTWORK_WIDTH && next.naturalHeight >= MIN_ARTWORK_HEIGHT))
      ) {
        store.set({ source, previous: store.getSnapshot().source, title: show?.title || "" });
      } else if (show) {
        const remaining = show.kind === "wallpaper" ? shows.filter((item) => item.source !== source) : wallpapers;
        display(remaining, 0, version);
        return;
      }
      if (shows.length > 1) {
        timer = setTimeout(() => display(shows, (index + 1) % shows.length, version), rotationInterval);
      }
    };
    next.onload = () => finish(true);
    next.onerror = () => finish(false);
    timer = setTimeout(() => finish(false), REQUEST_TIMEOUT_MS);
    next.src = source;
  };
  const lookup = async (provider: NonNullable<ReturnType<typeof artworkProvider>>, version: number) => {
    const cached = cache.get(provider.key);
    if (cached && cached.expires > Date.now()) {
      display(cached.shows, 0, version);
      return;
    }
    providers = providers || (await request<ProviderResponse>("watch/providers/tv?watch_region=US"));
    if (generation !== version || disposed) {
      return;
    }
    const ids = providers?.results
      ?.filter((item) => provider.names.some((name) => name === item.provider_name))
      .map((item) => item.provider_id)
      .join("|");
    if (!ids) {
      display(wallpapers, 0, version);
      return;
    }
    const query =
      "discover/tv?watch_region=US&with_watch_monetization_types=flatrate&include_adult=false&sort_by=popularity.desc&with_watch_providers=" +
      encodeURIComponent(ids);
    const recentDate = new Date(Date.now() - RECENT_WINDOW_MS).toISOString().slice(0, 10);
    const today = new Date().toISOString().slice(0, 10);
    const [recent, popular] = await Promise.all([
      request<ShowsResponse>(query + "&first_air_date.gte=" + recentDate + "&first_air_date.lte=" + today),
      request<ShowsResponse>(query + "&first_air_date.lte=" + today),
    ]);
    if (generation !== version || disposed) {
      return;
    }
    const shows: LoungeArtwork[] = [];
    const candidates = interleaveShows(recent?.results || [], popular?.results || []).slice(0, MAX_CANDIDATES);
    for (const show of candidates) {
      const images = await request<ImagesResponse>("tv/" + show.id + "/images?include_image_language=en,null");
      if (generation !== version || disposed) {
        return;
      }
      const backdrop = select4KBackdrop(images?.backdrops || []);
      if (backdrop) {
        shows.push({
          kind: "show",
          source: IMAGE_BASE + backdrop.file_path,
          title: show.name,
          width: backdrop.width,
          height: backdrop.height,
        });
      }
      if (shows.length === MAX_SHOWS) {
        break;
      }
    }
    // Failed requests should be retried when the user next selects the app.
    if (shows.length) {
      cache.set(provider.key, { expires: Date.now() + CACHE_LIFETIME_MS, shows });
    }
    display(shows.length ? shows : wallpapers, 0, version);
  };
  // Start the personal slideshow even when the first highlighted app has no preview.
  display(wallpapers, 0, generation);
  return {
    ...store,
    select(app?: InstalledApp) {
      const artists = artistArtworkForApp(app);
      const provider = app && artworkProvider(app);
      const key = artists.length ? "apple-music-artists" : provider?.key || "";
      if (disposed || selected === key) {
        return;
      }
      selected = key;
      cancel();
      const version = generation;
      if (artists.length) {
        timer = setTimeout(() => display(artists, 0, version), SELECTION_DELAY_MS);
        return;
      }
      if (!provider || !token) {
        display(wallpapers, 0, version);
        return;
      }
      timer = setTimeout(() => {
        void lookup(provider, version).catch(() => display(wallpapers, 0, version));
      }, SELECTION_DELAY_MS);
    },
    dispose() {
      disposed = true;
      cancel();
      cache.clear();
    },
  };
};
