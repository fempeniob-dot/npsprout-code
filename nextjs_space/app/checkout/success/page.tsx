import { Suspense } from 'react';
import { CheckoutSuccessClient } from '@/components/billing/checkout-success-client';

export const dynamic = 'force-dynamic';

export default function CheckoutSuccessPage() {
  return (
    <Suspense fallback={null}>
      <CheckoutSuccessClient />
    </Suspense>
  );
}
