/* NP Sprout Brand Voice Agent website chat widget (v1).
 * Embed: <script src="https://YOUR-APP/brand-voice-widget-v1.js" data-key="bvw_..." async></script>
 * All text is rendered with textContent (never innerHTML) and the UI lives in a shadow root so the
 * host site's CSS cannot break it. */
(function () {
  'use strict';
  if (window.__npSproutBrandVoice) return;
  window.__npSproutBrandVoice = true;

  var script = document.currentScript || document.querySelector('script[data-key][src*="brand-voice-widget"]');
  if (!script) return;
  var key = script.getAttribute('data-key') || '';
  if (!/^bvw_[A-Za-z0-9_-]{10,60}$/.test(key)) { console.error('[NP Sprout chat] Missing or invalid data-key'); return; }
  var origin;
  try { origin = new URL(script.src, window.location.href).origin; } catch (e) { return; }
  var endpoint = origin + '/api/brand-voice/widget/' + encodeURIComponent(key);

  function makeId() {
    var bytes = new Uint8Array(18);
    (window.crypto || {}).getRandomValues ? window.crypto.getRandomValues(bytes) : bytes.forEach(function (_, i) { bytes[i] = Math.floor(Math.random() * 256); });
    var alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789_-';
    var out = 'v_';
    for (var i = 0; i < bytes.length; i++) out += alphabet[bytes[i] % 64];
    return out;
  }
  var storeKey = 'npsprout_bv_' + key;
  var visitorId = null;
  try { visitorId = window.localStorage.getItem(storeKey); } catch (e) { /* storage blocked */ }
  if (!visitorId || !/^[A-Za-z0-9_-]{16,64}$/.test(visitorId)) {
    visitorId = makeId();
    try { window.localStorage.setItem(storeKey, visitorId); } catch (e) { /* session-only visitor */ }
  }

  var state = { open: false, config: null, messages: [], awaitingTeam: false, sending: false, timer: null, error: '' };
  var host = document.createElement('div');
  host.setAttribute('data-npsprout-chat', '');
  var root = host.attachShadow ? host.attachShadow({ mode: 'open' }) : host;
  var color = '#23864f';

  var style = document.createElement('style');
  style.textContent = [
    ':host{all:initial}',
    '*{box-sizing:border-box;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif}',
    '.bubble{position:fixed;right:20px;bottom:20px;width:58px;height:58px;border-radius:50%;border:0;cursor:pointer;color:#fff;box-shadow:0 8px 24px rgba(0,0,0,.2);display:flex;align-items:center;justify-content:center;z-index:2147483000}',
    '.bubble svg{width:26px;height:26px}',
    '.panel{position:fixed;right:20px;bottom:90px;width:360px;max-width:calc(100vw - 24px);height:520px;max-height:calc(100vh - 120px);background:#fff;border-radius:16px;box-shadow:0 16px 48px rgba(0,0,0,.22);display:none;flex-direction:column;overflow:hidden;z-index:2147483000;color:#0f172a}',
    '.panel.open{display:flex}',
    '.head{padding:14px 16px;color:#fff;display:flex;align-items:center;gap:8px}',
    '.head .t{font-size:15px;font-weight:600;flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
    '.head button{background:transparent;border:0;color:#fff;font-size:22px;line-height:1;cursor:pointer;padding:0 4px}',
    '.log{flex:1;overflow-y:auto;padding:14px;background:#f8fafc;display:flex;flex-direction:column;gap:8px}',
    '.m{max-width:85%;padding:9px 12px;border-radius:14px;font-size:14px;line-height:1.4;white-space:pre-wrap;word-wrap:break-word}',
    '.m.visitor{align-self:flex-end;color:#fff;border-bottom-right-radius:4px}',
    '.m.assistant,.m.team{align-self:flex-start;background:#fff;border:1px solid #e2e8f0;border-bottom-left-radius:4px}',
    '.who{font-size:11px;color:#64748b;margin-bottom:2px}',
    '.note{font-size:12px;color:#475569;text-align:center;padding:4px 8px}',
    '.err{font-size:12px;color:#b91c1c;padding:0 14px 6px}',
    'form{display:flex;gap:8px;padding:10px;border-top:1px solid #e2e8f0;background:#fff}',
    'textarea{flex:1;resize:none;border:1px solid #cbd5e1;border-radius:10px;padding:8px 10px;font-size:14px;height:42px;max-height:110px;outline:none;color:#0f172a}',
    'textarea:focus{border-color:' + color + '}',
    'form button{border:0;border-radius:10px;color:#fff;padding:0 14px;font-size:14px;font-weight:600;cursor:pointer}',
    'form button:disabled{opacity:.5;cursor:default}',
    '.foot{font-size:10px;color:#94a3b8;text-align:center;padding:0 0 8px;background:#fff}',
    '@media (max-width:480px){.panel{right:12px;left:12px;width:auto;bottom:84px;height:calc(100vh - 110px)}}'
  ].join('\n');
  root.appendChild(style);

  function el(tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    return node;
  }

  var bubble = el('button', 'bubble');
  bubble.type = 'button';
  bubble.setAttribute('aria-label', 'Open chat');
  bubble.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>';
  var panel = el('div', 'panel');
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-label', 'Chat');
  var head = el('div', 'head');
  var title = el('div', 't', 'Chat with us');
  var close = el('button', '', '×');
  close.type = 'button';
  close.setAttribute('aria-label', 'Close chat');
  head.appendChild(title);
  head.appendChild(close);
  var log = el('div', 'log');
  log.setAttribute('aria-live', 'polite');
  var errorBox = el('div', 'err');
  var form = el('form');
  var input = el('textarea');
  input.placeholder = 'Type your message…';
  input.maxLength = 2000;
  input.setAttribute('aria-label', 'Message');
  var send = el('button', '', 'Send');
  send.type = 'submit';
  form.appendChild(input);
  form.appendChild(send);
  var foot = el('div', 'foot', 'Automated assistant · not for emergencies (call 911)');
  panel.appendChild(head);
  panel.appendChild(log);
  panel.appendChild(errorBox);
  panel.appendChild(form);
  panel.appendChild(foot);
  root.appendChild(panel);
  root.appendChild(bubble);

  function paint() {
    var c = state.config || {};
    color = c.color || color;
    bubble.style.background = color;
    head.style.background = color;
    send.style.background = color;
    title.textContent = c.title || 'Chat with us';
    send.disabled = state.sending || !input.value.trim() || c.online === false;
    errorBox.textContent = state.error;
    while (log.firstChild) log.removeChild(log.firstChild);
    if (c.greeting) {
      var g = el('div', 'm assistant', c.greeting);
      log.appendChild(g);
    }
    state.messages.forEach(function (m) {
      var who = m.from === 'team' ? 'Team' : m.from === 'assistant' ? 'Assistant' : '';
      var wrap = el('div', 'm ' + (m.from === 'visitor' ? 'visitor' : m.from));
      if (m.from === 'visitor') wrap.style.background = color;
      if (who) wrap.appendChild(el('div', 'who', who));
      wrap.appendChild(document.createTextNode(m.text));
      log.appendChild(wrap);
    });
    if (state.sending) log.appendChild(el('div', 'note', 'Sending…'));
    else if (state.awaitingTeam) log.appendChild(el('div', 'note', 'Thanks! A member of our team will reply here soon.'));
    if (c.online === false) log.appendChild(el('div', 'note', 'Chat is offline right now.'));
    log.scrollTop = log.scrollHeight;
  }

  function apply(data) {
    if (!data) return;
    if (data.config) state.config = data.config;
    if (Array.isArray(data.messages)) state.messages = data.messages;
    state.awaitingTeam = Boolean(data.awaitingTeam);
  }

  function request(method, body) {
    var url = method === 'GET' ? endpoint + '?visitor=' + encodeURIComponent(visitorId) : endpoint;
    return fetch(url, {
      method: method,
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
      credentials: 'omit',
      cache: 'no-store'
    }).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (data) {
        if (!res.ok) throw new Error((data && data.error) || 'Something went wrong. Please try again.');
        return data;
      });
    });
  }

  function refresh() {
    return request('GET').then(function (data) { state.error = ''; apply(data); paint(); }).catch(function (e) { state.error = e.message; paint(); });
  }

  function setOpen(open) {
    state.open = open;
    panel.classList.toggle('open', open);
    bubble.setAttribute('aria-label', open ? 'Close chat' : 'Open chat');
    if (state.timer) { clearInterval(state.timer); state.timer = null; }
    if (open) {
      refresh();
      state.timer = setInterval(function () { if (!document.hidden && !state.sending) refresh(); }, 5000);
      setTimeout(function () { input.focus(); }, 50);
    }
  }

  bubble.addEventListener('click', function () { setOpen(!state.open); });
  close.addEventListener('click', function () { setOpen(false); });
  input.addEventListener('input', paint);
  input.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); form.requestSubmit ? form.requestSubmit() : submit(e); }
  });
  panel.addEventListener('keydown', function (e) { if (e.key === 'Escape') setOpen(false); });

  function submit(e) {
    if (e) e.preventDefault();
    var text = input.value.trim();
    if (!text || state.sending) return;
    state.sending = true;
    state.error = '';
    state.messages = state.messages.concat([{ id: 'pending', from: 'visitor', text: text }]);
    input.value = '';
    paint();
    request('POST', { visitorId: visitorId, text: text })
      .then(function (data) { apply(data); })
      .catch(function (err) {
        state.error = err.message;
        state.messages = state.messages.filter(function (m) { return m.id !== 'pending'; });
        input.value = text;
      })
      .then(function () { state.sending = false; paint(); });
  }
  form.addEventListener('submit', submit);

  function mount() {
    document.body.appendChild(host);
    request('GET').then(function (data) { apply({ config: data.config }); paint(); }).catch(function () { paint(); });
  }
  if (document.body) mount(); else document.addEventListener('DOMContentLoaded', mount);
})();
