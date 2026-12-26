# oTTo

A light IPTV player for LG webOS TVs. You bring your own playlist or provider login; oTTo gives you a fast TV interface for it. **No channels, subscriptions or credentials are included.**

oTTo is a fork of [Mimo IPTV](https://github.com/mhassan9021/Mimo-IPTV-Lg-webos-tv-) (MIT), reworked by Mohamed Atef. The original license and credit stay in [LICENSE](LICENSE). The Arabic README is in [README.ar.md](README.ar.md).

![Home with sample content](docs/screenshots/ui-home.jpg)

| Movies | Manage lists |
|---|---|
| ![Movies](docs/screenshots/ui-movies.jpg) | ![Manage lists](docs/screenshots/ui-lists.jpg) |

The screenshots use sample data in desktop Chromium. The interface opens in Arabic by default.

## Remote and phone controls

- In Movies or Series, move from the section name to the posters. Use Up, Down or the remote wheel to browse row by row. Press OK on a section name for the full grid. Page Up and Page Down jump one screen at a time.
- Open **Settings → Library and sorting → Manage lists** and choose Movies or Series. Press OK on the list to move it. Up and Down move one position. Left and Right jump eight positions. Press OK to save or Back to cancel. The side menu can also hide a list or send it straight to the top or bottom.
- On webOS, choose **Add from phone** and scan the QR code on the same network. Select Xtream, M3U link, M3U file or Stalker. Review the source on the TV before saving. The link expires after one submission, cancellation or ten minutes. Use a trusted network because the local HTTP transfer is unencrypted. UTF-8 playlist files up to 8 MB are supported. To replace a file, use **Settings → Accounts → Edit → Replace from phone**.
- Use **Reload now** on Home for a network source. The last working catalog stays available if the request fails. Replace a local file to update its contents.
- Under **Settings → Display and language**, choose standard or large text. Time follows the device by default. Choose `−1:00` if the clock runs an hour ahead. This only adjusts the displayed time, date and guide labels.

[Phone file transfer](docs/screenshots/ui-file.jpg) · [Display and clock settings](docs/screenshots/ui-display.jpg)

## What it does

- **Home** shows the available sections, favourites, the current account and quick actions. Initial focus stays off Live TV to avoid an automatic preview.
- **Splash:** the name oTTo runs in letter by letter under the icon instead of a progress bar, once, in about 1.2 seconds.
- **Sources:** Xtream login, M3U link, M3U file, and Stalker/Ministra portal. Manage them in Settings, Accounts. Stalker needs the TV's helper service, so it works on the TV, not in a desktop browser.
- **Live TV screen:** three columns, with the provider groups on the rail, country flags and network badges on the channels, and a preview panel that plays the selected channel. Channel logos sit on a dark tile, so a white logo stays visible.
- **Free channels:** a separate built-in account with about 49 official channels that their owners stream free online (news, sport, documentary, kids, culture, religion). Streams can change or go offline at any time.
- **Fast on small TVs:** plain JavaScript, HTML and CSS with no framework, aimed at Chromium 68 (webOS 5.x). Movie and series grids keep at most 24 posters visible, off-screen images are unloaded, and the player is torn down on exit.
- **Library cache:** channels, movies and series are cached on the TV, so the app opens at once and refreshes in the background (every 6, 12 or 24 hours, 12 by default).
- **Movies and series:** details page with poster, plot and cast, "More like this", an actor page that shows only that actor's titles in your library, episode cards with per-episode progress, and "Continue watching".
- **Metadata:** Arabic productions use Arabic titles and plots. Other movies and series use English when available. The provider fills missing fields.
- **TV guide (EPG):** reads XMLTV from the playlist's `url-tvg` or the account, loaded only when needed.
- **Playback:** hls.js first, with fallback to the native player. Audio and subtitle track choice, subtitle search (MySubs, SubDL), next episode autoplay.
- **Clock and weather:** the top bar shows the time, the date and the weather, and it fails quietly when the network is out.
- **Languages:** Arabic (RTL, default) and English, switchable in Settings → Display and language.
- **Privacy:** settings, favourites, progress and caches live in the TV's local storage. Credentials are not in this repository or in any release.

## Install on an LG TV

You need a computer, the same network as the TV, and a free LG developer account.

1. Install the webOS CLI: `npm i -g @webos-tools/cli`
2. On the TV, install the **Developer Mode** app from the LG Content Store, sign in, turn Dev Mode on, and note the TV's IP address and passphrase.
3. Register the TV: 
   ```
   ares-setup-device --add mytv -i "host=TV_IP" -i "port=9922" -i "username=prisoner"
   ares-novacom --device mytv --getkey
   ```
4. Download [otto-0.9.67-clean.ipk](https://github.com/matef-hub/lg-webos-iptv/releases/download/v0.9.67/otto-0.9.67-clean.ipk) and run this command in the download folder.
   ```
   ares-install --device mytv otto-0.9.67-clean.ipk
   ```
5. Open oTTo, then Settings, Add account, and enter your Xtream, M3U or Stalker source.

A Developer Mode session lasts 1000 hours. Open the Developer Mode app and press Extend now and then.

Tested by the maintainer on webOS 5.6. Other webOS versions are untested.

## Build from source

No build step is needed to run it: the app is static files.

```
git clone https://github.com/matef-hub/lg-webos-iptv.git
cd lg-webos-iptv
npm run serve        # python3 -m http.server 8100, then open http://localhost:8100
npm test             # parser, metadata and phone tests (Node 18 or newer)
```

To make an `.ipk` without the webOS CLI, use the repo's builder. It writes the archive the way `ares-package` does, because the TV's installer rejects other layouts:

```
python3 scripts/build-ipk.py 0.9.67 dist/otto.ipk
python3 scripts/check-ipk.py dist/otto.ipk
```

In a desktop browser, Xtream servers that block CORS may fail to connect. On the TV the requests go through the helper service, so this does not apply there.

For an optional desktop regression check, make `playwright-core` available on `NODE_PATH`, set `BROWSER_CHANNEL` to `msedge` or `chrome`, and run `node scripts/smoke-ui.cjs`. It uses local fixtures in Arabic and English.

## Project layout

| Path | What it is |
|---|---|
| `index.html`, `css/` | The page and styles (`rtl.css` holds the right-to-left overrides) |
| `js/app.js` | Most of the UI: tabs, rows, home collage, dialogs, player, settings |
| `js/parse.js`, `js/stalker.js` | M3U, Xtream and Stalker parsing |
| `js/meta.js` | TMDB and OMDb lookups and cache |
| `js/i18n.js` | Arabic strings. English is the source text and the fallback |
| `js/freech.js` | The built-in free channel list |
| `services/io.byoplayer.tv.service/` | The webOS helper service (network fetches, Stalker) |
| `scripts/` | `.ipk` builder and checker |
| `docs/screenshots/` | The screenshots used in this README |
| `test/` | Node tests |

## Contributing

Pull requests are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md) first. Open issues labelled `good first issue` are a good place to start.

## Known limits

- Tested on one TV model and webOS version only.
- Test coverage is small: only the playlist parsers have automated tests. The UI is checked by hand.
- The app ID `io.byoplayer.tv` and the local storage keys stay fixed between versions so users keep their settings on update.

## Main Contributors

- **Mohamed Atef** ([@matef-hub](https://github.com/matef-hub)): project owner and main developer. The home collage, the Live TV screen, the player and the packaging all come from his work.
- **Rishav Raj** ([@rishav-raj-genx](https://github.com/rishav-raj-genx)): added the dependency-free ES5 syntax check that runs in CI ([#24](https://github.com/matef-hub/lg-webos-iptv/pull/24)), so a browser API the TV cannot run is caught before a release.

## License

MIT, see [LICENSE](LICENSE). Original work by mhassan9021 (Mimo IPTV). Modifications by Mohamed Atef.
