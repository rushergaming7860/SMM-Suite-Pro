import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
    Download,
    Music,
    ShieldCheck,
    RotateCw,
    ChevronLeft,
    ChevronRight,
    Globe,
    Loader2,
    Clock,

    History as HistoryIcon,
    Menu,
    Smartphone,
    Volume2,
    VolumeX,
    X,
    FileVideo,
    FileImage,
    File,
    Folder,
    BarChart3,
    BookOpen,
    Copy,
    Check,
    Pause,
    Play,
    Square
} from 'lucide-react';

const BrowserControlBar = ({
    brandId,
    currentUrl,
    onNavigate,
    onReload,
    onGoBack,
    onGoForward,
    canGoBack,
    canGoForward,
    onDownload,

    isLoading,
    activePlatform,
    brandName,
    history,
    onOpenSettings,
    onOpenDownloads,
    isMobile,
    onToggleMobile,
    isMuted,
    onToggleMute,
    tabVolume = 100,
    onVolumeChange,
    // Download Bubble Props
    activeDownload,
    recentDownloads,
    showDownloadMenu,
    setShowDownloadMenu,
    onPauseDownload,
    onCancelDownload,
    onScanInsights,
    isScanning,
    isGalleryTab,

    // Shields (privacy panel)
    shieldStats = null,
    currentOrigin = '',
    shieldWebContentsId = null,

    onToggleJournal,
    isJournalOpen,

    onOpenDownloader,

    splitViewActionSlot,

}) => {
    const [inputUrl, setInputUrl] = useState(currentUrl);
    const [showHistory, setShowHistory] = useState(false);
    const [showMenu, setShowMenu] = useState(false);
    const [showShields, setShowShields] = useState(false);
    const [globalShields, setGlobalShields] = useState(true);
    const [siteTrackers, setSiteTrackers] = useState(true);
    const [siteHttps, setSiteHttps] = useState(true);
    const [urlCopied, setUrlCopied] = useState(false);
    const [showVolumePopover, setShowVolumePopover] = useState(false);
    const [brandHistory, setBrandHistory] = useState([]);
    const [showUrlSuggestions, setShowUrlSuggestions] = useState(false);
    const [activeSuggestionIndex, setActiveSuggestionIndex] = useState(-1);
    const volumeHideTimerRef = useRef(null);
    const urlBoxRef = useRef(null);

    const loadBrandHistory = async () => {
        if (!window.electronAPI?.getUrlHistory) {
            setBrandHistory([]);
            return;
        }
        try {
            const rows = await window.electronAPI.getUrlHistory({ brandId: brandId || 'all' });
            const seen = new Set();
            const deduped = (rows || []).filter((item) => {
                const key = String(item?.url || '').trim();
                if (!key || seen.has(key)) return false;
                seen.add(key);
                return true;
            }).slice(0, 300);
            setBrandHistory(deduped);
        } catch (_) {
            setBrandHistory([]);
        }
    };

    const [flyingDownloads, setFlyingDownloads] = useState([]);
    const prevDownloadsRef = React.useRef([]);
    const mountedRef = React.useRef(false);

    useEffect(() => {
        if (recentDownloads && recentDownloads.length > 0) {
            // Skip animation on first load (history load), only animate genuinely new downloads
            if (!mountedRef.current) {
                mountedRef.current = true;
                prevDownloadsRef.current = recentDownloads;
                return;
            }
            const currentIds = prevDownloadsRef.current.map(d => d.id);
            const newDls = recentDownloads.filter(d => !currentIds.includes(d.id) && d.status === 'downloading');
            if (newDls.length > 0) {
                newDls.forEach(dl => {
                    const animId = Date.now() + Math.random();
                    const fname = dl.filename && dl.filename !== 'Fetching...' ? dl.filename : 'Downloading File';
                    let mediaType = 'file';
                    if (fname.match(/\.(mp4|webm|avi|mov|mkv)$/i)) mediaType = 'video';
                    else if (fname.match(/\.(jpg|jpeg|png|webp|gif|svg)$/i)) mediaType = 'image';

                    setFlyingDownloads(prev => [...prev, { id: animId, name: fname, type: mediaType }]);
                    setTimeout(() => setFlyingDownloads(prev => prev.filter(f => f.id !== animId)), 1200);
                });
            }
        } else if (!mountedRef.current) {
            mountedRef.current = true;
        }
        prevDownloadsRef.current = recentDownloads || [];
    }, [recentDownloads]);

    useEffect(() => {
        const normalized = String(currentUrl || '').trim();
        // Keep typed URL during transient blank hops while loading,
        // but clear URL bar for actual blank/new-tab states.
        if (!normalized || normalized === 'about:blank') {
            if (!isLoading) setInputUrl('');
            return;
        }
        setInputUrl(normalized);
    }, [currentUrl, isLoading]);

    useEffect(() => {
        loadBrandHistory();
    }, [brandId]);

    useEffect(() => {
        const onDocMouseDown = (e) => {
            if (!urlBoxRef.current) return;
            if (!urlBoxRef.current.contains(e.target)) {
                setShowUrlSuggestions(false);
                setActiveSuggestionIndex(-1);
            }
        };
        document.addEventListener('mousedown', onDocMouseDown);
        return () => document.removeEventListener('mousedown', onDocMouseDown);
    }, []);

    useEffect(() => () => {
        if (volumeHideTimerRef.current) {
            clearTimeout(volumeHideTimerRef.current);
            volumeHideTimerRef.current = null;
        }
    }, []);

    const trimmedInput = String(inputUrl || '').trim().toLowerCase();
    const suggestionSource = ((brandHistory && brandHistory.length > 0) ? brandHistory : (history || []));
    const filteredSuggestions = useMemo(() => {
        return suggestionSource.filter((item) => {
            if (!trimmedInput) return false;
            const url = String(item?.url || '').toLowerCase();
            const title = String(item?.title || '').toLowerCase();
            return url.includes(trimmedInput) || title.includes(trimmedInput);
        }).slice(0, 8);
    }, [suggestionSource, trimmedInput]);

    const navigateToSuggestion = (url) => {
        const nextUrl = String(url || '').trim();
        if (!nextUrl) return;
        setInputUrl(nextUrl);
        // Same behavior as typing URL + pressing Enter.
        onNavigate(nextUrl);
        setShowUrlSuggestions(false);
        setActiveSuggestionIndex(-1);
    };

    const getSuggestionFavicon = (url) => {
        try {
            const host = new URL(String(url || '')).hostname;
            return `https://www.google.com/s2/favicons?domain=${host}&sz=32`;
        } catch (_) {
            return '';
        }
    };

    const handleKeyDown = (e) => {
        if (showUrlSuggestions && filteredSuggestions.length > 0) {
            if (e.key === 'ArrowDown') {
                e.preventDefault();
                setActiveSuggestionIndex((prev) => (prev + 1) % filteredSuggestions.length);
                return;
            }
            if (e.key === 'ArrowUp') {
                e.preventDefault();
                setActiveSuggestionIndex((prev) => (prev <= 0 ? filteredSuggestions.length - 1 : prev - 1));
                return;
            }
            if (e.key === 'Escape') {
                e.preventDefault();
                setShowUrlSuggestions(false);
                setActiveSuggestionIndex(-1);
                return;
            }
            if (e.key === 'Enter' && activeSuggestionIndex >= 0 && filteredSuggestions[activeSuggestionIndex]) {
                e.preventDefault();
                navigateToSuggestion(filteredSuggestions[activeSuggestionIndex].url);
                return;
            }
        }
        if (e.key === 'Enter') {
            onNavigate(inputUrl);
            setShowUrlSuggestions(false);
            setActiveSuggestionIndex(-1);
        }
    }

    const tabShield = shieldStats?.byTab?.[shieldWebContentsId] || { blocked: 0, upgraded: 0 };
    const blockedForTab = Number(tabShield.blocked || 0);

    useEffect(() => {
        if (!showShields || !window.electronAPI?.getPrivacySettings) return;
        window.electronAPI.getPrivacySettings().then(s => {
            setGlobalShields(s?.shields?.enabled !== false);
            const rule = s?.shieldSiteRules?.[currentOrigin] || {};
            setSiteTrackers(rule.trackers !== false);
            setSiteHttps(rule.https !== false);
        }).catch(() => { });
    }, [showShields, currentOrigin]);

    const icBtn = (onClick, title, children, extraStyle = {}, disabled = false) => (
        <div
            onClick={disabled ? undefined : onClick}
            className={disabled ? '' : 'ic-btn'}
            style={{
                width: 28, height: 28, display: 'flex', alignItems: 'center', justifyContent: 'center',
                borderWidth: disabled ? 0 : 1, borderStyle: 'solid',
                borderColor: extraStyle.borderColor || 'transparent',
                background: extraStyle.background || 'transparent',
                color: disabled ? 'var(--t4,var(--text-dim))' : (extraStyle.color || 'var(--t3,var(--text-tertiary))'),
                borderRadius: 6,
                cursor: disabled ? 'not-allowed' : 'pointer',
                transition: 'all .12s', flexShrink: 0, opacity: disabled ? 0.4 : 1,
            }}
            title={title}
        >{children}</div>
    );

    return (
        <div style={{ height: 44, background: 'var(--bg-surface)', borderBottom: '1px solid var(--border-subtle)', display: 'flex', alignItems: 'center', padding: '0 14px', gap: 6, flexShrink: 0, zIndex: 20, fontFamily: "'Outfit', sans-serif" }}>
            <style>{`
                .ic-btn:hover {
                    border-color: var(--border-highlight) !important;
                    color: var(--text-primary) !important;
                    background: var(--bg-surface-hover) !important;
                }
                @keyframes flyToDownloadAnim {
                    0% {
                        top: 70vh;
                        left: 50vw;
                        transform: translate(-50%, -50%) scale(0.2);
                        opacity: 0;
                    }
                    15% {
                        top: 50vh;
                        left: 50vw;
                        transform: translate(-50%, -50%) scale(1.1);
                        opacity: 1;
                    }
                    80% {
                        top: 52px;
                        left: calc(100vw - 76px);
                        transform: translate(-50%, -50%) scale(0.4);
                        opacity: 0.8;
                    }
                    100% {
                        top: 52px;
                        left: calc(100vw - 76px);
                        transform: translate(-50%, -50%) scale(0.01);
                        opacity: 0;
                    }
                }
                @keyframes dlBar {
                    0% { transform: translateX(-120%); }
                    100% { transform: translateX(220%); }
                }
                @keyframes dlSpin {
                    to { transform: rotate(360deg); }
                }
                .hide-scrollbar {
                    scrollbar-width: none;
                    -ms-overflow-style: none;
                }
                .hide-scrollbar::-webkit-scrollbar {
                    width: 0;
                    height: 0;
                }
                .url-volume-slider {
                    accent-color: var(--brand-primary);
                }
                .url-volume-slider:hover,
                .url-volume-slider:focus,
                .url-volume-slider:active {
                    accent-color: var(--brand-primary);
                    outline: none;
                }
                .url-volume-slider::-webkit-slider-thumb {
                    background: var(--brand-primary) !important;
                    border-color: var(--brand-primary) !important;
                }
                .url-volume-slider:hover::-webkit-slider-thumb,
                .url-volume-slider:focus::-webkit-slider-thumb,
                .url-volume-slider:active::-webkit-slider-thumb {
                    background: var(--brand-primary) !important;
                    border-color: var(--brand-primary) !important;
                }
            `}</style>

            {flyingDownloads.map(f => (
                <div key={f.id} style={{
                    position: 'fixed', zIndex: 99999, pointerEvents: 'none',
                    display: 'flex', alignItems: 'center', gap: 6,
                    background: 'var(--brand-primary)', color: '#fff',
                    padding: '8px 16px', borderRadius: 99,
                    fontWeight: 600, fontSize: 13,
                    boxShadow: '0 8px 32px rgba(154,164,181,0.45)',
                    animation: 'flyToDownloadAnim 1.2s cubic-bezier(0.16, 1, 0.3, 1) forwards'
                }}>
                    {f.type === 'video' ? <FileVideo size={14} /> : f.type === 'image' ? <FileImage size={14} /> : <File size={14} />}
                    <span style={{ maxWidth: 180, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {f.name}
                    </span>
                </div>
            ))}

            {/* Nav Controls */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
                {icBtn(onGoBack, "Back", <ChevronLeft size={13} />, {}, !canGoBack)}
                {icBtn(onGoForward, "Forward", <ChevronRight size={13} />, {}, !canGoForward)}
                {icBtn(onReload, "Reload", isLoading ? <Loader2 size={13} style={{ animation: 'spin .9s linear infinite' }} /> : <RotateCw size={13} />)}
                <div style={{ position: 'relative' }}>
                    {icBtn(() => setShowShields(v => !v), "Shields", <ShieldCheck size={13} />, { color: blockedForTab > 0 ? 'var(--brand-primary, #60a5fa)' : undefined })}
                    {blockedForTab > 0 && (
                        <span style={{ position: 'absolute', top: -2, right: -4, minWidth: 14, height: 14, padding: '0 3px', borderRadius: 7, background: 'var(--brand-primary, #60a5fa)', color: '#fff', fontSize: 8, fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center', pointerEvents: 'none' }}>
                            {blockedForTab > 9 ? '9+' : blockedForTab}
                        </span>
                    )}
                    {showShields && (
                        <>
                            <div style={{ position: 'fixed', inset: 0, zIndex: 40 }} onClick={() => setShowShields(false)} />
                            <div style={{ position: 'absolute', top: 'calc(100% + 6px)', left: 0, zIndex: 100, width: 296, background: 'var(--bg-elev-2)', border: '1px solid rgba(255,255,255,0.09)', borderRadius: 8, padding: 12, boxShadow: '0 12px 32px rgba(0,0,0,.6)', fontSize: 12, color: 'var(--text-secondary)' }}>
                                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
                                    <span style={{ fontSize: 10, fontWeight: 700, letterSpacing: '.12em', textTransform: 'uppercase', color: 'var(--text-tertiary)' }}>Shields</span>
                                    <label style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer', fontSize: 11 }}>
                                        <input type="checkbox" checked={globalShields} onChange={async (e) => {
                                            const v = e.target.checked;
                                            setGlobalShields(v);
                                            try { await window.electronAPI?.setPrivacySettings?.({ shields: { enabled: v } }); } catch (_) { }
                                        }} /> On
                                    </label>
                                </div>
                                <div style={{ padding: '8px 10px', borderRadius: 6, background: 'var(--bg-surface-hover)', marginBottom: 10, lineHeight: 1.7 }}>
                                    🚫 Trackers blocked (tab): <b style={{ color: 'var(--text-primary)' }}>{blockedForTab}</b><br />
                                    🔒 HTTPS upgrades (tab): <b style={{ color: 'var(--text-primary)' }}>{Number(tabShield.upgraded || 0)}</b><br />
                                    <span style={{ fontSize: 10, color: 'var(--text-tertiary)' }}>All-time: {shieldStats?.blocked || 0} blocked · {shieldStats?.upgraded || 0} upgraded</span>
                                </div>
                                <div style={{ fontSize: 10, color: 'var(--text-tertiary)', marginBottom: 6, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }} title={currentOrigin}>{currentOrigin || 'No site loaded'}</div>
                                <label style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 2px', cursor: 'pointer' }}>
                                    <input type="checkbox" checked={siteTrackers} disabled={!globalShields || !currentOrigin} onChange={async (e) => {
                                        const v = e.target.checked;
                                        setSiteTrackers(v);
                                        try { await window.electronAPI?.setSiteShieldRule?.({ origin: currentOrigin, rule: { trackers: v } }); } catch (_) { }
                                    }} /> Block trackers on this site
                                </label>
                                <label style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 2px', cursor: 'pointer' }}>
                                    <input type="checkbox" checked={siteHttps} disabled={!currentOrigin} onChange={async (e) => {
                                        const v = e.target.checked;
                                        setSiteHttps(v);
                                        try { await window.electronAPI?.setSiteShieldRule?.({ origin: currentOrigin, rule: { https: v } }); } catch (_) { }
                                    }} /> Upgrade this site to HTTPS
                                </label>
                                <div style={{ borderTop: '1px solid rgba(255,255,255,0.06)', marginTop: 8, paddingTop: 8, fontSize: 10, color: 'var(--text-tertiary)' }}>
                                    More options: Settings → Security
                                </div>
                            </div>
                        </>
                    )}
                </div>
            </div>

            {/* Centered URL Container */}
            <div style={{ flex: 1, display: 'flex', justifyContent: 'center', minWidth: 0, padding: '0 10px' }}>
                <div ref={urlBoxRef} style={{ width: '100%', maxWidth: 800, position: 'relative' }}>
                    <div style={{ width: '100%', height: 28, background: 'var(--bg-app)', border: '1px solid var(--border-highlight)', borderRadius: 5, padding: '0 10px', fontSize: 10.5, fontFamily: "'Geist Mono', monospace", color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: 6 }}>
                        <Globe size={10} style={{ color: 'var(--success)', flexShrink: 0 }} />
                        <input
                            style={{ flex: 1, width: '100%', background: 'transparent', border: 'none', outline: 'none', fontSize: 10.5, fontFamily: "'Geist Mono', monospace", color: 'var(--text-secondary)' }}
                            value={inputUrl}
                            onChange={(e) => {
                                setInputUrl(e.target.value);
                                setShowUrlSuggestions(Boolean(String(e.target.value || '').trim()));
                                setActiveSuggestionIndex(-1);
                            }}
                            onFocus={() => {
                                setShowUrlSuggestions(Boolean(String(inputUrl || '').trim()));
                                if (!brandHistory.length) loadBrandHistory();
                            }}
                            onKeyDown={handleKeyDown}
                            placeholder="Enter URL or search..."
                        />
                        {/* Copy URL Button */}
                        {currentUrl && currentUrl !== 'about:blank' && (
                            <div
                                onClick={() => {
                                    navigator.clipboard.writeText(currentUrl);
                                    setUrlCopied(true);
                                    setTimeout(() => setUrlCopied(false), 1500);
                                }}
                                title={urlCopied ? 'Copied!' : 'Copy URL'}
                                style={{
                                    padding: '4px 6px',
                                    background: 'transparent',
                                    color: urlCopied ? 'var(--success)' : 'var(--text-tertiary)',
                                    borderRadius: 4,
                                    cursor: 'pointer',
                                    display: 'flex',
                                    alignItems: 'center',
                                    transition: 'all .12s',
                                    flexShrink: 0,
                                    border: '1px solid transparent'
                                }}
                                onMouseEnter={e => {
                                    if (!urlCopied) {
                                        e.currentTarget.style.borderColor = 'var(--border-highlight)';
                                        e.currentTarget.style.background = 'var(--bg-surface-hover)';
                                        e.currentTarget.style.color = 'var(--text-primary)';
                                    }
                                }}
                                onMouseLeave={e => {
                                    e.currentTarget.style.borderColor = 'transparent';
                                    e.currentTarget.style.background = 'transparent';
                                    e.currentTarget.style.color = urlCopied ? 'var(--success)' : 'var(--text-tertiary)';
                                }}
                            >
                                {urlCopied ? <Check size={12} /> : <Copy size={12} />}
                            </div>
                        )}

                        <div
                            style={{ position: 'relative', display: 'flex', alignItems: 'center' }}
                            onMouseEnter={() => {
                                if (volumeHideTimerRef.current) {
                                    clearTimeout(volumeHideTimerRef.current);
                                    volumeHideTimerRef.current = null;
                                }
                                setShowVolumePopover(true);
                            }}
                            onMouseLeave={() => {
                                if (volumeHideTimerRef.current) clearTimeout(volumeHideTimerRef.current);
                                volumeHideTimerRef.current = setTimeout(() => {
                                    setShowVolumePopover(false);
                                    volumeHideTimerRef.current = null;
                                }, 120);
                            }}
                        >
                            <div
                                onClick={onToggleMute}
                                title={isMuted ? "Unmute Tab" : "Mute Tab"}
                                style={{
                                    padding: '4px 6px',
                                    background: 'transparent',
                                    color: isMuted ? 'var(--danger)' : 'var(--text-tertiary)',
                                    borderRadius: 4,
                                    cursor: 'pointer',
                                    display: 'flex',
                                    alignItems: 'center',
                                    transition: 'all .12s',
                                    flexShrink: 0,
                                    border: '1px solid transparent'
                                }}
                                onMouseEnter={e => {
                                    e.currentTarget.style.borderColor = 'var(--border-highlight)';
                                    e.currentTarget.style.background = 'var(--bg-surface-hover)';
                                    e.currentTarget.style.color = isMuted ? 'var(--danger)' : 'var(--text-primary)';
                                }}
                                onMouseLeave={e => {
                                    e.currentTarget.style.borderColor = 'transparent';
                                    e.currentTarget.style.background = 'transparent';
                                    e.currentTarget.style.color = isMuted ? 'var(--danger)' : 'var(--text-tertiary)';
                                }}
                            >
                                {isMuted ? <VolumeX size={12} /> : <Volume2 size={12} />}
                            </div>
                            {showVolumePopover && (
                                <div
                                    onMouseEnter={() => {
                                        if (volumeHideTimerRef.current) {
                                            clearTimeout(volumeHideTimerRef.current);
                                            volumeHideTimerRef.current = null;
                                        }
                                    }}
                                    onMouseLeave={() => {
                                        if (volumeHideTimerRef.current) clearTimeout(volumeHideTimerRef.current);
                                        volumeHideTimerRef.current = setTimeout(() => {
                                            setShowVolumePopover(false);
                                            volumeHideTimerRef.current = null;
                                        }, 120);
                                    }}
                                    style={{
                                        position: 'absolute',
                                        top: 'calc(100% + 6px)',
                                        right: 0,
                                        zIndex: 120,
                                        width: 24,
                                        height: 120,
                                        background: '#121217',
                                        border: '1px solid rgba(255,255,255,0.1)',
                                        borderRadius: 8,
                                        display: 'flex',
                                        flexDirection: 'column',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        gap: 2,
                                        boxShadow: '0 8px 18px rgba(0,0,0,0.4)'
                                    }}
                                >
                                    <input
                                        className="url-volume-slider"
                                        type="range"
                                        min={0}
                                        max={100}
                                        step={1}
                                        orient="vertical"
                                        value={Math.max(0, Math.min(100, Number(tabVolume) || 0))}
                                        onChange={(e) => onVolumeChange?.(e.target.value)}
                                        style={{
                                            WebkitAppearance: 'slider-vertical',
                                            width: 14,
                                            height: 82,
                                            cursor: 'pointer',
                                            accentColor: 'var(--brand-primary)'
                                        }}
                                    />
                                    <div style={{ fontSize: 8, color: 'var(--text-secondary)', lineHeight: 1, fontWeight: 500 }}>
                                        {Math.max(0, Math.min(100, Number(tabVolume) || 0))}
                                    </div>
                                </div>
                            )}
                        </div>
                        {onOpenDownloader && (
                            <div
                                onClick={() => onOpenDownloader(inputUrl)}
                                title="Download Media from this Page"
                                style={{
                                    padding: '4px 6px',
                                    background: 'transparent',
                                    color: 'var(--text-tertiary)',
                                    borderRadius: 4,
                                    cursor: 'pointer',
                                    display: 'flex',
                                    alignItems: 'center',
                                    transition: 'all .12s',
                                    flexShrink: 0,
                                    border: '1px solid transparent'
                                }}
                                onMouseEnter={e => {
                                    e.currentTarget.style.borderColor = 'var(--border-highlight)';
                                    e.currentTarget.style.background = 'var(--bg-surface-hover)';
                                    e.currentTarget.style.color = 'var(--text-primary)';
                                }}
                                onMouseLeave={e => {
                                    e.currentTarget.style.borderColor = 'transparent';
                                    e.currentTarget.style.background = 'transparent';
                                    e.currentTarget.style.color = 'var(--text-tertiary)';
                                }}
                            >
                                <Download size={12} />
                            </div>
                        )}
                    </div>
                    {showUrlSuggestions && filteredSuggestions.length > 0 && (
                        <div className="hide-scrollbar" style={{
                            position: 'absolute',
                            top: 'calc(100% + 6px)',
                            left: 0,
                            right: 0,
                            zIndex: 130,
                            background: 'var(--bg-elev-2)',
                            border: '1px solid var(--border-highlight)',
                            borderRadius: 8,
                            boxShadow: '0 8px 24px rgba(0,0,0,.5)',
                            maxHeight: 280,
                            overflowY: 'auto'
                        }}>
                            {filteredSuggestions.map((item, idx) => (
                                <div
                                    key={`${item.id || item.url}-${idx}`}
                                    onMouseDown={(e) => {
                                        e.preventDefault();
                                        navigateToSuggestion(item.url);
                                    }}
                                    style={{
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: 8,
                                        padding: '8px 10px',
                                        cursor: 'pointer',
                                        borderBottom: idx === filteredSuggestions.length - 1 ? 'none' : '1px solid var(--border-subtle)',
                                        background: activeSuggestionIndex === idx ? 'var(--bg-surface-hover)' : 'transparent',
                                        transition: 'background .1s'
                                    }}
                                    onMouseEnter={() => setActiveSuggestionIndex(idx)}
                                >
                                    {getSuggestionFavicon(item.url) ? (
                                        <img
                                            src={getSuggestionFavicon(item.url)}
                                            alt=""
                                            width={12}
                                            height={12}
                                            style={{ borderRadius: 3, flexShrink: 0 }}
                                            onError={(e) => {
                                                e.currentTarget.style.display = 'none';
                                            }}
                                        />
                                    ) : (
                                        <Globe size={11} style={{ color: 'var(--text-tertiary)', flexShrink: 0 }} />
                                    )}
                                    <div style={{ minWidth: 0 }}>
                                        <div style={{ fontSize: 10.5, color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                            {item.title || 'Page'}
                                        </div>
                                        <div style={{ fontSize: 9, color: 'var(--text-tertiary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontFamily: "'Geist Mono', monospace" }}>
                                            {item.url}
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>

            {/* Action Buttons */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexShrink: 0 }}>

                {/* Media Scanner */}
                {splitViewActionSlot}

                {/* Mobile Toggle */}
                {icBtn(onToggleMobile, isMobile ? "Desktop Mode" : "Mobile Mode", <Smartphone size={13} />,
                    isMobile ? { color: 'var(--success)' } : {}
                )}

                {/* Journal Toggle */}
                {icBtn(onToggleJournal, isJournalOpen ? "Close Journal" : "Open Journal", <BookOpen size={13} />,
                    isJournalOpen ? { color: 'var(--success)' } : {}
                )}

                {/* Download Bubble */}
                <div style={{ position: 'relative' }}>
                    <div
                        onMouseDown={(e) => e.stopPropagation()}
                        onClick={() => setShowDownloadMenu(prev => !prev)}
                        style={{
                            display: 'flex', alignItems: 'center', gap: 5, padding: '4px 8px', borderRadius: 6, cursor: 'pointer',
                            background: activeDownload ? 'var(--bg-elev-2)' : 'transparent',
                            border: `1px solid ${activeDownload ? 'var(--border-highlight)' : 'transparent'}`,
                            color: activeDownload ? 'var(--text-primary)' : 'var(--text-tertiary)', transition: 'all .12s'
                        }}
                        onMouseEnter={e => { if (!activeDownload) { e.currentTarget.style.borderColor = 'var(--border-highlight)'; e.currentTarget.style.background = 'var(--bg-surface-hover)'; e.currentTarget.style.color = 'var(--text-primary)'; } }}
                        onMouseLeave={e => { if (!activeDownload) { e.currentTarget.style.borderColor = 'transparent'; e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = 'var(--text-tertiary)'; } }}
                    >
                        <Download size={13} />
                        {activeDownload && (activeDownload.progress > 0 ? (
                            <span style={{ fontSize: 9, fontWeight: 700, fontFamily: "'Geist Mono',monospace", color: 'var(--text-primary)' }}>{Math.round(activeDownload.progress)}%</span>
                        ) : (
                            <Loader2 size={12} style={{ animation: 'dlSpin 1s linear infinite' }} />
                        ))}
                    </div>

                    {showDownloadMenu && (
                        <div onMouseDown={e => e.stopPropagation()} style={{ position: 'absolute', top: 'calc(100% + 6px)', right: 0, zIndex: 100, background: 'var(--bg-elev-2)', border: '1px solid rgba(255,255,255,0.09)', borderRadius: 8, padding: 6, minWidth: 280, boxShadow: '0 8px 24px rgba(0,0,0,.5)' }}>
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '8px 10px', borderBottom: '1px solid rgba(255,255,255,0.06)', marginBottom: 4 }}>
                                <span style={{ fontSize: 9, fontWeight: 700, letterSpacing: '.13em', textTransform: 'uppercase', color: 'var(--text-tertiary)', fontFamily: "'Geist Mono',monospace" }}>Recent Downloads</span>
                                <div onClick={() => setShowDownloadMenu(false)} style={{ cursor: 'pointer', color: 'var(--text-tertiary)' }}><X size={12} /></div>
                            </div>
                            <div style={{ maxHeight: 240, overflowY: 'auto' }}>
                                {recentDownloads.length > 0 ? recentDownloads.slice(0, 5).map(item => {
                                    const done = item.status === 'completed' || item.status === 'complete';
                                    const paused = item.status === 'paused';
                                    const active = item.status === 'downloading' || item.status === 'active' || paused;
                                    const indeterminate = active && (!item.progress || Number(item.progress) <= 0);
                                    return (
                                        <div key={item.id} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '7px 10px', borderRadius: 5, transition: 'background .1s', cursor: done ? 'grab' : 'default', borderBottom: '1px solid rgba(255,255,255,0.04)' }}
                                            onMouseEnter={e => e.currentTarget.style.background = 'var(--bg-surface-hover)'} onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                                            draggable={done}
                                            onDragStart={(e) => {
                                                const dragPath = item.filePath || (item.path && item.filename ? (item.path + '\\' + item.filename) : item.path);
                                                if (done && dragPath && window.electronAPI?.startDrag) {
                                                    e.preventDefault();
                                                    window.electronAPI.startDrag(dragPath);
                                                }
                                            }}>
                                            <div style={{ width: 28, height: 28, borderRadius: 6, background: 'var(--bg-surface)', border: '1px solid rgba(255,255,255,0.06)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                                                {done ? <FileVideo size={12} style={{ color: 'var(--brand-primary)' }} /> : active ? <Download size={12} style={{ color: 'var(--brand-primary)', animation: 'bounce 1s infinite' }} /> : <div style={{ color: '#ef4444', fontSize: 10 }}>✕</div>}
                                            </div>
                                            <div style={{ flex: 1, minWidth: 0 }}>
                                                <div style={{ fontSize: 11, fontWeight: 500, color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{item.filename && item.filename !== 'Fetching...' ? item.filename : 'Downloading...'}</div>
                                                {active ? (
                                                    <>
                                                        <div style={{ height: 2, background: 'var(--bg-surface-hover)', borderRadius: 99, marginTop: 4, overflow: 'hidden' }}>
                                                            {indeterminate ? (
                                                                <div style={{ height: '100%', width: '35%', background: 'var(--brand-primary)', borderRadius: 99, animation: 'dlBar 1.1s ease-in-out infinite' }} />
                                                            ) : (
                                                                <div style={{ height: '100%', background: 'var(--brand-primary)', borderRadius: 99, width: `${item.progress}%`, transition: 'width .3s' }} />
                                                            )}
                                                        </div>
                                                        <div style={{ fontSize: 9, marginTop: 3, color: 'var(--text-secondary)', fontFamily: "'Geist Mono',monospace", display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                                                            <span>{item.fileSize || '...'}</span>
                                                            {item.speed ? <span>• {item.speed}</span> : null}
                                                            {item.eta ? <span>• ETA {item.eta}</span> : null}
                                                        </div>
                                                    </>
                                                ) : (
                                                    <div style={{ fontSize: 9, marginTop: 2, color: done ? 'var(--success)' : (item.status === 'canceled' ? '#f59e0b' : 'var(--danger)'), fontFamily: "'Geist Mono',monospace" }}>
                                                        {done ? (item.fileSize ? `Ready (${item.fileSize})` : 'Ready') : (item.status === 'canceled' ? 'Canceled' : 'Failed')}
                                                    </div>
                                                )}
                                            </div>
                                            {active && (
                                                <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexShrink: 0 }}>
                                                    <div
                                                        onClick={async (e) => {
                                                            e.stopPropagation();
                                                            if (onPauseDownload) await onPauseDownload(item.id);
                                                        }}
                                                        title={paused ? 'Resume Download' : 'Pause Download'}
                                                        style={{ width: 24, height: 24, display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: 5, cursor: 'pointer', color: 'var(--text-secondary)', transition: 'all .12s' }}
                                                        onMouseEnter={e => { e.currentTarget.style.color = 'var(--text-primary)'; e.currentTarget.style.background = 'var(--bg-surface-hover)'; }}
                                                        onMouseLeave={e => { e.currentTarget.style.color = 'var(--text-secondary)'; e.currentTarget.style.background = 'transparent'; }}
                                                    >
                                                        {paused ? <Play size={11} /> : <Pause size={11} />}
                                                    </div>
                                                    <div
                                                        onClick={async (e) => {
                                                            e.stopPropagation();
                                                            if (onCancelDownload) await onCancelDownload(item.id);
                                                        }}
                                                        title="Cancel Download"
                                                        style={{ width: 24, height: 24, display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: 5, cursor: 'pointer', color: 'var(--danger)', transition: 'all .12s' }}
                                                        onMouseEnter={e => { e.currentTarget.style.background = 'rgba(251,113,133,0.12)'; }}
                                                        onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; }}
                                                    >
                                                        <Square size={10} />
                                                    </div>
                                                </div>
                                            )}
                                            {done && (item.filePath || item.path) && <div onClick={e => {
                                                e.stopPropagation();
                                                const targetPath = item.filePath || item.path;
                                                if (targetPath) window.electronAPI.showInFolder(targetPath);
                                            }} style={{ width: 24, height: 24, display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: 5, cursor: 'pointer', color: 'var(--text-tertiary)', transition: 'all .12s' }}
                                                onMouseEnter={e => { e.currentTarget.style.color = 'var(--text-primary)'; e.currentTarget.style.background = 'var(--bg-surface-hover)' }} onMouseLeave={e => { e.currentTarget.style.color = 'var(--text-tertiary)'; e.currentTarget.style.background = 'transparent' }}><Folder size={11} /></div>}
                                        </div>
                                    );
                                }) : <div style={{ textAlign: 'center', padding: '20px 0', color: 'var(--text-tertiary)', fontSize: 11 }}>No recent downloads</div>}
                            </div>
                        </div>
                    )}
                </div>

                {/* Menu */}
                <div style={{ position: 'relative' }}>
                    {icBtn(() => setShowMenu(!showMenu), "Menu", <Menu size={13} />, showMenu ? { background: 'var(--bg-surface-hover)', color: 'var(--text-primary)' } : {})}
                    {showMenu && (
                        <>
                            <div style={{ position: 'fixed', inset: 0, zIndex: 40 }} onClick={() => setShowMenu(false)} />
                            <div style={{ position: 'absolute', top: 'calc(100% + 6px)', right: 0, zIndex: 100, background: 'var(--bg-elev-2)', border: '1px solid rgba(255,255,255,0.09)', borderRadius: 8, padding: 6, minWidth: 160, boxShadow: '0 8px 24px rgba(0,0,0,.5)' }}>
                                {[[onReload, "Reload Page", <RotateCw size={13} key="r" />], [() => onOpenDownloads?.(), "Downloads", <Download size={13} key="d" />], [() => { setShowHistory(!showHistory); setShowMenu(false) }, "History", <HistoryIcon size={13} key="h" />]].map(([fn, lbl, ico], i) => (
                                    <div key={i} onClick={() => { fn(); setShowMenu(false) }} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '7px 10px', borderRadius: 5, cursor: 'pointer', fontSize: 12, color: 'var(--text-secondary)', transition: 'all .1s', whiteSpace: 'nowrap' }}
                                        onMouseEnter={e => { e.currentTarget.style.background = 'var(--bg-surface-hover)'; e.currentTarget.style.color = 'var(--text-primary)' }} onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = 'var(--text-secondary)' }}>{ico}{lbl}</div>
                                ))}
                                <div style={{ height: 1, background: 'rgba(255,255,255,0.06)', margin: '4px 0' }} />
                                <div onClick={() => { onOpenSettings?.(); setShowMenu(false) }} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '7px 10px', borderRadius: 5, cursor: 'pointer', fontSize: 12, color: 'var(--text-secondary)', transition: 'all .1s' }}
                                    onMouseEnter={e => { e.currentTarget.style.background = 'var(--bg-surface-hover)'; e.currentTarget.style.color = 'var(--text-primary)' }} onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = 'var(--text-secondary)' }}><ShieldCheck size={13} />Settings</div>
                            </div>
                        </>
                    )}
                </div>
            </div>

            {showHistory && (
                <>
                    <div style={{ position: 'fixed', inset: 0, zIndex: 40, background: 'rgba(0,0,0,0.2)' }} onClick={() => setShowHistory(false)} />
                    <div style={{ position: 'absolute', top: 44, right: 14, width: 320, background: 'var(--bg-card)', border: '1px solid rgba(255,255,255,0.09)', borderRadius: 8, boxShadow: '0 8px 24px rgba(0,0,0,.5)', zIndex: 50, maxHeight: 400, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 14px', borderBottom: '1px solid rgba(255,255,255,0.06)', background: 'var(--bg-elev-2)' }}>
                            <span style={{ fontSize: 9, fontWeight: 700, letterSpacing: '.13em', textTransform: 'uppercase', color: 'var(--text-tertiary)', fontFamily: "'Geist Mono',monospace" }}>History</span>
                            <div onClick={() => setShowHistory(false)} style={{ cursor: 'pointer', color: 'var(--text-tertiary)' }}><X size={12} /></div>
                        </div>
                        <div className="hide-scrollbar" style={{ overflowY: 'auto', flex: 1 }}>
                            {history && history.length > 0 ? history.slice(0, 30).map((item, idx) => (
                                <div key={idx} onClick={() => { onNavigate(item.url); setShowHistory(false); }} style={{ display: 'flex', alignItems: 'flex-start', gap: 8, padding: '10px 14px', cursor: 'pointer', borderBottom: '1px solid rgba(255,255,255,0.04)', transition: 'background .1s' }}
                                    onMouseEnter={e => e.currentTarget.style.background = 'var(--bg-elev-2)'} onMouseLeave={e => e.currentTarget.style.background = 'transparent'}>
                                    <Clock size={12} style={{ marginTop: 2, color: 'var(--text-tertiary)', flexShrink: 0 }} />
                                    <div style={{ minWidth: 0 }}>
                                        <div style={{ fontSize: 11, fontWeight: 500, color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{item.title || 'Page'}</div>
                                        <div style={{ fontSize: 9, color: 'var(--text-tertiary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontFamily: "'Geist Mono',monospace" }}>{item.url}</div>
                                    </div>
                                </div>
                            )) : <div style={{ padding: 32, textAlign: 'center', color: 'var(--text-tertiary)', fontSize: 11 }}>No history yet</div>}
                        </div>
                    </div>
                </>
            )}
        </div>
    );
};

export default BrowserControlBar;









