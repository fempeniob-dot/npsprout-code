// NP Sprout Copilot — page script. Builds the element map the model reasons
// about and performs one browser action at a time. Injected on demand.
(() => {
  if (window.__npcp) return;
  const BLOCKED_HOSTS = ['mychart', 'epic.com', 'athenahealth', 'athenanet', 'cerner', 'eclinicalworks', 'practicefusion', 'simplepractice', 'therapynotes', 'kareo', 'tebra', 'drchrono', 'advancedmd', 'nextgen', 'allscripts', 'veradigm', 'elationhealth', 'elationemr', 'charmhealth', 'gethealthie', 'jane.app', 'kipuhealth', 'valant', 'sessionshealth', 'theranest', 'intakeq', 'ehr', 'emr'];
  const SENSITIVE_FIELD = /password|passcode|card.?number|cardnumber|cc-?num|cvv|cvc|security.?code|ssn|social.?security|routing|account.?number|iban/i;
  const state = { els: [] };
  window.__npcp = state;

  const clip = (s, n) => (s || '').replace(/\s+/g, ' ').trim().slice(0, n);

  function isBlockedHost() {
    const h = location.hostname.toLowerCase();
    return BLOCKED_HOSTS.some((b) => h === b || h.includes(b + '.') || h.includes('.' + b) || h.split('.').includes(b));
  }

  function visible(el) {
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return false;
    const cs = getComputedStyle(el);
    if (cs.visibility === 'hidden' || cs.display === 'none' || cs.opacity === '0') return false;
    return true;
  }
  function inViewport(el) {
    const r = el.getBoundingClientRect();
    return r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth;
  }
  function labelFor(el) {
    if (el.id) { const l = document.querySelector(`label[for="${CSS.escape(el.id)}"]`); if (l) return l.innerText; }
    const p = el.closest('label'); if (p) return p.innerText;
    return '';
  }
  function nameOf(el) {
    const aria = el.getAttribute('aria-label'); if (aria) return clip(aria, 120);
    const lb = el.getAttribute('aria-labelledby');
    if (lb) { const t = lb.split(/\s+/).map((id) => document.getElementById(id)?.innerText || '').join(' '); if (t.trim()) return clip(t, 120); }
    const tag = el.tagName.toLowerCase();
    if (tag === 'input' || tag === 'textarea' || tag === 'select') {
      return clip(labelFor(el) || el.placeholder || el.name || el.title || (el.type === 'submit' || el.type === 'button' ? el.value : ''), 120);
    }
    const img = el.querySelector('img[alt]'); const txt = clip(el.innerText || el.textContent, 120);
    return txt || clip(img?.alt || el.title || el.getAttribute('name') || '', 120);
  }
  function roleOf(el) {
    const r = el.getAttribute('role'); if (r) return r;
    const tag = el.tagName.toLowerCase();
    if (tag === 'a') return 'link';
    if (tag === 'button') return 'button';
    if (tag === 'select') return 'select';
    if (tag === 'textarea') return 'textarea';
    if (tag === 'input') { const t = (el.type || 'text').toLowerCase(); if (t === 'submit' || t === 'button' || t === 'reset') return 'button'; if (t === 'checkbox' || t === 'radio') return t; return 'input'; }
    if (el.isContentEditable) return 'textbox';
    return 'clickable';
  }

  const SELECTOR = 'a[href], button, input:not([type=hidden]), select, textarea, summary, [role=button], [role=link], [role=checkbox], [role=radio], [role=tab], [role=menuitem], [role=option], [role=combobox], [role=switch], [role=textbox], [contenteditable="true"], [onclick], [tabindex]:not([tabindex="-1"])';

  function observe(opts) {
    const base = { url: location.href, title: clip(document.title, 300) };
    if (isBlockedHost()) return { ...base, blocked: `patient record system (${location.hostname})` };
    const all = Array.from(document.querySelectorAll(SELECTOR)).filter(visible);
    const seen = new Set();
    const items = [];
    for (const el of all) {
      if (seen.has(el)) continue;
      // Skip wrappers whose only interactive content is a nested control.
      if (el.matches('[tabindex], [onclick]') && el.querySelector(SELECTOR)) continue;
      seen.add(el);
      items.push({ el, vp: inViewport(el) });
    }
    items.sort((a, b) => Number(b.vp) - Number(a.vp));
    const max = (opts && opts.max) || 220;
    state.els = [];
    const elements = [];
    for (const { el } of items.slice(0, max)) {
      const id = state.els.push(el) - 1;
      const tag = el.tagName.toLowerCase();
      const e = { id, role: roleOf(el) };
      const name = nameOf(el); if (name) e.name = name;
      if (tag === 'input') {
        e.type = (el.type || 'text').toLowerCase();
        if (e.type === 'checkbox' || e.type === 'radio') e.checked = !!el.checked;
        else if (e.type !== 'password' && el.value) e.value = clip(el.value, 120);
      } else if (tag === 'textarea') { if (el.value) e.value = clip(el.value, 120); }
      else if (tag === 'select') { const o = el.options[el.selectedIndex]; if (o) e.value = clip(o.text, 80); }
      else if (el.isContentEditable && el.innerText) e.value = clip(el.innerText, 120);
      if (el.getAttribute('aria-checked')) e.checked = el.getAttribute('aria-checked') === 'true';
      if (el.disabled || el.getAttribute('aria-disabled') === 'true') e.disabled = true;
      if (tag === 'a' && el.href && !el.href.startsWith('javascript:')) e.href = clip(el.href, 300);
      elements.push(e);
    }
    const text = clip((document.querySelector('main') || document.body).innerText, 6000);
    const selection = clip(String(getSelection && getSelection()), 4000) || undefined;
    const scroll = { y: scrollY, height: Math.max(document.body.scrollHeight, document.documentElement.scrollHeight), viewport: innerHeight };
    return { ...base, elements, text, selection, scroll };
  }

  function getEl(id) {
    const el = state.els[Number(id)];
    if (!el || !el.isConnected) throw new Error(`Element [${id}] is no longer on the page. Observe again.`);
    return el;
  }
  function flash(el, color) {
    const prev = el.style.outline; el.style.outline = `3px solid ${color || '#16a34a'}`; el.style.outlineOffset = '2px';
    setTimeout(() => { el.style.outline = prev; }, 900);
  }
  function setNativeValue(el, value) {
    const proto = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
    if (setter) setter.call(el, value); else el.value = value;
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  }
  function isSensitive(el) {
    const t = (el.type || '').toLowerCase();
    if (t === 'password') return true;
    const ac = (el.getAttribute('autocomplete') || '').toLowerCase();
    if (ac.startsWith('cc-') || ac === 'new-password' || ac === 'current-password') return true;
    const hay = [el.name, el.id, el.placeholder, el.getAttribute('aria-label'), labelFor(el)].join(' ');
    return SENSITIVE_FIELD.test(hay);
  }
  function pressKey(target, key) {
    const map = { Enter: 13, Escape: 27, Tab: 9, ArrowDown: 40, ArrowUp: 38, Backspace: 8 };
    const init = { key, code: key, keyCode: map[key] || 0, which: map[key] || 0, bubbles: true, cancelable: true };
    const t = target || document.activeElement || document.body;
    const notCancelled = t.dispatchEvent(new KeyboardEvent('keydown', init));
    t.dispatchEvent(new KeyboardEvent('keypress', init));
    t.dispatchEvent(new KeyboardEvent('keyup', init));
    if (key === 'Enter' && notCancelled && t.form && (t.tagName === 'INPUT')) {
      // Browsers submit single-field forms on Enter; emulate via the submit button when present.
      const btn = t.form.querySelector('button[type=submit], input[type=submit], button:not([type])');
      if (btn) btn.click(); else t.form.requestSubmit?.();
    }
  }
  function typeInto(el, value) {
    if (isSensitive(el)) throw new Error('Refused: this looks like a password, card or ID field. Please fill it yourself.');
    el.scrollIntoView({ block: 'center' }); flash(el, '#2563eb'); el.focus();
    let v = String(value ?? ''); const enter = v.endsWith('\n'); if (enter) v = v.replace(/\n$/, '');
    if (el.isContentEditable) {
      el.focus(); document.execCommand('selectAll', false, null); document.execCommand('insertText', false, v);
    } else setNativeValue(el, v);
    if (enter) pressKey(el, 'Enter');
    return `Typed into "${nameOf(el) || el.tagName.toLowerCase()}"${enter ? ' and pressed Enter' : ''}.`;
  }

  async function act(a) {
    const p = a.params || {};
    switch (a.tool) {
      case 'click': { const el = getEl(p.elementId); el.scrollIntoView({ block: 'center' }); flash(el); el.focus?.(); el.click(); return `Clicked "${nameOf(el) || el.tagName.toLowerCase()}".`; }
      case 'type': return typeInto(getEl(p.elementId), p.value);
      case 'fill_form': {
        const out = [];
        for (const f of p.fields || []) { try { out.push(typeInto(getEl(f.elementId), f.value)); } catch (e) { out.push(`[${f.elementId}] ${e.message}`); } }
        return out.join(' ');
      }
      case 'select': {
        const el = getEl(p.elementId); el.scrollIntoView({ block: 'center' }); flash(el);
        if (el.tagName === 'SELECT') {
          const want = String(p.value ?? '').trim().toLowerCase();
          const opt = Array.from(el.options).find((o) => o.text.trim().toLowerCase() === want || o.value.toLowerCase() === want) || Array.from(el.options).find((o) => o.text.toLowerCase().includes(want));
          if (!opt) throw new Error(`No option matching "${p.value}". Options: ${Array.from(el.options).slice(0, 30).map((o) => o.text.trim()).join(' | ')}`);
          el.value = opt.value; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true }));
          return `Selected "${opt.text.trim()}".`;
        }
        el.click(); return 'Opened the dropdown; pick the option by clicking it in the next step.';
      }
      case 'check': {
        const el = getEl(p.elementId); const want = String(p.value ?? 'true') !== 'false';
        const cur = el.checked ?? el.getAttribute('aria-checked') === 'true';
        if (cur !== want) { flash(el); el.click(); }
        return want ? 'Checked.' : 'Unchecked.';
      }
      case 'scroll': {
        if (p.elementId !== undefined && p.elementId !== null) { getEl(p.elementId).scrollIntoView({ block: 'center', behavior: 'instant' }); return 'Scrolled to the element.'; }
        const d = p.direction || 'down';
        if (d === 'top') scrollTo(0, 0); else if (d === 'bottom') scrollTo(0, document.body.scrollHeight); else scrollBy(0, (d === 'up' ? -1 : 1) * innerHeight * 0.85);
        return `Scrolled ${d}.`;
      }
      case 'wait': {
        const needle = String(p.value || '').toLowerCase(); const until = Date.now() + 8000;
        while (Date.now() < until) { if (!needle || document.body.innerText.toLowerCase().includes(needle)) return needle ? `"${p.value}" is now on the page.` : 'Waited.'; await new Promise((r) => setTimeout(r, 400)); }
        return `Waited 8s but "${p.value}" did not appear.`;
      }
      case 'press_key': { pressKey(document.activeElement, p.key || 'Enter'); return `Pressed ${p.key || 'Enter'}.`; }
      case 'extract': {
        const q = String(p.query || '').toLowerCase().split(/\W+/).filter((w) => w.length > 3);
        const text = (document.querySelector('main') || document.body).innerText;
        const paras = text.split(/\n+/).map((s) => s.trim()).filter(Boolean);
        const hits = q.length ? paras.filter((s) => q.some((w) => s.toLowerCase().includes(w))) : paras;
        return 'Extracted: ' + clip((hits.length ? hits : paras).join('\n'), 560);
      }
      case 'highlight': {
        const el = getEl(p.elementId); el.scrollIntoView({ block: 'center' });
        const r = el.getBoundingClientRect();
        const box = document.createElement('div');
        box.style.cssText = `position:fixed;z-index:2147483647;pointer-events:none;border:3px solid #16a34a;border-radius:8px;box-shadow:0 0 0 9999px rgba(0,0,0,.35);left:${r.left - 6}px;top:${r.top - 6}px;width:${r.width + 12}px;height:${r.height + 12}px;transition:opacity .3s`;
        const tip = document.createElement('div');
        tip.textContent = String(p.value || 'Here');
        tip.style.cssText = `position:fixed;z-index:2147483647;pointer-events:none;background:#16a34a;color:#fff;font:600 13px system-ui;padding:6px 10px;border-radius:6px;max-width:260px;left:${Math.min(r.left, innerWidth - 280)}px;top:${r.bottom + 10 > innerHeight - 40 ? r.top - 40 : r.bottom + 10}px`;
        document.body.append(box, tip);
        setTimeout(() => { box.style.opacity = '0'; tip.style.opacity = '0'; setTimeout(() => { box.remove(); tip.remove(); }, 400); }, 6000);
        return 'Highlighted the element for the user.';
      }
      default: throw new Error(`Unknown page action ${a.tool}`);
    }
  }

  chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (!msg || typeof msg !== 'object') return false;
    if (msg.type === 'NPCP_PING') { sendResponse({ ok: true }); return false; }
    if (msg.type === 'NPCP_OBSERVE') { try { sendResponse({ ok: true, observation: observe(msg) }); } catch (e) { sendResponse({ ok: false, error: e.message }); } return false; }
    if (msg.type === 'NPCP_ACT') {
      act(msg.action).then((result) => sendResponse({ ok: true, result })).catch((e) => sendResponse({ ok: false, error: e.message || String(e) }));
      return true;
    }
    if (msg.type === 'NPCP_DESCRIBE') {
      try { const el = getEl(msg.elementId); sendResponse({ ok: true, name: nameOf(el), role: roleOf(el) }); } catch (e) { sendResponse({ ok: false, error: e.message }); }
      return false;
    }
    return false;
  });
})();
