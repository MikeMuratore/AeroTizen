# Lounge show artwork

Lounge crossfades to original-resolution TV artwork when a supported streaming app
is selected with the remote or hovered with a pointer. It mixes recent series and
popular series available through that service in the US, using TMDB discovery and
JustWatch availability data. These are TMDB popularity rankings, not the service's
own Top 10 list. Netflix, Prime Video, Disney+, Hulu, Max, Paramount+ and Crunchyroll
are supported. Other apps and inputs use the personal photo.

The personal background cycles through Yosemite, Kawai, Puerto Rico and San Francisco
every 30 seconds with a crossfade and no title. App previews pause that rotation;
returning to the personal background starts again from Yosemite. The personal
wallpapers work without an API credential.

Apple Music uses the supplied Bad Bunny and Rosalía photos. These local images
follow the same two-second delay and crossfade, rotating every 10 seconds,
with no title. They work without a TMDB credential and retain their original
resolution, including images smaller than 4K.

Create `.env.local` in the repository root, beside `package.json`:

```dotenv
TMDB_READ_ACCESS_TOKEN=your_personal_read_access_token
```

This file is Git-ignored. Restart the development server after changing it. Normal
`npm run build` builds read the same file. The token is included in the personal
launcher bundle so the TV can fetch artwork independently; keep that build private.
Source, screenshots and catalog data do not need to contain the token. Never commit
credentials or distribute a build made with a personal credential.

The service waits two seconds after an app is highlighted before making requests.
Moving to another app restarts the delay, including for cached artwork. It cancels
obsolete lookups and keeps successful selections in memory for six hours. It selects
up to three different
shows per service and rotates their artwork every 30 seconds. Both catalog metadata
and the downloaded image must be at least 3840 by 2160. Image selection favors
landscape artwork without embedded text. This changes source-image quality; the
launcher still uses its existing 1920 by 1080 TV interface coordinates.

The previous image stays visible while the replacement loads. Missing credentials,
unsupported apps, unavailable artwork and network failures return to the personal
photo. Failed requests retry after leaving and reselecting the app. Settings → About
contains TMDB and JustWatch credits.
