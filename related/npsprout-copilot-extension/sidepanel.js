// NP Sprout Copilot — side panel. Owns the agent loop: observe the active tab,
// ask the NP Sprout server for one decision, run it (with approval gates), repeat.
// Closing the panel or pressing Stop ends the loop immediately.
(() => {
  const $ = (id) => document.getElementById(id);
  const RISKY = /\b(submit|publish|pay|buy|purchase|place order|checkout|delete|remove|send|confirm|apply|save and (publish|submit)|post)\b/i;
  const MUTATING = new Set(['click', 'type', 'select', 'check', 'fill_form', 'press_key', 'navigate', 'open_tab']);

  const S = {
    server: 'https://npsprout.com', token: '', me: null,
    agents: [], models: [], agentId: 'general', model: '', mode: 'chat',
    conversationId: null, history: [], recent: [], stepNumber: 0,
    running: false, stopFlag: false, pendingGoal: null, lastDecision: null,
    approvalResolver: null, handoffResolver: null,
  };

  // ---------- storage / bootstrap ----------
  const storageGet = (keys) => new Promise((r) => chrome.storage.sync.get(keys, r));
  const storageSet = (obj) => new Promise((r) => chrome.storage.sync.set(obj, r));

  async function loadSettings() {
    const s = await storageGet({ server: 'https://npsprout.com', token: '', agentId: 'general', model: '', mode: 'chat', useScreenshot: true });
    S.server = (s.server || 'https://npsprout.com').replace(/\/$/, ''); S.token = s.token || '';
    S.agentId = s.agentId; S.model = s.model; S.mode = s.mode;
    $('useScreenshot').checked = s.useScreenshot !== false;
    $('serverInput').value = S.server; $('tokenInput').value = S.token;
    setMode(S.mode, false);
  }

  async function api(path, opts = {}) {
    const res = await fetch(S.server + path, {
      ...opts,
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + S.token, ...(opts.headers || {}) },
    });
    let data = null; try { data = await res.json(); } catch { /* empty */ }
    if (!res.ok) { const err = new Error((data && data.error) || `Request failed (${res.status})`); err.status = res.status; err.data = data; throw err; }
    return data;
  }

  async function bootstrap() {
    await loadSettings();
    if (!S.token) { showSetup('Not connected yet.'); return; }
    try {
      const me = await api('/api/copilot/me');
      S.me = me; S.agents = me.agents || []; S.models = me.models || [];
      if (!S.agents.find((a) => a.id === S.agentId)) S.agentId = S.agents[0]?.id || 'general';
      if (!S.models.find((m) => m.id === S.model)) S.model = me.defaultModel || S.models[0]?.id || '';
      renderPickers();
      hideSetup();
      $('disconnect').classList.remove('hidden');
      $('setupStatus').textContent = `Connected as ${me.user.email}${me.user.practiceName ? ' · ' + me.user.practiceName : ''}`;
      if (!me.aiConfigured) addMsg('error', 'The server has no AI key configured. Ask NP Sprout support.');
      if (!$('thread').children.length) renderWelcome();
    } catch (e) {
      if (e.status === 401) { showSetup('This connection key is no longer valid. Connect again from NP Sprout.'); }
      else showSetup(`Could not reach ${S.server}: ${e.message}`);
    }
  }

  function showSetup(msg) { $('setup').classList.remove('hidden'); $('setupStatus').textContent = msg || ''; }
  function hideSetup() { $('setup').classList.add('hidden'); }

  // ---------- UI ----------
  function agent() { return S.agents.find((a) => a.id === S.agentId) || S.agents[0] || { tools: [], approvalTools: [], allowedSites: [], starters: [], maxSteps: 20, name: 'Assistant' }; }
  function modelInfo() { return S.models.find((m) => m.id === S.model) || { vision: false }; }

  function renderPickers() {
    const as = $('agentSelect'); as.innerHTML = '';
    for (const a of S.agents) { const o = document.createElement('option'); o.value = a.id; o.textContent = `${a.icon || ''} ${a.name}`.trim(); as.append(o); }
    as.value = S.agentId;
    const ms = $('modelSelect'); ms.innerHTML = '';
    const groups = { Recommended: [], 'Open source': [], Other: [] };
    for (const m of S.models) (m.recommended ? groups.Recommended : m.id.includes('/') ? groups['Open source'] : groups.Other).push(m);
    for (const [label, list] of Object.entries(groups)) {
      if (!list.length) continue;
      const g = document.createElement('optgroup'); g.label = label;
      for (const m of list) { const o = document.createElement('option'); o.value = m.id; o.textContent = (m.label || m.id) + (m.vision ? '' : ' (text only)'); g.append(o); }
      ms.append(g);
    }
    ms.value = S.model;
    $('useScreenshot').disabled = !modelInfo().vision;
  }

  function renderWelcome() {
    const a = agent();
    const t = $('thread'); t.innerHTML = '';
    const w = document.createElement('div'); w.className = 'welcome';
    w.innerHTML = `<div><b>${esc(a.name)}</b> — ${esc(a.description || '')}</div>`;
    const st = document.createElement('div'); st.className = 'starters';
    for (const s of a.starters || []) { const b = document.createElement('button'); b.textContent = s; b.addEventListener('click', () => { $('input').value = s; send(); }); st.append(b); }
    w.append(st); t.append(w);
  }

  const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  function addMsg(kind, text, extra) {
    const t = $('thread');
    const w = t.querySelector('.welcome'); if (w) w.remove();
    const d = document.createElement('div'); d.className = `msg ${kind}`;
    if (kind === 'action') { d.innerHTML = `<b>Step ${extra?.step ?? ''}</b> · ${esc(extra?.tool || '')} — ${esc(text)}${extra?.result ? `<div>↳ ${esc(extra.result)}</div>` : ''}`; if (extra?.thumb) { const img = document.createElement('img'); img.src = extra.thumb; img.alt = 'Screenshot of the step'; d.append(img); } }
    else d.textContent = text;
    t.append(d); t.scrollTop = t.scrollHeight;
    return d;
  }

  function setMode(mode, persist = true) {
    S.mode = mode;
    for (const b of $('modeSeg').querySelectorAll('button')) b.classList.toggle('active', b.dataset.mode === mode);
    $('input').placeholder = mode === 'chat' ? 'Ask about this page…' : 'Tell me what to do on this page…';
    if (persist) storageSet({ mode });
  }

  function setBusy(on, text) {
    $('status').classList.toggle('hidden', !on);
    if (text) $('statusText').textContent = text;
    $('sendBtn').disabled = on;
  }

  // ---------- tab access ----------
  async function activeTab() {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    return tab || null;
  }
  function readable(tab) { return tab && tab.url && /^(https?|file):/.test(tab.url) && !/^https:\/\/chrome(web)?store\.google\.com/.test(tab.url); }

  async function ensureContent(tabId) {
    try { const r = await chrome.tabs.sendMessage(tabId, { type: 'NPCP_PING' }); if (r && r.ok) return true; } catch { /* inject */ }
    await chrome.scripting.executeScript({ target: { tabId }, files: ['content.js'] });
    return true;
  }

  async function screenshot(tab) {
    try {
      const dataUrl = await chrome.tabs.captureVisibleTab(tab.windowId, { format: 'jpeg', quality: 70 });
      const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = dataUrl; });
      const scale = Math.min(1, 1024 / img.width);
      const c = document.createElement('canvas'); c.width = Math.round(img.width * scale); c.height = Math.round(img.height * scale);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      let q = 0.7; let out = c.toDataURL('image/jpeg', q);
      while (out.length > 1_400_000 && q > 0.3) { q -= 0.15; out = c.toDataURL('image/jpeg', q); }
      return out;
    } catch { return undefined; }
  }

  async function observe() {
    const tab = await activeTab();
    if (!tab) return { tab: null, observation: { text: 'No active tab.' } };
    $('context').textContent = `Looking at: ${tab.title || tab.url || ''}`;
    if (!readable(tab)) return { tab, observation: { url: tab.url, title: tab.title, elements: [], text: 'This page cannot be read by extensions (browser page or store).' } };
    try {
      await ensureContent(tab.id);
      const r = await chrome.tabs.sendMessage(tab.id, { type: 'NPCP_OBSERVE', max: 220 });
      const obs = (r && r.observation) || { url: tab.url, title: tab.title, text: r?.error || 'Could not read the page.' };
      if (!obs.blocked && $('useScreenshot').checked && modelInfo().vision) obs.screenshot = await screenshot(tab);
      return { tab, observation: obs };
    } catch (e) {
      return { tab, observation: { url: tab.url, title: tab.title, elements: [], text: `Could not read the page: ${e.message}` } };
    }
  }

  function waitForLoad(tabId, ms = 10000) {
    return new Promise((resolve) => {
      let done = false;
      const finish = () => { if (done) return; done = true; chrome.tabs.onUpdated.removeListener(onUpd); resolve(); };
      const onUpd = (id, info) => { if (id === tabId && info.status === 'complete') finish(); };
      chrome.tabs.onUpdated.addListener(onUpd);
      setTimeout(finish, ms);
      chrome.tabs.get(tabId).then((t) => { if (t.status === 'complete') setTimeout(finish, 300); }).catch(finish);
    });
  }

  async function execute(tab, decision) {
    const { tool, params } = decision;
    if (tool === 'navigate') {
      if (params.url === 'back') { await chrome.tabs.goBack(tab.id); } else { await chrome.tabs.update(tab.id, { url: String(params.url) }); }
      await new Promise((r) => setTimeout(r, 500)); await waitForLoad(tab.id);
      return 'Navigated.';
    }
    if (tool === 'open_tab') { await chrome.tabs.create({ url: String(params.url), active: true }); await new Promise((r) => setTimeout(r, 1500)); return 'Opened a new tab.'; }
    if (!readable(tab)) throw new Error('This page cannot be controlled by extensions.');
    await ensureContent(tab.id);
    const r = await chrome.tabs.sendMessage(tab.id, { type: 'NPCP_ACT', action: { tool, params } });
    if (!r || !r.ok) throw new Error((r && r.error) || 'Action failed');
    await new Promise((res) => setTimeout(res, 700));
    await waitForLoad(tab.id, 6000);
    return r.result || 'Done.';
  }

  // ---------- approval ----------
  async function describeElement(tab, elementId) {
    try { const r = await chrome.tabs.sendMessage(tab.id, { type: 'NPCP_DESCRIBE', elementId }); return r && r.ok ? r : null; } catch { return null; }
  }

  async function needsApproval(tab, decision, observation) {
    const a = agent();
    if ((a.approvalTools || []).includes(decision.tool)) return true;
    if (decision.tool === 'fill_form') return true;
    const p = decision.params || {};
    const el = observation.elements?.find((e) => e.id === p.elementId) || (p.elementId !== undefined ? await describeElement(tab, p.elementId) : null);
    const name = el?.name || '';
    if (decision.tool === 'click' && RISKY.test(name)) return true;
    if (decision.tool === 'type' && typeof p.value === 'string' && p.value.endsWith('\n')) return true;
    if (decision.tool === 'press_key' && (p.key || 'Enter') === 'Enter') return true;
    return false;
  }

  function askApproval(decision) {
    $('approvalText').textContent = decision.text || `${decision.tool}`;
    const shown = { tool: decision.tool, ...decision.params };
    $('approvalParams').textContent = JSON.stringify(shown, null, 1).slice(0, 1500);
    $('approval').classList.remove('hidden');
    return new Promise((resolve) => { S.approvalResolver = resolve; });
  }
  function closeApproval(choice) { $('approval').classList.add('hidden'); const r = S.approvalResolver; S.approvalResolver = null; if (r) r(choice); }
  $('approveBtn').addEventListener('click', () => closeApproval('approve'));
  $('skipBtn').addEventListener('click', () => closeApproval('skip'));
  $('approveStopBtn').addEventListener('click', () => { S.stopFlag = true; closeApproval('stop'); });

  function askHandoff(text) {
    $('handoffText').textContent = text;
    $('handoff').classList.remove('hidden');
    return new Promise((resolve) => { S.handoffResolver = resolve; });
  }
  function closeHandoff(choice) { $('handoff').classList.add('hidden'); const r = S.handoffResolver; S.handoffResolver = null; if (r) r(choice); }
  $('continueBtn').addEventListener('click', () => closeHandoff('continue'));
  $('handoffStopBtn').addEventListener('click', () => { S.stopFlag = true; closeHandoff('stop'); });

  function siteAllowed(url) {
    const a = agent(); const pats = a.allowedSites || [];
    if (!pats.length || !url) return true;
    return pats.some((p) => { const re = new RegExp('^' + p.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*') + '$'); return re.test(url); });
  }

  function logAction(entry) {
    api('/api/copilot/log', { method: 'POST', body: JSON.stringify({ entries: [entry] }) }).catch(() => {});
  }

  // ---------- the loop ----------
  async function run(goal) {
    if (S.running) return;
    S.running = true; S.stopFlag = false; S.recent = []; S.stepNumber = 0;
    const a = agent();
    const maxSteps = S.mode === 'agent' ? (a.maxSteps || 20) : 6;
    let lastSig = ''; let repeats = 0;
    try {
      while (!S.stopFlag) {
        setBusy(true, S.stepNumber === 0 ? 'Looking at the page…' : `Step ${S.stepNumber + 1}: looking at the page…`);
        const { tab, observation } = await observe();
        if (S.stopFlag) break;
        setBusy(true, 'Thinking…');
        let res;
        try {
          res = await api('/api/copilot/step', { method: 'POST', body: JSON.stringify({
            agentId: S.agentId, model: S.model, conversationId: S.conversationId || undefined, goal,
            history: S.history.slice(-24), recent: S.recent.slice(-12), stepNumber: S.stepNumber, observation, mode: S.mode,
          }) });
        } catch (e) {
          if (e.status === 401) { showSetup('Connection expired. Connect again from NP Sprout.'); break; }
          addMsg('error', `The assistant could not answer: ${e.message}`); break;
        }
        if (res.conversationId) S.conversationId = res.conversationId;
        const d = res.decision; S.lastDecision = d;
        if (S.stopFlag) break;
        if (d.type === 'say' || d.type === 'done' || d.type === 'ask') {
          if (d.text) { addMsg('assistant', d.text); S.history.push({ role: 'assistant', content: d.text }); }
          break;
        }
        if (d.type === 'handoff') {
          addMsg('assistant', d.text); S.history.push({ role: 'assistant', content: d.text });
          setBusy(false);
          const choice = await askHandoff(d.text);
          if (choice !== 'continue' || S.stopFlag) break;
          S.recent.push({ step: S.stepNumber, tool: 'wait', params: {}, result: 'The user finished the manual step and asked you to continue.' });
          S.stepNumber++; continue;
        }
        if (d.type === 'action') {
          const sig = d.tool + JSON.stringify(d.params || {});
          repeats = sig === lastSig ? repeats + 1 : 0; lastSig = sig;
          if (repeats >= 2) { addMsg('error', 'I seem to be repeating the same step without progress, so I stopped. Tell me how to proceed.'); break; }
          const url = observation.url || tab?.url;
          if (MUTATING.has(d.tool) && !siteAllowed(url) && d.tool !== 'navigate' && d.tool !== 'open_tab') {
            addMsg('error', `${a.name} is not allowed to act on this site. Switch to the General Assistant or open the right page.`);
            logAction({ conversationId: S.conversationId, agentId: S.agentId, url, tool: d.tool, params: d.params, outcome: 'blocked: site not allowed' });
            break;
          }
          let outcome;
          if (await needsApproval(tab, d, observation)) {
            setBusy(false);
            const choice = await askApproval(d);
            if (choice === 'stop' || S.stopFlag) { logAction({ conversationId: S.conversationId, agentId: S.agentId, url, tool: d.tool, params: d.params, outcome: 'stopped by user' }); break; }
            if (choice === 'skip') {
              outcome = 'The user skipped this step. Do not retry it; ask or choose another way.';
              addMsg('action', d.text, { step: S.stepNumber + 1, tool: d.tool, result: 'Skipped by you' });
              S.recent.push({ step: S.stepNumber, tool: d.tool, params: d.params, result: outcome });
              logAction({ conversationId: S.conversationId, agentId: S.agentId, url, tool: d.tool, params: d.params, outcome: 'skipped by user' });
              S.stepNumber++; continue;
            }
          }
          setBusy(true, `Step ${S.stepNumber + 1}: ${d.tool}…`);
          const thumb = observation.screenshot ? await thumbnail(observation.screenshot) : undefined;
          try { outcome = await execute(tab, d); }
          catch (e) { outcome = `Failed: ${e.message}`; }
          addMsg('action', d.text, { step: S.stepNumber + 1, tool: d.tool, result: outcome, thumb });
          S.recent.push({ step: S.stepNumber, tool: d.tool, params: d.params, result: outcome.slice(0, 600) });
          logAction({ conversationId: S.conversationId, agentId: S.agentId, url, tool: d.tool, params: d.params, outcome: outcome.slice(0, 400) });
          S.stepNumber++;
          if (S.stepNumber >= maxSteps) { addMsg('system', `Reached the ${maxSteps}-step limit for this request. Say "continue" to keep going.`); break; }
          continue;
        }
        addMsg('error', 'Unexpected reply from the assistant.'); break;
      }
      if (S.stopFlag) addMsg('system', 'Stopped.');
    } finally {
      S.running = false; setBusy(false);
      $('approval').classList.add('hidden'); $('handoff').classList.add('hidden');
    }
  }

  async function thumbnail(dataUrl) {
    try {
      const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = dataUrl; });
      const c = document.createElement('canvas'); const s = 240 / img.width; c.width = 240; c.height = Math.round(img.height * s);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', 0.6);
    } catch { return undefined; }
  }

  async function send() {
    const text = $('input').value.trim();
    if (!text || S.running) return;
    if (!S.token) { showSetup('Connect to NP Sprout first.'); return; }
    $('input').value = '';
    addMsg('user', text); S.history.push({ role: 'user', content: text });
    await run(text);
  }

  // ---------- history ----------
  async function openHistory() {
    $('history').classList.remove('hidden');
    const ul = $('historyList'); ul.innerHTML = '<li class="meta">Loading…</li>';
    try {
      const { conversations } = await api('/api/copilot/conversations');
      ul.innerHTML = '';
      if (!conversations.length) ul.innerHTML = '<li class="meta">No conversations yet.</li>';
      for (const c of conversations) {
        const li = document.createElement('li');
        const b = document.createElement('button'); b.className = 'open'; b.innerHTML = `${esc(c.title || 'Untitled')}<div class="meta">${esc(c.agentId)} · ${esc(c.model || '')} · ${new Date(c.updatedAt).toLocaleString()}</div>`;
        b.addEventListener('click', () => loadConversation(c.id));
        const del = document.createElement('button'); del.className = 'link'; del.textContent = 'Delete';
        del.addEventListener('click', async () => { await api(`/api/copilot/conversations?id=${encodeURIComponent(c.id)}`, { method: 'DELETE' }); li.remove(); });
        li.append(b, del); ul.append(li);
      }
    } catch (e) { ul.innerHTML = `<li class="meta">${esc(e.message)}</li>`; }
  }
  async function loadConversation(id) {
    const { conversation } = await api(`/api/copilot/conversations?id=${encodeURIComponent(id)}`);
    newChat(false);
    S.conversationId = conversation.id;
    if (S.agents.find((a) => a.id === conversation.agentId)) { S.agentId = conversation.agentId; $('agentSelect').value = S.agentId; }
    for (const m of conversation.messages) {
      if (m.role === 'user' || m.role === 'assistant') { S.history.push({ role: m.role, content: m.content }); if (m.role === 'assistant' && m.meta?.type === 'action') addMsg('action', m.content, { step: (m.meta.step ?? 0) + 1, tool: m.meta.tool }); else addMsg(m.role, m.content); }
    }
    $('history').classList.add('hidden');
  }
  function newChat(render = true) {
    S.conversationId = null; S.history = []; S.recent = []; S.stepNumber = 0;
    $('thread').innerHTML = ''; if (render) renderWelcome();
  }

  // ---------- events ----------
  $('composer').addEventListener('submit', (e) => { e.preventDefault(); send(); });
  $('input').addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } });
  $('stopBtn').addEventListener('click', () => { S.stopFlag = true; setBusy(true, 'Stopping…'); closeApproval('stop'); closeHandoff('stop'); });
  $('newChat').addEventListener('click', () => { if (!S.running) newChat(); });
  $('historyBtn').addEventListener('click', () => { if ($('history').classList.contains('hidden')) openHistory(); else $('history').classList.add('hidden'); });
  $('closeHistory').addEventListener('click', () => $('history').classList.add('hidden'));
  $('settingsBtn').addEventListener('click', () => $('setup').classList.toggle('hidden'));
  $('saveSettings').addEventListener('click', async () => {
    const server = $('serverInput').value.trim().replace(/\/$/, '') || 'https://npsprout.com';
    const token = $('tokenInput').value.trim();
    await storageSet({ server, token }); await bootstrap();
  });
  $('openConnect').addEventListener('click', () => { const server = $('serverInput').value.trim().replace(/\/$/, '') || 'https://npsprout.com'; chrome.tabs.create({ url: server + '/copilot/connect' }); });
  $('disconnect').addEventListener('click', async () => {
    try { await api('/api/copilot/connect', { method: 'DELETE' }); } catch { /* already gone */ }
    await storageSet({ token: '' }); S.token = ''; S.me = null; $('tokenInput').value = ''; $('disconnect').classList.add('hidden');
    showSetup('Disconnected.');
  });
  $('agentSelect').addEventListener('change', (e) => { S.agentId = e.target.value; storageSet({ agentId: S.agentId }); if (!S.running && !S.history.length) renderWelcome(); });
  $('modelSelect').addEventListener('change', (e) => { S.model = e.target.value; storageSet({ model: S.model }); $('useScreenshot').disabled = !modelInfo().vision; });
  $('useScreenshot').addEventListener('change', (e) => storageSet({ useScreenshot: e.target.checked }));
  for (const b of $('modeSeg').querySelectorAll('button')) b.addEventListener('click', () => setMode(b.dataset.mode));
  chrome.runtime.onMessage.addListener((msg) => { if (msg && msg.type === 'NPCP_SETTINGS_CHANGED') bootstrap(); });
  chrome.tabs.onActivated.addListener(async () => { const t = await activeTab(); if (t) $('context').textContent = `Looking at: ${t.title || t.url || ''}`; });
  chrome.tabs.onUpdated.addListener(async (_id, info, tab) => { if (info.title && tab.active) $('context').textContent = `Looking at: ${tab.title || tab.url || ''}`; });

  bootstrap();
  activeTab().then((t) => { if (t) $('context').textContent = `Looking at: ${t.title || t.url || ''}`; });
})();
