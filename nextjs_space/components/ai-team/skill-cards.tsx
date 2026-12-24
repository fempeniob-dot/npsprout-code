'use client';
import { useEffect, useId, useRef, useState, type CSSProperties } from 'react';
import { ArrowUpRight, GraduationCap, X } from 'lucide-react';
import type { AiAgent } from '@/lib/ai-team/agents';
import { skillSuggestions } from '@/lib/ai-team/skill-suggestions';
import { SkillSpec, type Procedure, type SkillReview, type SkillRehearsal } from '@/lib/ai-team/skill-spec';
import { readApiResponse } from '@/lib/api-response';
import styles from './skill-cards.module.css';

type Props = { agent: AiAgent; onDraft: (text: string) => void; disabled?: boolean };
type Saved = { id: string; title: string; latestVersion: number; activeVersion: number | null; versions: { version: number; spec: Procedure; status: string }[] };
type DraftRef = { id: string; version: number };
const fields: { key: keyof Omit<Procedure, 'sourceId' | 'memoryId'>; label: string; max: number }[] = [
  { key: 'purpose', label: 'Goal', max: 600 }, { key: 'trigger', label: 'When I should use it', max: 400 },
  { key: 'prerequisites', label: 'Inputs and access needed', max: 1000 }, { key: 'steps', label: 'Steps — one per line', max: 7212 },
  { key: 'expectedOutcome', label: 'What a good result looks like', max: 600 }, { key: 'verification', label: 'Success checks — one per line', max: 4008 },
  { key: 'safety', label: 'Approval and safety boundaries', max: 800 }, { key: 'recovery', label: 'If something goes wrong', max: 800 },
];

export default function SkillCards(props: Props) {
  if (!props.agent.available || props.agent.standby) return null;
  return <ActiveSkillCards key={props.agent.id} {...props} />;
}
function ActiveSkillCards({ agent, onDraft, disabled = false }: Props) {
  const [view, setView] = useState<'describe' | 'review' | 'test' | 'saved' | null>(null);
  const [instructions, setInstructions] = useState('');
  const [examples, setExamples] = useState('');
  const [review, setReview] = useState<SkillReview | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const [sample, setSample] = useState('');
  const [expected, setExpected] = useState('');
  const [rehearsal, setRehearsal] = useState<SkillRehearsal | null>(null);
  const [draft, setDraft] = useState<DraftRef | null>(null);
  const [feedback, setFeedback] = useState('');
  const [acknowledged, setAcknowledged] = useState(false);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [saved, setSaved] = useState<Saved[]>([]);
  const [savedLoaded, setSavedLoaded] = useState(false);
  const prefix = useId();
  const panel = useRef<HTMLDivElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const locked = useRef(false);
  const base = `/api/ai-team/learning/${agent.id}`;
  const colors = { '--skill-tint': agent.tint, '--skill-ink': agent.ink } as CSSProperties;
  useEffect(() => { if (view) panel.current?.focus(); }, [view]);
  function close() { if (locked.current) return; setView(null); opener.current?.focus(); }
  async function request(body: unknown) {
    return readApiResponse(await fetch(`${base}/teach`, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'text/event-stream' }, body: JSON.stringify(body) }));
  }
  async function action(label: string, work: () => Promise<void>) {
    if (locked.current) return;
    locked.current = true; setBusy(label); setError(''); setNotice('');
    try { await work(); } catch (e) { console.error('[teach-skill]', e); setError(e instanceof Error ? e.message : 'This step could not finish.'); }
    finally { locked.current = false; setBusy(''); }
  }
  async function loadSaved() {
    setView('saved'); setSavedLoaded(false);
    await action('Loading skills…', async () => {
      const data = await readApiResponse<{ skills: Saved[] }>(await fetch(base, { cache: 'no-store' }));
      setSaved(data.skills); setSavedLoaded(true);
    });
  }
  function changeField(key: keyof Procedure, value: string) {
    if (!review) return;
    setReview({ ...review, spec: { ...review.spec, [key]: key === 'steps' || key === 'verification' ? value.split('\n') : value } });
    setConfirmed(false); setRehearsal(null); setAcknowledged(false);
  }
  const primary = `${styles.button} ${styles.primary}`;
  return <div style={colors} data-agent-skill-cards={agent.id}>
    <div className={styles.prompts} role="group" aria-label={`${agent.name} suggestions`}>
      <button ref={opener} type="button" className={styles.prompt} disabled={disabled} title="Show me how you like this done" onClick={() => { setError(''); setNotice(''); setView(review ? 'review' : 'describe'); }}>
        <GraduationCap size={14} aria-hidden="true" /><span>Teach me a skill</span>
      </button>
      {skillSuggestions(agent).map(item => <button key={item.label} type="button" className={styles.prompt} disabled={disabled} title={item.description} onClick={() => onDraft(item.prompt)}><ArrowUpRight size={14} aria-hidden="true" /><span>{item.label}</span></button>)}
      <button type="button" className={styles.saved} disabled={disabled || !!busy} onClick={() => void loadSaved()}>My saved skills</button>
    </div>
    {view && <div ref={panel} role="region" aria-labelledby={`${prefix}-title`} tabIndex={-1} className={styles.panel} onKeyDown={e => { if (e.key === 'Escape') { e.stopPropagation(); close(); } }}>
      <header className={styles.header}><div><h3 id={`${prefix}-title`}>{view === 'saved' ? `${agent.name}’s skills` : 'Teach me a skill'}</h3><p>{view === 'describe' ? '1 · Describe' : view === 'review' ? '2 · Review the procedure' : view === 'test' ? '3 · Rehearse, then approve' : 'Reusable procedures · no schedules'}</p></div><button type="button" aria-label="Close skill teaching" className={styles.close} disabled={!!busy} onClick={close}><X size={17} /></button></header>
      <div className={styles.body}>
        {view === 'describe' && <>
          <p>Tell {agent.name} what to do, when to do it, and what a good result looks like. Use fictional examples, not patient data or passwords.</p>
          <label className={styles.field}>Your instructions<textarea value={instructions} maxLength={12000} rows={5} placeholder="When I ask for a referral follow-up, use a warm tone, keep it brief, and ask me before sending…" onChange={e => setInstructions(e.target.value)} disabled={!!busy} /></label>
          <label className={styles.field}>Examples or recording transcript · optional<textarea value={examples} maxLength={6000} rows={3} placeholder="Paste a good example, something to avoid, or a narrated screen recording’s transcript." onChange={e => setExamples(e.target.value)} disabled={!!busy} /></label>
          <p>Recording transcripts are supported here; video files are not analyzed. The AI checks your instructions, not model training.</p>
          <button type="button" className={primary} disabled={!!busy || instructions.trim().length < 20} onClick={() => void action('Reviewing instructions…', async () => { const data = await request({ action: 'review', instructions, examples }); setReview(draft && review ? { ...data, title: review.title } : data); setConfirmed(false); setRehearsal(null); setView('review'); })}>Review my instructions</button>
        </>}
        {view === 'review' && review && <>
          {(review.questions.length > 0 || review.warnings.length > 0) && <div className={styles.notice}>
            <strong>Check before continuing</strong>{[...review.questions, ...review.warnings].map((text, i) => <p key={i}>{text}</p>)}
            <p>Edit the procedure below or go back and add the missing information.</p>
          </div>}
          <label className={styles.field}>Skill name<input value={review.title} maxLength={120} disabled={!!busy || !!draft} onChange={e => setReview({ ...review, title: e.target.value })} /></label>
          {fields.map(field => <label key={field.key} className={styles.field}>{field.label}<textarea rows={field.key === 'steps' ? 5 : 2} maxLength={field.max} value={Array.isArray(review.spec[field.key]) ? (review.spec[field.key] as string[]).join('\n') : review.spec[field.key] as string} onChange={e => changeField(field.key, e.target.value)} disabled={!!busy} /></label>)}
          <label className={styles.check}><input type="checkbox" checked={confirmed} onChange={e => setConfirmed(e.target.checked)} disabled={!!busy} />I have resolved missing details and reviewed the steps and approval boundaries.</label>
          <div className={styles.actions}><button type="button" className={styles.button} disabled={!!busy} onClick={() => setView('describe')}>Back to instructions</button><button type="button" className={primary} disabled={!!busy || !confirmed || !SkillSpec.safeParse(review.spec).success || review.title.trim().length < 3} onClick={() => { setRehearsal(null); setAcknowledged(false); setFeedback(''); setView('test'); }}>Try with sample data</button></div>
        </>}
        {view === 'test' && review && <>
          <div className={styles.notice}>This is a text-only rehearsal. It cannot open a browser, change your website, read your inbox, send email, or verify delivery. Saving will make the procedure available to this agent, not schedule it.</div>
          <label className={styles.field}>Sample task and fictional inputs<textarea value={sample} maxLength={6000} rows={3} disabled={!!busy || !!rehearsal} onChange={e => setSample(e.target.value)} /></label>
          <label className={styles.field}>Expected result<textarea value={expected} maxLength={2000} rows={2} disabled={!!busy || !!rehearsal} onChange={e => setExpected(e.target.value)} /></label>
          {!rehearsal && <button type="button" className={primary} disabled={!!busy || sample.trim().length < 10 || expected.trim().length < 10} onClick={() => void action('Rehearsing with sample data…', async () => {
            const next = await request({ action: 'prepare', title: review.title, spec: review.spec, ...(draft || {}) });
            setDraft(next);
            const result = await request({ action: 'rehearse', ...next, sample, expected });
            setRehearsal(result.rehearsal); setAcknowledged(false);
          })}>Run sample rehearsal</button>}
          {draft && !rehearsal && <p>An inactive draft is retained in My saved skills if you leave or the rehearsal fails.</p>}
          {rehearsal && <>
            <h4>Sample output · simulation only</h4><p className={styles.output}>{rehearsal.output}</p>
            {rehearsal.checks.map((c, i) => <p key={i}><strong>{c.result === 'pass' ? 'Sample check passed' : c.result === 'needs_work' ? 'Needs changes' : 'Not tested'} · {c.name}</strong><br />{c.detail}</p>)}
            {rehearsal.limitations.map((text, i) => <p key={i}>{text}</p>)}
            <label className={styles.field}>Your review: expected versus observed result<textarea value={feedback} maxLength={1200} rows={3} disabled={!!busy} placeholder="Explain what matched your expected result and any remaining limits (at least 30 characters)." onChange={e => setFeedback(e.target.value)} /></label>
            <label className={styles.check}><input type="checkbox" checked={acknowledged} onChange={e => setAcknowledged(e.target.checked)} disabled={!!busy} />I reviewed this sample and accept that real actions still need their own checks and approvals.</label>
            <button type="button" className={primary} disabled={!!busy || !acknowledged || feedback.trim().length < 30 || rehearsal.checks.some(c => c.result === 'needs_work')} onClick={() => void action('Saving for reuse…', async () => {
              await request({ action: 'approve', ...draft, feedback, acknowledged });
              setNotice('Saved for this agent to reuse when you ask. No schedule or real-world test was performed.');
              setReview(null); setDraft(null); setRehearsal(null); setInstructions(''); setExamples(''); setSample(''); setExpected(''); setView('describe');
            })}>Save for reuse</button>
          </>}
          <div className={styles.actions}><button type="button" className={styles.button} disabled={!!busy} onClick={() => { setRehearsal(null); setConfirmed(false); setAcknowledged(false); setView('review'); }}>Edit and rehearse again</button></div>
        </>}
        {view === 'saved' && <>
          <p>Approved skills guide this agent when relevant to your request. Drafts are inactive. Manage versions and disable skills in Workspace → Knowledge Base.</p>
          <button type="button" className={styles.button} disabled={!!busy} onClick={() => { setReview(null); setDraft(null); setRehearsal(null); setInstructions(''); setExamples(''); setSample(''); setExpected(''); setView('describe'); }}>Teach a new skill</button>
          {!busy && !savedLoaded && <button type="button" className={styles.button} onClick={() => void loadSaved()}>Retry loading</button>}
          {savedLoaded && !saved.length && <p>No saved skills for {agent.name} yet.</p>}
          {saved.map(skill => <div className={styles.listItem} key={skill.id}><strong>{skill.title}</strong><p>{skill.activeVersion !== null ? `Available · version ${skill.activeVersion}` : 'Inactive draft'}</p>
            {skill.activeVersion !== null ? <button type="button" className={styles.button} disabled={!!busy || disabled} onClick={() => { onDraft(`Use my approved skill “${skill.title}” for this task. Ask me for any missing inputs before acting. Keep all existing approval requirements.`); close(); }}>Use this skill</button>
              : <button type="button" className={styles.button} disabled={!!busy} onClick={() => { const latest = skill.versions[0]; if (!latest || !SkillSpec.safeParse(latest.spec).success) { setError('This draft cannot be opened here. Review it in Knowledge Base.'); return; } setReview({ title: skill.title, spec: latest.spec, questions: [], warnings: [] }); setDraft({ id: skill.id, version: latest.version }); setConfirmed(false); setRehearsal(null); setAcknowledged(false); setFeedback(''); setSample(''); setExpected(''); setView('review'); }}>Continue teaching</button>}
          </div>)}
        </>}
        {busy && <p role="status">{busy}</p>}
        {error && <div role="alert" className={styles.error}>{error}</div>}
        {notice && <div role="status" className={styles.notice}>{notice}</div>}
      </div>
    </div>}
  </div>;
}
