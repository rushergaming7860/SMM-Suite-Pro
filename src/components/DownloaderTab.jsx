import React, { useState, useEffect } from 'react';
import { Download, Search, CheckCircle2, AlertCircle, Loader2, Music, Video, RefreshCw } from 'lucide-react';

const DownloaderTab = ({ initialUrl = '', brandId, brandName }) => {
  const [url, setUrl] = useState(initialUrl);
  const [urlInput, setUrlInput] = useState(initialUrl);
  const [loading, setLoading] = useState(false);
  const [mediaInfo, setMediaInfo] = useState(null);
  const [error, setError] = useState('');
  const [downloadingFormat, setDownloadingFormat] = useState(null);

  useEffect(() => {
    if (initialUrl) fetchMediaInfo(initialUrl);
  }, [initialUrl]);

  const fetchMediaInfo = async (targetUrl) => {
    if (!targetUrl.trim()) return;
    setLoading(true);
    setError('');
    setMediaInfo(null);

    try {
      const info = await window.electronAPI.getMediaInfo(targetUrl, brandId);
      console.log('Media Info:', info);

      if (!info || info.success === false) {
        setError(info?.error || 'Fetch failed. Downloader backend not responding.');
        return;
      }

      const qualities = Array.isArray(info.qualities) ? info.qualities : [];
      if (!qualities.length) {
        setError('No downloadable formats found for this URL.');
        return;
      }

      setMediaInfo({ ...info, qualities });
      setUrl(targetUrl);
    } catch (err) {
      console.error(err);
      setError(err.message || 'Failed to fetch media info. Ensure the link is public and valid.');
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = (e) => {
    e.preventDefault();
    fetchMediaInfo(urlInput);
  };

  const handleDownload = async (formatId, type) => {
    setDownloadingFormat(formatId);
    setError('');

    try {
      const res = await window.electronAPI.downloadMedia({
        url,
        brandId,
        brandName,
        type,
        format: formatId,
      });

      if (!res || res.success === false) {
        throw new Error(res?.error || res?.reason || 'Failed to start download.');
      }

      setTimeout(() => setDownloadingFormat(null), 1000);
    } catch (err) {
      console.error('Download failed:', err);
      setDownloadingFormat(null);
      setError(err.message || 'Failed to start download.');
    }
  };

  const videoQualities = mediaInfo?.qualities?.filter(q => q.id !== 'audio' && q.id !== 'image') || [];
  const audioQualities = mediaInfo?.qualities?.filter(q => q.id === 'audio') || [];

  return (
    <div style={{ position: 'absolute', inset: 0, padding: '24px 24px 80px 24px', overflowY: 'auto', boxSizing: 'border-box', background: '#0f0f12', color: '#f4f4f5', fontFamily: "'Outfit', sans-serif" }}>
      <div style={{ maxWidth: 800, margin: '0 auto' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 20, background: '#141417', border: '1px solid var(--border-subtle)', borderRadius: 12, padding: 14 }}>
          <div style={{ background: 'rgba(99, 102, 241, 0.15)', padding: 12, borderRadius: 12 }}>
            <Download size={24} style={{ color: '#818cf8' }} />
          </div>
          <div>
            <h1 style={{ fontSize: 20, fontWeight: 700, margin: 0, whiteSpace: 'nowrap' }}>Universal Downloader</h1>
            <p style={{ margin: 0, color: '#a1a1aa', fontSize: 13 }}>Extract 4K Video, Reels, and MP3 Audio from any platform instantly.</p>
          </div>
        </div>

        <form onSubmit={handleSearch} style={{ display: 'flex', gap: 10, marginBottom: 40 }}>
          <div style={{ flex: 1, position: 'relative' }}>
            <Search size={18} style={{ position: 'absolute', left: 16, top: '50%', transform: 'translateY(-50%)', color: '#71717a' }} />
            <input
              type="text"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder="Paste Instagram, YouTube, Facebook, or Twitter link here..."
              style={{ width: '100%', padding: '16px 20px 16px 46px', fontSize: 15, background: '#18181b', border: '1px solid #27272a', borderRadius: 12, color: 'white', outline: 'none', transition: 'all .2s' }}
              onFocus={e => e.currentTarget.style.borderColor = '#6366f1'}
              onBlur={e => e.currentTarget.style.borderColor = '#27272a'}
            />
          </div>
          <button
            type="submit"
            disabled={loading || !urlInput.trim()}
            style={{ padding: '0 24px', background: loading || !urlInput.trim() ? '#3f3f46' : '#6366f1', color: 'white', border: 'none', borderRadius: 12, fontSize: 15, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 8, cursor: loading || !urlInput.trim() ? 'not-allowed' : 'pointer', transition: 'all .2s' }}
          >
            {loading ? <Loader2 size={18} className="animate-spin" /> : <RefreshCw size={18} />}
            Fetch
          </button>
        </form>

        {error && (
          <div style={{ background: 'rgba(239, 68, 68, 0.1)', border: '1px solid rgba(239, 68, 68, 0.2)', padding: 16, borderRadius: 12, display: 'flex', alignItems: 'center', gap: 10, color: '#fca5a5', marginBottom: 20 }}>
            <AlertCircle size={18} />
            <span style={{ fontSize: 14 }}>{error}</span>
          </div>
        )}

        {!loading && mediaInfo && (
          <div style={{ background: '#18181b', border: '1px solid #27272a', borderRadius: 16, padding: 24, display: 'flex', flexDirection: 'column', gap: 24 }}>
            <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', minWidth: 0 }}>
              {mediaInfo.thumbnail && (
                <img
                  src={mediaInfo.thumbnail}
                  alt="Thumbnail"
                  style={{ width: 180, maxWidth: '100%', height: 100, objectFit: 'cover', borderRadius: 8, border: '1px solid rgba(255,255,255,0.1)', flexShrink: 0 }}
                  onError={(e) => { e.target.style.display = 'none'; }}
                />
              )}
              <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', flex: '1 1 220px', minWidth: 0 }}>
                <h3 style={{ fontSize: 18, fontWeight: 600, margin: '0 0 8px 0', lineHeight: 1.3, color: '#f4f4f5', whiteSpace: 'normal', overflowWrap: 'anywhere', wordBreak: 'break-word' }}>{mediaInfo.title || 'Unknown Media'}</h3>
                <div style={{ display: 'flex', gap: 8, fontSize: 12, color: '#a1a1aa', flexWrap: 'wrap' }}>
                  <span style={{ background: '#27272a', padding: '4px 8px', borderRadius: 4 }}>Ready to Extract</span>
                  <span style={{ background: '#27272a', padding: '4px 8px', borderRadius: 4 }}>High Quality</span>
                </div>
              </div>
            </div>

            <div style={{ height: 1, background: '#27272a' }} />

            <div>
              <h4 style={{ fontSize: 15, fontWeight: 600, color: '#e4e4e7', marginBottom: 16, display: 'flex', alignItems: 'center', gap: 8 }}>
                <Video size={16} /> Max Quality Video (MP4)
              </h4>
              {videoQualities.length > 0 ? (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: 12 }}>
                {videoQualities.map((quality) => (
                  <button
                    key={quality.id}
                    onClick={() => handleDownload(quality.id, 'video')}
                    disabled={downloadingFormat === quality.id}
                    style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', padding: 12, background: '#27272a', border: '1px solid #3f3f46', borderRadius: 8, cursor: 'pointer', transition: 'all .15s', textAlign: 'left' }}
                    onMouseEnter={e => { e.currentTarget.style.borderColor = '#818cf8'; e.currentTarget.style.background = '#2e2e33'; }}
                    onMouseLeave={e => { e.currentTarget.style.borderColor = '#3f3f46'; e.currentTarget.style.background = '#27272a'; }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', marginBottom: 4 }}>
                      <span style={{ fontSize: 14, fontWeight: 700, color: '#f4f4f5' }}>{quality.label}</span>
                      <span style={{ fontSize: 10, color: '#a1a1aa', textTransform: 'uppercase', background: 'rgba(0,0,0,0.3)', padding: '2px 6px', borderRadius: 3 }}>MP4</span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', alignItems: 'center' }}>
                      <span style={{ fontSize: 11, color: '#a1a1aa' }}>{quality.desc}</span>
                      {downloadingFormat === quality.id ? <CheckCircle2 size={14} className="text-emerald-400" /> : <Download size={14} className="text-zinc-500" />}
                    </div>
                  </button>
                ))}
              </div>
              ) : (
                <div style={{ fontSize: 12, color: '#71717a' }}>No video formats available for this URL.</div>
              )}
            </div>

            <div>
              <h4 style={{ fontSize: 15, fontWeight: 600, color: '#e4e4e7', marginBottom: 16, display: 'flex', alignItems: 'center', gap: 8 }}>
                <Music size={16} /> Audio Only (Extract)
              </h4>
              {audioQualities.length > 0 ? (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: 12 }}>
                {audioQualities.map((quality) => (
                  <button
                    key={quality.id}
                    onClick={() => handleDownload(quality.id, 'audio')}
                    disabled={downloadingFormat === quality.id}
                    style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', padding: 12, background: '#27272a', border: '1px solid #3f3f46', borderRadius: 8, cursor: 'pointer', transition: 'all .15s', textAlign: 'left' }}
                    onMouseEnter={e => { e.currentTarget.style.borderColor = '#34d399'; e.currentTarget.style.background = '#2e2e33'; }}
                    onMouseLeave={e => { e.currentTarget.style.borderColor = '#3f3f46'; e.currentTarget.style.background = '#27272a'; }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', marginBottom: 4 }}>
                      <span style={{ fontSize: 14, fontWeight: 700, color: '#f4f4f5' }}>{quality.label}</span>
                      <span style={{ fontSize: 10, color: '#a1a1aa', textTransform: 'uppercase', background: 'rgba(0,0,0,0.3)', padding: '2px 6px', borderRadius: 3 }}>MP3</span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', alignItems: 'center' }}>
                      <span style={{ fontSize: 11, color: '#a1a1aa' }}>{quality.desc}</span>
                      {downloadingFormat === quality.id ? <CheckCircle2 size={14} className="text-emerald-400" /> : <Download size={14} className="text-zinc-500" />}
                    </div>
                  </button>
                ))}
              </div>
              ) : (
                <div style={{ fontSize: 12, color: '#71717a' }}>No audio-only format available.</div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default DownloaderTab;