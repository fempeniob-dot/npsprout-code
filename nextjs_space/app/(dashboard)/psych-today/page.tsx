import { PsychTodayClient } from '@/components/psych-today-client';
import { GatedPage } from '@/components/gated-page';

export const dynamic = 'force-dynamic';

export default function PsychTodayPage() {
  return <GatedPage feature="psych-today"><PsychTodayClient /></GatedPage>;
}
