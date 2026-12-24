'use client';

import { useState, useEffect } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import {
  Users, DollarSign, Zap, MessageSquare, TrendingUp, TrendingDown,
  Minus, Sparkles, ArrowRight, Loader2,
} from 'lucide-react';
import { motion } from 'framer-motion';
import Link from 'next/link';

interface ResultsData {
  month: string;
  thisMonth: { patients: number; estValue: number; actions: number; inquiryBucket: string | null };
  lastMonth: { patients: number; estValue: number; actions: number; inquiryBucket: string | null };
  deltas: { patients: number; estValue: number; actions: number };
  inquiryTrend: 'up' | 'down' | 'flat' | 'none';
  referringCount: number;
  totalContacts: number;
  profileStrength: number;
  story: string;
}

function Delta({ value }: { value: number }) {
  if (value === 0) {
    return (
      <span className="inline-flex items-center gap-0.5 text-[11px] font-medium text-muted-foreground">
        <Minus className="w-3 h-3" /> 0%
      </span>
    );
  }
  const up = value > 0;
  return (
    <span className={`inline-flex items-center gap-0.5 text-[11px] font-semibold ${up ? 'text-green-600' : 'text-red-500'}`}>
      {up ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
      {up ? '+' : ''}{value}%
    </span>
  );
}

function StrengthRing({ value }: { value: number }) {
  const r = 26;
  const c = 2 * Math.PI * r;
  const offset = c - (value / 100) * c;
  const color = value >= 75 ? '#16a34a' : value >= 45 ? '#23864f' : '#d97706';
  return (
    <div className="relative w-[68px] h-[68px] flex-shrink-0">
      <svg className="w-full h-full -rotate-90" viewBox="0 0 68 68">
        <circle cx="34" cy="34" r={r} fill="none" stroke="currentColor" strokeWidth="6" className="text-muted/40" />
        <motion.circle
          cx="34" cy="34" r={r} fill="none" stroke={color} strokeWidth="6" strokeLinecap="round"
          strokeDasharray={c} initial={{ strokeDashoffset: c }} animate={{ strokeDashoffset: offset }}
          transition={{ duration: 1, ease: 'easeOut' }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-lg font-bold leading-none" style={{ color }}>{value}</span>
        <span className="text-[8px] text-muted-foreground">/ 100</span>
      </div>
    </div>
  );
}

const TREND_LABEL: Record<string, string> = {
  up: 'Trending up', down: 'Dipped', flat: 'Steady', none: 'Add this month',
};

export function ResultsStrip() {
  const [data, setData] = useState<ResultsData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/results-summary')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => { if (d && !d.error) setData(d); })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <Card className="border-primary/15">
        <CardContent className="p-5 flex items-center justify-center min-h-[120px]">
          <Loader2 className="w-5 h-5 animate-spin text-primary" />
        </CardContent>
      </Card>
    );
  }
  if (!data) return null;

  const chips = [
    { label: 'New patients', value: String(data.thisMonth.patients), icon: Users, delta: data.deltas.patients, accent: 'text-primary' },
    { label: 'Est. value', value: `$${data.thisMonth.estValue.toLocaleString()}`, icon: DollarSign, delta: data.deltas.estValue, accent: 'text-green-600' },
    { label: 'Actions taken', value: String(data.thisMonth.actions), icon: Zap, delta: data.deltas.actions, accent: 'text-amber-600' },
    { label: 'Inquiries', value: data.thisMonth.inquiryBucket || '—', icon: MessageSquare, delta: null as number | null, accent: 'text-violet-600', trend: data.inquiryTrend },
  ];

  return (
    <Card className="border-primary/15 overflow-hidden">
      <CardContent className="p-4 sm:p-5">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-primary/10 flex items-center justify-center">
              <TrendingUp className="w-4 h-4 text-primary" />
            </div>
            <div>
              <h3 className="text-sm font-semibold leading-none">Your Results</h3>
              <p className="text-[11px] text-muted-foreground mt-0.5">{data.month}</p>
            </div>
          </div>
          <Link href="/lead-attribution" className="text-[11px] font-medium text-primary inline-flex items-center gap-0.5 hover:underline">
            Full breakdown <ArrowRight className="w-3 h-3" />
          </Link>
        </div>

        {/* Stat chips: horizontal scroll on mobile, grid on larger screens */}
        <div className="flex gap-2.5 overflow-x-auto pb-1 -mx-1 px-1 snap-x sm:grid sm:grid-cols-4 sm:overflow-visible">
          {chips.map((chip) => {
            const Icon = chip.icon;
            return (
              <div
                key={chip.label}
                className="snap-start flex-shrink-0 min-w-[130px] sm:min-w-0 rounded-xl border bg-card p-3"
              >
                <div className="flex items-center justify-between mb-1.5">
                  <Icon className={`w-4 h-4 ${chip.accent}`} />
                  {chip.delta !== null && chip.delta !== undefined
                    ? <Delta value={chip.delta} />
                    : chip.trend
                      ? <span className="text-[10px] font-medium text-muted-foreground">{TREND_LABEL[chip.trend]}</span>
                      : null}
                </div>
                <div className="text-xl font-bold leading-none">{chip.value}</div>
                <div className="text-[11px] text-muted-foreground mt-1">{chip.label}</div>
              </div>
            );
          })}
        </div>

        {/* Growth Story */}
        <div className="mt-3 rounded-xl bg-primary/[0.04] border border-primary/10 p-3.5 flex items-start gap-3">
          <StrengthRing value={data.profileStrength} />
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 mb-1">
              <Sparkles className="w-3.5 h-3.5 text-primary" />
              <span className="text-xs font-semibold">Your Growth Story</span>
            </div>
            <p className="text-[12.5px] text-foreground/80 leading-relaxed">{data.story}</p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
