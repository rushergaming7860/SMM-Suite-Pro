import React, { useState, useRef, useEffect, useCallback } from "react";
import { User, Layers, Bell, Palette, Link as LinkIcon, Key, Shield, Camera, Trash2, Check, X, Edit2, Globe, Lock, ShieldCheck, Cpu , FileText, RefreshCw, Moon } from "lucide-react";

const BrandRowComp = ({ brand, onUpdateName, onUpdateLogo, onUpdateProxy, onAutoAssignProxy }) => {
  const [editing, setEditing] = useState(false);
  const [tmpName, setTmpName] = useState(brand.name);
  const [tmpProxy, setTmpProxy] = useState(brand.proxy || '');
  const [isAutoAssigning, setIsAutoAssigning] = useState(false);
  const fileRef = useRef(null);

  const save = () => { 
    onUpdateName(brand.id, tmpName); 
    if (onUpdateProxy) onUpdateProxy(brand.id, tmpProxy);
    setEditing(false); 
  };
  const cancel = () => { 
    setTmpName(brand.name); 
    setTmpProxy(brand.proxy || '');
    setEditing(false); 
  };

  const handleLogo = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onloadend = () => onUpdateLogo(brand.id, reader.result);
    reader.readAsDataURL(file);
  };

  const platformDisplay = brand.platform || "Platform";
  const handleDisplay = brand.handle || `@${brand.name.toLowerCase().replace(/\s+/g, '')}`;

  const isActive = brand.active !== false;

  return (
    <div className={`flex flex-col gap-4 p-4 rounded-xl border transition-all duration-200 ${editing ? 'bg-[var(--bg-surface-hover)] border-white/20 shadow-md' : 'bg-[var(--bg-card)] border-[var(--border-subtle)] shadow-sm'}`}>
      
      <div className="flex items-center gap-4">
        {/* Logo */}
        <div
          className="w-12 h-12 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] flex flex-shrink-0 items-center justify-center relative overflow-hidden cursor-pointer group"
          onClick={() => fileRef.current?.click()}
        >
          {brand.logo ? (
            <img src={brand.logo} alt="" className="w-full h-full object-cover" />
          ) : (
            <span className="text-[var(--text-secondary)] font-bold text-lg">{brand.name.charAt(0)}</span>
          )}
          <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
            <Camera size={16} className="text-white" />
          </div>
          <input type="file" ref={fileRef} className="hidden" accept="image/*" onChange={handleLogo} />
        </div>

        {/* Info */}
        <div className="flex-1 min-w-0">
          <div className="text-[10px] font-bold tracking-widest uppercase text-[var(--text-tertiary)] mb-1">Workspace</div>
          {editing ? (
            <input
              className="w-full bg-[var(--bg-surface)] border border-white/20 rounded-md text-[var(--text-primary)] text-sm font-semibold outline-none py-1.5 px-3 focus:border-white/40 transition-all"
              value={tmpName}
              autoFocus
              placeholder="Brand Name"
              onChange={e => setTmpName(e.target.value)}
              onKeyDown={e => { if (e.key === "Enter") save(); if (e.key === "Escape") cancel(); }}
            />
          ) : (
            <div className="text-[var(--text-primary)] text-base font-semibold truncate">{brand.name}</div>
          )}
          <div className="flex items-center gap-2 mt-1">
            <span className="text-xs text-[var(--text-tertiary)]">{handleDisplay}</span>
            <span className="text-[10px] px-2 py-0.5 rounded-full font-medium bg-white/5 text-[var(--text-secondary)] border border-white/10">{platformDisplay}</span>
          </div>
        </div>

        {/* Status */}
        <div className="flex flex-col items-center gap-1.5 px-4">
          <div className={`w-2 h-2 rounded-full ${isActive ? 'bg-emerald-400' : 'bg-slate-600'}`} />
          <span className={`text-[9px] font-bold tracking-wider ${isActive ? 'text-emerald-400' : 'text-[var(--text-tertiary)]'}`}>{isActive ? 'LIVE' : 'IDLE'}</span>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-2 ml-auto">
          {editing ? (
            <>
              <button className="w-8 h-8 flex items-center justify-center rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border border-emerald-500/20 transition-all" onClick={save}>
                <Check size={14} />
              </button>
              <button className="w-8 h-8 flex items-center justify-center rounded-lg bg-white/5 hover:bg-white/10 text-white border border-white/10 transition-all" onClick={cancel}>
                <X size={14} />
              </button>
              {brand.logo && (
                <button className="w-8 h-8 flex items-center justify-center rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/20 transition-all" onClick={() => onUpdateLogo(brand.id, null)}>
                  <Trash2 size={14} />
                </button>
              )}
            </>
          ) : (
            <button className="w-8 h-8 flex items-center justify-center rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-white transition-all" onClick={() => { setTmpName(brand.name); setTmpProxy(brand.proxy || ''); setEditing(true); }}>
              <Edit2 size={14} />
            </button>
          )}
        </div>
      </div>

      {/* Embedded Proxy Manager UI */}
      {(editing || brand.proxy) && (
        <div className="mt-2 pt-4 border-t border-[var(--border-subtle)] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-[var(--bg-surface)]/50 rounded-lg p-3">
          <div className="flex-1 w-full">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)] mb-1">
              <Globe size={12} className="text-[var(--text-secondary)]"/> Network Proxy
            </div>
            <div className="text-[10px] text-[var(--text-tertiary)] mb-2">Isolate traffic to prevent IP bans.</div>
            <div className="flex gap-2">
              <input 
                type="text" 
                placeholder="e.g. http://123.45.67.89:8080"
                className="flex-1 bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-lg px-3 py-1.5 text-xs text-[var(--text-primary)] placeholder-[var(--text-tertiary)] focus:outline-none focus:border-white/30 transition-all"
                value={editing ? tmpProxy : (brand.proxy || '')}
                readOnly={!editing}
                onChange={e => setTmpProxy(e.target.value)}
              />
              {editing ? (
                 <button 
                    className={`px-3 py-1.5 flex flex-shrink-0 items-center gap-1.5 bg-white/5 border border-white/10 text-white text-xs font-medium rounded-lg transition-all ${isAutoAssigning ? 'opacity-50 cursor-not-allowed' : 'hover:bg-white/10'}`}
                    onClick={async () => {
                      if (!onAutoAssignProxy) return;
                      setIsAutoAssigning(true);
                      const res = await onAutoAssignProxy(brand.id);
                      setIsAutoAssigning(false);
                      if (res && res.success && res.proxy) {
                         setTmpProxy(res.proxy);
                      } else {
                         alert(res?.error || "Failed to find proxy");
                      }
                    }}
                    disabled={isAutoAssigning}
                  >
                    {isAutoAssigning ? <div className="w-3 h-3 border-2 border-t-transparent border-white rounded-full animate-spin" /> : <Cpu size={12} />}
                    {isAutoAssigning ? 'Scanning...' : 'Auto-Assign'}
                  </button>
              ) : (
                <button 
                  className="px-3 py-1.5 bg-white/5 border border-white/10 text-white text-xs font-medium rounded-lg hover:bg-white/10 transition-all"
                  onClick={() => { setTmpName(brand.name); setTmpProxy(brand.proxy || ''); setEditing(true); }}
                >
                  Change
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};









const NotesSettingsSection = () => {
  const DEFAULT_SHORTCUTS = { playPause: 'Shift+Space', forward: 'Shift+o', rewind: 'Shift+i' };
  
  const [shortcuts, setShortcuts] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('smm_media_shortcuts'));
      if (saved) {
        // Clean corrupted saves from previous bugs
        if (saved.playPause === 'Shift+ ' || saved.playPause?.includes('Unidentified')) saved.playPause = 'Shift+Space';
        if (saved.forward === 'Shift+Space' || saved.forward?.includes('Unidentified')) saved.forward = 'Shift+o';
        if (saved.rewind === 'Shift+Space' || saved.rewind?.includes('Unidentified')) saved.rewind = 'Shift+i';
        return saved;
      }
      return DEFAULT_SHORTCUTS;
    } catch (e) {
      return DEFAULT_SHORTCUTS;
    }
  });

  const [recording, setRecording] = useState(null);

  const saveShortcuts = (newShortcuts) => {
    setShortcuts(newShortcuts);
    localStorage.setItem('smm_media_shortcuts', JSON.stringify(newShortcuts));
  };

  useEffect(() => {
    const handleGlobalKeyDown = (e) => {
      if (!recording) return;
      
      e.preventDefault();
      e.stopPropagation();
      
      if (e.key === 'Escape') {
        setRecording(null);
        return;
      }
      
      // Ignore phantom events (like accessibility focus shifts)
      if (e.keyCode === 229 || e.key === 'Unidentified' && !e.code) return;
      if (!e.key) return;
      
      const [action, part] = recording.split('-');
      let currentCombo = shortcuts[action] || 'Shift+Space';
      let parts = currentCombo.split('+');
      let mod = parts.length > 1 ? parts[0] : 'Shift';
      let key = parts.length > 1 ? parts[1] : parts[0];
      
      let newKey = e.key === ' ' ? 'Space' : e.key;
      if (newKey === 'Unidentified') {
          newKey = e.code.replace('Key', '').replace('Digit', '');
      }
      if (newKey === 'Control') newKey = 'Ctrl';
      
      if (part === 'modifier') {
          // Only allow modifier keys
          if (['Shift', 'Ctrl', 'Control', 'Alt', 'Meta'].includes(e.key) || ['Shift', 'Ctrl', 'Alt', 'Meta'].includes(newKey)) {
              saveShortcuts({ ...shortcuts, [action]: `${newKey}+${key}` });
              setRecording(null);
          }
      } else {
          // Prevent modifier keys in the key slot
          if (!['Shift', 'Control', 'Alt', 'Meta', 'CapsLock', 'Tab'].includes(e.key)) {
              if (newKey.length === 1 && /[a-zA-Z]/.test(newKey)) {
                  newKey = newKey.toLowerCase();
              }
              saveShortcuts({ ...shortcuts, [action]: `${mod}+${newKey}` });
              setRecording(null);
          }
      }
    };

    if (recording) {
      window.addEventListener('keydown', handleGlobalKeyDown, true);
      return () => window.removeEventListener('keydown', handleGlobalKeyDown, true);
    }
  }, [recording, shortcuts]);

  return (
    <div className="animate-fade-in space-y-6">
      <div className="bg-[var(--bg-card)] rounded-xl border border-[var(--border-subtle)] overflow-hidden">
        <div className="border-b border-[var(--border-subtle)] px-6 py-4 flex items-center justify-between bg-white/[0.02]">
          <div className="flex items-center gap-2 text-[var(--text-primary)] font-semibold text-sm">
            <FileText size={16} className="text-[var(--text-secondary)]"/>
            Media Control Shortcuts
          </div>
        </div>

        <div className="p-6 space-y-4">
          <p className="text-xs text-[var(--text-secondary)] mb-4">Click a box to select it, then press the key you want to map. Press ESC to cancel.</p>
          
          {[ 
            { id: 'playPause', label: 'Play / Pause Video' },
            { id: 'forward', label: 'Fast Forward (10s)' },
            { id: 'rewind', label: 'Rewind (10s)' }
          ].map(item => {
            const currentCombo = shortcuts[item.id] || 'Shift+Space';
            const parts = currentCombo.split('+');
            const mod = parts.length > 1 ? parts[0] : 'Shift';
            const key = parts.length > 1 ? parts[1] : parts[0];

            return (
              <div key={item.id} className="flex items-center justify-between p-3 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
                <span className="text-sm font-medium text-[var(--text-primary)]">{item.label}</span>
                <div className="flex items-center gap-2">
                  <button 
                    onClick={() => setRecording(`${item.id}-modifier`)}
                    className={`w-[90px] px-3 py-1.5 rounded-md text-xs font-mono font-bold text-center transition-all 
                      ${recording === `${item.id}-modifier` 
                        ? 'bg-emerald-500/20 border border-emerald-500/50 text-emerald-400 animate-pulse' 
                        : 'bg-white/5 border border-white/10 text-white hover:bg-white/10'}`}
                  >
                    {recording === `${item.id}-modifier` ? 'Press Mod...' : mod}
                  </button>
                  
                  <span className="text-white/40 font-bold text-sm">+</span>
                  
                  <button 
                    onClick={() => setRecording(`${item.id}-key`)}
                    className={`w-[90px] px-3 py-1.5 rounded-md text-xs font-mono font-bold text-center transition-all 
                      ${recording === `${item.id}-key` 
                        ? 'bg-emerald-500/20 border border-emerald-500/50 text-emerald-400 animate-pulse' 
                        : 'bg-white/5 border border-white/10 text-white hover:bg-white/10'}`}
                  >
                    {recording === `${item.id}-key` ? 'Press Key...' : key}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

const ProfileSection = ({ profile = {}, onUpdate }) => {
  const [editing, setEditing] = useState(false);
  const safeProfile = { name: "Admin", email: "admin@example.com", ...profile };
  const [tmpName, setTmpName] = useState(safeProfile.name);
  const [tmpEmail, setTmpEmail] = useState(safeProfile.email);
  const fileRef = useRef(null);

  const save = () => { onUpdate({ ...safeProfile, name: tmpName, email: tmpEmail }); setEditing(false); };
  const cancel = () => { setTmpName(safeProfile.name); setTmpEmail(safeProfile.email); setEditing(false); };

  const handleAvatar = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onloadend = () => onUpdate({ ...safeProfile, avatar: reader.result });
    reader.readAsDataURL(file);
  };

  return (
    <div className="animate-fade-in space-y-6">
      <div className="bg-[var(--bg-card)] rounded-xl border border-[var(--border-subtle)] overflow-hidden">
        <div className="border-b border-[var(--border-subtle)] px-6 py-4 flex items-center justify-between bg-white/[0.02]">
          <div className="flex items-center gap-2 text-[var(--text-primary)] font-semibold text-sm">
            <User size={16} className="text-[var(--text-secondary)]"/>
            Owner Identity
          </div>
          {!editing ? (
            <button className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-white bg-white/5 hover:bg-white/10 border border-white/10 transition-all" onClick={() => { setEditing(true); setTmpName(safeProfile.name); setTmpEmail(safeProfile.email); }}>
              <Edit2 size={12} /> Edit Profile
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <button className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 hover:bg-emerald-500/20 transition-colors" onClick={save}>
                <Check size={12} /> Save
              </button>
              <button className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-white bg-white/5 hover:bg-white/10 border border-white/10 transition-colors" onClick={cancel}>
                <X size={12} /> Cancel
              </button>
            </div>
          )}
        </div>

        <div className="p-6">
          <div className="flex items-start gap-8">
            {/* Avatar */}
            <div className="relative flex-shrink-0 cursor-pointer group" onClick={() => fileRef.current?.click()}>
              <input type="file" ref={fileRef} className="hidden" accept="image/*" onChange={handleAvatar} />
              <div className="w-20 h-20 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] flex items-center justify-center overflow-hidden transition-all group-hover:border-white/30">
                {safeProfile.avatar ? (
                  <img src={safeProfile.avatar} alt="" className="w-full h-full object-cover" />
                ) : (
                  <span className="text-3xl font-medium text-[var(--text-secondary)]">{(safeProfile.name || "U").charAt(0)}</span>
                )}
              </div>
              <div className="absolute inset-0 bg-black/60 rounded-lg flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                <Camera size={20} className="text-white" />
              </div>
            </div>

            {/* Inputs */}
            <div className="flex-1 max-w-md space-y-4">
              <div>
                <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">Display Name</label>
                {editing ? (
                  <input className="w-full bg-[var(--bg-surface)] border border-white/20 rounded-lg py-2 px-3 text-[var(--text-primary)] text-sm outline-none focus:border-white/40 transition-all"
                    value={tmpName} autoFocus
                    onChange={e => setTmpName(e.target.value)}
                    onKeyDown={e => { if (e.key === "Enter") save(); if (e.key === "Escape") cancel(); }}
                  />
                ) : (
                  <div className="text-[var(--text-primary)] text-lg font-semibold">{safeProfile.name}</div>
                )}
              </div>
              <div>
                <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">Email Address</label>
                {editing ? (
                  <input className="w-full bg-[var(--bg-surface)] border border-white/20 rounded-lg py-2 px-3 text-[var(--text-primary)] text-sm outline-none focus:border-white/40 transition-all"
                    value={tmpEmail}
                    onChange={e => setTmpEmail(e.target.value)}
                  />
                ) : (
                  <div className="flex items-center gap-2">
                    <span className="text-sm text-[var(--text-primary)]">{safeProfile.email}</span>
                    <span className="px-2 py-0.5 rounded text-[10px] font-medium bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">VERIFIED</span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="bg-[var(--bg-card)] rounded-xl border border-[var(--border-subtle)] overflow-hidden">
        <div className="border-b border-[var(--border-subtle)] px-6 py-4 bg-white/[0.02]">
          <div className="flex items-center gap-2 text-[var(--text-primary)] font-semibold text-sm">
            <ShieldCheck size={16} className="text-[var(--text-secondary)]" />
            License & Plan
          </div>
        </div>
        <div className="p-6 grid grid-cols-1 md:grid-cols-3 gap-6">
          <div>
            <div className="text-xs text-[var(--text-tertiary)] mb-1">Plan Type</div>
            <div className="text-sm font-medium text-[var(--text-primary)]">Enterprise v2</div>
          </div>
          <div>
            <div className="text-xs text-[var(--text-tertiary)] mb-1">Member Since</div>
            <div className="text-sm font-medium text-[var(--text-primary)]">Jan 2024</div>
          </div>
          <div>
            <div className="text-xs text-[var(--text-tertiary)] mb-1">Account ID</div>
            <div className="text-xs font-mono text-[var(--text-secondary)]">usr_k9x2mq7p</div>
          </div>
        </div>
      </div>
    </div>
  );
};


const BrandsSection = ({ brands = [], onUpdateName, onUpdateLogo, onUpdateProxy, onAutoAssignProxy }) => (
  <div className="animate-fade-in space-y-6">
    <div className="bg-[var(--bg-card)] rounded-xl border border-[var(--border-subtle)] overflow-hidden">
      <div className="border-b border-[var(--border-subtle)] px-6 py-4 flex items-center justify-between bg-white/[0.02]">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 text-[var(--text-primary)] font-semibold text-sm">
            <Layers size={16} className="text-[var(--text-secondary)]"/>
            Configured Workspaces
          </div>
          <span className="px-2 py-0.5 rounded text-[10px] font-medium bg-white/10 text-[var(--text-secondary)] border border-white/10">{brands.length} Active</span>
        </div>
        <button className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium text-white bg-white/5 hover:bg-white/10 border border-white/10 transition-colors">
          <Layers size={14} /> New Workspace
        </button>
      </div>
      <div className="p-6 grid gap-4 grid-cols-1">
        {brands.map((b) => (
          <BrandRowComp
            key={b.id}
            brand={b}
            onUpdateName={onUpdateName}
            onUpdateLogo={onUpdateLogo}
            onUpdateProxy={onUpdateProxy}
            onAutoAssignProxy={onAutoAssignProxy}
          />
        ))}
        {brands.length === 0 && (
          <div className="text-[var(--text-secondary)] text-sm p-8 text-center bg-[var(--bg-surface)] rounded-xl border border-[var(--border-subtle)] border-dashed">
            No workspaces configured yet.
          </div>
        )}
      </div>
    </div>
  </div>
);

const ToggleRow = ({ label, description, checked, onChange, disabled = false }) => (
  <label className={`flex items-start justify-between gap-4 py-3 ${disabled ? 'opacity-50' : 'cursor-pointer'}`}>
    <span>
      <span className="block text-sm font-medium text-[var(--text-primary)]">{label}</span>
      {description && <span className="block text-[11px] mt-0.5 text-[var(--text-tertiary)]">{description}</span>}
    </span>
    <input type="checkbox" className="mt-1 w-4 h-4 accent-emerald-400" checked={!!checked} disabled={disabled} onChange={e => onChange(e.target.checked)} />
  </label>
);

const SecuritySection = () => {
  const [settings, setSettings] = useState(null);
  const [permissions, setPermissions] = useState([]);
  const [update, setUpdate] = useState({ status: 'idle' });
  const [checking, setChecking] = useState(false);

  const load = useCallback(async () => {
    const api = window.electronAPI;
    if (!api?.getPrivacySettings) return;
    try {
      const [s, p] = await Promise.all([api.getPrivacySettings(), api.getSitePermissions?.() || []]);
      setSettings(s);
      setPermissions(Array.isArray(p) ? p : []);
    } catch (_) { }
  }, []);

  useEffect(() => {
    load();
    const api = window.electronAPI;
    const offSettings = api?.onPrivacySettingsChange?.(s => setSettings(s));
    const offUpdate = api?.onUpdateStatus?.(s => setUpdate(s || { status: 'idle' }));
    return () => { if (typeof offSettings === 'function') offSettings(); if (typeof offUpdate === 'function') offUpdate(); };
  }, [load]);

  const patch = async (next) => {
    setSettings(prev => ({ ...(prev || {}), ...next }));
    try {
      const res = await window.electronAPI?.setPrivacySettings?.(next);
      if (res?.settings) setSettings(res.settings);
    } catch (_) { }
  };

  const setPermission = async (item, allowed) => {
    try {
      await window.electronAPI?.setSitePermission?.({ origin: item.origin, permission: item.permission, allowed });
      setPermissions(prev => prev.filter(p => !(p.origin === item.origin && p.permission === item.permission)));
    } catch (_) { }
  };

  const checkUpdates = async () => {
    setChecking(true);
    try {
      const res = await window.electronAPI?.checkForUpdates?.();
      if (res) setUpdate(res);
    } catch (_) { }
    setChecking(false);
  };

  const statusText = {
    idle: 'Not checked yet',
    'dev-mode': 'Dev build — updates work in the installed app',
    checking: 'Checking for updates…',
    available: `Update available${update.version ? ' — v' + update.version : ''}`,
    'up-to-date': `You are up to date${update.version ? ' — v' + update.version : ''}`,
    downloading: `Downloading update… ${update.percent || 0}%`,
    downloaded: `Update ready${update.version ? ' — v' + update.version : ''}`,
    error: `Update check failed: ${update.error || 'unknown error'}`
  }[update.status] || String(update.status);

  return (
    <div className="animate-fade-in space-y-6">
      <div className="bg-[var(--bg-card)] rounded-xl border border-[var(--border-subtle)] overflow-hidden">
        <div className="border-b border-[var(--border-subtle)] px-6 py-4 bg-white/[0.02] flex items-center gap-2 text-[var(--text-primary)] font-semibold text-sm">
          <ShieldCheck size={16} className="text-[var(--text-secondary)]" /> Shields & Privacy
        </div>
        <div className="px-6 py-2 divide-y divide-[var(--border-subtle)]">
          <ToggleRow label="Shields enabled" description="Block trackers and upgrade HTTP links before pages load." checked={settings?.shields?.enabled !== false} onChange={v => patch({ shields: { enabled: v } })} />
          <ToggleRow label="Block trackers" description="Network-level blocking of common ad/analytics hosts." checked={settings?.shields?.blockTrackers !== false} disabled={settings?.shields?.enabled === false} onChange={v => patch({ shields: { blockTrackers: v } })} />
          <ToggleRow label="HTTPS-First" description="Try HTTPS on every HTTP navigation; fall back if unavailable." checked={settings?.httpsFirst?.enabled !== false} onChange={v => patch({ httpsFirst: { enabled: v } })} />
        </div>
      </div>

      <div className="bg-[var(--bg-card)] rounded-xl border border-[var(--border-subtle)] overflow-hidden">
        <div className="border-b border-[var(--border-subtle)] px-6 py-4 bg-white/[0.02] flex items-center gap-2 text-[var(--text-primary)] font-semibold text-sm">
          <Moon size={16} className="text-[var(--text-secondary)]" /> Memory Saver
        </div>
        <div className="px-6 py-2 divide-y divide-[var(--border-subtle)]">
          <ToggleRow label="Automatic tab sleep & discard" description="Idle tabs sleep, then free their memory. Playing and pinned tabs stay live." checked={settings?.memorySaver?.enabled !== false} onChange={v => patch({ memorySaver: { enabled: v } })} />
          <div className="py-3 flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-sm font-medium text-[var(--text-primary)]">Sleep after</div>
              <div className="text-[11px] text-[var(--text-tertiary)]">Throttle timers on tabs unused for this long</div>
            </div>
            <select className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-lg text-xs text-[var(--text-primary)] px-3 py-1.5 outline-none" value={Math.round((settings?.memorySaver?.sleepAfterMs || 600000) / 60000)} onChange={e => patch({ memorySaver: { sleepAfterMs: Number(e.target.value) * 60000 } })}>
              {[2, 5, 10, 20, 30].map(m => <option key={m} value={m}>{m} minutes</option>)}
            </select>
          </div>
          <div className="py-3 flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-sm font-medium text-[var(--text-primary)]">Free memory after</div>
              <div className="text-[11px] text-[var(--text-tertiary)]">Unload page; it reloads when you click the tab</div>
            </div>
            <select className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-lg text-xs text-[var(--text-primary)] px-3 py-1.5 outline-none" value={Math.round((settings?.memorySaver?.discardAfterMs || 1800000) / 60000)} onChange={e => patch({ memorySaver: { discardAfterMs: Number(e.target.value) * 60000 } })}>
              {[10, 20, 30, 60, 120].map(m => <option key={m} value={m}>{m} minutes</option>)}
            </select>
          </div>
        </div>
      </div>

      <div className="bg-[var(--bg-card)] rounded-xl border border-[var(--border-subtle)] overflow-hidden">
        <div className="border-b border-[var(--border-subtle)] px-6 py-4 bg-white/[0.02] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-[var(--text-primary)] font-semibold text-sm"><RefreshCw size={16} className="text-[var(--text-secondary)]" /> Updates</div>
          <button onClick={checkUpdates} disabled={checking} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-white bg-white/5 hover:bg-white/10 border border-white/10 transition-colors disabled:opacity-50">
            <RefreshCw size={12} className={checking ? 'animate-spin' : ''} /> {checking ? 'Checking…' : 'Check now'}
          </button>
        </div>
        <div className="px-6 py-2 divide-y divide-[var(--border-subtle)]">
          <ToggleRow label="Auto-update" description="Download updates in the background and install on restart." checked={settings?.autoUpdate?.enabled !== false} onChange={v => patch({ autoUpdate: { enabled: v } })} />
          <div className="py-3 flex items-center justify-between gap-3">
            <div>
              <div className="text-sm font-medium text-[var(--text-primary)]">{statusText}</div>
              {update.status === 'downloading' && <div className="mt-2 h-1 w-48 bg-white/10 rounded-full overflow-hidden"><div className="h-full bg-emerald-400" style={{ width: `${update.percent || 0}%` }} /></div>}
            </div>
            {update.status === 'downloaded' && <button onClick={() => window.electronAPI?.quitAndInstall?.()} className="px-3 py-1.5 rounded-lg text-xs font-medium text-white bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/30 transition-colors">Install & Restart</button>}
          </div>
        </div>
      </div>

      <div className="bg-[var(--bg-card)] rounded-xl border border-[var(--border-subtle)] overflow-hidden">
        <div className="border-b border-[var(--border-subtle)] px-6 py-4 bg-white/[0.02] flex items-center gap-2 text-[var(--text-primary)] font-semibold text-sm">
          <Lock size={16} className="text-[var(--text-secondary)]" /> Site Permissions
        </div>
        <div className="p-6">
          {permissions.length === 0 ? (
            <p className="text-sm text-[var(--text-tertiary)] text-center py-6">No saved site decisions yet. Requests appear inside the tab and can be remembered here.</p>
          ) : (
            <div className="space-y-2">
              {permissions.map((p, i) => (
                <div key={`${p.origin}-${p.permission}-${i}`} className="flex flex-wrap items-center gap-3 p-3 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-medium text-[var(--text-primary)] truncate" title={p.origin}>{p.origin}</div>
                    <div className="text-[10px] text-[var(--text-tertiary)]">{p.permission} · {p.allowed ? 'Allowed' : 'Blocked'}</div>
                  </div>
                  <button onClick={() => setPermission(p, true)} className={`px-2.5 py-1 rounded-md text-[11px] border transition-colors ${p.allowed ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30' : 'bg-white/5 text-[var(--text-secondary)] border-white/10 hover:bg-white/10'}`}>Allow</button>
                  <button onClick={() => setPermission(p, false)} className={`px-2.5 py-1 rounded-md text-[11px] border transition-colors ${!p.allowed ? 'bg-red-500/15 text-red-400 border-red-500/30' : 'bg-white/5 text-[var(--text-secondary)] border-white/10 hover:bg-white/10'}`}>Block</button>
                  <button onClick={() => setPermission(p, null)} title="Forget decision" className="w-7 h-7 flex items-center justify-center rounded-md bg-white/5 hover:bg-white/10 text-[var(--text-tertiary)] hover:text-white border border-white/10 transition-colors"><Trash2 size={12} /></button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

const PerformanceSection = () => {
  const [perfMode, setPerfMode] = useState(() => {
    try { return localStorage.getItem('smm_perf_mode') === 'balanced' ? 'balanced' : 'turbo'; } catch (_) { return 'turbo'; }
  });
  const [hardwareAcceleration, setHardwareAcceleration] = useState(true);
  const [needsRestart, setNeedsRestart] = useState(false);

  useEffect(() => {
    const sync = () => {
      try { setPerfMode(localStorage.getItem('smm_perf_mode') === 'balanced' ? 'balanced' : 'turbo'); } catch (_) { }
    };
    const onStorage = (e) => { if (!e || e.key === 'smm_perf_mode') sync(); };
    window.addEventListener('storage', onStorage);
    window.addEventListener('smm-perf-mode-changed', sync);
    return () => {
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('smm-perf-mode-changed', sync);
    };
  }, []);

  useEffect(() => {
    window.electronAPI?.getPerformanceConfig?.().then(cfg => {
      if (cfg && typeof cfg.hardwareAcceleration === 'boolean') setHardwareAcceleration(cfg.hardwareAcceleration);
    }).catch(() => { });
  }, []);

  const changePerfMode = (nextMode) => {
    const mode = nextMode === 'balanced' ? 'balanced' : 'turbo';
    setPerfMode(mode);
    try {
      localStorage.setItem('smm_perf_mode', mode);
      window.dispatchEvent(new Event('smm-perf-mode-changed'));
    } catch (_) { }
  };

  const changeHardwareAcceleration = async (enabled) => {
    const next = !!enabled;
    setHardwareAcceleration(next);
    try {
      const result = await window.electronAPI?.setPerformanceConfig?.({ hardwareAcceleration: next });
      setNeedsRestart(Boolean(result?.success && result?.needsRestart));
    } catch (_) { }
  };

  return (
    <div className="animate-fade-in space-y-6">
      <div className="bg-[var(--bg-card)] rounded-xl border border-[var(--border-subtle)] overflow-hidden">
        <div className="border-b border-[var(--border-subtle)] px-6 py-4 bg-white/[0.02] flex items-center gap-2 text-[var(--text-primary)] font-semibold text-sm">
          <Cpu size={16} className="text-[var(--text-secondary)]" /> Performance
        </div>
        <div className="px-6 py-2 divide-y divide-[var(--border-subtle)]">
          <div className="py-3 flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-sm font-medium text-[var(--text-primary)]">Performance mode</div>
              <div className="text-[11px] text-[var(--text-tertiary)]">Turbo hidden tabs jaldi sleep karta hai; Balanced zyada tabs warm rakhta hai.</div>
            </div>
            <select className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-lg text-xs text-[var(--text-primary)] px-3 py-1.5 outline-none" value={perfMode} onChange={e => changePerfMode(e.target.value)}>
              <option value="turbo">Turbo (Fastest)</option>
              <option value="balanced">Balanced (Stable)</option>
            </select>
          </div>

          <ToggleRow
            label="GPU Acceleration"
            description="Faster UI rendering. Agar webviews gray/blank aayein to ise off karke restart karein."
            checked={hardwareAcceleration}
            onChange={changeHardwareAcceleration}
          />

          {needsRestart && (
            <div className="py-3 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-sm font-medium text-amber-300">Restart required</div>
                <div className="text-[11px] text-[var(--text-tertiary)]">GPU setting save ho gayi hai — apply karne ke liye app restart karein.</div>
              </div>
              <button onClick={() => window.electronAPI?.restartApp?.()} className="px-3 py-1.5 rounded-lg text-xs font-medium text-white bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/30 transition-colors">
                Restart now
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="bg-[var(--bg-card)] rounded-xl border border-[var(--border-subtle)] p-4 text-[11px] leading-relaxed text-[var(--text-tertiary)]">
        Memory Saver aur privacy controls <span className="text-[var(--text-secondary)]">Security</span> tab me hain. GPU off karne ke baad agar tabs phir bhi blank dikhein, app ko poora band karke dobara kholein.
      </div>
    </div>
  );
};

const PlaceholderSection = ({ icon: Icon, text }) => (
  <div className="animate-fade-in p-8 text-center text-[var(--text-tertiary)] bg-[var(--bg-card)] rounded-xl border border-[var(--border-subtle)]">
    <Icon size={24} className="mx-auto mb-3 opacity-50" />
    <p className="text-sm font-medium">{text}</p>
  </div>
);

export default function Settings({ userProfile, brands, onUpdateProfile, onUpdateBrandName, onUpdateBrandLogo, onUpdateBrandProxy, onAutoAssignProxy }) {
  const [activeTab, setActiveTab] = useState('owner');

  const TABS = [
    { id: 'owner', label: 'Owner Profile', icon: User },
    { id: 'brands', label: 'Brand Profiles', icon: Layers },
    { id: 'notifications', label: 'Notifications', icon: Bell },
    { id: 'appearance', label: 'Appearance', icon: Palette },
    { id: 'integrations', label: 'Integrations', icon: LinkIcon },
    { id: 'api', label: 'API Keys', icon: Key },
    { id: 'performance', label: 'Performance', icon: Cpu },
    { id: 'security', label: 'Security', icon: Shield },
    { id: 'notes', label: 'Notes & Shortcuts', icon: FileText },
    ];

  return (
    <div className="max-w-[900px] mx-auto space-y-6 animate-fade-in pb-20 pt-6 px-6 w-full">
      {/* Header */}
      <div className="mb-8">
        <h2 className="text-2xl font-semibold text-[var(--text-primary)] mb-1">Settings</h2>
        <p className="text-[var(--text-secondary)] text-sm">Manage your application preferences and workspace configurations.</p>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-1.5 pb-4 border-b border-[var(--border-subtle)]">
        {TABS.map(tab => {
          const isActive = activeTab === tab.id;
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors
                ${isActive
                  ? 'bg-white/10 text-white border border-white/10'
                  : 'bg-transparent text-[var(--text-secondary)] hover:bg-white/5 hover:text-[var(--text-primary)]'
                }`}
            >
              <Icon size={14} className={isActive ? "opacity-100" : "opacity-70"} />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Main Content Area */}
      <div className="pt-2 w-full">
        {activeTab === 'notes' && <NotesSettingsSection />}
          {activeTab === 'owner' && <ProfileSection profile={userProfile} onUpdate={onUpdateProfile} />}
        {activeTab === 'brands' && <BrandsSection brands={brands} onUpdateName={onUpdateBrandName} onUpdateLogo={onUpdateBrandLogo} onUpdateProxy={onUpdateBrandProxy} onAutoAssignProxy={onAutoAssignProxy} />}
        {activeTab === 'notifications' && <PlaceholderSection icon={Bell} text="Notification preferences synced with system." />}
        {activeTab === 'appearance' && <PlaceholderSection icon={Palette} text="Appearance settings managed globally." />}
        {activeTab === 'integrations' && <PlaceholderSection icon={LinkIcon} text="Integrations managed per workspace." />}
        {activeTab === 'api' && <PlaceholderSection icon={Key} text="API Keys isolated to sessions." />}
        {activeTab === 'performance' && <PerformanceSection />}
        {activeTab === 'security' && <SecuritySection />}
      </div>
    </div>
  );
}
