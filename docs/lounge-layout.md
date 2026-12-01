# Lounge layout

This fork adds an artwork-first Home layout with a translucent floating dock,
monochrome app logos that regain their colour on focus, and an expandable app
drawer. It uses the existing app-launching, favourites, Samsung Home handoff and
HDMI services.

Select **Settings → Appearance → Launcher layout → Lounge**. Standard and Cinema
remain available; existing saved preferences are preserved.

- Left/Right browses the dock. OK opens the selected app.
- Hold OK to move or remove a favourite. In All apps, hold OK to add a favourite.
- Down moves from the app dock to the separate Inputs and Shortcuts menu.
  Up moves back to the nearest visible app.
- All apps in Shortcuts opens the drawer. Back closes it and returns focus to All apps.
- Inputs includes Live TV and available HDMI ports, with Gaming assigned to HDMI 2.
  Shortcuts includes All apps, Home settings and Samsung Home.
- Up reaches the Samsung Home shortcut and Settings next to the clock.
- Browser opens the built-in Samsung browser. It appears automatically when
  installed, and also appears in All apps. If Browser is already a favourite,
  the dedicated shortcut is hidden to avoid a duplicate.
- Gaming switches to **HDMI 2**, the port chosen for this TV. It does not change
  picture mode, enable Game Mode, or send commands to the console.
- Use the Samsung Home shortcut to leave through the existing watcher handoff.

## Weather card

A compact blue weather card sits to the left of Samsung Home. Fresh preferences
use Merced, California, Fahrenheit, and the America/Los_Angeles time zone. Existing
saved location/unit/visibility choices remain available in Settings > Weather;
select Merced there if an earlier saved location overrides the new default.

The card shows current conditions and six upcoming forecast entries, including
sunset when it falls within those hours. It uses the existing cached weather
service, with forecasts from [Open-Meteo](https://open-meteo.com/) refreshed every
20 minutes. Hours and sunset are formatted in the weather location's time zone.
It shows unavailable states when data cannot be loaded and never invents alerts.
Weather alerts are not included. Settings > Weather can hide the card.

## Artwork and motion

The owner-provided `IMG-4616.jpg` (8740 x 3948) is packaged as
`launcher/assets/lounge/wallpaper.jpg`. It fills the screen with a centred cover
crop; the wider original loses some content at the sides on a 16:9 panel.
Subtle colour washes crossfade between app selections while the photo stays
visible. The TV launcher still uses AeroTizen's 1920 x 1080 CSS canvas, scaled
by the TV; this does not change the platform's native rendering resolution.

Installed app icons and local TV artwork are tried first. Common apps have local
Simple Icons fallbacks; other apps display their name when artwork is missing.
Artwork and icon attribution are in `launcher/assets/lounge/CREDITS.md`.

Performance mode and the system reduced-motion preference disable crossfades,
focus scaling and drawer animation. The background's existing animation is
suspended while Lounge is visible. Clock visibility, format and time zone use
the existing preferences. Lounge keeps its status area compact and hides the
other Home sections; switching layouts restores their existing settings.

## Preview and install

Run `npm ci`, then `npm run dev -- --host 0.0.0.0 --port 5173`.
Open `http://localhost:5173/?layout=lounge` in a fresh browser session to preview
with sample apps. Saved layout preferences take priority over this preview URL.
Use the arrow keys, Enter and Escape as the remote. Preview apps do not control
the TV.

Build with `npm run build`. To install this fork, use the existing certificate
and an explicit local package path:

```powershell
..\aerotizen-cli-3.2.1\aerotizen.exe --tv TV_IP install .\dist\launcher
```

Open AeroTizen on the TV and select Lounge in Appearance. Installing or updating
with `install launcher` or `update launcher` fetches the original project's
release instead of this local fork. Physical TV validation is separate from the
browser checks; verify HDMI 2, Home handoff and motion on the TV after installing.
