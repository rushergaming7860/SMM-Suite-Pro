import React, { useEffect, useMemo, useState } from 'react';

const I = ({ n, s = 14, c = 'currentColor', w = 1.7 }) => {
  const d = {
    download: <><path d="M12 3v13M7 11l5 5 5-5" /><path d="M5 21h14" /></>,
    folder: <><path d="M22 19a2 2 0 01-2 2H4a2 2 0 01-2-2V5a2 2 0 012-2h5l2 3h9a2 2 0 012 2z" /></>,
    play: <><circle cx="12" cy="12" r="10" /><polygon points="10 8 16 12 10 16 10 8" /></>,
    x: <><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></>,
    refresh: <><path d="M23 4v6h-6M1 20v-6h6M3.51 9a9 9 0 0114.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0020.49 15" /></>,
    copy: <><rect x="9" y="9" width="13" height="13" rx="2" /><path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1" /></>,
    history: <><path d="M12 8v5l3 2" /><path d="M3.05 11a9 9 0 1 1 .5 4" /><path d="M1 8v4h4" /></>,
    lock: <><rect x="3" y="11" width="18" height="10" rx="2" /><path d="M7 11V7a5 5 0 0110 0v4" /></>,
    settings: <><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 010 2.83 2 2 0 01-2.83 0l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-4 0v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83-2.83l.06-.06A1.65 1.65 0 004.68 15a1.65 1.65 0 00-1.51-1H3a2 2 0 010-4h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 012.83-2.83l.06.06A1.65 1.65 0 009 4.68a1.65 1.65 0 001-1.51V3a2 2 0 014 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 2.83l-.06.06A1.65 1.65 0 0019.4 9a1.65 1.65 0 001.51 1H21a2 2 0 010 4h-.09a1.65 1.65 0 00-1.51 1z" /></>,
    check: <><path d="M20 6L9 17l-5-5" /></>,
  };

  return (
    <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
      {d[n] || <circle cx="12" cy="12" r="10" />}
    </svg>
  );
};

const DL_CSS = `
.ent-shell {
  --e2:var(--bg-card);
  --e3:var(--bg-elev-2);
  --e4:var(--bg-surface-hover);
  --bd0:rgba(255,255,255,.06);
  --bd1:rgba(255,255,255,.12);
  --t1:var(--text-primary);
  --t2:var(--text-secondary);
  --t3:var(--text-tertiary);
  --ind:var(--brand-primary);
  --ok:var(--success);
  --bad:var(--danger);
  color:var(--t1);
  font-family:'Outfit',sans-serif;
}
.ent-shell * { box-sizing:border-box; }
.card{background:var(--e2);border:1px solid var(--bd0);border-radius:10px;overflow:hidden;}
.card-h{display:flex;align-items:center;justify-content:space-between;padding:10px 12px;border-bottom:1px solid var(--bd0);}
.card-t{font-size:12px;font-weight:700;display:flex;align-items:center;gap:7px;letter-spacing:.03em;}
.btn{border:1px solid var(--bd0);background:var(--e3);color:var(--t2);padding:6px 10px;border-radius:6px;font-size:11px;cursor:pointer;display:inline-flex;align-items:center;gap:6px;}
.btn:hover{border-color:var(--bd1);color:var(--t1);background:var(--e4);}
.btn-pri{background:var(--ind);color:#fff;border-color:transparent;}
.btn-pri:hover{filter:brightness(1.08);}
.btn-danger{background:rgba(251,113,133,.14);color:var(--danger);border-color:rgba(251,113,133,.45);}
.btn-danger:hover{background:rgba(251,113,133,.22);color:#fecdd3;border-color:rgba(251,113,133,.6);}
.tbl{width:100%;border-collapse:collapse;}
.tbl th{font-size:10px;color:var(--t3);text-transform:uppercase;letter-spacing:.12em;padding:8px 10px;border-bottom:1px solid var(--bd0);text-align:left;}
.tbl td{padding:8px 10px;border-bottom:1px solid var(--bd0);font-size:12px;vertical-align:middle;}
.input,.sel,.ta{width:100%;background:var(--e3);border:1px solid var(--bd0);color:var(--t1);border-radius:6px;padding:7px 9px;font-size:12px;}
.sel{padding-right:42px;appearance:none;-webkit-appearance:none;-moz-appearance:none;background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 20 20' fill='none' stroke='%23d4d4d8' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpolyline points='6 8 10 12 14 8'/%3E%3C/svg%3E");background-repeat:no-repeat;background-size:14px 14px;background-position:right 12px center;}
.sel::-ms-expand{display:none;}
.input:focus,.sel:focus,.ta:focus{outline:none;border-color:var(--bd1);}
.ta{min-height:58px;resize:vertical;}
.badge{font-size:10px;border-radius:999px;padding:2px 7px;display:inline-flex;align-items:center;gap:4px;}
.b-ok{background:rgba(52,211,153,.12);color:var(--ok);border:1px solid rgba(52,211,153,.3);}
.b-bad{background:rgba(251,113,133,.12);color:var(--bad);border:1px solid rgba(251,113,133,.3);}
.b-run{background:rgba(170,181,196,0.14);color:var(--brand-hover);border:1px solid rgba(170,181,196,0.26);}
.row{display:flex;align-items:center;gap:8px;}
.mono{font-family:'Geist Mono',monospace;}
.dim{color:var(--t3);}
.url{font-size:11px;color:var(--text-secondary);word-break:break-all;cursor:pointer;}
.url:hover{text-decoration:underline;}
.tabbar{display:flex;gap:8px;margin:0 0 12px 0;}
.tab{padding:8px 12px;border:1px solid var(--bd0);background:var(--e3);color:var(--t2);border-radius:8px;cursor:pointer;font-size:12px;font-weight:600;display:flex;align-items:center;gap:6px;}
.tab:hover{border-color:var(--bd1);color:var(--t1);}
.tab.active{background:rgba(170,181,196,0.15);border-color:rgba(170,181,196,0.34);color:var(--text-primary);}
.list{padding:8px;display:flex;flex-direction:column;gap:8px;max-height:560px;overflow:auto;}
.item{border:1px solid var(--bd0);background:var(--e3);border-radius:8px;padding:8px;display:flex;flex-direction:column;gap:6px;}
`;

const formatTime = (dateLike) => {
  try { return new Date(dateLike).toLocaleString(); } catch { return '-'; }
};

const Downloads = ({ onOpenHistoryUrlInProfile }) => {
  const [activeTab, setActiveTab] = useState('downloads');
  const [downloads, setDownloads] = useState([]);
  const [selected, setSelected] = useState([]);
  const [playingVideo, setPlayingVideo] = useState(null);
  const [brands, setBrands] = useState([]);
  const [historyBrandFilter, setHistoryBrandFilter] = useState('all');
  const [historyTimeFilter, setHistoryTimeFilter] = useState('today');
  const [passwordBrandFilter, setPasswordBrandFilter] = useState('all');

  const [urlHistory, setUrlHistory] = useState([]);
  const [passwordEntries, setPasswordEntries] = useState([]);

  const [pwdForm, setPwdForm] = useState({ brandId: '', platform: '', username: '', password: '', notes: '' });

  const loadDownloads = async () => {
    const data = await window.electronAPI?.getDownloadHistory?.();
    const rows = (Array.isArray(data) ? data : []).map(item => ({
      id: item.id || Math.random().toString(36).slice(2),
      title: item.filename || item.url || 'Untitled',
      brand: item.brand || 'System',
      brandId: item.brandId || null,
      platform: item.platform || 'Web',
      size: item.fileSize || '-',
      status: item.status || 'pending',
      progress: item.progress || 0,
      error: item.error || '',
      url: item.url || '',
      downloadType: item.downloadType || 'video',
      downloadFormat: item.downloadFormat || 'best',
      path: item.path,
      filePath: item.filePath,
    }));
    setDownloads(rows);
  };

  const loadBrands = async () => {
    const data = await window.electronAPI?.getUserData?.();
    const list = Array.isArray(data?.brands) ? data.brands : [];
    setBrands(list);
    setPwdForm(prev => ({ ...prev, brandId: prev.brandId || list[0]?.id || '' }));
  };

  const loadUrlHistory = async (brandId = historyBrandFilter) => {
    const data = await window.electronAPI?.getUrlHistory?.({ brandId });
    setUrlHistory(Array.isArray(data) ? data : []);
  };

  const loadPasswords = async (brandId = passwordBrandFilter) => {
    const data = await window.electronAPI?.getPasswordEntries?.({ brandId });
    setPasswordEntries(Array.isArray(data) ? data : []);
  };

  const handleRefresh = async () => {
    try {
      await Promise.all([
        loadDownloads(),
        loadUrlHistory(historyBrandFilter),
        loadPasswords(passwordBrandFilter),
      ]);
    } catch (e) {
      console.error('Refresh failed:', e);
    }
  };

  useEffect(() => {
    loadDownloads();
    loadBrands();
    loadUrlHistory('all');
    loadPasswords('all');
  }, []);

  // 2.2s polling ki jagah main se aane wale download events. Progress storm ko
  // 800ms tak throttle kiya hai taaki list dobara-dobara na parse ho.
  useEffect(() => {
    const api = window.electronAPI;
    if (!api) return;
    let refreshTimer = null;
    const scheduleRefresh = () => {
      if (refreshTimer) return;
      refreshTimer = setTimeout(() => {
        refreshTimer = null;
        loadDownloads();
      }, 800);
    };
    const cleanups = [
      api.onDownloadStart?.(scheduleRefresh),
      api.onDownloadProgress?.(scheduleRefresh),
      api.onDownloadComplete?.(scheduleRefresh),
      api.onDownloadError?.(scheduleRefresh),
    ].filter(Boolean);
    return () => {
      if (refreshTimer) clearTimeout(refreshTimer);
      cleanups.forEach(fn => { try { fn(); } catch (_) { } });
    };
  }, []);

  useEffect(() => { loadUrlHistory(historyBrandFilter); }, [historyBrandFilter]);
  useEffect(() => { loadPasswords(passwordBrandFilter); }, [passwordBrandFilter]);

  const selectedCountText = useMemo(() => selected.length ? `(${selected.length})` : '', [selected]);

  const deleteSelectedDownloads = async () => {
    if (!selected.length) return;
    await window.electronAPI?.deleteDownloadHistory?.(selected);
    setSelected([]);
    loadDownloads();
  };

  const retryDownload = async (item) => {
    if (!item.url || !window.electronAPI?.downloadMedia) return;
    try {
      const res = await window.electronAPI.downloadMedia({
        url: item.url,
        brandId: item.brandId || null,
        brandName: item.brand || 'General',
        type: item.downloadType || 'video',
        format: item.downloadFormat || 'best',
      });
      if (res && res.success === false) return;
      // Purani failed entry hata do taaki list me duplicate na rahe.
      await window.electronAPI?.deleteDownloadHistory?.([item.id]);
      setTimeout(loadDownloads, 400);
    } catch (e) {
      console.error('Retry failed:', e);
    }
  };

  const isInHistoryRange = (dateLike, range) => {
    const d = new Date(dateLike);
    if (Number.isNaN(d.getTime())) return false;

    if (range === 'all') return true;

    const now = new Date();
    const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());

    if (range === 'today') {
      return d >= startToday;
    }

    if (range === 'yesterday') {
      const startYesterday = new Date(startToday);
      startYesterday.setDate(startYesterday.getDate() - 1);
      return d >= startYesterday && d < startToday;
    }

    if (range === 'last7') {
      const startLast7 = new Date(startToday);
      startLast7.setDate(startLast7.getDate() - 6);
      return d >= startLast7;
    }

    return false;
  };

  const matchingHistoryItems = useMemo(
    () => urlHistory.filter(item => isInHistoryRange(item.createdAt, historyTimeFilter)),
    [urlHistory, historyTimeFilter]
  );

  const deleteHistoryByRange = async () => {
    const ids = matchingHistoryItems.map(item => item.id).filter(Boolean);
    if (!ids.length) return;
    const msg = `Delete ${ids.length} history item(s) for selected profile/range?`;
    if (!window.confirm(msg)) return;
    await window.electronAPI?.deleteUrlHistory?.(ids);
    loadUrlHistory(historyBrandFilter);
  };

  const statusBadge = (status) => {
    const s = String(status || '').toLowerCase();
    if (s.includes('complete')) return <span className="badge b-ok"><I n="check" s={10} /> Done</span>;
    if (s.includes('fail') || s.includes('error')) return <span className="badge b-bad">Failed</span>;
    if (s.includes('download')) return <span className="badge b-run">Running</span>;
    return <span className="badge">Pending</span>;
  };

  const savePassword = async () => {
    const brand = brands.find(b => b.id === pwdForm.brandId);
    if (!pwdForm.brandId || !pwdForm.username || !pwdForm.password) return;

    await window.electronAPI?.savePasswordEntry?.({
      brandId: pwdForm.brandId,
      brandName: brand?.name || 'Unknown',
      platform: pwdForm.platform || 'General',
      username: pwdForm.username,
      password: pwdForm.password,
      notes: pwdForm.notes,
    });

    setPwdForm(prev => ({ ...prev, username: '', password: '', notes: '' }));
    loadPasswords(passwordBrandFilter);
  };

  return (
    <>
      <style>{DL_CSS}</style>
      <div className="ent-shell">
        <div className="row" style={{ justifyContent: 'space-between', marginBottom: 12 }}>
          <div className="card-t"><I n="settings" s={15} /> Browser Settings</div>
          <div className="row">
            <button className="btn" onClick={handleRefresh}><I n="refresh" s={12} /> Refresh</button>
            {activeTab === 'downloads' && <button className={`btn ${selected.length ? 'btn-danger' : ''}`} onClick={deleteSelectedDownloads}>Delete Selected {selectedCountText}</button>}
          </div>
        </div>

        <div className="tabbar">
          <button className={`tab ${activeTab === 'downloads' ? 'active' : ''}`} onClick={() => setActiveTab('downloads')}><I n="download" s={12} /> Downloads</button>
          <button className={`tab ${activeTab === 'history' ? 'active' : ''}`} onClick={() => setActiveTab('history')}><I n="history" s={12} /> History</button>
          <button className={`tab ${activeTab === 'passwords' ? 'active' : ''}`} onClick={() => setActiveTab('passwords')}><I n="lock" s={12} /> Passwords</button>
        </div>

        {activeTab === 'downloads' && (
          <div className="card">
            <div className="card-h">
              <div className="card-t">Download Queue</div>
              <div className="dim" style={{ fontSize: 11 }}>{downloads.length} items</div>
            </div>
            <table className="tbl">
              <thead>
                <tr>
                  <th><input type="checkbox" checked={downloads.length > 0 && selected.length === downloads.length} onChange={(e) => setSelected(e.target.checked ? downloads.map(d => d.id) : [])} /></th>
                  <th>Title</th>
                  <th>Profile / Platform</th>
                  <th>Size</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {downloads.map((d) => {
                  const resolvedBrand = brands.find(b => b.id === d.brandId)?.name || d.brand;
                  const isActive = String(d.status).toLowerCase().includes('downloading') || String(d.status).toLowerCase().includes('active');
                  const isFailed = String(d.status).toLowerCase().includes('fail') || String(d.status).toLowerCase().includes('error');
                  const progressText = isActive && (!Number(d.progress) || Number(d.progress) <= 0) ? 'Downloading...' : `${Math.round(Number(d.progress) || 0)}%`;
                  return (
                  <tr key={d.id}>
                    <td><input type="checkbox" checked={selected.includes(d.id)} onChange={(e) => setSelected(prev => e.target.checked ? [...prev, d.id] : prev.filter(id => id !== d.id))} /></td>
                    <td>
                      <div style={{ display: 'flex', flexDirection: 'column' }}>
                        <span>{d.title}</span>
                        <span className="dim mono" style={{ fontSize: 10 }}>{progressText}</span>
                      </div>
                    </td>
                    <td><div style={{ display: 'flex', flexDirection: 'column' }}><span>{resolvedBrand}</span><span className="dim mono" style={{ fontSize: 10 }}>{d.platform}</span></div></td>
                    <td className="mono dim">{d.size}</td>
                    <td>
                      {statusBadge(d.status)}
                      {isFailed && d.error && (
                        <div className="dim" title={d.error} style={{ fontSize: 10, marginTop: 4, maxWidth: 220, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {d.error}
                        </div>
                      )}
                    </td>
                    <td>
                      <div className="row">
                        <button className="btn" onClick={() => d.path && window.electronAPI?.openPath?.(d.path)}><I n="folder" s={11} /></button>
                        {isFailed && d.url && (
                          <button className="btn" title="Retry download" onClick={() => retryDownload(d)}><I n="refresh" s={11} /></button>
                        )}
                        {(String(d.status).toLowerCase().includes('complete') || String(d.status).toLowerCase().includes('completed')) && (
                          <button className="btn" onClick={() => d.filePath ? setPlayingVideo(d.filePath) : d.path && window.electronAPI?.openPath?.(d.path)}><I n="play" s={11} /></button>
                        )}
                      </div>
                    </td>
                  </tr>
                  );
                })}
                {!downloads.length && <tr><td colSpan="6" className="dim" style={{ padding: 20, textAlign: 'center' }}>No downloads found.</td></tr>}
              </tbody>
            </table>
          </div>
        )}

        {activeTab === 'history' && (
          <div className="card">
            <div className="card-h">
              <div className="card-t"><I n="history" s={14} /> History</div>
              <div className="row">
                <select className="sel" style={{ width: 180 }} value={historyBrandFilter} onChange={(e) => setHistoryBrandFilter(e.target.value)}>
                  <option value="all">All Profiles</option>
                  {brands.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
                </select>
                <select className="sel" style={{ width: 140 }} value={historyTimeFilter} onChange={(e) => setHistoryTimeFilter(e.target.value)}>
                  <option value="today">Today</option>
                  <option value="yesterday">Yesterday</option>
                  <option value="last7">Last 7 Days</option>
                  <option value="all">All Time</option>
                </select>
                <button className={`btn ${matchingHistoryItems.length ? 'btn-danger' : ''}`} onClick={deleteHistoryByRange}>
                  Delete ({matchingHistoryItems.length})
                </button>
              </div>
            </div>
            <div className="list">
              {matchingHistoryItems.map(item => (
                <div className="item" key={item.id}>
                  <div className="row" style={{ justifyContent: 'space-between' }}>
                    <span style={{ fontSize: 11, fontWeight: 600 }}>{brands.find(b => b.id === item.brandId)?.name || item.brandName || 'Unknown'}</span>
                    <button className="btn" onClick={() => window.electronAPI?.deleteUrlHistory?.([item.id]).then(() => loadUrlHistory())}><I n="x" s={10} /></button>
                  </div>
                  <div className="url" onClick={() => window.electronAPI?.openUrlInProfile?.(item.url, item.brandId)}>{item.url}</div>
                  <div className="dim mono" style={{ fontSize: 10 }}>{formatTime(item.createdAt)}</div>
                </div>
              ))}
              {!matchingHistoryItems.length && <div className="dim" style={{ padding: 6 }}>No history for selected range.</div>}
            </div>
          </div>
        )}

        {activeTab === 'passwords' && (
          <div className="card">
            <div className="card-h">
              <div className="card-t"><I n="lock" s={14} /> Passwords</div>
              <select className="sel" style={{ width: 180 }} value={passwordBrandFilter} onChange={(e) => setPasswordBrandFilter(e.target.value)}>
                <option value="all">All Profiles</option>
                {brands.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
              </select>
            </div>

            <div style={{ padding: 10, borderBottom: '1px solid var(--bd0)', display: 'grid', gap: 8 }}>
              <select className="sel" value={pwdForm.brandId} onChange={(e) => setPwdForm(prev => ({ ...prev, brandId: e.target.value }))}>
                <option value="">Select Profile</option>
                {brands.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
              </select>
              <input className="input" placeholder="Platform (YouTube/Instagram)" value={pwdForm.platform} onChange={(e) => setPwdForm(prev => ({ ...prev, platform: e.target.value }))} />
              <input className="input" placeholder="Username / Email" value={pwdForm.username} onChange={(e) => setPwdForm(prev => ({ ...prev, username: e.target.value }))} />
              <input className="input" type="password" placeholder="Password" value={pwdForm.password} onChange={(e) => setPwdForm(prev => ({ ...prev, password: e.target.value }))} />
              <textarea className="ta" placeholder="Notes (optional)" value={pwdForm.notes} onChange={(e) => setPwdForm(prev => ({ ...prev, notes: e.target.value }))} />
              <button className="btn btn-pri" onClick={savePassword}>Save Password</button>
            </div>

            <div className="list">
              {passwordEntries.map(item => (
                <div className="item" key={item.id}>
                  <div className="row" style={{ justifyContent: 'space-between' }}>
                    <span style={{ fontSize: 11, fontWeight: 700 }}>{item.brandName}</span>
                    <button className="btn" onClick={() => window.electronAPI?.deletePasswordEntry?.(item.id).then(() => loadPasswords())}><I n="x" s={10} /></button>
                  </div>
                  <div style={{ fontSize: 11 }}>{item.platform || 'General'}</div>
                  <div className="mono" style={{ fontSize: 11 }}>{item.username}</div>
                  <div className="row" style={{ justifyContent: 'space-between' }}>
                    <span className="mono" style={{ fontSize: 11 }}>********</span>
                    <button className="btn" onClick={() => navigator.clipboard?.writeText(item.password || '')}><I n="copy" s={10} /> Copy</button>
                  </div>
                  {item.notes ? <div className="dim" style={{ fontSize: 10 }}>{item.notes}</div> : null}
                </div>
              ))}
              {!passwordEntries.length && <div className="dim" style={{ padding: 6 }}>No saved passwords.</div>}
            </div>
          </div>
        )}

        {playingVideo && (
          <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.92)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 30, zIndex: 999 }} onClick={() => setPlayingVideo(null)}>
            <div style={{ width: '100%', maxWidth: 1100, aspectRatio: '16/9', borderRadius: 10, overflow: 'hidden', border: '1px solid var(--bd1)' }} onClick={(e) => e.stopPropagation()}>
              <video src={`media-file://${encodeURIComponent(playingVideo)}`} style={{ width: '100%', height: '100%', objectFit: 'contain' }} controls autoPlay />
            </div>
          </div>
        )}
      </div>
    </>
  );
};

export default Downloads;






