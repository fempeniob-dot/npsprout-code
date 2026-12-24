'use client';
import { useEffect, useState } from 'react';
/** Only the member's explicitly opened dock relaxes modal focus trapping. */
export function useAgentDock() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const sync = () => setOpen(document.documentElement.dataset.agentDock === 'open');
    sync(); window.addEventListener('np:agent-dock', sync);
    return () => window.removeEventListener('np:agent-dock', sync);
  }, []);
  return open;
}
