import React, { useState, useRef, useEffect } from 'react';
import BrowserControlBar from './BrowserControlBar';
import DownloaderTab from './DownloaderTab';
import NotesEditor from './NotesEditor';
import { Facebook, Instagram, Youtube, Layers, Plus, Minus, Globe, X, Download, Loader2, Volume2, VolumeX, Trash2, Save, ExternalLink, RefreshCw, Pencil, Copy, Check, MoreVertical, ArrowRight, ArrowLeft, ArrowUp, ArrowDown, ChevronDown } from 'lucide-react';
import { logActivity } from '../utils/activityLog';

// Real Android phone User-Agent used only in "Mobile Mode". Version kept in step
// with Electron's Chromium major (148) so it doesn't look like an ancient build.
const MOBILE_USER_AGENT = 'Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/148.0.0.0 Mobile Safari/537.36';

const BrandWorkspace = ({ brand, allBrands = [], openLinkRequest, onOpenSettings, onOpenDownloads, onPlayingStateChange, isSidebarExpanded, setIsSidebarExpanded, compactTabsOnlyIcons = false, isWorkspaceActive = true, privacySettings = null, shieldStats = null }) => {
  // 1. States (ALL at the top to avoid ReferenceErrors)
  const [recentDownloads, setRecentDownloads] = useState([]);
  const [activeDownload, setActiveDownload] = useState(null);
  const [showDownloadMenu, setShowDownloadMenu] = useState(false);
  const [showNotes, setShowNotes] = useState(false);
  const [showDownloaderPanel, setShowDownloaderPanel] = useState(false);
  const [downloaderInitialUrl, setDownloaderInitialUrl] = useState('');
  const [downloaderPanelKey, setDownloaderPanelKey] = useState(0);

  // -- Content Journal States
  const [showJournal, setShowJournal] = useState(false);
  const [journalLogs, setJournalLogs] = useState([]);
  const [loadingJournal, setLoadingJournal] = useState(false);
  const [journalLinks, setJournalLinks] = useState(['']);
  const [journalVerdict, setJournalVerdict] = useState('avg');
  const [journalNotes, setJournalNotes] = useState('');
  const [savingJournal, setSavingJournal] = useState(false);
  const [copiedLinks, setCopiedLinks] = useState({});
  const [journalMenuOpen, setJournalMenuOpen] = useState(null);
  const [journalMoveMenu, setJournalMoveMenu] = useState(null);
  const [editingJournalId, setEditingJournalId] = useState(null);
  const faviconCacheRef = useRef({});

  const [activeTab, setActiveTabState] = useState(() => {
    const saved = localStorage.getItem(`activeTab-${brand.id}`);
    return saved || 'facebook';
  });

  // Default tabs
  const defaultTabs = [
    { id: 'facebook', icon: Facebook, label: 'Facebook', url: 'https://facebook.com', isFixed: true },
    { id: 'instagram', icon: Instagram, label: 'Instagram', url: 'https://instagram.com', isFixed: true },
    { id: 'youtube', icon: Youtube, label: 'YouTube', url: 'https://youtube.com', isFixed: true }
  ];

  const [tabs, setTabs] = useState(() => {
    const savedTabsJSON = localStorage.getItem(`savedTabs_${brand.id}`);
    // Migration: Re-hydrate icons properly or merge with defaults
    let initialTabs = savedTabsJSON ? JSON.parse(savedTabsJSON) : defaultTabs;
    // Migration: remove legacy Gallery tab entries from saved layouts
    initialTabs = initialTabs.filter(t => t.id !== 'gallery');
    if (initialTabs.length === 0) initialTabs = defaultTabs;

    return initialTabs.map(t => {
      // Re-attach icons based on ID (Fix for JSON serialization loss)
      const defaultMatch = defaultTabs.find(dt => dt.id === t.id);
      if (defaultMatch) {
        t.icon = defaultMatch.icon;
      } else {
        t.icon = Globe; // Default for custom tabs
      }

      const savedUrl = localStorage.getItem(`lastUrl_${brand.id}_${t.id}`);
      return savedUrl ? { ...t, url: savedUrl } : t;
    });
  });

  const [mobileModes, setMobileModes] = useState({});
  const [mutedStates, setMutedStates] = useState({});
  const [tabVolumes, setTabVolumes] = useState(() => {
    try {
      const saved = localStorage.getItem(`tabVolumes_${brand.id}`);
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });
  const [tabZoomLevels, setTabZoomLevels] = useState(() => {
    try {
      const saved = localStorage.getItem(`tabZoomLevels_${brand.id}`);
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });

  const [showZoomUi, setShowZoomUi] = useState(false);
  const zoomUiTimeoutRef = useRef(null);

  const triggerZoomUi = () => {
    setShowZoomUi(true);
    if (zoomUiTimeoutRef.current) clearTimeout(zoomUiTimeoutRef.current);
    zoomUiTimeoutRef.current = setTimeout(() => {
      setShowZoomUi(false);
    }, 2500);
  };

  const [navStates, setNavStates] = useState({});
  const [playingVideo, setPlayingVideo] = useState(null);
  const [history, setHistory] = useState([]);
  const [isScanning, setIsScanning] = useState(false);
  const [isSplitView, setIsSplitView] = useState(() => {
    try {
      const savedActive = localStorage.getItem(`activeTab-${brand.id}`);
      const savedSplitRaw = localStorage.getItem(`splitTabs_${brand.id}`);
      const savedSplit = savedSplitRaw ? JSON.parse(savedSplitRaw) : [];
      const valid = Array.isArray(savedSplit) ? savedSplit.filter(id => id !== 'gallery') : [];
      return savedActive === 'splitview' && valid.length >= 2;
    } catch {
      return false;
    }
  });
  const [splitViewTabs, setSplitViewTabs] = useState(() => {
    const saved = localStorage.getItem(`splitTabs_${brand.id}`);
    const parsed = saved ? JSON.parse(saved) : [];
    return parsed.filter(id => id !== 'gallery');
  });
  const [showSplitMenu, setShowSplitMenu] = useState(false);
  const splitMenuRef = useRef(null);
  const [splitZoom, setSplitZoom] = useState({});
  const [splitRatio, setSplitRatio] = useState(55);
  const [isSplitDragging, setIsSplitDragging] = useState(false);
  const splitDragRef = useRef(false);
  const splitContainerRef = useRef(null);
  const splitRafRef = useRef(null);
  const lastActiveAtRef = useRef({});
  const [perfMode, setPerfMode] = useState(() => {
    try {
      const m = localStorage.getItem('smm_perf_mode');
      return m === 'balanced' ? 'balanced' : 'turbo';
    } catch {
      return 'turbo';
    }
  });


  const webviewRefs = useRef({});
  const mountedWebviewSrcRef = useRef({});
  const webviewCleanupRef = useRef({});
  const persistTimersRef = useRef({});
  const lastHistoryWriteRef = useRef({});
  const downloadProgressBufferRef = useRef({});
  const downloadProgressFlushRef = useRef(null);
  const crashReloadStateRef = useRef({});
  const [webviewEpochs, setWebviewEpochs] = useState({});

    
  // =====================================================
  // GLOBAL MEDIA SHORTCUTS INTERCEPTOR
  // =====================================================
  useEffect(() => {
    const handleGlobalKeyDown = (e) => {
      // Don't intercept if no active webview
      if (!activeTab || !webviewRefs.current[activeTab]) return;

        // FIX: Trigger if Notes are OPEN, user doesn't have to click inside.
        if (!showJournal || !showNotes) return;
        
        // But don't intercept if they happen to be typing in an input field (URL bar, etc.)
        if (['INPUT', 'TEXTAREA'].includes(e.target.tagName)) return;

      try {
        const shortcuts = JSON.parse(localStorage.getItem('smm_media_shortcuts')) || { playPause: 'Shift+Space', forward: 'Shift+o', rewind: 'Shift+i' };
        
        let parts = [];
        if (e.ctrlKey) parts.push('Ctrl');
        if (e.altKey) parts.push('Alt');
        if (e.shiftKey) parts.push('Shift');
        if (e.metaKey) parts.push('Meta');
        
        let keyName = e.key === ' ' ? 'Space' : e.key;
        if (keyName.length === 1 && /[a-zA-Z]/.test(keyName)) {
          keyName = keyName.toLowerCase();
        }
        parts.push(keyName);
        const combo = parts.join('+');

        let jsToExecute = null;
        if (combo === shortcuts.playPause) {
          jsToExecute = "try { const v = document.querySelector('video'); if(v) { v.paused ? v.play() : v.pause(); } } catch(err){}";
        } else if (combo === shortcuts.forward) {
          jsToExecute = "try { const v = document.querySelector('video'); if(v) { v.currentTime += 10; } } catch(err){}";
        } else if (combo === shortcuts.rewind) {
          jsToExecute = "try { const v = document.querySelector('video'); if(v) { v.currentTime -= 10; } } catch(err){}";
        }

        if (jsToExecute) {
          e.preventDefault();
          e.stopPropagation();
          webviewRefs.current[activeTab].executeJavaScript(jsToExecute);
        }
      } catch (err) {
        // ignore parsing errors
      }
    };

    // Use capture phase to intercept BEFORE tiptap editor consumes it
    window.addEventListener('keydown', handleGlobalKeyDown, true);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown, true);
  }, [activeTab, showJournal, showNotes]);

  const handleResolvePermission = (tabId, requestId, isAllowed, remember = false) => {
      if (window.electronAPI?.resolvePermission) {
          window.electronAPI.resolvePermission({ requestId, isAllowed, remember });
      }
      setPermissionRequests(prev => {
          const next = {...prev};
          if (next[tabId]) {
              next[tabId] = next[tabId].filter(r => r.requestId !== requestId);
          }
          return next;
      });
  };

  useEffect(() => {
      if (window.electronAPI?.onAppPermissionRequest && !window._permListener) {
          window._permListener = true;
          window.electronAPI.onAppPermissionRequest((data) => {
              document.dispatchEvent(new CustomEvent('new-permission-request', { detail: data }));
          });
      }
      
      const handleNewReq = (e) => {
          const data = e.detail;
          let targetTabId = null;
          Object.entries(webviewRefs.current).forEach(([tid, wv]) => {
            try {
              if (wv && typeof wv.getWebContentsId === 'function' && wv.getWebContentsId() === data.webContentsId) {
                targetTabId = tid;
              }
            } catch(err) {}
          });
          
          if (targetTabId) {
              setPermissionRequests(prev => ({ ...prev, [targetTabId]: [...(prev[targetTabId] || []), data] }));
          }
      };
      
      document.addEventListener('new-permission-request', handleNewReq);
      return () => document.removeEventListener('new-permission-request', handleNewReq);
  }, []);

  useEffect(() => {
    const syncPerfMode = () => {
      try {
        const m = localStorage.getItem('smm_perf_mode');
        setPerfMode(m === 'balanced' ? 'balanced' : 'turbo');
      } catch (_) { }
    };
    const onStorage = (e) => {
      if (!e || e.key === 'smm_perf_mode') syncPerfMode();
    };
    const onCustom = () => syncPerfMode();
    window.addEventListener('storage', onStorage);
    window.addEventListener('smm-perf-mode-changed', onCustom);
    return () => {
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('smm-perf-mode-changed', onCustom);
    };
  }, []);

  // Track URL and Loading state for EACH tab ID
  // Seed from restored tabs so restart opens exact last URL (e.g. studio.youtube.com).
  const [permissionRequests, setPermissionRequests] = useState({});
  // Memory Saver: pinned tabs never sleep; discarded tabs are freed and reload on activation.
  const [pinnedTabs, setPinnedTabs] = useState(() => {
    try { return JSON.parse(localStorage.getItem(`smm-pinned-tabs-${brand.id}`) || '[]'); } catch (_) { return []; }
  });
  const [discardedTabs, setDiscardedTabs] = useState({});
  const discardedRef = useRef({});
  discardedRef.current = discardedTabs;
  const [tabStates, setTabStates] = useState(() => {
    const seeded = {};
    (tabs || []).forEach((t) => {
      seeded[t.id] = { url: t.url || '', loading: false };
    });
    return seeded;
  });

  const debouncePersist = (key, fn, delay = 350) => {
    if (persistTimersRef.current[key]) clearTimeout(persistTimersRef.current[key]);
    persistTimersRef.current[key] = setTimeout(() => {
      try { fn(); } finally { delete persistTimersRef.current[key]; }
    }, delay);
  };

  // Persist last URLs (debounced) to reduce localStorage write pressure.
  useEffect(() => {
    if (!tabStates) return;
    debouncePersist(`tabStates-${brand.id}`, () => {
      Object.entries(tabStates).forEach(([tabId, state]) => {
        const u = String(state?.url || '').trim();
        if (u) localStorage.setItem(`lastUrl_${brand.id}_${tabId}`, u);
      });
    }, 280);
  }, [tabStates, brand.id]);

  const [playingTabs, setPlayingTabs] = useState({});
  const [contextMenu, setContextMenu] = useState(null);
  const makeTabId = () => `tab-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const activeTabRef = useRef(activeTab);
  const tabsRef = useRef(tabs);
  const tabSwitchIntentRef = useRef(0);

  // Latest mobile-mode map, readable from webview event handlers (which are
  // attached once and would otherwise close over a stale state value).
  const mobileModesRef = useRef(mobileModes);
  mobileModesRef.current = mobileModes;

  // Apply / clear phone emulation for a webview guest.
  // The mobile UA comes from the <webview useragent> attribute; the main process
  // adds touch + a matching UA override (Client Hints) so sites serve their true
  // mobile layout. Device metrics are left alone on purpose so Ctrl + mouse-wheel
  // zoom keeps working.
  const applyMobileEmulation = (wv, enabled) => {
    try {
      if (!wv || !window.electronAPI?.setMobileEmulation) return;
      const id = typeof wv.getWebContentsId === 'function' ? wv.getWebContentsId() : null;
      if (!id) return;
      window.electronAPI.setMobileEmulation({ webContentsId: id, enabled: !!enabled });
    } catch (_) { }
  };

  // Keep phone emulation in sync when the window/frame is resized.
  useEffect(() => {
    const onResize = () => {
      Object.entries(webviewRefs.current || {}).forEach(([tabId, wv]) => {
        if (mobileModesRef.current[tabId]) applyMobileEmulation(wv, true);
      });
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Latest visibility/active info for throttling decisions inside webview listeners.
  // Declared after playingTabs so there is no temporal-dead-zone access on first render.
  const throttlingStateRef = useRef({ isWorkspaceActive, activeTab, isSplitView, splitViewTabs, playingTabs });
  throttlingStateRef.current = { isWorkspaceActive, activeTab, isSplitView, splitViewTabs, playingTabs };
  const shouldThrottleTab = (tabId) => {
    const s = throttlingStateRef.current;
    if (!s.isWorkspaceActive || s.playingTabs?.[tabId]) return false;
    return (s.isSplitView ? s.splitViewTabs : [s.activeTab]).includes(tabId);
  };

  // Snapshot used by the Memory Saver interval (keeps the timer stable across renders).
  const memoryStateRef = useRef({});
  memoryStateRef.current = {
    activeTab, isSplitView, splitViewTabs, playingTabs, pinnedTabs, tabStates, tabs,
    lastActiveAt: lastActiveAtRef.current
  };

  useEffect(() => {
    activeTabRef.current = activeTab;
    if (activeTab && activeTab !== 'splitview') {
      lastActiveAtRef.current[activeTab] = Date.now();
    }
    if (activeTab === 'splitview') {
      const now = Date.now();
      (splitViewTabs || []).forEach((id) => { lastActiveAtRef.current[id] = now; });
    }
  }, [activeTab, splitViewTabs]);

  useEffect(() => {
    tabsRef.current = tabs;
  }, [tabs]);

  useEffect(() => {
    return () => {
      if (downloadProgressFlushRef.current) {
        try { clearTimeout(downloadProgressFlushRef.current); } catch (_) { }
        downloadProgressFlushRef.current = null;
      }
      Object.values(persistTimersRef.current || {}).forEach((t) => {
        try { clearTimeout(t); } catch (_) { }
      });
      persistTimersRef.current = {};
      Object.values(webviewCleanupRef.current || {}).forEach((fn) => {
        try { if (typeof fn === 'function') fn(); } catch (_) { }
      });
      webviewCleanupRef.current = {};
    };
  }, []);

  useEffect(() => {
    debouncePersist(`tabVolumes-${brand.id}`, () => {
      localStorage.setItem(`tabVolumes_${brand.id}`, JSON.stringify(tabVolumes));
    }, 300);
  }, [tabVolumes, brand.id]);
  useEffect(() => {
    debouncePersist(`tabZoomLevels-${brand.id}`, () => {
      localStorage.setItem(`tabZoomLevels_${brand.id}`, JSON.stringify(tabZoomLevels));
    }, 300);
  }, [tabZoomLevels, brand.id]);

  useEffect(() => {
    const isPlaying = Object.values(playingTabs).some(p => p);
    if (onPlayingStateChange) onPlayingStateChange(brand.id, isPlaying);
  }, [playingTabs, onPlayingStateChange]);

  // Electron webviews stay "visible" even when the host hides them with display:none,
  // so apply throttling explicitly. Active/audio tabs keep full speed.
  useEffect(() => {
    const api = window.electronAPI;
    if (!api?.setWebviewBackgroundThrottling) return;
    Object.entries(webviewRefs.current).forEach(([tabId, wv]) => {
      try {
        const id = typeof wv?.getWebContentsId === 'function' ? wv.getWebContentsId() : null;
        if (id) api.setWebviewBackgroundThrottling({ webContentsId: id, allowed: shouldThrottleTab(tabId) });
      } catch (_) { }
    });
  }, [isWorkspaceActive, activeTab, isSplitView, splitViewTabs, playingTabs, tabs.length]);

  // 2. Effects
  useEffect(() => {
    const loadHistory = async () => {
      if (window.electronAPI?.getDownloadHistory) {
        const allHistory = await window.electronAPI.getDownloadHistory();
        const myHistory = allHistory.filter(h => h.brand === brand.name || h.brand === 'Native Browser');
        setRecentDownloads(myHistory);
      }
    };
    loadHistory();

    const cleanups = [];
    if (window.electronAPI) {
      if (window.electronAPI.onDownloadStart) {
        cleanups.push(window.electronAPI.onDownloadStart((data) => {
          console.log('[BrandWorkspace] download-start received:', data.brand, '| My brand:', brand.name);
          // Accept if: brand name matches, OR brand was unidentified (Native Browser), OR generic, OR brand wasn't detected
          if (data.brand === brand.name || data.brand === 'Native Browser' || data.brand === 'General' || !data.brand) {
            setRecentDownloads(prev => [data, ...prev]);
            setActiveDownload(data);
          }
        }));
      }

      if (window.electronAPI.onDownloadProgress) {
        cleanups.push(window.electronAPI.onDownloadProgress((data) => {
          downloadProgressBufferRef.current[data.id] = data;
          if (!downloadProgressFlushRef.current) {
            downloadProgressFlushRef.current = setTimeout(() => {
              const buffered = { ...downloadProgressBufferRef.current };
              downloadProgressBufferRef.current = {};
              downloadProgressFlushRef.current = null;
              const ids = new Set(Object.keys(buffered));
              setRecentDownloads(prev => prev.map(item => {
                if (!ids.has(String(item.id))) return item;
                return { ...item, ...buffered[item.id] };
              }));
              setActiveDownload(prev => {
                if (!prev) return prev;
                const next = buffered[prev.id];
                return next ? { ...prev, ...next } : prev;
              });
            }, 120);
          }
        }));
      }

      if (window.electronAPI.onDownloadComplete) {
        cleanups.push(window.electronAPI.onDownloadComplete((data) => {
          setRecentDownloads(prev => prev.map(item =>
            item.id === data.id ? {
              ...item,
              status: 'complete',
              progress: 100,
              filename: data.filename || item.filename,
              path: data.path,
              filePath: data.filePath
            } : item
          ));
          setActiveDownload(prev => prev && prev.id === data.id ? null : prev);
        }));
      }

      if (window.electronAPI.onDownloadError) {
        cleanups.push(window.electronAPI.onDownloadError((data) => {
          setRecentDownloads(prev => prev.map(item =>
            item.id === data.id ? { ...item, status: data?.status === 'canceled' ? 'canceled' : 'error', error: data.error } : item
          ));
          setActiveDownload(prev => prev && prev.id === data.id ? null : prev);
        }));
      }
    }

    const compactTabs = tabs.length >= 10;

    return () => {
      if (downloadProgressFlushRef.current) {
        clearTimeout(downloadProgressFlushRef.current);
        downloadProgressFlushRef.current = null;
      }
      downloadProgressBufferRef.current = {};
      cleanups.forEach(cleanup => {
        if (typeof cleanup === 'function') cleanup();
      });
    };
  }, [brand.name, brand.id]);

  // Handle Journal operations
  const loadJournalHistory = async () => {
    setLoadingJournal(true);
    try {
      if (window.electronAPI && window.electronAPI.getAuditLogs) {
        const historyRes = await window.electronAPI.getAuditLogs();
        const validRes = Array.isArray(historyRes) ? historyRes : [];
        const filtered = validRes.filter(log => log && (log.brandId === brand.id || !log.brandId));
        setJournalLogs(filtered);
      }
    } catch (err) {
      console.error("Error loading journal logs:", err);
      setJournalLogs([]);
    }
    setLoadingJournal(false);
  };

  useEffect(() => {
    if (showJournal) {
      loadJournalHistory();
    }
  }, [showJournal, brand.id]);

  const handleToggleJournal = () => {
    if (!showJournal) {
      if (isSidebarExpanded && setIsSidebarExpanded) {
        setIsSidebarExpanded(false); // Collapse sidebar if opening journal
      }
      setShowDownloaderPanel(false);
    }
    setShowJournal(!showJournal);
  };

  // Helper: get favicon URL from a link
  const getFaviconUrl = (url) => {
    try {
      const domain = new URL(url).hostname;
      return `https://www.google.com/s2/favicons?domain=${domain}&sz=32`;
    } catch { return null; }
  };

  const handleSaveJournalLog = async () => {
    if (!journalNotes.trim()) return alert("Notes are required!");
    setSavingJournal(true);
    const currentTab = tabs.find(t => t.id === activeTab);
    const platformName = currentTab ? (currentTab.name || currentTab.label) : 'website';
    const cleanedLinks = journalLinks.map(l => l.trim()).filter(Boolean);

    const entry = {
      platform: platformName.toLowerCase(),
      brandId: brand.id,
      brandName: brand.name,
      link: cleanedLinks[0] || '',
      links: cleanedLinks,
      verdict: journalVerdict,
      notes: journalNotes.trim()
    };

    if (window.electronAPI && window.electronAPI.saveAuditLog) {
      // If editing, delete the old entry first
      if (editingJournalId && window.electronAPI.deleteAuditLog) {
        await window.electronAPI.deleteAuditLog(editingJournalId);
      }
      const result = await window.electronAPI.saveAuditLog(entry);
      if (result.success) {
        logActivity('verdict_saved', `Verdict: ${journalVerdict.toUpperCase()} `, cleanedLinks[0] || brand.name || 'Post');
        setJournalLinks(['']);
        setJournalNotes('');
        setJournalVerdict('avg');
        setEditingJournalId(null);
        loadJournalHistory();
      }
    }
    setSavingJournal(false);
  };

  const handleDeleteJournalLog = async (logId) => {
    if (!confirm('Delete this audit log?')) return;
    try {
      if (window.electronAPI && window.electronAPI.deleteAuditLog) {
        await window.electronAPI.deleteAuditLog(logId);
        loadJournalHistory();
      }
    } catch (e) {
      console.error("Error deleting log", e);
    }
  };

  // Edit a journal log â€” fill the form with its data
  const handleEditJournalLog = (log) => {
    const allLinks = log.links && log.links.length > 0 ? log.links : (log.link ? [log.link] : ['']);
    setJournalLinks(allLinks.length > 0 ? allLinks : ['']);
    setJournalNotes(log.notes || '');
    setJournalVerdict(log.verdict || 'avg');
    setEditingJournalId(log.id);
    setJournalMenuOpen(null);
  };

  // Move journal log to another brand
  const handleMoveJournalLog = async (logId, targetBrandId) => {
    try {
      if (window.electronAPI && window.electronAPI.moveAuditLog) {
        await window.electronAPI.moveAuditLog(logId, targetBrandId);
      } else if (window.electronAPI && window.electronAPI.getAuditLogs && window.electronAPI.saveAuditLog && window.electronAPI.deleteAuditLog) {
        // Manual move: read all logs, find the one, update brandId, save to target, delete from source
        const allLogs = await window.electronAPI.getAuditLogs();
        const log = allLogs.find(l => l.id === logId);
        if (log) {
          const moved = { ...log, brandId: targetBrandId };
          await window.electronAPI.saveAuditLog(moved);
          await window.electronAPI.deleteAuditLog(logId);
        }
      }
      setJournalMenuOpen(null);
      setJournalMoveMenu(null);
      loadJournalHistory();
    } catch (e) {
      console.error('Error moving journal log:', e);
    }
  };

  const safeLogs = Array.isArray(journalLogs) ? journalLogs : [];
  const journalStats = {
    viral: safeLogs.filter(l => l?.verdict === 'viral').length,
    avg: safeLogs.filter(l => l?.verdict === 'avg').length,
    flop: safeLogs.filter(l => l?.verdict === 'flop').length
  };

  // Context Menu: Open Link/Image in New Tab (only for THIS brand's webviews)
  useEffect(() => {
    if (!window.electronAPI?.onContextMenuOpenTab) return;
    const cleanup = window.electronAPI.onContextMenuOpenTab((data) => {
      console.log('[ContextMenu] Open in new tab received:', data, 'My brand:', brand.id);

      // Handle both string (legacy) and object format
      const url = typeof data === 'string' ? data : data?.url;
      const brandId = typeof data === 'string' ? null : data?.brandId;

      // Only handle if this came from OUR brand's webview
      if (brandId && brandId !== brand.id) return;

      if (!url) {
        console.log('[ContextMenu] No URL received, ignoring');
        return;
      }

      const newId = makeTabId();
      const seededFavicon = getSeedFaviconFromUrl(url);
      const newTab = {
        id: newId,
        icon: Globe,
        label: 'Loading...',
        url: url,
        favicon: seededFavicon || undefined,
        isFixed: false
      };

      setTabs(prev => {
        const currentIndex = prev.findIndex(t => t.id === activeTabRef.current);
        const insertAt = currentIndex === -1 ? prev.length : currentIndex + 1;
        const updated = [...prev];
        updated.splice(insertAt, 0, newTab);
        return updated;
      });
      setTabStates(prev => ({ ...prev, [newId]: { url, loading: true } }));
      setActiveTab(newId);
    });
    const compactTabs = tabs.length >= 10;

    return () => { if (typeof cleanup === 'function') cleanup(); };
  }, [brand.id]);

  useEffect(() => {
    debouncePersist(`savedTabs-${brand.id}`, () => {
      localStorage.setItem(`savedTabs_${brand.id}`, JSON.stringify(tabs));
    }, 320);
  }, [tabs, brand.id]);

  // Backfill favicon for tabs that already have URL but missing icon
  useEffect(() => {
    setTabs(prevTabs => {
      let changed = false;
      const next = prevTabs.map((t) => {
        if (t?.favicon) return t;
        const candidateUrl = tabStates[t.id]?.url || t.url || '';
        if (!candidateUrl || candidateUrl === 'about:blank') return t;
        const seeded = getSeedFaviconFromUrl(candidateUrl);
        if (!seeded) return t;
        changed = true;
        return { ...t, favicon: seeded };
      });
      return changed ? next : prevTabs;
    });
  }, [tabStates, tabs.length]);

  // Save split tabs to localStorage
  useEffect(() => {
    debouncePersist(`splitTabs-${brand.id}`, () => {
      localStorage.setItem(`splitTabs_${brand.id}`, JSON.stringify(splitViewTabs));
    }, 320);
  }, [splitViewTabs, brand.id]);

  // Keep split selection valid when tabs are closed/removed.
  useEffect(() => {
    const validIds = new Set((tabs || []).map(t => t.id));
    setSplitViewTabs(prev => {
      const next = (prev || []).filter(id => validIds.has(id));
      return next.length === prev.length ? prev : next;
    });
    setSplitZoom(prev => {
      const keys = Object.keys(prev || {});
      if (keys.length === 0) return prev;
      const cleaned = {};
      keys.forEach(k => {
        if (validIds.has(k)) cleaned[k] = prev[k];
      });
      return Object.keys(cleaned).length === keys.length ? prev : cleaned;
    });
  }, [tabs]);

  useEffect(() => {
    if (isSplitView && splitViewTabs.length < 2) {
      setIsSplitView(false);
      if (activeTabRef.current === 'splitview') {
        setActiveTab(tabs[0]?.id);
      }
    }
  }, [isSplitView, splitViewTabs, tabs]);

  // Close split menu on outside click or webview focus
  useEffect(() => {
    if (!showSplitMenu) return;
    const handleClick = (e) => {
      if (splitMenuRef.current && !splitMenuRef.current.contains(e.target)) {
        setShowSplitMenu(false);
      }
    };
    // When user clicks inside a webview, window loses focus
    const handleBlur = () => setShowSplitMenu(false);
    document.addEventListener('mousedown', handleClick, true);
    document.addEventListener('click', handleClick, true);
    window.addEventListener('blur', handleBlur);
    const compactTabs = tabs.length >= 10;

    return () => {
      document.removeEventListener('mousedown', handleClick, true);
      document.removeEventListener('click', handleClick, true);
      window.removeEventListener('blur', handleBlur);
    };
  }, [showSplitMenu]);

  // Auto-zoom webviews when entering/exiting split view
  useEffect(() => {
    const applyZoom = () => {
      if (isSplitView) {
        splitViewTabs.forEach((tabId, idx) => {
          const wv = webviewRefs.current[tabId];
          if (wv && wv.setZoomFactor) {
            const defaultZoom = 0.65;
            const zoom = splitZoom[tabId] || defaultZoom;
            wv.setZoomFactor(zoom);
            if (!splitZoom[tabId]) {
              setSplitZoom(prev => ({ ...prev, [tabId]: zoom }));
            }
          }
        });
      } else {
        Object.keys(splitZoom).forEach(tabId => {
          const wv = webviewRefs.current[tabId];
          const normalZoom = Number(tabZoomLevels[tabId] ?? 1);
          if (wv && wv.setZoomFactor) wv.setZoomFactor(normalZoom);
        });
        if (Object.keys(splitZoom).length > 0) setSplitZoom({});
      }
    };
    // Small delay to let webviews mount
    const timer = setTimeout(applyZoom, 200);
    const compactTabs = tabs.length >= 10;

    return () => clearTimeout(timer);
  }, [isSplitView, splitViewTabs, splitZoom, tabZoomLevels]);

  const handleSplitZoom = (tabId, delta) => {
    setSplitZoom(prev => {
      const current = prev[tabId] || 0.65;
      const next = Math.round(Math.max(0.25, Math.min(1.5, current + delta)) * 100) / 100;
      const wv = webviewRefs.current[tabId];
      if (wv && wv.setZoomFactor) wv.setZoomFactor(next);
      return { ...prev, [tabId]: next };
    });
  };

  const handleTabZoom = (deltaOrReset) => {
    const tabId = activeTab;
    if (!tabId || tabId === 'splitview') return;
    const wv = webviewRefs.current[tabId];
    if (!wv || !wv.setZoomFactor) return;

    triggerZoomUi();

    if (deltaOrReset === 'reset') {
      wv.setZoomFactor(1);
      setTabZoomLevels(prev => ({ ...prev, [tabId]: 1 }));
    } else {
      setTabZoomLevels(prev => {
        const current = Number(prev[tabId] ?? 1);
        const next = Math.round(Math.max(0.25, Math.min(3, current + deltaOrReset)) * 100) / 100;
        wv.setZoomFactor(next);
        return { ...prev, [tabId]: next };
      });
    }
  };

  // --- SPLIT VIEW DRAG LOGIC ---
  useEffect(() => {
    const handleMouseMove = (e) => {
      if (!splitDragRef.current || !splitContainerRef.current) return;
      if (splitRafRef.current) return;
      splitRafRef.current = requestAnimationFrame(() => {
        if (!splitContainerRef.current) return;
        const rect = splitContainerRef.current.getBoundingClientRect();
        let ratio = ((e.clientX - rect.left) / rect.width) * 100;
        ratio = Math.max(30, Math.min(70, ratio));
        setSplitRatio(ratio);
        splitRafRef.current = null;
      });
    };
    const handleMouseUp = () => {
      if (splitDragRef.current) {
        splitDragRef.current = false;
        setIsSplitDragging(false);
        document.body.style.cursor = '';
        document.body.style.userSelect = '';
        if (splitRafRef.current) {
          cancelAnimationFrame(splitRafRef.current);
          splitRafRef.current = null;
        }
      }
    };
    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
    const compactTabs = tabs.length >= 10;

    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, []);



  useEffect(() => {
    const handleOutsideClick = () => {
      setShowDownloadMenu(false);
    };
    window.addEventListener('mousedown', handleOutsideClick);
    const compactTabs = tabs.length >= 10;

    return () => window.removeEventListener('mousedown', handleOutsideClick);
  }, [activeTab]);

  // 3. Handlers
  const isTabAlive = (tabId) => {
    if (!tabId) return false;
    return (tabsRef.current || []).some(t => t.id === tabId);
  };

  const setActiveTab = (tabId) => {
    if (!tabId) return;
    tabSwitchIntentRef.current = Date.now();
    activeTabRef.current = tabId;
    setActiveTabState(tabId);
    localStorage.setItem(`activeTab-${brand.id}`, tabId);
  };

  const setTabFavicon = (tabId, faviconUrl) => {
    if (!tabId || !faviconUrl) return;
    setTabs(prevTabs => {
      let changed = false;
      const next = prevTabs.map(t => {
        if (t.id === tabId && t.favicon !== faviconUrl) {
          changed = true;
          return { ...t, favicon: faviconUrl };
        }
        return t;
      });
      return changed ? next : prevTabs;
    });
  };

  const resolveFaviconFallbacks = (pageUrl) => {
    try {
      const parsed = new URL(pageUrl);
      const host = parsed.hostname;
      const origin = parsed.origin;
      if (!host || !origin) return null;
      return {
        host,
        direct: `${origin}/favicon.ico`,
        google: `https://www.google.com/s2/favicons?domain=${host}&sz=32`,
      };
    } catch (_) {
      return null;
    }
  };

  const ensureTabFavicon = (tabId, pageUrl, favicons = []) => {
    if (!tabId || !pageUrl) return;
    const resolved = resolveFaviconFallbacks(pageUrl);
    if (!resolved?.host) return;
    if (!faviconCacheRef.current) faviconCacheRef.current = {};
    const fromEvent = (favicons || []).find(Boolean);
    if (fromEvent) {
      faviconCacheRef.current[resolved.host] = fromEvent;
      setTabFavicon(tabId, fromEvent);
      return;
    }
    const cached = faviconCacheRef.current[resolved.host];
    if (cached) {
      setTabFavicon(tabId, cached);
      return;
    }
    // Prefer Google's favicon endpoint first (more reliable than /favicon.ico on modern sites).
    const fallback = resolved.google || resolved.direct;
    if (fallback) {
      faviconCacheRef.current[resolved.host] = fallback;
      setTabFavicon(tabId, fallback);
    }
  };

  const getSeedFaviconFromUrl = (pageUrl) => {
    const resolved = resolveFaviconFallbacks(pageUrl);
    return resolved?.google || resolved?.direct || '';
  };

  const moveSplitTab = (tabId, direction) => {
    setSplitViewTabs(prev => {
      const next = [...prev];
      const idx = next.indexOf(tabId);
      if (idx === -1) return prev;
      const n = next.length;
      const swap = (a, b) => {
        if (a < 0 || b < 0 || a >= n || b >= n) return;
        const t = next[a];
        next[a] = next[b];
        next[b] = t;
      };

      if (n === 2) {
        if ((direction === 'left' && idx === 1) || (direction === 'right' && idx === 0)) swap(0, 1);
        return next;
      }

      if (n === 3) {
        // Layout: [0]=left full, [1]=right top, [2]=right bottom
        if (direction === 'left' && (idx === 1 || idx === 2)) swap(0, idx);
        else if (direction === 'right' && idx === 0) swap(0, 1);
        else if (direction === 'up' && idx === 2) swap(1, 2);
        else if (direction === 'down' && idx === 1) swap(1, 2);
        return next;
      }

      if (n === 4) {
        // Grid: [0]=top-left [1]=top-right [2]=bottom-left [3]=bottom-right
        if (direction === 'left') {
          if (idx === 1) swap(1, 0);
          else if (idx === 3) swap(3, 2);
        } else if (direction === 'right') {
          if (idx === 0) swap(0, 1);
          else if (idx === 2) swap(2, 3);
        } else if (direction === 'up') {
          if (idx === 2) swap(2, 0);
          else if (idx === 3) swap(3, 1);
        } else if (direction === 'down') {
          if (idx === 0) swap(0, 2);
          else if (idx === 1) swap(1, 3);
        }
      }

      return next;
    });
  };

  const MOBILE_HOST_MAP = {
    'www.facebook.com': 'm.facebook.com',
    'web.facebook.com': 'm.facebook.com',
    'www.youtube.com': 'm.youtube.com',
  };
  const DESKTOP_HOST_MAP = {
    'm.facebook.com': 'www.facebook.com',
    'm.youtube.com': 'www.youtube.com',
  };
  const isMediaFocusedHost = (url) => {
    try {
      const host = new URL(String(url || '')).hostname.toLowerCase();
      return /(youtube\.com|youtu\.be|facebook\.com|instagram\.com|x\.com|twitter\.com|tiktok\.com|pinterest\.)/i.test(host);
    } catch (_) {
      return false;
    }
  };

  // Effect: Handle Mobile Mode State Changes

  const getSrcCacheKey = (tabId, isMobile) => `${tabId}::${isMobile ? 'mobile' : 'desktop'}`;

  // A discarded tab is reloaded from its saved URL when it becomes active again.
  const restoreDiscardedTab = (tabId) => {
    const url = discardedRef.current[tabId];
    if (!url) return;
    try {
      const wv = webviewRefs.current[tabId];
      const id = typeof wv?.getWebContentsId === 'function' ? wv.getWebContentsId() : null;
      if (id && window.electronAPI?.setWebviewBackgroundThrottling) {
        window.electronAPI.setWebviewBackgroundThrottling({ webContentsId: id, allowed: false });
      }
    } catch (_) { }
    mountedWebviewSrcRef.current[getSrcCacheKey(tabId, Boolean(mobileModes[tabId]))] = url;
    setDiscardedTabs(prev => { const next = { ...prev }; delete next[tabId]; return next; });
    setWebviewEpochs(prev => ({ ...prev, [tabId]: (prev[tabId] || 0) + 1 }));
  };

  useEffect(() => {
    try { localStorage.setItem(`smm-pinned-tabs-${brand.id}`, JSON.stringify(pinnedTabs)); } catch (_) { }
  }, [pinnedTabs, brand.id]);

  useEffect(() => {
    const visibleIds = activeTab === 'splitview' ? (splitViewTabs || []) : (activeTab ? [activeTab] : []);
    visibleIds.forEach(id => { if (discardedRef.current[id]) restoreDiscardedTab(id); });
  }, [activeTab, splitViewTabs]);

  // Brave-style Memory Saver: throttle idle tabs, then free them after a longer idle period.
  useEffect(() => {
    const cfg = privacySettings?.memorySaver || {};
    if (cfg.enabled === false) return;
    const sleepAfter = Number(cfg.sleepAfterMs) || 600000;
    const discardAfter = Number(cfg.discardAfterMs) || 1800000;
    const tick = () => {
      const s = memoryStateRef.current;
      const now = Date.now();
      const visibleIds = s.isSplitView ? (s.splitViewTabs || []) : (s.activeTab ? [s.activeTab] : []);
      s.tabs.forEach(t => {
        const id = t.id;
        if (visibleIds.includes(id) || (s.pinnedTabs || []).includes(id) || s.playingTabs?.[id]) return;
        const last = s.lastActiveAt[id] || 0;
        if (!last || now - last < sleepAfter) return;
        const wv = webviewRefs.current[id];
        const wcId = typeof wv?.getWebContentsId === 'function' ? wv.getWebContentsId() : null;
        if (wcId && window.electronAPI?.setWebviewBackgroundThrottling) {
          try { window.electronAPI.setWebviewBackgroundThrottling({ webContentsId: wcId, allowed: true }); } catch (_) { }
        }
        if (now - last >= discardAfter && !discardedRef.current[id]) {
          const url = s.tabStates[id]?.url || t.url || '';
          if (!url || url === 'about:blank') return;
          setDiscardedTabs(prev => ({ ...prev, [id]: url }));
          setWebviewEpochs(prev => ({ ...prev, [id]: (prev[id] || 0) + 1 }));
        }
      });
    };
    const timer = setInterval(tick, 20000);
    return () => clearInterval(timer);
  }, [privacySettings?.memorySaver?.enabled, privacySettings?.memorySaver?.sleepAfterMs, privacySettings?.memorySaver?.discardAfterMs]);

  const handleToggleMobile = () => {
    const tabId = activeTab;
    const isCurrentlyMobile = mobileModes[tabId];
    const newMode = !isCurrentlyMobile;
    const wv = webviewRefs.current[tabId];
    const stateUrl = tabStates[tabId]?.url;
    const liveUrl = wv?.getURL?.();
    const fallbackUrl = tabsRef.current?.find(t => t.id === tabId)?.url;
    const currentUrl = stateUrl || liveUrl || fallbackUrl || 'about:blank';
    mountedWebviewSrcRef.current[getSrcCacheKey(tabId, isCurrentlyMobile)] = currentUrl;
    mountedWebviewSrcRef.current[getSrcCacheKey(tabId, newMode)] = currentUrl;

    // 1. Update UI State immediately
    setMobileModes(prev => ({ ...prev, [tabId]: newMode }));

    // 2. Async Webview Update
    setTimeout(() => {
      const wv = webviewRefs.current[tabId];
      if (wv) {
        // Safe host mapping using URL parser (no raw string replace)
        let newUrl = currentUrl;
        try {
          const parsed = new URL(currentUrl);
          const host = parsed.hostname.toLowerCase();
          if (newMode) {
            const mapped = MOBILE_HOST_MAP[host];
            if (mapped) parsed.hostname = mapped;
          } else {
            const mapped = DESKTOP_HOST_MAP[host];
            if (mapped) parsed.hostname = mapped;
          }
          newUrl = parsed.toString();
        } catch (_) {
          newUrl = currentUrl;
        }

        // 3. Load only when URL transformation is needed.
        // Avoid forced reload on same URL to prevent autoplay/session-resume side effects.
        if (newUrl !== currentUrl) {
          mountedWebviewSrcRef.current[getSrcCacheKey(tabId, newMode)] = newUrl;
          wv.loadURL(newUrl);
        }
      }
    }, 100);
  };

  const handleToggleMute = () => {
    const wv = webviewRefs.current[activeTab];
    const isMuted = !mutedStates[activeTab];
    setMutedStates(prev => ({ ...prev, [activeTab]: isMuted }));
    if (wv) {
      wv.setAudioMuted(isMuted);
    }
  };

  const applyTabVolumeToWebview = (tabId, volumePercent) => {
    const wv = webviewRefs.current[tabId];
    if (!wv) return;
    const clamped = Math.max(0, Math.min(100, Number(volumePercent) || 0));
    const maybeUrl = tabStates[tabId]?.url || tabsRef.current?.find(t => t.id === tabId)?.url || '';
    if (!isMediaFocusedHost(maybeUrl) && clamped === 100) return;
    const normalized = (clamped / 100).toFixed(2);
    wv.executeJavaScript(`
      (function() {
        window.__smmTabVolume = ${normalized};
        const ensureMediaSynced = (el) => {
          if (!el) return;
          try {
            const target = Number(window.__smmTabVolume);
            if (!isFinite(target)) return;
            if (Math.abs((Number(el.volume) || 0) - target) > 0.01) {
              window.__smmApplyingVolume = true;
              el.volume = target;
              window.__smmApplyingVolume = false;
            }
          } catch (e) {}
        };
        const bindMedia = (el) => {
          if (!el || el.__smmBoundVolumeSyncV2) return;
          el.__smmBoundVolumeSyncV2 = true;
          const onAny = () => ensureMediaSynced(el);
          try {
            el.addEventListener('play', onAny, true);
            el.addEventListener('loadedmetadata', onAny, true);
            el.addEventListener('canplay', onAny, true);
            el.addEventListener('volumechange', () => {
              if (window.__smmApplyingVolume) return;
              ensureMediaSynced(el);
            }, true);
          } catch (e) {}
        };
        const applyVolume = () => {
          const media = document.querySelectorAll('video, audio');
          media.forEach((el) => {
            bindMedia(el);
            ensureMediaSynced(el);
          });
        };
        applyVolume();
        if (!window.__smmTabVolumeObserver && window.MutationObserver && document.documentElement) {
          window.__smmTabVolumeObserver = new MutationObserver(applyVolume);
          window.__smmTabVolumeObserver.observe(document.documentElement, { childList: true, subtree: true });
        }
      })();
    `).catch(() => { });
  };

  const handleTabVolumeChange = (tabId, nextVolume) => {
    const clamped = Math.max(0, Math.min(100, Number(nextVolume) || 0));
    setTabVolumes(prev => ({ ...prev, [tabId]: clamped }));
    applyTabVolumeToWebview(tabId, clamped);
    const wv = webviewRefs.current[tabId];
    if (wv && clamped === 0) {
      wv.setAudioMuted(true);
      setMutedStates(prev => ({ ...prev, [tabId]: true }));
      return;
    }
    if (mutedStates[tabId] && clamped > 0) {
      setMutedStates(prev => ({ ...prev, [tabId]: false }));
      if (wv) wv.setAudioMuted(false);
    }
  };

  const handleTabMuteToggle = (e, tabId) => {
    e.stopPropagation(); // prevent tab select
    const wv = webviewRefs.current[tabId];
    const isMuted = !mutedStates[tabId];
    setMutedStates(prev => ({ ...prev, [tabId]: isMuted }));
    if (wv) {
      wv.setAudioMuted(isMuted);
    }
  };

  // Helper to update specific tab state
  const updateTabState = (tabId, updates) => {
    if (!isTabAlive(tabId)) return;
    setTabStates(prev => {
      const current = prev[tabId] || { url: '', loading: false };
      let changed = false;
      for (const [k, v] of Object.entries(updates || {})) {
        if (current[k] !== v) { changed = true; break; }
      }
      if (!changed) return prev;
      return {
        ...prev,
        [tabId]: { ...current, ...updates }
      };
    });
  };

  // Keep each webview mount source stable to avoid src rebind reloads on SPA navigations.
  const getStableWebviewSrc = (tabId, isMobileMode, nextUrl) => {
    const key = getSrcCacheKey(tabId, Boolean(isMobileMode));
    const desired = nextUrl || 'about:blank';
    if (!mountedWebviewSrcRef.current[key]) {
      mountedWebviewSrcRef.current[key] = desired;
    } else {
      const hasMountedWebview = Boolean(webviewRefs.current[tabId]);
      // If this tab is still on dashboard (no webview mounted yet), allow cache to move off about:blank.
      if (!hasMountedWebview && mountedWebviewSrcRef.current[key] !== desired) {
        mountedWebviewSrcRef.current[key] = desired;
      }
    }
    return mountedWebviewSrcRef.current[key];
  };

  // Helper: Insert a new tab right after the currently active tab
  const insertTabAfterActive = (newTab, preferredTabId = null) => {
    setTabs(prev => {
      const anchorTabId = preferredTabId || activeTabRef.current;
      const currentIndex = prev.findIndex(t => t.id === anchorTabId);
      const insertAt = currentIndex === -1 ? prev.length : currentIndex + 1;
      const updated = [...prev];
      updated.splice(insertAt, 0, newTab);
      return updated;
    });
  };

  const openUrlInWorkspaceTab = (url) => {
    if (!url) return;
    const normalized = /^https?:\/\//i.test(url) ? url : ('https://' + String(url).trim());
    const newId = makeTabId();
    const seededFavicon = getSeedFaviconFromUrl(normalized);
    const newTab = { id: newId, icon: Globe, label: 'Loading...', url: normalized, favicon: seededFavicon || undefined, isFixed: false };
    insertTabAfterActive(newTab, activeTabRef.current);
    setTabStates(prev => ({ ...prev, [newId]: { url: normalized, loading: true } }));
    setActiveTab(newId);
  };

  const handleAddTab = () => {
    const newId = makeTabId();
    const newTab = {
      id: newId,
      icon: Globe,
      label: 'New Tab',
      url: 'about:blank',
      isFixed: false
    };

    setTabs(prev => [...prev, newTab]);
    setTabStates(prev => ({ ...prev, [newId]: { url: '', loading: false } }));
    setActiveTab(newId);
  };

  const handleCloseTab = (e, tabId) => {
    e.stopPropagation(); // Prevent switching to the tab we are closing

    const currentTabs = tabsRef.current || [];
    // Don't close the very last tab — prevents black screen crash
    if (currentTabs.length <= 1) return;

    const newTabs = currentTabs.filter(t => t.id !== tabId);
    if (newTabs.length === 0) return;
    setTabs(newTabs);
    tabsRef.current = newTabs;

    setTabStates(prev => {
      const next = { ...prev };
      delete next[tabId];
      return next;
    });
    setNavStates(prev => {
      const next = { ...prev };
      delete next[tabId];
      return next;
    });
    setMutedStates(prev => {
      const next = { ...prev };
      delete next[tabId];
      return next;
    });
    setPlayingTabs(prev => {
      const next = { ...prev };
      delete next[tabId];
      return next;
    });
    setMobileModes(prev => {
      const next = { ...prev };
      delete next[tabId];
      return next;
    });
    setTabVolumes(prev => {
      const next = { ...prev };
      delete next[tabId];
      return next;
    });
    setSplitViewTabs(prev => prev.filter(id => id !== tabId));
    setSplitZoom(prev => {
      if (!prev || !prev[tabId]) return prev;
      const next = { ...prev };
      delete next[tabId];
      return next;
    });
    setWebviewEpochs(prev => {
      if (!(tabId in prev)) return prev;
      const next = { ...prev };
      delete next[tabId];
      return next;
    });

    // Switch active if we closed the active one — go to LEFT tab
    if (activeTabRef.current === tabId) {
      const closedIndex = currentTabs.findIndex(t => t.id === tabId);
      // Pick the tab to the left if available, otherwise the one that shifted into this position
      const fallback = newTabs[Math.max(0, closedIndex - 1)]?.id || newTabs[0]?.id;
      if (fallback) setActiveTab(fallback);
    }

    // Clean up ref (optional but good practice)
    if (webviewCleanupRef.current[tabId]) {
      try { webviewCleanupRef.current[tabId](); } catch (_) { }
      delete webviewCleanupRef.current[tabId];
    }
    delete webviewRefs.current[tabId];
    delete mountedWebviewSrcRef.current[getSrcCacheKey(tabId, false)];
    delete mountedWebviewSrcRef.current[getSrcCacheKey(tabId, true)];
  };

  // Recovery guard: if active tab becomes invalid, switch to first available tab.
  // Uses activeTabRef to avoid race with React state batching.
  useEffect(() => {
    if (!tabs || tabs.length === 0) return;
    const currentActive = activeTabRef.current;
    if (currentActive !== 'splitview' && !tabs.some(t => t.id === currentActive)) {
      setActiveTab(tabs[0]?.id);
    }
  }, [tabs]);

  // Guard against split state mismatch after restart (prevents ghost split + crashy state).
  useEffect(() => {
    if (!tabs || tabs.length === 0) return;
    if (activeTab === 'splitview' && (!isSplitView || splitViewTabs.length < 2)) {
      setActiveTab(tabs[0]?.id);
    }
  }, [activeTab, isSplitView, splitViewTabs, tabs]);

  const handleNavigate = (input) => {
    let targetUrl = input.trim();
    // smart check: if it looks like a domain, prepend https. If not, google it.
    const hasDot = targetUrl.includes('.');
    const hasSpace = targetUrl.includes(' ');
    const hasProtocol = targetUrl.startsWith('http://') || targetUrl.startsWith('https://');

    if (!hasProtocol && (!hasDot || hasSpace)) {
      targetUrl = `https://www.google.com/search?q=${encodeURIComponent(targetUrl)}`;
    } else if (!hasProtocol) {
      targetUrl = 'https://' + targetUrl.toLowerCase();
    } else {
      // Lowercase the hostname part of the URL for consistency
      try {
        const parsed = new URL(targetUrl);
        parsed.hostname = parsed.hostname.toLowerCase();
        targetUrl = parsed.toString();
      } catch (_) { }
    }

    const wv = webviewRefs.current[activeTab];
    if (wv) {
      wv.loadURL(targetUrl);
    } else {
      // No webview exists yet (new tab / about:blank) â€” update tab state directly
      // This will cause React to re-render and mount a real webview with the target URL
      const isMobileMode = Boolean(mobileModes[activeTab]);
      mountedWebviewSrcRef.current[getSrcCacheKey(activeTab, isMobileMode)] = targetUrl;
      setTabs(prev => prev.map(t => t.id === activeTab ? { ...t, url: targetUrl } : t));
      setTabStates(prev => ({ ...prev, [activeTab]: { ...(prev[activeTab] || { loading: false }), url: targetUrl } }));
    }
  };

  // Handle Messages from the injected script (Hover Download Button)
  const handleIpcMessage = (event, sourceTabId) => {
    try {
      if (event.channel === 'smm-download-request') {
        const { url, type } = event.args[0];
        // Trigger the full download flow with media analysis
        handleDownloadFromUrl(url, type);
      } else if (event.channel === 'smm-webview-click') {
        setShowDownloadMenu(false);
      } else if (event.channel === 'smm-zoom-wheel') {
        const payload = event.args?.[0] || {};
        const deltaY = Number(payload.deltaY || 0);
        const tabId = sourceTabId || activeTabRef.current;
        if (!tabId || deltaY === 0) return;
        const wv = webviewRefs.current[tabId];
        if (!wv || !wv.setZoomFactor) return;
        const step = deltaY < 0 ? 0.1 : -0.1;

        triggerZoomUi();

        if (isSplitView && splitViewTabs.includes(tabId)) {
          setSplitZoom(prev => {
            const current = prev[tabId] || 0.65;
            const next = Math.round(Math.max(0.25, Math.min(1.5, current + step)) * 100) / 100;
            try { wv.setZoomFactor(next); } catch (_) { }
            return { ...prev, [tabId]: next };
          });
        } else {
          setTabZoomLevels(prev => {
            const current = Number(prev[tabId] ?? 1);
            const next = Math.round(Math.max(0.25, Math.min(3, current + step)) * 100) / 100;
            try { wv.setZoomFactor(next); } catch (_) { }
            return { ...prev, [tabId]: next };
          });
        }
      } else if (event.channel === 'smm-zoom-key') {
        const payload = event.args?.[0] || {};
        const tabId = sourceTabId || activeTabRef.current;
        if (!tabId) return;
        const wv = webviewRefs.current[tabId];
        if (!wv || !wv.setZoomFactor) return;

        triggerZoomUi();

        const applyZoom = (setZoomState, min, max, defaultVal) => {
          setZoomState(prev => {
            const current = Number(prev[tabId] ?? defaultVal);
            let next;
            if (payload.action === 'reset') next = defaultVal;
            else if (payload.action === 'in') next = Math.min(max, current + 0.1);
            else if (payload.action === 'out') next = Math.max(min, current - 0.1);
            next = Math.round(next * 100) / 100;
            try { wv.setZoomFactor(next); } catch (_) { }
            return { ...prev, [tabId]: next };
          });
        };

        if (isSplitView && splitViewTabs.includes(tabId)) {
          applyZoom(setSplitZoom, 0.25, 1.5, 0.65);
        } else {
          applyZoom(setTabZoomLevels, 0.25, 3, 1.0);
        }
      }
    } catch (err) {
      console.warn("Error in ipc-message handler:", err);
    }
  };


  const addToHistory = (url, title) => {
    const now = Date.now();
    const stampKey = `${title || ''}|${url}`;
    const lastTs = lastHistoryWriteRef.current[stampKey] || 0;
    if (now - lastTs < 1200) return;
    lastHistoryWriteRef.current[stampKey] = now;
    setHistory(prev => {
      // Avoid duplicates at the top
      if (prev.length > 0 && prev[0].url === url) return prev;
      return [{ url, title: title || url, time: new Date() }, ...prev].slice(0, 50);
    });
  };



  // Setup Event Listeners for a specific WebView ref
  const setupWebview = (wv, tabId) => {
    if (!wv) {
      if (webviewCleanupRef.current[tabId]) {
        try { webviewCleanupRef.current[tabId](); } catch (_) { }
        delete webviewCleanupRef.current[tabId];
      }
      delete webviewRefs.current[tabId];
      return;
    }

    const existing = webviewRefs.current[tabId];
    if (existing && existing !== wv && webviewCleanupRef.current[tabId]) {
      try { webviewCleanupRef.current[tabId](); } catch (_) { }
      delete webviewCleanupRef.current[tabId];
    }

    webviewRefs.current[tabId] = wv;

    // Prevent duplicate listeners: check if already attached for this specific tab
    if (wv.dataset.listenersAttached === tabId) return;

    const updateNav = () => {
      if (!isTabAlive(tabId)) return;
      try {
        const canGoBack = wv.canGoBack();
        const canGoForward = wv.canGoForward();
        setNavStates(prev => {
          const current = prev[tabId] || {};
          if (current.canGoBack === canGoBack && current.canGoForward === canGoForward) return prev;
          return {
            ...prev,
            [tabId]: { canGoBack, canGoForward }
          };
        });
      } catch (_) { }
    };

    const onStart = () => {
      if (!isTabAlive(tabId)) return;
      updateTabState(tabId, { loading: true });
    };
    const onStop = () => {
      if (!isTabAlive(tabId)) return;
      try {
        const liveUrl = (typeof wv.getURL === 'function' ? wv.getURL() : '') || '';
        const displayUrl = liveUrl === 'about:blank' ? '' : liveUrl;
        if (displayUrl) {
          updateTabState(tabId, { loading: false, url: displayUrl });
        } else {
          updateTabState(tabId, { loading: false });
        }
        const crashState = crashReloadStateRef.current[tabId];
        if (crashState) {
          if (crashState.timer) clearTimeout(crashState.timer);
          crashReloadStateRef.current[tabId] = { count: 0, lastAt: 0, timer: null };
        }
        updateNav();
      } catch (_) { }
    };
    const onNav = (e) => {
      if (!isTabAlive(tabId)) return;
      try {
        const displayUrl = e.url === 'about:blank' ? '' : e.url;
        updateTabState(tabId, { url: displayUrl });
        if (displayUrl) ensureTabFavicon(tabId, displayUrl);
        if (displayUrl) {
          addToHistory(displayUrl, tabs.find(t => t.id === tabId)?.label);
        }

        updateNav();
        setTimeout(updateNav, 400); // SPAs lag slightly
      } catch (_) { }
    };

    const onDomReady = () => {
      const crashState = crashReloadStateRef.current[tabId];
      if (crashState) {
        if (crashState.timer) clearTimeout(crashState.timer);
        crashReloadStateRef.current[tabId] = { count: 0, lastAt: 0, timer: null };
      }
      try {
        // New/reloaded webview: apply the current visibility decision immediately.
        try {
          const id = typeof wv.getWebContentsId === 'function' ? wv.getWebContentsId() : null;
          if (id && window.electronAPI?.setWebviewBackgroundThrottling) {
            window.electronAPI.setWebviewBackgroundThrottling({ webContentsId: id, allowed: shouldThrottleTab(tabId) });
          }
        } catch (_) { }

        // Apply persisted per-tab zoom (or split zoom when split view is active)
        if (isSplitView && splitViewTabs.includes(tabId)) {
          wv.setZoomFactor(splitZoom[tabId] || 0.65);
        } else {
          wv.setZoomFactor(Number(tabZoomLevels[tabId] ?? 1));
        }

        // Phone mode: emulate a real mobile viewport so the site renders its
        // mobile UI instead of a shrunk desktop layout.
        applyMobileEmulation(wv, Boolean(mobileModesRef.current[tabId]));

        // Phone mode: hide scrollbar for a clean phone look (scroll still works).
        if (mobileModesRef.current[tabId]) {
          try {
            const hideScrollbarCss = `::-webkit-scrollbar{width:0 !important;height:0 !important;display:none !important} html,body{scrollbar-width:none !important;-ms-overflow-style:none !important}`;
            const p = wv.insertCSS(hideScrollbarCss);
            if (p && typeof p.catch === 'function') p.catch(() => { });
          } catch (_) { }
        }

        // Update navigation state when DOM is ready
        updateNav();

        const currentPageUrl = wv.getURL() || '';
        const savedVolume = tabVolumes[tabId] ?? 100;
        if (isMediaFocusedHost(currentPageUrl) || savedVolume !== 100 || Boolean(mutedStates[tabId])) {
          applyTabVolumeToWebview(tabId, savedVolume);
        }
        wv.setAudioMuted(Boolean(mutedStates[tabId]));

        // Universal mode: keep websites browser-native and avoid DOM/CSS monkey patches.
      } catch (err) {
        // Webview frame was disposed or destroyed - ignore silently
      }
    };

    const onTitleUpdate = (e) => {
      if (!isTabAlive(tabId)) return;
      if (e.title) {
        setTabs(prevTabs => {
          let changed = false;
          const next = prevTabs.map(t => {
            if (t.id === tabId && !t.isFixed && t.label !== e.title) {
              changed = true;
              return { ...t, label: e.title };
            }
            return t;
          });
          return changed ? next : prevTabs;
        });
      }
    };

    const onFaviconUpdate = (e) => {
      if (!isTabAlive(tabId)) return;
      const pageUrl = (typeof wv.getURL === 'function' ? wv.getURL() : '') || tabStates[tabId]?.url || '';
      ensureTabFavicon(tabId, pageUrl, e.favicons || []);
    };

    const onMediaPlay = () => {
      if (!isTabAlive(tabId)) return;
      setPlayingTabs(p => ({ ...p, [tabId]: true }));
      applyTabVolumeToWebview(tabId, tabVolumes[tabId] ?? 100);
    };
    const onMediaPause = () => { if (isTabAlive(tabId)) setPlayingTabs(p => ({ ...p, [tabId]: false })); };
    const onWebviewFocus = () => {
      if (!isTabAlive(tabId)) return;
      // Skip focus-hijack if a tab was intentionally switched recently.
      // Prevents old webviews from stealing focus when a new tab opens.
      if (Date.now() - tabSwitchIntentRef.current < 800) return;
      const ae = document.activeElement;
      const isTypingTarget = ae && (
        ae.tagName === 'INPUT' ||
        ae.tagName === 'TEXTAREA' ||
        ae.tagName === 'SELECT' ||
        ae.isContentEditable
      );
      if (isTypingTarget) return;
      // Keep split session pinned; focusing a pane should not exit split mode.
      if (activeTabRef.current === 'splitview') return;
      if (activeTabRef.current !== tabId) setActiveTab(tabId);
    };

    const onEnterHtmlFullscreen = () => {
      try {
        wv.style.position = 'absolute';
        wv.style.top = '0';
        wv.style.left = '0';
        wv.style.width = '100%';
        wv.style.height = '100%';
        wv.style.zIndex = '9999';
        if (wv.parentElement) wv.parentElement.classList.add('webview-fullscreen-active');
      } catch (_) { }
    };

    const onLeaveHtmlFullscreen = () => {
      try {
        wv.style.position = 'relative';
        wv.style.zIndex = 'auto';
        if (wv.parentElement) wv.parentElement.classList.remove('webview-fullscreen-active');
      } catch (_) { }
    };

    const onRenderProcessGone = (e) => {
      console.warn(`[SMM] Webview crashed (${tabId}):`, e.details?.reason || 'unknown');
      const now = Date.now();
      const prev = crashReloadStateRef.current[tabId] || { count: 0, lastAt: 0, timer: null };
      const nextCount = now - prev.lastAt < 15000 ? prev.count + 1 : 1;
      if (prev.timer) clearTimeout(prev.timer);
      crashReloadStateRef.current[tabId] = { count: nextCount, lastAt: now, timer: null };

      if (nextCount > 1) {
        console.error(`[SMM] Auto-reload stopped for ${tabId} after repeated renderer crashes.`);
        updateTabState(tabId, { loading: false });
        return;
      }

      const timer = setTimeout(() => {
        try {
          if (webviewCleanupRef.current[tabId]) {
            try { webviewCleanupRef.current[tabId](); } catch (_) { }
            delete webviewCleanupRef.current[tabId];
          }
          delete webviewRefs.current[tabId];
          updateTabState(tabId, { loading: true });
          setWebviewEpochs(prevEpochs => ({ ...prevEpochs, [tabId]: (prevEpochs[tabId] || 0) + 1 }));
        } catch (err) {
          console.error('[SMM] Failed to remount crashed webview:', err);
        }
      }, 700);
      crashReloadStateRef.current[tabId].timer = timer;
    };

    const onDidFailLoad = (e) => {
      const ignoreCodes = [-3, -6, -27];
      if (e.errorCode && !ignoreCodes.includes(e.errorCode) && e.isMainFrame) {
        console.warn(`[SMM] Webview load failed (${tabId}): code=${e.errorCode} ${e.errorDescription}`);
      }
    };

    const onCloseEvent = () => {
      console.log('[SMM] Webview requested close (window.close). Auto-closing tab:', tabId);
      handleCloseTab({ stopPropagation: () => {} }, tabId);
    };

    try {
      wv.addEventListener('did-start-loading', onStart);
      wv.addEventListener('did-stop-loading', onStop);
      wv.addEventListener('did-navigate', onNav);
      wv.addEventListener('did-navigate-in-page', onNav);
      wv.addEventListener('dom-ready', onDomReady);
      wv.addEventListener('page-title-updated', onTitleUpdate);
      wv.addEventListener('page-favicon-updated', onFaviconUpdate);
      wv.addEventListener('media-started-playing', onMediaPlay);
      wv.addEventListener('media-paused', onMediaPause);
      wv.addEventListener('focus', onWebviewFocus);
      const onIpcMessage = (event) => handleIpcMessage(event, tabId);
      wv.addEventListener('ipc-message', onIpcMessage);
      wv.addEventListener('enter-html-full-screen', onEnterHtmlFullscreen);
      wv.addEventListener('leave-html-full-screen', onLeaveHtmlFullscreen);
      wv.addEventListener('render-process-gone', onRenderProcessGone);
      wv.addEventListener('did-fail-load', onDidFailLoad);
      wv.addEventListener('close', onCloseEvent);

      wv.dataset.listenersAttached = tabId;

      webviewCleanupRef.current[tabId] = () => {
        try { wv.removeEventListener('did-start-loading', onStart); } catch (_) { }
        try { wv.removeEventListener('did-stop-loading', onStop); } catch (_) { }
        try { wv.removeEventListener('did-navigate', onNav); } catch (_) { }
        try { wv.removeEventListener('did-navigate-in-page', onNav); } catch (_) { }
        try { wv.removeEventListener('dom-ready', onDomReady); } catch (_) { }
        try { wv.removeEventListener('page-title-updated', onTitleUpdate); } catch (_) { }
        try { wv.removeEventListener('page-favicon-updated', onFaviconUpdate); } catch (_) { }
        try { wv.removeEventListener('media-started-playing', onMediaPlay); } catch (_) { }
        try { wv.removeEventListener('media-paused', onMediaPause); } catch (_) { }
        try { wv.removeEventListener('focus', onWebviewFocus); } catch (_) { }
        try { wv.removeEventListener('ipc-message', onIpcMessage); } catch (_) { }
        try { wv.removeEventListener('enter-html-full-screen', onEnterHtmlFullscreen); } catch (_) { }
        try { wv.removeEventListener('leave-html-full-screen', onLeaveHtmlFullscreen); } catch (_) { }
        try { wv.removeEventListener('render-process-gone', onRenderProcessGone); } catch (_) { }
        try { wv.removeEventListener('did-fail-load', onDidFailLoad); } catch (_) { }
        try { wv.removeEventListener('close', onCloseEvent); } catch (_) { }
        const crashState = crashReloadStateRef.current[tabId];
        if (crashState?.timer) clearTimeout(crashState.timer);
        delete crashReloadStateRef.current[tabId];
        try { delete wv.dataset.listenersAttached; } catch (_) { }
      };
    } catch (e) { console.error(e); }
  };

  // Handle download from hover button (with direct URL)
  const handleDownloadFromUrl = async (url, mediaType) => {
    if (!url) return;
    // Trigger Global Download Flow (Main Process will bounce to App.jsx Modal)
    if (window.electronAPI?.downloadMedia) {
      window.electronAPI.downloadMedia({
        url: url,
        type: mediaType,
        brandName: brand.name,
        brandId: brand.id,
        metadata: { title: 'Social Media Content' }
      });
    }
  };

  const handleDownload = async (type) => {
    const currentUrl = tabStates[activeTab]?.url;
    if (currentUrl) {
      handleDownloadFromUrl(currentUrl, type);
    }
  };

  const handlePauseDownload = async (downloadId) => {
    if (!downloadId || !window.electronAPI?.pauseDownload) return;
    try {
      const res = await window.electronAPI.pauseDownload(downloadId);
      if (res?.success) {
        setRecentDownloads(prev => prev.map(item => item.id === downloadId ? { ...item, status: res.paused ? 'paused' : 'downloading' } : item));
        setActiveDownload(prev => prev && prev.id === downloadId ? { ...prev, status: res.paused ? 'paused' : 'downloading' } : prev);
      }
    } catch (_) { }
  };

  const handleCancelDownload = async (downloadId) => {
    if (!downloadId || !window.electronAPI?.cancelDownload) return;
    try {
      await window.electronAPI.cancelDownload(downloadId);
      setRecentDownloads(prev => prev.map(item => item.id === downloadId ? { ...item, status: 'canceled', eta: 'Canceled' } : item));
      setActiveDownload(prev => prev && prev.id === downloadId ? null : prev);
    } catch (_) { }
  };

  // Preload script path
  const [preloadScript, setPreloadScript] = useState('');
  const [isPreloadReady, setIsPreloadReady] = useState(false);

  useEffect(() => {
    let isCancelled = false;
    const resolvePreload = async () => {
      try {
        for (let i = 0; i < 25; i++) {
          const preloadUrl = await window.electronAPI?.getWebviewPreloadURL?.();
          if (isCancelled) return;
          if (preloadUrl) {
            setPreloadScript(preloadUrl);
            setIsPreloadReady(true);
            return;
          }
          await new Promise((r) => setTimeout(r, 80));
        }
        if (!isCancelled) setIsPreloadReady(true);
      } catch (_) {
        if (!isCancelled) setIsPreloadReady(true);
      }
    };
    resolvePreload();
    const compactTabs = tabs.length >= 10;

    return () => { isCancelled = true; };
  }, []);

  // =====================================================
  // ANALYTICS SCAN HANDLER
  // =====================================================
  const handleScanInsights = async () => {
    const wv = webviewRefs.current[activeTab];
    if (!wv) {
      console.log('[Analytics] âš ï¸  No webview found for tab:', activeTab);
      alert('No browser page found. Please navigate to a social media page first.');
      return;
    }

    setIsScanning(true);
    console.log('[Analytics] ðŸ“Š Starting Production Scan...');

    try {
      const currentUrl = wv.getURL();

      // =====================================================
      // ðŸŸ¢ PRODUCTION MODE - SCRAPE & SAVE DATA
      // =====================================================
      const scraperScript = `
                (function() {
                    const url = window.location.href;
                    const bodyText = document.body.innerText;
                    let pageType = "unknown";
                    let data = { scrapedAt: new Date().toISOString(), url: url };

                    // Helper to parse numbers like "1,746" or "3.2K" or "1M"
                    function parseNum(str) {
                        if (!str) return 0;
                        str = str.toString().replace(/,/g, '').trim();
                        const match = str.match(/([\\d.]+)([KkMm]?)/);
                        if (match) {
                            let num = parseFloat(match[1]);
                            if (match[2].toUpperCase() === 'K') num *= 1000;
                            if (match[2].toUpperCase() === 'M') num *= 1000000;
                            return Math.round(num);
                        }
                        return parseInt(str) || 0;
                    }

                    // 1. INSTAGRAM REEL/POST INSIGHTS (The "Dabba" modal)
                    if (bodyText.includes("Accounts reached") || bodyText.includes("Reels interactions") || url.includes('/insights/media/')) {
                        pageType = "content_insights";
                        
                        // Views/Plays - try multiple patterns
                        const viewsMatch = bodyText.match(/Views[\\n\\r\\s]+(?:Views)?[\\n\\r\\s]*([0-9,.]+[KkMm]?)/i) 
                            || bodyText.match(/Plays[\\n\\r\\s]+([0-9,.]+[KkMm]?)/i)
                            || bodyText.match(/([0-9,.]+[KkMm]?)\\s*(?:views|plays)/i);
                        
                        const reachMatch = bodyText.match(/Accounts reached[\\n\\r\\s]+([0-9,.]+[KkMm]?)/i);
                        const likesMatch = bodyText.match(/Likes[\\n\\r\\s]+([0-9,.]+[KkMm]?)/i) 
                            || bodyText.match(/â™¡\\s*([0-9,.]+[KkMm]?)/);
                        const commentsMatch = bodyText.match(/Comments[\\n\\r\\s]+([0-9,.]+[KkMm]?)/i);
                        const sharesMatch = bodyText.match(/Shares[\\n\\r\\s]+([0-9,.]+[KkMm]?)/i);
                        const savesMatch = bodyText.match(/Saves[\\n\\r\\s]+([0-9,.]+[KkMm]?)/i);
                        
                        data.views = viewsMatch ? parseNum(viewsMatch[1]) : 0;
                        data.reach = reachMatch ? parseNum(reachMatch[1]) : 0;
                        data.likes = likesMatch ? parseNum(likesMatch[1]) : 0;
                        data.comments = commentsMatch ? parseNum(commentsMatch[1]) : 0;
                        data.shares = sharesMatch ? parseNum(sharesMatch[1]) : 0;
                        data.saves = savesMatch ? parseNum(savesMatch[1]) : 0;
                        
                        // Extract content ID from URL
                        const idMatch = url.match(/\\/media\\/([^\\/]+)/);
                        data.contentId = idMatch ? idMatch[1] : url.split('/').filter(Boolean).pop();
                    } 
                    
                    // 2. INSTAGRAM PROFILE
                    else if (url.includes('instagram.com') && (bodyText.includes("followers") || bodyText.includes("Edit profile"))) {
                        pageType = "profile";
                        
                        const followersMatch = bodyText.match(/([0-9,.]+[KkMm]?)\\s*followers/i);
                        const followingMatch = bodyText.match(/([0-9,.]+[KkMm]?)\\s*following/i);
                        const postsMatch = bodyText.match(/([0-9,.]+)\\s*posts?/i);
                        
                        data.followers = followersMatch ? parseNum(followersMatch[1]) : 0;
                        data.following = followingMatch ? parseNum(followingMatch[1]) : 0;
                        data.posts = postsMatch ? parseNum(postsMatch[1]) : 0;
                    }
                    
                    // 3. YOUTUBE STUDIO
                    else if (url.includes('studio.youtube.com')) {
                        pageType = "youtube_studio";
                        
                        const subsMatch = bodyText.match(/([0-9,.]+[KkMm]?)\\s*(?:subscribers?)/i);
                        const viewsMatch = bodyText.match(/([0-9,.]+[KkMm]?)\\s*views?/i);
                        
                        data.subscribers = subsMatch ? parseNum(subsMatch[1]) : 0;
                        data.views = viewsMatch ? parseNum(viewsMatch[1]) : 0;
                    }
                    
                    // 4. FACEBOOK PAGE
                    else if (url.includes('facebook.com')) {
                        pageType = "facebook";
                        
                        const followersMatch = bodyText.match(/([0-9,.]+[KkMm]?)\\s*(?:people follow|followers)/i);
                        const likesMatch = bodyText.match(/([0-9,.]+[KkMm]?)\\s*(?:people like|likes)/i);
                        
                        data.followers = followersMatch ? parseNum(followersMatch[1]) : 0;
                        data.likes = likesMatch ? parseNum(likesMatch[1]) : 0;
                    }

                    data.pageType = pageType;
                    console.log('[SMM Scraper] âœ… Scraped:', data);
                    return data;
                })();
            `;

      // Execute scraper in webview
      const scrapedData = await wv.executeJavaScript(scraperScript);
      console.log('[Analytics] ðŸ“ˆ Scraped Data:', scrapedData);

      // Detect platform from URL
      let platform = 'unknown';
      if (currentUrl.includes('instagram.com')) platform = 'instagram';
      else if (currentUrl.includes('facebook.com')) platform = 'facebook';
      else if (currentUrl.includes('youtube.com')) platform = 'youtube';

      // =====================================================
      // SAVE DATA TO ANALYTICS.JSON
      // =====================================================
      if (scrapedData && platform !== 'unknown') {
        // For content insights (Reel/Post metrics)
        if (scrapedData.pageType === 'content_insights' && (scrapedData.views > 0 || scrapedData.likes > 0)) {
          if (window.electronAPI?.analyticsAddContent) {
            await window.electronAPI.analyticsAddContent({
              platform,
              brandId: brand.id,
              contentData: {
                contentId: scrapedData.contentId || 'unknown',
                type: currentUrl.includes('/reel/') ? 'reel' : 'post',
                views: scrapedData.views || 0,
                likes: scrapedData.likes || 0,
                comments: scrapedData.comments || 0,
                shares: scrapedData.shares || 0,
                saves: scrapedData.saves || 0,
                reach: scrapedData.reach || 0
              }
            });
            console.log('[Analytics] âœ… Content performance saved!');
            alert('âœ… Insights saved!\\n\\nViews: ' + (scrapedData.views || 0) + '\\nReach: ' + (scrapedData.reach || 0) + '\\nLikes: ' + (scrapedData.likes || 0));
          }
        }

        // For profile snapshots (follower counts)
        else if (scrapedData.pageType === 'profile' && scrapedData.followers > 0) {
          if (window.electronAPI?.analyticsAddSnapshot) {
            await window.electronAPI.analyticsAddSnapshot({
              platform,
              brandId: brand.id,
              data: {
                followers: scrapedData.followers,
                following: scrapedData.following || 0,
                posts: scrapedData.posts || 0
              }
            });
            console.log('[Analytics] âœ… Profile snapshot saved!');
            alert('âœ… Profile snapshot saved!\\n\\nFollowers: ' + scrapedData.followers);
          }
        }

        // YouTube/Facebook
        else if (scrapedData.subscribers > 0 || scrapedData.followers > 0) {
          if (window.electronAPI?.analyticsAddSnapshot) {
            await window.electronAPI.analyticsAddSnapshot({
              platform,
              brandId: brand.id,
              data: {
                followers: scrapedData.subscribers || scrapedData.followers || 0,
                views: scrapedData.views || 0,
                likes: scrapedData.likes || 0
              }
            });
            console.log('[Analytics] âœ… Snapshot saved!');
            alert('âœ… Data saved!');
          }
        }

        else {
          alert('âš ï¸  Could not extract metrics from this page.\\nTry opening the Insights panel for a specific post/reel.');
        }
      } else {
        alert('âš ï¸  Unknown platform or no data found.\\nNavigate to Instagram, Facebook or YouTube.');
      }

    } catch (e) {
      console.error('[Analytics] â Œ Scan failed:', e);
      alert('Scan Error: ' + e.message);
    }

    setIsScanning(false);
  };

  // --- Tab Drag & Drop Logic ---
  const handleDragStart = (e, tabId) => {
    e.dataTransfer.setData('text/plain', tabId);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragOver = (e) => {
    e.preventDefault(); // Necessary for onDrop to trigger
  };

  const handleDrop = (e, targetTabId) => {
    e.preventDefault();
    const sourceTabId = e.dataTransfer.getData('text/plain');
    if (sourceTabId === targetTabId) return;

    const sourceIndex = tabs.findIndex(t => t.id === sourceTabId);
    const targetIndex = tabs.findIndex(t => t.id === targetTabId);

    if (sourceIndex !== -1 && targetIndex !== -1) {
      const newTabs = [...tabs];
      const [movedTab] = newTabs.splice(sourceIndex, 1);
      newTabs.splice(targetIndex, 0, movedTab);
      setTabs(newTabs);
    }
  };

  // Keep mounted tab containers bounded for better perf while preserving stability.
  const isTurboPerf = perfMode === 'turbo';
  const MAX_BACKGROUND_MOUNTED = isTurboPerf ? 5 : 8;
  const HIDDEN_TAB_KEEPALIVE_MS = isTurboPerf ? 300000 : 600000;
  const renderedTabIds = useRef([]);
  const nowForRenderBudget = Date.now();
  const isTabVisibleNow = (id) => (
    (activeTab === 'splitview' && splitViewTabs.includes(id)) ||
    (activeTab !== 'splitview' && activeTab === id)
  );
  const hiddenTabCandidates = tabs
    .map(t => ({
      id: t.id,
      at: lastActiveAtRef.current[t.id] || 0,
      isPlayingMedia: Boolean(playingTabs[t.id]),
    }))
    .filter(x => !isTabVisibleNow(x.id));

  // Never sleep tabs that are actively playing audio/video.
  const forceKeepAliveMedia = hiddenTabCandidates
    .filter(x => x.isPlayingMedia)
    .map(x => x.id);

  const keepAliveByRecent = hiddenTabCandidates
    .filter(x => !x.isPlayingMedia && (nowForRenderBudget - x.at) < HIDDEN_TAB_KEEPALIVE_MS)
    .sort((a, b) => b.at - a.at)
    .slice(0, Math.max(0, MAX_BACKGROUND_MOUNTED - forceKeepAliveMedia.length))
    .map(x => x.id);

  // Active/split tabs always mounted
  if (activeTab === 'splitview') {
    splitViewTabs.forEach(id => {
      if (!renderedTabIds.current.includes(id)) renderedTabIds.current.push(id);
    });
  } else {
    if (!renderedTabIds.current.includes(activeTab)) renderedTabIds.current.push(activeTab);
  }
  keepAliveByRecent.forEach(id => {
    if (!renderedTabIds.current.includes(id)) renderedTabIds.current.push(id);
  });
  const allowedRendered = new Set([
    ...(activeTab === 'splitview' ? splitViewTabs : [activeTab]),
    ...forceKeepAliveMedia,
    ...keepAliveByRecent
  ]);
  renderedTabIds.current = renderedTabIds.current.filter(id => tabs.some(t => t.id === id) && allowedRendered.has(id));
  Object.keys(mountedWebviewSrcRef.current).forEach((key) => {
    const tabId = key.split('::')[0];
    if (!tabs.some(t => t.id === tabId)) delete mountedWebviewSrcRef.current[key];
  });

  const handleContextMenuOption = (action, e) => {
    e.stopPropagation();
    if (!contextMenu) return;
    const { tabId, index } = contextMenu;

    if (String(action).startsWith('send:')) {
      const targetBrandId = String(action).slice(5);
      const url = tabStates[tabId]?.url || '';
      if (targetBrandId && /^https?:\/\//i.test(url) && window.electronAPI?.openUrlInProfile) {
        Promise.resolve(window.electronAPI.openUrlInProfile(url, targetBrandId)).then((res) => {
          if (res?.success) handleCloseTab({ stopPropagation: () => { } }, tabId);
        }).catch(() => { });
      }
      setContextMenu(null);
      return;
    }

    switch (action) {
      case 'new-right': {
        const newId = `tab-${Date.now()}`;
        const newTab = { id: newId, icon: Globe, label: 'New Tab', url: 'about:blank', isFixed: false };
        const newTabs = [...tabs];
        newTabs.splice(index + 1, 0, newTab);
        setTabs(newTabs);
        setTabStates(prev => ({ ...prev, [newId]: { url: '', loading: false } }));
        setActiveTab(newId);
        break;
      }
      case 'duplicate': {
        const newId = `tab-${Date.now()}`;
        const sourceUrl = tabStates[tabId]?.url || 'about:blank';
        const seededFavicon = getSeedFaviconFromUrl(sourceUrl);
        const newTab = { id: newId, icon: Globe, label: tabs.find(t => t.id === tabId)?.label || 'Duplicate', url: sourceUrl, favicon: seededFavicon || undefined, isFixed: false };
        const newTabs = [...tabs];
        newTabs.splice(index + 1, 0, newTab);
        setTabs(newTabs);
        setTabStates(prev => ({ ...prev, [newId]: { url: sourceUrl, loading: false } }));
        setActiveTab(newId);
        break;
      }
      case 'new-window': {
        if (tabStates[tabId]?.url) window.open(tabStates[tabId].url, '_blank', 'noopener,noreferrer');
        break;
      }
      case 'reload':
        webviewRefs.current[tabId]?.reload();
        break;
      case 'mute':
        handleTabMuteToggle({ stopPropagation: () => { } }, tabId);
        break;
      case 'pin': {
        const wasPinned = pinnedTabs.includes(tabId);
        setPinnedTabs(prev => wasPinned ? prev.filter(x => x !== tabId) : [...prev, tabId]);
        if (!wasPinned) {
          setTabs(prev => {
            const item = prev.find(t => t.id === tabId);
            return item ? [item, ...prev.filter(t => t.id !== tabId)] : prev;
          });
        }
        break;
      }
      case 'sleep-now': {
        const wv = webviewRefs.current[tabId];
        const id = typeof wv?.getWebContentsId === 'function' ? wv.getWebContentsId() : null;
        if (id && window.electronAPI?.setWebviewBackgroundThrottling) {
          try { window.electronAPI.setWebviewBackgroundThrottling({ webContentsId: id, allowed: true }); } catch (_) { }
        }
        lastActiveAtRef.current[tabId] = Date.now() - (Number(privacySettings?.memorySaver?.sleepAfterMs) || 600000) - 1000;
        break;
      }
      case 'discard-now': {
        const url = tabStates[tabId]?.url || '';
        if (url && url !== 'about:blank') {
          setDiscardedTabs(prev => ({ ...prev, [tabId]: url }));
          setWebviewEpochs(prev => ({ ...prev, [tabId]: (prev[tabId] || 0) + 1 }));
          lastActiveAtRef.current[tabId] = Date.now() - (Number(privacySettings?.memorySaver?.discardAfterMs) || 1800000) - 1000;
        }
        break;
      }
      case 'close':
        handleCloseTab({ stopPropagation: () => { } }, tabId);
        break;
      case 'close-other': {
        const newTabs = tabs.filter(t => t.id === tabId || t.isFixed);
        setTabs(newTabs);
        if (activeTab !== tabId) setActiveTab(tabId);
        break;
      }
      case 'close-right': {
        const newTabs = tabs.filter((t, i) => i <= index || t.isFixed);
        setTabs(newTabs);
        if (!newTabs.some(t => t.id === activeTab)) {
          setActiveTab(newTabs[newTabs.length - 1]?.id || tabs[0].id);
        }
        break;
      }
    }
    setContextMenu(null);
  };

  const compactTabs = tabs.length >= 10;

  return (
    <div className="browser-container flex flex-row h-full w-full bg-[var(--bg-app)] relative overflow-hidden">

      {/* LEFT SECTION: Browser Workspace */}
      <div className={`flex flex-col h-full bg-[var(--bg-app)] relative overflow-hidden min-w-0 ${(showJournal || showDownloaderPanel) ? 'flex-1 border-r border-white/5' : 'w-full'}`}>
        {/* Workspace Tab Bar â€” Enterprise Style */}
        {/* Workspace Tab Bar — Enterprise Style */}
        <div style={{ height: 38, flexShrink: 0, display: 'flex', alignItems: 'flex-end', padding: '0 10px', borderBottom: '1px solid var(--border-subtle)', background: 'var(--bg-surface)', fontFamily: "'Outfit', sans-serif", gap: 1 }}>
          <div
            style={{ display: 'flex', alignItems: 'flex-end', gap: 6, flex: 1, minWidth: 0 }}
          >
            <style>{`
              .smm-tab { container-type: inline-size; }
              .smm-tab-close { transition: all 0.2s; width: 14px; opacity: 1; overflow: hidden; }
              @container (max-width: 85px) {
                .smm-tab:not(:hover) .smm-tab-close { width: 0 !important; opacity: 0 !important; margin-left: 0 !important; padding: 0 !important; }
              }
            `}</style>
            <div
              style={{ display: 'flex', alignItems: 'flex-end', gap: 1, overflow: 'hidden', flex: 1, minWidth: 0, width: '100%' }}
            >
              {tabs.map((tab) => {
                const isPlaying = playingTabs[tab.id];
                const compactWidth = isPlaying ? 54 : 38;
                const compactHoverWidth = isPlaying ? 74 : 58;

                return (
                  <React.Fragment key={tab.id}>
                  <div
                    className="smm-tab group"
                    onClick={() => setActiveTab(tab.id)}
                    onMouseDown={(e) => {
                      if (e.button !== 0) return;
                      const target = e.target;
                      if (target && target.closest && target.closest('[data-tab-control="true"]')) return;
                      activeTabRef.current = tab.id;
                    }}
                    onContextMenu={(e) => {
                      e.preventDefault();
                      setContextMenu({ x: e.clientX, y: e.clientY, tabId: tab.id, index: tabs.findIndex(t => t.id === tab.id) });
                    }}
                    draggable={true}
                    onDragStart={(e) => handleDragStart(e, tab.id)}
                    onDragOver={handleDragOver}
                    onDrop={(e) => handleDrop(e, tab.id)}
                    style={{
                      display: 'flex', alignItems: 'center', padding: '6px 10px', borderRadius: '6px 6px 0 0',
                      cursor: 'pointer', fontSize: 11, fontWeight: 500, whiteSpace: 'nowrap', userSelect: 'none',
                      color: activeTab === tab.id ? 'var(--text-primary)' : 'var(--text-tertiary)',
                      background: activeTab === tab.id ? 'var(--bg-card)' : 'transparent',
                      border: activeTab === tab.id ? '1px solid var(--border-highlight)' : '1px solid transparent',
                      borderRight: activeTab !== tab.id ? '1px solid rgba(255,255,255,0.08)' : '1px solid var(--border-highlight)',
                      borderBottom: 'none', transition: 'all .2s ease-in-out', position: 'relative', 
                      flex: '1 1 150px', 
                      minWidth: compactWidth, maxWidth: 150, overflow: 'hidden',
                      boxShadow: activeTab === tab.id ? '0 -1px 0 rgba(255,255,255,0.12) inset' : 'none'
                    }}
                    onMouseEnter={e => { 
                      if (activeTab !== tab.id) { 
                        e.currentTarget.style.color = 'var(--text-secondary)'; 
                        e.currentTarget.style.background = 'var(--bg-elev-2)'; 
                      }
                      e.currentTarget.style.minWidth = `${compactHoverWidth}px`;
                    }}
                    onMouseLeave={e => { 
                      if (activeTab !== tab.id) { 
                        e.currentTarget.style.color = 'var(--text-tertiary)'; 
                        e.currentTarget.style.background = 'transparent'; 
                      }
                      e.currentTarget.style.minWidth = `${compactWidth}px`;
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 16, flexShrink: 0, marginRight: 6 }}>
                      {tab.favicon ? (
                        <img src={tab.favicon} alt="" style={{ width: 15, height: 15, borderRadius: 3, pointerEvents: 'none' }} onError={(e) => { e.target.onerror = null; e.target.src = 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIyNCIgaGVpZ2h0PSIyNCIgdmlld0JveD0iMCAwIDI0IDI0IiBmaWxsPSJub25lIiBzdHJva2U9ImN1cnJlbnRDb2xvciIgc3Ryb2tlLXdpZHRoPSIyIiBzdHJva2UtbGluZWNhcD0icm91bmQiIHN0cm9rZS1saW5lam9pbj0icm91bmQiPjxjaXJjbGUgY3g9IjEyIiBjeT0iMTIiIHI9IjEwIi8+PHBhdGggZD0iTTEyIDJhMTUuMyAxNS4zIDAgMCAxIDQgMTAgMTUuMyAxNS4zIDAgMCAxLTQgMTAgMTUuMyAxNS4zIDAgMCAxLTQtMTAgMTUuMyAxNS4zIDAgMCAxIDQtMTB6Ii8+PHBhdGggZD0iTTIgMTJoMjAiLz48L3N2Zz4='; }} />
                      ) : (
                        <tab.icon size={14} style={{ pointerEvents: 'none', color: activeTab === tab.id ? 'var(--text-primary)' : 'inherit' }} />
                      )}
                    </div>
                    {!compactTabsOnlyIcons && <span className="smm-tab-text" style={{ minWidth: 0, flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', pointerEvents: 'none', display: 'block' }}>{tab.label}</span>}
                    {pinnedTabs.includes(tab.id) && <span title="Pinned — never sleeps" style={{ fontSize: 9, flexShrink: 0, marginLeft: 2 }}>📌</span>}
   
                    {isPlaying && (
                      <span
                        onClick={(e) => handleTabMuteToggle(e, tab.id)}
                        data-tab-control="true"
                        style={{ display: 'flex', opacity: 0.8, padding: 2, borderRadius: 3, cursor: 'pointer', transition: 'all .1s', marginLeft: 2, flexShrink: 0 }}
                        title={mutedStates[tab.id] ? "Unmute Tab" : "Mute Tab"}
                        onMouseEnter={e => { e.currentTarget.style.opacity = 1; e.currentTarget.style.background = 'rgba(255,255,255,0.1)'; }}
                        onMouseLeave={e => { e.currentTarget.style.opacity = 0.8; e.currentTarget.style.background = 'transparent'; }}
                      >
                        {mutedStates[tab.id] ? (
                          <VolumeX size={10} style={{ color: '#f87171' }} />
                        ) : (
                          <Volume2 size={10} style={{ color: '#fed7aa' }} />
                        )}
                      </span>
                    )}

                    {tabs.length > 1 && (
                      <span
                        onClick={(e) => handleCloseTab(e, tab.id)}
                        data-tab-control="true"
                        className="smm-tab-close group-hover:opacity-100"
                        style={{ padding: 2, borderRadius: 3, cursor: 'pointer', color: 'var(--text-tertiary)', flexShrink: 0, marginLeft: 2 }}
                        onMouseEnter={e => { e.currentTarget.style.background = 'rgba(251,113,133,0.1)'; e.currentTarget.style.color = 'var(--danger)'; }}
                        onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = 'var(--text-tertiary)'; }}
                      >
                        <X size={10} />
                      </span>
                    )}
                  </div>
                  </React.Fragment>
                );
              })}

              {/* Split View Tab */}
              {isSplitView && (
                <div
                  onClick={() => { setActiveTab('splitview'); if (setIsSidebarExpanded) setIsSidebarExpanded(false); }}
                  style={{
                    display: 'flex', alignItems: 'center', gap: compactTabs ? 4 : 6, padding: compactTabs ? '6px 6px' : '6px 10px', borderRadius: '6px 6px 0 0',
                    cursor: 'pointer', fontSize: 11, fontWeight: 500, whiteSpace: 'nowrap', userSelect: 'none',
                    color: activeTab === 'splitview' ? 'var(--text-primary)' : 'var(--text-tertiary)',
                    background: activeTab === 'splitview' ? 'var(--bg-card)' : 'transparent',
                    border: activeTab === 'splitview' ? '1px solid var(--border-highlight)' : '1px solid transparent',
                    borderBottom: 'none', transition: 'all .12s',
                    boxShadow: activeTab === 'splitview' ? '0 -1px 0 rgba(255,255,255,0.12) inset' : 'none'
                  }}
                  onMouseEnter={e => { if (activeTab !== 'splitview') { e.currentTarget.style.background = 'var(--bg-elev-2)'; e.currentTarget.style.color = 'var(--text-secondary)'; } }}
                  onMouseLeave={e => { if (activeTab !== 'splitview') { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = 'var(--text-tertiary)'; } }}
                >
                  <Layers size={12} style={{ color: activeTab === 'splitview' ? 'var(--text-primary)' : 'inherit' }} />
                  <span style={{ display: 'block' }}>Split View</span>
                  <span
                    onClick={(e) => {
                      e.stopPropagation();
                      setIsSplitView(false);
                      setActiveTab(splitViewTabs[0] || tabs[0]?.id);
                    }}
                    style={{ padding: 2, borderRadius: 3, cursor: 'pointer', color: 'var(--text-tertiary)', transition: 'all .1s' }}
                    onMouseEnter={e => { e.currentTarget.style.background = 'rgba(251,113,133,0.1)'; e.currentTarget.style.color = 'var(--danger)'; }}
                    onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = 'var(--text-tertiary)'; }}
                  >
                    <X size={10} />
                  </span>
                </div>
              )}
              {/* Add Tab */}
              <div
                onClick={handleAddTab}
                style={{ padding: '6px 8px 6px 4px', cursor: 'pointer', color: 'var(--text-tertiary)', transition: 'color .12s', flexShrink: 0, marginBottom: 2 }}
                onMouseEnter={e => e.currentTarget.style.color = 'var(--text-primary)'}
                onMouseLeave={e => e.currentTarget.style.color = 'var(--text-tertiary)'}
                title="New Tab"
              >
                <Plus size={13} />
              </div>
            </div>

          </div>
        </div>

        {/* Browser Controls (hidden in split view) */}
        {activeTab !== 'splitview' && (
          <BrowserControlBar
            brandId={brand.id}
            tabZoomLevel={Number(tabZoomLevels[activeTab] ?? 1)}
            onZoomChange={handleTabZoom}
            splitViewActionSlot={
              <div style={{ position: 'relative' }} ref={splitMenuRef}>
                <div
                  onClick={(e) => {
                    e.stopPropagation();
                    if (isSplitView) {
                      setIsSplitView(false);
                      setActiveTab(splitViewTabs[0] || tabs[0]?.id);
                    } else {
                      setShowSplitMenu(!showSplitMenu);
                    }
                  }}
                  style={{
                    width: 28, height: 28, display: 'flex', alignItems: 'center', justifyContent: 'center',
                    background: 'transparent',
                    border: '1px solid transparent',
                    borderRadius: 6, cursor: 'pointer',
                    color: isSplitView ? 'var(--success, #22c55e)' : 'var(--text-tertiary)', transition: 'all .12s'
                  }}
                  onMouseEnter={e => { if (!isSplitView) { e.currentTarget.style.borderColor = 'var(--border-highlight)'; e.currentTarget.style.background = 'var(--bg-surface-hover)'; e.currentTarget.style.color = 'var(--text-primary)'; } }}
                  onMouseLeave={e => { if (!isSplitView) { e.currentTarget.style.borderColor = 'transparent'; e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = 'var(--text-tertiary)'; } }}
                  title={isSplitView ? 'Exit Split View' : 'Split View'}
                >
                  <Layers size={13} />
                </div>

                {showSplitMenu && (
                  <div onClick={e => e.stopPropagation()} style={{ position: 'absolute', right: 0, top: 'calc(100% + 6px)', zIndex: 100, width: 220, background: 'var(--bg-elev-2)', border: '1px solid var(--border-highlight)', borderRadius: 8, padding: 10, boxShadow: '0 8px 24px rgba(0,0,0,.5)' }}>
                    <p style={{ fontSize: 9, fontWeight: 700, letterSpacing: '.13em', textTransform: 'uppercase', color: 'var(--text-tertiary)', marginBottom: 8, fontFamily: "'Geist Mono',monospace" }}>Select Tabs (max 4)</p>
                    {tabs.map(tab => {
                      const isSelected = splitViewTabs.includes(tab.id);
                      return (
                        <label key={tab.id} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 8px', borderRadius: 5, cursor: 'pointer', transition: 'background .1s', minWidth: 0 }}
                          onMouseEnter={e => e.currentTarget.style.background = 'var(--bg-surface-hover)'} onMouseLeave={e => e.currentTarget.style.background = 'transparent'}>
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => {
                              if (isSelected) {
                                const next = splitViewTabs.filter(id => id !== tab.id);
                                setSplitViewTabs(next);
                                if (next.length < 2) { setIsSplitView(false); if (activeTab === 'splitview') setActiveTab(next[0] || tabs[0]?.id); }
                              } else {
                                if (splitViewTabs.length < 4) {
                                  setSplitViewTabs(prev => [...prev, tab.id]);
                                }
                              }
                            }}
                            style={{ accentColor: 'var(--brand-primary)' }}
                          />
                          {tab.favicon ? (
                            <img
                              src={tab.favicon}
                              alt=""
                              style={{ width: 14, height: 14, borderRadius: 2, flexShrink: 0 }}
                            />
                          ) : (
                            <tab.icon size={14} style={{ color: 'var(--text-secondary)', flexShrink: 0 }} />
                          )}
                          <span
                            style={{
                              fontSize: 11,
                              color: 'var(--text-primary)',
                              minWidth: 0,
                              flex: 1,
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              whiteSpace: 'nowrap',
                              display: 'block'
                            }}
                            title={tab.label}
                          >
                            {tab.label}
                          </span>
                        </label>
                      );
                    })}
                    <button
                      onClick={() => {
                        if (splitViewTabs.length >= 2) {
                          setSplitRatio(50);
                          setIsSplitView(true);
                          setActiveTab('splitview');
                          setShowSplitMenu(false);
                          if (setIsSidebarExpanded) setIsSidebarExpanded(false);
                        }
                      }}
                      disabled={splitViewTabs.length < 2}
                      onMouseEnter={e => { if (splitViewTabs.length >= 2) e.currentTarget.style.background = 'rgba(255,255,255,0.15)' }}
                      onMouseLeave={e => { if (splitViewTabs.length >= 2) e.currentTarget.style.background = 'rgba(255,255,255,0.05)' }}
                      style={{
                        width: '100%', marginTop: 8, padding: '7px 0', borderRadius: 6, fontSize: 11, fontWeight: 600,
                        background: splitViewTabs.length < 2 ? 'var(--bg-surface-hover)' : 'rgba(255,255,255,0.05)', color: 'var(--text-primary)', border: '1px solid var(--border-highlight)',
                        cursor: splitViewTabs.length < 2 ? 'not-allowed' : 'pointer', opacity: splitViewTabs.length < 2 ? 0.3 : 1,
                        fontFamily: "'Outfit',sans-serif", transition: 'all .12s'
                      }}
                    >
                      Split {splitViewTabs.length} Tabs
                    </button>
                  </div>
                )}
              </div>
            }
            currentUrl={tabStates[activeTab]?.url || ''}
            shieldStats={shieldStats}
            shieldWebContentsId={(() => { try { return webviewRefs.current[activeTab]?.getWebContentsId?.() || null; } catch (_) { return null; } })()}
            currentOrigin={(() => { try { return new URL(tabStates[activeTab]?.url || '').origin; } catch (_) { return ''; } })()}
            onOpenDownloader={(url) => {
              const targetUrl = url || tabStates[activeTab]?.url || '';
              setDownloaderInitialUrl(targetUrl);
              setDownloaderPanelKey(prev => prev + 1);
              setShowDownloaderPanel(true);
              setShowJournal(false);
            }}
            onNavigate={handleNavigate}
            onReload={() => webviewRefs.current[activeTab]?.reload()}
            onGoBack={() => webviewRefs.current[activeTab]?.goBack()}
            onGoForward={() => webviewRefs.current[activeTab]?.goForward()}
            onDownload={handleDownload}

            isLoading={tabStates[activeTab]?.loading}
            activePlatform={String(activeTab || '').includes('facebook') ? 'facebook' : String(activeTab || '').includes('instagram') ? 'instagram' : 'youtube'}
            brandName={brand.name}
            history={history}
            onOpenSettings={onOpenSettings}
            onOpenDownloads={onOpenDownloads}
            isMobile={mobileModes[activeTab] || false}
            onToggleMobile={handleToggleMobile}
            isMuted={mutedStates[activeTab] || false}
            onToggleMute={handleToggleMute}
            tabVolume={tabVolumes[activeTab] ?? 100}
            onVolumeChange={(value) => handleTabVolumeChange(activeTab, value)}
            canGoBack={navStates[activeTab]?.canGoBack || false}
            canGoForward={navStates[activeTab]?.canGoForward || false}
            // Props for Download Bubble
            activeDownload={activeDownload}
            recentDownloads={recentDownloads}
            showDownloadMenu={showDownloadMenu}
            setShowDownloadMenu={setShowDownloadMenu}
            onPauseDownload={handlePauseDownload}
            onCancelDownload={handleCancelDownload}
            onScanInsights={handleScanInsights}
            isScanning={isScanning}
            isGalleryTab={false}
            onToggleJournal={handleToggleJournal}
            isJournalOpen={showJournal}
          />
        )}

        {/* Floating Zoom UI Overlay */}
        {showZoomUi && activeTab !== 'splitview' && (
          <div
            onMouseEnter={() => { if (zoomUiTimeoutRef.current) clearTimeout(zoomUiTimeoutRef.current); }}
            onMouseLeave={() => { triggerZoomUi(); }}
            style={{
              position: 'absolute',
              top: activeTab !== 'splitview' ? 60 : 10,
              left: '50%',
              transform: 'translateX(-50%)',
              zIndex: 9999,
              display: 'flex',
              alignItems: 'center',
              background: 'var(--bg-elev-2, #18181b)',
              border: '1px solid var(--border-highlight, var(--text-dim))',
              borderRadius: 8,
              padding: '4px',
              boxShadow: '0 12px 32px rgba(0,0,0,0.5)',
            }}
          >
            <div
              onClick={() => handleTabZoom(-0.1)}
              style={{
                padding: '6px',
                cursor: 'pointer',
                color: 'var(--text-tertiary, var(--text-secondary))',
                display: 'flex',
                alignItems: 'center',
                borderRadius: 6,
                transition: 'all 0.1s',
              }}
              onMouseEnter={e => { e.currentTarget.style.color = 'var(--text-primary, #fff)'; e.currentTarget.style.background = 'var(--bg-surface-hover, #27272a)'; }}
              onMouseLeave={e => { e.currentTarget.style.color = 'var(--text-tertiary, var(--text-secondary))'; e.currentTarget.style.background = 'transparent'; }}
              title="Zoom Out"
            >
              <Minus size={14} />
            </div>
            <div
              onClick={() => handleTabZoom('reset')}
              style={{
                fontSize: 12,
                fontWeight: 600,
                color: Number(tabZoomLevels[activeTab] ?? 1) !== 1 ? 'var(--brand-primary, #60a5fa)' : 'var(--text-secondary, var(--text-secondary))',
                padding: '0 12px',
                cursor: 'pointer',
                userSelect: 'none',
                minWidth: 48,
                textAlign: 'center',
              }}
              onMouseEnter={e => e.currentTarget.style.color = 'var(--text-primary, #fff)'}
              onMouseLeave={e => e.currentTarget.style.color = Number(tabZoomLevels[activeTab] ?? 1) !== 1 ? 'var(--brand-primary, #60a5fa)' : 'var(--text-secondary, var(--text-secondary))'}
              title="Reset Zoom"
            >
              {Math.round(Number(tabZoomLevels[activeTab] ?? 1) * 100)}%
            </div>
            <div
              onClick={() => handleTabZoom(0.1)}
              style={{
                padding: '6px',
                cursor: 'pointer',
                color: 'var(--text-tertiary, var(--text-secondary))',
                display: 'flex',
                alignItems: 'center',
                borderRadius: 6,
                transition: 'all 0.1s',
              }}
              onMouseEnter={e => { e.currentTarget.style.color = 'var(--text-primary, #fff)'; e.currentTarget.style.background = 'var(--bg-surface-hover, #27272a)'; }}
              onMouseLeave={e => { e.currentTarget.style.color = 'var(--text-tertiary, var(--text-secondary))'; e.currentTarget.style.background = 'transparent'; }}
              title="Zoom In"
            >
              <Plus size={14} />
            </div>
          </div>
        )}

        {/* WebViews Container */}
        <div ref={splitContainerRef} className="flex-1 bg-[var(--bg-app)] w-full overflow-hidden relative">

          {/* Drag overlay (prevents webview eating events) */}
          {isSplitDragging && (
            <div className="fixed inset-0 z-[9999] cursor-col-resize" />
          )}

          {renderedTabIds.current.map(tid => {
            const tab = tabs.find(t => t.id === tid);
            if (!tab) return null;
            const liveTabUrl = tabStates[tab.id]?.url || tab.url || '';
            const isMobileMode = Boolean(mobileModes[tab.id]);
            const isDiscarded = Boolean(discardedTabs[tab.id]);
            const stableWebviewSrc = isDiscarded ? 'about:blank' : getStableWebviewSrc(tab.id, isMobileMode, liveTabUrl || tab.url || 'about:blank');

            const isSplitActive = activeTab === 'splitview';
            const isVisibleInSplit = isSplitActive && splitViewTabs.includes(tab.id);
            const isVisibleNormally = !isSplitActive && activeTab === tab.id;
            const isVisible = isVisibleInSplit || isVisibleNormally;
            if (isVisible) lastActiveAtRef.current[tab.id] = Date.now();
            const now = Date.now();
            const lastSeen = lastActiveAtRef.current[tab.id] || 0;
            const recentlyActive = (now - lastSeen) < HIDDEN_TAB_KEEPALIVE_MS;
            const isPlayingMedia = Boolean(playingTabs[tab.id]);
            const shouldMountWebview = !isDiscarded && (!isTurboPerf || isVisible || recentlyActive || isPlayingMedia);

            const splitIdx = splitViewTabs.indexOf(tab.id);
            let posStyle = {};
            if (isSplitActive && splitIdx !== -1) {
              const dividerW = 0;
              const isFourSplit = splitViewTabs.length === 4;
              const rightStart = isFourSplit ? '50%' : `calc(${splitRatio}% + ${dividerW / 2}px)`;
              const leftWidth = isFourSplit ? '50%' : `calc(${splitRatio}% - ${dividerW / 2}px)`;
              const rightWidth = isFourSplit ? '50%' : `calc(${100 - splitRatio}% - ${dividerW / 2}px)`;
              if (splitViewTabs.length === 4) {
                if (splitIdx === 0) {
                  posStyle = { position: 'absolute', top: 0, left: 0, height: '50%', width: leftWidth };
                } else if (splitIdx === 1) {
                  posStyle = { position: 'absolute', top: 0, left: rightStart, height: '50%', width: rightWidth };
                } else if (splitIdx === 2) {
                  posStyle = { position: 'absolute', top: '50%', left: 0, bottom: 0, width: leftWidth };
                } else if (splitIdx === 3) {
                  posStyle = { position: 'absolute', top: '50%', left: rightStart, bottom: 0, width: rightWidth };
                }
              } else if (splitIdx === 0) {
                posStyle = { position: 'absolute', top: 0, left: 0, bottom: 0, width: leftWidth };
              } else if (splitIdx === 1) {
                if (splitViewTabs.length === 3) {
                  posStyle = { position: 'absolute', top: 0, left: rightStart, height: '50%', width: rightWidth };
                } else {
                  posStyle = { position: 'absolute', top: 0, left: rightStart, bottom: 0, width: rightWidth };
                }
              } else if (splitIdx === 2) {
                posStyle = { position: 'absolute', top: '50%', left: rightStart, bottom: 0, width: rightWidth };
              }
            }
            const drawSplitMidline =
              isSplitActive && (
                (splitViewTabs.length === 3 && splitIdx === 1) ||
                (splitViewTabs.length === 4 && (splitIdx === 0 || splitIdx === 1))
              );
            const drawSplitVerticalLine = isSplitActive && ((splitViewTabs.length === 4 && (splitIdx === 0 || splitIdx === 2)) || (splitViewTabs.length === 3 && splitIdx === 0));
            return (
              <div
                key={tab.id}
                className={`flex flex-col overflow-hidden ${mobileModes[tab.id] ? 'bg-black' : ''} ${!isSplitActive ? 'w-full h-full' : ''}`}
                style={{
                  display: isVisible ? 'flex' : 'none',
                  ...posStyle,
                  borderBottom: drawSplitMidline ? '1px solid var(--border-subtle)' : undefined,
                  borderRight: drawSplitVerticalLine ? '1px solid var(--border-subtle)' : undefined,
                }}
              >
                {/* Split View Tab Label + Zoom Controls */}
                {isSplitActive && (
                  <div className="h-[26px] shrink-0 flex items-center px-2 gap-2 bg-[var(--bg-surface)] border-b border-[var(--border-subtle)]">
                    <div className="flex items-center gap-1.5 shrink-0" style={{ maxWidth: '100px' }}>
                      {tab.favicon ? (
                        <img src={tab.favicon} alt="" className="w-4 h-4 rounded-sm" onError={(e) => { e.target.onerror = null; e.target.src = 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIyNCIgaGVpZ2h0PSIyNCIgdmlld0JveD0iMCAwIDI0IDI0IiBmaWxsPSJub25lIiBzdHJva2U9ImN1cnJlbnRDb2xvciIgc3Ryb2tlLXdpZHRoPSIyIiBzdHJva2UtbGluZWNhcD0icm91bmQiIHN0cm9rZS1saW5lam9pbj0icm91bmQiPjxjaXJjbGUgY3g9IjEyIiBjeT0iMTIiIHI9IjEwIi8+PHBhdGggZD0iTTEyIDJhMTUuMyAxNS4zIDAgMCAxIDQgMTAgMTUuMyAxNS4zIDAgMCAxLTQgMTAgMTUuMyAxNS4zIDAgMCAxLTQtMTAgMTUuMyAxNS4zIDAgMCAxIDQtMTB6Ii8+PHBhdGggZD0iTTIgMTJoMjAiLz48L3N2Zz4='; }} />
                      ) : (
                        <tab.icon size={12} className="text-[var(--text-tertiary)]" />
                      )}
                      <span
                        className="text-[9px] text-[var(--text-tertiary)] uppercase tracking-wider font-bold truncate"
                        title={tab.label}
                      >
                        {tab.label}
                      </span>
                    </div>

                    <div className="flex-1 flex items-center relative gap-1" style={{ minWidth: 40, marginRight: 8 }}>
                      <input
                        key={`input-${tab.id}-${tabStates[tab.id]?.url || ''}`}
                        type="text"
                        defaultValue={tabStates[tab.id]?.url || tab.url || ''}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.stopPropagation();
                            let val = e.target.value.trim();
                            if (!val) return;
                            const hasDot = val.includes('.');
                            const hasSpace = val.includes(' ');
                            const hasProtocol = val.startsWith('http://') || val.startsWith('https://');
                            if (!hasProtocol && (!hasDot || hasSpace)) {
                              val = `https://www.google.com/search?q=${encodeURIComponent(val)}`;
                            } else if (!hasProtocol) {
                              val = 'https://' + val.toLowerCase();
                            }
                            const wv = webviewRefs.current[tab.id];
                            if (wv) wv.loadURL(val);
                            e.target.blur();
                          }
                        }}
                        onFocus={(e) => e.target.select()}
                        placeholder="Search or enter URL"
                        className="w-full h-[20px] px-2 pr-[60px] text-[10px] bg-transparent hover:bg-black/20 focus:bg-black/40 border border-[var(--border-subtle)] rounded text-[var(--text-secondary)] placeholder:text-[var(--text-tertiary)]/50 focus:outline-none focus:border-[var(--brand-primary)] transition-all font-mono"
                      />
                      <div className="absolute right-1 flex items-center gap-0.5">
                        <button
                          onClick={() => {
                            const url = tabStates[tab.id]?.url || tab.url || '';
                            if (url) navigator.clipboard.writeText(url);
                          }}
                          className="w-4 h-4 flex items-center justify-center rounded text-[var(--text-tertiary)] hover:text-[var(--text-primary)] hover:bg-white/10 transition-colors"
                          title="Copy URL"
                        >
                          <Copy size={9} />
                        </button>
                      <div className="relative group flex items-center justify-center">
                        <button
                          onClick={(e) => handleTabMuteToggle(e, tab.id)}
                          className="w-4 h-4 flex items-center justify-center rounded text-[var(--text-tertiary)] hover:text-[var(--text-primary)] hover:bg-white/10 transition-colors"
                          title={mutedStates[tab.id] ? "Unmute" : "Mute"}
                        >
                          {mutedStates[tab.id] ? <VolumeX size={9} /> : <Volume2 size={9} />}
                        </button>

                        <div className="absolute hidden group-hover:flex flex-col items-center z-50 pt-[6px]" style={{ top: '100%', right: -5 }}>
                          <div className="flex flex-col items-center justify-center bg-[#121217] border border-white/10 rounded-lg shadow-xl" style={{ width: 24, height: 120, padding: '4px 0' }}>
                            <style>{`
                              .split-vol-slider::-webkit-slider-thumb {
                                background: var(--brand-primary) !important;
                                border-color: var(--brand-primary) !important;
                              }
                            `}</style>
                            <input
                              className="split-vol-slider"
                              type="range"
                              min={0}
                              max={100}
                              step={1}
                              orient="vertical"
                              value={Math.max(0, Math.min(100, Number(tabVolumes[tab.id] ?? 100)))}
                              onChange={(e) => handleTabVolumeChange(tab.id, e.target.value)}
                              style={{
                                WebkitAppearance: 'slider-vertical',
                                width: 14,
                                height: 82,
                                cursor: 'pointer',
                                accentColor: 'var(--brand-primary)'
                              }}
                            />
                            <div style={{ fontSize: 8, color: 'var(--text-secondary)', lineHeight: 1, fontWeight: 500, marginTop: 4 }}>
                              {Math.max(0, Math.min(100, Number(tabVolumes[tab.id] ?? 100)))}
                            </div>
                          </div>
                        </div>
                      </div>
                        <button
                          onClick={() => {
                            const url = tabStates[tab.id]?.url || tab.url || '';
                            setDownloaderInitialUrl(url);
                            setDownloaderPanelKey(prev => prev + 1);
                            setShowDownloaderPanel(true);
                            setShowJournal(false);
                          }}
                          className="w-4 h-4 flex items-center justify-center rounded text-[var(--text-tertiary)] hover:text-[var(--text-primary)] hover:bg-white/10 transition-colors"
                          title="Download Media"
                        >
                          <Download size={9} />
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center gap-0.5 shrink-0">
                      <button
                        onClick={() => moveSplitTab(tab.id, 'left')}
                        className="w-5 h-5 flex items-center justify-center rounded text-[var(--text-tertiary)] hover:text-white hover:bg-white/10 transition-colors"
                        title="Move Left"
                      >
                        <ArrowLeft size={10} />
                      </button>
                      <button
                        onClick={() => moveSplitTab(tab.id, 'up')}
                        className="w-5 h-5 flex items-center justify-center rounded text-[var(--text-tertiary)] hover:text-white hover:bg-white/10 transition-colors"
                        title="Move Up"
                      >
                        <ArrowUp size={10} />
                      </button>
                      <button
                        onClick={() => moveSplitTab(tab.id, 'down')}
                        className="w-5 h-5 flex items-center justify-center rounded text-[var(--text-tertiary)] hover:text-white hover:bg-white/10 transition-colors"
                        title="Move Down"
                      >
                        <ArrowDown size={10} />
                      </button>
                      <button
                        onClick={() => moveSplitTab(tab.id, 'right')}
                        className="w-5 h-5 flex items-center justify-center rounded text-[var(--text-tertiary)] hover:text-white hover:bg-white/10 transition-colors"
                        title="Move Right"
                      >
                        <ArrowRight size={10} />
                      </button>
                    </div>
                  </div>
                )}
                <div className={`flex-1 flex items-center justify-center ${!isSplitActive ? 'transition-all duration-300' : ''}`}>
                  {liveTabUrl && liveTabUrl.startsWith('smm://downloader') ? (
                    <DownloaderTab
                      initialUrl={new URL(liveTabUrl).searchParams.get('url')}
                      brandId={brand.id}
                      brandName={brand.name}
                      onClose={() => handleCloseTab({ stopPropagation: () => { } }, tab.id)}
                    />
                  ) : (!shouldMountWebview && liveTabUrl && liveTabUrl !== 'about:blank') ? (
                    <div
                      className="w-full h-full flex items-center justify-center bg-[var(--bg-app)] text-[var(--text-tertiary)] text-xs font-mono tracking-wide"
                      style={{ cursor: isDiscarded ? 'pointer' : 'default' }}
                      title={isDiscarded ? 'Click to reload this tab' : 'Tab is sleeping'}
                      onClick={() => {
                        if (!isDiscarded) return;
                        if (activeTab !== tab.id) setActiveTab(tab.id);
                        restoreDiscardedTab(tab.id);
                      }}
                    >
                      {isDiscarded ? 'Tab freed from memory — click to reload' : 'Sleeping tab for performance'}
                    </div>
                  ) : !isPreloadReady ? (
                    <div className="w-full h-full flex items-center justify-center bg-[var(--bg-app)] text-[var(--text-tertiary)] text-xs font-mono tracking-wide">
                      Preparing browser...
                    </div>
                  ) : mobileModes[tab.id] ? (
                    /* â”€â”€ Command Center Style Phone Slot â”€â”€ */
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', width: '100%', height: '100%', padding: '16px 0', boxSizing: 'border-box' }}>
                      <div
                        style={{
                          background: 'var(--bg-card)', border: '1px solid rgba(255,255,255,0.06)', borderRadius: 10,
                          overflow: 'hidden', transition: 'border-color .15s', display: 'flex', flexDirection: 'column',
                          width: '347px', height: '100%', flex: 'none',
                        }}
                        onMouseEnter={e => e.currentTarget.style.borderColor = 'rgba(255,255,255,0.09)'}
                        onMouseLeave={e => e.currentTarget.style.borderColor = 'rgba(255,255,255,0.06)'}
                      >
                        {/* SLOT HEADER */}
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 11px', borderBottom: '1px solid rgba(255,255,255,0.06)', background: 'var(--bg-elev-2)' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                            <div style={{
                              width: 6, height: 6, borderRadius: '50%', flexShrink: 0,
                              background: 'var(--success)',
                              boxShadow: '0 0 5px var(--success)',
                              animation: 'pulse 2s infinite',
                            }} />
                            <span style={{ fontSize: 11, fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: 120, color: 'var(--text-primary)' }}>{brand.name}</span>
                            <span style={{ fontSize: 9, fontFamily: "'Geist Mono',monospace", color: 'var(--text-tertiary)', background: 'var(--bg-surface-hover)', padding: '2px 5px', borderRadius: 3 }}>{tab.label}</span>
                          </div>
                          <div style={{ display: 'flex', gap: 3, flexShrink: 0 }}>
                            <div
                              onClick={() => webviewRefs.current[tab.id]?.reload()}
                              style={{ width: 22, height: 22, display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: 4, cursor: 'pointer', color: 'var(--text-tertiary)', transition: 'all .1s' }}
                              onMouseEnter={e => { e.currentTarget.style.background = 'var(--bg-active)'; e.currentTarget.style.color = 'var(--text-primary)'; }}
                              onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = 'var(--text-tertiary)'; }}
                              title="Reload"
                            >
                              <RefreshCw size={12} />
                            </div>
                          </div>
                        </div>

                        {/* SCREEN â€” same webview, just styled inside the phone */}
                        <div style={{ flex: 1, position: 'relative', overflow: 'hidden', background: 'var(--bg-app)' }}>
                          <>
                              <webview
                            key={`wv-mobile-${tab.id}-${webviewEpochs[tab.id] || 0}-${preloadScript ? 'ready' : 'pending'}`}
                            ref={(el) => setupWebview(el, tab.id)}
                            src={stableWebviewSrc}
                            partition={`persist:${brand.id}`}
                            useragent={MOBILE_USER_AGENT}
                            preload={preloadScript}
                            style={{ flex: 1, position: 'relative', width: '100%', height: '100%', background: 'white' }}
                            allowpopups="true"
                            plugins="true"
                            disablehtmlfullscreen="false"
                            webpreferences="backgroundThrottling=yes, contextIsolation=yes, nodeIntegration=no"
                          />
                              {permissionRequests[tab.id] && permissionRequests[tab.id].length > 0 && (
                        <div className="absolute top-2 left-4 z-50 shadow-2xl">
                              <div className="bg-[var(--bg-app)] border border-[var(--border-light)] p-3 rounded-xl flex flex-col gap-3 min-w-[280px]">
                                  <div className="flex items-start justify-between gap-3">
                                      <div className="flex gap-3">
                                          <div className="mt-0.5">
                                              <Globe size={16} className="text-[var(--text-secondary)]" />
                                          </div>
                                          <div>
                                              <h3 className="text-sm font-medium text-[var(--text-primary)]">
                                                  {permissionRequests[tab.id][0].host}
                                              </h3>
                                              <p className="text-xs text-[var(--text-tertiary)] mt-0.5">
                                                  wants to use your {permissionRequests[tab.id][0].permission}
                                              </p>
                                          </div>
                                      </div>
                                      <button onClick={() => handleResolvePermission(tab.id, permissionRequests[tab.id][0].requestId, false)} className="text-[var(--text-tertiary)] hover:text-[var(--text-primary)] transition-colors">
                                          <X size={14} />
                                      </button>
                                  </div>
                                  <div className="flex items-center justify-end gap-2 mt-1">
                                      <button onClick={() => handleResolvePermission(tab.id, permissionRequests[tab.id][0].requestId, false, true)} className="px-4 py-1.5 bg-transparent hover:bg-white/5 text-[var(--text-secondary)] hover:text-white rounded-lg text-xs font-medium transition-colors">
                                          Block
                                      </button>
                                      <button onClick={() => handleResolvePermission(tab.id, permissionRequests[tab.id][0].requestId, true, true)} className="px-4 py-1.5 bg-white/10 hover:bg-white/20 text-white rounded-lg text-xs font-medium transition-colors">
                                          Allow
                                      </button>
                                  </div>
                              </div>
                          </div>
                      )}
                              </>
                        </div>

                        {/* ANDROID NAV BAR */}
                        <div style={{ height: 40, background: 'var(--bg-app)', borderTop: '1px solid rgba(255,255,255,0.06)', display: 'flex', alignItems: 'center', justifyContent: 'space-around', padding: '0 16px', flexShrink: 0 }}>
                          <div onClick={() => webviewRefs.current[tab.id]?.goBack()} style={{ padding: 6, color: 'var(--text-tertiary)', cursor: 'pointer', transition: 'color .12s' }}
                            onMouseEnter={e => e.currentTarget.style.color = 'var(--text-primary)'} onMouseLeave={e => e.currentTarget.style.color = 'var(--text-tertiary)'}>
                            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="15 18 9 12 15 6" /></svg>
                          </div>
                          <div onClick={() => { webviewRefs.current[tab.id]?.loadURL(liveTabUrl || 'about:blank'); }} style={{ padding: 6, color: 'var(--text-tertiary)', cursor: 'pointer', transition: 'color .12s' }}
                            onMouseEnter={e => e.currentTarget.style.color = 'var(--text-primary)'} onMouseLeave={e => e.currentTarget.style.color = 'var(--text-tertiary)'}>
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 9l9-7 9 7v11a2 2 0 01-2 2H5a2 2 0 01-2-2z" /><polyline points="9 22 9 12 15 12 15 22" /></svg>
                          </div>
                          <div onClick={() => handleToggleMobile()} style={{ padding: 6, cursor: 'pointer', transition: 'color .12s', color: 'var(--brand-primary)' }}
                            onMouseEnter={e => e.currentTarget.style.color = 'var(--text-primary)'} onMouseLeave={e => e.currentTarget.style.color = 'var(--brand-primary)'}
                            title="Switch to Desktop">
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="3" width="20" height="14" rx="2" ry="2" /><line x1="8" y1="21" x2="16" y2="21" /><line x1="12" y1="17" x2="12" y2="21" /></svg>
                          </div>
                        </div>
                      </div>
                    </div>
                  ) : (!liveTabUrl || liveTabUrl === 'about:blank') ? (
                    <NewTabDashboard brand={brand} tab={tab} setTabs={setTabs} setTabStates={setTabStates} />
                  ) : (
                    <>
                      <webview
                      key={`wv-desktop-${tab.id}-${webviewEpochs[tab.id] || 0}-${preloadScript ? 'ready' : 'pending'}`}
                      ref={(el) => setupWebview(el, tab.id)}
                      src={stableWebviewSrc}
                      partition={`persist:${brand.id}`}
                      preload={preloadScript}
                      className="w-full h-full bg-white"
                      style={{ width: '100%', height: '100%', flex: '1' }}
                      allowpopups="true"
                      plugins="true"
                      disablehtmlfullscreen="false"
                      webpreferences="backgroundThrottling=yes, contextIsolation=yes, nodeIntegration=no"
                    />
                      {permissionRequests[tab.id] && permissionRequests[tab.id].length > 0 && (
                        <div className="absolute top-2 left-4 z-50 shadow-2xl">
                              <div className="bg-[var(--bg-app)] border border-[var(--border-light)] p-3 rounded-xl flex flex-col gap-3 min-w-[280px]">
                                  <div className="flex items-start justify-between gap-3">
                                      <div className="flex gap-3">
                                          <div className="mt-0.5">
                                              <Globe size={16} className="text-[var(--text-secondary)]" />
                                          </div>
                                          <div>
                                              <h3 className="text-sm font-medium text-[var(--text-primary)]">
                                                  {permissionRequests[tab.id][0].host}
                                              </h3>
                                              <p className="text-xs text-[var(--text-tertiary)] mt-0.5">
                                                  wants to use your {permissionRequests[tab.id][0].permission}
                                              </p>
                                          </div>
                                      </div>
                                      <button onClick={() => handleResolvePermission(tab.id, permissionRequests[tab.id][0].requestId, false)} className="text-[var(--text-tertiary)] hover:text-[var(--text-primary)] transition-colors">
                                          <X size={14} />
                                      </button>
                                  </div>
                                  <div className="flex items-center justify-end gap-2 mt-1">
                                      <button onClick={() => handleResolvePermission(tab.id, permissionRequests[tab.id][0].requestId, false, true)} className="px-4 py-1.5 bg-transparent hover:bg-white/5 text-[var(--text-secondary)] hover:text-white rounded-lg text-xs font-medium transition-colors">
                                          Block
                                      </button>
                                      <button onClick={() => handleResolvePermission(tab.id, permissionRequests[tab.id][0].requestId, true, true)} className="px-4 py-1.5 bg-white/10 hover:bg-white/20 text-white rounded-lg text-xs font-medium transition-colors">
                                          Allow
                                      </button>
                                  </div>
                              </div>
                          </div>
                      )}
                      </>
                  )}
                </div>
              </div>
            );
          })}

          {/* Draggable Split Divider */}
          {activeTab === 'splitview' && splitViewTabs.length !== 4 && (
            <div
              onMouseDown={(e) => {
                e.preventDefault();
                splitDragRef.current = true;
                setIsSplitDragging(true);
                document.body.style.cursor = 'col-resize';
                document.body.style.userSelect = 'none';
              }}
              className="absolute top-0 bottom-0 w-1.5 cursor-col-resize z-20"
              style={{ left: `${splitRatio}%`, transform: 'translateX(-50%)' }}
              title="Drag to resize"
            >
              <div className="absolute inset-y-0 -left-3 -right-3 z-10" />
            </div>
          )}
        </div>


        {/* Video Player Modal */}
        {playingVideo && (
          <div className="fixed inset-0 z-[100] bg-black/95 backdrop-blur-sm flex items-center justify-center p-10 animate-fade-in" onClick={() => setPlayingVideo(null)}>
            <div
              className="relative w-full max-w-6xl aspect-video bg-black rounded-xl overflow-hidden shadow-2xl border border-[var(--border-subtle)]"
              onClick={e => e.stopPropagation()}
            >
              <video
                src={`media-file://${encodeURIComponent(playingVideo)}`}
                className="w-full h-full object-contain"
                controls
                autoPlay
              />
              <button
                onClick={() => setPlayingVideo(null)}
                className="absolute top-6 right-6 p-2 bg-black/50 hover:bg-[var(--bg-surface)] text-white/50 hover:text-white rounded-full transition-colors border border-white/5 hover:border-white/10"
              >
                <X size={20} />
              </button>
            </div>
          </div>
        )}

      </div>{/* End of Left Browser Section */}

      {/* RIGHT SECTION: Downloader Side Panel */}
      {showDownloaderPanel && (
        <div
          className="w-[380px] h-full flex flex-col bg-[var(--bg-surface)] overflow-hidden shrink-0 font-sans z-[60]"
          style={{ borderLeft: '1px solid var(--border-subtle)' }}
        >
          <div
            style={{
              padding: '0 14px',
              borderBottom: '1px solid var(--border-subtle)',
              background: 'var(--bg-surface)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexShrink: 0,
              height: 38
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Download size={14} style={{ color: 'var(--brand-primary)' }} />
              <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)' }}>Downloader</span>
            </div>
            <button
              onClick={() => setShowDownloaderPanel(false)}
              className="p-1.5 hover:bg-white/5 rounded-md text-[var(--text-tertiary)] hover:text-white transition-colors"
            >
              <X size={14} />
            </button>
          </div>
          <div style={{ position: 'relative', flex: 1, minHeight: 0 }}>
            <DownloaderTab
              key={downloaderPanelKey}
              initialUrl={downloaderInitialUrl}
              brandId={brand.id}
              brandName={brand.name}
            />
          </div>
        </div>
      )}

      {/* RIGHT SECTION: Content Journal â€” Side-by-Side Version */}
      {showJournal && (
        <div
          className="notes-main-container journal-panel w-[380px] h-full flex flex-col bg-[var(--bg-surface)] overflow-hidden shrink-0 font-sans z-[60]"
          style={{
            borderLeft: '1px solid var(--bd0)',
            '--e1': 'var(--bg-surface)',
            '--e2': 'var(--bg-card)',
            '--e3': 'var(--bg-elev-2)',
            '--bd0': 'var(--border-subtle)',
            '--bd1': 'var(--border-highlight)',
            '--em-400': 'var(--success)',
            '--em-bg': 'rgba(53,211,154,0.1)',
            '--em-bd': 'rgba(53,211,154,0.22)',
            '--rose-400': 'var(--danger)',
            '--rose-bg': 'rgba(255,107,122,0.1)',
            '--rose-bd': 'rgba(255,107,122,0.22)',
            '--amb-400': 'var(--warning)',
            '--amb-bg': 'rgba(245,196,81,0.1)',
            '--amb-bd': 'rgba(245,196,81,0.22)',
            '--t1': 'var(--text-primary)',
            '--t2': 'var(--text-secondary)',
            '--t3': 'var(--text-tertiary)',
            '--t4': 'var(--text-dim)',
            '--ff-mono': "'Geist Mono', monospace"
          }}
        >
          {/* Header with animated icon swap */}
          <style>{`
            .journal-icon-swap { display: flex; align-items: center; position: relative; width: 36px; height: 18px; }
            .journal-icon-swap .ico { position: absolute; transition: all .35s cubic-bezier(.4,.0,.2,1); cursor: pointer; display: flex; align-items: center; border: none; background: none; padding: 0; }
            .journal-icon-swap .ico.left { left: 0; }
            .journal-icon-swap .ico.right { left: 20px; }
            .journal-icon-swap .ico.active { color: var(--text-primary); }
            .journal-icon-swap .ico.dim { color: var(--text-dim); }
            .journal-icon-swap .ico.dim:hover { color: var(--text-secondary); }
          `}</style>
          <div style={{ padding: '0 14px', borderBottom: '1px solid var(--bd0)', background: 'var(--e1)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexShrink: 0, height: 38, transition: 'background 0.2s' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <div className="journal-icon-swap">
                <button
                  className={`ico ${showNotes ? 'left dim' : 'right active'}`}
                  onClick={() => { if (showNotes) setShowNotes(false); }}
                  title="Content Journal"
                >
                  <svg width="16" height="16" viewBox="0 0 106.86 122.88" fill="currentColor" xmlns="http://www.w3.org/2000/svg">
                    <path d="M46.77,116.58c1.74,0,3.15,1.41,3.15,3.15c0,1.74-1.41,3.15-3.15,3.15H7.33c-2.02,0-3.85-0.82-5.18-2.15 C0.82,119.4,0,117.57,0,115.55V7.33c0-2.02,0.82-3.85,2.15-5.18C3.48,0.82,5.31,0,7.33,0h90.02c2.02,0,3.85,0.83,5.18,2.15 c1.33,1.33,2.15,3.16,2.15,5.18v50.14c0,1.74-1.41,3.15-3.15,3.15c-1.74,0-3.15-1.41-3.15-3.15V7.33c0-0.28-0.12-0.54-0.31-0.72 c-0.19-0.19-0.45-0.31-0.72-0.31H7.33c-0.28,0-0.54,0.12-0.73,0.3C6.42,6.8,6.3,7.05,6.3,7.33v108.21c0,0.28,0.12,0.54,0.31,0.72 c0.19,0.19,0.45,0.31,0.73,0.31H46.77L46.77,116.58z M98.7,74.34c-0.51-0.49-1.1-0.72-1.78-0.71c-0.68,0.01-1.26,0.28-1.74,0.78 l-3.91,4.07l10.97,10.59l3.95-4.11c0.47-0.48,0.67-1.1,0.66-1.78c-0.01-0.67-0.25-1.28-0.73-1.74L98.7,74.34L98.7,74.34z M78.21,114.01c-1.45,0.46-2.89,0.94-4.33,1.41c-1.45,0.48-2.89,0.97-4.33,1.45c-3.41,1.12-5.32,1.74-5.72,1.85 c-0.39,0.12-0.16-1.48,0.7-4.81l2.71-10.45l0,0l20.55-21.38l10.96,10.55L78.21,114.01L78.21,114.01z M31.58,41.08 c-1.74,0-3.15-1.41-3.15-3.15s1.41-3.15,3.15-3.15h41.54c1.74,0,3.15,1.41,3.15,3.15s-1.41,3.15-3.15,3.15H31.58L31.58,41.08z M31.58,85.77c-1.74,0-3.16-1.43-3.16-3.19s1.41-3.19,3.16-3.19h20.47c1.74,0,3.16,1.43,3.16,3.19s-1.41,3.19-3.16,3.19H31.58 L31.58,85.77z M31.58,63.41c-1.74,0-3.15-1.41-3.15-3.15s1.41-3.15,3.15-3.15h41.54c1.74,0,3.15,1.41,3.15,3.15 s-1.41,3.15-3.15,3.15H31.58L31.58,63.41z" />
                  </svg>
                </button>
                <button
                  className={`ico ${showNotes ? 'right active' : 'left dim'}`}
                  onClick={() => { if (!showNotes) setShowNotes(true); }}
                  title="Notes"
                >
                  <svg width="16" height="16" viewBox="0 0 412 511.56" fill="currentColor" xmlns="http://www.w3.org/2000/svg">
                    <path fillRule="nonzero" d="M32.24 0h229.59a9.06 9.06 0 016.77 3.04l140.63 136.27a8.971 8.971 0 012.74 6.48h.03V479.32c0 8.83-3.63 16.88-9.47 22.74l-.05.05c-5.86 5.83-13.9 9.45-22.72 9.45H32.24c-8.87 0-16.94-3.63-22.78-9.47C3.63 496.26 0 488.19 0 479.32V32.24C0 23.37 3.63 15.3 9.46 9.46 15.3 3.63 23.37 0 32.24 0zm56.24 414.35c-5.01 0-9.08-4.06-9.08-9.07 0-5.01 4.07-9.08 9.08-9.08h235.04c5.01 0 9.07 4.07 9.07 9.08s-4.06 9.07-9.07 9.07H88.48zm0-74.22c-5.01 0-9.08-4.06-9.08-9.07 0-5.01 4.07-9.08 9.08-9.08h231.38c5.01 0 9.08 4.07 9.08 9.08s-4.07 9.07-9.08 9.07H88.48zm0-74.22c-5.01 0-9.08-4.07-9.08-9.08s4.07-9.07 9.08-9.07H275.7c5.01 0 9.08 4.06 9.08 9.07 0 5.01-4.07 9.08-9.08 9.08H88.48zm0-74.23c-5.01 0-9.08-4.06-9.08-9.07 0-5.01 4.07-9.08 9.08-9.08h114.45c5.01 0 9.07 4.07 9.07 9.08s-4.06 9.07-9.07 9.07H88.48zm0-74.22c-5.01 0-9.08-4.06-9.08-9.07a9.08 9.08 0 019.08-9.08h56.29a9.08 9.08 0 019.08 9.08c0 5.01-4.07 9.07-9.08 9.07H88.48zm176.37-92.85v114.4h118.07L264.85 24.61zm129 132.55H255.78c-5.01 0-9.08-4.07-9.08-9.08V18.15H32.24c-3.86 0-7.39 1.59-9.95 4.15-2.55 2.55-4.14 6.08-4.14 9.94v447.08c0 3.86 1.59 7.39 4.14 9.94 2.56 2.56 6.09 4.15 9.95 4.15h347.52c3.89 0 7.41-1.58 9.94-4.11l.04-.04c2.53-2.53 4.11-6.05 4.11-9.94V157.16z" />
                  </svg>
                </button>
              </div>
              <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--t1)' }}>{showNotes ? 'Notes' : 'Content Journal'}</span>
            </div>
            <button onClick={handleToggleJournal} className="p-1.5 hover:bg-white/5 rounded-md text-[var(--t3)] hover:text-white transition-colors">
              <X size={14} />
            </button>
          </div>

          {/* Content Area: Notes or Journal */}
          {showNotes ? (
            <NotesEditor brandId={brand.id} brandName={brand.name} allBrands={allBrands} onOpenLink={openUrlInWorkspaceTab} />
          ) : (
            <div style={{ flex: 1, overflowY: 'auto', padding: 14, display: 'flex', flexDirection: 'column', gap: 8, willChange: 'transform', WebkitOverflowScrolling: 'touch' }}>

              {/* Summary Donut Stats */}
              <div style={{ background: 'var(--e3)', border: '1px solid var(--bd0)', borderRadius: 10, padding: 12 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                  <div style={{ position: 'relative', flexShrink: 0, width: 72, height: 72 }}>
                    <svg width="72" height="72" viewBox="0 0 72 72">
                      {(() => {
                        const total = (journalStats.viral + journalStats.avg + journalStats.flop) || 1;
                        const data = [
                          { v: journalStats.viral, c: 'var(--em-400)' },
                          { v: journalStats.avg, c: 'var(--amb-400)' },
                          { v: journalStats.flop, c: 'var(--rose-400)' }
                        ];
                        const r = 26, cx = 36, cy = 36, circ = 2 * Math.PI * r;
                        let offset = 0;
                        const gap = 2; // Split gap width

                        const slices = data.map((d, i) => {
                          const pct = d.v / total;
                          const len = Math.max(0, (pct * circ) - gap);
                          const el = <circle key={i} cx={cx} cy={cy} r={r} fill="none" stroke={d.c} strokeWidth="10" strokeDasharray={`${len} ${circ - len}`} strokeDashoffset={-offset} strokeLinecap="butt" transform="rotate(-90 36 36)" style={{ transition: 'all .4s' }} />;
                          offset += (pct * circ);
                          return el;
                        });
                        return (
                          <>
                            <circle cx={cx} cy={cy} r={r} fill="none" stroke="rgba(255,255,255,0.05)" strokeWidth="10" />
                            {slices}
                          </>
                        );
                      })()}
                    </svg>
                    <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column' }}>
                      <span style={{ fontSize: 10, fontWeight: 700 }}>{journalStats.viral + journalStats.avg + journalStats.flop}</span>
                      <span style={{ fontSize: 9, fontFamily: 'var(--ff-mono)', color: 'var(--t3)' }}>posts</span>
                    </div>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    {[['Viral', journalStats.viral, 'var(--em-400)'], ['Average', journalStats.avg, 'var(--amb-400)'], ['Flop', journalStats.flop, 'var(--rose-400)']].map(([l, v, c]) => (
                      <div key={l} style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: 11, color: 'var(--t2)' }}>
                        <div style={{ width: 8, height: 8, borderRadius: 2, background: c, flexShrink: 0 }} />
                        <span>{l}</span>
                        <span style={{ fontSize: 9, fontFamily: 'var(--ff-mono)', marginLeft: 'auto', color: c }}>{v}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div style={{ height: 1, background: 'var(--bd0)' }} />

              {/* Post URL Inputs â€” Multiple Links */}
              <div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 5 }}>
                  <label style={{ fontSize: 9, fontWeight: 700, letterSpacing: '.11em', textTransform: 'uppercase', color: 'var(--t3)', fontFamily: 'var(--ff-mono)' }}>Post URL{journalLinks.length > 1 ? 's' : ''}</label>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                  {journalLinks.map((link, i) => (
                    <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                      {link.trim() && getFaviconUrl(link.trim()) && (
                        <img src={getFaviconUrl(link.trim())} alt="" style={{ width: 14, height: 14, borderRadius: 2, flexShrink: 0 }} onError={e => e.target.style.display = 'none'} />
                      )}
                      <input
                        value={link}
                        onChange={e => {
                          const updated = [...journalLinks];
                          updated[i] = e.target.value;
                          setJournalLinks(updated);
                        }}
                        placeholder={`https://... ${i > 0 ? '(Link ' + (i + 1) + ')' : ''}`}
                        style={{ flex: 1, background: 'var(--e3)', border: '1px solid var(--bd0)', borderRadius: 6, padding: '8px 11px', fontSize: 12, color: 'var(--t1)', outline: 'none' }}
                      />
                      {journalLinks.length > 1 && (
                        <button
                          onClick={() => setJournalLinks(prev => prev.filter((_, idx) => idx !== i))}
                          style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--t4)', padding: 2, display: 'flex', transition: 'color .12s' }}
                          onMouseEnter={e => e.currentTarget.style.color = 'var(--danger)'}
                          onMouseLeave={e => e.currentTarget.style.color = 'var(--t4)'}
                          title="Remove this link"
                        >
                          <X size={12} />
                        </button>
                      )}
                      {i === journalLinks.length - 1 && (
                        <button
                          onClick={() => setJournalLinks(prev => [...prev, ''])}
                          style={{ background: 'none', border: '1px solid var(--bd0)', borderRadius: 5, cursor: 'pointer', color: 'var(--t3)', padding: '3px 4px', display: 'flex', transition: 'all .12s', flexShrink: 0 }}
                          onMouseEnter={e => { e.currentTarget.style.borderColor = 'var(--brand-primary)'; e.currentTarget.style.color = 'var(--text-primary)'; }}
                          onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--bd0)'; e.currentTarget.style.color = 'var(--t3)'; }}
                          title="Add another link"
                        >
                          <Plus size={12} />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Verdict Selection */}
              <div>
                <label style={{ fontSize: 9, fontWeight: 700, letterSpacing: '.11em', textTransform: 'uppercase', color: 'var(--t3)', marginBottom: 5, display: 'block', fontFamily: 'var(--ff-mono)' }}>Verdict</label>
                <div style={{ display: 'flex', gap: 5 }}>
                  {[['viral', 'Viral'], ['avg', 'Average'], ['flop', 'Flop']].map(([v, l]) => (
                    <div key={v} onClick={() => setJournalVerdict(v)} style={{ flex: 1, padding: '7px 4px', border: `1px solid ${journalVerdict === v ? (v === 'viral' ? 'var(--em-bd)' : v === 'flop' ? 'var(--rose-bd)' : 'var(--amb-bd)') : 'var(--bd0)'}`, borderRadius: 6, textAlign: 'center', fontSize: 10, fontWeight: 700, cursor: 'pointer', fontFamily: 'var(--ff-mono)', color: journalVerdict === v ? (v === 'viral' ? 'var(--em-400)' : v === 'flop' ? 'var(--rose-400)' : 'var(--amb-400)') : 'var(--t3)', background: journalVerdict === v ? (v === 'viral' ? 'var(--em-bg)' : v === 'flop' ? 'var(--rose-bg)' : 'var(--amb-bg)') : 'transparent', transition: 'all .12s' }}>{l}</div>
                  ))}
                </div>
              </div>

              {/* Notes */}
              <div>
                <label style={{ fontSize: 9, fontWeight: 700, letterSpacing: '.11em', textTransform: 'uppercase', color: 'var(--t3)', marginBottom: 5, display: 'block', fontFamily: 'var(--ff-mono)' }}>Notes</label>
                <textarea value={journalNotes} onChange={e => setJournalNotes(e.target.value)} rows={3} placeholder="What made this perform this way?" style={{ width: '100%', background: 'var(--e3)', border: '1px solid var(--bd0)', borderRadius: 6, padding: '8px 11px', fontSize: 12, color: 'var(--t1)', outline: 'none', resize: 'vertical', lineHeight: 1.6 }} />
              </div>

              <div style={{ display: 'flex', gap: 6 }}>
                <button onClick={handleSaveJournalLog} disabled={savingJournal || !journalNotes.trim()} style={{ flex: 1, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6, padding: '7px 14px', borderRadius: 6, fontSize: 12, fontWeight: 600, cursor: (savingJournal || !journalNotes.trim()) ? 'not-allowed' : 'pointer', border: 'none', background: (savingJournal || !journalNotes.trim()) ? 'var(--bg-surface-hover)' : 'var(--bg-active)', color: '#fff', transition: 'all .12s' }}>
                  <Save size={13} />
                  {savingJournal ? 'Saving...' : editingJournalId ? 'Update Entry' : 'Save Entry'}
                </button>
                <button onClick={() => { setJournalLinks(['']); setJournalNotes(''); setJournalVerdict('avg'); setEditingJournalId(null); }} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '7px 14px', borderRadius: 6, fontSize: 12, fontWeight: 600, cursor: 'pointer', border: '1px solid var(--bd0)', background: 'var(--e3)', color: 'var(--t2)', transition: 'all .12s' }}>{editingJournalId ? 'Cancel' : 'Clear'}</button>
              </div>

              <div style={{ height: 1, background: 'var(--bd0)', margin: '2px 0' }} />

              {/* History Logs */}
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 2 }}>
                <span style={{ fontSize: 9, fontWeight: 700, letterSpacing: '.11em', textTransform: 'uppercase', color: 'var(--t3)', fontFamily: 'var(--ff-mono)' }}>History ({journalLogs.length})</span>
                <button onClick={loadJournalHistory} className="text-[var(--t3)] hover:text-white transition-colors p-1"><RefreshCw size={11} /></button>
              </div>

              {loadingJournal ? (
                <div style={{ textAlign: 'center', padding: '16px 0', color: 'var(--t3)', fontSize: 11 }}>Loading...</div>
              ) : (!journalLogs || journalLogs.length === 0) ? (
                <div style={{ textAlign: 'center', padding: '16px 0', color: 'var(--t3)', fontSize: 11 }}>No audit logs yet. Start analyzing!</div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {/* Click outside overlay to close menu */}
                  {journalMenuOpen && (
                    <div style={{ position: 'fixed', inset: 0, zIndex: 90 }} onClick={() => { setJournalMenuOpen(null); setJournalMoveMenu(null); }} />
                  )}
                  {(Array.isArray(journalLogs) ? journalLogs : []).filter(Boolean).slice(0, 20).map((log, idx) => {
                    // Support both legacy single link and new multi-links
                    const allLinks = log.links && log.links.length > 0 ? log.links : (log.link ? [log.link] : []);
                    return (
                      <div key={log.id || idx} style={{ background: 'var(--e3)', border: '1px solid var(--bd0)', borderRadius: 8, padding: '6px 8px', transition: 'border-color .12s', position: 'relative', display: 'flex', alignItems: 'center', gap: 6 }} onMouseEnter={e => e.currentTarget.style.borderColor = 'var(--bd1)'} onMouseLeave={e => e.currentTarget.style.borderColor = 'var(--bd0)'}>
                        {/* Left content */}
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 5, marginBottom: 4 }}>
                            {/* Favicons inline â€” clickable to open link */}
                            {allLinks.map((lnk, li) => {
                              const faviconSrc = getFaviconUrl(lnk);
                              return faviconSrc ? (
                                <img
                                  key={li}
                                  src={faviconSrc}
                                  alt=""
                                  title={lnk}
                                  onClick={() => openUrlInWorkspaceTab(lnk)}
                                  style={{ width: 12, height: 12, borderRadius: 2, flexShrink: 0, cursor: 'pointer', transition: 'transform .12s' }}
                                  onMouseEnter={e => e.currentTarget.style.transform = 'scale(1.25)'}
                                  onMouseLeave={e => e.currentTarget.style.transform = 'scale(1)'}
                                  onError={e => e.target.style.display = 'none'}
                                />
                              ) : null;
                            })}
                            <span style={{ fontSize: 10, color: 'var(--t3)', fontFamily: 'var(--ff-mono)' }}>
                              {log.date && !isNaN(new Date(log.date).getTime()) ? new Date(log.date).toLocaleDateString('en-IN', { month: 'short', day: 'numeric' }) : 'Recent'}
                            </span>
                            <span style={{ display: 'inline-flex', alignItems: 'center', padding: '1px 6px', borderRadius: 99, fontSize: 8, fontWeight: 700, fontFamily: 'var(--ff-mono)', background: log.verdict === 'viral' ? 'var(--em-bg)' : log.verdict === 'flop' ? 'var(--rose-bg)' : 'var(--amb-bg)', color: log.verdict === 'viral' ? 'var(--em-400)' : log.verdict === 'flop' ? 'var(--rose-400)' : 'var(--amb-400)', border: `1px solid ${log.verdict === 'viral' ? 'var(--em-bd)' : log.verdict === 'flop' ? 'var(--rose-bd)' : 'var(--amb-bd)'}` }}>{log.verdict || 'N/A'}</span>
                          </div>
                          <p style={{ fontSize: 11, color: 'var(--t2)', lineHeight: 1.45, wordBreak: 'break-word', margin: 0, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden', textOverflow: 'ellipsis' }}>{log.notes || ''}</p>
                        </div>
                        {/* Three Dots Menu â€” middle right */}
                        <div style={{ position: 'relative', zIndex: journalMenuOpen === log.id ? 95 : 1, flexShrink: 0 }}>
                          <button
                            onClick={(e) => { e.stopPropagation(); setJournalMenuOpen(journalMenuOpen === log.id ? null : log.id); setJournalMoveMenu(null); }}
                            style={{ padding: '5px', borderRadius: 5, display: 'inline-flex', color: 'var(--text-secondary)', cursor: 'pointer', border: 'none', background: 'rgba(255,255,255,0.06)', transition: 'all .1s', flexShrink: 0 }}
                            onMouseEnter={e => { e.currentTarget.style.color = 'var(--text-primary)'; e.currentTarget.style.background = 'rgba(255,255,255,0.12)'; }}
                            onMouseLeave={e => { e.currentTarget.style.color = 'var(--text-secondary)'; e.currentTarget.style.background = 'rgba(255,255,255,0.06)'; }}
                          >
                            <MoreVertical size={14} />
                          </button>
                          {journalMenuOpen === log.id && (
                            <div style={{
                              position: 'absolute',
                              right: 0,
                              bottom: idx >= journalLogs.length - 3 && journalLogs.length > 3 ? '100%' : 'auto',
                              top: idx >= journalLogs.length - 3 && journalLogs.length > 3 ? 'auto' : '100%',
                              marginBottom: idx >= journalLogs.length - 3 && journalLogs.length > 3 ? 4 : 0,
                              marginTop: idx >= journalLogs.length - 3 && journalLogs.length > 3 ? 0 : 4,
                              zIndex: 100, background: 'var(--bg-elev-2)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 8, boxShadow: '0 8px 24px rgba(0,0,0,0.5)', minWidth: 160, padding: 4
                            }}>
                              {/* Edit */}
                              <div
                                onClick={(e) => { e.stopPropagation(); handleEditJournalLog(log); }}
                                style={{ padding: '6px 10px', borderRadius: 5, cursor: 'pointer', fontSize: 11, color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: 7, transition: 'background .1s' }}
                                onMouseEnter={e => e.currentTarget.style.background = 'rgba(255,255,255,0.06)'}
                                onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                              >
                                <Pencil size={11} /> Edit Entry
                              </div>
                              {/* Move to Brand */}
                              <div
                                onClick={(e) => { e.stopPropagation(); setJournalMoveMenu(journalMoveMenu === log.id ? null : log.id); }}
                                style={{ padding: '6px 10px', borderRadius: 5, cursor: 'pointer', fontSize: 11, color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: 7, transition: 'background .1s' }}
                                onMouseEnter={e => e.currentTarget.style.background = 'rgba(255,255,255,0.06)'}
                                onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                              >
                                <ArrowRight size={11} /> Move to Brand <ChevronDown size={9} style={{ marginLeft: 'auto' }} />
                              </div>
                              {journalMoveMenu === log.id && (
                                <div style={{ padding: '2px 6px', maxHeight: 120, overflowY: 'auto' }}>
                                  {allBrands.filter(b => b.id !== brand.id).map(b => (
                                    <div key={b.id}
                                      onClick={(e) => { e.stopPropagation(); handleMoveJournalLog(log.id, b.id); }}
                                      style={{ padding: '5px 10px', borderRadius: 4, cursor: 'pointer', fontSize: 10, color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: 6 }}
                                      onMouseEnter={e => e.currentTarget.style.background = 'rgba(166,176,192,0.2)'}
                                      onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                                    >
                                      <div style={{ width: 7, height: 7, borderRadius: '50%', background: b.color || 'var(--brand-primary)', flexShrink: 0 }} />
                                      {b.name}
                                    </div>
                                  ))}
                                  {allBrands.filter(b => b.id !== brand.id).length === 0 && (
                                    <div style={{ padding: '5px 10px', fontSize: 9, color: 'var(--text-dim)' }}>No other brands</div>
                                  )}
                                </div>
                              )}
                              <div style={{ height: 1, background: 'rgba(255,255,255,0.06)', margin: '3px 0' }} />
                              {/* Delete */}
                              <div
                                onClick={(e) => { e.stopPropagation(); setJournalMenuOpen(null); handleDeleteJournalLog(log.id); }}
                                style={{ padding: '6px 10px', borderRadius: 5, cursor: 'pointer', fontSize: 11, color: 'var(--danger)', display: 'flex', alignItems: 'center', gap: 7, transition: 'background .1s' }}
                                onMouseEnter={e => e.currentTarget.style.background = 'rgba(251,113,133,0.1)'}
                                onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                              >
                                <Trash2 size={11} /> Delete
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {contextMenu && (
        <>
          <div style={{ position: 'fixed', inset: 0, zIndex: 99998 }} onClick={() => setContextMenu(null)} onContextMenu={(e) => { e.preventDefault(); setContextMenu(null); }} />
          <div style={{
            position: 'fixed', top: contextMenu.y, left: contextMenu.x, zIndex: 99999,
            background: '#2b2b2d', border: '1px solid rgba(255,255,255,0.09)', borderRadius: 8, padding: '6px 0',
            minWidth: 240, boxShadow: '0 8px 32px rgba(0,0,0,0.8)', fontFamily: "'Outfit', sans-serif"
          }}>
            <style>{`.ctx-btn:hover { background: #3c3c3e; color: var(--text-primary) !important; } .ctx-btn { padding: 5px 14px; font-size: 12px; color: var(--text-primary); cursor: pointer; transition: all .1s; display: flex; align-items: center; gap: 8px; }`}</style>

            <div className="ctx-btn" onClick={(e) => handleContextMenuOption('new-right', e)}><span>➕</span> <span>New tab to the right</span></div>
            <div className="ctx-btn" onClick={(e) => handleContextMenuOption('new-window', e)}><span>↗️</span> <span>Move tab to new window</span></div>

            <div style={{ height: 1, background: 'rgba(255,255,255,0.06)', margin: '4px 0' }} />

            <div className="ctx-btn" onClick={(e) => handleContextMenuOption('reload', e)}><span>🔄</span> <span style={{ flex: 1 }}>Reload</span><span style={{ opacity: 0.5, fontSize: 10 }}>Ctrl+R</span></div>
            <div className="ctx-btn" onClick={(e) => handleContextMenuOption('duplicate', e)}><span>📑</span> <span>Duplicate</span></div>
            <div className="ctx-btn" onClick={(e) => handleContextMenuOption('mute', e)}><span>{mutedStates[contextMenu.tabId] ? '🔊' : '🔇'}</span> <span>{mutedStates[contextMenu.tabId] ? 'Unmute tab' : 'Mute tab'}</span></div>
            <div className="ctx-btn" onClick={(e) => handleContextMenuOption('pin', e)}><span>📌</span> <span>{pinnedTabs.includes(contextMenu.tabId) ? 'Unpin tab' : 'Pin (never sleep)'}</span></div>
            <div className="ctx-btn" onClick={(e) => handleContextMenuOption('sleep-now', e)}><span>😴</span> <span>Sleep tab now</span></div>
            <div className="ctx-btn" onClick={(e) => handleContextMenuOption('discard-now', e)}><span>🧹</span> <span>Free memory now</span></div>

            {(allBrands || []).filter(b => b.id !== brand.id).length > 0 && (
              <>
                <div style={{ height: 1, background: 'rgba(255,255,255,0.06)', margin: '4px 0' }} />
                <div style={{ padding: '5px 14px 3px', fontSize: 9, letterSpacing: '.12em', textTransform: 'uppercase', color: '#888' }}>Send tab to workspace</div>
                {(allBrands || []).filter(b => b.id !== brand.id).map(b => (
                  <div key={b.id} className="ctx-btn" onClick={(e) => handleContextMenuOption('send:' + b.id, e)}>
                    <span style={{ width: 8, height: 8, borderRadius: '50%', background: b.color || '#60a5fa' }} />
                    <span>{b.name}</span>
                  </div>
                ))}
              </>
            )}

            <div style={{ height: 1, background: 'rgba(255,255,255,0.06)', margin: '4px 0' }} />

            <div className="ctx-btn" onClick={(e) => handleContextMenuOption('close', e)}><span>❌</span> <span style={{ flex: 1 }}>Close</span><span style={{ opacity: 0.5, fontSize: 10 }}>Ctrl+W</span></div>
            <div className="ctx-btn" onClick={(e) => handleContextMenuOption('close-other', e)}><span>🗑️</span> <span>Close other tabs</span></div>
            <div className="ctx-btn" onClick={(e) => handleContextMenuOption('close-right', e)}><span>⏭️</span> <span>Close tabs to the right</span></div>
          </div>
        </>
      )}

    </div >
  );
};

// â”€â”€ New Tab Dashboard Component â”€â”€
const NewTabDashboard = ({ brand, tab, setTabs, setTabStates }) => {
  const [speedDials, setSpeedDials] = useState(() => {
    const saved = localStorage.getItem(`smm-speed-dials-${brand.id}`);
    return saved ? JSON.parse(saved) : [
      { label: 'Instagram', url: 'https://www.instagram.com', domain: 'instagram.com' },
      { label: 'Facebook', url: 'https://www.facebook.com', domain: 'facebook.com' },
      { label: 'YouTube', url: 'https://www.youtube.com', domain: 'youtube.com' },
      { label: 'Canva', url: 'https://www.canva.com', domain: 'canva.com' },
      { label: 'Pinterest', url: 'https://www.pinterest.com', domain: 'pinterest.com' },
      { label: 'ChatGPT', url: 'https://chatgpt.com', domain: 'chatgpt.com' },
    ];
  });

  const [isAdding, setIsAdding] = useState(false);
  const [editingIndex, setEditingIndex] = useState(null);
  const [dialLabel, setDialLabel] = useState('');
  const [dialUrl, setDialUrl] = useState('');
  const [menuIndex, setMenuIndex] = useState(null);
  const saveDialsTimerRef = useRef(null);

  useEffect(() => {
    if (saveDialsTimerRef.current) clearTimeout(saveDialsTimerRef.current);
    saveDialsTimerRef.current = setTimeout(() => {
      localStorage.setItem(`smm-speed-dials-${brand.id}`, JSON.stringify(speedDials));
      saveDialsTimerRef.current = null;
    }, 300);
    return () => {
      if (saveDialsTimerRef.current) {
        clearTimeout(saveDialsTimerRef.current);
        saveDialsTimerRef.current = null;
      }
    };
  }, [speedDials, brand.id]);

  const handleSaveDial = () => {
    if (!dialLabel.trim() || !dialUrl.trim()) return;
    let url = dialUrl.trim();
    if (!url.startsWith('http')) url = 'https://' + url;
    let domain = url;
    try { domain = new URL(url).hostname; } catch (e) { }

    const newDial = { label: dialLabel.trim(), url, domain };

    if (editingIndex !== null) {
      setSpeedDials(prev => prev.map((d, i) => i === editingIndex ? newDial : d));
      setEditingIndex(null);
    } else {
      setSpeedDials(prev => [...prev, newDial]);
    }

    setDialLabel('');
    setDialUrl('');
    setIsAdding(false);
  };

  const handleDeleteDial = (index) => {
    setSpeedDials(prev => prev.filter((_, i) => i !== index));
    setMenuIndex(null);
  };

  const handleNavigateDirect = (input) => {
    let targetUrl = input.trim();
    const isUrl = targetUrl.includes('.') && (!targetUrl.includes(' ') || targetUrl.startsWith('http'));
    if (!targetUrl.startsWith('http://') && !targetUrl.startsWith('https://')) {
      if (isUrl) {
        targetUrl = 'https://' + targetUrl.toLowerCase();
      } else {
        targetUrl = `https://www.google.com/search?q=${encodeURIComponent(targetUrl)}`;
      }
    } else {
      // Lowercase hostname for consistency
      try {
        const parsed = new URL(targetUrl);
        parsed.hostname = parsed.hostname.toLowerCase();
        targetUrl = parsed.toString();
      } catch (_) { }
    }
    if (setTabs) setTabs(prev => prev.map(t => t.id === tab.id ? { ...t, url: targetUrl } : t));
    if (setTabStates) setTabStates(prev => ({ ...prev, [tab.id]: { ...(prev[tab.id] || { loading: false }), url: targetUrl } }));
  };

  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', background: 'var(--bg-app)', color: 'var(--text-primary)', fontFamily: "'Outfit', sans-serif", position: 'relative', overflow: 'hidden' }} onClick={() => setMenuIndex(null)}>
      

      <div style={{ zIndex: 1, textAlign: 'center', maxWidth: 600, width: '100%', padding: '0 20px' }}>
        <p style={{ fontSize: 13, color: 'var(--text-tertiary)', fontWeight: 600, letterSpacing: '.04em', marginBottom: 8, fontFamily: "'Geist Mono',monospace" }}>WELCOME TO</p>
        <h1 style={{ fontSize: 32, fontWeight: 800, color: '#f8fafc', letterSpacing: '-.02em', marginBottom: 30 }}>{brand.name} Workspace</h1>

        <div style={{ position: 'relative', width: '100%', maxWidth: 460, margin: '0 auto 40px' }}>
          <input
            type="text"
            placeholder="Search Google or type a URL..."
            onKeyDown={(e) => { if (e.key === 'Enter' && e.target.value.trim()) handleNavigateDirect(e.target.value); }}
            style={{ width: '100%', padding: '12px 18px', paddingRight: 44, paddingLeft: 18, borderRadius: 12, background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.07)', outline: 'none', color: 'var(--text-primary)', fontSize: 13, transition: 'all .15s', boxShadow: '0 4px 16px rgba(0,0,0,0.3)' }}
            onFocus={e => { e.currentTarget.style.borderColor = 'rgba(185,196,213,0.35)'; e.currentTarget.style.background = 'rgba(255,255,255,0.05)'; }}
            onBlur={e => { e.currentTarget.style.borderColor = 'rgba(255,255,255,0.07)'; e.currentTarget.style.background = 'rgba(255,255,255,0.03)'; }}
          />
          <svg style={{ position: 'absolute', right: 16, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-tertiary)' }} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor\" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" /></svg>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12, width: '100%', maxWidth: 460, margin: '0 auto' }}>
          {speedDials.map((dial, index) => (
            <div
              key={dial.url + index}
              onClick={() => handleNavigateDirect(dial.url)}
              style={{ padding: '14px', background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: 10, cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, transition: 'all .12s', position: 'relative' }}
              onMouseEnter={e => { e.currentTarget.style.background = 'rgba(255,255,255,0.04)'; }}
              onMouseLeave={e => { e.currentTarget.style.background = 'rgba(255,255,255,0.02)'; }}
            >
              {/* Three Dots Menu Triggers */}
              <div
                onClick={(e) => { e.stopPropagation(); setMenuIndex(menuIndex === index ? null : index); }}
                style={{ position: 'absolute', top: 8, right: 8, padding: 4, borderRadius: 4, color: 'var(--text-tertiary)', transition: 'color .1s' }}
                onMouseEnter={e => e.currentTarget.style.color = 'var(--text-primary)'}
                onMouseLeave={e => e.currentTarget.style.color = 'var(--text-tertiary)'}
              >
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="1" /><circle cx="12" cy="5" r="1" /><circle cx="12" cy="19" r="1" /></svg>
              </div>

              {menuIndex === index && (
                <div style={{ position: 'absolute', top: 25, right: 8, background: '#1a1a1c', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 6, padding: 0, zIndex: 10, minWidth: 80, overflow: 'hidden', boxShadow: '0 4px 12px rgba(0,0,0,0.5)' }} onClick={e => e.stopPropagation()}>
                  <div onClick={() => { setEditingIndex(index); setDialLabel(dial.label); setDialUrl(dial.url); setIsAdding(true); setMenuIndex(null); }} style={{ padding: '7px 10px', fontSize: 10, color: 'var(--text-primary)', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 5 }} className="hover:bg-white/10"><Pencil size={10} /> Edit</div>
                  <div onClick={() => handleDeleteDial(index)} style={{ padding: '7px 10px', fontSize: 10, color: '#f87171', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 5 }} className="hover:bg-white/10"><Trash2 size={10} /> Delete</div>
                </div>
              )}

              <div style={{ width: 20, height: 20, display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 3 }}>
                <img src={`https://www.google.com/s2/favicons?domain=${dial.domain}&sz=64`} alt={dial.label} style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
              </div>
              <span style={{ fontSize: 11, fontWeight: 500, color: '#e2e8f0' }}>{dial.label}</span>
            </div>
          ))}

          {/* Add Speed Dial Button */}
          <div
            onClick={() => { setIsAdding(true); setEditingIndex(null); setDialLabel(''); setDialUrl(''); }}
            style={{ padding: '14px', background: 'rgba(255,255,255,0.01)', border: '1px dashed rgba(255,255,255,0.05)', borderRadius: 10, cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 6, transition: 'all .12s' }}
            onMouseEnter={e => { e.currentTarget.style.background = 'rgba(255,255,255,0.02)'; e.currentTarget.style.borderColor = 'rgba(255,255,255,0.1)'; }}
            onMouseLeave={e => { e.currentTarget.style.background = 'rgba(255,255,255,0.01)'; e.currentTarget.style.borderColor = 'rgba(255,255,255,0.05)'; }}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ color: 'var(--text-tertiary)' }}><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></svg>
            <span style={{ fontSize: 11, fontWeight: 500, color: 'var(--text-tertiary)' }}>Add Shortcut</span>
          </div>
        </div>
      </div>

      {/* Add/Edit Modal overlay */}
      {isAdding && (
        <div style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(2px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 20 }} onClick={() => setIsAdding(false)}>
          <div style={{ background: 'var(--bg-card)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 12, padding: 20, width: '100%', maxWidth: 320, boxShadow: '0 12px 32px rgba(0,0,0,0.7)' }} onClick={e => e.stopPropagation()}>
            <h3 style={{ fontSize: 14, fontWeight: 600, color: '#f8fafc', marginBottom: 16 }}>{editingIndex !== null ? 'Edit Shortcut' : 'Add Shortcut'}</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <input type="text" placeholder="Shortcut Name (e.g. My Website)" value={dialLabel} onChange={e => setDialLabel(e.target.value)} style={{ width: '100%', padding: '8px 12px', background: 'var(--bg-elev-2)', border: '1px solid rgba(255,255,255,0.06)', borderRadius: 8, outline: 'none', color: 'var(--text-primary)', fontSize: 12 }} />
              <input type="text" placeholder="URL (e.g. example.com)" value={dialUrl} onChange={e => setDialUrl(e.target.value)} style={{ width: '100%', padding: '8px 12px', background: 'var(--bg-elev-2)', border: '1px solid rgba(255,255,255,0.06)', borderRadius: 8, outline: 'none', color: 'var(--text-primary)', fontSize: 12 }} />
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 6 }}>
                <button onClick={() => setIsAdding(false)} style={{ padding: '6px 12px', fontSize: 11, color: 'var(--text-tertiary)', background: 'transparent', border: 'none', cursor: 'pointer' }}>Cancel</button>
                <button onClick={handleSaveDial} style={{ padding: '6px 14px', fontSize: 11, color: 'white', background: 'var(--brand-primary)', border: 'none', borderRadius: 6, cursor: 'pointer', fontWeight: 600 }}>Save</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default BrandWorkspace;



































