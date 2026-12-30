'use client';

import { useState, useEffect } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  Eye, Globe, Star, FileText, PenTool, ArrowRight, CheckCircle2,
  Circle, TrendingUp, Sparkles
} from 'lucide-react';
import { motion } from 'framer-motion';
import Link from 'next/link';

interface VisibilityChannel {
  id: string;
  name: string;
  description: string;
  icon: any;
  href: string;
  color: string;
  bg: string;
  statusKey: string;
}

const CHANNELS: VisibilityChannel[] = [
  {
    id: 'pt',
    name: 'Psychology Today',
    description: 'Profile optimization & ZIP rotation',
    icon: Star,
    href: '/psych-today',
    color: 'text-yellow-600',
    bg: 'bg-yellow-100 dark:bg-yellow-900/30',
    statusKey: 'pt_profile_optimized',
  },
  {
    id: 'gbp',
    name: 'Google Business',
    description: 'Posts & review management',
    icon: Globe,
    href: '/community-groups',
    color: 'text-violet-600',
    bg: 'bg-violet-100 dark:bg-violet-900/30',
    statusKey: 'first_gbp_post',
  },
  {
    id: 'website',
    name: 'Practice Website',
    description: 'Your online presence hub',
    icon: Globe,
    href: '/my-website',
    color: 'text-violet-600',
    bg: 'bg-violet-100 dark:bg-violet-900/30',
    statusKey: 'website_published',
  },
  {
    id: 'bio',
    name: 'Professional Bio',
    description: 'AI-generated for every platform',
    icon: PenTool,
    href: '/bio-generator',
    color: 'text-purple-600',
    bg: 'bg-purple-100 dark:bg-purple-900/30',
    statusKey: 'first_bio_generated',
  },
];

export function VisibilityDashboard() {
  const [channelStatus, setChannelStatus] = useState<Record<string, boolean>>({});
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const d = localStorage.getItem('visibility_dashboard_dismissed');
      if (d) setDismissed(true);
    }

    fetch('/api/milestones')
      .then(r => r.json())
      .then(data => {
        const status: Record<string, boolean> = {};
        CHANNELS.forEach(ch => {
          status[ch.id] = data?.milestones?.some((m: any) => m.id === ch.statusKey && m.achieved) || false;
        });
        setChannelStatus(status);
      })
      .catch(() => {});
  }, []);

  if (dismissed) return null;

  const activeCount = Object.values(channelStatus).filter(Boolean).length;
  const totalChannels = CHANNELS.length;
  const allActive = activeCount === totalChannels;

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.3 }}
    >
      <Card className="border-[#23864f]/15 bg-gradient-to-br from-[#23864f]/[0.02] to-transparent">
        <CardContent className="pt-4 pb-4">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-[#23864f]/10 flex items-center justify-center">
                <Eye className="w-4 h-4 text-[#23864f]" />
              </div>
              <div>
                <h4 className="text-sm font-semibold">Your Visibility Stack</h4>
                <p className="text-[10px] text-muted-foreground">Patients find you through multiple channels</p>
              </div>
            </div>
            <Badge variant="secondary" className={`text-[10px] ${
              allActive ? 'bg-green-100 text-green-700' : 'bg-violet-100 text-violet-700'
            }`}>
              {activeCount}/{totalChannels} active
            </Badge>
          </div>

          <div className="grid grid-cols-2 gap-2">
            {CHANNELS.map(channel => {
              const isActive = channelStatus[channel.id];
              const Icon = channel.icon;
              return (
                <Link key={channel.id} href={channel.href}>
                  <div className={`flex items-center gap-2 p-2.5 rounded-lg border transition-all hover:shadow-sm ${
                    isActive
                      ? 'border-green-200 bg-green-50/50 dark:border-green-900 dark:bg-green-950/20'
                      : 'border-border hover:border-primary/30 hover:bg-accent/50'
                  }`}>
                    <div className={`w-7 h-7 rounded-md ${channel.bg} flex items-center justify-center flex-shrink-0`}>
                      <Icon className={`w-3.5 h-3.5 ${channel.color}`} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-[11px] font-medium truncate">{channel.name}</p>
                      <p className="text-[9px] text-muted-foreground truncate">{channel.description}</p>
                    </div>
                    {isActive ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-green-500 flex-shrink-0" />
                    ) : (
                      <ArrowRight className="w-3 h-3 text-muted-foreground/40 flex-shrink-0" />
                    )}
                  </div>
                </Link>
              );
            })}
          </div>

          {!allActive && (
            <p className="text-[10px] text-muted-foreground mt-2.5 flex items-center gap-1">
              <TrendingUp className="w-3 h-3 text-primary" />
              Practices with 3+ active channels see 5× more patient inquiries
            </p>
          )}

          {allActive && (
            <div className="mt-2.5 flex items-center justify-between">
              <p className="text-[10px] text-green-600 flex items-center gap-1">
                <Sparkles className="w-3 h-3" /> All channels active — maximum visibility!
              </p>
              <button
                onClick={(e) => {
                  e.preventDefault();
                  localStorage.setItem('visibility_dashboard_dismissed', 'true');
                  setDismissed(true);
                }}
                className="text-[9px] text-muted-foreground hover:text-foreground"
              >
                Hide
              </button>
            </div>
          )}
        </CardContent>
      </Card>
    </motion.div>
  );
}
