chrome.storage.sync.get({ server: 'https://npsprout.com', token: '' }, (s) => {
  document.getElementById('server').value = s.server;
  document.getElementById('token').value = s.token;
});
document.getElementById('save').addEventListener('click', () => {
  const server = document.getElementById('server').value.trim().replace(/\/$/, '') || 'https://npsprout.com';
  const token = document.getElementById('token').value.trim();
  chrome.storage.sync.set({ server, token }, () => {
    document.getElementById('msg').textContent = 'Saved.';
    chrome.runtime.sendMessage({ type: 'NPCP_SETTINGS_CHANGED' }).catch?.(() => {});
  });
});
