/* NP Sprout Brand Voice Agent & Member Website Chat widget (v1).
 * Embed: <script src="https://YOUR-APP/brand-voice-widget-v1.js" data-key="bvw_..." async></script>
 * All dynamic text is rendered with textContent (never innerHTML) and the UI lives in a shadow root so the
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
    if (window.crypto && window.crypto.getRandomValues) {
      window.crypto.getRandomValues(bytes);
    } else {
      for (var j = 0; j < bytes.length; j++) bytes[j] = Math.floor(Math.random() * 256);
    }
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

  var state = {
    open: false,
    config: null,
    messages: [],
    awaitingTeam: false,
    sending: false,
    timer: null,
    error: '',
    awayForm: false,
    contactDraft: '',
    contactError: '',
    contactSaved: false,
    sendFailed: false,
    ready: false,
    turn: 0
  };
  var host = document.createElement('div');
  host.setAttribute('data-npsprout-chat', '');
  var root = host.attachShadow ? host.attachShadow({ mode: 'open' }) : host;
  var color = '#23864f';

  var style = document.createElement('style');
  style.textContent = [
    ':host{all:initial}',
    '*{box-sizing:border-box;font-family:"DM Sans",-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif}',
    ':focus-visible{outline:3px solid #23864f;outline-offset:2px}',
    /* Admin mode launcher & panel (kept intact) */
    '.bubble{position:fixed;right:20px;bottom:20px;width:58px;height:58px;border-radius:50%;border:0;cursor:pointer;color:#fff;box-shadow:0 8px 24px rgba(0,0,0,.2);display:flex;align-items:center;justify-content:center;z-index:2147483000}',
    '.bubble svg{width:26px;height:26px}',
    '.launch{position:fixed;right:16px;bottom:16px;min-height:44px;padding:0 20px;border-radius:99px;border:1px solid #23864f;background:#23864f;color:#fff;font-size:16px;font-weight:600;cursor:pointer;box-shadow:0 8px 24px rgba(20,54,42,.22);z-index:2147483000;display:none}',
    '.launch:hover{background:#1c6d41;border-color:#1c6d41}',
    '.panel{position:fixed;right:20px;bottom:90px;width:360px;max-width:calc(100vw - 24px);height:520px;max-height:calc(100vh - 120px);background:#fff;border-radius:16px;box-shadow:0 16px 48px rgba(0,0,0,.22);display:none;flex-direction:column;overflow:hidden;z-index:2147483000;color:#0f172a}',
    '.panel.open{display:flex}',
    '.panel.member{right:16px;bottom:16px;width:360px;max-width:calc(100vw - 32px);height:600px;max-height:calc(100vh - 32px);border:1px solid #dce5dc;border-radius:20px;box-shadow:0 18px 44px -18px rgba(31,28,22,.35);color:#2b2824}',
    '.head{padding:14px 16px;color:#fff;display:flex;align-items:center;gap:8px}',
    '.head .t{font-size:15px;font-weight:600;flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
    '.head button{background:transparent;border:0;color:#fff;font-size:22px;line-height:1;cursor:pointer;padding:0 4px;min-height:44px;min-width:44px}',
    '.panel.member .head{background:#fff;color:#14362a;padding:8px 8px 8px 18px;border-bottom:1px solid #e7e1d6}',
    '.panel.member .head .t{font-family:Outfit,system-ui,sans-serif;font-size:18px;font-weight:500;color:#14362a}',
    '.panel.member .head button{background:#fff;border:1px solid #8a968f;border-radius:99px;color:#14362a;font-size:16px;font-weight:500;padding:0 20px;min-height:44px}',
    '.panel.member .head button:hover{background:#f2f6f2}',
    '.sos{display:none;background:#fbefec;padding:10px 18px;font-size:14px;line-height:1.45;color:#2b2824}',
    '.panel.member .sos.on{display:block}',
    '.sos a{color:#912018;font-weight:600;display:inline-flex;align-items:center;min-height:44px;padding-right:16px;text-decoration:underline}',
    '.log{flex:1;overflow-y:auto;padding:14px;background:#f8fafc;display:flex;flex-direction:column;gap:8px}',
    '.panel.member .log{padding:14px 18px;gap:10px;background:#f2f6f2}',
    '.m{max-width:85%;padding:9px 12px;border-radius:14px;font-size:14px;line-height:1.4;white-space:pre-wrap;word-wrap:break-word;overflow-wrap:anywhere}',
    '.panel.member .m{max-width:88%;padding:10px 14px;border-radius:16px;font-size:16px;line-height:1.5;background:#fff;color:#2b2824;border:0}',
    '.m.visitor{align-self:flex-end;color:#fff;border-bottom-right-radius:4px}',
    '.panel.member .m.visitor{background:#14362a;color:#fff;border-bottom-right-radius:16px}',
    '.m.assistant,.m.team{align-self:flex-start;background:#fff;border:1px solid #e2e8f0;border-bottom-left-radius:4px}',
    '.panel.member .m.assistant,.panel.member .m.team{background:#fff;border:0;border-bottom-left-radius:16px}',
    '.m.alert{align-self:stretch;max-width:100%;background:#fbefec;border:1px solid #b42318;color:#2b2824}',
    '.panel.member .m.alert{max-width:100%;background:#fbefec;border:1px solid #b42318}',
    '.who{font-size:11px;color:#64748b;margin-bottom:2px}',
    '.panel.member .who{font-size:13px;color:#5d574f;margin-bottom:2px}',
    '.note{font-size:12px;color:#475569;text-align:center;padding:4px 8px}',
    '.panel.member .note{font-size:14px;color:#5d574f;text-align:left;padding:0}',
    '.err{font-size:12px;color:#b91c1c;padding:0 14px 6px}',
    '.panel.member .err{font-size:14px;font-weight:600;color:#b42318;padding:0}',
    'form.chat-form{display:flex;gap:8px;padding:10px;border-top:1px solid #e2e8f0;background:#fff}',
    '.panel.member form.chat-form{display:grid;gap:8px;padding:12px 14px;border-top:1px solid #e7e1d6;background:#fff}',
    '.lbl{display:none;font-weight:600;color:#14362a;font-size:15px}',
    '.panel.member .lbl{display:block}',
    '.row{display:flex;gap:8px;flex:1;min-width:0;align-items:stretch}',
    'textarea,input.field{flex:1;min-width:0;resize:none;border:1px solid #cbd5e1;border-radius:10px;padding:8px 10px;font-size:14px;height:42px;max-height:110px;color:#0f172a;background:#fff}',
    '.panel.member textarea,.panel.member input.field{border:1px solid #736c61;border-radius:12px;padding:8px 12px;font-size:16px;height:44px;min-height:44px;max-height:110px;color:#2b2824}',
    'textarea:focus,input.field:focus{border-color:#23864f;outline:none}',
    '.btn{border:0;border-radius:10px;color:#fff;padding:0 14px;font-size:14px;font-weight:600;cursor:pointer;min-height:42px}',
    '.btn:disabled{opacity:.55;cursor:default}',
    '.panel.member .btn,.panel.member .btn-quiet{font-size:16px;min-height:44px;padding:0 20px;border-radius:99px;font-weight:600;cursor:pointer}',
    '.panel.member .btn{background:#23864f;border:1px solid #23864f;color:#fff}',
    '.panel.member .btn:hover:not(:disabled){background:#1c6d41;border-color:#1c6d41}',
    '.btn-quiet{background:#fff;border:1px solid #8a968f;color:#14362a;font-weight:500}',
    '.btn-quiet:hover{background:#f2f6f2}',
    '.away-link{background:none;border:0;padding:0;color:#1c6d41;font-size:14px;text-decoration:underline;cursor:pointer;display:inline-flex;align-items:center;min-height:44px;justify-self:start}',
    '.hint{font-size:14px;color:#5d574f;margin:0}',
    '.foot{font-size:10px;color:#94a3b8;text-align:center;padding:0 0 8px;background:#fff}',
    '.panel.member .foot{display:none}',
    '@media (max-width:480px){.panel{right:12px;left:12px;width:auto;bottom:84px;height:calc(100vh - 110px)}.panel.member{right:0;left:0;bottom:0;width:100%;max-width:100%;height:100%;max-height:100%;border:0;border-radius:0}}'
  ].join('\n');
  root.appendChild(style);

  function el(tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    return node;
  }

  function isMemberMode() {
    return Boolean(state.config && state.config.mode === 'member');
  }

  function isValidContact(value) {
    var v = String(value || '').trim();
    if (!v) return false;
    if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) return true;
    var digits = v.replace(/\D/g, '');
    return digits.length >= 10 && digits.length <= 15 && /^[0-9+\-().\s]+$/.test(v);
  }

  var bubble = el('button', 'bubble');
  bubble.type = 'button';
  bubble.setAttribute('aria-label', 'Open chat');
  bubble.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>';

  var launch = el('button', 'launch', 'Chat with us');
  launch.type = 'button';
  launch.setAttribute('aria-label', 'Chat with us');

  var panel = el('section', 'panel');
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-labelledby', 'np-chat-title');

  var head = el('div', 'head');
  var title = el('h2', 't', 'Chat with us');
  title.id = 'np-chat-title';
  var close = el('button', '', '×');
  close.type = 'button';
  close.setAttribute('aria-label', 'Close chat');
  head.appendChild(title);
  head.appendChild(close);

  var sos = el('div', 'sos');
  sos.appendChild(document.createTextNode('This chat is not for emergencies.'));
  sos.appendChild(document.createElement('br'));
  var call911 = el('a', '', 'Call 911');
  call911.setAttribute('href', 'tel:911');
  var call988 = el('a', '', 'Call or text 988');
  call988.setAttribute('href', 'tel:988');
  sos.appendChild(call911);
  sos.appendChild(call988);

  var log = el('div', 'log');
  log.setAttribute('aria-live', 'polite');

  var ft = el('div');
  var errorBox = el('p', 'err');
  errorBox.setAttribute('role', 'alert');

  var form = el('form', 'chat-form');
  var msgLabel = el('label', 'lbl', 'Your message');
  msgLabel.setAttribute('for', 'np-chat-input');
  var row = el('div', 'row');
  var input = el('textarea');
  input.id = 'np-chat-input';
  input.placeholder = 'Type your message…';
  input.maxLength = 2000;
  input.setAttribute('autocomplete', 'off');
  input.setAttribute('aria-label', 'Your message');
  var send = el('button', 'btn', 'Send');
  send.type = 'submit';
  row.appendChild(input);
  row.appendChild(send);

  var awayLink = el('button', 'away-link', 'Leave my email or phone instead');
  awayLink.type = 'button';

  form.appendChild(msgLabel);
  form.appendChild(errorBox);
  form.appendChild(row);
  form.appendChild(awayLink);

  // Away contact form (member mode only)
  var awayForm = el('form', 'chat-form');
  var awayLabel = el('label', 'lbl', 'Email or phone number');
  awayLabel.setAttribute('for', 'np-chat-contact');
  var awayInput = el('input', 'field');
  awayInput.id = 'np-chat-contact';
  awayInput.type = 'text';
  awayInput.maxLength = 160;
  awayInput.setAttribute('autocomplete', 'email tel');
  var awayError = el('p', 'err');
  awayError.id = 'np-chat-contact-err';
  awayError.setAttribute('role', 'alert');
  var awayHint = el('p', 'hint', 'Please leave out health details.');
  var awaySend = el('button', 'btn', 'Send');
  awaySend.type = 'submit';
  var awayBack = el('button', 'btn-quiet', 'Back to the chat');
  awayBack.type = 'button';
  awayForm.appendChild(awayLabel);
  awayForm.appendChild(awayInput);
  awayForm.appendChild(awayError);
  awayForm.appendChild(awayHint);
  awayForm.appendChild(awaySend);
  awayForm.appendChild(awayBack);

  // Done footer after contact details are saved (member mode only)
  var doneFooter = el('div', 'chat-form');
  var doneClose = el('button', 'btn', 'Close chat');
  doneClose.type = 'button';
  doneFooter.appendChild(doneClose);

  var foot = el('div', 'foot', 'Automated assistant · not for emergencies (call 911)');
  panel.appendChild(head);
  panel.appendChild(sos);
  panel.appendChild(log);
  panel.appendChild(form);
  panel.appendChild(awayForm);
  panel.appendChild(doneFooter);
  panel.appendChild(foot);
  root.appendChild(panel);
  root.appendChild(bubble);
  root.appendChild(launch);

  function renderCrisisText(wrap, text) {
    var lead = 'If you are in danger, call 911 now.';
    if (text && text.indexOf(lead) === 0) {
      var b = el('b', '', lead);
      wrap.appendChild(b);
      var rest = text.slice(lead.length).replace(/^\s+/, '');
      if (rest) {
        wrap.appendChild(document.createElement('br'));
        wrap.appendChild(document.createTextNode(rest));
      }
    } else {
      wrap.appendChild(document.createTextNode(text || ''));
    }
  }

  function activeLauncher() {
    return isMemberMode() ? launch : bubble;
  }

  var lastDrawn = '';
  function paint() {
    var c = state.config || {};
    var member = isMemberMode();
    color = member ? '#23864f' : (c.color || color);
    panel.classList.toggle('member', member);
    sos.classList.toggle('on', member && c.sos !== false);
    // Until the first answer we do not know which chat this is, so no button is shown yet.
    bubble.style.display = !state.ready || member || state.open ? 'none' : 'flex';
    launch.style.display = member && !state.open ? 'inline-flex' : 'none';
    if (member) {
      launch.style.alignItems = 'center';
      launch.style.justifyContent = 'center';
      bubble.style.background = color;
      head.style.background = '#fff';
      send.style.background = '#23864f';
      title.textContent = c.title || 'Message us';
      close.textContent = 'Close';
      awayLink.style.display = 'inline-flex';
      input.placeholder = '';
    } else {
      bubble.style.background = color;
      head.style.background = color;
      send.style.background = color;
      title.textContent = c.title || 'Chat with us';
      close.textContent = '×';
      awayLink.style.display = 'none';
      input.placeholder = 'Type your message…';
    }

    var showDone = member && state.contactSaved;
    var showAway = member && state.awayForm && !showDone;
    form.style.display = showAway || showDone ? 'none' : (member ? 'grid' : 'flex');
    awayForm.style.display = showAway ? 'grid' : 'none';
    doneFooter.style.display = showDone ? 'grid' : 'none';

    send.disabled = state.sending || !input.value.trim() || (!member && c.online === false);
    awaySend.disabled = state.sending;
    errorBox.textContent = state.error;
    errorBox.style.display = state.error ? 'block' : 'none';
    awayError.textContent = state.contactError;
    awayError.style.display = state.contactError ? 'block' : 'none';
    if (state.contactError) {
      awayInput.setAttribute('aria-invalid', 'true');
      awayInput.setAttribute('aria-describedby', 'np-chat-contact-err');
    } else {
      awayInput.removeAttribute('aria-invalid');
      awayInput.removeAttribute('aria-describedby');
    }

    // Drawing the same messages again would make a screen reader repeat them, and would pull the reader back down.
    var drawn = JSON.stringify([c, state.messages.map(function (m) { return [m.id, m.from, m.text]; }), showAway, showDone, state.sending, state.awaitingTeam, !!state.error]);
    if (drawn === lastDrawn) return;
    lastDrawn = drawn;
    while (log.firstChild) log.removeChild(log.firstChild);
    var greeting = c.greeting || (member ? 'Hello. Write your question here. Please leave out health details.' : '');
    if (greeting) {
      log.appendChild(el('div', 'm assistant', greeting));
    }
    state.messages.forEach(function (m) {
      if (m.from === 'crisis_notice') {
        var alertNode = el('div', 'm alert');
        alertNode.setAttribute('role', 'alert');
        renderCrisisText(alertNode, m.text);
        log.appendChild(alertNode);
        return;
      }
      var who = m.from === 'team' ? (member ? (c.title && c.title !== 'Message us' ? c.title : 'Team') : 'Team') : m.from === 'assistant' ? 'Assistant' : '';
      var wrap = el('div', 'm ' + (m.from === 'visitor' ? 'visitor' : m.from));
      if (m.from === 'visitor' && !member) wrap.style.background = color;
      if (who) wrap.appendChild(el(member ? 'small' : 'div', 'who', who));
      wrap.appendChild(document.createTextNode(m.text || ''));
      log.appendChild(wrap);
    });

    if (showAway) {
      log.appendChild(el('div', 'm', 'No one is here right now. Leave an email or phone number to get a reply later.'));
    } else if (showDone) {
      var saved = el('div', 'm', 'Thank you. Your message and contact details were sent.');
      saved.setAttribute('role', 'status');
      log.appendChild(saved);
    } else if (state.sending) {
      log.appendChild(el('div', 'note', 'Sending…'));
    } else if (member && state.awaitingTeam && !state.error) {
      var sentNote = el('p', 'hint', 'Sent. A reply shows here.');
      sentNote.setAttribute('role', 'status');
      log.appendChild(sentNote);
    } else if (!member && state.awaitingTeam) {
      log.appendChild(el('div', 'note', 'Thanks! A member of our team will reply here soon.'));
    }
    if (!member && c.online === false) log.appendChild(el('div', 'note', 'Chat is offline right now.'));
    log.scrollTop = log.scrollHeight;
  }

  function apply(data) {
    if (!data) return;
    if (data.config) state.config = data.config;
    if (Array.isArray(data.messages)) state.messages = data.messages;
    if (typeof data.awaitingTeam === 'boolean') state.awaitingTeam = data.awaitingTeam;
    if (data.contactSaved) {
      state.contactSaved = true;
      state.awayForm = false;
    }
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
        if (!res.ok) {
          var refused = new Error((data && data.error) || 'Something went wrong. Please try again.');
          refused.status = res.status;
          throw refused;
        }
        return data;
      });
    });
  }

  function refresh() {
    var turn = state.turn;
    return request('GET').then(function (data) {
      if (turn !== state.turn) return; // A message was sent meanwhile, so this answer is out of date.
      if (!state.sendFailed) state.error = '';
      apply(data);
      paint();
    }).catch(function (e) {
      if (turn !== state.turn || state.sendFailed) return;
      state.error = isMemberMode() ? '' : e.message;
      paint();
    });
  }

  function setOpen(open, returnFocus) {
    state.open = open;
    panel.classList.toggle('open', open);
    var l = activeLauncher();
    l.setAttribute('aria-expanded', open ? 'true' : 'false');
    bubble.setAttribute('aria-label', open ? 'Close chat' : 'Open chat');
    if (state.timer) { clearInterval(state.timer); state.timer = null; }
    if (open) {
      state.awayForm = false;
      state.contactError = '';
      state.contactSaved = false;
      refresh();
      state.timer = setInterval(function () { if (!document.hidden && !state.sending) refresh(); }, 5000);
      paint();
      setTimeout(function () { input.focus(); }, 50);
    } else {
      paint();
      if (returnFocus) {
        try { activeLauncher().focus(); } catch (e) { /* ignore */ }
      }
    }
  }

  bubble.addEventListener('click', function () { setOpen(!state.open, false); });
  launch.addEventListener('click', function () { setOpen(true, false); });
  close.addEventListener('click', function () { setOpen(false, true); });
  doneClose.addEventListener('click', function () { setOpen(false, true); });
  input.addEventListener('input', function () { paint(); });
  input.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); form.requestSubmit ? form.requestSubmit() : submit(e); }
  });
  awayLink.addEventListener('click', function () {
    state.awayForm = true;
    state.contactError = '';
    state.error = '';
    paint();
    setTimeout(function () { awayInput.focus(); }, 20);
  });
  awayBack.addEventListener('click', function () {
    state.awayForm = false;
    state.contactError = '';
    paint();
    setTimeout(function () { input.focus(); }, 20);
  });
  awayInput.addEventListener('input', function () {
    state.contactDraft = awayInput.value;
    if (state.contactError) { state.contactError = ''; paint(); }
  });

  function onKey(e) {
    if (e.key === 'Escape' && state.open) {
      e.preventDefault();
      setOpen(false, true);
    }
  }
  panel.addEventListener('keydown', onKey);
  document.addEventListener('keydown', onKey);

  function submit(e) {
    if (e) e.preventDefault();
    var text = input.value.trim();
    if (!text || state.sending) return;
    state.sending = true;
    state.turn += 1;
    state.error = '';
    state.sendFailed = false;
    state.messages = state.messages.concat([{ id: 'pending', from: 'visitor', text: text }]);
    input.value = '';
    paint();
    request('POST', { visitorId: visitorId, text: text })
      .then(function (data) {
        apply(data);
      })
      .catch(function (err) {
        state.sendFailed = true;
        state.error = isMemberMode() ? 'Your message was not sent. It is still here. Try again.' : (err && err.message) || 'Something went wrong. Please try again.';
        state.messages = state.messages.filter(function (m) { return m.id !== 'pending'; });
        input.value = text;
      })
      .then(function () {
        state.sending = false;
        paint();
      });
  }
  form.addEventListener('submit', submit);

  function submitAway(e) {
    if (e) e.preventDefault();
    var value = awayInput.value.trim();
    var unsent = input.value.trim();
    // With a message waiting, the server decides: an urgent message must arrive even when the address has a typing mistake.
    if (!value || (!unsent && !isValidContact(value))) {
      state.contactError = 'Enter an email address or a phone number.';
      paint();
      awayInput.focus();
      return;
    }
    if (state.sending) return;
    state.sending = true;
    state.turn += 1;
    state.contactError = '';
    paint();
    var payload = { visitorId: visitorId, contact: value };
    if (unsent) payload.text = unsent;
    request('POST', payload)
      .then(function (data) {
        input.value = '';
        state.error = '';
        state.sendFailed = false;
        apply(data);
        if (data.contactSaved) awayInput.value = '';
        else state.contactError = 'Enter an email address or a phone number.';
      })
      .catch(function (err) {
        state.contactError = err && err.status === 400 ? err.message : 'Your message was not sent. It is still here. Try again.';
      })
      .then(function () {
        state.sending = false;
        paint();
      });
  }
  awayForm.addEventListener('submit', submitAway);

  function mount() {
    document.body.appendChild(host);
    paint();
    request('GET').then(function (data) {
      state.ready = true;
      apply({ config: data.config });
      paint();
    }).catch(function (e) {
      // A member's chat that is switched off shows nothing on the website.
      state.ready = !(e && e.status === 403 && /not available/i.test(e.message));
      paint();
    });
  }
  if (document.body) mount(); else document.addEventListener('DOMContentLoaded', mount);
})();
