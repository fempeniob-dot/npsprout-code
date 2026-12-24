import { MarketIntelClient } from '@/components/market-intel-client';
import { GatedPage } from '@/components/gated-page';

export const dynamic = 'force-dynamic';

export default function MarketIntelPage() {
  return <GatedPage feature="market-intelligence"><MarketIntelClient /></GatedPage>;
}
