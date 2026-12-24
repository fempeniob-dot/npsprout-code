'use client';

import { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ClipboardList, AlertTriangle, Sparkles } from 'lucide-react';
import { FadeIn } from '@/components/ui/animate';

interface Digest {
  readyToSubmit: Array<{ id: string; directory: string; clientName: string }>;
  needsUpdate: Array<{ id: string; directory: string; clientName: string }>;
  missing: Array<{ clientId: string; clientName: string; missingDirectories: string[] }>;
  totals: { clients: number; listings: number; active: number; skills: number };
}

export function SubmissionDigest({ onOpenListings }: { onOpenListings: () => void }) {
  const [digest, setDigest] = useState<Digest | null>(null);

  useEffect(() => {
    fetch('/api/admin/sitebot/digest')
      .then((r) => r.json())
      .then((d: Digest) => setDigest(d?.totals ? d : null))
      .catch(() => {});
  }, []);

  if (!digest) return null;

  const empty = digest.readyToSubmit.length === 0 && digest.needsUpdate.length === 0 && digest.missing.length === 0;

  return (
    <FadeIn delay={0.15}>
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between gap-2">
            <CardTitle className="flex items-center gap-2 text-base">
              <ClipboardList className="w-4 h-4" /> Directory Submission Queue
            </CardTitle>
            <Button variant="outline" size="sm" onClick={onOpenListings}>Open Listings</Button>
          </div>
          <p className="text-xs text-muted-foreground">
            {digest.totals.active} active listing(s) across {digest.totals.clients} client(s) · {digest.totals.skills} directory skill(s) enabled
          </p>
        </CardHeader>
        <CardContent className="space-y-4">
          {empty ? (
            <p className="text-sm text-muted-foreground py-2 text-center">Queue is clear. Add a client and hit Generate All to fill it.</p>
          ) : (
            <>
              {digest.readyToSubmit.length > 0 && (
                <div>
                  <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground mb-2">Ready to submit · {digest.readyToSubmit.length}</p>
                  <div className="space-y-1.5">
                    {digest.readyToSubmit.slice(0, 6).map((l) => (
                      <div key={l.id} className="flex items-center justify-between text-sm">
                        <span><span className="font-medium">{l.clientName}</span> <span className="text-muted-foreground">→ {l.directory}</span></span>
                        <Badge variant="outline" className="text-xs">draft ready</Badge>
                      </div>
                    ))}
                    {digest.readyToSubmit.length > 6 && <p className="text-xs text-muted-foreground">+{digest.readyToSubmit.length - 6} more</p>}
                  </div>
                </div>
              )}
              {digest.needsUpdate.length > 0 && (
                <div>
                  <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground mb-2 flex items-center gap-1"><AlertTriangle className="w-3 h-3 text-amber-500" /> Needs update · {digest.needsUpdate.length}</p>
                  <div className="space-y-1.5">
                    {digest.needsUpdate.slice(0, 4).map((l) => (
                      <div key={l.id} className="flex items-center justify-between text-sm">
                        <span><span className="font-medium">{l.clientName}</span> <span className="text-muted-foreground">→ {l.directory}</span></span>
                        <Badge variant="destructive" className="text-xs">needs update</Badge>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              {digest.missing.length > 0 && (
                <div>
                  <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground mb-2 flex items-center gap-1"><Sparkles className="w-3 h-3 text-primary" /> Missing listings · {digest.missing.length} client(s)</p>
                  <div className="space-y-1.5">
                    {digest.missing.slice(0, 4).map((c) => (
                      <div key={c.clientId} className="flex items-center justify-between text-sm gap-3">
                        <span className="font-medium truncate">{c.clientName}</span>
                        <span className="text-xs text-muted-foreground truncate">{c.missingDirectories.join(', ')}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>
    </FadeIn>
  );
}
