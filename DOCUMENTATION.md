# SMM Suite Pro - Complete Documentation

## 1. App Overview
**SMM Suite Pro** is an Enterprise-grade desktop application built tailored for Social Media Managers. It provides isolated "Workspaces" for different brands. Each workspace carries its own set of browser tabs, cookies (isolated sessions using Electron `webview` partitions), notes, content journals, and media downloads.

**Core Benefits:**
- Complete isolation between different brands/clients.
- In-built ad-blocking and tracking protection.
- Rich-text note taking directly inside the workspace.
- Integrated Media Downloader for Instagram, YouTube, etc., using `yt-dlp`.
- Multi-Tab & Split-Screen web browsing within a single window.

---

## 2. Tech Stack
- **Framework:** Electron (Main & Renderer processes)
- **Frontend library:** React.js (v18)
- **Bundler:** Vite
- **Styling:** CSS-in-JS (Vanilla CSS + Inline styles)
- **Icons:** `lucide-react`
- **Editor:** TipTap (Headless wrapper around ProseMirror for Rich Text)
- **Backend Utilities:** `yt-dlp-exec` (for media downloads), `@cliqz/adblocker-electron` (for Ad-blocking)

---

## 3. Core Architecture & Inter-Process Communication (IPC)

The application relies on a strictly separated Main and Renderer architecture:

### 3.1 Main Process (`main.js`)
This runs Node.js natively. It handles:
- **Window Management:** Creates the main `BrowserWindow`.
- **Ad-blocker Initialization:** Loads `@cliqz/adblocker-electron` and attaches it to all webview sessions to stop annoying ads on websites like YouTube.
- **IPC Handlers (Backend Services):**
  - `download-video` / `download-audio`: Spawns `yt-dlp` to fetch media from social platforms.
  - `get-downloads`: Retrieves the list of files in the user's defined output folder.
  - `fetch-url-metadata`: Fetches HTML title/meta tags for the Content Journal logs.
- **State Persistence:** Reads/Writes persistent data to `smm-user-data.json` located in the user's standard AppData folder.

### 3.2 Preload Scripts
- **`preload.js`**: Bridges the React frontend with Node.js APIs securely. It exposes `window.electronAPI` safely to React (for fetching downloads, sending notifications, receiving context menu events).
- **`webview-inject.js`**: A script loaded *inside* the `<webview>` tags. It modifies the DOM of external sites (e.g., hiding specific banners, modifying CSS for a dark mode, or scraping specific context data).

---

## 4. Frontend Component Breakdown (React)

### 4.1 Root App (`App.jsx` / `main.jsx`)
Handles global routing and states. Passes the user's data (Brands, Global Settings) downwards.

### 4.2 Sidebar (`Sidebar.jsx`)
- **Visuals:** Left-most dark panel `width: 60px` (or expanded).
- **Functions:**
  - Displays logos for all configured Brands.
  - Switches the active workspace entirely when a brand is clicked.
  - Contains global buttons: Settings, Downloads, Add New Brand.
  - **Styles:** Uses dynamic CSS variables for consistent theming (`--e1`, `--ind-500`, etc.).

### 4.3 BrandWorkspace (`BrandWorkspace.jsx`)
This is the heart of the app. It manages everything happening inside an active Brand.
- **Tabs Management:** Maintains an array of `tabs` in state. Stores the current URL, fixed state, and loading state.
- **View Renderer:** Renders a list of `<webview>` tags. *Note: Webviews are kept in the DOM but hidden via CSS (`display: none`) when inactive to preserve their state/scroll positions.*
- **Split View Handling:** Automatically organizes 2 or 3 webviews side-by-side using CSS Grid/Flexbox when split-view is invoked.
- **Right Panel (Journal/Notes):** Manages a slide-out right panel that houses both the Content Journal and Notes Editor.

### 4.4 BrowserControlBar (`BrowserControlBar.jsx`)
The URL bar interface at the top of the browser view.
- **Inputs:** A read-only/editable URL input. When the user types and hits enter, it updates the tab's webview URL.
- **Actions:** Back, Forward, Refresh, Home. 
- **Features:**
  - Includes specific shortcut buttons for exact platforms (e.g. YouTube, Instagram).
  - Toggles the Right Panel (Journal).
  - Toggles the Split-Screen layout.
  - Shows an Audio indicator if a tab is playing sound.

### 4.5 Content Journal
Integrated inside `BrandWorkspace.jsx`'s right panel.
- **Purpose:** Let users log interesting links/posts they find.
- **Fields:** Users can log a URL, select a verdict (`Viral`, `Flop`, `Average`), and add quick notes.
- **Interaction:** 
  - Clicking **"View Post"** automatically opens the logged URL into a *new internal tab* in the current workspace (without opening Chrome externally).
  - **Copy Icon:** One-click copy for the URLs.

### 4.6 NotesEditor (`NotesEditor.jsx`)
A fully-featured standalone Rich Text Editor built using Tiptap.
- **Architecture:** TipTap Core + StarterKit + Highlight Extension.
- **UX:** 
  - Notes List view on the main screen. 
  - Inside a note: Floating/sticky inline Top-toolbar. Auto-expanding title `<textarea>` using CSS Grid tricks to wrap perfectly up to max boundaries.
  - Auto-saving: Text saves immediately to localStorage with an 800ms debounce.
  - Custom Highlighter: Provides a Native Color Picker. Modifies background alpha (transparency) dynamically via Javascript so the text beneath remains visible regardless of the color chosen.

### 4.7 DownloaderTab (`DownloaderTab.jsx`)
An internal tool rendered as a browser tab to safely download videos.
- **Function:** Accepts a Video URL and Format (Video/Audio/Highest Quality). 
- **Mechanism:** Sends the job via IPC to Node.js `yt-dlp`. Features a live progress bar mapping the stdout terminal stream to React state.

### 4.8 Gallery (`Gallery.jsx`)
A file manager specific to the brand. Reads local disk via `window.electronAPI.getDownloads`. Filters images/videos and displays them in a neat 3-to-4 column grid.

---

## 5. Storage & Persistence Flow

All non-tab data is saved to a single Local JSON file via Main process:
1. React Frontend triggers `window.electronAPI.saveData(data)`.
2. Main process writes to `${userData}/smm-user-data.json`.
3. When the app boots, Main loads it, and passes it to the Frontend.

*Workspaces / Session Data:*
- URL histories, Active Tabs, Split screen configurations, and Notes are saved predominantly inside the browser's native `localStorage` under keys tied to the Brand ID (e.g. `savedTabs_{brand.id}`).
- Cookies and logins are saved natively in Electron's Session Partition strings: `persist:brand_{brand_id}`. This is why logging into IG on Brand A does not log you into IG on Brand B.

---

## 6. Development & Build Commands

- **Run in Development:**
  `npm run dev`
  Starts a Vite Server for React + An Electron process simultaneously.
- **Build / Export to EXE:**
  `npm run build`
  Invokes Vite to compile React into `dist/`, then calls `electron-builder` to package the executable for Windows (NSIS installer).

---

## 7. Known Nuances / Technical Decisions
1. **Webviews vs Iframes:** Webviews are used instead of iframes to prevent Cross-Origin Resource Sharing (CORS) blocks, X-Frame-Bypass protections, and to allow independent session partitioning for multi-login.
2. **Ad-Blocker Integration:** `@cliqz/adblocker-electron` intercepts requests at the network proxy level inside Electron. It stops ads before they even download, saving RAM/CPU.
3. **TipTap Highlights:** The native tip-tap `BubbleMenu` was deliberately avoided due to internal module issues. Instead, the Highlighter + Color Picker operates via standard fixed Toolbar controls, dynamically appending alpha hex values ('40') to maintain UI consistency.
4. **Notes Title:** Uses a dual-layered CSS Grid (a hidden span + absolute textarea) to achieve seamless textarea auto-sizing natively without heavy JS calculations.
