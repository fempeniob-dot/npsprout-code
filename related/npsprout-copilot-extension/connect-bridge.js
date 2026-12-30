// Runs on npsprout.com pages. Lets the "Connect this browser" page hand the
// connection key straight to the extension, so users do not have to paste it.
(() => {
  if (window.__npcpBridge) return;
  window.__npcpBridge = true;
  window.addEventListener('message', (ev) => {
    if (ev.source !== window || !ev.data || typeof ev.data !== 'object') return;
    const d = ev.data;
    if (d.type === 'NPSPROUT_COPILOT_PING') {
      window.postMessage({ type: 'NPSPROUT_COPILOT_EXTENSION_READY' }, window.location.origin);
    } else if (d.type === 'NPSPROUT_COPILOT_TOKEN' && typeof d.token === 'string' && d.token.startsWith('cpt_')) {
      const server = typeof d.server === 'string' && d.server ? d.server : window.location.origin;
      chrome.storage.sync.set({ server, token: d.token }, () => {
        window.postMessage({ type: 'NPSPROUT_COPILOT_TOKEN_SAVED' }, window.location.origin);
        chrome.runtime.sendMessage({ type: 'NPCP_CONNECTED' }).catch?.(() => {});
      });
    }
  });
  if (/\/copilot\/connect/.test(location.pathname)) {
    window.postMessage({ type: 'NPSPROUT_COPILOT_EXTENSION_READY' }, window.location.origin);
  }
})();
