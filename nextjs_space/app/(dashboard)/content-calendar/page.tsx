import { ContentCalendarClient } from '@/components/content-calendar-client';
import { GatedPage } from '@/components/gated-page';

export const dynamic = 'force-dynamic';

export default function ContentCalendarPage() {
  return <GatedPage feature="content-calendar"><ContentCalendarClient /></GatedPage>;
}
