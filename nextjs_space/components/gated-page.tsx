'use client';

import { FeatureGate } from '@/components/feature-gate';

interface GatedPageProps {
  feature: string;
  children: React.ReactNode;
}

export function GatedPage({ feature, children }: GatedPageProps) {
  return <FeatureGate feature={feature}>{children}</FeatureGate>;
}
