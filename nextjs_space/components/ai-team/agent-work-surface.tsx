'use client';
import { useEffect, useState } from 'react';
import { getAiAgent } from '@/lib/ai-team/agents';
import type { AgentId } from '@/lib/ai-team/workspace-layout';
import EmbeddedLiveFeed, { useVisualSessions } from './embedded-live-feed';
import RemoteBrowserLauncher from './remote-browser-launcher';
import styles from './agent-workspace.module.css';

import WebsiteDraftPreview from './website-draft-preview';
export { WebsiteDraftPreview };
/** Displays the existing sessions and renderer. It does not create an alternative browser runtime. */
export default function AgentWorkSurface({ agentId, userId }: { agentId: AgentId; userId: string }) {
  const agent = getAiAgent(agentId);
  const sessions = useVisualSessions(agent.available && !agent.standby);
  const own = sessions.filter(s => s.agentId === agent.copilotAgentId);
  const [selected, setSelected] = useState('');
  const [dismissed, setDismissed] = useState(false);
  const [preview, setPreview] = useState(false);
  useEffect(() => {
    if (!selected && own.length && !dismissed) setSelected(own[0].executionId);
  }, [own, selected, dismissed]);
  if (!agent.available || agent.standby) return null;
  const present = own.some(s => s.executionId === selected);
  return <div className={styles.workSurface} data-work-surface={agentId}>
    <div className={styles.surfaceBar}>
      <label>Browser session <select aria-label={`${agent.name} browser session`} value={selected} onChange={e => setSelected(e.target.value)} disabled={!own.length}>
        <option value="">{own.length ? 'Choose a browser' : 'No active browsers'}</option>
        {selected && !present && <option value={selected}>Selected browser unavailable</option>}
        {own.map((s, i) => <option key={s.executionId} value={s.executionId}>Browser {i + 1} · {s.state} · {s.page}</option>)}
      </select></label>
      {agent.area === 'website' && <button type="button" aria-pressed={preview} onClick={() => setPreview(v => !v)}>{preview ? 'Hide website preview' : 'Show website preview'}</button>}
    </div>
    <details className={styles.launcher}><summary>Open another browser</summary><RemoteBrowserLauncher agents={[{ id: agent.copilotAgentId, name: agent.name }]} /></details>
    <div className={styles.surfaceColumns} data-with-preview={preview}>
      <div className={styles.browserView}>
        {present ? <EmbeddedLiveFeed key={selected} userId={userId} agentId={agentId} executionId={selected} sessions={own} onAgent={() => {}} onClose={() => { setSelected(''); setDismissed(true); }} /> : <p className={styles.surfaceNote}>{selected ? 'This browser is no longer available. Select another session or open a new browser. No other session is being substituted.' : 'No live browser for this teammate yet. Ask for a browsing task in chat, or open a browser above. Only actual session screenshots appear here.'}</p>}
      </div>
      {preview && <WebsiteDraftPreview />}
    </div>
  </div>;
}
