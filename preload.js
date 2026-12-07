const { contextBridge, ipcRenderer, desktopCapturer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
    onAppPermissionRequest: (callback) => ipcRenderer.on('app-permission-request', (_event, data) => callback(data)),
    resolvePermission: (data) => ipcRenderer.invoke('resolve-permission', data),
    downloadMedia: (data) => ipcRenderer.invoke('download-media', data),
    getMediaInfo: (url, brandId) => ipcRenderer.invoke('get-media-info', { url, brandId }),
    onProgress: (callback) => ipcRenderer.on('download-progress', (_event, value) => callback(value)),

    // Data Persistence
    getUserData: () => ipcRenderer.invoke('get-user-data'),
    saveUserData: (data) => ipcRenderer.invoke('save-user-data', data),
    logActivity: (data) => ipcRenderer.invoke('log-activity', data),
    openPath: (path) => ipcRenderer.invoke('open-path', path),
    showInFolder: (path) => ipcRenderer.invoke('show-in-folder', path),
    pauseDownload: (downloadId) => ipcRenderer.invoke('pause-download', downloadId),
    cancelDownload: (downloadId) => ipcRenderer.invoke('cancel-download', downloadId),
    getDownloadHistory: () => ipcRenderer.invoke('get-download-history'),
    deleteDownloadHistory: (itemIds) => ipcRenderer.invoke('delete-download-history', itemIds),
    setProxy: (data) => ipcRenderer.invoke('set-proxy', data),
    autoAssignProxy: (brandId) => ipcRenderer.invoke('auto-assign-proxy', brandId),
    getPerformanceConfig: () => ipcRenderer.invoke('get-performance-config'),
    setPerformanceConfig: (patch) => ipcRenderer.invoke('set-performance-config', patch),
    restartApp: () => ipcRenderer.invoke('restart-app'),
    addUrlHistory: (entry) => ipcRenderer.invoke('add-url-history', entry),
    getUrlHistory: (filter) => ipcRenderer.invoke('get-url-history', filter),
    deleteUrlHistory: (itemIds) => ipcRenderer.invoke('delete-url-history', itemIds),
    getWebviewPreloadURL: () => ipcRenderer.invoke('get-webview-preload-url'),
    setWebviewBackgroundThrottling: (data) => ipcRenderer.invoke('set-webview-background-throttling', data),
    setMobileEmulation: (data) => ipcRenderer.invoke('set-mobile-emulation', data),

    // Privacy / Shields / Memory Saver / Updates
    getPrivacySettings: () => ipcRenderer.invoke('get-privacy-settings'),
    setPrivacySettings: (patch) => ipcRenderer.invoke('set-privacy-settings', patch),
    getShieldStats: () => ipcRenderer.invoke('get-shield-stats'),
    setSiteShieldRule: (data) => ipcRenderer.invoke('set-site-shield-rule', data),
    getSitePermissions: () => ipcRenderer.invoke('get-site-permissions'),
    setSitePermission: (data) => ipcRenderer.invoke('set-site-permission', data),
    checkForUpdates: () => ipcRenderer.invoke('check-for-updates'),
    quitAndInstall: () => ipcRenderer.invoke('quit-and-install'),
    onPrivacySettingsChange: (callback) => {
        const handler = (_event, data) => callback(data);
        ipcRenderer.on('privacy-settings-changed', handler);
        return () => ipcRenderer.removeListener('privacy-settings-changed', handler);
    },
    onShieldStats: (callback) => {
        const handler = (_event, data) => callback(data);
        ipcRenderer.on('shield-stats', handler);
        return () => ipcRenderer.removeListener('shield-stats', handler);
    },
    onUpdateStatus: (callback) => {
        const handler = (_event, data) => callback(data);
        ipcRenderer.on('update-status', handler);
        return () => ipcRenderer.removeListener('update-status', handler);
    },
    openUrlInProfile: (url, brandId) => ipcRenderer.invoke('open-url-in-profile', { url, brandId }),
    savePasswordEntry: (entry) => ipcRenderer.invoke('save-password-entry', entry),
    getPasswordEntries: (filter) => ipcRenderer.invoke('get-password-entries', filter),
    deletePasswordEntry: (id) => ipcRenderer.invoke('delete-password-entry', id),
    onContextMenuOpenTab: (callback) => {
        const handler = (event, data) => callback(data);
        ipcRenderer.on('context-menu-open-tab', handler);
        return () => ipcRenderer.removeListener('context-menu-open-tab', handler);
    },
    onOpenProfileWorkspace: (callback) => {
        const handler = (event, data) => callback(data);
        ipcRenderer.on('open-profile-workspace', handler);
        return () => ipcRenderer.removeListener('open-profile-workspace', handler);
    },
    // Listeners (Wrapped to return cleanups for React)
    onDownloadStart: (callback) => {
        const handler = (event, data) => callback(data);
        ipcRenderer.on('download-start', handler);
        return () => ipcRenderer.removeListener('download-start', handler);
    },
    onDownloadProgress: (callback) => {
        const handler = (event, data) => callback(data);
        ipcRenderer.on('download-progress', handler);
        return () => ipcRenderer.removeListener('download-progress', handler);
    },
    onDownloadComplete: (callback) => {
        const handler = (event, data) => callback(data);
        ipcRenderer.on('download-complete', handler);
        return () => ipcRenderer.removeListener('download-complete', handler);
    },
    onDownloadError: (callback) => {
        const handler = (event, data) => callback(data);
        ipcRenderer.on('download-error', handler);
        return () => ipcRenderer.removeListener('download-error', handler);
    },
    startDrag: (path) => ipcRenderer.invoke('ondragstart', path),
    uploadBrandLogo: (data) => ipcRenderer.invoke('upload-brand-logo', data),

    // Gallery
    getGalleryFiles: (brandName) => ipcRenderer.invoke('get-gallery-files', brandName),
    deleteGalleryFile: (path) => ipcRenderer.invoke('delete-gallery-file', path),

    // Screen Recording (for Caption export)
    getDesktopSources: async () => {
        const sources = await desktopCapturer.getSources({
            types: ['window', 'screen'],
            thumbnailSize: { width: 0, height: 0 }
        });
        return sources.map(s => ({ id: s.id, name: s.name }));
    },

    // Caption Export Window
    openCaptionExportWindow: (data) => ipcRenderer.invoke('open-caption-export-window', data),
    closeCaptionExportWindow: () => ipcRenderer.invoke('close-caption-export-window'),
    getCaptionWindowSource: () => ipcRenderer.invoke('get-caption-window-source'),

    // New Downloader Flow
    onRequestDownloadOptions: (callback) => ipcRenderer.on('request-download-options', (event, data) => callback(data)),
    startProcessedDownload: (data) => ipcRenderer.invoke('start-processed-download', data),

    // Smart Import
    openFileDialog: (opts) => ipcRenderer.invoke('open-file-dialog', opts || {}),
    importMedia: (data) => ipcRenderer.invoke('import-media', data),

    // Blast Upload
    setNextUpload: (data) => ipcRenderer.invoke('set-next-upload', data),
    armBlastUpload: (filePath) => ipcRenderer.invoke('arm-blast-upload', filePath),
    injectFileCDP: (data) => ipcRenderer.invoke('inject-file-cdp', data),
    getGhostFile: (filePath) => ipcRenderer.invoke('get-ghost-file', filePath),

    // =====================================================
    // ANALYTICS ENGINE APIs
    // =====================================================

    // Snapshot Management
    analyticsAddSnapshot: (data) => ipcRenderer.invoke('analytics-add-snapshot', data),
    analyticsGetSnapshots: (data) => ipcRenderer.invoke('analytics-get-snapshots', data),

    // Content Performance
    analyticsAddContent: (data) => ipcRenderer.invoke('analytics-add-content', data),
    analyticsGetContent: (data) => ipcRenderer.invoke('analytics-get-content', data),

    // YouTube Analytics
    analyticsAddYouTube: (data) => ipcRenderer.invoke('analytics-add-youtube', data),

    // Correlations & Insights
    analyticsGetCorrelations: (data) => ipcRenderer.invoke('analytics-get-correlations', data),

    // Charts & Dashboard
    analyticsGetGrowthChart: (data) => ipcRenderer.invoke('analytics-get-growth-chart', data),
    analyticsGetDashboard: (data) => ipcRenderer.invoke('analytics-get-dashboard', data),

    // Full Export
    analyticsExportDB: () => ipcRenderer.invoke('analytics-export-db'),

    // =====================================================
    // CONTENT JOURNAL / MANUAL AUDIT SYSTEM
    // =====================================================
    saveAuditLog: (entry) => ipcRenderer.invoke('save-audit-log', entry),
    getAuditLogs: () => ipcRenderer.invoke('get-audit-logs'),
    deleteAuditLog: (logId) => ipcRenderer.invoke('delete-audit-log', logId),

    // =====================================================
    // NOTES
    // =====================================================
    getNotes: (brandId) => ipcRenderer.invoke('get-notes', brandId),
    saveNote: (note) => ipcRenderer.invoke('save-note', note),
    deleteNote: (noteId) => ipcRenderer.invoke('delete-note', noteId),
    moveNote: (noteId, targetBrandId, targetBrandName) => ipcRenderer.invoke('move-note', noteId, targetBrandId, targetBrandName),
    exportNotePdf: (payload) => ipcRenderer.invoke('export-note-pdf', payload),
});
