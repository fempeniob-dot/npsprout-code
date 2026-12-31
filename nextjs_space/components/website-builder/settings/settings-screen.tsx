'use client';
// Every website setting on one page, inside the same frame as the builder. One row is open at a time.
import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import { LINK } from '@/components/ai-team/change-card';
import { useAiTeam } from '@/components/ai-team/primitives';
import { useBuilderFocus } from '@/components/dashboard-shell';
import { getAiAgent, type AiAgent } from '@/lib/ai-team/agents';
import { SETTINGS } from '@/lib/ai-team/builder-words';
import type { SettingsView } from '@/lib/website-workspace/contract';
import BuilderFrame, { useSideBySide } from '../builder-frame';
import { DeleteBox, OfflineBox, RemoveDomainBox } from './confirm-boxes';
import { AddressPanel, BookingPanel, chatLine, DomainPanel, HealthPanel, noVisits, SearchPanel, SharePanel, VisitsPanel, WebsiteChatPanel } from './panels';
import { Row, send } from './parts';

type Name = 'address' | 'share' | 'domain' | 'booking' | 'chat' | 'search' | 'visits' | 'health' | 'live' | 'delete';
const GROUP = 'overflow-hidden rounded-[20px] border border-[#e7e1d6] bg-white', HEADING = 'mt-3 font-display text-[18px] font-medium text-[#14362a]';

function domainValue(domain: SettingsView['domain']) {
  if (domain.state === 'none') return SETTINGS.noDomain;
  if (domain.state === 'live') return SETTINGS.domainLive(domain.name);
  if (domain.state === 'team') return SETTINGS.waitingTeam(domain.name);
  return SETTINGS.waitingRecords(domain.name, Math.max(1, domain.records.filter(record => !record.found).length));
}
function healthValue(health: SettingsView['health']) {
  if (health.running) return SETTINGS.checking;
  if (health.failed) return SETTINGS.checkFailed;
  if (!health.checkedAt) return SETTINGS.notCheckedYet;
  const date = new Date(health.checkedAt);
  return SETTINGS.checked(date.toLocaleDateString('en-US', { month: 'long', day: 'numeric', ...(date.getFullYear() === new Date().getFullYear() ? {} : { year: 'numeric' }) }));
}

export default function WebsiteSettingsScreen() {
  const router = useRouter(), wide = useSideBySide(), { setBare } = useBuilderFocus();
  const { statusOf } = useAiTeam(true, 8000);
  const [settings, setSettings] = useState<SettingsView | null>(null), [error, setError] = useState('');
  const [open, setOpen] = useState<Name | ''>(''), [box, setBox] = useState<'offline' | 'domain' | 'delete' | ''>('');
  const heads = useRef<Partial<Record<Name, HTMLButtonElement | null>>>({}), back = useRef<HTMLButtonElement | null>(null);
  useEffect(() => { setBare(true); return () => setBare(false); }, [setBare]);

  const reload = useCallback(async () => {
    const { data, ok } = await send('/api/website-workspace/settings', 'GET');
    if (ok && data?.settings) { setSettings(data.settings); setError(''); }
    // What is on screen may be out of date, so it is not left there.
    else { setSettings(null); setError(data?.error || SETTINGS.notLoaded); }
  }, []);
  useEffect(() => { void reload(); }, [reload]);

  const setHealth = useCallback((health: SettingsView['health']) => setSettings(old => old && { ...old, health }), []);
  // A health check goes on if the row is closed, so it is followed from here.
  const running = !!settings?.health.running;
  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => { void send('/api/website-health', 'GET').then(({ ok, data }) => { if (ok && data?.health) setHealth(data.health); }); }, 5000);
    return () => window.clearInterval(timer);
  }, [running, setHealth]);

  const close = (name: Name) => { setOpen(''); heads.current[name]?.focus(); };
  const row = (name: Name) => ({
    open: open === name, head: (element: HTMLButtonElement | null) => { heads.current[name] = element; },
    onPress: () => setOpen(old => (old === name ? '' : name)),
  });
  const ask = (name: Name, which: 'offline' | 'domain' | 'delete') => { back.current = heads.current[name] || null; setBox(which); };
  const see = () => router.push('/my-website');

  const panel = (name: Name) => ({ settings: settings!, reload, close: () => close(name) });
  const content = !settings ? <div className="grid place-items-center gap-2 py-10 text-center">
    {error ? <><p role="alert" className="text-[#8a4a2e]">{error}</p><button type="button" onClick={() => { setError(''); void reload(); }} className={LINK}>{SETTINGS.retry}</button></>
      : <Loader2 aria-label={SETTINGS.loading} className="h-6 w-6 animate-spin text-[#23864f] motion-reduce:animate-none" />}
  </div> : <div className="mx-auto grid max-w-[700px] gap-3">
    <h1 className="font-display text-[24px] font-medium tracking-[-0.02em] text-[#14362a] lg:text-[28px]">{SETTINGS.title}</h1>
    <div className={GROUP}>
      <Row {...row('address')} title={SETTINGS.address} value={settings.address.shown} action={SETTINGS.change}><AddressPanel {...panel('address')} /></Row>
      {settings.live && <Row {...row('share')} title={SETTINGS.share} value={SETTINGS.shareValue} action={SETTINGS.open}><SharePanel settings={settings} /></Row>}
      <Row {...row('domain')} title={SETTINGS.domain} value={domainValue(settings.domain)} action={settings.domain.state === 'none' ? SETTINGS.setUp : SETTINGS.see}><DomainPanel {...panel('domain')} askRemove={() => ask('domain', 'domain')} /></Row>
      <Row {...row('booking')} title={SETTINGS.booking} value={settings.booking.link?.replace(/^https:\/\//i, '') || SETTINGS.noBooking} action={SETTINGS.change}><BookingPanel {...panel('booking')} see={see} /></Row>
      {settings.websiteChat && (
        <Row {...row('chat')} title="Website chat" value={chatLine(settings.websiteChat)} action={SETTINGS.change}>
          <WebsiteChatPanel {...panel('chat')} see={see} />
        </Row>
      )}
      <Row {...row('search')} title={SETTINGS.search} value={SETTINGS.searchValue} action={SETTINGS.change}><SearchPanel {...panel('search')} see={see} /></Row>
    </div>
    <h2 className={HEADING}>{SETTINGS.doing}</h2>
    <div className={GROUP}>
      <Row {...row('visits')} title={SETTINGS.visits} value={noVisits(settings.visits) ? SETTINGS.noVisits : SETTINGS.views(settings.visits.views)} action={SETTINGS.see}><VisitsPanel settings={settings} /></Row>
      <Row {...row('health')} title={SETTINGS.health} value={healthValue(settings.health)} action={SETTINGS.see}>
        <HealthPanel settings={settings} onHealth={setHealth} goToSite={see} ask={words => router.push(`/my-website?ask=${encodeURIComponent(words)}`)} />
      </Row>
    </div>
    <h2 className={HEADING}>{SETTINGS.ending}</h2>
    <div className={GROUP}>
      {/* Putting it live asks first, on the builder, with the list of what visitors will get. */}
      <Row head={element => { heads.current.live = element; }} title={settings.live ? SETTINGS.isLive : SETTINGS.isOffline} value={settings.live ? SETTINGS.canOpen : SETTINGS.cannotOpen}
        action={settings.live ? SETTINGS.takeOffline : SETTINGS.putLive} onPress={() => (settings.live ? ask('live', 'offline') : router.push('/my-website?live=1'))} />
      <Row head={element => { heads.current.delete = element; }} title={SETTINGS.delete} value={SETTINGS.deleteValue} action={SETTINGS.deleteAction} danger onPress={() => ask('delete', 'delete')} />
    </div>
    {box === 'offline' && <OfflineBox settings={settings} reload={reload} back={back} onClose={() => setBox('')} />}
    {box === 'domain' && settings.domain.state !== 'none' && <RemoveDomainBox name={settings.domain.name} live={settings.live} reload={reload} back={back} onClose={() => setBox('')} />}
    {box === 'delete' && <DeleteBox reload={reload} back={back} onClose={() => setBox('')} onDeleted={see} />}
  </div>;

  return <BuilderFrame wide={wide} agent={getAiAgent('webster')} statusOf={statusOf} page={content} onBack={see}
    onAgent={(id: AiAgent['id']) => router.push(id === 'webster' ? '/my-website' : `/my-website?agent=${id}`)} />;
}
