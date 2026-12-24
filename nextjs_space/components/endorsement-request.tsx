'use client';

import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Award, Copy, CheckCircle2, ChevronDown, ChevronUp, Mail, Users, Lightbulb } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'sonner';

const ENDORSEMENT_TEMPLATE = `Hi [Colleague Name],

I hope you're doing well! I'm reaching out with a quick ask.

I'm updating my Psychology Today profile to better connect with patients who could benefit from my services. PT has an endorsement feature where colleagues can leave a brief recommendation that appears on my profile — it really helps build trust with prospective patients.

Would you be willing to write a short endorsement for me? It only takes a couple of minutes:

1. Go to my profile: [YOUR PT PROFILE URL]
2. Click the "Endorse" button near the top
3. Write a brief note about working with me (even 2-3 sentences helps!)

Some things you might mention:
- Your experience collaborating with me on patient care
- My clinical approach or communication style
- What makes you confident referring patients to me

No pressure at all — I completely understand if you're too busy. And if there's anything I can do to support your practice in return, please don't hesitate to ask.

Thank you so much!
[Your Name]`;

const WHO_TO_ASK = [
  { title: 'Former supervisors', desc: 'They can speak to your clinical skills and growth', icon: Users },
  { title: 'Co-treating providers', desc: 'Therapists or PCPs you\'ve collaborated with on shared patients', icon: Users },
  { title: 'Colleagues who\'ve seen your work', desc: 'Peers who can vouch for your clinical judgment', icon: Users },
];

export function EndorsementRequest() {
  const [expanded, setExpanded] = useState(false);
  const [copied, setCopied] = useState(false);

  const copyTemplate = () => {
    navigator.clipboard.writeText(ENDORSEMENT_TEMPLATE);
    setCopied(true);
    toast.success('Email template copied!');
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <Card>
      <CardHeader className="pb-3 cursor-pointer" onClick={() => setExpanded(!expanded)}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="p-2 bg-amber-100 dark:bg-amber-900/40 rounded-lg">
              <Award className="w-4 h-4 text-amber-600 dark:text-amber-400" />
            </div>
            <div>
              <CardTitle className="text-base">Ask for a PT Endorsement</CardTitle>
              <CardDescription className="text-xs mt-0.5">
                Endorsements from colleagues appear on your profile and build patient trust.
              </CardDescription>
            </div>
          </div>
          {expanded ? <ChevronUp className="w-4 h-4 text-muted-foreground" /> : <ChevronDown className="w-4 h-4 text-muted-foreground" />}
        </div>
      </CardHeader>
      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
          >
            <CardContent className="space-y-4 pt-0">
              {/* Who to ask */}
              <div>
                <p className="text-xs font-medium text-muted-foreground mb-2 uppercase tracking-wide">Who to ask</p>
                <div className="grid gap-2">
                  {WHO_TO_ASK.map((item, i) => (
                    <div key={i} className="flex items-start gap-2.5 p-2.5 rounded-lg bg-muted/30">
                      <item.icon className="w-4 h-4 text-primary mt-0.5 flex-shrink-0" />
                      <div>
                        <p className="text-sm font-medium">{item.title}</p>
                        <p className="text-xs text-muted-foreground">{item.desc}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Email template */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Email Template</p>
                  <Button variant="outline" size="sm" onClick={copyTemplate}>
                    {copied ? <CheckCircle2 className="w-3.5 h-3.5 mr-1.5 text-green-600" /> : <Copy className="w-3.5 h-3.5 mr-1.5" />}
                    {copied ? 'Copied!' : 'Copy'}
                  </Button>
                </div>
                <div className="bg-muted/40 rounded-lg p-4 text-xs leading-relaxed whitespace-pre-wrap font-mono border">
                  {ENDORSEMENT_TEMPLATE}
                </div>
              </div>

              {/* Tip */}
              <div className="flex items-start gap-2 p-3 bg-amber-50 dark:bg-amber-950/20 rounded-lg border border-amber-200 dark:border-amber-800">
                <Lightbulb className="w-4 h-4 text-amber-600 mt-0.5 flex-shrink-0" />
                <p className="text-xs text-amber-800 dark:text-amber-300">
                  <strong>Tip:</strong> Replace the bracketed text with your details before sending. Aim for 3-5 endorsements — that\'s enough to build credibility without looking like you asked everyone you know.
                </p>
              </div>
            </CardContent>
          </motion.div>
        )}
      </AnimatePresence>
    </Card>
  );
}
