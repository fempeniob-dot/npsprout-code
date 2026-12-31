'use client';
// Channels screen, Website chat setup, and channel management panels matching the approved inbox-channels design.
import type { ReactNode } from 'react';
import { Acts, Btn, BtnLink, Head, Popup, kit as s } from '@/components/workspace-kit/kit';
import type { ChannelConnectResult, ChannelKind, ChannelStatus, ChannelView, MetaSignInKind } from '@/lib/messaging/channel-contracts';

const META: Record<ChannelKind, { name: string; desc: string }> = {
  website: { name: 'Website chat', desc: 'A chat button on your NP Sprout website.' },
  facebook: { name: 'Messenger', desc: 'Messages to your Facebook Page.' },
  instagram: { name: 'Instagram', desc: 'Direct messages to your Instagram account.' },
  whatsapp: { name: 'WhatsApp', desc: 'Messages to your practice number.' },
  sms: { name: 'Text messages', desc: 'Texts to your practice number.' },
  email: { name: 'Email', desc: 'Your practice mailbox and referral partners.' },
};
const ORDER: ChannelKind[] = ['website', 'facebook', 'instagram', 'whatsapp', 'sms', 'email'];

function chipStyle(status: ChannelStatus): string {
  if (status === 'on' || status === 'connected') return 'bg-[#e6f1ea] text-[#14362a]';
  if (status === 'waiting') return 'bg-[#fbf5e8] text-[#7a4f10]';
  if (status === 'needs_attention') return 'bg-[#fbefec] text-[#b42318]';
  return 'bg-[#ece8e0] text-[#2b2824]';
}

function chipLabel(kind: ChannelKind, status: ChannelStatus): string {
  if (kind === 'website') return status === 'on' ? 'On' : status === 'not_available' ? 'Not available yet' : 'Off';
  switch (status) {
    case 'connected': return 'Connected';
    case 'waiting': return 'Waiting';
    case 'needs_attention': return 'Needs attention';
    case 'not_available': return 'Not available yet';
    case 'on': return 'On';
    case 'off': return 'Off';
    default: return 'Not connected';
  }
}

export function StatusChip({ kind, status }: { kind: ChannelKind; status: ChannelStatus }) {
  return (
    <span className={`mt-1.5 inline-block rounded-full px-2.5 py-0.5 text-[13px] font-semibold ${chipStyle(status)}`}>
      {chipLabel(kind, status)}
    </span>
  );
}

const openSupport = () => window.dispatchEvent(new CustomEvent('np:open-support'));

export function ChannelsPanel({
  channels, loading, error, crumb, busy, err, onRetry, onOpenWebsite, onOpenChannel, onConnectTest, onBack,
}: {
  channels: ChannelView[];
  loading: boolean;
  error: string;
  crumb: ReactNode;
  busy: boolean;
  /** Why the test number was not connected. */
  err: string;
  onRetry: () => void;
  onOpenWebsite: () => void;
  onOpenChannel: (kind: ChannelKind) => void;
  onConnectTest: () => void;
  onBack: () => void;
}) {
  const byKind = new Map(channels.map(ch => [ch.kind, ch]));
  const rows: ChannelView[] = ORDER.map(kind => byKind.get(kind) || { kind, status: kind === 'email' ? 'connected' : 'not_available' });

  const actionFor = (ch: ChannelView) => {
    if (ch.kind === 'email' || ch.status === 'not_available') return null;
    if (ch.kind === 'website') return <Btn onClick={onOpenWebsite}>{ch.status === 'on' ? 'Settings' : 'Set up'}</Btn>;
    if (ch.kind === 'sms') {
      if (ch.status === 'connected' || ch.status === 'waiting') return null;
      if (ch.status === 'needs_attention') return <Btn onClick={openSupport}>Ask for help</Btn>;
      // The server says `canSimulate` only in a test copy, never in the live app.
      return ch.canSimulate === true ? <Btn busy={busy} onClick={onConnectTest}>Connect test number</Btn> : <Btn onClick={openSupport}>Ask for a number</Btn>;
    }
    const label = ch.status === 'connected' ? 'Manage' : ch.status === 'waiting' ? 'Check again' : ch.status === 'needs_attention' ? 'Fix' : 'Connect';
    return <Btn onClick={() => onOpenChannel(ch.kind)}>{label}<span className="sr-only"> {META[ch.kind].name}</span></Btn>;
  };

  return {
    body: (
      <>
        {crumb}
        <Head title="Channels" sub="Choose where messages come from. Every channel arrives in this one inbox." />
        {error && (
          <div className="mt-4">
            <p role="alert" className={s.err}>{error}</p>
            <Acts><Btn onClick={onRetry}>Try again</Btn></Acts>
          </div>
        )}
        {loading && !channels.length ? (
          <p role="status" className={`${s.sub} ${s.gap}`}>Loading channels…</p>
        ) : (
          <ul className="mt-5 list-none rounded-[18px] border border-[#dce5dc] bg-white px-5 py-1">
            {rows.map((ch, idx) => (
              <li key={ch.kind} className={`flex flex-wrap items-center justify-between gap-3 py-3.5 ${idx > 0 ? 'border-t border-[#efeae1]' : ''}`}>
                <div className="min-w-0 flex-1">
                  <h2 className="font-display text-[18px] font-medium text-[#14362a]">{META[ch.kind].name}</h2>
                  <p className="text-[14px] text-[#6b655c]">{META[ch.kind].desc}</p>
                  {ch.kind === 'sms' ? (
                    <div role="status">
                      <StatusChip kind={ch.kind} status={ch.status} />
                      {ch.status === 'connected' && ch.accountName && <p className="mt-1 text-[14px] text-[#2b2824]">Your number: {ch.accountName}</p>}
                      {ch.status === 'needs_attention' && <p className="mt-1 text-[14px] text-[#2b2824]">Texts are not working right now. Our team can fix this for you.</p>}
                    </div>
                  ) : <StatusChip kind={ch.kind} status={ch.status} />}
                  {ch.kind === 'sms' && err && <p role="alert" className={`mt-1 ${s.err}`}>{err}</p>}
                </div>
                {actionFor(ch)}
              </li>
            ))}
          </ul>
        )}
      </>
    ),
    bar: <Acts><Btn go onClick={onBack}>Back to inbox</Btn></Acts>,
  };
}

export function renderWebsiteChat({
  channel, crumb, busy, err, previewOpen, onToggle, onPreview, onBack,
}: {
  channel: ChannelView | undefined;
  crumb: ReactNode;
  busy: boolean;
  err: string;
  previewOpen: boolean;
  onToggle: (enabled: boolean) => void;
  onPreview: (open: boolean) => void;
  onBack: () => void;
}): { body: ReactNode; bar: ReactNode } {
  const available = channel && channel.status !== 'not_available';
  const enabled = channel?.status === 'on';
  const live = !!channel?.live;

  const statusLine = !available
    ? 'Website chat is not available yet.'
    : enabled
      ? (live ? 'On. Visitors can see it.' : 'On in your draft. Not live yet.')
      : live ? 'Off in your draft. Visitors still see it.' : 'Off. Visitors do not see it.';

  return {
    body: (
      <>
        {crumb}
        <Head title="Website chat" sub="Visitors write to you from your website. You answer in this inbox." />
        <div className={s.card}>
          <label className="flex min-h-[44px] cursor-pointer items-center justify-between gap-4">
            <span>
              <strong className="block font-semibold text-[#14362a]">Chat on my website</strong>
              <small className="block text-[14px] text-[#6b655c]">{statusLine}</small>
            </span>
            <input
              type="checkbox"
              role="switch"
              aria-checked={enabled}
              checked={enabled}
              disabled={busy || !available}
              onChange={event => onToggle(event.target.checked)}
              className="h-[30px] w-[52px] shrink-0 cursor-pointer appearance-none rounded-full border border-[#736c61] bg-white transition-colors checked:border-[#23864f] checked:bg-[#23864f] disabled:cursor-default disabled:opacity-50"
            />
          </label>
          {err && <p role="alert" className={`mt-2 ${s.err}`}>{err}</p>}
        </div>
        <div className={`${s.card} ${s.read}`}>
          <h2 className="font-display text-[18px] font-medium text-[#14362a]">Every chat starts with this</h2>
          <p className="mt-2">This chat is not for emergencies. If you are in danger, call 911. You can call or text 988 for the Suicide and Crisis Lifeline.</p>
          <p className="mt-2">Please leave out health details.</p>
        </div>
        <div className={`${s.card} ${s.read}`}>
          <h2 className="font-display text-[18px] font-medium text-[#14362a]">When you are away</h2>
          <p className="mt-2">The visitor can leave an email or phone number, so you can reply later. NP Sprout never answers for you.</p>
        </div>
        {previewOpen && (
          <Popup title="What visitors see" onClose={() => onPreview(false)}>
            <div className="rounded-[14px] bg-[#fbefec] px-4 py-3 text-[14px] text-[#2b2824]">
              <p>This chat is not for emergencies.</p>
              <p className="mt-1 font-semibold text-[#912018]">Call 911 · Call or text 988</p>
            </div>
            <div className="rounded-[14px] bg-[#f2f6f2] px-4 py-3 text-[15px] text-[#2b2824]">
              Hello. Write your question here. Please leave out health details.
            </div>
            <p className="text-[14px] text-[#6b655c]">Visitors can also choose &ldquo;Leave my email or phone instead&rdquo;.</p>
            <Acts><Btn go onClick={() => onPreview(false)}>Close</Btn></Acts>
          </Popup>
        )}
      </>
    ),
    bar: available && enabled !== live ? (
      <>
        <p className={s.say}>Press &quot;Put it live&quot; in your website builder to {enabled ? 'show' : 'remove'} the chat.</p>
        <Acts><BtnLink href="/my-website?live=1" go>Open website builder</BtnLink></Acts>
      </>
    ) : enabled && live ? (
      <Acts><Btn go onClick={() => onPreview(true)}>See what visitors see</Btn><Btn onClick={onBack}>Back to channels</Btn></Acts>
    ) : (
      <Acts><Btn go onClick={onBack}>Back to channels</Btn></Acts>
    ),
  };
}

/** Why the sign-in did not connect the channel, with what to do next. */
function whyNot(kind: MetaSignInKind, result: ChannelConnectResult): string {
  const page = kind === 'facebook', number = kind === 'whatsapp', what = page ? 'Page' : number ? 'number' : 'account';
  switch (result) {
    case 'missing_permission': return 'You did not allow every permission that NP Sprout needs. Connect again and allow each one.';
    case 'no_account': return number ? 'You did not share a WhatsApp number. Connect again and choose the number for your practice.' : page ? 'You did not share a Facebook Page. Connect again and choose the Page for your practice.' : 'You did not share a professional Instagram account. Connect again and choose the one for your practice.';
    case 'several_accounts': return `You shared more than one ${what}. Connect again and choose only one.`;
    case 'already_used': return `This ${what} is already connected to another practice. If it is yours, ask our team for help.`;
    case 'number_has_pin': return 'This number already has a WhatsApp PIN, so we could not connect it. Ask our team for help.';
    case 'expired': return 'This sign-in can no longer be used. Connect again to start a new one.';
    default: return 'Something went wrong during the sign-in. Connect again.';
  }
}

export function renderChannelManage({
  kind, channel, loading, loadError, result, crumb, busy, err, confirmDrop, onConfirmDrop, onDisconnect, onConnect, onRetry, onBack, onInbox,
}: {
  kind: Exclude<ChannelKind, 'website' | 'email' | 'sms'>;
  channel: ChannelView | undefined;
  /** The channel list has not answered yet, so nothing is known. */
  loading: boolean;
  loadError: string;
  /** How the sign-in ended, when the member just came back from it. The channel list decides what is true. */
  result: ChannelConnectResult | null;
  crumb: ReactNode;
  busy: boolean;
  err: string;
  confirmDrop: boolean;
  onConfirmDrop: (open: boolean) => void;
  onDisconnect: () => void;
  onConnect: (kind: MetaSignInKind) => void;
  onRetry: () => void;
  onBack: () => void;
  onInbox: () => void;
}): { body: ReactNode; bar: ReactNode } {
  const name = META[kind].name;
  const status = channel?.status || 'not_available';
  const toChannels = <Btn onClick={onBack}>Back to channels</Btn>, problem = err && <p role="alert" className={`mt-3 ${s.err}`}>{err}</p>;

  if (loading) return { body: <>{crumb}<Head title={name} /><p role="status" className={s.card}><span className={s.spin} /> Checking the connection</p></>, bar: <Acts>{toChannels}</Acts> };
  if (loadError && !channel) return { body: <>{crumb}<Head title={name} /><p role="alert" className={`mt-3 ${s.err}`}>{loadError}</p></>, bar: <Acts><Btn go onClick={onRetry}>Try again</Btn>{toChannels}</Acts> };

  if (status === 'connected') {
    return {
      body: (
        <>
          {crumb}
          <Head title={`${name} is connected`} sub="New messages show in your inbox." />
          <dl className={`${s.facts} ${s.card}`}>
            <div><dt>Connected to</dt><dd>{channel?.accountName || name}</dd></div>
            <div><dt>Reply time</dt><dd>24 hours after their last message{kind === 'whatsapp' ? ', then templates only' : ''}</dd></div>
          </dl>
          {err && <p role="alert" className={`mt-3 ${s.err}`}>{err}</p>}
          {confirmDrop && (
            <Popup title={`Disconnect ${name}?`} onClose={() => onConfirmDrop(false)}>
              <p>New {name} messages will stop arriving. Earlier conversations stay in the inbox.</p>
              {err && <p role="alert" className={s.err}>{err}</p>}
              <Acts>
                <Btn go disabled={busy} onClick={() => onConfirmDrop(false)}>Keep connected</Btn>
                <Btn busy={busy} onClick={onDisconnect}>Disconnect</Btn>
              </Acts>
            </Popup>
          )}
        </>
      ),
      bar: <Acts><Btn go onClick={onInbox}>Back to inbox</Btn><Btn onClick={() => onConfirmDrop(true)}>Disconnect</Btn></Acts>,
    };
  }

  // A stopped sign-in is not a mistake: a channel that already needs attention just shows that again.
  if (result && status !== 'not_available' && !(result === 'cancelled' && status === 'needs_attention')) {
    const used = result === 'already_used', checking = kind === 'whatsapp' && result === 'number_not_ready', pin = result === 'number_has_pin';
    return {
      body: (
        <>
          {crumb}
          {result === 'cancelled'
            ? <Head title={`${name} is not connected yet`} sub="You stopped the sign-in. Nothing changed." />
            : checking
              ? <Head title={`${name} is not connected yet`} sub="Meta is still checking this number. Connect again later." />
              : <><Head title={`${name} did not connect`} sub="Nothing changed." /><p className={s.card}>{whyNot(kind, result)}</p></>}
          {problem}
        </>
      ),
      // Trying again cannot help with a PIN that we do not know, and not at once while Meta is still checking the number.
      bar: pin ? <Acts><Btn go onClick={onBack}>Back to channels</Btn><Btn onClick={openSupport}>Ask for help</Btn></Acts>
        : checking ? <Acts><Btn go onClick={onBack}>Back to channels</Btn><Btn busy={busy} onClick={() => onConnect(kind)}>Connect again</Btn></Acts>
        : <Acts>{used ? <Btn go onClick={openSupport}>Ask for help</Btn> : <Btn go busy={busy} onClick={() => onConnect(kind)}>Connect again</Btn>}{toChannels}</Acts>,
    };
  }

  if (status === 'needs_attention') {
    return {
      body: (
        <>
          {crumb}
          <Head title={`${name} needs attention`} sub="New messages are not arriving." />
          <p className={s.card}>
            {channel?.lastError || 'The permission for NP Sprout has ended. Connect again to receive messages. Your earlier conversations stay in the inbox.'}
          </p>
          {problem}
        </>
      ),
      bar: <Acts><Btn go busy={busy} onClick={() => onConnect(kind)}>Connect again</Btn>{toChannels}</Acts>,
    };
  }

  if (status === 'not_available') {
    return {
      body: (
        <>
          {crumb}
          <Head title={`${name} is not available yet`} sub="We are still setting this up with Meta. You do not need to do anything." />
        </>
      ),
      bar: <Acts><Btn go onClick={onBack}>Back to channels</Btn></Acts>,
    };
  }

  const requirement = kind === 'facebook'
    ? 'You need a Facebook Page that you manage for your practice.'
    : kind === 'instagram'
      ? 'You need a professional Instagram account for your practice.'
      : 'You need a phone number for your practice that Meta can check.';
  const provider = kind === 'instagram' ? 'Instagram' : 'Meta';

  return {
    body: (
      <>
        {crumb}
        <Head title={`Connect ${name}`} sub={requirement} />
        <div className={`${s.card} ${s.read}`}>
          <p>You sign in with {provider} and allow NP Sprout to read and send your practice&apos;s messages. NP Sprout never asks for your password or a code to paste.</p>
          <p className="mt-2">Do not use {name} to send or ask for health information.</p>
        </div>
        {problem}
      </>
    ),
    bar: <Acts><Btn go busy={busy} onClick={() => onConnect(kind)}>Continue to {kind === 'facebook' ? 'Facebook' : provider}</Btn><Btn onClick={onBack}>Cancel</Btn></Acts>,
  };
}
