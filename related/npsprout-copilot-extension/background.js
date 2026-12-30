// NP Sprout Copilot — service worker. Opens the side panel on icon click and
// relays connection events from the NP Sprout website to the side panel.
chrome.runtime.onInstalled.addListener(() => {
  chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch(() => {});
});
chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch(() => {});

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg && msg.type === 'NPCP_CONNECTED') {
    // Fan out to any open side panel so it reloads its settings.
    chrome.runtime.sendMessage({ type: 'NPCP_SETTINGS_CHANGED' }).catch(() => {});
    sendResponse({ ok: true });
  }
  return false;
});
