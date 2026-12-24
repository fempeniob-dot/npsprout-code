'use client';

import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { LucideIcon, ArrowRight } from 'lucide-react';
import Link from 'next/link';

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description: string;
  actionLabel?: string;
  actionHref?: string;
  onAction?: () => void;
  secondaryLabel?: string;
  secondaryHref?: string;
  tips?: string[];
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  actionLabel,
  actionHref,
  onAction,
  secondaryLabel,
  secondaryHref,
  tips,
}: EmptyStateProps) {
  return (
    <Card>
      <CardContent className="pt-10 pb-10 text-center">
        <div className="w-14 h-14 rounded-2xl bg-primary/10 flex items-center justify-center mx-auto mb-4">
          <Icon className="w-7 h-7 text-primary" />
        </div>
        <h3 className="font-semibold text-base mb-1">{title}</h3>
        <p className="text-sm text-muted-foreground max-w-md mx-auto leading-relaxed">
          {description}
        </p>

        {tips && tips.length > 0 && (
          <div className="mt-4 max-w-sm mx-auto space-y-1.5">
            {tips.map((tip, i) => (
              <p key={i} className="text-xs text-muted-foreground flex items-start gap-2 text-left">
                <span className="text-primary font-bold mt-0.5">•</span>
                <span>{tip}</span>
              </p>
            ))}
          </div>
        )}

        <div className="flex items-center justify-center gap-3 mt-5">
          {actionLabel && actionHref && (
            <Link href={actionHref}>
              <Button size="sm">
                {actionLabel} <ArrowRight className="w-3.5 h-3.5 ml-1" />
              </Button>
            </Link>
          )}
          {actionLabel && onAction && (
            <Button size="sm" onClick={onAction}>
              {actionLabel} <ArrowRight className="w-3.5 h-3.5 ml-1" />
            </Button>
          )}
          {secondaryLabel && secondaryHref && (
            <Link href={secondaryHref}>
              <Button variant="outline" size="sm">{secondaryLabel}</Button>
            </Link>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
