# Developer Change Log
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
