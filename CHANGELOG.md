# Developer Change Log
## [2026-12-07] - Phone Mode scrollbar hidden + per-workspace upload folder
- **Phone mode scrollbar**: hidden the webview scrollbar in Phone/Mobile mode (`scrollbar-width: none` + `::-webkit-scrollbar` 0) so the phone view looks clean; scrolling still works.
- **Per-workspace file picker folder**: file uploads inside a workspace (Instagram/YouTube `<input type="file">`) used to open one global Windows folder for every workspace. The webview preload now routes file picks through main (`smm-choose-upload-files`), which opens the dialog in that workspace's own last-used folder and remembers it per `brandId` (`last-upload-dirs.json` in userData). Gallery "Import Video" also passes `brandId` and uses the same per-workspace memory.
- **Note**: the webview upload intercept reads the selected file to hand a real `File` object back to the site (needed for real uploads). Normal photo/video sizes are fine.

## [2026-12-06] - Phone Mode: Real Mobile UI (no more shrunk desktop layout)
- **Symptom**: in Phone/Mobile mode every site rendered its **desktop** layout squeezed into the ~347px phone frame, instead of the real phone layout.
- **Root cause**: the mobile webview only got a narrower CSS frame — it had no mobile User-Agent or touch emulation, so responsive sites kept serving/rendering the desktop layout and it shrank to fit.
- **Fix** (`main.js` `set-mobile-emulation` via CDP): the mobile webview now switches to an Android Pixel 7 User-Agent with matching Client Hints (`navigator.userAgentData` stays consistent), and enables touch emulation. Sites such as `m.facebook.com` now render their true mobile UI at the real frame width (`innerWidth == clientWidth == scrollWidth`, no horizontal overflow).
- **Why CDP and not `webContents.enableDeviceEmulation`**: `enableDeviceEmulation()` crashes this Electron build (exit `-36861`), so the DevTools protocol is used instead.
- **Zoom preserved**: `Emulation.setDeviceMetricsOverride` is **intentionally not used** — while it is active, `setZoomFactor` (Ctrl + mouse-wheel zoom) has no visible effect. Without metrics, Ctrl + scroll zoom works in Phone mode (verified via screenshot diff).
- **Touch authenticity**: touch events (`ontouchstart`) are only exposed on documents created after the override, so entering Phone mode reloads the page once (guarded to avoid loops).
- **Desktop untouched**: toggling back restores the native Electron UA, touch off, and full-width layout — Google login (`accounts.google.com`) still loads normally.
- Also cleaned up a leftover hardcoded `Chrome/116` mobile UA in `CommandCenter.jsx` (now `Chrome/148`) and removed the desktop UA override there.

## [2026-12-05] - Fix Google Login ("This browser or app may not be secure")
- **Root cause**: the per-workspace User-Agent spoof (`Chrome/148.0.0.0`) made Google's new sign-in flow (`/v3/signin`) reject the browser. Google compares the claimed UA with the JS Client Hints (`navigator.userAgentData.brands`, Chromium-only) and, on mismatch, redirects to `/v3/signin/rejected` with "Couldn't sign you in. This browser or app may not be secure."
- **Verified with a standalone Electron harness** on the same machine/IP: Electron's native UA reaches the normal sign-in flow ("Couldn't find this account" for a fake email), while the spoofed Chrome UA is rejected 100%.
- **Fix**: removed the `session.setUserAgent(plainChrome)` override and disabled the CDP/JS fingerprint patching (Canvas/WebGL/audio/hardware hints), which the app's own `webview-preload.js` already warned can be flagged as an "unsafe environment". Login now behaves exactly as before the isolation work.
- **Isolation kept (safe layers)**: per-workspace `persist:<brandId>` cookies/storage/cache partitions + WebRTC LAN-IP leak protection (`default_public_interface_only` / `disable_non_proxied_udp` with proxy). These do not affect site compatibility.
- **Trade-off**: canvas/audio/WebGL fingerprint noise is off for now (it was the login-breaking layer). If fingerprint spoofing is needed later, it must be re-added per-page and re-tested against Google/Facebook login before shipping.

## [2026-12-03] - Workspace Isolation (Anti-Tracking)
- **Per-workspace User-Agent**: each `persist:<brandId>` session now sends a plain `Chrome/<major>` UA (e.g. `Chrome/148.0.0.0`); the `SMMSuitePro/... Electron/...` token is removed so the app itself is not a cross-workspace identifier.
- **Per-workspace fingerprint noise**: injected into the page's main world via CDP (`Page.addScriptToEvaluateOnNewDocument` + `Runtime.evaluate` on load), so it runs before page JS and also inside iframes:
  - Canvas 2D: deterministic per-brand pixel noise on `getImageData`, `toDataURL` and `toBlob`.
  - WebGL: unmasked vendor/renderer chosen per brand from a realistic GPU list.
  - Audio: tiny, inaudible, per-brand DC offset that changes the audio fingerprint hash.
  - Hardware hints: `hardwareConcurrency` and `deviceMemory` vary per brand.
- **WebRTC LAN-IP leak blocked**: `default_public_interface_only` normally, `disable_non_proxied_udp` whenever a proxy is set; kept in sync from the proxy handler.
- **Audit result** (5 workspaces): canvas, pixel sum, audio and WebGL renderer are **all unique per workspace** and **stable across reload**; WebRTC candidates `0` (no `192.168.x.x` / IPv6 leak); cookie/localStorage cross-workspace leaks `0`.
- Cookie/storage/cache isolation stays on `persist:<brandId>` partitions. Note: without a per-brand proxy the public IP is still shared; IP-level isolation requires setting a proxy per workspace.

## [2026-12-03] - YouTube Bot-Check Fallback + Friendlier Errors
- Global Downloader (which has no brand context) now automatically reuses YouTube login cookies from **any brand workspace** that is signed in, for both format analysis and the actual yt-dlp download.
- Bot-check / 403 failures now show an actionable message instead of raw yt-dlp stderr: sign in to YouTube in any brand workspace, then press Retry.
- Browser-cookie import (`--cookies-from-browser`) was evaluated and rejected: recent Chrome/Edge builds use App-Bound Encryption, so yt-dlp cannot decrypt them ("Failed to decrypt with DPAPI").

## [2026-12-03] - Download Fix (YouTube 403) + Retry
- Root cause: bundled `yt-dlp` (2026.07.04) was ~5 months old and YouTube returned `HTTP 403: Forbidden`. Updated the binary to 2026.11.23; verified end-to-end (108 MB video downloaded successfully).
- **yt-dlp auto-update**: on startup the app now runs `yt-dlp -U` at most once per 24h (non-blocking, failures ignored) so future extractor changes don't silently break downloads. State saved to `SMM_Suite_Pro_Vault/ytdlp-update.json`.
- Failed downloads now store the real error reason, shown under the "Failed" badge in Downloads (hover for full text), and failed rows get a **Retry** button that re-runs the same URL/format.
- Fixed the Direct-DL redirect path deleting the wrong path on redirect.

## [2026-12-03] - Sidebar & Downloads Cleanup
- Sidebar "Downloads" nav is now labeled **Browser Settings** and keeps opening the browser-data page (Downloads / History / Passwords). The page header is "Browser Settings" and the list card is "Download Queue" (no duplicate headers).
- Removed the redundant top-level "Settings" nav item — the bottom user row still opens Settings and now highlights while Settings is active.
- Fixed the missing `download-cloud` icon that made the "Downloader" nav item render a generic placeholder circle.
- Full UI scan across all nav views, every Settings tab, Downloads sub-tabs and the Ctrl+K quick switcher: no fallback icons, no broken images, no console errors, no `undefined`/`NaN` text.

## [2026-12-01] - Performance Pass P0 (Lag Free)
- **GPU acceleration ON by default** with a toggle in Settings → Performance (auto fallback if gray webviews appear; restart required).
- Hidden webviews may throttle again; removed the forced background-throttling disables and added an IPC-driven `setBackgroundThrottling` so hidden tabs really sleep while active/audio tabs stay live.
- Fixed the `onPlayingStateChange` render loop between `App.jsx` and every `BrandWorkspace`.
- Command Center is mounted only while its tab is open; its AI bot/webviews stop in the background. Stale empty default slots are repaired once.
- Todo timer now persists to localStorage every 10s (or on exit) instead of on every 1s tick.
- Downloads view switched from 2.2s polling to throttled `download-*` IPC events.
- Proxy tests now use in-memory sessions instead of orphaned `persist:proxy_test_*` folders.

## [2026-12-01] - Performance Pass P1 (Workspace Mount Policy)
- Only the visible brand workspace (plus one warm neighbour) is mounted now; the other brands' webviews are released. Sessions/logins stay safe in `persist:<brandId>` partitions.
- Profile-split still mounts exactly the two selected workspaces.

## [2026-12-01] - Brave-Inspired Privacy & UX Pass
- **Memory Saver 2.0**: idle tabs are throttled, then unloaded from memory; they reload on activation. Playing and pinned tabs are exempt. Timers are configurable in Settings → Security.
- **Shields UI**: a shield button in the browser bar shows per-tab blocked-tracker/HTTPS-upgrade counters and per-site allow/block controls. Network-level tracker blocking runs on every session.
- **HTTPS-First**: HTTP navigations are upgraded to HTTPS, with a one-time fallback to HTTP if the upgrade fails.
- **Site permissions manager**: permission requests now go through a real handler with persisted per-site allow/deny decisions; saved rules are manageable in Settings → Security.
- **Auto-update**: electron-updater checks GitHub releases in the background, shows download progress and offers install-and-restart.
- **Workspaces UX**: color-coded workspaces, `Ctrl+K` quick switcher, pinned tabs (never sleep), and "Send tab to workspace" in the tab context menu.
- **Performance UI cleanup**: Performance mode and GPU acceleration moved out of the Downloads page into a dedicated Settings → Performance tab, with an inline restart prompt. Sidebar now has separate "Downloads" and "Settings" entries (Settings opens the real Settings page).

## [2026-02-01] - Major Update: Download Manager & Browser Features

### 🚀 Download Manager Overhaul
- **Dedicated Downloads Tab**: Created a premium, glass-morphism data table to view download history.
- **Smart Organization**: Files are now automatically sorted into `Downloads / [BrandName] / [Date] /`.
- **Real-Time Stats**: Added live tracking for **Speed** (MiB/s) and **ETA** in the downloads list.
- **Faster Downloads**: Enabled simultaneous fragment downloading (`-N 8`) using `yt-dlp` for up to 500% speed increase.
- **Chrome-Style Bubble**: Removed annoying popups. Added a sleek **Download Indicator** in the top-right toolbar that shows live progress and enables **Drag & Drop** support.
- **Reliable Backend**: completely rewrote the `main.js` logic to use a single source of truth (`downloads.json`), ensuring the list always updates instantly.

### 🌐 Browser Experience Upgrades
- **Draggable Tabs**: Added ability to drag and drop tabs to rearrange them inside the workspace.
- **History Panel**: Added a "Clock" icon in the address bar to view and jump back to recently visited pages.
- **Download/Upload Integration**:
    - Removed clutter (Magic Upload button removed as requested).
    - Optimized toolbar layout for cleaner access to Video/Audio download buttons.
    - Added "Drag-Out" support: You can now drag a completed file from the Download Bubble directly onto a website to upload it.

### 🐛 Bug Fixes
- Fixed "UI Glitch" causing blue screen selection.
- Fixed "Not Updating" bug where the download list would stay empty.
- Fixed "Slow Download" issues by optimizing `yt-dlp` arguments.
- Fixed "Unclickable Icons" by adjusting window-drag regions in the toolbar.
