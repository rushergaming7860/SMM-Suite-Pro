const { app, BrowserWindow, ipcMain, shell, protocol, net, dialog, Menu, clipboard, nativeImage, nativeTheme } = require('electron');
const path = require('path');
const { spawn } = require('child_process');
const fs = require('fs');
const crypto = require('crypto');
const { default: installExtension, REACT_DEVELOPER_TOOLS } = require('electron-extension-installer');

// Enable strict Chromium sandboxing globally for all processes
app.enableSandbox();

let mainWindow;
const pendingPermissions = new Map();
let permissionRequestCounter = 0;
const loginPopupTracker = new Map();
const lastDownloadDirPerBrand = new Map();
const activeDownloadControllers = new Map();
const __menuIconCache = new Map();

// Stability-first mode for embedded webviews on Windows:
// avoid renderer/GPU access-violation crashes that surface as gray screens.
app.disableHardwareAcceleration();
function glyphMenuIcon(glyph) {
    try {
        if (__menuIconCache.has(glyph)) return __menuIconCache.get(glyph);
        const safe = String(glyph || '?')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;');
        const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16">
  <rect width="16" height="16" fill="transparent"/>
  <text x="8" y="12" text-anchor="middle" fill="#f4f4f5" font-family="Segoe UI Symbol, Segoe UI Emoji, Arial" font-size="12">${safe}</text>
</svg>`;
        const icon = nativeImage.createFromDataURL(`data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`).resize({ width: 14, height: 14 });
        __menuIconCache.set(glyph, icon);
        return icon;
    } catch (_) {
        return nativeImage.createEmpty();
    }
}
// --- SINGLE INSTANCE LOCK ---
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
    app.quit();
} else {
    app.on('second-instance', () => {
        if (mainWindow) {
            if (mainWindow.isMinimized()) mainWindow.restore();
            mainWindow.focus();
        }
    });
}
function getWebviewPreloadFilePath() {
    const candidates = [
        path.join(__dirname, 'src', 'webview-preload.js'),
        path.join(__dirname, 'webview-preload.js'),
        path.join(process.resourcesPath || '', 'app.asar.unpacked', 'src', 'webview-preload.js'),
        path.join(process.resourcesPath || '', 'app.asar.unpacked', 'webview-preload.js'),
    ];
    for (const candidate of candidates) {
        try {
            if (candidate && fs.existsSync(candidate)) return candidate;
        } catch (_) { }
    }
    return null;
}
function getWebviewPreloadURL() {
    const preloadPath = getWebviewPreloadFilePath();
    return preloadPath ? require('url').pathToFileURL(preloadPath).toString() : '';
}
function applyStealthHeadersForSession(ses) {
    if (!ses || ses.__smmStealthHeadersApplied) return;
    ses.__smmStealthHeadersApplied = true;
    ses.webRequest.onBeforeSendHeaders((details, callback) => {
        const headers = { ...(details.requestHeaders || {}) };
        
        // We are letting Electron handle its own User-Agent and Client Hints natively.
        // Stripping or forging these headers manually often causes mismatch detections by Google's anti-bot system.
        
        // Keep request headers as browser-native as possible for broad site compatibility.
        if (!headers['Accept-Language'] && !headers['accept-language']) {
            headers['Accept-Language'] = 'en-US,en;q=0.9';
        }
        callback({ requestHeaders: headers });
    });
}
function sendToMainWindow(channel, payload) {
    try {
        if (!mainWindow || mainWindow.isDestroyed()) return false;
        const wc = mainWindow.webContents;
        if (!wc || wc.isDestroyed()) return false;
        wc.send(channel, payload);
        return true;
    } catch (e) {
        console.error('[Main] IPC send failed:', channel, e.message);
        return false;
    }
}
process.on('uncaughtException', (error) => {
    console.error('[Main] Uncaught Exception:', error);
});
process.on('unhandledRejection', (reason) => {
    console.error('[Main] Unhandled Rejection:', reason);
});
function isLikelyLoginUrl(rawUrl, sourceUrl = '') {
    if (!rawUrl || rawUrl === 'about:blank') return true;
    try {
        const parsed = new URL(rawUrl);
        const host = (parsed.hostname || '').toLowerCase();
        const pathName = (parsed.pathname || '').toLowerCase();
        const search = (parsed.search || '').toLowerCase();
        const full = `${host}${pathName}`.toLowerCase();
        let sourceHost = '';
        try { sourceHost = new URL(sourceUrl).hostname.toLowerCase(); } catch (_) { }

        // Shopify app-store / app listing / install flows are often oauth-ish but should open in tab, not auth popup.
        if (host.includes('shopify.com')) {
            const isShopifyAuthHost = host === 'accounts.shopify.com' || host.startsWith('auth.') || host.startsWith('id.');
            const isStorefrontAppFlow = host === 'apps.shopify.com' || pathName.includes('/app-store') || pathName.includes('/apps/');
            if (isStorefrontAppFlow && !isShopifyAuthHost) return false;
            if (isShopifyAuthHost) return true;
            if (sourceHost.includes('admin.shopify.com') && /(\/login|\/signin|\/challenge|\/auth\/login)/i.test(pathName)) return true;
        }

        if (host.includes('accounts.google.com')) return true;
        if (host.includes('facebook.com') && full.includes('/login')) return true;
        if (host.includes('instagram.com') && full.includes('/accounts/login')) return true;
        if (host.includes('x.com') && full.includes('/i/flow/login')) return true;
        if (host.includes('twitter.com') && full.includes('/i/flow/login')) return true;
        if (host.includes('linkedin.com') && full.includes('/login')) return true;

        // Generic strict auth routes (avoid broad oauth-only false positives).
        if (/(^|\/)(login|signin|challenge)(\/|$|\?)/i.test(pathName)) return true;

        if (pathName.includes('/__/auth/')) return true;
        // OAuth should be treated as auth only on likely auth endpoints/hosts.
        const hostLooksAuth = /(^|\.)(accounts|auth|oauth)\./i.test(host);
        const pathLooksAuth = /(\/oauth\/(authorize|auth|login|consent|challenge)|\/authorize|\/consent|\/__\/auth\/)/i.test(pathName);
        const queryLooksAuth = /(response_type=|client_id=|redirect_uri=|scope=|state=)/i.test(search);
        if ((hostLooksAuth || pathLooksAuth) && queryLooksAuth) return true;

        return false;
    } catch (e) {
        return false;
    }
}
function normalizeHost(rawUrl) {
    try { return new URL(rawUrl).hostname.replace(/^www\./, '').toLowerCase(); } catch (_) { return ''; }
}
function isSameSite(sourceUrl, targetUrl) {
    const src = normalizeHost(sourceUrl);
    const dst = normalizeHost(targetUrl);
    if (!src || !dst) return false;
    return dst === src || dst.endsWith(`.${src}`) || src.endsWith(`.${dst}`);
}
function isTrustedPopupSite(host) {
    if (!host) return false;
    return [
        'canva.com',
        'shopify.com',
        'myshopify.com',
        'google.com',
        'googleusercontent.com',
        'figma.com',
        'notion.so',
        'notion.com',
    ].some((d) => host === d || host.endsWith(`.${d}`));
}
function isLikelyDownloadOrExportPopup(rawUrl = '') {
    try {
        const parsed = new URL(rawUrl);
        const hint = `${parsed.pathname || ''}${parsed.search || ''}${parsed.hash || ''}`.toLowerCase();
        return /(download|export|print|pdf|attachment|blob:|render|generate)/i.test(hint);
    } catch (_) {
        const text = String(rawUrl || '').toLowerCase();
        return /(download|export|print|pdf|attachment|blob:|render|generate)/i.test(text);
    }
}
function isGoogleAuthUrl(rawUrl) {
    try {
        const parsed = new URL(rawUrl);
        const host = (parsed.hostname || '').toLowerCase();
        return host.includes('accounts.google.com');
    } catch (e) {
        return false;
    }
}
function openLoginPopupForSource(sourceContents, url) {
    if (!sourceContents || sourceContents.isDestroyed()) return;
    const sourceId = sourceContents.id;
    const existing = loginPopupTracker.get(sourceId);
    if (existing && !existing.isDestroyed()) {
        existing.focus();
        try { existing.loadURL(url); } catch (e) { }
        return;
    }
    const sourceSession = sourceContents.session || null;
    const sourcePartition = sourceSession?.partition || null;
    const parentWindow = BrowserWindow.fromWebContents(sourceContents) || mainWindow;
    const webPreferences = {
        nodeIntegration: false,
        contextIsolation: true,
        backgroundThrottling: false,
    };
    // Use exact same Electron Session object so cookies/storage are guaranteed shared.
    if (sourceSession) {
        webPreferences.session = sourceSession;
    } else if (sourcePartition) {
        webPreferences.partition = sourcePartition;
    }
    const loginWindow = new BrowserWindow({
        width: 430,
        height: 820,
        minWidth: 390,
        minHeight: 640,
        autoHideMenuBar: true,
        parent: parentWindow && !parentWindow.isDestroyed() ? parentWindow : undefined,
        modal: false,
        center: true,
        show: false,
        title: 'Login',
        icon: path.join(__dirname, 'resources', 'icon.png'),
        webPreferences,
    });
    loginWindow.__smmAuthWindow = true;
    loginWindow.once('ready-to-show', () => {
        if (!loginWindow.isDestroyed()) {
            loginWindow.show();
            loginWindow.focus();
        }
    });
    loginWindow.loadURL(url);
    loginPopupTracker.set(sourceId, loginWindow);
    loginWindow.on('closed', () => {
        loginPopupTracker.delete(sourceId);
    });
}
// ─── DATA VAULT INITIALIZATION ──────────────────────────────────────────
// Redirects app data to Documents/SMM_Suite_Pro_Vault to persist through uninstalls
const VAULT_DIR = path.join(app.getPath('documents'), 'SMM_Suite_Pro_Vault');
const OLD_APP_DATA = app.getPath('userData');
// Ensure Vault Directory exists
if (!fs.existsSync(VAULT_DIR)) {
    fs.mkdirSync(VAULT_DIR, { recursive: true });
}
// Migration: If old data exists and vault is fresh, copy critical files
const JSON_FILES = ['smm-user-data.json', 'activity_log.csv', 'downloads.json', 'notes.json', 'content_journal.json'];
JSON_FILES.forEach(filename => {
    const oldF = path.join(OLD_APP_DATA, filename);
    const newF = path.join(VAULT_DIR, filename);
    if (fs.existsSync(oldF) && !fs.existsSync(newF)) {
        try { fs.copyFileSync(oldF, newF); } catch (e) { }
    }
});
// Also migrate sessions (Cookies/Logins) if possible
const oldPartitions = path.join(OLD_APP_DATA, 'Partitions');
const newPartitions = path.join(VAULT_DIR, 'Partitions');
if (fs.existsSync(oldPartitions) && !fs.existsSync(newPartitions)) {
    try {
        // Simple directory move/copy is risky for active locks, but since we are at boot, it's safer.
        // We'll use fs-extra style recursion if we had it, but let's stick to simple copy for now or leave it for clean start
        // Actually, just redirecting userData to a subfolder in Vault is better.
    } catch (e) { }
}
// Redirect Electron's internal storage (Cookies, Cache, etc.) to the Vault
// This makes sure logins survive uninstalls.
const ELECTRON_DATA = path.join(VAULT_DIR, 'AppData');
app.setPath('userData', ELECTRON_DATA);
// File Constants (Now pointing to Vault)
const USER_DATA_DIR = VAULT_DIR;
const DATA_FILE = path.join(USER_DATA_DIR, 'smm-user-data.json');
const LOG_FILE = path.join(USER_DATA_DIR, 'activity_log.csv');
const DOWNLOADS_HISTORY_FILE = path.join(USER_DATA_DIR, 'downloads.json');
const NOTES_FILE = path.join(USER_DATA_DIR, 'notes.json');
const JOURNAL_DB_PATH = path.join(USER_DATA_DIR, 'content_journal.json');
const URL_HISTORY_FILE = path.join(USER_DATA_DIR, 'url-history.json');
const PASSWORDS_FILE = path.join(USER_DATA_DIR, 'passwords.json');
// Migrate legacy dev-time local files only in unpackaged/dev mode.
// In packaged builds, never import bundled data files into user vault.
if (!app.isPackaged) {
    [
        { oldPath: path.join(__dirname, 'smm-user-data.json'), newPath: DATA_FILE },
        { oldPath: path.join(__dirname, 'activity_log.csv'), newPath: LOG_FILE },
        { oldPath: path.join(__dirname, 'downloads.json'), newPath: DOWNLOADS_HISTORY_FILE }
    ].forEach(({ oldPath, newPath }) => {
        if (fs.existsSync(oldPath) && !fs.existsSync(newPath)) {
            try { fs.copyFileSync(oldPath, newPath); } catch (e) { }
        }
    });
}
// --- Helper: Activity Logger ---
function logActivity(action, details) {
    const timestamp = new Date().toISOString();
    const safeDetails = (details || '').replace(/"/g, '""');
    const row = `"${timestamp}","${action}","${safeDetails}"\n`;
    try {
        if (!fs.existsSync(LOG_FILE)) {
            fs.writeFileSync(LOG_FILE, '"Timestamp","Action","Details"\n');
        }
        fs.appendFileSync(LOG_FILE, row);
    } catch (e) {
        console.error('[Main] Failed to log activity:', e);
    }
}
// --- Helper: Load/Save Data ---
function loadData() {
    console.log(`[Main] Loading data from: ${DATA_FILE}`);
    if (!fs.existsSync(DATA_FILE)) {
        console.log('[Main] Data file not found. Creating defaults.');
        return {
            user: { name: 'Admin', avatar: '' },
            brands: [
                { id: 'brand-1', name: 'Rightfullislam', color: '#3b82f6' }
            ]
        };
    }
    try {
        const raw = fs.readFileSync(DATA_FILE, 'utf-8');
        return JSON.parse(raw);
    } catch (e) {
        console.error('[Main] Error reading data file:', e);
        return { user: { name: 'Admin', avatar: '' }, brands: [] };
    }
}
function saveData(data) {
    try {
        console.log('[Main] Saving data...');
        fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
        logActivity('SYSTEM_SAVE', 'User data persisted to disk');
        console.log('[Main] Data saved successfully.');
        return true;
    } catch (e) {
        console.error('[Main] Failed to save data', e);
        return false;
    }
}
function resolveToolPath(exeName) {
    const candidates = [];
    if (app.isPackaged) {
        // Prefer real filesystem paths in packaged app.
        candidates.push(path.join(process.resourcesPath, 'bin', exeName));
        candidates.push(path.join(process.resourcesPath, 'app.asar.unpacked', 'bin', exeName));
        candidates.push(path.join(process.resourcesPath, 'app.asar.unpacked', 'node_modules', 'yt-dlp-exec', 'bin', exeName));
    }
    // Dev fallback path.
    candidates.push(path.join(__dirname, 'bin', exeName));
    for (const candidate of candidates) {
        try {
            // Never execute binaries from inside app.asar.
            if (candidate.includes('app.asar' + path.sep) && !candidate.includes('app.asar.unpacked')) {
                const unpackedCandidate = candidate.replace('app.asar' + path.sep, 'app.asar.unpacked' + path.sep);
                if (fs.existsSync(unpackedCandidate)) return unpackedCandidate;
                continue;
            }
            if (fs.existsSync(candidate)) return candidate;
        } catch (e) {
            // ignore
        }
    }
    return exeName;
}
function resolveFfmpegDir() {
    const ffmpegPath = resolveToolPath('ffmpeg.exe');
    if (path.isAbsolute(ffmpegPath)) return path.dirname(ffmpegPath);
    if (app.isPackaged) {
        const fallback = path.join(process.resourcesPath, 'bin');
        if (fs.existsSync(path.join(fallback, 'ffmpeg.exe'))) return fallback;
    }
    return path.join(__dirname, 'bin');
}
function readJsonArray(filePath) {
    try {
        if (!fs.existsSync(filePath)) return [];
        const parsed = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
        return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
        return [];
    }
}
function writeJsonArray(filePath, data) {
    try {
        fs.writeFileSync(filePath, JSON.stringify(data, null, 2));
        return true;
    } catch (e) {
        return false;
    }
}
const PASSWORD_KEY = crypto.createHash('sha256').update(app.getName() + '::' + VAULT_DIR).digest();
function encryptSecret(value) {
    const iv = crypto.randomBytes(16);
    const cipher = crypto.createCipheriv('aes-256-cbc', PASSWORD_KEY, iv);
    const encrypted = Buffer.concat([cipher.update(String(value || ''), 'utf8'), cipher.final()]);
    return {
        iv: iv.toString('hex'),
        value: encrypted.toString('base64'),
    };
}
function decryptSecret(encryptedValue, ivHex) {
    try {
        if (!encryptedValue || !ivHex) return '';
        const iv = Buffer.from(ivHex, 'hex');
        const decipher = crypto.createDecipheriv('aes-256-cbc', PASSWORD_KEY, iv);
        const decrypted = Buffer.concat([decipher.update(Buffer.from(encryptedValue, 'base64')), decipher.final()]);
        return decrypted.toString('utf8');
    } catch (e) {
        return '';
    }
}
function recordUrlHistoryFromWebContents(contents, url, title = '') {
    try {
        if (!url || !/^https?:\/\//i.test(url)) return;
        const history = readJsonArray(URL_HISTORY_FILE);
        const userData = loadData();
        const brands = Array.isArray(userData?.brands) ? userData.brands : [];
        const partition = contents?.session?.partition || '';
        let brandId = partition.startsWith('persist:') ? partition.slice('persist:'.length) : null;
        if (!brandId) {
            const storagePath = contents?.session?.getStoragePath?.() || '';
            if (storagePath) {
                const normalizedPath = String(storagePath).replace(/\\\\/g, '/').toLowerCase();
                const sortedBrands = [...brands].sort((a, b) => String(b.id || '').length - String(a.id || '').length);
                const match = sortedBrands.find(b => normalizedPath.includes(String(b.id || '').toLowerCase()));
                if (match) brandId = match.id;
            }
        }
        const brandName = brands.find(b => b.id === brandId)?.name || 'Unknown';
        const item = {
            id: 'h-' + Date.now() + '-' + Math.random().toString(36).slice(2, 8),
            url,
            title: title || url,
            brandId,
            brandName,
            createdAt: new Date().toISOString(),
        };
        if (history[0]?.url === item.url && history[0]?.brandId === item.brandId) return;
        history.unshift(item);
        if (history.length > 3000) history.splice(3000);
        writeJsonArray(URL_HISTORY_FILE, history);
    } catch (e) {
        // no-op to avoid navigation crashes
    }
}
function createWindow() {
    mainWindow = new BrowserWindow({
        width: 1400,
        height: 900,
        minWidth: 1000,
        minHeight: 700,
        backgroundColor: '#23272c',
        icon: path.join(__dirname, 'resources', 'icon.png'),
        titleBarStyle: 'hidden',
        titleBarOverlay: {
            color: '#23272c',
            symbolColor: '#e6edf5',
            height: 24
        },
        webPreferences: {
            preload: path.join(__dirname, 'preload.js'),
            webviewTag: true,
            nodeIntegration: false,
            contextIsolation: true,
            backgroundThrottling: false,
            zoomFactor: 1.0,
        },
    });
    const startUrl = process.env.ELECTRON_START_URL || (app.isPackaged ? `file://${path.join(__dirname, 'dist', 'index.html')}` : 'http://localhost:5173');
    mainWindow.loadURL(startUrl);
    mainWindow.webContents.setWindowOpenHandler(({ url }) => {
        shell.openExternal(url);
        return { action: 'deny' };
    });
    // Block OS-level fullscreen from webviews (YouTube, etc.)
    // This keeps the app window maximized and lets webviews handle fullscreen
    // within their own container only.
    mainWindow.on('enter-full-screen', (e) => {
        mainWindow.setFullScreen(false);
    });
    mainWindow.maximize();
}
// --- Browser Compatibility ---
// Prevent Chromium forced-dark / forced-colors pipeline from overriding site themes.
// This keeps website-native dark/light text contrast correct across all sites.
// Also disable FedCm so Google Login falls back to standard popups instead of native credential APIs which fail in webviews.
app.commandLine.appendSwitch('disable-features', 'WebContentsForceDark,ForcedColors,CalculateNativeWinOcclusion,FedCm');
app.commandLine.appendSwitch('force-color-profile', 'srgb');
// High DPI Support (kept for sharpness)
app.commandLine.appendSwitch('high-dpi-support', '1');
app.commandLine.appendSwitch('disable-renderer-backgrounding');
app.commandLine.appendSwitch('disable-background-timer-throttling');
app.commandLine.appendSwitch('disable-backgrounding-occluded-windows');
// Enable Site Isolation for Strict Security
app.commandLine.appendSwitch('site-per-process');

app.whenReady().then(async () => {
    try {
        if (!app.isPackaged) {
            await installExtension(REACT_DEVELOPER_TOOLS);
            console.log('[Main] Extensions loaded successfully');
        }
    } catch (e) {
        console.error('[Main] Failed to load extensions:', e);
    }
    // Keep browser-like dark appearance for websites using "Device" theme mode
    // (e.g. NotebookLM). Without this, some sites render light/translucent menus
    // that don't match the app's dark UI.
    try { nativeTheme.themeSource = 'dark'; } catch (_) { }

    // Register media-file protocol to play local videos
    // Register media-file protocol to play local videos
    // Register media-file protocol to play local videos
    protocol.handle('media-file', (request) => {
        // 1. Strip protocol
        let url = request.url.replace('media-file://', '');
        // 2. Decode characters (spaces, etc)
        let filePath = decodeURIComponent(url);
        // 3. Clean up Windows paths (Remove leading slash before drive marker e.g. /C:/ -> C:/)
        if (process.platform === 'win32' && filePath.startsWith('/') && filePath.includes(':')) {
            filePath = filePath.slice(1);
        }
        // 4. Ensure it looks like a valid path
        // normalize: fixes slashes
        filePath = path.normalize(filePath);
        console.log('[MediaProtocol] Loading:', filePath);
        try {
            // Check if exists
            if (!fs.existsSync(filePath)) {
                console.error('[MediaProtocol] File not found:', filePath);
                return new Response('File not found', { status: 404 });
            }
            // Convert to file:// URL for net.fetch
            const { pathToFileURL } = require('url');
            const fileUrl = pathToFileURL(filePath).toString();
            return net.fetch(fileUrl);
        } catch (e) {
            console.error('[MediaProtocol] Error:', e);
            return new Response('Internal Error', { status: 500 });
        }
    });
    logActivity('APP_START', 'Application Started');
    createWindow();
    // 🛡️ Initialize Ad Blocker
    ipcMain.handle('get-webview-preload-url', () => getWebviewPreloadURL());
    // ─── NOTES IPC HANDLERS ───────────────────────────────────────────
    function getNotesData() {
        try {
            if (!fs.existsSync(NOTES_FILE)) return [];
            return JSON.parse(fs.readFileSync(NOTES_FILE, 'utf-8'));
        } catch (e) { return []; }
    }
    function saveNotesData(notes) {
        try {
            fs.writeFileSync(NOTES_FILE, JSON.stringify(notes, null, 2));
        } catch (e) { console.error('[Notes] Save failed:', e); }
    }
    ipcMain.handle('get-notes', (event, brandId) => {
        const all = getNotesData();
        return all.filter(n => n.brandId === brandId).sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
    });
    ipcMain.handle('save-note', (event, note) => {
        let all = getNotesData();
        const idx = all.findIndex(n => n.id === note.id);
        if (idx >= 0) {
            all[idx] = { ...all[idx], ...note };
        } else {
            all.push(note);
        }
        saveNotesData(all);
        return { success: true };
    });
    ipcMain.handle('delete-note', (event, noteId) => {
        let all = getNotesData();
        all = all.filter(n => n.id !== noteId);
        saveNotesData(all);
        return { success: true };
    });
    ipcMain.handle('move-note', (event, noteId, targetBrandId, targetBrandName) => {
        let all = getNotesData();
        const idx = all.findIndex(n => n.id === noteId);
        if (idx >= 0) {
            all[idx].brandId = targetBrandId;
            all[idx].brandName = targetBrandName;
            all[idx].updatedAt = new Date().toISOString();
            saveNotesData(all);
            return { success: true };
        }
        return { success: false, error: 'Note not found' };
    });
    ipcMain.handle('export-note-pdf', async (_event, payload = {}) => {
        let pdfWindow = null;
        let tempHtmlPath = '';
        try {
            const noteTitle = String(payload.title || 'Untitled Note');
            const bodyHtml = String(payload.html || '');
            const escapeHtml = (input) => String(input)
                .replace(/&/g, '&amp;')
                .replace(/</g, '&lt;')
                .replace(/>/g, '&gt;')
                .replace(/"/g, '&quot;')
                .replace(/'/g, '&#39;');
            const safeTitle = escapeHtml(noteTitle);
            const fullHtml = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <style>
    @page { size: A4; margin: 18mm; }
    html, body { background: #fff; color: #111; font-family: Arial, sans-serif; font-size: 14px; line-height: 1.6; }
    h1 { margin: 0 0 16px; padding-bottom: 10px; border-bottom: 2px solid #e5e7eb; font-size: 24px; line-height: 1.3; }
    .ProseMirror h2 { font-size: 20px; margin: 18px 0 10px; }
    .ProseMirror h3 { font-size: 17px; margin: 14px 0 8px; }
    .ProseMirror p { margin: 8px 0; }
    .ProseMirror ul, .ProseMirror ol { margin: 8px 0; padding-left: 24px; }
    .ProseMirror a { color: #0000ee; text-decoration: underline; }
    * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  </style>
</head>
<body>
  <h1>${safeTitle}</h1>
  <div class="ProseMirror">${bodyHtml}</div>
</body>
</html>`;

            pdfWindow = new BrowserWindow({
                show: false,
                width: 900,
                height: 1200,
                webPreferences: {
                    sandbox: true,
                    contextIsolation: true,
                },
            });
            tempHtmlPath = path.join(app.getPath('temp'), `smm_note_export_${Date.now()}_${Math.random().toString(36).slice(2, 8)}.html`);
            fs.writeFileSync(tempHtmlPath, fullHtml, 'utf8');
            await pdfWindow.loadFile(tempHtmlPath);
            // Ensure all inline/base64 images are fully decoded before PDF render.
            try {
                await pdfWindow.webContents.executeJavaScript(`
                    (async () => {
                        const images = Array.from(document.images || []);
                        await Promise.all(images.map((img) => {
                            if (img.complete && img.naturalWidth > 0) return Promise.resolve();
                            return new Promise((resolve) => {
                                const done = () => resolve();
                                img.addEventListener('load', done, { once: true });
                                img.addEventListener('error', done, { once: true });
                                setTimeout(done, 2500);
                            });
                        }));
                        return true;
                    })();
                `);
            } catch (_) { }

            const pdfBuffer = await pdfWindow.webContents.printToPDF({
                printBackground: true,
                preferCSSPageSize: true,
                margins: { top: 0, bottom: 0, left: 0, right: 0 },
            });

            const suggestedName = `${noteTitle.replace(/[\\/:*?"<>|]/g, '_') || 'Untitled Note'}.pdf`;
            const { canceled, filePath } = await dialog.showSaveDialog(mainWindow, {
                title: 'Save Note as PDF',
                defaultPath: path.join(app.getPath('documents'), suggestedName),
                filters: [{ name: 'PDF Files', extensions: ['pdf'] }],
            });
            if (canceled || !filePath) return { success: false, canceled: true };

            const pdfDownloadId = `pdf-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
            const initialRecord = {
                id: pdfDownloadId,
                brand: 'Notes',
                brandId: payload.brandId || null,
                platform: 'Print',
                filename: path.basename(filePath),
                url: 'Note Export',
                quality: 'PDF',
                fileType: 'pdf',
                path: path.dirname(filePath),
                filePath,
                progress: 5,
                status: 'downloading',
                speed: null,
                eta: 'Preparing PDF...',
                date: new Date().toISOString(),
            };
            addDownloadRecord(initialRecord);
            sendToMainWindow('download-start', initialRecord);

            fs.writeFileSync(filePath, pdfBuffer);

            const sizeMb = `${(pdfBuffer.length / (1024 * 1024)).toFixed(1)} MB`;
            updateDownloadRecord(pdfDownloadId, {
                status: 'completed',
                progress: 100,
                fileSize: sizeMb,
                eta: null,
                speed: null,
                filePath,
                path: path.dirname(filePath),
                filename: path.basename(filePath),
            });
            sendToMainWindow('download-complete', {
                id: pdfDownloadId,
                path: path.dirname(filePath),
                filePath,
                filename: path.basename(filePath),
            });

            return { success: true, path: filePath };
        } catch (e) {
            console.error('[Notes] PDF export failed:', e);
            return { success: false, error: e.message || 'PDF export failed' };
        } finally {
            try {
                if (pdfWindow && !pdfWindow.isDestroyed()) pdfWindow.destroy();
            } catch (_) { }
            try {
                if (tempHtmlPath && fs.existsSync(tempHtmlPath)) fs.unlinkSync(tempHtmlPath);
            } catch (_) { }
        }
    });
    console.log('[Main] Notes IPC Handlers registered.');
    // ─── CONTENT JOURNAL ───
    // Path already defined in top-level constants
    // Ensure DB exists on startup
    try {
        if (!fs.existsSync(JOURNAL_DB_PATH)) {
            fs.writeFileSync(JOURNAL_DB_PATH, JSON.stringify([]));
            console.log('[Main] Created content_journal.json');
        }
    } catch (e) {
        console.error('[Main] Failed to create journal DB:', e);
    }
    // 1. Save Audit Note
    ipcMain.handle('save-audit-log', async (event, logEntry) => {
        try {
            let journal = [];
            if (fs.existsSync(JOURNAL_DB_PATH)) {
                const raw = fs.readFileSync(JOURNAL_DB_PATH, 'utf8');
                journal = JSON.parse(raw);
            }
            // Add new entry to top
            const newEntry = {
                ...logEntry,
                id: Date.now(),
                date: new Date().toISOString()
            };
            journal.unshift(newEntry);
            fs.writeFileSync(JOURNAL_DB_PATH, JSON.stringify(journal, null, 2));
            console.log('[Main] Audit log saved:', newEntry.verdict);
            return { success: true, entry: newEntry };
        } catch (e) {
            console.error('[Main] Failed to save audit log:', e);
            return { success: false, error: e.message };
        }
    });
    // 2. Get Past Audits
    ipcMain.handle('get-audit-logs', async () => {
        try {
            if (!fs.existsSync(JOURNAL_DB_PATH)) return [];
            const raw = fs.readFileSync(JOURNAL_DB_PATH, 'utf8');
            return JSON.parse(raw);
        } catch (e) {
            console.error('[Main] Failed to get audit logs:', e);
            return [];
        }
    });
    // 3. Delete Audit Log
    ipcMain.handle('delete-audit-log', async (event, logId) => {
        try {
            if (!fs.existsSync(JOURNAL_DB_PATH)) return { success: false };
            const raw = fs.readFileSync(JOURNAL_DB_PATH, 'utf8');
            let journal = JSON.parse(raw);
            journal = journal.filter(log => log.id !== logId);
            fs.writeFileSync(JOURNAL_DB_PATH, JSON.stringify(journal, null, 2));
            return { success: true };
        } catch (e) {
            return { success: false, error: e.message };
        }
    });
    console.log('[Main] Content Journal System loaded.');
    // 🟢 CUSTOM RIGHT-CLICK CONTEXT MENU FOR ALL WEBVIEWS
    app.on('web-contents-created', (event, contents) => {
        applyStealthHeadersForSession(contents.session);
        contents.on('context-menu', (e, params) => {
            const menuItems = [];
            const printableUrl = params.pageURL || contents.getURL?.() || '';
            const sanitizeFileName = (name) => String(name || 'page')
                .replace(/[\\/:*?"<>|]/g, '_')
                .replace(/\s+/g, ' ')
                .trim()
                .slice(0, 120) || 'page';
            const warmupDynamicPageForPdf = async () => {
                try {
                    await contents.executeJavaScript(`
                        (async () => {
                            try {
                                const sleep = (ms) => new Promise(r => setTimeout(r, ms));
                                const root = document.scrollingElement || document.documentElement || document.body;
                                if (!root) return true;
                                const maxSteps = 10;
                                for (let i = 0; i < maxSteps; i++) {
                                    const before = root.scrollTop;
                                    root.scrollTop = Math.min(root.scrollHeight, before + Math.max(window.innerHeight * 0.9, 500));
                                    await sleep(140);
                                    if (Math.abs(root.scrollTop - before) < 8) break;
                                }
                                root.scrollTop = 0;
                                await sleep(60);
                            } catch (_) {}
                            return true;
                        })();
                    `, true);
                } catch (_) { }
            };
            // Determine which brand this webview belongs to via session partition
            let sourceBrandId = null;
              try {
                  const sp = contents.session?.getStoragePath?.() || '';
                  const match = sp.match(/brand-\d+/);
                  if (match) {
                      sourceBrandId = match[0];
                  }
              } catch (_) { }
            // === LINK OPTIONS ===
            if (params.linkURL) {
                menuItems.push({
                    label: '\u{1F517}  Open Link in New Tab',
                    click: () => {
                        if (mainWindow && !mainWindow.isDestroyed()) {
                            console.log('[ContextMenu] Sending open-tab IPC:', { url: params.linkURL, brandId: sourceBrandId });
                            sendToMainWindow('context-menu-open-tab', { url: params.linkURL, brandId: sourceBrandId });
                        }
                    }
                });
                menuItems.push({
                    label: '\u{1F4CB}  Copy Link Address',
                    click: () => clipboard.writeText(params.linkURL)
                });
                menuItems.push({ type: 'separator' });
            }
            // === IMAGE OPTIONS ===
            if (params.mediaType === 'image') {
                menuItems.push({
                    label: '\u{1F4BE}  Save Image As...',
                    click: () => {
                        if (contents && !contents.isDestroyed()) {
                            contents.downloadURL(params.srcURL);
                        }
                    }
                });
                menuItems.push({
                    label: '\u{1F4CB}  Copy Image',
                    click: () => {
                        contents.copyImageAt(params.x, params.y);
                    }
                });
                menuItems.push({
                    label: '\u{1F517}  Copy Image Address',
                    click: () => clipboard.writeText(params.srcURL)
                });
                menuItems.push({
                    label: '\u{1F5BC}\uFE0F  Open Image in New Tab',
                    click: () => {
                        if (mainWindow && !mainWindow.isDestroyed()) {
                            sendToMainWindow('context-menu-open-tab', { url: params.srcURL, brandId: sourceBrandId });
                        }
                    }
                });
                menuItems.push({ type: 'separator' });
            }
            // === VIDEO OPTIONS ===
            if (params.mediaType === 'video') {
                menuItems.push({
                    label: '\u{1F4BE}  Save Video As...',
                    click: () => {
                        if (contents && !contents.isDestroyed()) {
                            contents.downloadURL(params.srcURL);
                        }
                    }
                });
                menuItems.push({
                    label: '\u{1F517}  Copy Video Address',
                    click: () => clipboard.writeText(params.srcURL)
                });
                menuItems.push({ type: 'separator' });
            }
            // === TEXT SELECTION OPTIONS ===
            if (params.selectionText) {
                menuItems.push({
                    label: '\u{1F4CB}  Copy',
                    role: 'copy'
                });
                menuItems.push({
                    label: '\u{1F50D}  Search Google',
                    click: () => {
                        const searchUrl = `https://www.google.com/search?q=${encodeURIComponent(params.selectionText)}`;
                        if (mainWindow && !mainWindow.isDestroyed()) {
                            sendToMainWindow('context-menu-open-tab', { url: searchUrl, brandId: sourceBrandId });
                        }
                    }
                });
                menuItems.push({ type: 'separator' });
            }
            // === EDITABLE FIELD OPTIONS ===
            if (params.isEditable) {
                menuItems.push({ label: '\u2702\uFE0F  Cut', role: 'cut' });
                menuItems.push({ label: '\u{1F4CB}  Copy', role: 'copy' });
                menuItems.push({ label: '\u{1F4CC}  Paste', role: 'paste' });
                menuItems.push({ label: '\u{1F170}\uFE0F  Select All', role: 'selectAll' });
                menuItems.push({ type: 'separator' });
            }
            // === NAVIGATION (only if no specific target) ===
            if (!params.linkURL && !params.srcURL && !params.selectionText && !params.isEditable) {
                menuItems.push({
                    label: '\u2B05\uFE0F  Back',
                    enabled: contents.canGoBack(),
                    click: () => contents.goBack()
                });
                menuItems.push({
                    label: '\u27A1\uFE0F  Forward',
                    enabled: contents.canGoForward(),
                    click: () => contents.goForward()
                });
                menuItems.push({
                    label: '\u{1F504}  Reload',
                    click: () => contents.reload()
                });
                menuItems.push({ type: 'separator' });
                menuItems.push({
                    label: '\u{1F4BE}  Save Page As...',
                    accelerator: 'CmdOrCtrl+S',
                    click: () => contents.downloadURL(params.pageURL)
                });
                menuItems.push({ type: 'separator' });
            }
            // === ALWAYS SHOW ===
            menuItems.push({ type: 'separator' });
            menuItems.push({
                label: '\u{1F4C4}  Save as PDF...',
                click: async () => {
                    let pdfDownloadId = null;
                    try {
                        await warmupDynamicPageForPdf();
                        const title = sanitizeFileName(contents.getTitle?.() || 'Web Page');
                        const { canceled, filePath } = await dialog.showSaveDialog(mainWindow, {
                            title: 'Save Page as PDF',
                            defaultPath: path.join(app.getPath('downloads'), `${title}.pdf`),
                            filters: [{ name: 'PDF Files', extensions: ['pdf'] }]
                        });
                        if (canceled || !filePath) return;
                        const historyBrandName = (() => {
                            try {
                                if (!sourceBrandId || !fs.existsSync(DATA_FILE)) return 'Native Browser';
                                const db = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
                                const found = (db?.brands || []).find(b => b.id === sourceBrandId);
                                return found?.name || 'Native Browser';
                            } catch (_) {
                                return 'Native Browser';
                            }
                        })();
                        pdfDownloadId = `pdf-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
                        const initialRecord = {
                            id: pdfDownloadId,
                            brand: historyBrandName,
                            brandId: sourceBrandId || null,
                            platform: 'Print',
                            filename: path.basename(filePath),
                            url: printableUrl || contents.getURL?.() || '',
                            quality: 'PDF',
                            fileType: 'pdf',
                            path: path.dirname(filePath),
                            filePath,
                            progress: 5,
                            status: 'downloading',
                            speed: null,
                            eta: 'Preparing PDF...',
                            date: new Date().toISOString(),
                        };
                        addDownloadRecord(initialRecord);
                        sendToMainWindow('download-start', initialRecord);
                        const pdfBuffer = await contents.printToPDF({
                            printBackground: true,
                            preferCSSPageSize: true,
                            landscape: false,
                            margins: { top: 0, bottom: 0, left: 0, right: 0 },
                        });
                        fs.writeFileSync(filePath, pdfBuffer);
                        const sizeMb = `${(pdfBuffer.length / (1024 * 1024)).toFixed(1)} MB`;
                        updateDownloadRecord(pdfDownloadId, {
                            status: 'completed',
                            progress: 100,
                            fileSize: sizeMb,
                            eta: null,
                            speed: null,
                            filePath,
                            path: path.dirname(filePath),
                            filename: path.basename(filePath),
                        });
                        sendToMainWindow('download-complete', {
                            id: pdfDownloadId,
                            path: path.dirname(filePath),
                            filePath,
                            filename: path.basename(filePath),
                        });
                    } catch (err) {
                        if (pdfDownloadId) {
                            updateDownloadRecord(pdfDownloadId, { status: 'failed', progress: 0, eta: 'Failed' });
                            sendToMainWindow('download-error', { id: pdfDownloadId, error: err?.message || 'Print to PDF Failed' });
                        }
                        try {
                            dialog.showErrorBox('Print to PDF Failed', err?.message || 'Unable to generate PDF for this page.');
                        } catch (_) { }
                    }
                }
            });
            if (printableUrl) {
                menuItems.push({
                    label: '\u{1F517}  Copy Page URL',
                    click: () => clipboard.writeText(printableUrl)
                });
            }
            menuItems.push({ type: 'separator' });
            menuItems.push({
                label: '\u{1F50E}  Inspect Element',
                click: () => {
                    contents.inspectElement(params.x, params.y);
                }
            });
            if (menuItems.length > 0) {
                const menu = Menu.buildFromTemplate(menuItems);
                menu.popup();
            }
        });
    contents.on('will-navigate', (event, url) => {
            console.log(`[Main] will-navigate: ${url}`);
        });
        contents.on('will-frame-navigate', (event) => {
            console.log(`[Main] will-frame-navigate: url=${event.url}, isMainFrame=${event.isMainFrame}`);
        });
        contents.on('render-process-gone', (_evt, details) => {
            try {
                const type = contents.getType?.() || 'unknown';
                const url = contents.getURL?.() || '';
                console.warn(`[Main] render-process-gone type=${type} reason=${details?.reason || 'unknown'} exitCode=${details?.exitCode ?? 'n/a'} url=${url}`);
            } catch (_) { }
        });
        // Only allow popups for login/auth pages. Everything else opens as new tab.
        contents.setWindowOpenHandler((details) => {
            console.log(`[Main] setWindowOpenHandler trigger: disposition=${details.disposition}, url=${details.url}, frame=${details.frameName}`);
            const { url, disposition, features } = details;
            const currentSourceUrl = contents.getURL?.() || '';
            const normalizedUrl = String(url || '').trim().toLowerCase();
            
            const hasPopupFeatures = features && (features.includes('popup') || features.includes('width=') || features.includes('height='));
            const isExplicitPopup = disposition === 'new-window' || hasPopupFeatures;
            const isAboutBlank = normalizedUrl === 'about:blank';
            
            // Allow native creation for true auth OR about:blank. 
            // We MUST allow about:blank to prevent the parent tab from being hijacked by fallback JS.
            // We will intercept its actual destination in did-create-window.
            // NEW: Also allow if the website explicitly requested sized popup features (fixes Firebase Auth)
            const isAuthPopup = isLikelyLoginUrl(url, currentSourceUrl) || (isExplicitPopup && isAboutBlank) || hasPopupFeatures;
            
            if (!isAuthPopup) {
                const isGhostPopupTarget =
                    !normalizedUrl ||
                    normalizedUrl.startsWith('javascript:') ||
                    normalizedUrl.startsWith('data:');
                if (isGhostPopupTarget) {
                    return { action: 'deny' };
                }
                let sourceBrandId = null;
              try {
                  const sp = contents.session?.getStoragePath?.() || '';
                  const match = sp.match(/brand-\d+/);
                  if (match) {
                      sourceBrandId = match[0];
                  }
              } catch (_) { }
                sendToMainWindow('context-menu-open-tab', { url, brandId: sourceBrandId });
                return { action: 'deny' };
            }
            
            // Auth/login popup (or about:blank staging popup) - allow with same session
            const sourceSession = contents.session;
            const sourcePartition = sourceSession?.partition;
            const webPreferences = {
                nodeIntegration: false,
                contextIsolation: true,
                backgroundThrottling: false,
            };
            if (sourceSession) {
                webPreferences.session = sourceSession;
            } else if (sourcePartition) {
                webPreferences.partition = sourcePartition;
            }
            return {
                action: 'allow', overrideBrowserWindowOptions: {
                    autoHideMenuBar: true,
                    width: 460,
                    height: 860,
                    minWidth: 420,
                    minHeight: 700,
                    title: 'Loading...',
                    center: true,
                    show: false, // Keep it hidden until we know where it's going!
                    backgroundColor: '#0F0F12',
                    webPreferences,
                }
            };
        });
        contents.on('did-create-window', (childWindow, details) => {
            const sourceUrl = contents.getURL();
            let hasRoutedInitialNavigation = false;

            // Immediately attach a listener to catch the FIRST navigation (which resolves about:blank)
            childWindow.webContents.on('will-navigate', (e, navUrl) => {
                if (hasRoutedInitialNavigation) return;
                hasRoutedInitialNavigation = true;

                if (isLikelyLoginUrl(navUrl, sourceUrl)) {
                    // It's a real login popup! Show it safely.
                    childWindow.show();
                    childWindow.focus();
                } else {
                    // It was an about:blank popup that navigated to a non-login page! 
                    e.preventDefault(); // Stop the native popup from loading it
                    
                    let sourceBrandId = null;
              try {
                  const sp = contents.session?.getStoragePath?.() || '';
                  const match = sp.match(/brand-\d+/);
                  if (match) {
                      sourceBrandId = match[0];
                  }
              } catch (_) { }
                    
                    // Route to React as a new tab
                    sendToMainWindow('context-menu-open-tab', { url: navUrl, brandId: sourceBrandId });
                    
                    // Destroy this hidden popup
                    setTimeout(() => { if (!childWindow.isDestroyed()) childWindow.destroy(); }, 50);
                }
            });

            // Also handle if it's already a known URL and not about:blank
            const authPopup = isLikelyLoginUrl(details?.url || '', sourceUrl);
            if (authPopup && details?.url !== 'about:blank') {
                hasRoutedInitialNavigation = true;
                childWindow.once('ready-to-show', () => {
                    if (!childWindow.isDestroyed()) {
                        childWindow.show();
                        childWindow.focus();
                    }
                });
            }

            // Native popup windows should handle their own lifecycle (window.close())
            // Removed custom aggressive OAuth URL scanning that forced closures.
            childWindow.on('closed', () => { });
        });
        // Track URL history for each webview navigation.
        if (contents.getType() === 'webview') {
            const logNavigation = (event, targetUrl) => {
                recordUrlHistoryFromWebContents(contents, targetUrl, contents.getTitle?.() || targetUrl);
            };
            contents.on('did-navigate', logNavigation);
            contents.on('did-navigate-in-page', logNavigation);
        }
    });
    app.on('session-created', (session) => {
        applyStealthHeadersForSession(session);
        try {
            const sp = session.getStoragePath ? session.getStoragePath() : '';
            if (sp) {
                const fs = require('fs');
                const DATA_FILE = require('path').join(require('electron').app.getPath('userData'), 'smm-user-data.json');
                if (fs.existsSync(DATA_FILE)) {
                    const db = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
                    if (db.brands && db.brands.length > 0) {
                        const sortedBrands = [...db.brands].sort((a, b) => b.id.length - a.id.length);
                        const found = sortedBrands.find(b => sp.includes(b.id));
                        if (found && found.proxy) {
                            session.setProxy({ proxyRules: found.proxy }).then(() => {
                                console.log(`[Main] Applied Proxy ${found.proxy} to session ${found.name}`);
                            });
                        }
                    }
                }
            }
        } catch(e) { console.error('Failed to apply proxy on session creation', e); }
        session.on('will-download', (event, item, webContents) => {
            const url = item.getURL();
            const originalName = item.getFilename();
            // 🟢 Determine Brand and Platform dynamically
            let discoveredBrandName = 'Native Browser';
            let discoveredBrandId = null;
            let platformName = 'Web';
            try {
                const pageUrl = webContents.getURL() || url;
                if (pageUrl.includes('youtube.com')) platformName = 'YouTube';
                else if (pageUrl.includes('instagram.com')) platformName = 'Instagram';
                else if (pageUrl.includes('pinterest.')) platformName = 'Pinterest';
                else if (pageUrl.includes('tiktok.com')) platformName = 'TikTok';
                else if (pageUrl.includes('facebook.com')) platformName = 'Facebook';
                else if (pageUrl.includes('x.com') || pageUrl.includes('twitter.com')) platformName = 'X (Twitter)';
                else if (pageUrl.includes('linkedin.com')) platformName = 'LinkedIn';
                const sp = session.getStoragePath ? session.getStoragePath() : '';
                const partitionStr = sp || '';
                console.log('[Download] Session storage path:', partitionStr);
                // Load the real data file
                if (fs.existsSync(DATA_FILE)) {
                    const db = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
                    if (db.brands && db.brands.length > 0) {
                        // Sort by ID length DESCENDING so longer IDs match first
                        // This prevents "brand-1" from falsely matching "brand-1772705228327"
                        const sortedBrands = [...db.brands].sort((a, b) => b.id.length - a.id.length);
                        let found = sortedBrands.find(b => partitionStr.includes(b.id));
                        if (!found) {
                            const normalizedPath = partitionStr.replace(/\\/g, '/').toLowerCase();
                            found = sortedBrands.find(b => normalizedPath.includes(b.id.toLowerCase()));
                        }
                        if (found) {
                            discoveredBrandId = found.id;
                            discoveredBrandName = found.name;
                            console.log('[Download] Matched brand:', found.name);
                        } else {
                            console.log('[Download] No brand matched from session path');
                        }
                    }
                }
            } catch (e) { console.log('[Download] Brand discovery error:', e.message); }
            // Setup default properties for the dialog
            const baseDir = app.getPath('downloads');
            const dateStr = new Date().toISOString().split('T')[0];
            // Use last-used download dir for this brand if available
            const storedDir = lastDownloadDirPerBrand.get(discoveredBrandId || discoveredBrandName);
            const defaultBrandFolder = storedDir || require('path').join(baseDir, discoveredBrandName === 'Native Browser' ? 'General' : discoveredBrandName, dateStr);
            if (!require('fs').existsSync(defaultBrandFolder)) {
                require('fs').mkdirSync(defaultBrandFolder, { recursive: true });
            }
            // Figure out base name
            let safeName = 'download';
            try { safeName = item.getFilename() || 'download'; } catch(e){}
            if (safeName.startsWith('blob:') || !safeName.includes('.')) {
                const mime = item.getMimeType();
                let ext = 'tmp';
                if (mime.includes('image/jpeg')) ext = 'jpg';
                else if (mime.includes('image/png')) ext = 'png';
                else if (mime.includes('video/mp4')) ext = 'mp4';
                else if (mime.includes('video/webm')) ext = 'webm';
                else if (mime.includes('image/webp')) ext = 'webp';
                safeName = `media_${Date.now()}.${ext}`;
            }
            const defaultPath = require('path').join(defaultBrandFolder, safeName);
            // Use Electron's native dialog but fix the ugly blob:https title
            item.setSaveDialogOptions({
                title: 'Save Download',
                defaultPath: defaultPath
            });
            const downloadId = require('crypto').randomUUID();
            let isDownloadTracked = false;
            let lastReceivedBytes = 0;
            let lastTickAt = Date.now();
            const formatEta = (sec) => {
                if (!Number.isFinite(sec) || sec < 0) return 'Calculating...';
                const s = Math.max(0, Math.round(sec));
                const h = Math.floor(s / 3600);
                const m = Math.floor((s % 3600) / 60);
                const r = s % 60;
                if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
                return `${m}:${String(r).padStart(2, '0')}`;
            };
            const handleDownloadStarted = (currentPath) => {
                if (isDownloadTracked) return;
                isDownloadTracked = true;
                const finalFilename = require('path').basename(currentPath);
                const finalFolder = require('path').dirname(currentPath);
                const initialRecord = {
                    id: downloadId,
                    filename: finalFilename,
                    brand: discoveredBrandName,
                    brandId: discoveredBrandId,
                    platform: platformName,
                    quality: 'Direct File',
                    fileSize: '...',
                    status: 'downloading',
                    progress: 0,
                    speed: '0 MiB/s',
                    eta: 'Downloading...',
                    timestamp: new Date().toISOString(),
                    url: url,
                    path: finalFolder,
                    filePath: currentPath
                };
                addDownloadRecord(initialRecord);
                activeDownloadControllers.set(downloadId, {
                    type: 'native',
                    canPause: true,
                    isPaused: false,
                    pauseToggle: () => {
                        try {
                            if (item.isPaused()) {
                                item.resume();
                                activeDownloadControllers.set(downloadId, { ...activeDownloadControllers.get(downloadId), isPaused: false });
                                updateDownloadRecord(downloadId, { status: 'downloading' });
                                if (mainWindow && !mainWindow.isDestroyed()) sendToMainWindow('download-progress', { id: downloadId, status: 'downloading' });
                                return { success: true, paused: false };
                            }
                            item.pause();
                            activeDownloadControllers.set(downloadId, { ...activeDownloadControllers.get(downloadId), isPaused: true });
                            updateDownloadRecord(downloadId, { status: 'paused' });
                            if (mainWindow && !mainWindow.isDestroyed()) sendToMainWindow('download-progress', { id: downloadId, status: 'paused' });
                            return { success: true, paused: true };
                        } catch (e) {
                            return { success: false, error: e.message || 'Failed to toggle pause' };
                        }
                    },
                    cancel: () => {
                        try {
                            item.cancel();
                            updateDownloadRecord(downloadId, { status: 'canceled', eta: 'Canceled' });
                            if (mainWindow && !mainWindow.isDestroyed()) sendToMainWindow('download-error', { id: downloadId, error: 'Canceled by user', status: 'canceled' });
                            return { success: true };
                        } catch (e) {
                            return { success: false, error: e.message || 'Failed to cancel' };
                        }
                    }
                });
                if (mainWindow && !mainWindow.isDestroyed()) {
                    sendToMainWindow('download-start', initialRecord);
                }
            };
            // Track Progress
            item.on('updated', (event, state) => {
                if (state === 'interrupted') {
                    if (!isDownloadTracked) handleDownloadStarted(item.getSavePath() || defaultPath);
                    updateDownloadRecord(downloadId, { status: 'failed' });
                    if (mainWindow && !mainWindow.isDestroyed()) sendToMainWindow('download-error', { id: downloadId, error: 'Download Interrupted' });
                } else if (state === 'progressing') {
                    if (item.isPaused()) return; // Dialog still open, wait
                    const savePath = item.getSavePath();
                    if (!savePath) return; // User hasn't confirmed save dialog yet
                    const currentPath = savePath;
                    // Fire animation + record as soon as we have a confirmed save path
                    if (!isDownloadTracked) {
                        handleDownloadStarted(currentPath);
                    }
                    const received = item.getReceivedBytes();
                    const total = item.getTotalBytes();
                    let percentage = 0;
                    if (total > 0) percentage = Math.round((received / total) * 100);
                    const currentFilename = require('path').basename(currentPath);
                    const now = Date.now();
                    const dt = Math.max(0.001, (now - lastTickAt) / 1000);
                    const delta = Math.max(0, received - lastReceivedBytes);
                    const speedBps = delta / dt;
                    lastReceivedBytes = received;
                    lastTickAt = now;
                    const speedText = speedBps > 0 ? `${(speedBps / (1024 * 1024)).toFixed(2)} MiB/s` : '0 MiB/s';
                    const remainingBytes = Math.max(0, total - received);
                    const etaText = (total > 0 && speedBps > 0) ? formatEta(remainingBytes / speedBps) : 'Calculating...';
                    const sizeText = total > 0
                        ? `${(received / (1024 * 1024)).toFixed(2)} / ${(total / (1024 * 1024)).toFixed(2)} MB`
                        : `${(received / (1024 * 1024)).toFixed(2)} MB`;
                    updateDownloadRecord(downloadId, {
                        progress: percentage,
                        fileSize: sizeText,
                        speed: speedText,
                        eta: etaText,
                        filename: currentFilename,
                        filePath: currentPath
                    });
                    if (mainWindow && !mainWindow.isDestroyed()) {
                        sendToMainWindow('download-progress', {
                            id: downloadId,
                            progress: percentage,
                            fileSize: sizeText,
                            speed: speedText,
                            eta: etaText,
                            filename: currentFilename
                        });
                    }
                }
            });
            // Completion status
            item.once('done', (event, state) => {
                const finalPath = item.getSavePath() || defaultPath;
                const finalFolder = require('path').dirname(finalPath);
                const finalFilename = require('path').basename(finalPath);
                if (state === 'completed') {
                    if (!isDownloadTracked) handleDownloadStarted(finalPath);
                    updateDownloadRecord(downloadId, { status: 'completed', progress: 100, filePath: finalPath, filename: finalFilename });
                    activeDownloadControllers.delete(downloadId);
                    if (mainWindow && !mainWindow.isDestroyed()) {
                        sendToMainWindow('download-complete', { id: downloadId, path: finalFolder, filePath: finalPath, filename: finalFilename });
                        // Remember this download dir for the brand
                        lastDownloadDirPerBrand.set(discoveredBrandId || discoveredBrandName, finalFolder);
                    }
                } else {
                    activeDownloadControllers.delete(downloadId);
                    if (state !== 'cancelled' && !isDownloadTracked) handleDownloadStarted(finalPath);
                    if (state !== 'cancelled') {
                        updateDownloadRecord(downloadId, { status: 'failed' });
                        if (mainWindow && !mainWindow.isDestroyed()) {
                            sendToMainWindow('download-error', { id: downloadId, error: `Failed: ${state}` });
                        }
                    }
                }
            });
        });
    });
    app.on('activate', () => {
        if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
    app.on('window-all-closed', () => {
        if (process.platform !== 'darwin') app.quit();
    });
    // --- IPC Handlers ---
    ipcMain.handle('ondragstart', async (event, filePath) => {
        const { nativeImage, app } = require('electron');
        let dragIcon;
        try {
            // Fetch the REAL OS file icon for the dragged file (e.g. mp4, jpg icon)
            dragIcon = await app.getFileIcon(filePath, { size: 'normal' });
        } catch (e) {
            dragIcon = nativeImage.createEmpty();
        }
        event.sender.startDrag({
            file: filePath,
            icon: dragIcon
        });
    });
    let pendingUploadPath = null;
    // 1. Listen for the upload trigger from the UI
    // 1. Listen for the upload trigger from the UI
    ipcMain.handle('arm-blast-upload', (event, { brandId, filePath }) => {
        console.log(`[Main] ⚡ Arming Interceptor for Brand: ${brandId}, File: ${filePath}`);
        // Strategy: Find ALL webview sessions and arm them.
        // This bypasses any partition naming confusion.
        const { webContents } = require('electron');
        const allWebContents = webContents.getAllWebContents();
        const webviewContents = allWebContents.filter(wc => wc.getType() === 'webview');
        let armedCount = 0;
        webviewContents.forEach(wc => {
            try {
                if (!wc.session) return;
                // Arm this session
                wc.session.setFileChooserHandler((event, parent, options, callback) => {
                    console.log(`[Main] 🎯 INTERCEPTED File Dialog on Session!`);
                    console.log(`[Main] Injecting: ${filePath}`);
                    // 1. Fulfill
                    callback([filePath]);
                    // 2. Disarm ALL sessions immediately to prevent side effects
                    webviewContents.forEach(innerWc => {
                        try {
                            if (innerWc.session) innerWc.session.setFileChooserHandler(null);
                        } catch (e) { }
                    });
                    console.log(`[Main] 🛡️ All interceptors disarmed.`);
                });
                armedCount++;
            } catch (e) {
                console.error("Failed to arm webview session:", e);
            }
        });
        console.log(`[Main] ✅ Armed ${armedCount} webview sessions.`);
        // Safety: Auto-disarm after 30 seconds
        setTimeout(() => {
            webviewContents.forEach(wc => {
                try {
                    if (wc.session) wc.session.setFileChooserHandler(null);
                } catch (e) { }
            });
        }, 30000);
        return { success: true, armed: armedCount };
    });
    // Ghost Drop Handler: Read file from disk and return buffer data for renderer
    ipcMain.handle('get-ghost-file', async (event, filePath) => {
        console.log(`[Main] 👻 Preparing Ghost Drop for: ${filePath}`);
        const fs = require('fs');
        const crypto = require('crypto');
        const path = require('path');
        try {
            if (!fs.existsSync(filePath)) {
                throw new Error(`File not found: ${filePath}`);
            }
            const buffer = fs.readFileSync(filePath);
            const fileName = path.basename(filePath);
            // Basic MIME type inference
            const ext = path.extname(fileName).toLowerCase();
            let mimeType = 'video/mp4'; // Default to video since we deal with videos primarily
            if (ext === '.jpg' || ext === '.jpeg') mimeType = 'image/jpeg';
            if (ext === '.png') mimeType = 'image/png';
            if (ext === '.mov') mimeType = 'video/quicktime';
            return {
                success: true,
                buffer: buffer, // Electron handles Buffer serialization effectively
                fileName: fileName,
                mimeType: mimeType
            };
        } catch (e) {
            console.error("Ghost Drop Read Failed:", e);
            return { success: false, error: e.message };
        }
    });
    // 2. Global Webview Session Handler - REMOVED
    // We now rely on explicit arming via 'arm-blast-upload'
    // 3. CDP Injection Handler (Robust alternative to Interceptor)
    ipcMain.handle('inject-file-cdp', async (event, { filePath }) => {
        console.log(`[Main] 💉 Injecting File via CDP: ${filePath}`);
        // 1. Get the WebContents of the sender (The active Webview)
        // IMPORTANT: When called from preload context of a webview, event.sender IS the webview's webcontents.
        // However, if called from the Container (Renderer), event.sender is the Container.
        // Assuming this call comes from the Container (BrandWorkspace), we need to find the correct Webview again OR pass the ID.
        // BUT, the User-Request logic suggests simpler flow:
        // "1. Get the WebContents of the sender (The active Webview)" 
        // This implies the call is made FROM the webview?
        // Actually, in our architecture, BrandWorkspace (Container) calls it. 
        // So 'event.sender' is the Container. We CANNOT use event.sender directly if called from Container.
        // We MUST find the target webview.
        //
        // Let's stick to the heuristic or improve it.
        // Or, better: The user instruction says "1. Get the WebContents of the sender".
        // This strongly implies we should call this function FROM INSIDE the webview preload.
        // But our current architecture calls it from 'window.electronAPI' in React.
        //
        // Let's IMPROVE the Search to be foolproof for the active interaction:
        const { webContents } = require('electron');
        const allWC = webContents.getAllWebContents();
        // Find the webview that has focus or is likely the target. 
        // Since we are blasting, let's target ALL social webviews again? No, CDP attach is exclusive.
        // We target the one matching the current BrandWorkspace tab?
        // Let's look for one that has 'instagram', 'facebook', or 'youtube' in URL and is NOT the container.
        const targetWC = allWC.find(wc => wc.getType() === 'webview' && !wc.isDestroyed() &&
            (wc.getURL().includes('instagram.com') || wc.getURL().includes('facebook.com') || wc.getURL().includes('youtube.com'))
        );
        if (!targetWC) {
            console.error("[Main] ❌ Target Webview not found for CDP.");
            return { success: false, error: "Webview not found" };
        }
        try {
            // 2. Attach Debugger (Access to Chrome Engine)
            if (!targetWC.debugger.isAttached()) {
                targetWC.debugger.attach('1.3');
            }
            // 3. Find the Root of the DOM
            const { root } = await targetWC.debugger.sendCommand('DOM.getDocument');
            // 4. Find the <input type="file"> node
            // Instagram/FB/YT always have this, even if hidden.
            const { nodeId } = await targetWC.debugger.sendCommand('DOM.querySelector', {
                nodeId: root.nodeId,
                selector: 'input[type="file"]'
            });
            if (!nodeId) {
                targetWC.debugger.detach();
                throw new Error("File Input node not found on page.");
            }
            // 5. THE MAGIC: Force-Set the File
            await targetWC.debugger.sendCommand('DOM.setFileInputFiles', {
                files: [filePath], // Absolute path from Gallery
                nodeId: nodeId
            });
            console.log("[Main] ✅ CDP Injection Successful!");
            // 6. Detach (Cleanup)
            targetWC.debugger.detach();
            return { success: true };
        } catch (err) {
            console.error("[Main] ❌ CDP Injection Failed:", err);
            try { if (targetWC.debugger.isAttached()) targetWC.debugger.detach(); } catch (e) { }
            return { success: false, error: err.message };
        }
    });
    // Helper to manage download history
    function getDownloadHistory() {
        try {
            if (!fs.existsSync(DOWNLOADS_HISTORY_FILE)) return [];
            return JSON.parse(fs.readFileSync(DOWNLOADS_HISTORY_FILE, 'utf-8'));
        } catch (e) { return []; }
    }
    function saveDownloadHistory(history) {
        try {
            fs.writeFileSync(DOWNLOADS_HISTORY_FILE, JSON.stringify(history, null, 2));
        } catch (e) { console.error('History Save Failed', e); }
    }
    function addDownloadRecord(record) {
        const history = getDownloadHistory();
        history.unshift(record);
        if (history.length > 200) history.splice(200);
        saveDownloadHistory(history);
    }
    function updateDownloadRecord(id, updates) {
        const history = getDownloadHistory();
        const index = history.findIndex(r => r.id === id);
        if (index !== -1) {
            history[index] = { ...history[index], ...updates };
            saveDownloadHistory(history);
            return history[index];
        }
        return null;
    }
    // 1. Download Media (Enhanced)
    ipcMain.handle('show-in-folder', async (event, pathStr) => {
        console.log('[Main] Show/Open:', pathStr);
        try {
            // If it's a file, show it in folder (highlight)
            // If it's a folder, open it (enter)
            const stat = fs.statSync(pathStr);
            if (stat.isDirectory()) {
                return shell.openPath(pathStr);
            } else {
                return shell.showItemInFolder(pathStr);
            }
        } catch (e) {
            // Fallback or file doesn't exist
            return shell.showItemInFolder(pathStr);
        }
    });
    ipcMain.handle('get-media-info', async (event, { url, brandId }) => {
        console.log('[Main] Analyzing media:', url, 'for brand:', brandId);
        return new Promise(async (resolve) => {
            const ytDlpPath = resolveToolPath('yt-dlp.exe');
            const ffmpegDir = resolveFfmpegDir();
            const ffmpegExe = path.join(ffmpegDir, 'ffmpeg.exe');
            const isYouTube = String(url || '').includes('youtube.com') || String(url || '').includes('youtu.be');
            const analyzeCookieFile = path.join(app.getPath('temp'), 'smm_analyze_cookies.txt');
            let hasCookies = false;
            if (!path.isAbsolute(ytDlpPath)) {
                console.warn('[Main] yt-dlp binary not found in bundled paths, falling back to PATH command:', ytDlpPath);
            }
            if (!fs.existsSync(ffmpegExe)) {
                console.warn('[Main] ffmpeg not found in resolved dir:', ffmpegDir);
            }
            const args = [
                url, '--ignore-config', '--dump-single-json', '--no-playlist', '--no-warnings', '--ffmpeg-location', ffmpegDir
            ];
            args.push('--js-runtimes', 'node');
                if (isYouTube) {
                // Use stable client and stricter network limits for analyzer reliability.
                // args.push('--extractor-args', 'youtube:player_client=web,tv'); // Removed due to DRM issues on TV client
                args.push('--socket-timeout', '15', '--retries', '2');
            }
            try {
                if (brandId) hasCookies = await retrieveAndSaveCookies(brandId, analyzeCookieFile);
                if (hasCookies && !isYouTube) { // YouTube blocks yt-dlp if logged-in cookies are passed sometimes
                    args.push('--cookies', analyzeCookieFile);
                }
                args.push('--add-header', 'User-Agent:Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36');
            } catch (e) {
                console.log('[Main] Cookie export skipped:', e.message);
            }
            const process = spawn(ytDlpPath, args);
            let outputData = '';
            let errorData = '';
            process.stdout.on('data', (data) => { outputData += data.toString(); });
            process.stderr.on('data', (data) => { errorData += data.toString(); });
            process.on('error', (err) => {
                console.error('[Main] get-media-info spawn error:', err);
                try { if (fs.existsSync(analyzeCookieFile)) fs.unlinkSync(analyzeCookieFile); } catch (_) { }
                resolve({
                    success: false,
                    error: 'Failed to start yt-dlp: ' + err.message
                });
            });
            process.on('close', (code) => {
                try { if (fs.existsSync(analyzeCookieFile)) fs.unlinkSync(analyzeCookieFile); } catch (_) { }
                if (code !== 0 || !outputData) {
                    console.log('[Main] Analysis failed:', errorData);
                    resolve({
                        success: false,
                        error: (errorData || '').trim() || 'Could not analyze downloadable formats for this URL.'
                    });
                    return;
                }
                try {
                    const info = JSON.parse(outputData);
                    const formats = Array.isArray(info.formats) ? info.formats : [];
                    const videoFormats = formats.filter(f => f && f.format_id && f.vcodec && f.vcodec !== 'none' && (!String(f.format_id).includes('dash-') || !isYouTube));
                    const audioFormats = formats.filter(f => f && f.format_id && f.acodec && f.acodec !== 'none' && (!f.vcodec || f.vcodec === 'none') && (!String(f.format_id).includes('dash-') || !isYouTube));
                                        const qualities = [];
                    if (videoFormats.length > 0) {
                        qualities.push({ id: 'best', label: 'Best Quality', desc: 'Auto best available' });
                    }
                    const sortedVideoFormats = [...videoFormats].sort((a, b) => {
                        const ah = Number(a.height || 0);
                        const bh = Number(b.height || 0);
                        if (bh !== ah) return bh - ah;
                        const afps = Number(a.fps || 0);
                        const bfps = Number(b.fps || 0);
                        if (bfps !== afps) return bfps - afps;
                        const atbr = Number(a.tbr || 0);
                        const btbr = Number(b.tbr || 0);
                        return btbr - atbr;
                    });
                                        const bestPerRes = new Map();
                    for (const f of sortedVideoFormats) {
                        const h = Number(f.height || 0);
                        if (!bestPerRes.has(h)) {
                            bestPerRes.set(h, f);
                        }
                    }
                    for (const f of bestPerRes.values()) {
                        const h = Number(f.height || 0);
                        const hasAudio = !!(f.acodec && f.acodec !== 'none');
                        const fps = Number(f.fps || 0);
                        
                        const formatNote = f.format_note ? ` | ${String(f.format_note)}` : '';
                        const fpsNote = fps ? ` | ${fps}fps` : '';
                        const cleanLabelId = String(f.format_id).includes('dash-') ? '' : ` (${f.format_id})`;
                        qualities.push({ id: f.format_id,
                            label: `${h ? `${h}p` : 'Video'}${cleanLabelId}`,
                            desc: `${String(f.ext || 'video').toUpperCase()} | ${hasAudio ? 'progressive' : 'video stream'}${fpsNote}${formatNote}`
                        });
                    }
                    if (qualities.length === 0) {
                        resolve({
                            success: false,
                            error: 'No downloadable formats found for this URL.'
                        });
                        return;
                    }
                    resolve({
                        success: true,
                        title: info.title,
                        thumbnail: info.thumbnail,
                        qualities
                    });
                } catch (e) {
                    console.error('[Main] Parse error:', e);
                    resolve({
                        success: false,
                        error: 'Failed to parse media info from downloader output.'
                    });
                }
            });
        });
    });
    // --- Helper: Cookie Exporter ---
    async function retrieveAndSaveCookies(brandId, tempPath) {
        if (!brandId) return false;
        try {
            // Access the partition where the user is logged in
            const ses = require('electron').session.fromPartition(`persist:${brandId}`);
            const cookies = await ses.cookies.get({});
            // Convert to Netscape format (required by yt-dlp)
            // Format: domain flag path secure expiration name value
            const netscapeContent = cookies.map(c => {
                const domain = c.domain.startsWith('.') ? c.domain : `.${c.domain}`;
                const includeSubdomains = domain.startsWith('.') ? 'TRUE' : 'FALSE';
                const path = c.path;
                const secure = c.secure ? 'TRUE' : 'FALSE';
                const expiry = c.expirationDate ? Math.floor(c.expirationDate) : Math.floor(Date.now() / 1000) + 31536000;
                return `${domain}\t${includeSubdomains}\t${path}\t${secure}\t${expiry}\t${c.name}\t${c.value}`;
            }).join('\n');
            // Add header
            const fileContent = `# Netscape HTTP Cookie File\n# This file was generated by SMM Cockpit\n\n${netscapeContent}`;
            fs.writeFileSync(tempPath, fileContent);
            return true;
        } catch (e) {
            console.error('[CookieBridge] Failed to export cookies:', e);
            return false;
        }
    }
    // 1. Intercept Browser Download Trigger
    // 1. Intercept Browser Download Trigger
    // Intercept Browser Download Trigger (DIRECT DOWNLOAD RESTORED)
    ipcMain.handle('download-media', async (event, { url, type, brandName, brandId, metadata, format: requestedFormat }) => {
        console.log('[Main] Direct Download Request:', url, 'Type:', type, 'Format:', requestedFormat);
        // Default Configuration for "One Click"
        const quality = '1080'; // Limit 1080p
        let format = type === 'image' ? 'image' : (type === 'audio' ? 'audio' : (requestedFormat || 'video'));
        const isYouTube = String(url || '').includes('youtube.com') || String(url || '').includes('youtu.be');
        const isPinterest = String(url || '').includes('pinterest.');
        // 1. Determine Path
        const dateStr = new Date().toISOString().split('T')[0];
        const downloadBase = app.getPath('downloads');
        const brandFolder = path.join(downloadBase, brandName || 'General', dateStr);
        if (!fs.existsSync(brandFolder)) {
            fs.mkdirSync(brandFolder, { recursive: true });
        }
        // 2. Prompt User For Save Location
        const defaultExt = format === 'audio' ? 'mp3' : (type === 'image' ? (url.includes('.webp') ? 'webp' : 'jpg') : 'mp4');
        let cleanTitle = (metadata?.title || `Media_${Date.now()}`).replace(/[<>:"/\\|?*\x00-\x1F]/g, '_').substring(0, 100);
        const suggestedPath = path.join(brandFolder, `${cleanTitle}.${defaultExt}`);
        const { canceled, filePath: finalSavePath } = await dialog.showSaveDialog(mainWindow, {
            title: 'Save Media As',
            defaultPath: suggestedPath,
            filters: [
                { name: 'Media', extensions: [defaultExt] },
                { name: 'All Files', extensions: ['*'] }
            ]
        });
        if (canceled || !finalSavePath) {
            console.log('[Main] Download canceled by user.');
            return { success: false, reason: 'canceled' };
        }
        const finalDir = path.dirname(finalSavePath);
        const finalName = path.basename(finalSavePath);
        // 3. Prepare Record
        const downloadId = require('crypto').randomUUID();
        let qualityLabel = '1080p (Auto)';
        if (type === 'image') qualityLabel = 'Image';
        if (format === 'audio') qualityLabel = 'Audio';
        const resolvedBrandName = brandName || (brandId ? (loadData()?.brands || []).find(b => b.id === brandId)?.name : null) || 'General';
        const initialRecord = {
            id: downloadId,
            filename: finalName,
            thumbnail: metadata?.thumbnail || null,
            brand: resolvedBrandName,
            brandId: brandId || null,
            platform: metadata?.platform || 'Web',
            quality: qualityLabel,
            fileSize: '...',
            status: 'downloading',
            progress: 0,
            speed: '0 MiB/s',
            eta: 'Starting...',
            timestamp: new Date().toISOString(),
            url: url,
            path: finalDir,
            filePath: finalSavePath
        };
        addDownloadRecord(initialRecord);
        sendToMainWindow('download-start', initialRecord);
        logActivity('MEDIA_DOWNLOAD_START', `Started download for: ${finalSavePath}`);
        let activeReq = null;
        let activeReqRedirect = null;
        let activeChild = null;
        activeDownloadControllers.set(downloadId, {
            type: 'managed',
            canPause: false,
            cancel: () => {
                try { if (activeReq && !activeReq.destroyed) activeReq.destroy(new Error('Canceled by user')); } catch (_) { }
                try { if (activeReqRedirect && !activeReqRedirect.destroyed) activeReqRedirect.destroy(new Error('Canceled by user')); } catch (_) { }
                try { if (activeChild) activeChild.kill(); } catch (_) { }
                updateDownloadRecord(downloadId, { status: 'canceled', eta: 'Canceled' });
                sendToMainWindow('download-error', { id: downloadId, error: 'Canceled by user', status: 'canceled' });
                return { success: true };
            }
        });
        // Check if URL is a direct media file (image or video file URL)
        const directMediaExts = /\.(jpg|jpeg|png|webp|gif|svg|bmp|mp4|webm|mov|avi|mkv|m4v)(\?.*)?$/i;
        const isDirectMedia = directMediaExts.test(url) || type === 'image';
        if (isDirectMedia) {
            // ─── DIRECT HTTP DOWNLOAD (for images and direct video files) ───
            (async () => {
                try {
                    const urlObj = new URL(url);
                    const client = urlObj.protocol === 'https:' ? require('https') : require('http');
                    const fileStream = fs.createWriteStream(finalSavePath);
                    sendToMainWindow('download-progress', { id: downloadId, filename: finalName, progress: 10 });
                    const req = client.get(url, {
                        headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36' },
                        timeout: 30000
                    }, (res) => {
                        // Follow redirects
                        if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
                            fileStream.close();
                            try { fs.unlinkSync(filePath); } catch (e) { }
                            // Re-download from redirect URL
                            const redirectUrl = res.headers.location.startsWith('http') ? res.headers.location : new URL(res.headers.location, url).toString();
                            sendToMainWindow('download-progress', { id: downloadId, progress: 5 });
                            const rClient = redirectUrl.startsWith('https') ? require('https') : require('http');
                            const fileStream2 = fs.createWriteStream(finalSavePath);
                            activeReqRedirect = rClient.get(redirectUrl, { headers: { 'User-Agent': 'Mozilla/5.0' }, timeout: 30000 }, (res2) => {
                                const totalSize = parseInt(res2.headers['content-length'] || 0);
                                let downloaded = 0;
                                res2.on('data', (chunk) => {
                                    downloaded += chunk.length;
                                    if (totalSize > 0) {
                                        const percent = Math.round((downloaded / totalSize) * 100);
                                        sendToMainWindow('download-progress', { id: downloadId, progress: percent, fileSize: `${(totalSize / 1024 / 1024).toFixed(1)} MB` });
                                    }
                                });
                                res2.pipe(fileStream2);
                                fileStream2.on('finish', () => {
                                    fileStream2.close();
                                    console.log(`[DirectDL] ✅ Saved: ${finalSavePath}`);
                                    activeDownloadControllers.delete(downloadId);
                                    updateDownloadRecord(downloadId, { status: 'completed', progress: 100, filePath: finalSavePath, path: finalDir, filename: finalName });
                                    sendToMainWindow('download-complete', { id: downloadId, filename: finalName, filePath: finalSavePath });
                                });
                            }).on('error', (e) => {
                                fileStream2.close();
                                console.error('[DirectDL] Redirect download error:', e.message);
                                activeDownloadControllers.delete(downloadId);
                                updateDownloadRecord(downloadId, { status: 'failed' });
                                sendToMainWindow('download-error', { id: downloadId, error: e.message });
                            });
                            return;
                        }
                        if (res.statusCode !== 200) {
                            fileStream.close();
                            console.error(`[DirectDL] HTTP ${res.statusCode} for ${url}`);
                            updateDownloadRecord(downloadId, { status: 'failed' });
                            sendToMainWindow('download-error', { id: downloadId, error: `HTTP ${res.statusCode}` });
                            return;
                        }
                        const totalSize = parseInt(res.headers['content-length'] || 0);
                        let downloaded = 0;
                        res.on('data', (chunk) => {
                            downloaded += chunk.length;
                            if (totalSize > 0) {
                                const percent = Math.round((downloaded / totalSize) * 100);
                                sendToMainWindow('download-progress', { id: downloadId, progress: percent, fileSize: `${(totalSize / 1024 / 1024).toFixed(1)} MB` });
                            }
                        });
                        res.pipe(fileStream);
                        fileStream.on('finish', () => {
                            fileStream.close();
                            console.log(`[DirectDL] ✅ Saved: ${finalSavePath}`);
                            activeDownloadControllers.delete(downloadId);
                            updateDownloadRecord(downloadId, { status: 'completed', progress: 100, filePath: finalSavePath, path: finalDir, filename: finalName });
                            sendToMainWindow('download-complete', { id: downloadId, filename: finalName, filePath: finalSavePath });
                        });
                    });
                    activeReq = req;
                    req.on('error', (e) => {
                        fileStream.close();
                        console.error('[DirectDL] Error:', e.message);
                        activeDownloadControllers.delete(downloadId);
                        updateDownloadRecord(downloadId, { status: 'failed' });
                        sendToMainWindow('download-error', { id: downloadId, error: e.message });
                    });
                    req.on('timeout', () => {
                        req.destroy();
                        fileStream.close();
                        activeDownloadControllers.delete(downloadId);
                        updateDownloadRecord(downloadId, { status: 'failed' });
                        sendToMainWindow('download-error', { id: downloadId, error: 'Download timeout' });
                    });
                } catch (e) {
                    console.error('[DirectDL] Exception:', e);
                    activeDownloadControllers.delete(downloadId);
                    updateDownloadRecord(downloadId, { status: 'failed' });
                    sendToMainWindow('download-error', { id: downloadId, error: e.message });
                }
            })();
            return { success: true, id: downloadId };
        }
        // ─── YT-DLP DOWNLOAD (for page URLs like YouTube, Instagram pages) ───
        // Offload to Promise
        (async () => {
            try {
                const ytDlpPath = resolveToolPath('yt-dlp.exe');
                const ffmpegDir = resolveFfmpegDir();
                const ffmpegExe = path.join(ffmpegDir, 'ffmpeg.exe');
                const cookieFile = path.join(app.getPath('temp'), 'smm_cookies_' + downloadId + '.txt');
                if (!path.isAbsolute(ytDlpPath)) {
                    console.warn('[Downloader] yt-dlp fallback to PATH command:', ytDlpPath);
                }
                if (!fs.existsSync(ffmpegExe)) {
                    console.error('[Downloader] CRITICAL: FFmpeg not found in:', ffmpegDir);
                }
                let hasCookies = false;
                if (brandId) hasCookies = await retrieveAndSaveCookies(brandId, cookieFile);
                let args = [
                    url, '--ignore-config', '-o', finalSavePath, '--no-playlist', '--ffmpeg-location', ffmpegDir,
                    '--no-mtime', '--restrict-filenames', '-N', '8'
                ];
                args.push('--js-runtimes', 'node');
                if (isYouTube) {
                    // args.push('--extractor-args', 'youtube:player_client=web,tv'); // Removed due to DRM issues on TV client
                    args.push('--socket-timeout', '15', '--retries', '2');
                }
                if (hasCookies) {
                    args.push('--cookies', cookieFile);
                    args.push('--add-header', 'User-Agent:Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36');
                } else {
                    args.push('--add-header', 'User-Agent:Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36');
                }
                if (isPinterest) args.push('--add-header', 'Referer:https://www.pinterest.com/');
                if (format === 'image') {
                    args = args.filter(a => a !== '--no-playlist');
                    args.push('--write-thumbnail', '--skip-download', '--convert-thumbnails', 'jpg');
                } else if (format === 'audio') {
                    const selected = String(requestedFormat || '').trim();
                    const selectedAudioFormatId = selected === 'audio' ? 'bestaudio' : (selected.startsWith('aud:') ? selected.slice(4).trim() : selected);
                    args.push('-f', selectedAudioFormatId || 'bestaudio', '--extract-audio', '--audio-format', 'mp3', '--audio-quality', '0');
                } else {
                    let formatStr;
                    const selected = String(requestedFormat || '').trim();
                    if (selected && selected !== 'best' && selected !== 'video' && !['4k','2k','1080','720'].includes(selected)) {
                        const formatId = selected;
                        if (isYouTube && formatId && formatId !== 'best') {
                            formatStr = `${formatId}+bestaudio/best`;
                        } else {
                            formatStr = formatId || 'best';
                        }
                    } else if (!selected || selected === 'best' || selected === 'video') {
                        formatStr = isYouTube
                            ? 'bestvideo[height<=1080]+bestaudio/best[height<=1080]/best'
                            : 'best[ext=mp4]/best';
                    } else {
                        // Legacy fallback for old semantic IDs
                        const legacyMap = {
                            '4k': 'bestvideo[height<=2160]+bestaudio/best[height<=2160]/best',
                            '2k': 'bestvideo[height<=1440]+bestaudio/best[height<=1440]/best',
                            '1080': 'bestvideo[height<=1080]+bestaudio/best[height<=1080]/best',
                            '720': 'bestvideo[height<=720]+bestaudio/best[height<=720]/best',
                        };
                        formatStr = legacyMap[selected] || (isYouTube
                            ? 'bestvideo[height<=1080]+bestaudio/best[height<=1080]/best'
                            : 'best[ext=mp4]/best');
                    }
                    if (!isYouTube) {
                        if (isPinterest) {
                            args.push('--hls-prefer-ffmpeg', '--socket-timeout', '20', '--retries', '3', '--fragment-retries', '3');
                        } else {
                            args.push('--hls-prefer-native');
                        }
                    }
                    args.push('-f', formatStr, '--merge-output-format', 'mp4', '--force-overwrites');
                }
                console.log(`[Downloader] Spawning: ${ytDlpPath} ${args.join(' ')}`);
                const process = spawn(ytDlpPath, args);
                activeChild = process;
                let stderrOutput = '';
                let killedByInactivity = false;
                let inactivityTimer = null;
                let lastActivityAt = Date.now();
                const markActivity = () => { lastActivityAt = Date.now(); };
                if (isPinterest) {
                    inactivityTimer = setInterval(() => {
                        // Pinterest HLS can silently hang at "Downloading m3u8 information".
                        if (Date.now() - lastActivityAt > 120000) {
                            killedByInactivity = true;
                            try { process.kill(); } catch (_) { }
                        }
                    }, 5000);
                }
                process.on('error', (err) => {
                    console.error('[Downloader] Spawn error:', err);
                    if (inactivityTimer) clearInterval(inactivityTimer);
                    try { if (fs.existsSync(cookieFile)) fs.unlinkSync(cookieFile); } catch (e) { }
                    activeDownloadControllers.delete(downloadId);
                    updateDownloadRecord(downloadId, { status: 'failed' });
                    sendToMainWindow('download-error', { id: downloadId, error: `Failed to start yt-dlp: ${err.message}` });
                });
                process.stdout.on('data', (data) => {
                    markActivity();
                    const output = data.toString();
                    console.log('[Downloader Output]:', output.trim());
                    const lines = output.split(/[\r\n]+/);
                    for (const line of lines) {
                        const trimmed = line.trim();
                        const destMatch = trimmed.match(/(?:Destination|Merging formats into|Writing video to|Writing thumbnail to)(?:\s*:)?\s+"?([^"\n\r]+)"?/);
                        if (destMatch && destMatch[1]) {
                            const fullPath = destMatch[1].trim();
                            const name = path.basename(fullPath);
                            if (name && (name.includes('.') || fullPath.includes('.'))) {
                                updateDownloadRecord(downloadId, { filename: name, path: path.dirname(fullPath), filePath: fullPath });
                                sendToMainWindow('download-progress', { id: downloadId, filename: name });
                            }
                        }
                        const progressMatch = trimmed.match(/(\d+(?:\.\d+)?)%\s+of\s+([~\d\.]+\w+)(?:\s+at\s+([^\s]+))?(?:\s+ETA\s+([0-9:]+|Unknown))?/i);
                        if (progressMatch) {
                            const percent = parseFloat(progressMatch[1]);
                            const size = progressMatch[2];
                            const speed = progressMatch[3] || undefined;
                            const eta = progressMatch[4] || undefined;
                            if (!isNaN(percent)) {
                                updateDownloadRecord(downloadId, {
                                    progress: percent,
                                    fileSize: size,
                                    ...(speed ? { speed } : {}),
                                    ...(eta ? { eta } : {})
                                });
                                sendToMainWindow('download-progress', {
                                    id: downloadId,
                                    progress: percent,
                                    fileSize: size,
                                    ...(speed ? { speed } : {}),
                                    ...(eta ? { eta } : {})
                                });
                            }
                        }
                    }
                });
                process.stderr.on('data', (d) => {
                    markActivity();
                    stderrOutput += d.toString();
                });
                process.on('close', (code) => {
                    if (inactivityTimer) clearInterval(inactivityTimer);
                    if (code !== 0 && stderrOutput.includes('No video formats found') && format !== 'image') {
                        console.log('[Downloader] Retrying as Image...');
                        const retryOut = finalSavePath.replace(/\.[^.]+$/i, '') + '.jpg';
                        const retryArgs = [
                            url, '-o', retryOut,
                            '--write-thumbnail', '--skip-download', '--convert-thumbnails', 'jpg',
                            '--no-playlist', '--ffmpeg-location', ffmpegDir,
                            '--no-mtime', '--restrict-filenames', '-N', '8'
                        ];
                        if (hasCookies && !isYouTube && fs.existsSync(cookieFile)) retryArgs.push('--cookies', cookieFile);
                        spawn(ytDlpPath, retryArgs).on('close', (rCode) => {
                            try { if (fs.existsSync(cookieFile)) fs.unlinkSync(cookieFile); } catch (e) { }
                            if (rCode === 0) {
                                activeDownloadControllers.delete(downloadId);
                                updateDownloadRecord(downloadId, { status: 'completed', progress: 100, quality: 'Image', filePath: retryOut, path: finalDir, filename: path.basename(retryOut) });
                                sendToMainWindow('download-complete', { id: downloadId, path: finalDir, filePath: retryOut, filename: path.basename(retryOut) });
                            } else {
                                activeDownloadControllers.delete(downloadId);
                                updateDownloadRecord(downloadId, { status: 'failed' });
                                sendToMainWindow('download-error', { id: downloadId, error: 'Failed' });
                            }
                        });
                        return;
                    }
                    if (code !== 0 && isYouTube && /Requested format is not available/i.test(stderrOutput || '')) {
                        console.log('[Downloader] YouTube requested format unavailable, retrying with best fallback...');
                        const ytFallbackArgs = [
                            url, '--ignore-config', '-o', finalSavePath, '--no-playlist', '--ffmpeg-location', ffmpegDir,
                            '--no-mtime', '--restrict-filenames', '-N', '6',
                            '--socket-timeout', '15', '--retries', '2',
                            '--add-header', 'User-Agent:Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
                        ];
                        if (hasCookies && !isYouTube && fs.existsSync(cookieFile)) ytFallbackArgs.push('--cookies', cookieFile);
                        if (format === 'audio') {
                            ytFallbackArgs.push('-f', 'bestaudio', '--extract-audio', '--audio-format', 'mp3', '--audio-quality', '0');
                        } else {
                            ytFallbackArgs.push('-f', 'bestvideo+bestaudio/best', '--merge-output-format', 'mp4', '--force-overwrites');
                        }
                        spawn(ytDlpPath, ytFallbackArgs).on('close', (rCode) => {
                            try { if (fs.existsSync(cookieFile)) fs.unlinkSync(cookieFile); } catch (e) { }
                            if (rCode === 0) {
                                activeDownloadControllers.delete(downloadId);
                                updateDownloadRecord(downloadId, { status: 'completed', progress: 100 });
                                sendToMainWindow('download-complete', { id: downloadId, path: finalDir });
                            } else {
                                activeDownloadControllers.delete(downloadId);
                                updateDownloadRecord(downloadId, { status: 'failed' });
                                const reason = ((stderrOutput || '').trim().split('\n').slice(-3).join(' | ') || ('Process exited with code ' + code));
                                sendToMainWindow('download-error', { id: downloadId, error: reason });
                            }
                        });
                        return;
                    }
                    if (code !== 0 && isPinterest && format !== 'image') {
                        console.log('[Downloader] Pinterest retry with safer fallback args...');
                        const retryArgs = [
                            url, '--ignore-config', '-o', finalSavePath, '--no-playlist', '--ffmpeg-location', ffmpegDir,
                            '--no-mtime', '--restrict-filenames', '-N', '4',
                            '--add-header', 'User-Agent:Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
                            '--add-header', 'Referer:https://www.pinterest.com/',
                            '--hls-prefer-ffmpeg', '--socket-timeout', '20', '--retries', '2', '--fragment-retries', '2',
                            '-f', 'best/bestvideo+bestaudio/best', '--merge-output-format', 'mp4', '--force-overwrites'
                        ];
                        spawn(ytDlpPath, retryArgs).on('close', (rCode) => {
                            try { if (fs.existsSync(cookieFile)) fs.unlinkSync(cookieFile); } catch (e) { }
                            if (rCode === 0) {
                                activeDownloadControllers.delete(downloadId);
                                updateDownloadRecord(downloadId, { status: 'completed', progress: 100 });
                                sendToMainWindow('download-complete', { id: downloadId, path: finalDir, filePath: finalSavePath, filename: finalName });
                            } else {
                                activeDownloadControllers.delete(downloadId);
                                updateDownloadRecord(downloadId, { status: 'failed' });
                                const reason = killedByInactivity
                                    ? 'Pinterest stream timed out while fetching HLS (m3u8).'
                                    : ((stderrOutput || '').trim().split('\n').slice(-3).join(' | ') || ('Process exited with code ' + code));
                                sendToMainWindow('download-error', { id: downloadId, error: reason });
                            }
                        });
                        return;
                    }
                    try { if (fs.existsSync(cookieFile)) fs.unlinkSync(cookieFile); } catch (e) { }
                    if (code === 0) {
                        activeDownloadControllers.delete(downloadId);
                        updateDownloadRecord(downloadId, { status: 'completed', progress: 100 });
                        sendToMainWindow('download-complete', { id: downloadId, path: finalDir });
                    } else {
                        activeDownloadControllers.delete(downloadId);
                        updateDownloadRecord(downloadId, { status: 'failed' });
                        const reason = killedByInactivity
                            ? 'Download timed out due to no yt-dlp progress.'
                            : ((stderrOutput || '').trim().split('\n').slice(-3).join(' | ') || ('Process exited with code ' + code));
                        sendToMainWindow('download-error', { id: downloadId, error: reason });
                    }
                });
            } catch (error) {
                console.error('[Download Error]', error);
                activeDownloadControllers.delete(downloadId);
                updateDownloadRecord(downloadId, { status: 'failed', eta: 'Error' });
                sendToMainWindow('download-error', { id: downloadId, error: error.message });
            }
        })();
        return { success: true, message: 'Download Started' };
    });
    // 2. Data Persistence Handlers
    ipcMain.handle('resolve-permission', (event, { requestId, isAllowed, remember }) => {
    if (pendingPermissions.has(requestId)) {
        const { callback, permKey } = pendingPermissions.get(requestId);
        if (remember) {
            const savedData = loadData();
            if (!savedData.permissions) savedData.permissions = {};
            savedData.permissions[permKey] = isAllowed;
            saveData(savedData);
        }
        callback(isAllowed);
        pendingPermissions.delete(requestId);
        return true;
    }
    return false;
});

    ipcMain.handle('get-user-data', () => {
        return loadData();
    });
    ipcMain.handle('save-user-data', (event, data) => {
        return saveData(data);
    });
    ipcMain.handle('log-activity', (event, { action, details }) => {
        return logActivity(action, details);
    });
    ipcMain.handle('open-path', (event, pathStr) => {
        console.log('[Main] Opening path:', pathStr);
        return shell.openPath(pathStr);
    });
    ipcMain.handle('get-download-history', () => {
        if (!fs.existsSync(DOWNLOADS_HISTORY_FILE)) return [];
        try {
            return JSON.parse(fs.readFileSync(DOWNLOADS_HISTORY_FILE, 'utf-8'));
        } catch (e) { return []; }
    });
    ipcMain.handle('pause-download', async (event, downloadId) => {
        try {
            const controller = activeDownloadControllers.get(downloadId);
            if (!controller || typeof controller.pauseToggle !== 'function') {
                return { success: false, error: 'Pause/Resume not available for this download.' };
            }
            return controller.pauseToggle();
        } catch (e) {
            return { success: false, error: e.message || 'Pause failed' };
        }
    });
    ipcMain.handle('cancel-download', async (event, downloadId) => {
        try {
            const controller = activeDownloadControllers.get(downloadId);
            if (!controller || typeof controller.cancel !== 'function') {
                updateDownloadRecord(downloadId, { status: 'canceled', eta: 'Canceled' });
                if (mainWindow && !mainWindow.isDestroyed()) sendToMainWindow('download-error', { id: downloadId, error: 'Canceled by user', status: 'canceled' });
                return { success: true };
            }
            const res = controller.cancel();
            activeDownloadControllers.delete(downloadId);
            return res;
        } catch (e) {
            return { success: false, error: e.message || 'Cancel failed' };
        }
    });
    ipcMain.handle('delete-download-history', (event, itemIds) => {
        if (!fs.existsSync(DOWNLOADS_HISTORY_FILE)) return { success: true };
        try {
            let history = JSON.parse(fs.readFileSync(DOWNLOADS_HISTORY_FILE, 'utf-8'));
            history = history.filter(item => !itemIds.includes(item.id));
            fs.writeFileSync(DOWNLOADS_HISTORY_FILE, JSON.stringify(history, null, 2));
            return { success: true };
        } catch (e) {
            return { success: false, error: e.message };
        }
    });
    ipcMain.handle('add-url-history', (event, entry) => {
        try {
            if (!entry?.url) return { success: false, error: 'Missing URL' };
            const normalized = String(entry.url).trim();
            if (!/^https?:\/\//i.test(normalized)) return { success: false, error: 'Invalid URL' };
            const history = readJsonArray(URL_HISTORY_FILE);
            const userData = loadData();
            const brands = Array.isArray(userData?.brands) ? userData.brands : [];
            const resolvedBrandName = entry.brandName || brands.find(b => b.id === entry.brandId)?.name || 'Unknown';
            const item = {
                id: 'h-' + Date.now() + '-' + Math.random().toString(36).slice(2, 8),
                url: normalized,
                title: entry.title || normalized,
                brandId: entry.brandId || null,
                brandName: resolvedBrandName,
                createdAt: new Date().toISOString(),
            };
            if (history[0]?.url === item.url && history[0]?.brandId === item.brandId) {
                return { success: true, item: history[0] };
            }
            history.unshift(item);
            if (history.length > 3000) history.splice(3000);
            writeJsonArray(URL_HISTORY_FILE, history);
            return { success: true, item };
        } catch (e) {
            return { success: false, error: e.message };
        }
    });
    ipcMain.handle('get-url-history', (event, { brandId } = {}) => {
        const history = readJsonArray(URL_HISTORY_FILE);
        const userData = loadData();
        const brands = Array.isArray(userData?.brands) ? userData.brands : [];
        const withResolvedNames = history.map(item => ({
            ...item,
            brandName: item.brandName || brands.find(b => b.id === item.brandId)?.name || 'Unknown',
        }));
        if (!brandId || brandId === 'all') return withResolvedNames;
        return withResolvedNames.filter(item => item.brandId === brandId);
    });
    ipcMain.handle('open-url-in-profile', (event, { url, brandId } = {}) => {
        try {
            if (!url || !/^https?:\/\//i.test(String(url))) return { success: false, error: 'Invalid URL' };
            sendToMainWindow('open-profile-workspace', { brandId: brandId || null, url: String(url) });
            sendToMainWindow('context-menu-open-tab', { url: String(url), brandId: brandId || null });
            return { success: true };
        } catch (e) {
            return { success: false, error: e.message };
        }
    });
    ipcMain.handle('delete-url-history', (event, itemIds) => {
        try {
            const history = readJsonArray(URL_HISTORY_FILE);
            const filtered = history.filter(item => !itemIds.includes(item.id));
            writeJsonArray(URL_HISTORY_FILE, filtered);
            return { success: true };
        } catch (e) {
            return { success: false, error: e.message };
        }
    });
    ipcMain.handle('save-password-entry', (event, entry) => {
        try {
            if (!entry?.brandId || !entry?.username || !entry?.password) {
                return { success: false, error: 'brandId, username, password required' };
            }
            const passwords = readJsonArray(PASSWORDS_FILE);
            const encrypted = encryptSecret(entry.password);
            const item = {
                id: 'p-' + Date.now() + '-' + Math.random().toString(36).slice(2, 8),
                brandId: entry.brandId,
                brandName: resolvedBrandName,
                platform: entry.platform || 'General',
                username: entry.username,
                notes: entry.notes || '',
                secret: encrypted.value,
                iv: encrypted.iv,
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString(),
            };
            passwords.unshift(item);
            if (passwords.length > 1000) passwords.splice(1000);
            writeJsonArray(PASSWORDS_FILE, passwords);
            return { success: true, item: { ...item, password: entry.password } };
        } catch (e) {
            return { success: false, error: e.message };
        }
    });
    ipcMain.handle('get-password-entries', (event, { brandId } = {}) => {
        const passwords = readJsonArray(PASSWORDS_FILE);
        const filtered = (!brandId || brandId === 'all') ? passwords : passwords.filter(item => item.brandId === brandId);
        return filtered.map(item => ({
            id: item.id,
            brandId: item.brandId,
            brandName: item.brandName,
            platform: item.platform,
            username: item.username,
            password: decryptSecret(item.secret, item.iv),
            notes: item.notes,
            createdAt: item.createdAt,
            updatedAt: item.updatedAt,
        }));
    });
    ipcMain.handle('delete-password-entry', (event, id) => {
        try {
            const passwords = readJsonArray(PASSWORDS_FILE);
            const filtered = passwords.filter(item => item.id !== id);
            writeJsonArray(PASSWORDS_FILE, filtered);
            return { success: true };
        } catch (e) {
            return { success: false, error: e.message };
        }
    });
    ipcMain.handle('upload-brand-logo', async (event, { brandId, filePath }) => {
        try {
            console.log('[Main] Uploading logo for', brandId, filePath);
            const brandsDir = path.join(__dirname, 'resources', 'brands');
            if (!fs.existsSync(brandsDir)) {
                fs.mkdirSync(brandsDir, { recursive: true });
            }
            const ext = path.extname(filePath);
            const destName = `${brandId}-${Date.now()}${ext}`;
            const destPath = path.join(brandsDir, destName);
            fs.copyFileSync(filePath, destPath);
            return destPath; // Return the new path to save in DB
        } catch (error) {
            console.error('Failed to upload logo:', error);
            return null;
        }
    });
    // --- Gallery Handlers ---
    // 1. Open File Dialog
    // 1. Open File Dialog
    ipcMain.handle('open-file-dialog', async (event) => {
        console.log('[Main] open-file-dialog called');
        try {
            const result = await dialog.showOpenDialog({
                properties: ['openFile'],
                filters: [{ name: 'Media', extensions: ['mp4', 'mkv', 'webm', 'jpg', 'png', 'jpeg'] }]
            });
            console.log('[Main] File Dialog Result:', result);
            if (result.canceled || result.filePaths.length === 0) return null;
            return result.filePaths[0];
        } catch (e) {
            console.error('[Main] File Dialog Error:', e);
            return null;
        }
    });
    // 2. Import Media (Smart Rename & Move)
    ipcMain.handle('import-media', async (event, { filePath, targetBrandName }) => {
        try {
            console.log('[Import] Starting for:', targetBrandName, filePath);
            // Ensure Gallery Path: ./UserData/Gallery/{BrandName}
            const galleryKey = targetBrandName || 'General';
            const galleryDir = path.join(__dirname, 'UserData', 'Gallery', galleryKey);
            if (!fs.existsSync(galleryDir)) {
                fs.mkdirSync(galleryDir, { recursive: true });
            }
            // Get File Info
            const ext = path.extname(filePath);
            const baseName = path.basename(filePath, ext);
            // Smart Rename: {BrandName}_{Index}.ext
            // Smart Rename: {BrandName}_{Index}.ext
            // 1. Scan existing files to find next index
            const existingFiles = fs.readdirSync(galleryDir);
            console.log(`[Import] Found ${existingFiles.length} files in ${galleryDir}`);
            // Escape galleryKey for regex
            const escapedKey = galleryKey.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            const namePattern = new RegExp(`^${escapedKey}_(\\d+)${ext}$`, 'i');
            let maxIndex = 0;
            existingFiles.forEach(f => {
                const match = f.match(namePattern);
                if (match) {
                    const idx = parseInt(match[1], 10);
                    if (idx > maxIndex) maxIndex = idx;
                }
            });
            const newIndex = maxIndex + 1;
            // Pad with leading zero if single digit? Let's just use number for simplicity, or 01
            const indexStr = newIndex.toString().padStart(2, '0');
            const newFileName = `${galleryKey}_${indexStr}${ext}`;
            const destPath = path.join(galleryDir, newFileName);
            // Copy File
            fs.copyFileSync(filePath, destPath);
            console.log('[Import] Success:', destPath);
            return { success: true, path: destPath, name: newFileName };
        } catch (e) {
            console.error('[Import] Failed:', e);
            return { success: false, error: e.message };
        }
    });
    // NEW: Set Next Upload (Transformation for Blast Upload)
    ipcMain.handle('set-next-upload', async (event, { brandId, filePath }) => {
        try {
            const partition = `persist:${brandId}`;
            const ses = require('electron').session.fromPartition(partition);
            console.log(`[Main] Arming "Blast Upload" for ${brandId} -> ${filePath}`);
            ses.setFileChooserHandler((event, parent, options, callback) => {
                console.log(`[Main] File Chooser Intercepted! Auto-selecting: ${filePath}`);
                // 1. Fulfill the file selection
                callback([filePath]);
                // 2. Disarm the handler (return to manual mode) immediately
                // We give it a small delay or just clear it?
                // "To remove the handler, call setFileChooserHandler(null)".
                // Caution: doing this inside the callback might follow race conditions? 
                // Usually safe to do it here or via setImmediate.
                setImmediate(() => {
                    ses.setFileChooserHandler(null);
                    console.log(`[Main] "Blast Upload" disarmed for ${brandId}`);
                });
            });
            return { success: true };
        } catch (e) {
            console.error('Failed to set upload', e);
            return { success: false, error: e.message };
        }
    });
    function scanDirectory(dir, fileList = []) {
        if (!fs.existsSync(dir)) return fileList;
        const files = fs.readdirSync(dir);
        for (const file of files) {
            const filePath = path.join(dir, file);
            try {
                const stat = fs.statSync(filePath);
                if (stat.isDirectory()) {
                    scanDirectory(filePath, fileList);
                } else {
                    const ext = path.extname(file).toLowerCase();
                    if (['.jpg', '.jpeg', '.png', '.webp', '.mp4', '.webm', '.mkv'].includes(ext)) {
                        fileList.push({
                            name: file,
                            path: filePath,
                            type: ['.mp4', '.webm', '.mkv'].includes(ext) ? 'video' : 'image',
                            mtime: stat.mtimeMs, // for sorting
                            size: stat.size
                        });
                    }
                }
            } catch (e) {
                console.error('[Gallery] Error scanning file:', filePath, e);
            }
        }
        return fileList;
    }
    ipcMain.handle('get-gallery-files', async (event, brandName) => {
        try {
            // NEW STRICT PATH: ./UserData/Gallery/{BrandName}
            const galleryBase = path.join(__dirname, 'UserData', 'Gallery');
            const brandFolder = path.join(galleryBase, brandName || 'General');
            console.log('[Gallery] Scanning:', brandFolder);
            let allFiles = [];
            // 1. Scan the main brand folder (and subfolders recursively)
            scanDirectory(brandFolder, allFiles);
            // 2. Sort by Date Newest First
            allFiles.sort((a, b) => b.mtime - a.mtime);
            return allFiles;
        } catch (e) {
            console.error('[Gallery] Scan failed:', e);
            return [];
        }
    });
    ipcMain.handle('delete-gallery-file', async (event, filePath) => {
        try {
            console.log('[Gallery] Deleting:', filePath);
            if (!fs.existsSync(filePath)) return true; // Already gone
            // Strategy 1: Trash (User friendly)
            try {
                await shell.trashItem(filePath);
                // Verify if gone
                if (!fs.existsSync(filePath)) return true;
            } catch (e) { console.log('Trash failed, trying force delete...'); }
            // Strategy 2: Force Delete (fs.unlink / rm)
            // Retry logic for EBUSY (File Locked by Player)
            const maxRetries = 3;
            for (let i = 0; i < maxRetries; i++) {
                try {
                    if (fs.existsSync(filePath)) {
                        fs.rmSync(filePath, { force: true, maxRetries: 2, recursive: false });
                    }
                    return true;
                } catch (err) {
                    console.log(`[Gallery] Delete attempt ${i + 1} failed: ${err.message}`);
                    // Wait 200ms and retry
                    await new Promise(r => setTimeout(r, 200));
                }
            }
            return false; // Still failed after retries
        } catch (e) {
            console.error('[Gallery] Delete Critical Error:', e);
            return false;
        }
    });
    // --- Caption Export Window ---
    let captionExportWindow = null;
    ipcMain.handle('open-caption-export-window', async (event, { width, height }) => {
        if (captionExportWindow) {
            captionExportWindow.close();
        }
        captionExportWindow = new BrowserWindow({
            width: width || 1920,
            height: height || 1080,
            frame: false,
            transparent: false,
            backgroundColor: '#000000',
            skipTaskbar: true,
            alwaysOnTop: false,
            show: false, // Hidden - only for recording
            webPreferences: {
                preload: path.join(__dirname, 'preload.js'),
                nodeIntegration: false,
                contextIsolation: true,
            }
        });
        // Load a simple black page
        captionExportWindow.loadURL('data:text/html,<html><body style="margin:0;background:#000;"></body></html>');
        return { windowId: captionExportWindow.id };
    });
    ipcMain.handle('close-caption-export-window', async () => {
        if (captionExportWindow) {
            captionExportWindow.close();
            captionExportWindow = null;
        }
        return true;
    });
    ipcMain.handle('get-caption-window-source', async () => {
        const { desktopCapturer } = require('electron');
        const sources = await desktopCapturer.getSources({
            types: ['window'],
            thumbnailSize: { width: 0, height: 0 }
        });
        // Find our caption window
        const captionSource = sources.find(s => s.name === '' || s.id.includes(captionExportWindow?.id));
        return sources.map(s => ({ id: s.id, name: s.name }));
    });
    // =====================================================
    // ANALYTICS ENGINE IPC HANDLERS
    // =====================================================
    const analyticsEngine = require('./analytics-engine');
    // --- Add Snapshot (Follower tracking) ---
    ipcMain.handle('analytics-add-snapshot', async (event, { platform, brandId, data }) => {
        console.log(`[Analytics] Adding snapshot for ${platform}/${brandId}`);
        try {
            const result = analyticsEngine.addSnapshot(platform, brandId, data);
            logActivity('ANALYTICS_SNAPSHOT', `${platform} snapshot: ${data.followers} followers`);
            return { success: true, snapshot: result };
        } catch (e) {
            console.error('[Analytics] Snapshot error:', e);
            return { success: false, error: e.message };
        }
    });
    // --- Add Content Performance ---
    ipcMain.handle('analytics-add-content', async (event, { platform, brandId, contentData }) => {
        console.log(`[Analytics] Adding content for ${platform}/${brandId}`);
        try {
            const result = analyticsEngine.addContentPerformance(platform, brandId, contentData);
            return { success: true, content: result };
        } catch (e) {
            console.error('[Analytics] Content error:', e);
            return { success: false, error: e.message };
        }
    });
    // --- Add YouTube Analytics ---
    ipcMain.handle('analytics-add-youtube', async (event, { brandId, data }) => {
        console.log(`[Analytics] Adding YouTube analytics for ${brandId}`);
        try {
            const result = analyticsEngine.addYouTubeAnalytics(brandId, data);
            return { success: true, data: result };
        } catch (e) {
            console.error('[Analytics] YouTube error:', e);
            return { success: false, error: e.message };
        }
    });
    // --- Get Snapshots ---
    ipcMain.handle('analytics-get-snapshots', async (event, { platform, brandId, limit }) => {
        try {
            const snapshots = analyticsEngine.getSnapshots(platform, brandId, limit);
            return { success: true, snapshots };
        } catch (e) {
            return { success: false, error: e.message };
        }
    });
    // --- Get Content Performance ---
    ipcMain.handle('analytics-get-content', async (event, { platform, brandId, options }) => {
        try {
            const content = analyticsEngine.getContentPerformance(platform, brandId, options);
            return { success: true, content };
        } catch (e) {
            return { success: false, error: e.message };
        }
    });
    // --- Get Correlations (Insights) ---
    ipcMain.handle('analytics-get-correlations', async (event, { platform, brandId }) => {
        try {
            const correlations = analyticsEngine.getCorrelations(platform, brandId);
            return { success: true, correlations };
        } catch (e) {
            return { success: false, error: e.message };
        }
    });
    // --- Get Follower Growth Chart Data ---
    ipcMain.handle('analytics-get-growth-chart', async (event, { platform, brandId, days }) => {
        try {
            const chartData = analyticsEngine.getFollowerGrowthChart(platform, brandId, days);
            return { success: true, chartData };
        } catch (e) {
            return { success: false, error: e.message };
        }
    });
    // --- Get Dashboard Summary ---
    ipcMain.handle('analytics-get-dashboard', async (event, { brandId }) => {
        try {
            const summary = analyticsEngine.getDashboardSummary(brandId);
            return { success: true, summary };
        } catch (e) {
            return { success: false, error: e.message };
        }
    });
    // --- Full Database Export ---
    ipcMain.handle('analytics-export-db', async () => {
        try {
            const db = analyticsEngine.loadAnalyticsDB();
            return { success: true, data: db };
        } catch (e) {
            return { success: false, error: e.message };
        }
    });
    console.log('[Main] Analytics Engine loaded.');
    // =====================================================

    // =====================================================
    // AUTO SMART PROXY MANAGER
    // =====================================================
    ipcMain.handle('auto-assign-proxy', async (event, brandId) => {
        try {
            console.log(`[ProxyManager] Fetching proxy list for brand ${brandId}...`);
            const fetch = require('cross-fetch');
            // Fetch list from proxyscrape
            const res = await fetch('https://api.proxyscrape.com/v2/?request=displayproxies&protocol=http&timeout=10000&country=IN&ssl=all&anonymity=all');
            const text = await res.text();
            
            // Extract IP:Port pairs
            const proxyLines = text.split('\n').map(l => l.trim()).filter(l => l.includes(':'));
            if (proxyLines.length === 0) {
                return { success: false, error: 'No proxies found on the network.' };
            }

            console.log(`[ProxyManager] Retrieved ${proxyLines.length} candidate proxies. Testing random batch...`);
            
            // Pick a random sample of 20 to test in parallel to find the fastest
            const shuffled = proxyLines.sort(() => 0.5 - Math.random()).slice(0, 20);
            
            const testProxy = (proxyStr) => {
                return new Promise((resolve) => {
                    const { session, net } = require('electron');
                    const testPartition = 'persist:proxy_test_' + Date.now() + '_' + Math.floor(Math.random()*10000);
                    const testSession = session.fromPartition(testPartition);
                    
                    testSession.setProxy({ proxyRules: `http://${proxyStr}` }).then(() => {
                        const request = net.request({
                            method: 'GET',
                            url: 'https://www.instagram.com/favicon.ico',
                            session: testSession,
                            useSessionCookies: false
                        });
                        
                        const timeout = setTimeout(() => {
                            request.abort();
                            resolve(null);
                        }, 8000); // 8 seconds timeout for speed requirement
                        
                        request.on('response', (response) => {
                            clearTimeout(timeout);
                            if (response.statusCode >= 200 && response.statusCode < 400) {
                                resolve(`http://${proxyStr}`);
                            } else {
                                resolve(null);
                            }
                        });
                        
                        request.on('error', () => {
                            clearTimeout(timeout);
                            resolve(null);
                        });
                        
                        request.end();
                    }).catch(() => resolve(null));
                });
            };

            const testProxyReject = (p) => testProxy(p).then(res => res ? res : Promise.reject('Failed'));
            
            try {
                const fastestProxy = await Promise.any(shuffled.map(testProxyReject));
                console.log(`[ProxyManager] Successfully found fastest working proxy: ${fastestProxy}`);
                return { success: true, proxy: fastestProxy };
            } catch (allFailed) {
                console.error('[ProxyManager] All tested proxies in this batch failed.');
                return { success: false, error: 'Could not find a fast proxy node at the moment. Try again.' };
            }
        } catch (e) {
            console.error('[ProxyManager] Error in auto proxy assignment:', e);
            return { success: false, error: e.message };
        }
    });

    ipcMain.handle('set-proxy', async (event, { brandId, proxyUrl }) => {
        try {
            const { session } = require('electron');
            const targetSession = session.fromPartition('persist:' + brandId);
            if (proxyUrl && proxyUrl.trim() !== '') {
                await targetSession.setProxy({ proxyRules: proxyUrl });
                console.log(`[Main] IPC: Applied proxy ${proxyUrl} to brand ${brandId}`);
            } else {
                await targetSession.setProxy({ proxyRules: 'direct://' });
                console.log(`[Main] IPC: Cleared proxy for brand ${brandId}`);
            }
            return { success: true };
        } catch (e) {
            console.error('[Main] Failed to set proxy via IPC:', e);
            return { success: false, error: e.message };
        }
    });

});














