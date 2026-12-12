# Installed web app improvements

Preserve the typography, colors, and quiet character of Occasional Prayers. Keep the existing navigation in ordinary browser tabs. Leave pinch-to-zoom available throughout the site, including in the home screen app.

## High priority

- [x] **Bottom navigation.** Give the installed app a persistent tab bar with icons, text labels, and a clear indication of the current tab. Start with Home, Browse, Search, and Saved. Group Occasions and Collections under Browse. Keep About and offline access easy to find.
- [x] **Context-aware Back button.** Let readers return from a prayer to the list they came from. For example, Back to search should restore the query, results, and scroll position. Preserve filters and position for occasions, collections, and Saved too. For a direct launch with no prior list, offer a link to the prayer’s collection. Preserve system back gestures.
- [x] **Reading mode.** Add an expand control beside the prayer title. Hide the tab bar, breadcrumbs, tags, and secondary actions. Keep the title, prayer, text-size controls, and an obvious exit. Honor saved text preferences and return readers to the same passage when they exit.
- [x] **Touch feedback.** Give buttons and tappable rows an immediate pressed state and aim for targets of at least 44 × 44 CSS pixels. Use `touch-action: manipulation` on controls such as A+ and A− so repeated taps do not trigger double-tap zoom. Keep prayer text selectable and controls usable with a keyboard or screen reader.

## Medium priority

- [x] **Safe areas.** Account for the status bar, camera cutout, and home indicator in both orientations. Leave room below the last line of content for the tab bar. Check that the search keyboard and offline notices never cover essential controls.
- [x] **Page transitions.** Use brief, subtle transitions when opening a prayer and returning to its list. Respect reduced-motion preferences. Navigation, focus, and scroll restoration should work even when transitions are unavailable.
- [x] **Keep screen awake.** Offer an optional toggle in reading mode for people leading prayer. Request a screen wake lock only when enabled and supported. Release it on exit or when disabled. On return from the background, request it again only if reading mode and the toggle are still active. Show whether the lock is active and keep reading available if the request fails.

## Checks for implementation

Test the installed app on iPhone and Android, then check ordinary browser tabs. Try opening a saved prayer offline, enlarging it, entering and leaving reading mode, and returning to the same list position. Repeat with a search result. Check light and dark appearance, reduced motion, and 200% zoom for clipped text or unreachable controls.

### Local regression test

Run `make build`, then serve the finished offline package with `python3 -m http.server 4113 --bind 127.0.0.1 --directory _build_pelican`. In another terminal run

```sh
npm install --no-save --package-lock=false playwright-core
node --test tests/installed.browser.mjs
```

Set `CHROMIUM` if the browser executable is outside `/usr/bin/chromium`. The test simulates standalone mode and wake locks in mobile Chromium and takes the browser offline after downloading the library. Use real devices to verify system gestures, keyboard behavior, safe areas and screen power management.
