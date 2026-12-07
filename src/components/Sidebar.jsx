import React, { memo, useEffect, useMemo, useState } from 'react';
import sidebarLogo from '../assets/sidebar-logo.png';

// Color-coded workspaces (same palette used by the Ctrl+K quick switcher).
const BRAND_PALETTE = ['#60a5fa', '#34d399', '#fbbf24', '#f472b6', '#a78bfa', '#22d3ee'];

// ICON SYSTEM
const I = ({ n, s = 15, c = "currentColor", w = 1.6, style }) => {
    const d = {
        grid4: <><rect x="3" y="3" width="7" height="7" rx="1.2" /><rect x="14" y="3" width="7" height="7" rx="1.2" /><rect x="3" y="14" width="7" height="7" rx="1.2" /><rect x="14" y="14" width="7" height="7" rx="1.2" /></>,
        monitor: <><rect x="2" y="3" width="20" height="14" rx="2" /><path d="M8 21h8M12 17v4" /></>,
        terminal: <><path d="M4 17l4-4-4-4" /><line x1="12" y1="17" x2="20" y2="17" /></>,
        download: <><path d="M12 3v13M7 11l5 5 5-5" /><path d="M5 21h14" /></>,
        "download-cloud": <><path d="M4 15.5A6 6 0 0 1 7 4.6a6 6 0 0 1 11.7 1.6A4.5 4.5 0 0 1 18 15.5" /><path d="M12 12v9" /><path d="m8 17 4 4 4-4" /></>,
        chartLine: <><path d="M3 3v18h18" /><path d="M7 14l4-5 4 3 4-7" /></>,
        type: <><polyline points="4 7 4 4 20 4 20 7" /><line x1="9" y1="20" x2="15" y2="20" /><line x1="12" y1="4" x2="12" y2="20" /></>,
        activity: <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />,
        plus: <><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></>,
        settings: <><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 010 2.83 2 2 0 01-2.83 0l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-4 0v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83-2.83l.06-.06A1.65 1.65 0 004.68 15a1.65 1.65 0 00-1.51-1H3a2 2 0 010-4h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 012.83-2.83l.06.06A1.65 1.65 0 009 4.68a1.65 1.65 0 001-1.51V3a2 2 0 014 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 2.83l-.06.06A1.65 1.65 0 0019.4 9a1.65 1.65 0 001.51 1H21a2 2 0 010 4h-.09a1.65 1.65 0 00-1.51 1z" /></>,
        chevronL: <polyline points="15 18 9 12 15 6" />,
        chevronR: <polyline points="9 6 15 12 9 18" />,
        grip: <><circle cx="9" cy="5" r="1" /><circle cx="9" cy="12" r="1" /><circle cx="9" cy="19" r="1" /><circle cx="15" cy="5" r="1" /><circle cx="15" cy="12" r="1" /><circle cx="15" cy="19" r="1" /></>,
        split: <><rect x="3" y="4" width="8" height="16" rx="1.2" /><rect x="13" y="4" width="8" height="16" rx="1.2" /></>,
        trash: <><polyline points="3 6 5 6 21 6" /><path d="M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2" /><line x1="10" y1="11" x2="10" y2="17" /><line x1="14" y1="11" x2="14" y2="17" /></>
    };
    return (
        <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0, ...style }}>
            {d[n] || <circle cx="12" cy="12" r="10" />}
        </svg>
    );
};

const SIDEBAR_CSS = `
.ent-sidebar-shell {
  --e1: var(--bg-surface);
  --e2: var(--bg-card);
  --e3: var(--bg-elev-2);
  --e4: var(--bg-surface-hover);
  --e5: var(--bg-active);
  --bd0: var(--border-subtle);
  --bd1: var(--border-highlight);
  --ind-300: var(--brand-hover);
  --ind-400: var(--brand-primary);
  --ind-500: var(--brand-primary);
  --ind-glow: var(--brand-glow);
  --em-400: var(--success);
  --rose-400: var(--danger);
  --t1: var(--text-primary);
  --t2: var(--text-secondary);
  --t3: var(--text-tertiary);
  --t4: var(--text-dim);
  --ff-mono: 'Geist Mono', monospace;
}

.sb {
  width: 220px; min-width: 220px;
  background: var(--e1);
  display: flex; flex-direction: column;
  transition: width .32s cubic-bezier(.22,.61,.36,1), min-width .32s cubic-bezier(.22,.61,.36,1);
  overflow: hidden; position: relative; z-index: 20; flex-shrink:0;
  will-change: width;
  height: 100%;
}
.sb.col { width: 72px; min-width: 72px; }

.sb-logo {
  height: 82px; padding: 0 14px;
  display: flex; align-items: center; justify-content: flex-start; gap: 10px;
  border-bottom: 1px solid var(--bd0); flex-shrink:0; cursor: pointer;
}
.sb.col .sb-logo { justify-content: center; padding: 0; }

.sb-wordmark {
  font-size: 14px; font-weight: 700; letter-spacing: .08em;
  color: var(--t1); white-space: nowrap; text-transform: uppercase;
  font-family: var(--ff-mono);
}
.sb-ver { font-size: 10px; color: var(--t4); letter-spacing:.1em; white-space:nowrap; font-family:var(--ff-mono); margin-top: 2px; }
.sb-logomark {
  width: 40px; height: 40px; border-radius: 10px; flex-shrink: 0;
  background: transparent; display:flex; align-items:center; justify-content:center;
}

.sb-scroll { flex:1; overflow-y:auto; overflow-x:hidden; padding: 16px 10px; overscroll-behavior: contain; contain: content; }
.sb-scroll::-webkit-scrollbar-track { background: transparent; }
.sb-scroll::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.07); border-radius: 99px; }
.sb-scroll::-webkit-scrollbar-thumb:hover { background: rgba(255,255,255,0.35); }

.sb-section-lbl {
  font-size: 9px; font-weight: 600; letter-spacing:.14em; text-transform:uppercase;
  color: var(--t4); padding: 0 8px; margin-bottom: 6px; white-space:nowrap;
  font-family: var(--ff-mono); display:flex; justify-content: space-between; align-items: center;
  min-height: 12px;
}
.nav-row {
  display:flex; align-items:center; gap:9px; padding: 8px 10px;
  border-radius: 6px; cursor:pointer; transition: background .12s; margin-bottom:2px;
  position:relative; white-space:nowrap; color: var(--t3);
  justify-content: flex-start;
}
.sb.col .nav-row { justify-content: center; padding: 8px 0; }

.nav-row:hover { background: var(--e3); color: var(--t2); }
.nav-row.on {
  background: var(--ind-glow); color: var(--ind-300);
  border: 1px solid rgba(185,196,213,0.2);
}
.nav-row.on::before {
  content:''; position:absolute; left:0; top:50%; transform:translateY(-50%);
  width:2px; height:50%; background:var(--ind-400); border-radius:0 2px 2px 0;
}
.nav-lbl { font-size: 13px; font-weight: 500; }

.divider { height:1px; background:var(--bd0); margin: 16px 0; }

/* Brand item — clean account card, no gradients */
.brand-card-wrap { position: relative; margin-bottom: 2px; }
.brand-card {
  display:flex; align-items:center; gap:9px; padding: 7px 9px;
  border-radius: 6px; cursor:pointer; transition:background .12s;
}
.sb.col .brand-card { justify-content: center; padding: 7px 0; }

.brand-card:hover { background:var(--e3); }
.brand-card-wrap.on .brand-card { 
  background: var(--e3); 
}
.brand-card.dragging { opacity: 0.5; }

.brand-initials {
  width:28px; height:28px; border-radius:6px; flex-shrink:0;
  background: var(--e4); border: 1px solid var(--bd1);
  display:flex; align-items:center; justify-content:center;
  font-size: 11px; font-weight: 700; color: var(--t2);
  font-family: var(--ff-mono); position: relative;
}
.brand-image { width: 100%; height: 100%; object-fit: cover; border-radius: 5px; overflow: hidden; }
.brand-info { overflow:hidden; min-width:0; display:flex; flex-direction:column; flex:1; }
.brand-nm { font-size: 12.5px; font-weight: 500; white-space:nowrap; text-overflow:ellipsis; overflow:hidden; color: var(--t1); }
.brand-hd { font-size: 10px; color: var(--t3); white-space:nowrap; font-family:var(--ff-mono); }
.live-pip {
  width:6px; height:6px; border-radius:50%; background:var(--em-400);
  flex-shrink:0; box-shadow: 0 0 5px var(--em-400); animation:pulse 2s infinite; margin-left: 4px;
}
.live-pip-badge {
  width:7px; height:7px; border-radius:50%; background:var(--em-400);
  box-shadow: 0 0 6px var(--em-400); animation:pulse 2s infinite;
  position: absolute; top: -2px; right: -2px; z-index: 2;
  border: 1.5px solid var(--e1);
}
@keyframes pulse { 0%,100%{opacity:1} 50%{opacity:.4} }

.brand-actions {
  display: flex; gap: 6px; opacity: 0; transition: opacity .15s; position: absolute; right: 10px; top: 50%; transform: translateY(-50%);
}
.brand-card-wrap:hover .brand-actions { opacity: 1; }
.brand-act-icon { color: var(--t4); cursor: pointer; display: flex; align-items: center; justify-content: center; border-radius: 4px; padding: 2px; }
.brand-act-icon:hover { color: var(--t1); background: var(--e5); }
.brand-act-icon.danger:hover { color: var(--rose-400); background: rgba(251,113,133,0.1); }

.add-brand {
  display:flex; align-items:center; gap:8px; padding: 8px 10px;
  border:1px dashed var(--bd1); border-radius:6px; cursor:pointer;
  font-size:12px; color:var(--t3); margin-top:8px; transition:all .13s; justify-content: flex-start;
}
.sb.col .add-brand { justify-content: center; padding: 8px 0; }
.add-brand:hover { border-color:var(--ind-400); color:var(--ind-300); background:var(--ind-glow); }

.split-session {
  display:flex; align-items:center; gap:8px; padding: 8px 10px;
  border:1px solid rgba(185,196,213,0.25); border-radius:6px; cursor:pointer;
  font-size:12px; color:var(--ind-300); margin-top:8px; transition:all .13s; justify-content:flex-start;
  background: rgba(170,181,196,0.14);
}
.sb.col .split-session { justify-content: center; padding: 8px 0; }
.split-session:hover { background: rgba(170,181,196,0.22); border-color: rgba(185,196,213,0.4); }

.col-toggle {
  height:44px; padding:0 14px; border-top:1px solid var(--bd0);
  display:flex; align-items:center; gap:8px; cursor:pointer;
  font-size:11px; color:var(--t3); transition:color .13s; flex-shrink:0;
  justify-content: flex-start; margin-top: auto;
}
.sb.col .col-toggle { justify-content: center; padding: 0; }
.col-toggle:hover { color:var(--t1); }

.user-row {
  display:flex; align-items:center; gap:9px; padding: 12px 14px;
  border-top:1px solid var(--bd0); cursor:pointer; transition: background .12s;
}
.sb.col .user-row { justify-content: center; padding: 12px 0; }
.user-row:hover { background: var(--e2); }
.user-row.on { background: var(--e2); box-shadow: inset 2px 0 0 var(--ind-400); }
.user-row.on .user-name { color: var(--ind-300); }

.user-avatar {
  width:32px; height:32px; border-radius:8px; flex-shrink:0;
  background: var(--e4); border: 1px solid var(--bd1);
  display:flex; align-items:center; justify-content:center;
  font-size: 11px; font-weight: 700; color: var(--t1);
  font-family: var(--ff-mono); overflow:hidden;
}
.user-info { overflow:hidden; min-width:0; display:flex; flex-direction:column; flex:1; }
.user-name { font-size: 13px; font-weight: 600; white-space:nowrap; text-overflow:ellipsis; overflow:hidden; color: var(--t1); }
.user-role { font-size: 10px; color: var(--t3); white-space:nowrap; font-family:var(--ff-mono); }
`;

const NAV_ITEMS = [
    { id: "dashboard", label: "Dashboard", icon: "grid4" },
    { id: "downloads", label: "Browser Settings", icon: "download" },
    { id: "command-center", label: "Command Center", icon: "terminal" },
    { id: "downloader", label: "Downloader", icon: "download-cloud" }
];

const Sidebar = ({
    activeBrandId,
    setActiveBrandId,
    brands,
    playingBrands = {},
    onOpenSettings,
    onOpenDashboard,
    activeView,
    onAddBrand,
    userProfile,
    onOpenDownloads,
    onOpenDownloader,
    onDeleteBrand,
    onReorderBrands,
    onOpenCommandCenter,
    onStartProfileSplit,
    onExitProfileSplit,
    isProfileSplitActive = false,
    profileSplitPair = null,
    isExpanded,
    onToggleExpand
}) => {
    const [draggedIndex, setDraggedIndex] = useState(null);
    const [showText, setShowText] = useState(isExpanded);

    const getInitials = (name) => name ? name.substring(0, 2).toUpperCase() : '??';

    const handleDragStart = (e, index) => {
        setDraggedIndex(index);
        e.dataTransfer.effectAllowed = 'move';
    };
    const handleDragOver = (e, index) => {
        e.preventDefault();
        if (draggedIndex === null || draggedIndex === index) return;
    };
    const handleDrop = (e, toIndex) => {
        e.preventDefault();
        if (draggedIndex !== null && draggedIndex !== toIndex) {
            onReorderBrands?.(draggedIndex, toIndex);
        }
        setDraggedIndex(null);
    };

    const isCol = !isExpanded; // In our prop system, true is Expanded
    useEffect(() => {
        setShowText(isExpanded);
    }, [isExpanded]);

    const splitLeftBrand = useMemo(
        () => brands.find(b => b.id === profileSplitPair?.leftBrandId) || { name: 'Left' },
        [brands, profileSplitPair?.leftBrandId]
    );
    const splitRightBrand = useMemo(
        () => brands.find(b => b.id === profileSplitPair?.rightBrandId) || { name: 'Right' },
        [brands, profileSplitPair?.rightBrandId]
    );
    const textRevealStyle = !isCol ? {
        opacity: showText ? 1 : 0,
        transform: showText ? 'translateX(0)' : 'translateX(-5px)',
        transition: 'opacity .2s ease, transform .22s ease',
        pointerEvents: showText ? 'auto' : 'none'
    } : undefined;

    return (
        <div className="ent-sidebar-shell sidebar-container" style={{ height: "100%" }}>
            <style>{SIDEBAR_CSS}</style>
            <div className={`sb ${isCol ? 'col' : ''}`}>

                {/* Logo */}
                <div className="sb-logo" onClick={onToggleExpand}>
                    <div className="sb-logomark">
                        <img src={sidebarLogo} alt="Logo" style={{ width: '34px', height: '34px', objectFit: 'contain' }} />
                    </div>
                    {!isCol && (
                        <div style={textRevealStyle}>
                            <div className="sb-wordmark">SMM Cockpit</div>
                            <div className="sb-ver">Enterprise v2.0</div>
                        </div>
                    )}
                </div>

                <div className="sb-scroll">
                    <div className="sb-section-lbl" style={isCol || !showText ? { visibility: 'hidden' } : undefined}>Navigation</div>

                    {NAV_ITEMS.map(n => {
                        const on = !activeBrandId && activeView === n.id;
                        const handleNavClick = () => {
                            setActiveBrandId(null);
                            if (n.id === 'dashboard' && activeView !== 'dashboard') onOpenDashboard();
                            if (n.id === 'downloads' && activeView !== 'downloads') onOpenDownloads();
                            if (n.id === 'command-center' && activeView !== 'command-center') onOpenCommandCenter();
                            if (n.id === 'downloader' && activeView !== 'downloader') onOpenDownloader();
                        };
                        return (
                            <div key={n.id} className={`nav-row ${on ? "on" : ""}`} onClick={handleNavClick}>
                                <I n={n.icon} s={14} c={on ? "var(--ind-300)" : undefined} w={on ? 2 : 1.6} />
                                {!isCol && <span className="nav-lbl" style={textRevealStyle}>{n.label}</span>}
                            </div>
                        );
                    })}

                    <div className="divider" />

                    <div className="sb-section-lbl" style={isCol || !showText ? { visibility: 'hidden' } : undefined}>Workspaces</div>

                    {brands.map((b, index) => {
                        const on = activeBrandId === b.id;
                        return (
                            <div
                                key={b.id}
                                className={`brand-card-wrap ${on ? "on" : ""} ${draggedIndex === index ? "dragging" : ""}`}
                                draggable
                                onDragStart={(e) => handleDragStart(e, index)}
                                onDragOver={(e) => handleDragOver(e, index)}
                                onDrop={(e) => handleDrop(e, index)}
                                onDragEnd={() => setDraggedIndex(null)}
                                onClick={() => setActiveBrandId(b.id)}
                            >
                                <div className="brand-card">
                                    <div className="brand-initials" style={{ boxShadow: `inset 0 0 0 2px ${b.color || BRAND_PALETTE[index % BRAND_PALETTE.length]}` }} title={`Workspace color: ${b.color || BRAND_PALETTE[index % BRAND_PALETTE.length]}`}>
                                        {b.logo ? <img src={b.logo} className="brand-image" alt="" /> : getInitials(b.name)}
                                        {isCol && (on || playingBrands[b.id]) && <div className="live-pip-badge" title={playingBrands[b.id] ? "Playing Media" : "Active Profile"} />}
                                    </div>
                                    {!isCol && (
                                        <div className="brand-info" style={textRevealStyle}>
                                            <div className="brand-nm">{b.name}</div>
                                            <div className="brand-hd">@{b.name.toLowerCase().replace(/\s+/g, '')}</div>
                                        </div>
                                    )}
                                    {/* Show a live pip indicator for active profile OR playing audio */}
                                    {!isCol && (on || playingBrands[b.id]) && <div className="live-pip" style={textRevealStyle} title={playingBrands[b.id] ? "Playing Media" : "Active Profile"} />}
                                </div>

                                {!isCol && showText && (
                                    <div className="brand-actions">
                                        <div
                                            className="brand-act-icon"
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                const left = activeBrandId;
                                                const right = b.id;
                                                if (!left || left === right) return;
                                                onStartProfileSplit?.(left, right);
                                            }}
                                            title={activeBrandId && activeBrandId !== b.id ? "Split with active workspace" : "Select another active workspace first"}
                                            style={{
                                                color: (isProfileSplitActive && activeBrandId === b.id) ? 'var(--ind-300)' : undefined
                                            }}
                                        >
                                            <I n="split" s={11} />
                                        </div>
                                        <div className="brand-act-icon" title="Drag to reorder"><I n="grip" s={11} /></div>
                                        <div className="brand-act-icon danger" onClick={(e) => { e.stopPropagation(); onDeleteBrand?.(b.id); }} title="Remove"><I n="trash" s={11} /></div>
                                    </div>
                                )}
                            </div>
                        );
                    })}

                    {isProfileSplitActive && (
                        <div 
                            className={`brand-card-wrap group ${activeView === 'profile-split' ? "on" : ""}`}
                            onClick={() => onStartProfileSplit?.(profileSplitPair.leftBrandId, profileSplitPair.rightBrandId)}
                            title="Split View Session"
                        >
                            <div className="brand-card relative">
                                <div className="brand-initials relative" style={{ overflow: 'visible', background: 'transparent', border: 'none' }}>
                                    {/* Bottom Avatar (Stacked underneath) */}
                                    <div className="absolute top-[3px] left-[3px] w-full h-full rounded-[6px] bg-[var(--e4)] border border-[#1e1e24] flex items-center justify-center text-[10px] font-bold overflow-hidden opacity-70">
                                        {splitRightBrand.logo ? <img src={splitRightBrand.logo} className="w-full h-full object-cover" alt="" /> : getInitials(splitRightBrand.name)}
                                    </div>
                                    {/* Top Avatar */}
                                    <div className="absolute inset-0 w-full h-full rounded-[6px] bg-[var(--e4)] border border-[#1e1e24] shadow-sm flex items-center justify-center text-[10px] font-bold overflow-hidden z-10">
                                        {splitLeftBrand.logo ? <img src={splitLeftBrand.logo} className="w-full h-full object-cover" alt="" /> : getInitials(splitLeftBrand.name)}
                                    </div>
                                </div>
                                {!isCol && (
                                    <>
                                        <div className="brand-info" style={textRevealStyle}>
                                            <div className="brand-nm">Split Workspace</div>
                                            <div className="brand-hd">@{splitLeftBrand.name.substring(0,6).toLowerCase()} x @{splitRightBrand.name.substring(0,6).toLowerCase()}</div>
                                        </div>
                                        <div className="brand-actions">
                                            <div 
                                                className="brand-act-icon danger" 
                                                onClick={(e) => { e.stopPropagation(); onExitProfileSplit?.(); }} 
                                                title="Close Split Session"
                                            >
                                                <I n="trash" s={11} />
                                            </div>
                                        </div>
                                    </>
                                )}
                            </div>
                        </div>
                    )}

                    <div className="add-brand" onClick={onAddBrand}>
                        <I n="plus" s={12} />
                        {!isCol && <span style={textRevealStyle}>Add Workspace</span>}
                    </div>

                </div>

                {/* Footer User Profile & Toggle */}

                <div className={`user-row ${!activeBrandId && activeView === 'settings' ? 'on' : ''}`} onClick={() => { setActiveBrandId(null); onOpenSettings(); }}>
                    <div className="user-avatar">
                        {userProfile?.avatar ? <img src={userProfile.avatar} className="brand-image" alt="" /> : getInitials(userProfile?.name || "Admin")}
                    </div>
                    {!isCol && (
                        <div className="user-info" style={textRevealStyle}>
                            <div className="user-name">{userProfile?.name || "Admin User"}</div>
                            <div className="user-role">Owner Account</div>
                        </div>
                    )}
                    {!isCol && showText && (
                        <div className="ml-auto" style={{ color: "var(--t4)" }}>
                            <I n="settings" s={13} />
                        </div>
                    )}
                </div>

                <div className="col-toggle" onClick={onToggleExpand}>
                    <I n={isCol ? "chevronR" : "chevronL"} s={13} />
                    {!isCol && <span style={textRevealStyle}>Collapse Sidebar</span>}
                </div>

            </div>
        </div>
    );
};

const areBrandListsEqual = (a = [], b = []) => {
    if (a === b) return true;
    if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false;
    for (let i = 0; i < a.length; i += 1) {
        if (a[i]?.id !== b[i]?.id) return false;
        if (a[i]?.name !== b[i]?.name) return false;
        if (a[i]?.logo !== b[i]?.logo) return false;
    }
    return true;
};

const arePlayingBrandsEqual = (a = {}, b = {}) => {
    if (a === b) return true;
    const aKeys = Object.keys(a);
    const bKeys = Object.keys(b);
    if (aKeys.length !== bKeys.length) return false;
    for (const key of aKeys) {
        if (a[key] !== b[key]) return false;
    }
    return true;
};

const areSidebarPropsEqual = (prev, next) => (
    prev.activeBrandId === next.activeBrandId &&
    prev.activeView === next.activeView &&
    prev.isExpanded === next.isExpanded &&
    prev.isProfileSplitActive === next.isProfileSplitActive &&
    prev.profileSplitPair?.leftBrandId === next.profileSplitPair?.leftBrandId &&
    prev.profileSplitPair?.rightBrandId === next.profileSplitPair?.rightBrandId &&
    prev.userProfile?.name === next.userProfile?.name &&
    prev.userProfile?.avatar === next.userProfile?.avatar &&
    areBrandListsEqual(prev.brands, next.brands) &&
    arePlayingBrandsEqual(prev.playingBrands, next.playingBrands)
);

export default memo(Sidebar, areSidebarPropsEqual);



