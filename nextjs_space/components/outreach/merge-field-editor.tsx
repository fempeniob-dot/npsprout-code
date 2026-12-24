'use client';

/**
 * MergeFieldEditor — a friendly, no-code editor for outreach copy.
 *
 * Instead of showing raw `{{my_name}}` merge tags (which intimidate non-technical
 * users), fields render as labelled “blocks” (pills). A palette of draggable blocks
 * sits above the editor; users drag a block into the message or click it to drop it
 * at the cursor. Internally the value is still plain text with `{{token}}` tags, so
 * the server-side resolver (lib/outreach/render.ts) is unchanged.
 */

import { useEffect, useRef } from 'react';
import { cn } from '@/lib/utils';
import { MERGE_FIELDS, MERGE_FIELD_MAP, fieldLabel, fieldHint, type MergeFieldDef } from '@/lib/outreach/merge-fields';

const TOKEN_RE = /\{\{\s*([a-zA-Z_][\w]*)\s*(?:\|\s*([^}]*?))?\s*\}\}/g;
const DT_TYPE = 'text/mf-field';

function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function pillHtml(key: string, fallback?: string): string {
  const label = fieldLabel(key);
  const fb = fallback ? ` data-fallback="${escapeHtml(fallback).replace(/"/g, '&quot;')}"` : '';
  const title = escapeHtml(fieldHint(key));
  return `<span class="mf-pill" contenteditable="false" data-token="${escapeHtml(key)}"${fb} title="Becomes: ${title}">${escapeHtml(label)}</span>`;
}

function valueToHtml(value: string, singleLine: boolean): string {
  const text = value ?? '';
  let html = '';
  let last = 0;
  let m: RegExpExecArray | null;
  TOKEN_RE.lastIndex = 0;
  while ((m = TOKEN_RE.exec(text))) {
    html += escapeHtml(text.slice(last, m.index));
    html += pillHtml(m[1], m[2]);
    last = m.index + m[0].length;
  }
  html += escapeHtml(text.slice(last));
  html = singleLine ? html.replace(/\n/g, ' ') : html.replace(/\n/g, '<br>');
  return html;
}

function serialize(root: HTMLElement, singleLine: boolean): string {
  let out = '';
  const walk = (node: Node) => {
    node.childNodes.forEach((child) => {
      if (child.nodeType === Node.TEXT_NODE) {
        out += child.textContent || '';
      } else if (child.nodeType === Node.ELEMENT_NODE) {
        const el = child as HTMLElement;
        const token = el.getAttribute('data-token');
        if (token) {
          const fb = el.getAttribute('data-fallback');
          out += `{{${token}${fb ? `|${fb}` : ''}}}`;
        } else if (el.tagName === 'BR') {
          out += '\n';
        } else if (el.tagName === 'DIV' || el.tagName === 'P') {
          if (out && !out.endsWith('\n')) out += '\n';
          walk(el);
        } else {
          walk(el);
        }
      }
    });
  };
  walk(root);
  out = out.replace(/\u00A0/g, ' ');
  if (singleLine) out = out.replace(/\s*\n\s*/g, ' ');
  return out;
}

function caretRangeFromPoint(x: number, y: number): Range | null {
  const doc = document as Document & {
    caretRangeFromPoint?: (x: number, y: number) => Range | null;
    caretPositionFromPoint?: (x: number, y: number) => { offsetNode: Node; offset: number } | null;
  };
  if (doc.caretRangeFromPoint) return doc.caretRangeFromPoint(x, y);
  if (doc.caretPositionFromPoint) {
    const p = doc.caretPositionFromPoint(x, y);
    if (p) {
      const r = document.createRange();
      r.setStart(p.offsetNode, p.offset);
      r.collapse(true);
      return r;
    }
  }
  return null;
}

function placeCaretEnd(el: HTMLElement) {
  const r = document.createRange();
  r.selectNodeContents(el);
  r.collapse(false);
  const sel = window.getSelection();
  sel?.removeAllRanges();
  sel?.addRange(r);
}

function insertNodeAtCaret(editor: HTMLElement, node: Node) {
  const sel = window.getSelection();
  let range: Range;
  if (sel && sel.rangeCount && editor.contains(sel.anchorNode)) {
    range = sel.getRangeAt(0);
  } else {
    range = document.createRange();
    range.selectNodeContents(editor);
    range.collapse(false);
  }
  range.deleteContents();
  range.insertNode(node);
  // A non-breaking space after the pill gives the caret somewhere to land.
  const space = document.createTextNode('\u00A0');
  node.parentNode?.insertBefore(space, node.nextSibling);
  const after = document.createRange();
  after.setStartAfter(space);
  after.collapse(true);
  sel?.removeAllRanges();
  sel?.addRange(after);
}

function makePill(field: MergeFieldDef): HTMLSpanElement {
  const span = document.createElement('span');
  span.className = 'mf-pill';
  span.setAttribute('contenteditable', 'false');
  span.setAttribute('data-token', field.key);
  if (field.defaultFallback) span.setAttribute('data-fallback', field.defaultFallback);
  span.setAttribute('title', `Becomes: ${field.hint}`);
  span.textContent = field.label;
  return span;
}

interface Props {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  singleLine?: boolean;
  maxLength?: number;
  minHeight?: number;
  className?: string;
  /** Hide the block palette (e.g. to share one palette across several fields). */
  hidePalette?: boolean;
  'aria-label'?: string;
}

export function MergeFieldEditor({
  value,
  onChange,
  placeholder,
  singleLine,
  maxLength,
  minHeight,
  className,
  hidePalette,
  'aria-label': ariaLabel,
}: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const lastEmitted = useRef<string>('\u0000uninit');

  // Sync external value → DOM, but only when it isn't what we last emitted
  // (prevents caret jumps from our own onChange feeding back in).
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (value === lastEmitted.current) return;
    el.innerHTML = valueToHtml(value || '', !!singleLine);
    lastEmitted.current = value || '';
  }, [value, singleLine]);

  const emit = () => {
    const el = ref.current;
    if (!el) return;
    const next = serialize(el, !!singleLine);
    if (maxLength != null && next.length > maxLength) {
      const restore = lastEmitted.current === '\u0000uninit' ? value || '' : lastEmitted.current;
      el.innerHTML = valueToHtml(restore, !!singleLine);
      placeCaretEnd(el);
      return;
    }
    if (next === '' && el.innerHTML !== '') el.innerHTML = '';
    lastEmitted.current = next;
    onChange(next);
  };

  const insertField = (field: MergeFieldDef) => {
    const el = ref.current;
    if (!el) return;
    el.focus();
    insertNodeAtCaret(el, makePill(field));
    emit();
  };

  const onDrop = (e: React.DragEvent<HTMLDivElement>) => {
    const key = e.dataTransfer.getData(DT_TYPE);
    if (!key) return;
    const field = MERGE_FIELD_MAP[key];
    if (!field) return;
    e.preventDefault();
    const el = ref.current;
    if (!el) return;
    el.focus();
    const range = caretRangeFromPoint(e.clientX, e.clientY);
    const sel = window.getSelection();
    if (range && el.contains(range.startContainer)) {
      sel?.removeAllRanges();
      sel?.addRange(range);
    }
    insertNodeAtCaret(el, makePill(field));
    emit();
  };

  const groups: Array<{ id: MergeFieldDef['group']; label: string }> = [
    { id: 'recipient', label: 'About the recipient' },
    { id: 'you', label: 'About you' },
  ];

  return (
    <div>
      {!hidePalette && (
        <div className="mf-palette mb-1.5">
          <p className="text-[11px] text-muted-foreground mb-1.5">
            Drag a block into your message, or click to drop it where your cursor is — it fills in automatically for each recipient.
          </p>
          <div className="space-y-1.5">
            {groups.map((g) => (
              <div key={g.id} className="flex flex-wrap items-center gap-1.5">
                <span className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground/70 w-full sm:w-auto sm:mr-1">{g.label}</span>
                {MERGE_FIELDS.filter((f) => f.group === g.id).map((f) => (
                  <button
                    key={f.key}
                    type="button"
                    draggable
                    onDragStart={(e) => {
                      e.dataTransfer.setData(DT_TYPE, f.key);
                      e.dataTransfer.effectAllowed = 'copy';
                    }}
                    onClick={() => insertField(f)}
                    title={`Becomes: ${f.hint}`}
                    className="mf-block"
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            ))}
          </div>
        </div>
      )}
      <div
        ref={ref}
        contentEditable
        suppressContentEditableWarning
        role="textbox"
        aria-multiline={!singleLine}
        aria-label={ariaLabel}
        data-placeholder={placeholder}
        onInput={emit}
        onBlur={emit}
        onDrop={onDrop}
        onDragOver={(e) => {
          if (Array.from(e.dataTransfer.types).includes(DT_TYPE)) {
            e.preventDefault();
            e.dataTransfer.dropEffect = 'copy';
          }
        }}
        onKeyDown={singleLine ? (e) => { if (e.key === 'Enter') e.preventDefault(); } : undefined}
        className={cn('mf-editor', singleLine && 'mf-editor--single', className)}
        style={singleLine ? undefined : { minHeight: minHeight ?? 110 }}
      />
    </div>
  );
}
