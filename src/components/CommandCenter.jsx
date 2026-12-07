import React, { useState, useEffect, useRef } from 'react';
import {
  Activity,
  RefreshCw,
  Maximize2,
  Minimize2,
  Volume2,
  VolumeX,
  Plus,
  X,
  Globe,
  Instagram,
  Facebook,
  Youtube,
  Twitter,
  Edit2,
  Check,
  Bot,
  ChevronLeft,
  Home,
  Monitor,
  Smartphone
} from 'lucide-react';
import { getAiScript } from '../utils/AiAgentScript';
import { logActivity } from '../utils/activityLog';

const CommandCenter = ({ brands, isActiveView }) => {
  // --- STATE MANAGEMENT ---

  // Sessions (Tabs) - Persistent
  const [sessions, setSessions] = useState(() => {
    const saved = localStorage.getItem('smm_cc_sessions');
    return saved ? JSON.parse(saved) : [
      { id: 'default', name: 'Auto Insta Farm', type: 'custom', slots: [0, 1, 2, 3] }
    ];
  });

  const [activeSessionId, setActiveSessionId] = useState('default');

  // Rename State
  const [editingSessionId, setEditingSessionId] = useState(null);
  const [editName, setEditName] = useState('');

  // Drag State
  const [draggedSessionId, setDraggedSessionId] = useState(null);

  // Custom Slots Data - Persistent
  const [customSlots, setCustomSlots] = useState(() => {
    const saved = localStorage.getItem('smm_cc_slots');
    if (saved) return JSON.parse(saved);

    // Default Populate 'Auto Insta Farm' with Brands if no save found
    const defaults = {};
    const defaultSlots = [null, null, null, null];
    brands.slice(0, 4).forEach((brand, i) => {
      defaultSlots[i] = {
        brandId: brand.id,
        name: brand.name,
        url: 'https://www.instagram.com/',
        platform: 'Instagram'
      };
    });
    defaults['default'] = defaultSlots;
    return defaults;
  });

  // Persistence Effect
  useEffect(() => {
    localStorage.setItem('smm_cc_sessions', JSON.stringify(sessions));
    localStorage.setItem('smm_cc_slots', JSON.stringify(customSlots));
  }, [sessions, customSlots]);

  // Purane install me default group khali save ho gaya tha (brands load hone se
  // pehle). Ab CommandCenter sirf tab khulne par mount hota hai — ek baar repair.
  useEffect(() => {
    if (!brands.length || localStorage.getItem('smm_cc_slots_seeded')) return;
    setCustomSlots(prev => {
      const slots = prev['default'];
      if (!Array.isArray(slots) || slots.some(Boolean)) return prev;
      const seeded = slots.map((_, i) => brands[i] ? {
        brandId: brands[i].id,
        name: brands[i].name,
        url: 'https://www.instagram.com/',
        platform: 'Instagram'
      } : null);
      localStorage.setItem('smm_cc_slots_seeded', '1');
      return { ...prev, default: seeded };
    });
  }, [brands]);

  // UI State
  const [warmUpMode, setWarmUpMode] = useState(false);
  const [aiAgentStates, setAiAgentStates] = useState({}); // { uniqueKey: boolean }
  const [desktopModes, setDesktopModes] = useState({}); // { uniqueKey: boolean }
  const [maximizedId, setMaximizedId] = useState(null);
  const [mutedStates, setMutedStates] = useState({});

  // Refs
  const webviewRefs = useRef({});

  // --- SESSION HELPERS ---
  const addNewSession = () => {
    const newId = `custom-${Date.now()}`;
    const newSession = {
      id: newId,
      name: `Group ${sessions.length + 1}`,
      type: 'custom',
      slots: [null, null, null, null]
    };
    setSessions([...sessions, newSession]);
    setCustomSlots(prev => ({ ...prev, [newId]: [null, null, null, null] }));
    setActiveSessionId(newId);
    logActivity('session_added', 'New Session Group Created', newSession.name);
  };

  const removeSession = (e, id) => {
    e.stopPropagation();
    if (sessions.length <= 1) return;
    const newSessions = sessions.filter(s => s.id !== id);
    setSessions(newSessions);
    if (activeSessionId === id) setActiveSessionId(newSessions[0].id);
  };

  // Rename Logic
  const startRename = (e, session) => {
    e.stopPropagation();
    setEditingSessionId(session.id);
    setEditName(session.name);
  };

  const saveRename = () => {
    if (editName.trim()) {
      setSessions(prev => prev.map(s => s.id === editingSessionId ? { ...s, name: editName.trim() } : s));
    }
    setEditingSessionId(null);
  };

  const handleDragStart = (e, id) => {
    setDraggedSessionId(id);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragOver = (e, targetId) => {
    e.preventDefault();
    if (!draggedSessionId || draggedSessionId === targetId) return;
    const draggedIndex = sessions.findIndex(s => s.id === draggedSessionId);
    const targetIndex = sessions.findIndex(s => s.id === targetId);
    if (draggedIndex === -1 || targetIndex === -1) return;
    const newSessions = [...sessions];
    const [movedItem] = newSessions.splice(draggedIndex, 1);
    newSessions.splice(targetIndex, 0, movedItem);
    setSessions(newSessions);
  };

  const handleDragEnd = () => {
    setDraggedSessionId(null);
  };

  const updateSlot = (sessionId, slotIndex, data) => {
    setCustomSlots(prev => {
      const currentSlots = [...(prev[sessionId] || [null, null, null, null])];
      currentSlots[slotIndex] = data;
      return { ...prev, [sessionId]: currentSlots };
    });
  };

  const clearSlot = (sessionId, slotIndex) => {
    updateSlot(sessionId, slotIndex, null);
  };

  // --- AI AGENT LOGIC (UPGRADED with Human Behavior Simulation) ---
  const injectAiScript = (webview, enabled) => {
    const script = getAiScript(enabled);
    webview.executeJavaScript(script);
  };

  const toggleGlobalAiAgent = () => {
    const newState = !warmUpMode;
    setWarmUpMode(newState);
    const newAgentStates = { ...aiAgentStates };
    Object.keys(webviewRefs.current).forEach(key => {
      newAgentStates[key] = newState;
      const wv = webviewRefs.current[key];
      if (wv) injectAiScript(wv, newState);
    });
    setAiAgentStates(newAgentStates);
    logActivity('agent_toggled', newState ? 'AI Agent Enabled' : 'AI Agent Disabled', 'Global Agent');
  };

  const toggleAiAgent = (uniqueKey) => {
    const newState = !aiAgentStates[uniqueKey];
    setAiAgentStates(prev => ({ ...prev, [uniqueKey]: newState }));
    const wv = webviewRefs.current[uniqueKey];
    if (wv) injectAiScript(wv, newState);
  };

  // --- NAVIGATION LOGIC ---
  const handleGoBack = (uniqueKey) => {
    const wv = webviewRefs.current[uniqueKey];
    if (wv && wv.canGoBack()) wv.goBack();
  };

  const handleGoHome = (uniqueKey, initialUrl) => {
    const wv = webviewRefs.current[uniqueKey];
    if (wv) wv.loadURL(initialUrl);
  };

  const toggleDesktopMode = (uniqueKey) => {
    setDesktopModes(prev => ({ ...prev, [uniqueKey]: !prev[uniqueKey] }));
    // Note: Changing webview src or useragent prop will trigger reload automatically in React
  };


  // --- CONTROLS ---
  const handleReload = (refId) => {
    const wv = webviewRefs.current[refId];
    if (wv) wv.reload();
  };

  const toggleMute = (refId) => {
    const wv = webviewRefs.current[refId];
    if (wv) {
      const isMuted = !mutedStates[refId];
      wv.setAudioMuted(isMuted);
      setMutedStates(prev => ({ ...prev, [refId]: isMuted }));
    }
  };

  const handleReloadAll = () => {
    const currentSession = sessions.find(s => s.id === activeSessionId);
    if (!currentSession) return;
    [0, 1, 2, 3].forEach((slotIndex) => {
      const uniqueKey = `${currentSession.id}-${slotIndex}`;
      const wv = webviewRefs.current[uniqueKey];
      if (wv) {
        try { wv.reload(); } catch (_) { }
      }
    });
    logActivity('command_center_reload_all', 'Reloaded all Command Center slots', currentSession.name || 'Session');
  };


  // --- RENDER HELPERS ---
  const renderSlot = (session, slotData, index) => {
    const uniqueKey = `${session.id}-${index}`;
    const isMax = maximizedId === uniqueKey;
    const isAgentOn = aiAgentStates[uniqueKey];
    const isDesktop = desktopModes[uniqueKey];

    if (maximizedId && !isMax) return null;

    const widthStyle = isMax ? '100%' : '347px';
    const heightStyle = isMax ? '100%' : '800px';

    // EMPTY SLOT
    if (!slotData) {
      return (
        <div key={uniqueKey} style={{ display: 'flex', flexDirection: 'column' }}>
          <div
            style={{
              background: 'var(--bg-card)', border: '1px dashed var(--border-highlight)', borderRadius: 10,
              overflow: 'hidden', display: 'flex', flexDirection: 'column', height: '100%',
              width: widthStyle,
            }}
          >
            {/* Empty header */}
            <div style={{ padding: '10px 11px', borderBottom: '1px solid var(--border-subtle)', background: 'var(--bg-elev-2)', display: 'flex', alignItems: 'center', gap: 6 }}>
              <div style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--text-dim)', flexShrink: 0 }} />
              <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-dim)' }}>Slot {index + 1}</span>
            </div>

            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
              <div style={{ marginBottom: 16, background: 'var(--bg-elev-2)', padding: 14, borderRadius: '50%' }}>
                <Plus size={28} style={{ color: 'var(--brand-primary)' }} />
              </div>
              <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 6 }}>Configure Slot {index + 1}</div>

              <div style={{ width: '100%', overflowY: 'auto', maxHeight: 350, display: 'flex', flexDirection: 'column', gap: 8, textAlign: 'left', fontSize: 12 }}>
                {brands.map(brand => {
                  const saved = localStorage.getItem(`savedTabs_${brand.id}`);
                  const tabs = saved ? JSON.parse(saved) : [
                    { id: 'instagram', label: 'Instagram', url: 'https://instagram.com' },
                    { id: 'facebook', label: 'Facebook', url: 'https://facebook.com' },
                    { id: 'youtube', label: 'YouTube', url: 'https://youtube.com' }
                  ];
                  const validTabs = tabs.filter(t => t.id !== 'gallery');

                  return (
                    <div key={brand.id} style={{ background: 'var(--bg-surface)', padding: 10, borderRadius: 8, border: '1px solid var(--border-subtle)', transition: 'border-color .12s' }}
                      onMouseEnter={e => e.currentTarget.style.borderColor = 'rgba(170,181,196,0.26)'} onMouseLeave={e => e.currentTarget.style.borderColor = 'var(--border-subtle)'}>
                      <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-secondary)', marginBottom: 6, padding: '0 2px', display: 'flex', alignItems: 'center', gap: 5 }}>
                        <div style={{ width: 5, height: 5, borderRadius: '50%', background: 'var(--brand-primary)' }} />
                        {brand.name}
                      </div>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                        {validTabs.map(tab => {
                          let Icon = Globe;
                          const l = tab.label ? tab.label.toLowerCase() : '';
                          const u = tab.url ? tab.url.toLowerCase() : '';
                          if (l.includes('instagram') || u.includes('instagram')) Icon = Instagram;
                          else if (l.includes('facebook') || u.includes('facebook')) Icon = Facebook;
                          else if (l.includes('youtube') || u.includes('youtube')) Icon = Youtube;
                          return (
                            <div
                              key={tab.id || tab.url}
                              onClick={() => updateSlot(session.id, index, {
                                brandId: brand.id, url: tab.url, name: brand.name, platform: tab.label
                              })}
                              style={{ flex: 1, minWidth: 60, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, padding: '8px 4px', borderRadius: 5, background: 'var(--bg-elev-2)', border: '1px solid var(--border-subtle)', cursor: 'pointer', transition: 'all .12s', color: 'var(--text-secondary)', fontSize: 10, fontWeight: 500 }}
                              onMouseEnter={e => { e.currentTarget.style.background = 'var(--brand-primary)'; e.currentTarget.style.color = '#fff'; }} onMouseLeave={e => { e.currentTarget.style.background = 'var(--bg-elev-2)'; e.currentTarget.style.color = 'var(--text-secondary)'; }}
                            >
                              <Icon size={14} />
                              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '100%', padding: '0 2px' }}>{tab.label}</span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      );
    }

    const brand = { id: slotData.brandId, name: slotData.name };
    const url = slotData.url;
    const brandId = brand.id;

    const mobileUA = "Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/148.0.0.0 Mobile Safari/537.36";

    // Logic from BrandWorkspace: Force Mobile Domains if Mobile Mode
    let effectiveUrl = url;
    if (!isDesktop) {
      if (effectiveUrl.includes('facebook.com') && !effectiveUrl.includes('m.facebook.com')) {
        effectiveUrl = effectiveUrl.replace('www.', 'm.').replace('web.', 'm.');
        if (!effectiveUrl.includes('m.')) effectiveUrl = effectiveUrl.replace('facebook.com', 'm.facebook.com');
      }
      if (effectiveUrl.includes('youtube.com') && !effectiveUrl.includes('m.youtube.com')) {
        effectiveUrl = effectiveUrl.replace('www.', 'm.');
        if (!effectiveUrl.includes('m.')) effectiveUrl = effectiveUrl.replace('youtube.com', 'm.youtube.com');
      }
    }
    // Force Desktop Domains if Desktop Mode
    if (isDesktop) {
      if (effectiveUrl.includes('m.facebook.com')) effectiveUrl = effectiveUrl.replace('m.', 'www.');
      if (effectiveUrl.includes('m.youtube.com')) effectiveUrl = effectiveUrl.replace('m.', 'www.');
    }

    return (
      <div key={uniqueKey} style={{ display: 'flex', flexDirection: 'column', flexShrink: isMax ? undefined : 0, width: isMax ? '100%' : undefined, height: isMax ? '100%' : undefined }}>

        {/* SLOT CARD — Enterprise */}
        <div
          style={{
            background: 'var(--bg-card)', border: '1px solid var(--border-subtle)', borderRadius: isMax ? 0 : 10,
            overflow: 'hidden', transition: 'border-color .15s', display: 'flex', flexDirection: 'column',
            width: isMax ? '100%' : widthStyle,
            height: isMax ? '100%' : '100%',
          }}
          onMouseEnter={e => e.currentTarget.style.borderColor = 'var(--border-highlight)'}
          onMouseLeave={e => e.currentTarget.style.borderColor = 'var(--border-subtle)'}
        >
          {/* SLOT HEADER — gray bg like JSX */}
          {!isMax && (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 11px', borderBottom: '1px solid var(--border-subtle)', background: 'var(--bg-elev-2)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <div style={{
                  width: 6, height: 6, borderRadius: '50%', flexShrink: 0,
                  background: 'var(--success)',
                  boxShadow: '0 0 5px var(--success)',
                  animation: 'pulse 2s infinite',
                }} />
                <span style={{ fontSize: 11, fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: 90, color: 'var(--text-primary)' }}>{brand.name}</span>
                <span style={{ fontSize: 9, fontFamily: "'Geist Mono',monospace", color: 'var(--text-tertiary)', background: 'var(--bg-surface-hover)', padding: '2px 5px', borderRadius: 3 }}>{slotData.platform}</span>
              </div>
              <div style={{ display: 'flex', gap: 3, flexShrink: 0 }}>
                {/* Bot button */}
                <div
                  onClick={() => toggleAiAgent(uniqueKey)}
                  style={{
                    width: 22, height: 22, display: 'flex', alignItems: 'center', justifyContent: 'center',
                    borderRadius: 4, cursor: 'pointer', transition: 'all .1s',
                    color: isAgentOn ? 'var(--brand-hover)' : 'var(--text-tertiary)',
                    background: isAgentOn ? 'rgba(170,181,196,0.18)' : 'transparent',
                  }}
                  onMouseEnter={e => { if (!isAgentOn) { e.currentTarget.style.background = 'var(--bg-active)'; e.currentTarget.style.color = 'var(--text-primary)'; } }}
                  onMouseLeave={e => { if (!isAgentOn) { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = 'var(--text-tertiary)'; } }}
                  title={isAgentOn ? 'AI Agent Running' : 'Start AI Agent'}
                >
                  <Bot size={12} style={isAgentOn ? { animation: 'pulse 1s infinite' } : {}} />
                </div>
                {/* Mute */}
                <div
                  onClick={() => toggleMute(uniqueKey)}
                  style={{ width: 22, height: 22, display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: 4, cursor: 'pointer', color: 'var(--text-tertiary)', transition: 'all .1s' }}
                  onMouseEnter={e => { e.currentTarget.style.background = 'var(--bg-active)'; e.currentTarget.style.color = 'var(--text-primary)'; }}
                  onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = 'var(--text-tertiary)'; }}
                  title="Mute"
                >
                  {mutedStates[uniqueKey] ? <VolumeX size={12} /> : <Volume2 size={12} />}
                </div>
                {/* Reload */}
                <div
                  onClick={() => handleReload(uniqueKey)}
                  style={{ width: 22, height: 22, display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: 4, cursor: 'pointer', color: 'var(--text-tertiary)', transition: 'all .1s' }}
                  onMouseEnter={e => { e.currentTarget.style.background = 'var(--bg-active)'; e.currentTarget.style.color = 'var(--text-primary)'; }}
                  onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = 'var(--text-tertiary)'; }}
                  title="Reload"
                >
                  <RefreshCw size={12} />
                </div>
                {/* Close */}
                <div
                  onClick={() => clearSlot(session.id, index)}
                  style={{ width: 22, height: 22, display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: 4, cursor: 'pointer', color: 'var(--text-tertiary)', transition: 'all .1s' }}
                  onMouseEnter={e => { e.currentTarget.style.background = 'rgba(251,113,133,0.1)'; e.currentTarget.style.color = 'var(--danger)'; }}
                  onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = 'var(--text-tertiary)'; }}
                  title="Remove Slot"
                >
                  <X size={12} />
                </div>
              </div>
            </div>
          )}

          {/* SCREEN (edge-to-edge height) */}
          <div style={{ flex: 1, position: 'relative', overflow: 'hidden', background: 'var(--bg-app)' }}>
            {isAgentOn && (
              <div style={{ position: 'absolute', left: 0, right: 0, height: 2, background: 'linear-gradient(90deg,transparent,rgba(170,181,196,0.38),transparent)', animation: 'scanDown 2s linear infinite', zIndex: 2, pointerEvents: 'none' }} />
            )}

            <webview
              key={effectiveUrl}
              ref={el => {
                webviewRefs.current[uniqueKey] = el;
                if (el) el.dataset.smmMobileMode = isDesktop ? '0' : '1';
                if (el && !el.dataset.mutedInit) {
                  el.addEventListener('dom-ready', () => {
                    try {
                      el.setAudioMuted(true);
                      setMutedStates(prev => ({ ...prev, [uniqueKey]: true }));
                      const isPhoneMode = el.dataset.smmMobileMode === '1';
                      const scrollbarCss = isPhoneMode
                        ? `::-webkit-scrollbar{width:0 !important;height:0 !important;display:none !important} html,body{scrollbar-width:none !important;-ms-overflow-style:none !important}`
                        : `::-webkit-scrollbar{width:4px;height:4px}::-webkit-scrollbar-track{background:transparent}::-webkit-scrollbar-thumb{background:rgba(255,255,255,0.07);border-radius:99px}::-webkit-scrollbar-thumb:hover{background:rgba(255,255,255,0.35)}::-webkit-scrollbar-corner{background:transparent}`;
                      el.insertCSS(scrollbarCss);
                      if (isAgentOn) injectAiScript(el, true);
                      // Phone mode: switch UA + touch so the site serves its true
                      // mobile layout. Device metrics are intentionally not touched
                      // so Ctrl + wheel zoom keeps working. Read the current mode
                      // from the dataset so it stays correct after a reload.
                      const wcId = typeof el.getWebContentsId === 'function' ? el.getWebContentsId() : null;
                      if (wcId && window.electronAPI?.setMobileEmulation) {
                        window.electronAPI.setMobileEmulation({
                          webContentsId: wcId,
                          enabled: el.dataset.smmMobileMode === '1',
                        });
                      }
                    } catch (e) { }
                  });
                  el.addEventListener('new-window', (e) => {
                    const { url } = e;
                    if (url && !url.includes('play.google.com') && !url.startsWith('intent://')) {
                      el.loadURL(url);
                    }
                  });
                  el.dataset.mutedInit = 'true';
                }
              }}
              src={effectiveUrl}
              partition={`persist:${brandId}`}
              style={{ width: '100%', height: '100%', background: 'white' }}
              useragent={isDesktop ? undefined : mobileUA}
              allowpopups="true"
              plugins="true"
            />

            {isAgentOn && (
              <div style={{ position: 'absolute', top: 8, right: 8, zIndex: 3, display: 'flex', alignItems: 'center', gap: 4, background: 'rgba(9,9,11,.85)', padding: '3px 7px', borderRadius: 99, fontSize: 8, fontFamily: "'Geist Mono',monospace", color: 'var(--brand-hover)', border: '1px solid rgba(129,140,248,.2)' }}>
                <div style={{ width: 5, height: 5, borderRadius: '50%', background: 'var(--brand-primary)', animation: 'pulse 1s infinite' }} />
                BOT ACTIVE
              </div>
            )}
          </div>

          {/* ANDROID NAV BAR */}
          <div style={{ height: 40, background: 'var(--bg-app)', borderTop: '1px solid var(--border-subtle)', display: 'flex', alignItems: 'center', justifyContent: 'space-around', padding: '0 16px', flexShrink: 0 }}>
            <div onClick={() => handleGoBack(uniqueKey)} style={{ padding: 6, color: 'var(--text-tertiary)', cursor: 'pointer', transition: 'color .12s' }}
              onMouseEnter={e => e.currentTarget.style.color = 'var(--text-primary)'} onMouseLeave={e => e.currentTarget.style.color = 'var(--text-tertiary)'}>
              <ChevronLeft size={18} />
            </div>
            <div onClick={() => handleGoHome(uniqueKey, url)} style={{ padding: 6, color: 'var(--text-tertiary)', cursor: 'pointer', transition: 'color .12s' }}
              onMouseEnter={e => e.currentTarget.style.color = 'var(--text-primary)'} onMouseLeave={e => e.currentTarget.style.color = 'var(--text-tertiary)'}>
              <Home size={16} />
            </div>
            <div onClick={() => toggleDesktopMode(uniqueKey)} style={{ padding: 6, cursor: 'pointer', transition: 'color .12s', color: isDesktop ? 'var(--brand-primary)' : 'var(--text-tertiary)' }}
              onMouseEnter={e => { if (!isDesktop) e.currentTarget.style.color = 'var(--text-primary)'; }} onMouseLeave={e => { if (!isDesktop) e.currentTarget.style.color = 'var(--text-tertiary)'; }}
              title={isDesktop ? 'Mobile View' : 'Desktop View'}>
              {isDesktop ? <Monitor size={16} /> : <Smartphone size={16} />}
            </div>
          </div>

        </div>
      </div>
    );
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden', background: 'var(--bg-app)', color: 'var(--text-primary)', fontFamily: "'Outfit',sans-serif" }}>
      <style>{`
        .cc-scroll::-webkit-scrollbar{width:4px;height:4px}
        .cc-scroll::-webkit-scrollbar-track{background:transparent}
        .cc-scroll::-webkit-scrollbar-thumb{background:rgba(255,255,255,0.07);border-radius:99px}
        .cc-scroll::-webkit-scrollbar-thumb:hover{background:rgba(255,255,255,0.35)}
        @keyframes scanDown { 0%{top:-2px} 100%{top:100%} }
        @keyframes pulse { 0%,100%{opacity:1} 50%{opacity:.5} }
      `}</style>

      {/* HEADER — Enterprise */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '12px 18px', background: 'var(--bg-surface)', borderBottom: '1px solid var(--border-subtle)', flexShrink: 0, zIndex: 50 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
          <Activity size={14} style={{ color: 'var(--brand-hover)' }} />
          <span style={{ fontSize: 13, fontWeight: 600 }}>Command Center</span>
        </div>

        <div style={{ width: 1, height: 20, background: 'var(--border-subtle)', margin: '0 4px' }} />

        {/* SESSION TABS */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 4, flex: 1, overflow: 'hidden' }} onDragOver={e => e.preventDefault()}>
          {sessions.map(session => (
            <div
              key={session.id}
              draggable={editingSessionId !== session.id}
              onDragStart={e => handleDragStart(e, session.id)}
              onDragOver={e => handleDragOver(e, session.id)}
              onDragEnd={handleDragEnd}
              onClick={() => setActiveSessionId(session.id)}
              onDoubleClick={e => startRename(e, session)}
              style={{
                padding: '5px 12px', borderRadius: 5, fontSize: 11, fontWeight: 600,
                cursor: 'pointer', fontFamily: "'Geist Mono',monospace", letterSpacing: '.03em',
                transition: 'all .12s', border: '1px solid transparent', whiteSpace: 'nowrap', userSelect: 'none',
                display: 'flex', alignItems: 'center', gap: 6,
                background: activeSessionId === session.id ? 'var(--bg-elev-2)' : 'transparent',
                borderColor: activeSessionId === session.id ? 'var(--border-highlight)' : 'transparent',
                color: activeSessionId === session.id ? 'var(--text-primary)' : 'var(--text-tertiary)',
                opacity: draggedSessionId === session.id ? 0.5 : 1,
              }}
            >
              {editingSessionId === session.id ? (
                <div style={{ display: 'flex', alignItems: 'center' }}>
                  <input
                    type="text" value={editName}
                    onChange={e => setEditName(e.target.value)}
                    onKeyDown={e => e.key === 'Enter' && saveRename()}
                    autoFocus
                    style={{ background: 'var(--bg-app)', border: '1px solid var(--brand-primary)', color: '#fff', width: 96, padding: '2px 4px', outline: 'none', borderRadius: 3, fontSize: 11, fontFamily: "'Geist Mono',monospace" }}
                    onBlur={saveRename}
                    onClick={e => e.stopPropagation()}
                  />
                  <div onClick={saveRename} style={{ marginLeft: 4, color: 'var(--success)', cursor: 'pointer' }}><Check size={12} /></div>
                </div>
              ) : (
                <>
                  {session.name}
                  <div onClick={e => startRename(e, session)} style={{ opacity: 0, cursor: 'pointer', color: 'var(--text-tertiary)', transition: 'opacity .1s' }}
                    onMouseEnter={e => { e.currentTarget.style.opacity = 1; e.currentTarget.style.color = 'var(--brand-primary)'; }}
                    onMouseLeave={e => { e.currentTarget.style.opacity = 0; e.currentTarget.style.color = 'var(--text-tertiary)'; }}
                    title="Rename"><Edit2 size={10} /></div>
                  {session.type === 'custom' && (
                    <div onClick={e => removeSession(e, session.id)} style={{ opacity: 0, cursor: 'pointer', color: 'var(--text-tertiary)', transition: 'opacity .1s' }}
                      onMouseEnter={e => { e.currentTarget.style.opacity = 1; e.currentTarget.style.color = 'var(--danger)'; }}
                      onMouseLeave={e => { e.currentTarget.style.opacity = 0; e.currentTarget.style.color = 'var(--text-tertiary)'; }}><X size={10} /></div>
                  )}
                </>
              )}
            </div>
          ))}
          <div onClick={addNewSession} style={{ padding: '5px 12px', borderRadius: 5, fontSize: 11, fontWeight: 600, cursor: 'pointer', fontFamily: "'Geist Mono',monospace", border: '1px solid var(--border-subtle)', color: 'var(--text-tertiary)', display: 'flex', alignItems: 'center', gap: 4, transition: 'all .12s', whiteSpace: 'nowrap' }}
            onMouseEnter={e => { e.currentTarget.style.color = 'var(--text-primary)'; e.currentTarget.style.borderColor = 'var(--border-focus)'; }}
            onMouseLeave={e => { e.currentTarget.style.color = 'var(--text-tertiary)'; e.currentTarget.style.borderColor = 'var(--border-subtle)'; }}>
            <Plus size={10} />New Group
          </div>
        </div>

        {/* Reload All */}
        <div
          onClick={handleReloadAll}
          style={{
            marginLeft: 'auto',
            width: 30,
            height: 28,
            borderRadius: 6,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: 'var(--bg-elev-2)',
            border: '1px solid var(--border-subtle)',
            color: 'var(--text-secondary)',
            cursor: 'pointer',
            transition: 'all .12s'
          }}
          onMouseEnter={e => {
            e.currentTarget.style.color = 'var(--text-primary)';
            e.currentTarget.style.borderColor = 'var(--border-focus)';
            e.currentTarget.style.background = 'var(--bg-surface-hover)';
          }}
          onMouseLeave={e => {
            e.currentTarget.style.color = 'var(--text-secondary)';
            e.currentTarget.style.borderColor = 'var(--border-subtle)';
            e.currentTarget.style.background = 'var(--bg-elev-2)';
          }}
          title="Reload All Slots"
        >
          <RefreshCw size={13} />
        </div>

        {/* GLOBAL AI TOGGLE */}
        <div onClick={() => toggleGlobalAiAgent()} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '5px 12px', borderRadius: 6, background: warmUpMode ? 'rgba(170,181,196,0.18)' : 'var(--bg-elev-2)', border: `1px solid ${warmUpMode ? 'rgba(170,181,196,0.24)' : 'var(--border-subtle)'}`, fontSize: 11, fontWeight: 600, cursor: 'pointer', transition: 'all .12s', color: warmUpMode ? 'var(--brand-hover)' : 'var(--text-secondary)' }}>
          <Activity size={13} style={{ color: warmUpMode ? 'var(--brand-hover)' : 'var(--text-tertiary)' }} />
          <span>Global AI</span>
          <div style={{ position: 'relative', width: 28, height: 14, borderRadius: 99, background: warmUpMode ? 'var(--brand-primary)' : 'var(--text-dim)', transition: 'background .3s' }}>
            <div style={{ position: 'absolute', top: 2, left: warmUpMode ? 16 : 2, width: 10, height: 10, borderRadius: '50%', background: 'var(--text-primary)', transition: 'left .3s' }} />
          </div>
        </div>
      </div>

      {/* CONTENT AREA — Grid */}
      <div style={{ flex: 1, width: '100%', position: 'relative', overflow: 'hidden', background: 'var(--bg-app)' }}>
        {sessions.map(session => (
          <div
            key={session.id}
            className="cc-scroll"
            style={{
              width: '100%', height: '100%', position: 'absolute', inset: 0,
              display: activeSessionId === session.id ? 'grid' : 'none',
              gridTemplateColumns: maximizedId ? '1fr' : 'repeat(4,1fr)',
              gap: 12, padding: 14, overflowY: 'auto',
              zIndex: activeSessionId === session.id ? 10 : 0,
            }}
          >
            {[0, 1, 2, 3].map(i => {
              const slots = customSlots[session.id] || [null, null, null, null];
              return renderSlot(session, slots[i], i);
            })}
          </div>
        ))}
      </div>
    </div>
  );
};

export default CommandCenter;


