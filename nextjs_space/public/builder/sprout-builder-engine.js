/**
 * NP Sprout Builder Engine  v1.0
 * ─────────────────────────────────────────────────────────────────────────────
 * Self-hosted, zero-dependency page-builder core.
 * Ported and trimmed from Zymplify's builder concepts — only the features
 * NP Sprout needs: section selection, inline text editing, image URL editing,
 * section background colour, duplicate/delete, move-up/down, drag-to-reorder,
 * preview mode and clean HTML export.
 *
 * NOT included (intentionally): CKEditor, NanoScroller, email builder modes,
 * ajaxSubmit image upload, jQuery/jQuery UI.
 *
 * Public API  →  window.SproutBuilderEngine
 *   .init(canvasEl, { onChange? })   Bootstrap; call once after canvas is ready
 *   .destroyEditors()                End all in-progress contenteditable edits
 *   .cleanHouse(containerEl)         Enter preview (hides all edit chrome)
 *   .restoreEdit(containerEl)        Exit preview
 *   .getCleanHTML(containerEl)       Returns save-ready HTML (no engine attrs)
 *   .refreshDrag()                   Re-attach drag handles after addSection
 * ─────────────────────────────────────────────────────────────────────────────
 */
(function (w, d) {
  'use strict';

  /* ── Selectors & type lists ──────────────────────────────────────────────── */
  var SECTION  = '.sprout-section';
  var ELEMENT  = '.sprout-element';          // every editable block inside a section
  var TEXT_TYPES  = ['sprout-mainheading','sprout-heading','sprout-subheading','sprout-paragraph','sprout-button'];
  var IMG_TYPES   = ['sprout-image'];

  /* ── State ───────────────────────────────────────────────────────────────── */
  var _canvas   = null;
  var _toolbar  = null;
  var _selSec   = null;   // selected .sprout-section
  var _selEl    = null;   // selected .element
  var _dragSrc  = null;
  var _onChange = null;
  var _observer = null;
  var _events = null;

  /* ── Helpers ─────────────────────────────────────────────────────────────── */
  function emit() { _onChange && _onChange(); }

  function isText(el) { return TEXT_TYPES.some(function(t){ return el.classList.contains(t); }); }
  function isImg(el)  {
    return IMG_TYPES.some(function(t){ return el.classList.contains(t); })
      || !!el.querySelector('img');
  }

  /* ── Toolbar factory ─────────────────────────────────────────────────────── */
  function buildToolbar() {
    var t = d.createElement('div');
    t.id = 'sprout-toolbar';
    t.className = 'sprout-toolbar';
    t.addEventListener('click', function(e){ e.stopPropagation(); });
    t.addEventListener('mousedown', function(e){ e.stopPropagation(); });
    d.body.appendChild(t);
    return t;
  }

  function btn(action, icon, label, extra) {
    extra = extra || '';
    return '<button class="sbt-btn' + extra + '" data-action="' + action + '" title="' + (label||action) + '">'
      + '<i class="fas ' + icon + '"></i>'
      + (label ? ' <span>' + label + '</span>' : '')
      + '</button>';
  }

  function placeToolbar(anchor) {
    var r = anchor.getBoundingClientRect();
    var top = r.top - 46;
    // If too close to viewport top, flip below
    if (top < 4) top = r.bottom + 4;
    _toolbar.style.top  = top + 'px';
    _toolbar.style.left = Math.max(4, r.left) + 'px';
    _toolbar.style.display = 'flex';
  }

  function repositionToolbar() {
    if (!_selSec || _toolbar.style.display === 'none') return;
    placeToolbar(_selEl || _selSec);
  }

  function hideToolbar() { if (_toolbar) _toolbar.style.display = 'none'; }

  function renderSectionBar(sec) {
    var isFirst = !sec.previousElementSibling || !sec.previousElementSibling.classList.contains('sprout-section');
    var isLast  = !sec.nextElementSibling    || !sec.nextElementSibling.classList.contains('sprout-section');
    _toolbar.innerHTML =
      '<span class="sbt-label"><i class="fas fa-th-large"></i> Section</span>'
      + btn('move-up',   'fa-arrow-up',   '',       isFirst ? ' disabled' : '')
      + btn('move-down', 'fa-arrow-down', '',       isLast  ? ' disabled' : '')
      + btn('duplicate', 'fa-copy',       '')
      + btn('bg',        'fa-fill-drip',  'Bg')
      + btn('delete',    'fa-trash-alt',  'Delete', ' danger');
    _toolbar.querySelectorAll('[data-action]').forEach(function(b) {
      if (!b.classList.contains('disabled'))
        b.addEventListener('click', function(){ onSectionAction(b.dataset.action, sec); });
    });
    placeToolbar(sec);
  }

  function renderElementBar(el) {
    var txt = isText(el), img = isImg(el);
    _toolbar.innerHTML =
      '<span class="sbt-label"><i class="fas fa-cube"></i> Element</span>'
      + (txt ? btn('edit-text',    'fa-pencil-alt', 'Edit')   : '')
      + (img ? btn('edit-img',     'fa-image',      'Image')  : '')
      + btn('duplicate-el', 'fa-copy',      '')
      + btn('delete-el',    'fa-trash-alt', 'Delete', ' danger');
    _toolbar.querySelectorAll('[data-action]').forEach(function(b) {
      b.addEventListener('click', function(){ onElementAction(b.dataset.action, el); });
    });
    placeToolbar(el);
  }

  /* ── Selection ───────────────────────────────────────────────────────────── */
  function selectSection(sec) {
    clearSel();
    _selSec = sec;
    sec.classList.add('sprout-selected');
    renderSectionBar(sec);
  }

  function selectElement(el, sec) {
    clearSel();
    _selSec = sec;
    _selEl  = el;
    sec.classList.add('sprout-selected');
    el.classList.add('sprout-el-selected');
    renderElementBar(el);
  }

  function clearSel() {
    if (_selSec) _selSec.classList.remove('sprout-selected');
    if (_selEl)  _selEl.classList.remove('sprout-el-selected');
    _selSec = null; _selEl = null;
    hideToolbar();
  }

  /* ── Section actions ─────────────────────────────────────────────────────── */
  function onSectionAction(action, sec) {
    switch (action) {
      case 'move-up': {
        var prev = sec.previousElementSibling;
        if (prev && prev.classList.contains('sprout-section')) {
          _canvas.insertBefore(sec, prev);
          selectSection(sec);
        }
        break;
      }
      case 'move-down': {
        var next = sec.nextElementSibling;
        if (next && next.classList.contains('sprout-section')) {
          _canvas.insertBefore(next, sec);
          selectSection(sec);
        }
        break;
      }
      case 'duplicate': {
        var clone = sec.cloneNode(true);
        // Remove drag state from clone; it gets re-attached by refreshDrag
        delete clone.dataset.sproutDrag;
        clone.querySelectorAll('.sprout-drag-handle').forEach(function(h){ h.remove(); });
        sec.after(clone);
        attachDrag(clone);
        break;
      }
      case 'bg': {
        var color = prompt('Section background color (hex or CSS):', sec.style.backgroundColor || '#ffffff');
        if (color !== null) sec.style.backgroundColor = color.trim();
        break;
      }
      case 'delete': {
        if (confirm('Delete this section?')) { sec.remove(); clearSel(); }
        break;
      }
    }
    emit();
  }

  /* ── Element actions ─────────────────────────────────────────────────────── */
  function onElementAction(action, el) {
    switch (action) {
      case 'edit-text':    startEdit(el);    break;
      case 'edit-img':     changeImg(el);    break;
      case 'duplicate-el': { var c = el.cloneNode(true); el.after(c); break; }
      case 'delete-el':    { el.remove(); clearSel(); break; }
    }
    emit();
  }

  /* ── Inline text editing (contenteditable) ───────────────────────────────── */
  function startEdit(el) {
    if (el.isContentEditable) return;
    el.contentEditable = 'true';
    el.addEventListener('paste', function(e) {
      e.preventDefault();
      var text = e.clipboardData.getData('text/plain');
      var selection = w.getSelection();
      if (!selection.rangeCount) return;
      var range = selection.getRangeAt(0);
      range.deleteContents();
      var node = d.createTextNode(text);
      range.insertNode(node);
      range.setStartAfter(node); range.collapse(true);
      selection.removeAllRanges(); selection.addRange(range);
    }, { signal: _events.signal });
    el.classList.add('sprout-editing');
    el.focus();
    // Select all content
    try {
      var range = d.createRange();
      range.selectNodeContents(el);
      var sel = w.getSelection();
      sel.removeAllRanges();
      sel.addRange(range);
    } catch(e) {}
    hideToolbar();

    // Finish editing on click outside
    function finish(e) {
      if (!el.contains(e.target)) {
        stopEdit(el);
        d.removeEventListener('click', finish, true);
      }
    }
    // Delay one frame so the current click isn't caught
    var signal = _events.signal;
    setTimeout(function(){ if (!signal.aborted) d.addEventListener('click', finish, { capture: true, signal: signal }); }, 0);
  }

  function stopEdit(el) {
    if (!el.isContentEditable) return;
    el.contentEditable = 'false';
    el.classList.remove('sprout-editing');
    emit();
  }

  function destroyEditors() {
    if (!_canvas) return;
    _canvas.querySelectorAll('[contenteditable="true"]').forEach(stopEdit);
  }

  /* ── Image URL editing ───────────────────────────────────────────────────── */
  function changeImg(el) {
    var img = el.tagName === 'IMG' ? el : el.querySelector('img');
    var url = prompt('Image URL:', img ? img.src : '');
    if (url === null) return;
    url = url.trim();
    if (!url) return;
    if (!/^https?:\/\//i.test(url) && !/^\/(?!\/)/.test(url)) { alert('Use an https:// image URL or a local image path.'); return; }
    if (img) {
      img.src = url;
    } else {
      var i = d.createElement('img');
      i.src = url; i.alt = ''; i.style.maxWidth = '100%';
      el.appendChild(i);
    }
    emit();
  }

  /* ── Drag-to-reorder sections ────────────────────────────────────────────── */
  function attachDrag(sec) {
    if (sec.dataset.sproutDrag) return;
    sec.dataset.sproutDrag = '1';

    // Inject a visible drag handle at the top-centre of the section
    var handle = d.createElement('div');
    handle.className = 'sprout-drag-handle';
    handle.innerHTML = '<i class="fas fa-grip-horizontal"></i>';
    handle.setAttribute('draggable', 'true');
    handle.title = 'Drag to reorder section';
    sec.insertBefore(handle, sec.firstChild);

    handle.addEventListener('dragstart', function(e) {
      _dragSrc = sec;
      if (_canvas.classList.contains('sprout-no-edit')) { e.preventDefault(); return; }
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', 'sprout-section');
      // Slight delay so the drag image captures before we fade
      setTimeout(function(){ sec.classList.add('sprout-dragging'); }, 0);
    });

    sec.addEventListener('dragover', function(e) {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      if (_dragSrc && _dragSrc !== sec) {
        _canvas.querySelectorAll(SECTION).forEach(function(s){ s.classList.remove('sprout-drag-over'); });
        sec.classList.add('sprout-drag-over');
      }
    });

    sec.addEventListener('drop', function(e) {
      e.preventDefault();
      if (!_dragSrc || _dragSrc === sec) return;
      var r = sec.getBoundingClientRect();
      if (e.clientY < r.top + r.height / 2) _canvas.insertBefore(_dragSrc, sec);
      else _canvas.insertBefore(_dragSrc, sec.nextSibling);
      emit();
    });

    sec.addEventListener('dragend', function() {
      _canvas.querySelectorAll(SECTION).forEach(function(s){
        s.classList.remove('sprout-dragging', 'sprout-drag-over');
      });
      _dragSrc = null;
    });
  }

  function refreshDrag() {
    if (!_canvas) return;
    _canvas.querySelectorAll(SECTION).forEach(attachDrag);
  }

  /* ── Click / double-click handling ──────────────────────────────────────── */
  function onCanvasClick(e) {
    if (!_canvas || _canvas.classList.contains('sprout-no-edit')) return;
    if (e.target.closest('.sprout-drag-handle')) return; // drag handle, not a select
    if (e.target.closest('[contenteditable="true"]')) return; // typing inside an active edit
    // Never follow links / submit forms while editing
    if (e.target.closest('a, button, input[type="submit"]')) e.preventDefault();

    var el  = e.target.closest(ELEMENT);
    var sec = e.target.closest(SECTION);

    if (el && sec) {
      e.stopPropagation();
      selectElement(el, sec);
    } else if (sec) {
      e.stopPropagation();
      selectSection(sec);
    }
  }

  function onCanvasDblClick(e) {
    if (!_canvas || _canvas.classList.contains('sprout-no-edit')) return;
    var el  = e.target.closest(ELEMENT);
    var sec = e.target.closest(SECTION);
    if (el && sec && isText(el)) {
      e.stopPropagation();
      selectElement(el, sec);
      startEdit(el);
    }
  }

  /* ── Preview / clean HTML ────────────────────────────────────────────────── */
  function cleanHouse(containerEl) {
    clearSel();
    destroyEditors();
    if (containerEl) containerEl.classList.add('sprout-no-edit');
  }

  function restoreEdit(containerEl) {
    if (containerEl) containerEl.classList.remove('sprout-no-edit');
  }

  function getCleanHTML(containerEl) {
    destroyEditors();
    var clone = containerEl.cloneNode(true);

    // Strip all builder state classes
    ['sprout-selected','sprout-el-selected','sprout-editing',
     'sprout-dragging','sprout-drag-over','sprout-no-edit']
      .forEach(function(cls) {
        clone.querySelectorAll('.' + cls).forEach(function(el){ el.classList.remove(cls); });
      });

    // Remove drag handles
    clone.querySelectorAll('.sprout-drag-handle').forEach(function(h){ h.remove(); });

    // Remove builder attributes
    clone.querySelectorAll('[draggable]').forEach(function(el){ el.removeAttribute('draggable'); });
    clone.querySelectorAll('[data-sprout-drag]').forEach(function(el){ el.removeAttribute('data-sprout-drag'); });
    clone.querySelectorAll('[contenteditable]').forEach(function(el){ el.removeAttribute('contenteditable'); });

    return clone.innerHTML.trim();
  }

  /* ── Init ────────────────────────────────────────────────────────────────── */
  function destroy() {
    destroyEditors();
    clearSel();
    if (_observer) _observer.disconnect();
    if (_events) _events.abort();
    if (_toolbar) _toolbar.remove();
    _toolbar = null; _canvas = null; _observer = null; _events = null; _onChange = null;
  }

  function init(canvasEl, opts) {
    destroy();
    _events = new AbortController();
    _canvas = typeof canvasEl === 'string' ? d.querySelector(canvasEl) : canvasEl;
    if (!_canvas) { console.error('[NP Sprout Builder] canvas element not found'); return; }

    _onChange = (opts && opts.onChange) || null;
    _toolbar  = d.getElementById('sprout-toolbar') || buildToolbar();

    // Events on the canvas
    _canvas.addEventListener('click',    onCanvasClick,    { capture: true, signal: _events.signal });
    _canvas.addEventListener('dblclick', onCanvasDblClick, { capture: true, signal: _events.signal });

    // Click outside → deselect
    d.addEventListener('click', function(e) {
      if (!_canvas || !_toolbar) return;
      if (!_canvas.contains(e.target) && !_toolbar.contains(e.target)) clearSel();
    }, { signal: _events.signal });

    // Reposition toolbar on scroll & resize
    w.addEventListener('scroll', repositionToolbar, { capture: true, signal: _events.signal });
    w.addEventListener('resize', repositionToolbar, { signal: _events.signal });

    // Auto-attach drag to new sections added after init
    _observer = new MutationObserver(function(muts) {
      muts.forEach(function(m) {
        m.addedNodes.forEach(function(n) {
          if (n.nodeType === 1 && n.classList.contains('sprout-section')) attachDrag(n);
        });
      });
    });
    _observer.observe(_canvas, { childList: true });

    // dragover on canvas root (required for drop to fire in some browsers)
    _canvas.addEventListener('dragover', function(e){ e.preventDefault(); }, { signal: _events.signal });
    _canvas.addEventListener('submit', function(e){
      e.preventDefault();
    }, { capture: true, signal: _events.signal });

    refreshDrag();
    console.log('[NP Sprout Builder] Engine v1.0 ready. Double-click any text block to edit inline.');
  }

  /* ── Public API ──────────────────────────────────────────────────────────── */
  w.SproutBuilderEngine = {
    init:           init,
    destroy:        destroy,
    destroyEditors: destroyEditors,
    cleanHouse:     cleanHouse,
    restoreEdit:    restoreEdit,
    getCleanHTML:   getCleanHTML,
    refreshDrag:    refreshDrag,
  };

})(window, document);
