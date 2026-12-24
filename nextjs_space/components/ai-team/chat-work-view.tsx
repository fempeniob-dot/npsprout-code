'use client';
import { useEffect, useState } from 'react';
import type { AiAgent } from '@/lib/ai-team/agents';
import type { FeedSession } from '@/lib/browser-vision/live-feed-types';
import { useAgentJobs, type AgentJob } from './interface-control';
import EmbeddedLiveFeed from './embedded-live-feed';
import WebsiteDraftPreview from './website-draft-preview';
import { websiteIdFromPage } from '@/lib/ai-team/website-preview';
import { optionalWorkDisplay } from '@/lib/ai-team/data-work';
import styles from './agent-workspace.module.css';

/** Presentation only: the root controller owns execution, not this collapsible view. */
export default function ChatWorkView({ agent, userId, sessions, executionId, job, controlsOnly = false, visible = true, task, dataResultId }: {
  agent: AiAgent; userId: string; sessions: FeedSession[]; executionId?: string | null; job?: AgentJob; controlsOnly?: boolean; visible?: boolean; task?: string; dataResultId?: string;
}) {
  const { takeover, pause, resume } = useAgentJobs();
  const human = job?.control === 'user_control';
  const [open, setOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const selected = dataResultId ? undefined : job?.running ? job.executionId : executionId || job?.executionId;
  const own = sessions.filter(s => s.agentId === agent.copilotAgentId);
  const session = selected ? own.find(s => s.executionId === selected) : undefined;
  const page = session?.page || job?.page;
  const external = session?.adapter === 'headless';
  const websiteId = !external ? websiteIdFromPage(page) : undefined;
  const optional = optionalWorkDisplay(page, task);
  const website = !dataResultId && (!!websiteId || (agent.area === 'website' && !external && !optional));
  const identity = dataResultId || (job?.running ? job.id : selected) || (website ? 'saved-website' : undefined);
  const defaultOpen = !dataResultId && (website || !optional);
  useEffect(() => { if (identity) { setOpen(defaultOpen); setExpanded(false); } }, [identity]); // Apply the default only to a new task, never overwrite a member toggle.
  useEffect(() => {
    const change = (event: Event) => {
      const detail = (event as CustomEvent).detail;
      if (detail?.agentId !== agent.id && detail?.agentId !== agent.copilotAgentId) return;
      setOpen(value => event.type === 'np:open-browser-feed' ? true : !value);
    };
    window.addEventListener('np:toggle-agent-work', change);
    window.addEventListener('np:open-browser-feed', change);
    return () => { window.removeEventListener('np:toggle-agent-work', change); window.removeEventListener('np:open-browser-feed', change); };
  }, [agent.id, agent.copilotAgentId]);
  if (!agent.available || agent.standby) return null;
  if (!identity && !open) return null;
  return <section data-chat-work={agent.id} data-expanded={expanded} data-open={open} data-work-execution={selected || ''} className={styles.chatWork} aria-label={`${agent.name} work view`}>
    <div className={styles.chatWorkBar}>
      <button type="button" aria-expanded={open} aria-controls={`chat-work-${agent.id}`} onClick={() => setOpen(v => !v)}>{open ? 'Hide work' : 'Show work'}</button>
      <span title={dataResultId ? undefined : session?.page || job?.page}>{dataResultId ? 'Data results saved in chat' : session?.page || job?.page || 'Assigned work area'}</span>
      {job?.running && !external && <button type="button" disabled={!!job.question || job.takingControl} onClick={() => { setOpen(true); human ? resume(job.id, 'reassess') : takeover(job.id); }}>{job.takingControl ? 'Yielding…' : human ? 'Return to agent' : 'Take control'}</button>}
      {open && <button type="button" aria-pressed={expanded} onClick={() => setExpanded(v => !v)}>{expanded ? 'Compact view' : 'Larger view'}</button>}
    </div>
    <div id={`chat-work-${agent.id}`} hidden={!open} className={styles.chatWorkBody}>
      {dataResultId && <p className={styles.surfaceNote} role="status">These were data operations, not browser steps. Expand the saved result in this conversation for returned records and links. Showing this view does not start a browser or repeat the task.</p>}
      {human && job && <><p role="status" className={styles.surfaceNote}>You control this work area. {job.autoResumeTakeover ? 'After 15 quiet seconds it will re-inspect and continue.' : 'Automatic resume is off. Return to agent when ready.'} <button type="button" className="font-semibold underline" onClick={() => pause(job.id)}>Keep paused</button></p><div data-takeover-slot={job.id} hidden={!visible || !open} style={{ height: 260, minWidth: 0 }} aria-label={`${agent.name} interactive work area`} /></>}
      <div hidden={human}>
      {!dataResultId && (session || selected || job?.running || !website) && (session ? <EmbeddedLiveFeed key={selected} compact controlsOnly={controlsOnly} executionId={selected} userId={userId} agentId={agent.id} sessions={own} onAgent={() => {}} onClose={() => setOpen(false)} /> : <p className={styles.surfaceNote} role="status">{selected ? 'This work session is unavailable. No other session is being substituted.' : job?.running ? 'Opening this task’s assigned work area. Screenshots appear when its session is ready.' : 'No work session is selected. Ask for a task in this conversation; your chat stays here.'}</p>)}
      {website && <WebsiteDraftPreview key={`${userId}:${websiteId || 'owned'}:${job?.id || 'idle'}`} websiteId={websiteId} taskId={job?.id} active={visible && open && !human} />}
      </div>
    </div>
  </section>;
}
