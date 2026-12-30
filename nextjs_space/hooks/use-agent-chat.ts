'use client';

import { useFeatureAccess } from '@/hooks/use-feature-access';

/** True once we know that this member can open the agents' chat, so no button to it leads to a locked page. */
export function useAgentChat(): boolean {
  const { loading, isUnlocked } = useFeatureAccess();
  return !loading && isUnlocked('dashboard');
}
