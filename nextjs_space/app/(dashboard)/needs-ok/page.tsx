import { GatedPage } from '@/components/gated-page';
import NeedsOk from '@/components/ai-team/needs-ok';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Needs your OK' };

export default function NeedsOkPage() {
  return <GatedPage feature="dashboard"><NeedsOk /></GatedPage>;
}
