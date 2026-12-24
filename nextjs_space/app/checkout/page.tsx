import { Suspense } from 'react';
import { CheckoutStartClient } from '@/components/billing/checkout-start-client';

export const dynamic = 'force-dynamic';

export default function CheckoutPage() {
  return (
    <Suspense fallback={null}>
      <CheckoutStartClient />
    </Suspense>
  );
}
