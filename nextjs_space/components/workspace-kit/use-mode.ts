'use client';
// Agents or Manual for one page. The address says which; without it, the way the member last worked is used.
import { useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { WORK_MODE_KEY, type WorkMode } from '@/components/ai-team/mode-switch';

export function usePageMode(): WorkMode | null {
  const view = useSearchParams()?.get('view'), asked: WorkMode | null = view === 'agents' ? 'agents' : view === 'manual' ? 'standard' : null;
  const [saved, setSaved] = useState<WorkMode | null>(null);
  useEffect(() => { try { setSaved(localStorage.getItem(WORK_MODE_KEY) === 'agents' ? 'agents' : 'standard'); } catch { setSaved('standard'); } }, []);
  return asked ?? saved;
}
