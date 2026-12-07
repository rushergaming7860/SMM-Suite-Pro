import { useState, useEffect, useRef, useCallback, useMemo, lazy, Suspense } from 'react';
import Sidebar from './components/Sidebar';
import { logActivity } from './utils/activityLog';
import { Loader2, Play, Pause, RotateCcw, Trash2, Maximize2 } from 'lucide-react';

// Lazy load heavy components
const Dashboard = lazy(() => import('./components/Dashboard'));
const Downloads = lazy(() => import('./components/Downloads'));
const Settings = lazy(() => import('./components/Settings'));
const CommandCenter = lazy(() => import('./components/CommandCenter'));
const DownloaderTab = lazy(() => import('./components/DownloaderTab'));
const BrandWorkspace = lazy(() => import('./components/BrandWorkspace'));

// Modern Loader Component
const ViewLoader = () => (
  <div className="w-full h-full flex flex-col items-center justify-center bg-[var(--bg-app)] animate-fade-in">
    <Loader2 className="w-10 h-10 text-[var(--accent)] animate-spin mb-4 opacity-50" />
    <span className="text-[10px] font-bold tracking-[0.2em] text-[var(--text-tertiary)] uppercase opacity-50">Initializing System...</span>
  </div>
);



function App() {
  
  // Global Timer State
  const [todos, setTodos] = useState(() => {
    const saved = localStorage.getItem('smm-todos');
    return saved ? JSON.parse(saved) : [];
  });
  const [projects, setProjects] = useState(() => {
    const saved = localStorage.getItem('smm-projects');
    return saved ? JSON.parse(saved) : [];
  });
  
  const [activeTodoId, setActiveTodoId] = useState(null);
  const [timerRunning, setTimerRunning] = useState(false);

  // Timer har second state badalta hai — ab localStorage sirf 10s me (ya band karne par)
  // likha jayega. Isse har tick par JSON stringify + disk write khatam.
  const todosRef = useRef(todos);
  todosRef.current = todos;
  const flushTodos = () => {
    try { localStorage.setItem('smm-todos', JSON.stringify(todosRef.current)); } catch (_) { }
  };
  useEffect(() => {
    const id = setInterval(flushTodos, 10000);
    window.addEventListener('beforeunload', flushTodos);
    return () => {
      clearInterval(id);
      window.removeEventListener('beforeunload', flushTodos);
      flushTodos();
    };
  }, []);

  useEffect(() => {
    localStorage.setItem('smm-projects', JSON.stringify(projects));
  }, [projects]);

  useEffect(() => {
    let interval;
    if (timerRunning && activeTodoId) {
      interval = setInterval(() => {
        setTodos(prev => prev.map(t => t.id === activeTodoId ? { ...t, timeSpent: (t.timeSpent || 0) + 1 } : t));
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [timerRunning, activeTodoId]);

  const activeTodo = todos.find(t => t.id === activeTodoId);
  const formatTime = (seconds) => {
    if (!seconds) return '0s';
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = seconds % 60;
    return `${h > 0 ? h + 'h ' : ''}${m > 0 ? m + 'm ' : ''}${s}s`;
  };

  // Draggable Timer State
  const posRef = useRef({ x: window.innerWidth / 2 - 150, y: window.innerHeight - 100 });
  const widgetRef = useRef(null);
  const dragActiveRef = useRef(false);

  useEffect(() => {
    const el = widgetRef.current;
    if (!el) return;

    const onPointerDown = (e) => {
      if (e.button !== 0 || e.target.closest('button')) return;
      dragActiveRef.current = true;
      el.style.cursor = 'grabbing';
      el.setPointerCapture(e.pointerId);
    };

    const onPointerMove = (e) => {
      if (!dragActiveRef.current) return;
      posRef.current.x += e.movementX;
      posRef.current.y += e.movementY;
      el.style.transform = `translate(${posRef.current.x}px, ${posRef.current.y}px)`;
    };

    const onPointerUp = (e) => {
      if (!dragActiveRef.current) return;
      dragActiveRef.current = false;
      el.style.cursor = 'grab';
      try { el.releasePointerCapture(e.pointerId); } catch(_) {}
    };

    el.addEventListener('pointerdown', onPointerDown);
    el.addEventListener('pointermove', onPointerMove);
    el.addEventListener('pointerup', onPointerUp);
    el.addEventListener('pointercancel', onPointerUp);

    return () => {
      el.removeEventListener('pointerdown', onPointerDown);
      el.removeEventListener('pointermove', onPointerMove);
      el.removeEventListener('pointerup', onPointerUp);
      el.removeEventListener('pointercancel', onPointerUp);
    };
  }, [activeTodo]);

  const [activeBrandId, setActiveBrandId] = useState(null);
  const [activeView, setActiveView] = useState('dashboard'); // 'workspace' | 'settings' | 'dashboard' | 'downloads' | 'caption-generator'
  const [profileSplit, setProfileSplit] = useState({ enabled: false, leftBrandId: null, rightBrandId: null });
  const [openLinkRequest, setOpenLinkRequest] = useState(null);

  // App Data State (synced with Electron/File System in real app)
  const [userProfile, setUserProfile] = useState({ name: 'Loading...', avatar: '' });
  const [brands, setBrands] = useState([]);
  const [playingBrands, setPlayingBrands] = useState({});
  const [privacySettings, setPrivacySettings] = useState(null);
  const [shieldStats, setShieldStats] = useState({ blocked: 0, upgraded: 0, byTab: {} });
  const [quickSwitchOpen, setQuickSwitchOpen] = useState(false);
  const [quickQuery, setQuickQuery] = useState('');
  const [quickIndex, setQuickIndex] = useState(0);

  // Stable callback: var-is bar naya function pass karne se render-loop banta tha.
  const handlePlayingStateChange = useCallback((brandId, isPlaying) => {
    setPlayingBrands(prev => {
      if (prev[brandId] === isPlaying) return prev;
      return { ...prev, [brandId]: isPlaying };
    });
  }, []);

  // Privacy settings + shield counters from main process.
  useEffect(() => {
    const api = window.electronAPI;
    if (!api?.getPrivacySettings) return;
    let alive = true;
    api.getPrivacySettings().then(s => { if (alive) setPrivacySettings(s); }).catch(() => { });
    const offChange = api.onPrivacySettingsChange?.(s => setPrivacySettings(s));
    const offStats = api.onShieldStats?.(s => setShieldStats(s));
    const poll = setInterval(() => {
      api.getShieldStats?.().then(s => { if (alive) setShieldStats(s); }).catch(() => { });
    }, 5000);
    return () => {
      alive = false;
      clearInterval(poll);
      if (typeof offChange === 'function') offChange();
      if (typeof offStats === 'function') offStats();
    };
  }, []);

  // Quick workspace switcher (Brave-style Ctrl+K palette).
  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && String(e.key || '').toLowerCase() === 'k') {
        e.preventDefault();
        setQuickSwitchOpen(v => !v);
        setQuickQuery('');
        setQuickIndex(0);
      } else if (e.key === 'Escape') {
        setQuickSwitchOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Stable render order for brand workspaces — prevents webview reload on sidebar drag-drop
  // This ref tracks brand IDs in the order they were first added/loaded, not the sidebar display order.
  const brandRenderOrder = useRef([]);

  // P1: sirf visible workspace + ek warm neighbour zinda rakho.
  // Logins/cookies `persist:<brandId>` me hain, unmount se session nahi jata.
  const mountedBrandIds = useMemo(() => {
    const order = brandRenderOrder.current.filter(id => brands.some(b => b.id === id));
    const keep = new Set();
    if (activeView === 'profile-split' && profileSplit.enabled) {
      if (profileSplit.leftBrandId) keep.add(profileSplit.leftBrandId);
      if (profileSplit.rightBrandId) keep.add(profileSplit.rightBrandId);
      return keep;
    }
    const focus = activeBrandId || order[0];
    if (!focus) return keep;
    keep.add(focus);
    if (activeView === 'workspace') {
      const i = order.indexOf(focus);
      const neighbour = i >= 0 ? (order[i + 1] || order[i - 1]) : null;
      if (neighbour) keep.add(neighbour);
    }
    return keep;
  }, [activeView, activeBrandId, profileSplit.enabled, profileSplit.leftBrandId, profileSplit.rightBrandId, brands]);

  // Auto-switch to target profile workspace when history link is opened
  useEffect(() => {
    if (!window.electronAPI?.onOpenProfileWorkspace) return;
    const cleanup = window.electronAPI.onOpenProfileWorkspace((payload) => {
      const brandId = payload?.brandId;
      if (!brandId) return;
      setActiveBrandId(brandId);
      setActiveView('workspace');
    });
    return () => { if (typeof cleanup === 'function') cleanup(); };
  }, []);

  // Load Data on Mount
  useEffect(() => {
    async function load() {
      if (window.electronAPI?.getUserData) {
        const data = await window.electronAPI.getUserData();
        if (data) {
          setUserProfile(data.user);
          setBrands(data.brands);
          // Initialize stable render order from loaded data
          brandRenderOrder.current = data.brands.map(b => b.id);
        }
      } else {
        // Fallback for browser dev mode (non-electron)
        setUserProfile({ name: 'Dev User', avatar: '' });
        setBrands([{ id: 'brand-1', name: 'Rightfullislam' }]);
        brandRenderOrder.current = ['brand-1'];
      }
    }
    load();
  }, []);

  // Save Data Helper
  const persistData = async (newUser, newBrands) => {
    const dataToSave = {
      user: newUser || userProfile,
      brands: newBrands || brands
    };

    if (window.electronAPI?.saveUserData) {
      await window.electronAPI.saveUserData(dataToSave);
      if (newUser) window.electronAPI.logActivity({ action: 'PROFILE_UPDATE', details: `Updated profile for ${newUser.name}` });
      if (newBrands) window.electronAPI.logActivity({ action: 'BRAND_UPDATE', details: 'Brand list modified' });
    }
  };

  const handleAddBrand = () => {
    const newBrand = {
      id: `brand-${Date.now()}`,
      name: 'New Brand Profile',
      color: '#ffffff'
    };
    const updatedBrands = [...brands, newBrand];
    setBrands(updatedBrands);
    // Append to stable render order
    brandRenderOrder.current = [...brandRenderOrder.current, newBrand.id];
    setActiveBrandId(newBrand.id);
    setActiveView('workspace');
    persistData(null, updatedBrands);
    logActivity('brand_created', 'New Brand Created', newBrand.name);
  };

  const handleUpdateProfile = (newProfile) => {
    setUserProfile(newProfile);
    persistData(newProfile, null);
  };

  const handleUpdateBrandName = (id, newName) => {
    setBrands(prev => {
      const updatedBrands = prev.map(b => b.id === id ? { ...b, name: newName } : b);
      persistData(null, updatedBrands);
      return updatedBrands;
    });
  };

  const handleUpdateBrandProxy = async (id, proxyUrl) => {
    setBrands(prev => {
      const updatedBrands = prev.map(b => b.id === id ? { ...b, proxy: proxyUrl } : b);
      persistData(null, updatedBrands);
      return updatedBrands;
    });
    if (window.electronAPI) {
        await window.electronAPI.setProxy({ brandId: id, proxyUrl });
    }
  };

  const handleAutoAssignProxy = async (id) => {
    if (window.electronAPI && window.electronAPI.autoAssignProxy) {
        const res = await window.electronAPI.autoAssignProxy(id);
        if (res && res.success && res.proxy) {
            const updatedBrands = brands.map(b => b.id === id ? { ...b, proxy: res.proxy } : b);
            setBrands(updatedBrands);
            persistData(null, updatedBrands);
        }
        return res;
    }
    return { success: false, error: 'API not available' };
  };

  const handleUpdateBrandLogo = (id, newLogoPath) => {
    const updatedBrands = brands.map(b => b.id === id ? { ...b, logo: newLogoPath } : b);
    setBrands(updatedBrands);
    persistData(null, updatedBrands);
  };

  const handleDeleteBrand = (id) => {
    const brandToDelete = brands.find(b => b.id === id);
    if (!brandToDelete) return;

    if (window.confirm(`Delete "${brandToDelete.name}"? This cannot be undone.`)) {
      const updatedBrands = brands.filter(b => b.id !== id);
      setBrands(updatedBrands);
      // Remove from stable render order
      brandRenderOrder.current = brandRenderOrder.current.filter(bid => bid !== id);

      if (activeBrandId === id && updatedBrands.length > 0) {
        setActiveBrandId(updatedBrands[0].id);
      }

      persistData(null, updatedBrands);
      logActivity('brand_deleted', 'Brand Removed', brandToDelete.name);
    }
  };

  const handleReorderBrands = (fromIndex, toIndex) => {
    if (fromIndex === toIndex) return;
    const newBrands = [...brands];
    const [movedItem] = newBrands.splice(fromIndex, 1);
    newBrands.splice(toIndex, 0, movedItem);
    setBrands(newBrands);
    persistData(null, newBrands);
  };

  // Sidebar State
  const [isSidebarExpanded, setIsSidebarExpanded] = useState(true);

  const handleStartProfileSplit = (leftBrandId, rightBrandId) => {
    if (!leftBrandId || !rightBrandId || leftBrandId === rightBrandId) return;
    setProfileSplit({ enabled: true, leftBrandId, rightBrandId });
    setIsSidebarExpanded(false);
    setActiveBrandId(leftBrandId);
    setActiveView('profile-split');
  };

  const handleExitProfileSplit = () => {
    setActiveView('workspace');
    setActiveBrandId(prev => prev || profileSplit.leftBrandId || brands[0]?.id || null);
    setProfileSplit({ enabled: false, leftBrandId: null, rightBrandId: null });
  };

  useEffect(() => {
    if (!profileSplit.enabled) return;
    const ids = new Set(brands.map(b => b.id));
    const leftOk = ids.has(profileSplit.leftBrandId);
    const rightOk = ids.has(profileSplit.rightBrandId);
    if (!leftOk || !rightOk || profileSplit.leftBrandId === profileSplit.rightBrandId) {
      setProfileSplit({ enabled: false, leftBrandId: null, rightBrandId: null });
      if (activeView === 'profile-split') {
        setActiveView('workspace');
        setActiveBrandId(brands[0]?.id || null);
      }
    }
  }, [brands, profileSplit, activeView]);

  return (
    <div className="h-full w-full overflow-hidden bg-[var(--bg-app)] font-sans text-[var(--text-primary)] grid grid-cols-[auto_1fr] grid-rows-[24px_1fr]">
      <div className="col-span-2 w-full h-full z-50 pointer-events-none drag-region flex items-center justify-center" style={{ WebkitAppRegion: 'drag', background: 'var(--bg-surface)' }}>
      </div>

      <aside className={`h-full border-r border-t border-[var(--border-subtle)] z-40 relative overflow-hidden shadow-2xl transition-[width] duration-300 ease-[cubic-bezier(0.22,0.61,0.36,1)] ${isSidebarExpanded ? 'w-[220px]' : 'w-[72px]'}`} style={{ background: 'var(--bg-surface)', willChange: 'width' }}>
        <Sidebar
          activeBrandId={activeBrandId}
          activeView={activeView}
          setActiveBrandId={(id) => { setActiveBrandId(id); if (id) setActiveView('workspace'); }}
          brands={brands}
          playingBrands={playingBrands}
          userProfile={userProfile}
          onOpenDashboard={() => setActiveView('dashboard')}
          onOpenDownloads={() => { setActiveView('downloads'); setActiveBrandId(null); }}
          onOpenSettings={() => { setActiveView('settings'); setActiveBrandId(null); }}
          onOpenCommandCenter={() => { setActiveView('command-center'); setActiveBrandId(null); }}
          onOpenDownloader={() => { setActiveView('downloader'); setActiveBrandId(null); }}
          onStartProfileSplit={handleStartProfileSplit}
          onExitProfileSplit={handleExitProfileSplit}
          isProfileSplitActive={profileSplit.enabled}
          profileSplitPair={profileSplit}
          onAddBrand={handleAddBrand}
          onDeleteBrand={handleDeleteBrand}
          onReorderBrands={handleReorderBrands}
          isExpanded={isSidebarExpanded}
          onToggleExpand={() => setIsSidebarExpanded(!isSidebarExpanded)}
        />
      </aside>

      <main className="h-full w-full overflow-hidden relative flex flex-col bg-[var(--bg-app)] border-t border-[var(--border-subtle)]">

        {/* VIEW: DASHBOARD */}
        {activeView === 'dashboard' && (
          <Suspense fallback={<ViewLoader />}>
            <div className="flex-1 w-full h-full overflow-hidden">
              <div className="w-full h-full overflow-y-auto p-8 animate-pop-in custom-scrollbar">
                <Dashboard todos={todos} setTodos={setTodos} activeTodoId={activeTodoId} setActiveTodoId={setActiveTodoId} timerRunning={timerRunning} setTimerRunning={setTimerRunning} projects={projects} setProjects={setProjects} />
              </div>
            </div>
          </Suspense>
        )}

        {/* VIEW: DOWNLOADS */}
        {activeView === 'downloads' && (
          <Suspense fallback={<ViewLoader />}>
            <div className="flex-1 w-full h-full overflow-hidden">
              <div className="w-full h-full overflow-y-auto p-8 animate-pop-in custom-scrollbar">
                <Downloads />
              </div>
            </div>
          </Suspense>
        )}

        {/* VIEW: SETTINGS */}
        {activeView === 'settings' && (
          <Suspense fallback={<ViewLoader />}>
            <div className="flex-1 w-full h-full overflow-hidden">
              <div className="w-full h-full overflow-y-auto p-8 animate-pop-in custom-scrollbar">
                <Settings
                  userProfile={userProfile}
                  brands={brands}
                  onUpdateProfile={handleUpdateProfile}
                  onUpdateBrandName={handleUpdateBrandName}
                  onUpdateBrandLogo={handleUpdateBrandLogo}
                  onUpdateBrandProxy={handleUpdateBrandProxy}
                  onAutoAssignProxy={handleAutoAssignProxy}
                />
              </div>
            </div>
          </Suspense>
        )}

        {/* VIEW: COMMAND CENTER — sirf tab khule par mount; chhupa rehne par webviews/AI bot band */}
        {activeView === 'command-center' && (
          <div className="absolute inset-0 w-full h-full bg-[var(--bg-app)] z-10 animate-pop-in">
            <Suspense fallback={<ViewLoader />}>
              <CommandCenter brands={brands} isActiveView={true} />
            </Suspense>
          </div>
        )}

        {/* VIEW: DOWNLOADER */}
        {activeView === 'downloader' && (
          <Suspense fallback={<ViewLoader />}>
            <div className="flex-1 w-full h-full overflow-hidden">
              <DownloaderTab />
            </div>
          </Suspense>
        )}

        {/* VIEW: BRAND WORKSPACES (Persistent — rendered in stable insertion order to prevent webview reloads) */}
        {brandRenderOrder.current.map(brandId => {
          const brand = brands.find(b => b.id === brandId);
          if (!brand || !mountedBrandIds.has(brand.id)) return null;
          const isWorkspaceActive = activeView === 'workspace' && activeBrandId === brand.id;
          const isSplitActive = activeView === 'profile-split' && profileSplit.enabled;
          const isLeftSplit = isSplitActive && profileSplit.leftBrandId === brand.id;
          const isRightSplit = isSplitActive && profileSplit.rightBrandId === brand.id;

          let paneStyle = { display: 'none' };
          if (isWorkspaceActive) {
            paneStyle = { display: 'flex' };
          } else if (isLeftSplit) {
            paneStyle = { display: 'flex', left: 0, width: '50%', right: 'auto', borderRight: '1px solid var(--border-subtle)', boxSizing: 'border-box' };
          } else if (isRightSplit) {
            paneStyle = { display: 'flex', left: '50%', width: '50%', right: 'auto', boxSizing: 'border-box' };
          }
          return (
            <div
              key={brand.id}
              className={`absolute inset-0 w-full h-full flex flex-col bg-[var(--bg-app)] z-10`}
              style={paneStyle}
            >
              <Suspense fallback={<ViewLoader />}>
                <BrandWorkspace
                  brand={brand}
                  allBrands={brands}
                  compactTabsOnlyIcons={isSplitActive}
                  onOpenSettings={() => { setActiveView('settings'); setActiveBrandId(null); }}
                  onOpenDownloads={() => { setActiveView('downloads'); setActiveBrandId(null); }}
                  onPlayingStateChange={handlePlayingStateChange}
                  privacySettings={privacySettings}
                  shieldStats={shieldStats}
                  isWorkspaceActive={isWorkspaceActive || isLeftSplit || isRightSplit}
                  isSidebarExpanded={isSidebarExpanded}
                  setIsSidebarExpanded={setIsSidebarExpanded}
                />
              </Suspense>
            </div>
          );
        })}


        {/* TRUE GLOBAL FLOATING DRAGGABLE TIMER */}
        {activeTodo && (
          <div 
              ref={widgetRef}
              style={{
                position: 'fixed',
                top: 0,
                left: 0,
                transform: `translate(${posRef.current.x}px, ${posRef.current.y}px)`,
                willChange: 'transform',
              background: 'rgba(20, 20, 22, 0.85)',
              backdropFilter: 'blur(16px)',
              WebkitBackdropFilter: 'blur(16px)',
              border: '1px solid rgba(255,255,255,0.1)',
              boxShadow: '0 16px 40px rgba(0,0,0,0.6), 0 0 0 1px rgba(255,255,255,0.05) inset',
              borderRadius: 16,
              color: '#fff',
              padding: '12px 20px',
              display: 'flex',
              alignItems: 'center',
              gap: 20,
              zIndex: 9999,
              cursor: 'grab',
              userSelect: 'none'
            }}
          >
            {(() => {
              const isProj = !!activeTodo.projectId;
              const cHex = isProj ? '#fbbf24' : '#34d399';
              const cBg = isProj ? 'rgba(251,191,36,0.15)' : 'rgba(52,211,153,0.15)';
              const cBd = isProj ? 'rgba(251,191,36,0.3)' : 'rgba(52,211,153,0.3)';
              
              return (
                <>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <div style={{ position: 'relative', width: 10, height: 10, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      {timerRunning && <div style={{ position: 'absolute', width: '100%', height: '100%', borderRadius: '50%', background: cHex, animation: 'pulse 2s infinite', opacity: 0.5 }} />}
                      <div style={{ width: 8, height: 8, borderRadius: '50%', background: timerRunning ? cHex : 'rgba(255,255,255,0.3)', zIndex: 1 }} />
                    </div>
                    
                    <div style={{ display: 'flex', flexDirection: 'column', maxWidth: 250, minWidth: 60 }}>
                      <span style={{ fontSize: 12, fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', color: '#fff' }}>
                        {activeTodo.title}
                      </span>
                    </div>
                  </div>
                  
                  <div style={{ width: 1, height: 24, background: 'rgba(255,255,255,0.1)' }} />
                  
                  <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                    <span style={{ fontSize: 16, fontFamily: 'var(--ff-mono)', fontWeight: 700, minWidth: 45, fontVariantNumeric: 'tabular-nums', letterSpacing: '1px' }}>
                      {formatTime(activeTodo.timeSpent)}
                    </span>
                    
                    <div style={{ display: 'flex', gap: 8 }}>
                      <button 
                        onMouseDown={(e) => e.stopPropagation()}
                        onClick={() => setTimerRunning(!timerRunning)}
                        style={{ background: timerRunning ? cBg : 'rgba(255,255,255,0.1)', border: timerRunning ? `1px solid ${cBd}` : '1px solid transparent', color: '#fff', width: 34, height: 34, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', transition: 'all .2s' }}
                      >
                        {timerRunning ? <Pause size={14} fill="currentColor" /> : <Play size={14} fill="currentColor" style={{ marginLeft: 2 }} />}
                      </button>
                      <button 
                        onMouseDown={(e) => e.stopPropagation()}
                        onClick={() => {
                          setTimerRunning(false);
                          setTodos(prev => prev.map(t => t.id === activeTodo.id ? { ...t, timeSpent: 0 } : t));
                        }}
                        style={{ background: 'transparent', border: 'none', color: '#737373', width: 34, height: 34, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', transition: 'all .2s' }}
                        title="Reset Timer"
                      >
                        <RotateCcw size={14} />
                      </button>
                      <button 
                        onMouseDown={(e) => e.stopPropagation()}
                        onClick={() => { setActiveTodoId(null); setTimerRunning(false); }}
                        style={{ background: 'transparent', border: 'none', color: '#737373', width: 34, height: 34, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', transition: 'all .2s' }}
                        title="Hide Timer"
                        onMouseEnter={e => e.currentTarget.style.color = '#fff'}
                        onMouseLeave={e => e.currentTarget.style.color = '#737373'}
                      >
                        <Maximize2 size={14} />
                      </button>
                    </div>
                  </div>
                </>
              );
            })()}
          </div>
        )}
      </main>

      {/* QUICK WORKSPACE SWITCHER — Ctrl+K */}
      {quickSwitchOpen && (() => {
        const q = quickQuery.trim().toLowerCase();
        const results = brands.filter(b => !q || String(b.name || '').toLowerCase().includes(q) || String(b.handle || '').toLowerCase().includes(q));
        const palette = ['#60a5fa', '#34d399', '#fbbf24', '#f472b6', '#a78bfa', '#22d3ee'];
        const choose = (brandId) => {
          if (!brandId) return;
          setActiveBrandId(brandId);
          setActiveView('workspace');
          setQuickSwitchOpen(false);
          setQuickQuery('');
        };
        const active = results[Math.min(quickIndex, Math.max(results.length - 1, 0))];
        return (
          <div style={{ position: 'fixed', inset: 0, zIndex: 100000, background: 'rgba(0,0,0,0.55)', display: 'flex', alignItems: 'flex-start', justifyContent: 'center', paddingTop: '12vh' }} onClick={() => setQuickSwitchOpen(false)}>
            <div onClick={e => e.stopPropagation()} style={{ width: 460, maxWidth: '90vw', background: 'var(--bg-card)', border: '1px solid rgba(255,255,255,0.12)', borderRadius: 12, boxShadow: '0 20px 60px rgba(0,0,0,0.7)', overflow: 'hidden', fontFamily: "'Outfit', sans-serif" }}>
              <div style={{ padding: '12px 14px', borderBottom: '1px solid var(--border-subtle)' }}>
                <input
                  autoFocus
                  value={quickQuery}
                  placeholder="Jump to workspace…"
                  onChange={e => { setQuickQuery(e.target.value); setQuickIndex(0); }}
                  onKeyDown={e => {
                    if (e.key === 'ArrowDown') { e.preventDefault(); setQuickIndex(i => Math.min(i + 1, results.length - 1)); }
                    else if (e.key === 'ArrowUp') { e.preventDefault(); setQuickIndex(i => Math.max(i - 1, 0)); }
                    else if (e.key === 'Enter') { e.preventDefault(); choose(active?.id); }
                    else if (e.key === 'Escape') setQuickSwitchOpen(false);
                  }}
                  style={{ width: '100%', background: 'transparent', border: 'none', outline: 'none', color: 'var(--text-primary)', fontSize: 14 }}
                />
              </div>
              <div style={{ maxHeight: 320, overflowY: 'auto', padding: 6 }}>
                {results.length === 0 && <div style={{ padding: 20, textAlign: 'center', fontSize: 12, color: 'var(--text-tertiary)' }}>No matching workspace</div>}
                {results.map((b, i) => (
                  <div key={b.id} onClick={() => choose(b.id)} onMouseEnter={() => setQuickIndex(i)} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '9px 10px', borderRadius: 7, cursor: 'pointer', background: i === quickIndex ? 'var(--bg-active)' : 'transparent' }}>
                    <span style={{ width: 9, height: 9, borderRadius: '50%', background: b.color || palette[i % palette.length], flexShrink: 0 }} />
                    <span style={{ flex: 1, fontSize: 13, color: 'var(--text-primary)' }}>{b.name}</span>
                    <span style={{ fontSize: 10, color: 'var(--text-tertiary)' }}>@{String(b.name || '').toLowerCase().replace(/\s+/g, '')}</span>
                  </div>
                ))}
              </div>
              <div style={{ padding: '8px 14px', borderTop: '1px solid var(--border-subtle)', fontSize: 10, color: 'var(--text-tertiary)', letterSpacing: '.04em' }}>↑↓ navigate · Enter open · Esc close</div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}

export default App;



