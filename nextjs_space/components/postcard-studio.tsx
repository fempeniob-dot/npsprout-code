'use client';

/**
 * Postcard Studio — physical-mail outreach to referral contacts (MailCampaign).
 * MVP: one piece only — the handwritten introduction note card (Handwrite.io, real pen & ink
 * in an envelope). The Smart Postcard tier (Thanks.io) is parked in lib/postcards.ts, not shown.
 * Separate from the legacy Card Creator (CardOrder).
 * Pieces are paid per piece from the card-credit balance.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { MailLocationFields } from '@/components/mail-location-fields';
import { HandwrittenMailPreview, MailSampleImage } from '@/components/handwritten-mail-preview';
import { validMailLocation } from '@/lib/mail/locations';
import { cardSalutation } from '@/lib/mail/salutation';
import { normalizeMailText } from '@/lib/mail/text';
import Link from 'next/link';
import { CoachTour, GuideMeButton, emitCoachEvent } from '@/components/coach-tour';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'sonner';
import {
  Mail, Sparkles, Loader2, ShieldCheck, ShieldAlert, CheckCircle2, ArrowLeft, ArrowRight, Send,
  Coins, Clock, RefreshCw, Info, AlertTriangle, PenLine, Crown, MapPin,
} from 'lucide-react';
import { Switch } from '@/components/ui/switch';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import {
  POSTCARD_DESIGNS, POSTCARD_HANDWRITING, MAIL_STATUS_LABELS,
  HANDWRITE_STATIONERY, HANDWRITE_HANDWRITING,
  hasMailingAddress, postcardSize, mailTier, pieceSizeLabel,
  type PostcardSize, type PostcardTemplateType, type MailTier,
} from '@/lib/postcards';

export interface PostcardContact {
  id: string;
  name: string;
  practiceName: string | null;
  phone?: string | null;
  email?: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  zipCode?: string | null;
  addressStatus?: string | null;
  isSample?: boolean;
}

interface QuarterlyBatch {
  id: string;
  quarter: string;
  status: string;
  list: { key: string; name: string; practiceName: string | null; specialty: string | null; city: string; state: string; source: string }[];
}

const ADDRESS_CHIP: Record<string, { label: string; cls: string }> = {
  verified: { label: 'Address verified', cls: 'text-emerald-700 dark:text-emerald-300' },
  corrected: { label: 'Address corrected', cls: 'text-emerald-700 dark:text-emerald-300' },
  unverified: { label: 'Not yet verified', cls: 'text-muted-foreground' },
  undeliverable: { label: 'Address not found', cls: 'text-red-600 dark:text-red-400' },
};

interface HistoryRow {
  id: string;
  status: string;
  provider?: string | null;
  size: string | null;
  recipientName: string;
  recipientAddress: string;
  creditsUsed: number | null;
  createdAt: string;
  contact?: { name: string; practiceName: string | null } | null;
}

interface Compliance { compliant: boolean; issues: string[] }

interface PremiumOption { id: string; name: string; previewUrl?: string | null; description?: string; accent?: string }
interface MailOptions {
  welcomeRemaining?: number;
  includedRemaining?: number;
  tiers: { id: MailTier; ready: boolean }[];
  premium: { handwriting: PremiumOption[]; stationery: PremiumOption[]; live: boolean };
  sandbox?: boolean;
}

const FALLBACK_OPTIONS: MailOptions = {
  tiers: [{ id: 'smart', ready: false }, { id: 'premium', ready: false }],
  premium: {
    handwriting: HANDWRITE_HANDWRITING.map((h) => ({ id: h.id, name: h.name })),
    stationery: HANDWRITE_STATIONERY.map((s) => ({ id: s.id, name: s.name, description: s.description, accent: s.accent })),
    live: false,
  },
};

const STEPS = ['Practice', 'Message', 'Preview', 'Addresses', 'Review & send'] as const;
type SenderAddress = { senderName: string; practiceName: string; streetAddress: string; suite: string; city: string; state: string; zipCode: string };

const TONE_CLASS: Record<string, string> = {
  muted: 'bg-muted text-muted-foreground',
  info: 'bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-200',
  success: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200',
  warn: 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200',
};

type AddressForm = { address: string; city: string; state: string; zipCode: string };
type DirectRecipientForm = AddressForm & { name: string; practiceName: string };
const EMPTY_RECIPIENT: DirectRecipientForm = { name: '', practiceName: '', address: '', city: '', state: '', zipCode: '' };
type ContactEditForm = AddressForm & { name: string; practiceName: string; phone: string; email: string };
const EMPTY_CONTACT_EDIT: ContactEditForm = { name: '', practiceName: '', phone: '', email: '', address: '', city: '', state: '', zipCode: '' };

export function PostcardStudio({ contacts, onSent, focusContactId, onFocusHandled, initialContactIds }: {
  contacts: PostcardContact[];
  initialContactIds?: string[];
  onSent?: () => void;
  /** Lead chosen from the Referral Builder — preselected, opening the Message step. */
  focusContactId?: string | null;
  onFocusHandled?: () => void;
}) {
  const [step, setStep] = useState(0);
  const [selected, setSelected] = useState<Set<string>>(() => new Set(initialContactIds || []));
  // MVP: one option only — the hand-written note card. Smart Postcard tier is parked (code kept in lib/postcards.ts).
  const [tier] = useState<MailTier>('premium');
  const [options, setOptions] = useState<MailOptions>(FALLBACK_OPTIONS);
  const [stationeryId, setStationeryId] = useState(HANDWRITE_STATIONERY[0].id);
  const [premiumHandwritingId, setPremiumHandwritingId] = useState(HANDWRITE_HANDWRITING[0].id);
  // Smart-postcard fields kept at their defaults so the send/draft payloads stay unchanged.
  const [designId] = useState(POSTCARD_DESIGNS[0].id);
  const [size] = useState<PostcardSize>('4x6');
  const [handwritingId] = useState(POSTCARD_HANDWRITING[0].id);
  const templateType: PostcardTemplateType = 'introduction';
  const [message, setMessage] = useState('');
  const [compliance, setCompliance] = useState<Compliance | null>(null);
  const [drafting, setDrafting] = useState(false);
  const [sending, setSending] = useState(false);
  const [credits, setCredits] = useState<number | null>(null);
  const [history, setHistory] = useState<HistoryRow[]>([]);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [notice, setNotice] = useState<{ kind: 'setup' | 'sent'; text: string } | null>(null);
  const [verifyingId, setVerifyingId] = useState<string | null>(null);
  const [addressOverrides, setAddressOverrides] = useState<Record<string, string>>({});
  const [batches, setBatches] = useState<QuarterlyBatch[]>([]);
  const [batchBusy, setBatchBusy] = useState(false);
  const [mailBatchId, setMailBatchId] = useState<string | null>(null);
  const [focusedId, setFocusedId] = useState<string | null>(null);
  const [addrEditId, setAddrEditId] = useState<string | null>(null);
  const [addrForm, setAddrForm] = useState<AddressForm>({ address: '', city: '', state: '', zipCode: '' });
  const [addrSaving, setAddrSaving] = useState(false);
  const [contactEditId, setContactEditId] = useState<string | null>(null);
  const [contactEditForm, setContactEditForm] = useState<ContactEditForm>(EMPTY_CONTACT_EDIT);
  const [contactEditSaving, setContactEditSaving] = useState(false);
  const [pendingSelectId, setPendingSelectId] = useState<string | null>(null);
  // Return address (practice profile) — collected inline when missing so the send never leaves the studio.
  const [returnForm, setReturnForm] = useState<{ streetAddress: string; suite: string; city: string; state: string; zipCode: string } | null>(null);
  const [returnSaving, setReturnSaving] = useState(false);
  const [sender, setSender] = useState<SenderAddress | null>(null);
  const [senderError, setSenderError] = useState('');
  const [research, setResearch] = useState<{ status: string; url: string | null; note: string } | null>(null);
  const [copyIssues, setCopyIssues] = useState<string[]>([]);
  const [approved, setApproved] = useState(false);
  // Local-demand stat (handwritten-note style) — GF-3
  const [localStat, setLocalStat] = useState<string | null>(null);
  const [localStatArea, setLocalStatArea] = useState<string>('your area');
  const [localStatOn, setLocalStatOn] = useState(false);
  const sendLock = useRef(false);
  const sendKey = useRef<string | null>(null);
  const [contactOverrides, setContactOverrides] = useState<Record<string, PostcardContact>>({});
  const [addedContacts, setAddedContacts] = useState<PostcardContact[]>([]);
  const [directRecipientOpen, setDirectRecipientOpen] = useState(false);
  const [directRecipient, setDirectRecipient] = useState<DirectRecipientForm>(EMPTY_RECIPIENT);
  const [recipientSaving, setRecipientSaving] = useState(false);
  const [recipientError, setRecipientError] = useState('');
  const [duplicateRecipients, setDuplicateRecipients] = useState<PostcardContact[]>([]);
  const recipientSaveLock = useRef(false);

  // Keep a newly saved recipient available immediately, even while the parent refreshes.
  // Parent contacts win once loaded; only new, unseen IDs are appended.
  const realContacts = useMemo(() => {
    const knownIds = new Set(contacts.map(c => c.id));
    return [...contacts, ...addedContacts.filter(c => !knownIds.has(c.id))]
      .filter(c => !c.isSample).map(c => contactOverrides[c.id] || c);
  }, [contacts, addedContacts, contactOverrides]);
  const mailable = useMemo(() => realContacts.filter(hasMailingAddress), [realContacts]);
  const sizeOption = postcardSize(size);
  const tierOption = mailTier(tier);
  const isPremium = tier === 'premium';
  const stationery = options.premium.stationery.find((s) => s.id === stationeryId) ?? options.premium.stationery[0];
  const premiumHandwriting = options.premium.handwriting.find((h) => h.id === premiumHandwritingId) ?? options.premium.handwriting[0];
  const selectedContacts = realContacts.filter((c) => selected.has(c.id));
  const addressesReady = selectedContacts.length > 0 && selectedContacts.every(hasMailingAddress) && !!sender?.streetAddress && validMailLocation(sender) && !returnForm && !addrEditId;
  useEffect(() => { setApproved(false); sendKey.current = null; }, [message, selected, stationeryId, premiumHandwritingId, sender, contactOverrides]);

  const loadSender = useCallback(async () => {
    try {
      const res = await fetch('/api/mail/sender');
      if (!res.ok) throw new Error('Could not load your return address.');
      const data: SenderAddress = await res.json();
      setSender(data); setSenderError('');
      if (!data.streetAddress || !validMailLocation(data)) setReturnForm(data);
    } catch (error) {
      console.error('[PostcardStudio] sender load', error);
      setSenderError('Could not load your return address. Please retry.');
    }
  }, []);
  useEffect(() => { loadSender(); }, [loadSender]);
  // Load the handwritten-note-style local demand stat (GF-3). Never blocks the studio.
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch('/api/market-intelligence/referral-pool', { cache: 'no-store' });
        if (!res.ok) return;
        const data = await res.json();
        if (!active || !data?.ok) return;
        const note = data?.pool?.demandSentences?.note as string | null;
        if (note) setLocalStat(note);
        const city = data?.city; const state = data?.state; const zip = data?.zip;
        setLocalStatArea(city && state ? `${city}, ${state}` : zip ? `ZIP ${zip}` : 'your area');
      } catch { /* informational only */ }
    })();
    return () => { active = false; };
  }, []);

  const toggleLocalStat = useCallback((on: boolean) => {
    if (!localStat) return;
    const addition = (message.trim().length ? ' ' : '') + localStat;
    if (on) {
      setMessage((m) => (m.includes(localStat) ? m : normalizeMailText((m + addition).trim())));
    } else {
      setMessage((m) => normalizeMailText(m.replace(localStat, '').replace(/\s{2,}/g, ' ').trim()));
    }
    setLocalStatOn(on);
    setCompliance(null); setCopyIssues([]);
  }, [localStat, message]);
  const creditsPerPiece = isPremium ? tierOption.credits : sizeOption.credits;
  const maxChars = isPremium ? tierOption.maxChars : sizeOption.maxChars;
  // Sandbox runs are free on the server (/api/mail/send), so the review must not ask for credits.
  const creditsNeeded = options.sandbox ? 0 : Math.max(0, selectedContacts.length - (options.includedRemaining ?? 0)) * creditsPerPiece;
  const overLimit = message.length > maxChars;
  const noun = tierOption.noun;
  const plural = (n: number) => (n === 1 ? noun : `${noun}s`);

  const loadCredits = useCallback(async () => {
    try {
      const res = await fetch('/api/cards/credits', { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        if (typeof data.credits === 'number') setCredits(data.credits);
      }
    } catch { /* balance is informational */ }
  }, []);

  const loadHistory = useCallback(async () => {
    setHistoryLoading(true);
    try {
      const res = await fetch('/api/mail/history', { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        setHistory(data.campaigns || []);
      }
    } catch { /* shown as empty */ } finally {
      setHistoryLoading(false);
    }
  }, []);

  const loadOptions = useCallback(async () => {
    try {
      const res = await fetch('/api/mail/options', { cache: 'no-store' });
      if (res.ok) {
        const data: MailOptions = await res.json();
        if (data?.premium?.stationery?.length && data?.premium?.handwriting?.length) {
          setOptions(data);
          setStationeryId((cur) => (data.premium.stationery.some((s) => s.id === cur) ? cur : data.premium.stationery[0].id));
          setPremiumHandwritingId((cur) => (data.premium.handwriting.some((h) => h.id === cur) ? cur : data.premium.handwriting[0].id));
        }
      }
    } catch { /* fallbacks stay in place */ }
  }, []);

  const loadBatches = useCallback(async () => {
    try {
      const res = await fetch('/api/mail/batches', { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        setBatches(Array.isArray(data?.batches) ? data.batches : []);
      }
    } catch { /* quarterly runs are optional */ }
  }, []);

  useEffect(() => { loadCredits(); loadHistory(); loadOptions(); loadBatches(); }, [loadCredits, loadHistory, loadOptions, loadBatches]);

  const verifyAddress = async (contactId: string) => {
    setVerifyingId(contactId);
    try {
      const res = await fetch(`/api/referral-contacts/${contactId}/verify-address?apply=1`, { method: 'POST' });
      const payload = await res.json();
      if (!res.ok) { toast.error(payload.error || 'Could not check this address.'); return; }
      const data = payload.verification ?? payload;
      setAddressOverrides((prev) => ({ ...prev, [contactId]: data.status }));
      if (payload.contact) setContactOverrides(prev => ({ ...prev, [contactId]: { ...contacts.find(c => c.id === contactId), ...prev[contactId], ...payload.contact } }));
      if (data.status === 'undeliverable') toast.error(data.reason || 'This address could not be found.');
      else toast.success(data.status === 'corrected' ? 'Address standardised and saved.' : data.status === 'verified' ? 'Address verified.' : 'Address could not be confirmed right now; it will be checked again on send.');
      onSent?.();
    } catch {
      toast.error('Could not check this address.');
    } finally {
      setVerifyingId(null);
    }
  };

  const openAddressForm = (c: PostcardContact) => {
    setAddrEditId(c.id);
    setAddrForm({ address: c.address ?? '', city: c.city ?? '', state: c.state ?? '', zipCode: c.zipCode ?? '' });
  };

  // Practice first, message next. Missing addresses are resolved after the preview.
  useEffect(() => {
    if (!focusContactId) return;
    const c = realContacts.find((x) => x.id === focusContactId);
    if (!c) return; // contact list may still be refreshing after the lead was added
    setFocusedId(c.id);
    setMailBatchId(null);
    setNotice(null);
    setSelected(new Set([c.id]));
    setMessage(''); setCompliance(null); setResearch(null); setCopyIssues([]);
    setAddrEditId(null);
    setDirectRecipientOpen(false);
    setStep(1);
    onFocusHandled?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusContactId, realContacts]);

  // After an address is saved, select that lead once the refreshed list shows it as mailable.
  useEffect(() => {
    if (!pendingSelectId) return;
    if (mailable.some((c) => c.id === pendingSelectId)) {
      setSelected((prev) => new Set(prev).add(pendingSelectId));
      setPendingSelectId(null);
    }
  }, [pendingSelectId, mailable]);

  const saveAddress = async () => {
    if (!addrEditId) return;
    const f = { address: addrForm.address.trim(), city: addrForm.city.trim(), state: addrForm.state.trim().toUpperCase(), zipCode: addrForm.zipCode.trim() };
    if (!f.address || !validMailLocation(f)) {
      toast.error('Enter a street address, city, 2-letter state and 5-digit ZIP.');
      return;
    }
    setAddrSaving(true);
    try {
      const res = await fetch(`/api/referral-contacts/${addrEditId}`, {
        method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(f),
      });
      if (!res.ok) { const d = await res.json().catch(() => ({})); toast.error(d.error || 'Could not save this address.'); return; }
      const saved: PostcardContact = await res.json();
      setContactOverrides(prev => ({ ...prev, [saved.id]: saved }));
      const id = addrEditId;
      setAddrEditId(null);
      setPendingSelectId(id);
      toast.success('Address saved.');
      await verifyAddress(id); // also refreshes the contact list via onSent
    } catch {
      toast.error('Could not save this address.');
    } finally {
      setAddrSaving(false);
    }
  };

  useEffect(() => {
    if (addrEditId) document.getElementById(`addr-${addrEditId}`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [addrEditId]);

  const openContactEdit = (c: PostcardContact) => {
    setContactEditId(c.id);
    setContactEditForm({
      name: c.name ?? '', practiceName: c.practiceName ?? '',
      phone: c.phone ?? '', email: c.email ?? '',
      address: c.address ?? '', city: c.city ?? '', state: c.state ?? '', zipCode: c.zipCode ?? '',
    });
  };

  const saveContactEdit = async () => {
    if (!contactEditId) return;
    const f = {
      name: contactEditForm.name.trim(), practiceName: contactEditForm.practiceName.trim(),
      phone: contactEditForm.phone.trim(), email: contactEditForm.email.trim(),
      address: contactEditForm.address.trim(), city: contactEditForm.city.trim(),
      state: contactEditForm.state.trim().toUpperCase(), zipCode: contactEditForm.zipCode.trim(),
    };
    if (!f.name) { toast.error('Enter the recipient’s name.'); return; }
    if (f.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email)) { toast.error('Enter a valid email address, or leave it blank.'); return; }
    const hasAnyAddr = !!(f.address || f.city || f.state || f.zipCode);
    if (hasAnyAddr && !(f.address && validMailLocation(f))) {
      toast.error('For a mailing address, enter a street address, city, 2-letter state and 5-digit ZIP — or clear every address field.');
      return;
    }
    setContactEditSaving(true);
    try {
      const res = await fetch(`/api/referral-contacts/${contactEditId}`, {
        method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(f),
      });
      if (!res.ok) { const d = await res.json().catch(() => ({})); toast.error(d.error || 'Could not save these details.'); return; }
      const saved: PostcardContact = await res.json();
      setContactOverrides(prev => ({ ...prev, [saved.id]: saved }));
      setContactEditId(null);
      toast.success('Contact details saved.');
      onSent?.();
    } catch {
      toast.error('Could not save these details.');
    } finally {
      setContactEditSaving(false);
    }
  };

  const pendingBatch = batches.find((b) => b.status === 'admin_approved') ?? null;

  const approveBatch = async (batch: QuarterlyBatch) => {
    setBatchBusy(true);
    try {
      const res = await fetch('/api/mail/batches', {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: batch.id, action: 'approve' }),
      });
      const data = await res.json();
      if (!res.ok) { toast.error(data.error || 'Could not approve this run.'); return; }
      const ids: string[] = Array.isArray(data.contactIds) ? data.contactIds : [];
      setMailBatchId(batch.id);
      setDirectRecipientOpen(false);
      setSelected(new Set(ids));
      setMessage(''); setResearch(null); setCopyIssues([]);
      setStep(1);
      toast.success(`${ids.length} recipient${ids.length === 1 ? '' : 's'} added. Draft or write your note, then send.`);
      onSent?.();
      loadBatches();
    } catch {
      toast.error('Could not approve this run.');
    } finally {
      setBatchBusy(false);
    }
  };

  const declineBatch = async (batch: QuarterlyBatch) => {
    setBatchBusy(true);
    try {
      await fetch('/api/mail/batches', {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: batch.id, action: 'decline' }),
      });
      loadBatches();
    } finally {
      setBatchBusy(false);
    }
  };

  const clearDraft = () => { setMessage(''); setCompliance(null); setResearch(null); setCopyIssues([]); setMailBatchId(null); };
  const toggle = (id: string) => {
    clearDraft();
    setSelected((prev) => { const n = new Set(prev); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  };
  const updateDirectRecipient = (patch: Partial<DirectRecipientForm>) => {
    setDirectRecipient(prev => ({ ...prev, ...patch }));
    setRecipientError(''); setDuplicateRecipients([]);
  };

  const selectDirectRecipient = (contact: PostcardContact) => {
    setAddedContacts(prev => [...prev.filter(c => c.id !== contact.id), contact]);
    setContactOverrides(prev => ({ ...prev, [contact.id]: contact }));
    // A direct note is only to this person, never a previously selected batch.
    clearDraft();
    setSelected(new Set([contact.id]));
    setFocusedId(contact.id);
    setNotice(null); setApproved(false); setAddrEditId(null); setPendingSelectId(null);
    setDirectRecipientOpen(false); setDirectRecipient(EMPTY_RECIPIENT);
    setRecipientError(''); setDuplicateRecipients([]);
    setStep(1);
    onSent?.();
  };

  const addDirectRecipient = async () => {
    if (recipientSaveLock.current) return;
    const fields = {
      name: directRecipient.name.trim(), practiceName: directRecipient.practiceName.trim(),
      address: directRecipient.address.trim(), city: directRecipient.city.trim(),
      state: directRecipient.state.trim().toUpperCase(), zipCode: directRecipient.zipCode.trim(),
    };
    if (!fields.name || !fields.address || !validMailLocation(fields)) {
      setRecipientError('Enter a recipient name, street address, city, state and valid ZIP code.');
      return;
    }
    recipientSaveLock.current = true;
    setRecipientSaving(true); setRecipientError(''); setDuplicateRecipients([]);
    try {
      const res = await fetch('/api/referral-contacts', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...fields, source: 'manual_mail', skipEnrich: true }),
      });
      const data = await res.json();
      if (!res.ok) {
        setRecipientError(data.error || 'Could not add the recipient. Your entries are still here.');
        if (res.status === 409 && Array.isArray(data.duplicates)) setDuplicateRecipients(data.duplicates);
        return;
      }
      selectDirectRecipient(data);
      toast.success('Recipient added. Write your note next — nothing has been sent.');
    } catch (error) {
      console.error('[PostcardStudio] add recipient', error);
      setRecipientError('Could not confirm the save. Your entries are still here; retry to check for an existing contact.');
    } finally {
      recipientSaveLock.current = false;
      setRecipientSaving(false);
    }
  };

  const allSelected = realContacts.length > 0 && realContacts.every((c) => selected.has(c.id));
  const toggleAll = () => { clearDraft(); setSelected(allSelected ? new Set() : new Set(realContacts.map((c) => c.id))); };
  const chooseMessage = (kind: 'hello' | 'connect') => {
    const greeting = selectedContacts.length === 1 ? cardSalutation(selectedContacts[0].name) : 'Dear colleague';
    const from = sender?.practiceName ? ` from ${sender.practiceName}` : '';
    const body = kind === 'hello'
      ? `A warm hello${from}. I would welcome a brief conversation about your practice and how we might support one another’s patients. Would you be open to a short introductory call?`
      : `I’m reaching out${from} to introduce myself and learn more about your work. I’d love to explore whether our practices could be a good referral fit. May we arrange a brief call?`;
    setMessage(normalizeMailText(`${greeting},\n${body}\nWarmly, ${sender?.senderName || ''}`.trim()));
    setCompliance(null); setResearch(null); setCopyIssues([]);
  };

  const draftWithAI = async () => {
    if (selectedContacts.length !== 1) return;
    setDrafting(true);
    try {
      const res = await fetch('/api/mail/preview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ format: 'postcard', tier, size, templateType, contactIds: selectedContacts.map((c) => c.id) }),
      });
      const data = await res.json();
      if (!res.ok) { toast.error(data.error || 'Could not draft a message right now.'); return; }
      setMessage(normalizeMailText((data.content || '').trim()));
      setCompliance(data.compliance || null);
      setResearch(data.research || null);
      setCopyIssues(data.copyIssues || []);
      toast.success('Draft ready — check the facts and make it yours.');
    } catch {
      toast.error('Could not draft a message right now.');
    } finally {
      setDrafting(false);
    }
  };

  const openReturnForm = async () => {
    let seed = { streetAddress: '', suite: '', city: '', state: '', zipCode: '' };
    try {
      const r = await fetch('/api/mail/sender');
      if (r.ok) {
        const p = await r.json();
        seed = {
          streetAddress: p.streetAddress || '',
          suite: p.suite || '',
          city: p.city || '',
          state: p.state || '',
          zipCode: p.zipCode || '',
        };
      }
    } catch (e) {
      console.error('[PostcardStudio] could not load practice address', e);
    }
    setReturnForm(seed);
    setTimeout(() => document.getElementById('return-address-form')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 50);
  };

  const saveReturnAddress = async () => {
    if (!returnForm) return;
    const f = {
      streetAddress: returnForm.streetAddress.trim(),
      suite: returnForm.suite.trim(),
      city: returnForm.city.trim(),
      state: returnForm.state.trim().toUpperCase(),
      zipCode: returnForm.zipCode.trim(),
    };
    if (!f.streetAddress || !validMailLocation(f)) {
      toast.error('Enter a street, city, two-letter state and five-digit ZIP.');
      return;
    }
    setReturnSaving(true);
    try {
      const r = await fetch('/api/mail/sender', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(f),
      });
      if (!r.ok) {
        toast.error('Could not save your return address. Please try again.');
        return;
      }
      setSender(prev => ({ senderName: prev?.senderName || '', practiceName: prev?.practiceName || '', ...f }));
      setReturnForm(null);
      setApproved(false);
      toast.success('Return address saved. Nothing sent — review your card, then click Send.');
    } catch (e) {
      console.error('[PostcardStudio] save return address failed', e);
      toast.error('Could not save your return address. Please try again.');
    } finally {
      setReturnSaving(false);
    }
  };

  const sendPostcards = async () => {
    if (sendLock.current || step !== 4 || !approved || !addressesReady || !message.trim() || overLimit || compliance?.compliant === false) return;
    sendLock.current = true;
    setSending(true);
    setNotice(null);
    try {
      const res = await fetch('/api/mail/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          requestKey: sendKey.current ||= crypto.randomUUID(),
          approved: true,
          approvedCredits: creditsNeeded,
          contactIds: selectedContacts.map((c) => c.id),
          message: message.trim(),
          tier,
          size,
          designId,
          stationeryId: isPremium ? stationeryId : undefined,
          handwritingStyleId: isPremium ? premiumHandwritingId : handwritingId,
          templateType,
          mailBatchId: mailBatchId ?? undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.issues) {
          setCompliance({ compliant: false, issues: data.issues });
          setApproved(false);
          setStep(1);
          toast.error('Please fix the flagged wording before sending.');
        } else if (data.insufficientCredits) {
          toast.error(data.error || 'You need more mail credits.', {
            action: { label: 'Buy credits', onClick: () => { window.location.href = '/mail-credits'; } },
          });
        } else if (data.needsProfile) {
          setStep(3); setApproved(false);
          await openReturnForm();
          toast.info('Add your return address below — your card and recipient stay as they are.');
        } else if (data.needsApproval) {
          setApproved(false);
          toast.error(data.error);
        } else {
          toast.error(data.error || 'Sending was not confirmed. Check mail history before retrying.');
          loadHistory(); loadCredits(); loadOptions();
        }
        return;
      }
      const blocked: { name?: string; reason?: string }[] = Array.isArray(data.blocked) ? data.blocked : [];
      const alreadySent: unknown[] = Array.isArray(data.alreadySent) ? data.alreadySent : [];
      const extras = [
        blocked.length ? `${blocked.length} skipped — address could not be found (${blocked.map((b) => b.name).filter(Boolean).join(', ')}).` : '',
        alreadySent.length ? `${alreadySent.length} skipped as a duplicate of a card sent minutes ago.` : '',
        typeof data.advanced === 'number' && data.advanced > 0 ? `${data.advanced} lead${data.advanced === 1 ? '' : 's'} moved to Contacted with a follow-up in two weeks.` : '',
      ].filter(Boolean).join(' ');
      if (data.needsSetup) {
        setNotice({ kind: 'setup', text: data.message || `Physical mail is still being connected. Your ${plural(2)} are saved as drafts and no credits were used.` });
        toast.info(`${data.saved} ${plural(data.saved)} saved as drafts.`);
      } else if (data.sandbox) {
        setNotice({ kind: 'setup', text: `${data.sent} ${plural(data.sent)} submitted to the sandbox — nothing is mailed and no credits were used. ${extras}`.trim() });
        toast.info('Sandbox run recorded.');
      } else {
        const included = typeof data.includedUsed === 'number' && data.includedUsed > 0 ? ` ${data.includedUsed} covered by your included mail allowance.` : '';
        setNotice({
          kind: 'sent',
          text: `${isPremium
            ? `${data.sent} ${plural(data.sent)} being written with a real pen. ${data.creditsUsed} credit${data.creditsUsed === 1 ? '' : 's'} used.${included}`
            : `${data.sent} ${plural(data.sent)} sent to print. ${data.creditsUsed} credit${data.creditsUsed === 1 ? '' : 's'} used.`} ${extras}`.trim(),
        });
        toast.success(data.message || `Your ${plural(2)} are on their way.`);
        if (typeof data.credits === 'number') setCredits(data.credits);
      }
      setMailBatchId(null);
      loadBatches();
      setSelected(new Set());
      setMessage('');
      setCompliance(null);
      setStep(0);
      setFocusedId(null);
      loadHistory();
      loadCredits();
      loadOptions();
      emitCoachEvent('card-sent');
      onSent?.();
    } catch {
      toast.error('Confirmation was interrupted. Check mail history before retrying; your request will not be charged twice.');
      loadHistory(); loadCredits(); loadOptions();
    } finally {
      setSending(false);
      sendLock.current = false;
    }
  };

  const canContinue = !drafting && !addrSaving && !returnSaving && !verifyingId && !recipientSaving && !directRecipientOpen && [
    selectedContacts.length > 0,
    message.trim().length > 0 && !overLimit && compliance?.compliant !== false,
    true,
    addressesReady,
    true,
  ][step];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold flex items-center gap-2">
            <Mail className="w-5 h-5 text-[#23864f]" /> Send a handwritten mail
          </h2>
          <p className="text-sm text-muted-foreground mt-1 max-w-xl">
            Choose a practice or add a specific person, write your message, and preview your real-pen introduction.
            Confirm the addresses, then manually send when you’re ready.
          </p>
        </div>
        <div className="flex items-center gap-2 text-sm">
          <Badge variant="outline" className="gap-1.5 py-1.5 px-3 font-normal">
            <Coins className="w-3.5 h-3.5 text-amber-500" />
            {credits === null ? 'Credits: —' : `${options.includedRemaining ?? 0} included · ${credits} purchased`}
          </Badge>
          <Button asChild variant="outline" size="sm"><Link href="/mail-credits">Mail credits & packages</Link></Button>
        </div>
      </div>

      {options.sandbox && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-100 p-3 text-sm flex items-start gap-3">
          <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
          <span><strong>Sandbox mode.</strong> Cards go to the handwriting provider&apos;s test environment — nothing is mailed and no credits are used. Our team switches live mail on once the production account is approved.</span>
        </div>
      )}

      {pendingBatch && (
        <Card className="border-[#23864f]/40 bg-[#23864f]/5 shadow-sm">
          <CardContent className="p-4 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
              <div>
                <p className="font-semibold flex items-center gap-2"><Crown className="w-4 h-4 text-amber-500" /> Your {pendingBatch.quarter} introductions are ready to approve</p>
                <p className="text-sm text-muted-foreground mt-1">
                  Our team reviewed {pendingBatch.list.length} nearby practices for this quarter&apos;s handwritten introductions. Approve to add them as recipients, then write or draft one note and send — included in your Pro plan.
                </p>
              </div>
              <div className="flex gap-2 shrink-0">
                <Button size="sm" variant="outline" disabled={batchBusy} onClick={() => declineBatch(pendingBatch)}>Skip this quarter</Button>
                <Button size="sm" disabled={batchBusy} onClick={() => approveBatch(pendingBatch)} className="bg-[#23864f] hover:bg-[#1c6d41]">
                  {batchBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : `Approve ${pendingBatch.list.length}`}
                </Button>
              </div>
            </div>
            <ul className="grid sm:grid-cols-2 gap-1.5 text-xs">
              {pendingBatch.list.slice(0, 10).map((r) => (
                <li key={r.key} className="flex items-center gap-1.5 text-muted-foreground"><CheckCircle2 className="w-3 h-3 text-[#23864f]" /><span className="truncate"><span className="text-foreground font-medium">{r.name}</span>{r.practiceName ? ` · ${r.practiceName}` : ''} — {r.city}, {r.state}</span></li>
              ))}
              {pendingBatch.list.length > 10 && <li className="text-muted-foreground">+{pendingBatch.list.length - 10} more</li>}
            </ul>
          </CardContent>
        </Card>
      )}

      <AnimatePresence>
        {notice && (
          <motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
            className={`rounded-xl border p-4 text-sm flex items-start gap-3 ${notice.kind === 'setup'
              ? 'border-sky-200 bg-sky-50 text-sky-900 dark:border-sky-900 dark:bg-sky-950/40 dark:text-sky-100'
              : 'border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-100'}`}>
            {notice.kind === 'setup' ? <Info className="w-4 h-4 mt-0.5 shrink-0" /> : <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" />}
            <span>{notice.text}</span>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="grid lg:grid-cols-[1fr_320px] gap-6">
        {/* Wizard */}
        <Card className="shadow-sm">
          <CardHeader className="pb-3">
            <ol data-coach="pc-steps" aria-label="Mail steps" className="flex flex-wrap items-center gap-2 text-xs">
              {STEPS.map((label, i) => (
                <li key={label} className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => i < step && setStep(i)}
                    disabled={sending || drafting || addrSaving || returnSaving || i > step}
                    aria-current={i === step ? 'step' : undefined}
                    className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#23864f] focus-visible:ring-offset-2 ${i === step
                      ? 'bg-[#23864f] text-white'
                      : i < step ? 'bg-[#23864f]/10 text-[#23864f] hover:bg-[#23864f]/20' : 'bg-muted text-muted-foreground'}`}
                  >
                    <span className="font-semibold">{i + 1}</span> {label}
                  </button>
                  {i < STEPS.length - 1 && <span className="text-muted-foreground/50">›</span>}
                </li>
              ))}
            </ol>
          </CardHeader>
          <CardContent className="space-y-5">
            {/* Practice selection precedes messaging, even when an address is missing. */}
            {step === 0 && (
              <div data-coach="pc-step-practice" className="space-y-4">
                <div className="flex items-center justify-between gap-2"><div><CardTitle className="text-base">Pick the recipient first</CardTitle><CardDescription>Choose a practice from your list, or send to a specific person.</CardDescription></div>{realContacts.length > 0 && <Button variant="ghost" size="sm" onClick={toggleAll} disabled={directRecipientOpen}>{allSelected ? 'Clear all' : 'Select all'}</Button>}</div>
                {!directRecipientOpen ? (
                  <Button type="button" variant="link" size="sm" className="h-auto p-0 text-[#23864f] dark:text-emerald-300" onClick={() => { setDirectRecipientOpen(true); setRecipientError(''); setDuplicateRecipients([]); }}>
                    + Send to a specific person
                  </Button>
                ) : (
                  <form aria-label="Add direct mail recipient" onSubmit={e => { e.preventDefault(); void addDirectRecipient(); }} className="rounded-xl border bg-muted/20 p-4 space-y-3">
                    <p className="font-medium text-sm">Send to a specific person</p>
                    <p className="text-xs text-muted-foreground">Saved to My Referral Network and counted toward your contact limit. No automatic contact search. Adding a recipient does not send mail.</p>
                    <div className="grid sm:grid-cols-2 gap-3">
                      <label className="text-xs space-y-1 block">Recipient name *<Input autoFocus required maxLength={160} autoComplete="off" value={directRecipient.name} disabled={recipientSaving} onChange={e => updateDirectRecipient({ name: e.target.value })} /></label>
                      <label className="text-xs space-y-1 block">Practice / organization (optional)<Input maxLength={200} autoComplete="off" value={directRecipient.practiceName} disabled={recipientSaving} onChange={e => updateDirectRecipient({ practiceName: e.target.value })} /></label>
                    </div>
                    <label className="text-xs space-y-1 block">Street address (include apartment / suite) *<Input required maxLength={250} autoComplete="off" value={directRecipient.address} disabled={recipientSaving} onChange={e => updateDirectRecipient({ address: e.target.value })} /></label>
                    <MailLocationFields value={directRecipient} disabled={recipientSaving} onChange={updateDirectRecipient} />
                    {recipientError && <p role="alert" className="text-sm text-destructive">{recipientError}</p>}
                    {duplicateRecipients.map(contact => (
                      <div key={contact.id} className="rounded-lg border bg-background p-3 text-sm space-y-2">
                        <p className="font-medium">{contact.name}{contact.practiceName ? ` · ${contact.practiceName}` : ''}</p>
                        <p className="text-muted-foreground">{contact.address || 'Street address needed'}<br />{contact.city}, {contact.state} {contact.zipCode}</p>
                        <Button type="button" size="sm" disabled={recipientSaving} onClick={() => selectDirectRecipient(contact)}>Use existing contact</Button>
                        <p className="text-xs text-muted-foreground">Keeps the saved address. You can edit it in the Addresses step.</p>
                      </div>
                    ))}
                    <div className="flex flex-wrap gap-2">
                      {!duplicateRecipients.length && <Button type="submit" size="sm" disabled={recipientSaving} className="bg-[#23864f] hover:bg-[#1c6d41]">{recipientSaving ? 'Adding recipient…' : 'Add recipient & write note'}</Button>}
                      <Button type="button" variant="ghost" size="sm" disabled={recipientSaving} onClick={() => { setDirectRecipientOpen(false); setRecipientError(''); setDuplicateRecipients([]); }}>Cancel</Button>
                    </div>
                  </form>
                )}
                {realContacts.length === 0 ? <p className="text-sm text-muted-foreground p-5">No saved recipients yet. Add a person above, or choose a practice from Discover or your Pipeline.</p> : <div className="divide-y rounded-xl border max-h-[380px] overflow-y-auto">
                  {realContacts.map(c => (
                    <div key={c.id} id={`edit-${c.id}`} className="p-3 hover:bg-muted/40">
                      <div className="flex items-start gap-3">
                        <label className="flex items-start gap-3 min-w-0 flex-1 cursor-pointer">
                          <Checkbox checked={selected.has(c.id)} onCheckedChange={() => toggle(c.id)} disabled={directRecipientOpen || contactEditId === c.id} className="mt-1" />
                          <span className="min-w-0">
                            <span className="block text-sm font-medium">{c.name}</span>
                            <span className="block text-xs text-muted-foreground">{c.practiceName}{c.city ? ` · ${c.city}, ${c.state}` : ''}</span>
                            {(c.phone || c.email) && <span className="block text-xs text-muted-foreground truncate">{[c.phone, c.email].filter(Boolean).join(' · ')}</span>}
                            {!hasMailingAddress(c) && <span className="block text-xs text-amber-700 dark:text-amber-300">Address needed at the Address step</span>}
                          </span>
                        </label>
                        <Button type="button" variant="ghost" size="sm" className="shrink-0" disabled={directRecipientOpen} onClick={() => contactEditId === c.id ? setContactEditId(null) : openContactEdit(c)}>{contactEditId === c.id ? 'Close' : 'Edit'}</Button>
                      </div>
                      {contactEditId === c.id && (
                        <div className="mt-3 space-y-3 rounded-lg border bg-muted/20 p-3">
                          <div className="grid sm:grid-cols-2 gap-3">
                            <label className="text-xs space-y-1 block">Name *<Input value={contactEditForm.name} disabled={contactEditSaving} onChange={e => setContactEditForm(f => ({ ...f, name: e.target.value }))} /></label>
                            <label className="text-xs space-y-1 block">Practice / organization<Input value={contactEditForm.practiceName} disabled={contactEditSaving} onChange={e => setContactEditForm(f => ({ ...f, practiceName: e.target.value }))} /></label>
                            <label className="text-xs space-y-1 block">Phone<Input type="tel" value={contactEditForm.phone} disabled={contactEditSaving} onChange={e => setContactEditForm(f => ({ ...f, phone: e.target.value }))} /></label>
                            <label className="text-xs space-y-1 block">Email<Input type="email" value={contactEditForm.email} disabled={contactEditSaving} onChange={e => setContactEditForm(f => ({ ...f, email: e.target.value }))} /></label>
                          </div>
                          <label className="text-xs space-y-1 block">Street address (include apartment / suite)<Input value={contactEditForm.address} disabled={contactEditSaving} onChange={e => setContactEditForm(f => ({ ...f, address: e.target.value }))} /></label>
                          <MailLocationFields value={contactEditForm} disabled={contactEditSaving} onChange={v => setContactEditForm(f => ({ ...f, ...v }))} />
                          <p className="text-xs text-muted-foreground">Changing the address resets its verification — re-check it on the Addresses step.</p>
                          <div className="flex gap-2"><Button size="sm" onClick={saveContactEdit} disabled={contactEditSaving}>{contactEditSaving ? 'Saving…' : 'Save details'}</Button><Button size="sm" variant="ghost" onClick={() => setContactEditId(null)} disabled={contactEditSaving}>Cancel</Button></div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>}
                {selectedContacts.length > 1 && <p className="text-xs text-muted-foreground">Batch mail uses one shared message. For recipient-specific online research, select one practice at a time.</p>}
              </div>
            )}
            {/* Preview and stationery come after the message. */}
            {step === 2 && (
              <div data-coach="pc-step-stationery" className="space-y-5">
                {(
                  <>
                    <HandwrittenMailPreview message={message} recipient={selectedContacts[0]} sender={sender} stationery={stationery} pen={premiumHandwriting} />
                    <div>
                      <CardTitle className="text-base">Pick your stationery</CardTitle>
                      <CardDescription>A folded note card with your message written inside, mailed in a matching hand-addressed envelope.</CardDescription>
                    </div>
                    <div data-coach="pc-stationery" className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                      {options.premium.stationery.map((s) => (
                        <button key={s.id} type="button" onClick={() => setStationeryId(s.id)}
                          className={`text-left rounded-xl overflow-hidden border-2 transition-all ${stationeryId === s.id ? 'border-amber-500 shadow-md' : 'border-transparent hover:border-muted-foreground/30'}`}>
                          <div className="relative aspect-[3/2] bg-muted">
                            {s.previewUrl ? (
                              <MailSampleImage key={s.previewUrl} url={s.previewUrl} label={`${s.name} stationery`} />
                            ) : (
                              <div className="absolute inset-0 flex items-center justify-center p-3" style={{ background: s.accent || '#f4f1ea' }}>
                                <div className="h-[70%] w-[78%] rounded-sm bg-white/90 shadow-md flex items-center justify-center">
                                  <span className="text-[11px] italic text-[#14362a]/70" style={{ fontFamily: '"Segoe Script", "Bradley Hand", cursive' }}>{s.name}</span>
                                </div>
                              </div>
                            )}
                            {stationeryId === s.id && <CheckCircle2 className="absolute top-2 right-2 w-5 h-5 text-amber-600 drop-shadow bg-white rounded-full" />}
                          </div>
                          <div className="p-2">
                            <p className="text-sm font-medium">{s.name}</p>
                            {s.description && <p className="text-xs text-muted-foreground">{s.description}</p>}
                          </div>
                        </button>
                      ))}
                    </div>
                    <div className="space-y-2">
                      <Label>Handwriting</Label>
                      <div className="grid sm:grid-cols-2 gap-2">
                        {options.premium.handwriting.map((h) => (
                          <button key={h.id} type="button" onClick={() => setPremiumHandwritingId(h.id)}
                            className={`w-full text-left rounded-lg border p-3 transition-colors flex items-center gap-2 ${premiumHandwritingId === h.id ? 'border-amber-500 bg-amber-50/60 dark:bg-amber-950/20' : 'hover:bg-muted/40'}`}>
                            <PenLine className="w-4 h-4 text-amber-600 shrink-0" />
                            <span className="text-sm font-medium">{h.name}</span>
                          </button>
                        ))}
                      </div>
                      <p className="text-xs text-muted-foreground">
                        Every card is written with a real pen by a handwriting robot — ink on paper, not a printed font.
                        {!options.premium.live && ' More handwriting styles appear once real-pen mail is connected.'}
                      </p>
                    </div>
                  </>
                )}
              </div>
            )}

            {/* Message selection, original writing or practice-specific AI. */}
            {step === 1 && (
              <div data-coach="pc-step-message" className="space-y-4">
                <div>
                  <CardTitle className="text-base">What would you like to say?</CardTitle>
                  <CardDescription>
                    {selectedContacts.length === 1 ? `For ${selectedContacts[0].name}${selectedContacts[0].practiceName ? ` · ${selectedContacts[0].practiceName}` : ''}.` : `A shared introduction for ${selectedContacts.length} practices.`} Choose a message, write your own, or ask AI to personalize it.
                  </CardDescription>
                </div>
                <p className="text-xs text-muted-foreground"><span className="font-medium text-foreground">Introduce my practice</span> — a first hello to a provider who could refer patients.</p>
                <div data-coach="pc-message-options" className="flex flex-wrap gap-2">
                  <Button variant="outline" size="sm" disabled={drafting || !sender} onClick={() => chooseMessage('hello')}>Use a warm hello</Button>
                  <Button variant="outline" size="sm" disabled={drafting || !sender} onClick={() => chooseMessage('connect')}>Use a referral introduction</Button>
                  <Button variant="outline" size="sm" disabled={drafting} onClick={() => { setMessage(''); setCompliance(null); setResearch(null); setCopyIssues([]); document.getElementById('mail-message')?.focus(); }}>Write my own</Button>
                  <Button variant="outline" size="sm" onClick={draftWithAI} disabled={drafting || selectedContacts.length !== 1} className="gap-1.5">
                    {drafting ? <><Loader2 className="w-4 h-4 animate-spin" /> Reading practice details and drafting…</> : <><Sparkles className="w-4 h-4 text-[#23864f]" /> Personalize with AI</>}
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground">AI reads the recipient’s saved public website when accessible and uses your Practice Information. No website available? It uses saved details and tells you. Check every claim before sending.</p>
                {research && <div className="rounded-lg bg-muted/40 p-3 text-xs space-y-1"><p>{research.note}</p>{research.url && <a href={research.url} target="_blank" rel="noopener noreferrer" className="underline break-all">Source: {research.url}</a>}</div>}
                {copyIssues.length > 0 && <p className="text-xs text-amber-800 dark:text-amber-200">Draft needs editing: {copyIssues.join('; ')}.</p>}
                <Textarea
                  id="mail-message"
                  aria-label="Handwritten message"
                  disabled={drafting}
                  value={message}
                  onChange={(e) => { setMessage(normalizeMailText(e.target.value)); setCompliance(null); setCopyIssues([]); }}
                  rows={7}
                  placeholder="Hello — I'm a psychiatric nurse practitioner nearby and I'd love to be a resource for your patients who need medication management…"
                  className="text-sm"
                />
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className={overLimit ? 'text-red-600 font-medium' : 'text-muted-foreground'}>
                    {message.length} / {maxChars} characters{overLimit ? ' — too long for this option' : ''} · Punctuation adapted for the real pen
                  </span>
                  {compliance && (
                    compliance.compliant
                      ? <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-300"><ShieldCheck className="w-3.5 h-3.5" /> Safe to send — no patient details</span>
                      : <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-300"><ShieldAlert className="w-3.5 h-3.5" /> Review before sending</span>
                  )}
                </div>
                {localStat && (() => {
                  const statLen = localStat.length + 1;
                  const budgetLeft = maxChars - message.length;
                  const noRoom = !localStatOn && statLen > budgetLeft;
                  return (
                    <div className="rounded-lg border border-emerald-200 dark:border-emerald-900 bg-emerald-50/60 dark:bg-emerald-950/20 p-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-emerald-800 dark:text-emerald-300 flex items-center gap-1.5"><MapPin className="w-3.5 h-3.5" /> Include local stat (± 90 characters)</p>
                          <p className="text-[11px] text-emerald-700/80 dark:text-emerald-400/80 mt-0.5 leading-snug">Adds a short, note-style line about demand in {localStatArea}. Sourced from CDC PLACES &amp; Census ACS.</p>
                          {noRoom && <p className="text-[11px] text-amber-700 dark:text-amber-400 mt-1">Not enough characters left for this option — shorten your note first.</p>}
                        </div>
                        <Switch checked={localStatOn} disabled={noRoom} onCheckedChange={toggleLocalStat} aria-label="Include local stat" />
                      </div>
                    </div>
                  );
                })()}
                {compliance && !compliance.compliant && (
                  <div className="rounded-lg border border-amber-200 bg-amber-50 dark:border-amber-900 dark:bg-amber-950/40 p-3 text-xs text-amber-900 dark:text-amber-100">
                    <p className="font-medium flex items-center gap-1"><AlertTriangle className="w-3.5 h-3.5" /> Privacy check flagged this wording:</p>
                    <ul className="list-disc ml-5 mt-1 space-y-0.5">{compliance.issues.map((i, idx) => <li key={idx}>{i}</li>)}</ul>
                  </div>
                )}
                <p className="text-xs text-muted-foreground flex items-start gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                  Every message is checked for patient information before it&apos;s sent. {isPremium ? 'Note cards travel in an envelope, but still' : 'Postcards are visible in the mail'} — never mention a specific patient.
                </p>
              </div>
            )}

            {/* Addresses are saved separately; nothing here submits mail. */}
            {step === 3 && (
              <div data-coach="pc-step-address" className="space-y-5">
                <div><CardTitle className="text-base">Confirm the addresses</CardTitle><CardDescription>Save any changes here. Sending is a separate action on the next step.</CardDescription></div>
                {selectedContacts.map(c => (
                  <div key={c.id} id={`addr-${c.id}`} className="rounded-xl border p-4 space-y-3">
                    <div className="flex items-start justify-between gap-3"><div><p className="font-medium text-sm">To: {c.name}</p><p className="text-xs text-muted-foreground">{c.practiceName}</p></div><Button variant="outline" size="sm" onClick={() => openAddressForm(c)} disabled={addrSaving}>Edit address</Button></div>
                    {addrEditId === c.id ? <div className="space-y-3">
                      <label className="text-xs space-y-1 block">Street address<Input aria-label="Recipient street address" value={addrForm.address} disabled={addrSaving} onChange={e => setAddrForm({ ...addrForm, address: e.target.value })} /></label>
                      <MailLocationFields value={addrForm} disabled={addrSaving} onChange={v => setAddrForm(f => ({ ...f, ...v }))} />
                      <div className="flex gap-2"><Button size="sm" onClick={saveAddress} disabled={addrSaving}>{addrSaving ? 'Saving…' : 'Save recipient address'}</Button><Button size="sm" variant="ghost" onClick={() => setAddrEditId(null)} disabled={addrSaving}>Cancel</Button></div>
                    </div> : <><p className="text-sm">{c.address || 'Street address needed'}<br />{c.city}, {c.state} {c.zipCode}</p><div className="flex flex-wrap items-center gap-2 text-xs"><span className={ADDRESS_CHIP[addressOverrides[c.id] || c.addressStatus || 'unverified']?.cls}>{ADDRESS_CHIP[addressOverrides[c.id] || c.addressStatus || 'unverified']?.label}</span><Button size="sm" variant="ghost" onClick={() => verifyAddress(c.id)} disabled={!!verifyingId || !hasMailingAddress(c)}>{verifyingId === c.id ? 'Checking…' : 'Check address'}</Button></div></>}
                  </div>
                ))}
                <div id="return-address-form" className="rounded-xl border bg-muted/20 p-4 space-y-3">
                  <div className="flex items-start justify-between gap-3"><div><p className="font-medium text-sm">From: Your practice return address</p><p className="text-xs text-muted-foreground">Saved to Practice Information; printed on the envelope.</p></div>{!returnForm && <Button variant="outline" size="sm" onClick={openReturnForm}>Edit address</Button>}</div>
                  {senderError && <p role="alert" className="text-sm text-destructive">{senderError} <button className="underline" onClick={loadSender}>Retry</button></p>}
                  {returnForm ? <div className="space-y-3">
                    <label className="text-xs space-y-1 block">Street address<Input aria-label="Return street address" value={returnForm.streetAddress} disabled={returnSaving} onChange={e => setReturnForm({ ...returnForm, streetAddress: e.target.value })} /></label>
                    <label className="text-xs space-y-1 block">Suite (optional)<Input aria-label="Return suite" value={returnForm.suite} disabled={returnSaving} onChange={e => setReturnForm({ ...returnForm, suite: e.target.value })} /></label>
                    <MailLocationFields value={returnForm} disabled={returnSaving} onChange={v => setReturnForm(f => f ? ({ ...f, ...v }) : f)} />
                    <div className="flex gap-2"><Button size="sm" onClick={saveReturnAddress} disabled={returnSaving}>{returnSaving ? 'Saving…' : 'Save return address'}</Button><Button variant="ghost" size="sm" disabled={returnSaving} onClick={() => setReturnForm(null)}>Cancel</Button></div>
                  </div> : <p className="text-sm">{sender?.practiceName || sender?.senderName}<br />{sender?.streetAddress || 'Return street address needed'} {sender?.suite}<br />{sender?.city}, {sender?.state} {sender?.zipCode}</p>}
                </div>
                <p className="text-xs text-muted-foreground">ZIP suggestions match a city and state, not a specific street. Confirm both addresses before continuing.</p>
              </div>
            )}
            {step === 4 && (
              <div data-coach="pc-step-review" className="space-y-5">
                <div><CardTitle className="text-base">Review, then send when you’re ready</CardTitle><CardDescription>Nothing is sent until you confirm below and click Send.</CardDescription></div>
                <HandwrittenMailPreview message={message} recipient={selectedContacts[0]} sender={sender} stationery={stationery} pen={premiumHandwriting} />
                {selectedContacts.length > 1 && <div className="rounded-lg bg-muted/30 p-3 text-sm"><p className="font-medium">Same message to {selectedContacts.length} practices</p><ul className="mt-2 space-y-2">{selectedContacts.map(c => <li key={c.id}>{c.name} — {c.address}, {c.city}, {c.state} {c.zipCode}</li>)}</ul></div>}
                <div className="rounded-xl bg-muted/30 p-4 flex flex-wrap justify-between gap-3 text-sm"><span>{selectedContacts.length} handwritten introduction{selectedContacts.length === 1 ? '' : 's'}</span><strong>{options.sandbox ? '0 credits (sandbox)' : `Up to ${creditsNeeded} credits${credits !== null ? ` · ${credits} available` : ''}`}</strong></div>
                {!!options.welcomeRemaining && !options.sandbox && <p className="text-sm text-emerald-700">Your one-time welcome credit covers one standard handwritten card and its standard US mailing. It does not renew.</p>}
                {compliance && !compliance.compliant && <p className="text-sm text-destructive">Please return to Message and resolve the privacy warnings.</p>}
                <label data-coach="pc-approve" data-checked={approved ? 'true' : undefined} className="flex items-start gap-3 rounded-xl border p-4 text-sm"><Checkbox checked={approved} onCheckedChange={v => setApproved(v === true)} disabled={sending} /><span>I have reviewed the message, recipient and return addresses.{options.sandbox ? ' I understand this is a test only; no physical mail is sent.' : ' I authorize this handwritten mail order and its displayed credit cost.'}</span></label>
                <p className="text-xs text-muted-foreground flex gap-2"><Clock className="w-4 h-4 shrink-0" />{options.sandbox ? 'Sandbox submissions are recorded in the contact’s activity and mail history.' : 'Cards are written with a real pen and mailed in an envelope. Delivery timing depends on the mail service.'}</p>
              </div>
            )}

            {/* Nav */}
            <div className="flex items-center justify-between pt-2 border-t" data-coach-keepclear="">
              <Button variant="ghost" size="sm" onClick={() => setStep((s) => Math.max(0, s - 1))} disabled={step === 0 || sending || drafting || addrSaving || returnSaving} className="gap-1">
                <ArrowLeft className="w-4 h-4" /> Back
              </Button>
              {step < STEPS.length - 1 ? (
                <Button data-coach="pc-next" size="sm" onClick={() => setStep((s) => s + 1)} disabled={!canContinue} className="gap-1 bg-[#23864f] hover:bg-[#1c6d41]">
                  {step === 0 ? 'Send a handwritten mail' : step === 1 ? 'Preview my mail' : step === 2 ? 'Confirm addresses' : 'Review my mail'} <ArrowRight className="w-4 h-4" />
                </Button>
              ) : (
                <Button data-coach="pc-send" data-agent-send size="sm" onClick={sendPostcards} disabled={sending || !approved || !addressesReady || !message.trim() || overLimit || compliance?.compliant === false} className="gap-1.5 bg-[#23864f] hover:bg-[#1c6d41]">
                  {sending ? <><Loader2 className="w-4 h-4 animate-spin" /> Sending…</> : <><Send className="w-4 h-4" /> {options.sandbox ? 'Send test mail' : `Send ${selectedContacts.length} ${plural(selectedContacts.length)}`}</>}
                </Button>
              )}
            </div>
          </CardContent>
        </Card>

        {/* History */}
        <Card data-coach="pc-history" className="shadow-sm h-fit">
          <CoachTour tourId="referrals-mail-history" />
          <CardHeader className="pb-3 flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle className="text-base">Mail history</CardTitle>
              <CardDescription>Your latest postcards and note cards</CardDescription>
              <GuideMeButton tourId="referrals-mail-history" label="Guide me: mail history" className="mt-2" />
            </div>
            <Button variant="ghost" size="icon" onClick={loadHistory} aria-label="Refresh history"><RefreshCw className={`w-4 h-4 ${historyLoading ? 'animate-spin' : ''}`} /></Button>
          </CardHeader>
          <CardContent>
            {historyLoading && history.length === 0 ? (
              <div className="space-y-2">{[1, 2, 3].map((i) => <div key={i} className="h-12 rounded-lg bg-muted animate-pulse" />)}</div>
            ) : history.length === 0 ? (
              <p className="text-sm text-muted-foreground">Nothing mailed yet. Your first piece of mail will show up here with its status.</p>
            ) : (
              <ul className="divide-y max-h-[520px] overflow-y-auto -mx-2">
                {history.map((row) => {
                  const st = MAIL_STATUS_LABELS[row.status] ?? { label: row.status, tone: 'muted' as const };
                  const name = row.contact?.name || row.recipientName;
                  return (
                    <li key={row.id} className="px-2 py-2.5 text-sm">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium truncate">{name}</span>
                        <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium ${TONE_CLASS[st.tone]}`}>{st.label}</span>
                      </div>
                      <div className="text-xs text-muted-foreground flex flex-wrap gap-x-2 mt-0.5">
                        <span>{new Date(row.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })}</span>
                        {row.size && <span>· {pieceSizeLabel(row.size, row.provider)}</span>}
                        {row.provider === 'handwriteio' && <span className="inline-flex items-center gap-0.5 text-amber-600"><Crown className="w-3 h-3" /> Premium</span>}
                        {typeof row.creditsUsed === 'number' && row.creditsUsed > 0 && <span>· {row.creditsUsed} credit{row.creditsUsed === 1 ? '' : 's'}</span>}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
