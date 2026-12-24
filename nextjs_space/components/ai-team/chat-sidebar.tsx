'use client';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Pin, PinOff, X } from 'lucide-react';
import styles from './chat-sidebar.module.css';

/** Normal navigation outside chat; a hover/focus drawer while chat owns the main area. */
export default function ChatSidebar({ children, className, userId }: { children: ReactNode; className: string; userId: string }) {
  const [chat, setChat] = useState(false);
  const [peek, setPeek] = useState(false);
  const [pinned, setPinned] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inside = useRef(false);
  const drawer = useRef<HTMLElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const key = `np:chat-nav-pinned:${userId}`;
  useEffect(() => { try { setPinned(localStorage.getItem(key) === 'true'); } catch {} }, [key]);
  useEffect(() => {
    const update = () => { setChat(document.documentElement.dataset.teamChat === 'open'); setPeek(false); };
    update(); window.addEventListener('np:team-chat-layout', update);
    return () => { window.removeEventListener('np:team-chat-layout', update); if (timer.current) clearTimeout(timer.current); };
  }, []);
  useEffect(() => {
    if (chat && pinned) document.documentElement.dataset.chatNavPinned = 'true';
    else delete document.documentElement.dataset.chatNavPinned;
    return () => { delete document.documentElement.dataset.chatNavPinned; };
  }, [chat, pinned]);
  useEffect(() => {
    if (!chat) return;
    const viewport = window.visualViewport;
    const update = () => { document.documentElement.style.setProperty('--np-phone-height', `${viewport?.height || window.innerHeight}px`); document.documentElement.style.setProperty('--np-phone-top', `${viewport?.offsetTop || 0}px`); };
    update(); viewport?.addEventListener('resize', update); viewport?.addEventListener('scroll', update); window.addEventListener('resize', update);
    return () => { viewport?.removeEventListener('resize', update); viewport?.removeEventListener('scroll', update); window.removeEventListener('resize', update); document.documentElement.style.removeProperty('--np-phone-height'); document.documentElement.style.removeProperty('--np-phone-top'); };
  }, [chat]);
  useEffect(() => {
    if (pinned || peek) drawer.current?.removeAttribute('inert');
    else drawer.current?.setAttribute('inert', '');
  }, [chat, pinned, peek]);
  function cancelTimer() { if (timer.current) clearTimeout(timer.current); }
  function enter() { inside.current = true; cancelTimer(); timer.current = setTimeout(() => setPeek(true), 140); }
  function leave() { inside.current = false; cancelTimer(); timer.current = setTimeout(() => { if (!drawer.current?.contains(document.activeElement) && !document.querySelector('[data-radix-popper-content-wrapper]')) setPeek(false); }, 220); }
  function pin() { setPinned(value => { try { localStorage.setItem(key, String(!value)); } catch {} return !value; }); }
  if (!chat) return <aside className={className}>{children}</aside>;
  return createPortal(<div className={styles.root} data-chat-navigation data-expanded={pinned || peek} onMouseEnter={enter} onMouseLeave={leave}>
    <div className={styles.edge}>
      <button ref={trigger} type="button" aria-label="Open navigation" aria-expanded={pinned || peek} aria-controls="chat-navigation-drawer" onFocus={() => setPeek(true)} onClick={() => setPeek(true)}><span>Open navigation</span></button>
    </div>
    <aside id="chat-navigation-drawer" ref={drawer} className={`brand-app ${styles.drawer}`} aria-hidden={!pinned && !peek}
      onFocusCapture={() => { cancelTimer(); setPeek(true); }}
      onBlurCapture={event => { if (!event.currentTarget.contains(event.relatedTarget as Node) && !inside.current) leave(); }}
      onKeyDown={event => { if (event.key === 'Escape' && !pinned) { trigger.current?.focus(); setPeek(false); } }}
      onClickCapture={event => { if ((event.target as HTMLElement).closest('a[href]')) window.dispatchEvent(new Event('np:hide-team-workspace')); }}>
      <div className={styles.controls}><button type="button" onClick={pin} aria-pressed={pinned}>{pinned ? <PinOff size={14} /> : <Pin size={14} />}{pinned ? 'Unpin menu' : 'Keep menu open'}</button><button type="button" aria-label="Close navigation drawer" onClick={() => { if (pinned) pin(); trigger.current?.focus(); setPeek(false); }}><X size={17} /></button></div>
      {children}
    </aside>
  </div> as unknown as Parameters<typeof createPortal>[0], document.body) as unknown as ReactNode;
}
