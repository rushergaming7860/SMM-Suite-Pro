const { ipcRenderer } = require('electron');
const fs = require('fs');
const path = require('path');

// Intentionally keep runtime fingerprint untouched for site-compatibility.
// Some websites flag modified browser APIs as "unsafe environment".

// Notify host on any click to close menus
document.addEventListener('click', () => {
  ipcRenderer.sendToHost('smm-webview-click');
}, { capture: true, passive: true });

// Ctrl + mouse wheel zoom forwarding (Brave-like behavior)
document.addEventListener('wheel', (e) => {
  if (!e.ctrlKey) return;
  
  // ALLOW Canva and other sites to handle Ctrl+Scroll natively
  if (e.defaultPrevented) return;
  
  e.preventDefault();
  ipcRenderer.sendToHost('smm-zoom-wheel', { deltaY: e.deltaY || 0 });
}, { passive: false }); // Removed capture: true to allow bubbling

// Ctrl + Keyboard zoom forwarding
document.addEventListener('keydown', (e) => {
  if (!e.ctrlKey) return;
  
  // ALLOW sites to handle Ctrl+Key natively
  if (e.defaultPrevented) return;

  if (e.key === '=' || e.key === '+') {
    e.preventDefault();
    ipcRenderer.sendToHost('smm-zoom-key', { action: 'in' });
  } else if (e.key === '-') {
    e.preventDefault();
    ipcRenderer.sendToHost('smm-zoom-key', { action: 'out' });
  } else if (e.key === '0') {
    e.preventDefault();
    ipcRenderer.sendToHost('smm-zoom-key', { action: 'reset' });
  }
});

// Per-workspace file picker memory:
// When a website (Instagram/YouTube etc.) opens a file picker, the default
// Electron dialog uses ONE global last-used folder for every workspace. We
// intercept file inputs and route them through the main process so the dialog
// opens in THIS workspace's own last-used folder.
const __smmMimeFromName = (name) => {
  const ext = String(name || '').split('.').pop().toLowerCase();
  const map = {
    jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', gif: 'image/gif', webp: 'image/webp', bmp: 'image/bmp', svg: 'image/svg+xml',
    mp4: 'video/mp4', mov: 'video/quicktime', webm: 'video/webm', mkv: 'video/x-matroska', avi: 'video/x-msvideo', m4v: 'video/x-m4v',
    mp3: 'audio/mpeg', wav: 'audio/wav', m4a: 'audio/mp4', aac: 'audio/aac',
    pdf: 'application/pdf', txt: 'text/plain'
  };
  return map[ext] || 'application/octet-stream';
};

document.addEventListener('click', async (e) => {
  try {
    let input = e.target && (e.target.closest ? e.target.closest('input[type="file"]') : null);
    if (!input && e.target && e.target.tagName === 'INPUT' && e.target.type === 'file') input = e.target;
    if (!input && e.target && e.target.closest) {
      const label = e.target.closest('label[for]');
      if (label) {
        const id = label.getAttribute('for');
        if (id) {
          const el = document.getElementById(id);
          if (el && el.tagName === 'INPUT' && el.type === 'file' && !el.disabled) input = el;
        }
      }
    }
    if (!input || input.disabled) return;
    // Take over so the folder is per-workspace (main picks the right defaultPath).
    e.preventDefault();
    e.stopPropagation();
    if (e.stopImmediatePropagation) e.stopImmediatePropagation();

    const accept = input.getAttribute('accept') || '';
    const multiple = !!input.multiple;
    const res = await ipcRenderer.invoke('smm-choose-upload-files', { accept, multiple });
    if (!res || res.canceled || !Array.isArray(res.files) || res.files.length === 0) return;

    const dt = new DataTransfer();
    for (const filePath of res.files) {
      try {
        const buf = await fs.promises.readFile(filePath);
        const name = path.basename(filePath);
        const file = new File([buf], name, { type: mimeFromNameSafe(name), lastModified: Date.now() });
        // Preserve the native Electron path property (some uploaders read it).
        try { Object.defineProperty(file, 'path', { value: filePath, configurable: true }); } catch (_) { }
        dt.items.add(file);
      } catch (err) {
        console.error('[SMM preload] Failed to read picked file:', filePath, err);
      }
    }
    if (dt.files.length === 0) return;
    input.files = dt.files;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
  } catch (err) {
    console.error('[SMM preload] file chooser intercept failed:', err);
  }
}, { capture: true });

function mimeFromNameSafe(name) {
  return __smmMimeFromName(name);
}

