import React, { useRef, useEffect } from 'react';
import { RotateCw, ChevronLeft, ChevronRight, Lock } from 'lucide-react';

// NOTE: Since <webview> is non-standard in React, we treat it as a custom element.
// In a TS environment, we would declare it in current.d.ts

const SocialBrowser = ({ sessions, activeTab }) => {
    // We only show this component if the activeTab matches one of our session IDs
    const activeSession = sessions.find(s => s.id === activeTab);

    // If we are on dashboard or downloader, we hide the whole container properly, 
    // BUT we must keep the webviews mounted to preserve sessions.
    // So we always render this component, but manage visibility via CSS.

    if (!sessions) return null;

    return (
        <div className="absolute inset-0 w-full h-full" style={{ background: 'var(--bg-app)', zIndex: activeSession ? 10 : -1, visibility: activeSession ? 'visible' : 'hidden' }}>
            {sessions.map((session) => (
                <BrowserInstance
                    key={session.id}
                    session={session}
                    isActive={activeTab === session.id}
                />
            ))}
        </div>
    );
};

const BrowserInstance = ({ session, isActive }) => {
    const webviewRef = useRef(null);

    // We can add event listeners to webview here if needed (e.g. to update URL bar)
    useEffect(() => {
        const wv = webviewRef.current;
        if (wv) {
            const onDomReady = () => {
                // Inject enterprise scrollbar
                try { wv.insertCSS(`::-webkit-scrollbar{width:4px;height:4px}::-webkit-scrollbar-track{background:transparent}::-webkit-scrollbar-thumb{background:rgba(255,255,255,0.07);border-radius:99px}::-webkit-scrollbar-thumb:hover{background:rgba(255,255,255,0.35)}::-webkit-scrollbar-corner{background:transparent}`); } catch (e) { }
            };
            wv.addEventListener('dom-ready', onDomReady);
            return () => {
                wv.removeEventListener('dom-ready', onDomReady);
            };
        }
    }, []);

    return (
        <div
            className="flex flex-col w-full h-full"
            style={{ display: isActive ? 'flex' : 'none' }}
        >
            {/* Custom Browser Toolbar */}
            <div className="h-12 bg-[var(--bg-surface)]/80 border-b border-[var(--border-subtle)] flex items-center px-4 gap-4 backdrop-blur">
                <div className="flex items-center gap-1 text-[var(--text-secondary)]">
                    <button className="p-1.5 hover:bg-[var(--bg-surface-hover)] rounded-md transition-colors"><ChevronLeft size={16} /></button>
                    <button className="p-1.5 hover:bg-[var(--bg-surface-hover)] rounded-md transition-colors"><ChevronRight size={16} /></button>
                    <button onClick={() => webviewRef.current?.reload()} className="p-1.5 hover:bg-[var(--bg-surface-hover)] rounded-md transition-colors"><RotateCw size={16} /></button>
                </div>

                <div className="flex-1 bg-[var(--bg-card)] h-8 rounded-lg border border-[var(--border-subtle)] flex items-center px-3 text-xs text-[var(--text-secondary)] font-mono tracking-wide relative">
                    <Lock size={12} className="text-[var(--success)] mr-2" />
                    <span className="opacity-75">{session.url}</span>
                    <div className="absolute right-3 flex gap-2">
                        <span className="text-[10px] bg-white/5 px-2 py-0.5 rounded border border-[var(--border-subtle)]">PARTITION: {session.id}</span>
                    </div>
                </div>
            </div>

            {/* The Actual Webview */}
            <div className="flex-1 bg-[var(--bg-app)] relative">
                {/* Loading Overlay (Optional, simple implementation) */}

                <webview
                    ref={webviewRef}
                    src={session.url}
                    className="w-full h-full"
                    partition={`persist:${session.id}`} // CRITICAL: This ensures isolation
                    allowpopups="true"
                ></webview>
            </div>
        </div>
    );
};

export default SocialBrowser;

