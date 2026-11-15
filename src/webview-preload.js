const { ipcRenderer } = require('electron');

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

