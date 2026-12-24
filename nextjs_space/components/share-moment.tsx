'use client';

import { useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Check, Copy, Users, PartyPopper } from 'lucide-react';
import { SiteLinkShare } from '@/components/site-link-share';

export interface ShareMomentProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  headline: string;
  subline: string;
  /** The URL that will be shared (should already contain any ?ref= attribution). */
  shareUrl: string;
  messages: {
    facebook: string;
    linkedin: string;
    twitter: string;
  };
  /** ShareEvent.type value, e.g. 'pillar_share' */
  shareType: string;
  entityId?: string;
  entityTitle?: string;
  metadata?: Record<string, any>;
  /** Show the URL as readable text with Copy / Share / Open (replaces the plain Copy link button). */
  showLink?: boolean;
  /** Requested-but-not-connected custom domain, noted under the link. */
  linkPending?: string | null;
}

export function ShareMoment({
  open,
  onOpenChange,
  headline,
  subline,
  shareUrl,
  messages,
  shareType,
  entityId,
  entityTitle,
  metadata,
  showLink,
  linkPending,
}: ShareMomentProps) {
  const [copied, setCopied] = useState(false);

  const trackShare = async (platform: string) => {
    try {
      await fetch('/api/share-events', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: shareType,
          platform,
          entityId: entityId || null,
          entityTitle: entityTitle || null,
          metadata: metadata || null,
        }),
      });
    } catch (e) {
      // non-blocking
    }
  };

  const handleShare = (
    platform: 'facebook' | 'linkedin' | 'twitter' | 'communities' | 'clipboard'
  ) => {
    switch (platform) {
      case 'facebook':
        window.open(
          `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(
            shareUrl
          )}&quote=${encodeURIComponent(messages.facebook)}`,
          '_blank',
          'width=600,height=400'
        );
        trackShare('facebook');
        break;
      case 'linkedin':
        window.open(
          `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(
            shareUrl
          )}`,
          '_blank',
          'width=600,height=400'
        );
        trackShare('linkedin');
        break;
      case 'twitter':
        window.open(
          `https://twitter.com/intent/tweet?text=${encodeURIComponent(
            messages.twitter
          )}&url=${encodeURIComponent(shareUrl)}`,
          '_blank',
          'width=600,height=400'
        );
        trackShare('twitter');
        break;
      case 'communities':
        // Copy the message + link so it is ready to paste into a group post,
        // then open the PMHNP group search — the same peer communities the
        // Community Groups tool targets.
        try {
          navigator.clipboard.writeText(`${messages.facebook}\n\n${shareUrl}`);
        } catch (e) {
          // ignore clipboard failures
        }
        window.open(
          'https://www.facebook.com/search/groups/?q=PMHNP',
          '_blank'
        );
        trackShare('communities');
        break;
      case 'clipboard':
        try {
          navigator.clipboard.writeText(shareUrl);
          setCopied(true);
          setTimeout(() => setCopied(false), 2000);
        } catch (e) {
          // ignore
        }
        trackShare('clipboard');
        break;
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100">
            <PartyPopper className="h-6 w-6 text-emerald-600" />
          </div>
          <DialogTitle className="text-center text-xl">{headline}</DialogTitle>
          <DialogDescription className="text-center">{subline}</DialogDescription>
        </DialogHeader>

        {showLink && <SiteLinkShare url={shareUrl} pending={linkPending} shareType={shareType} />}

        <div className="mt-2 space-y-2">
          <button
            onClick={() => handleShare('communities')}
            className="flex w-full items-center gap-3 rounded-lg border-2 border-[#23864f] bg-[#23864f] px-4 py-3 text-left text-white transition hover:bg-[#1c6d41]"
          >
            <Users className="h-5 w-5 shrink-0" />
            <span>
              <span className="block text-sm font-semibold">
                Post in your PMHNP communities
              </span>
              <span className="block text-xs text-white/80">
                Copies your message + link, then opens PMHNP Facebook groups
              </span>
            </span>
          </button>

          <div className="grid grid-cols-3 gap-2">
            <button
              onClick={() => handleShare('facebook')}
              className="flex flex-col items-center gap-1 rounded-lg border border-gray-200 px-2 py-3 text-xs font-medium text-gray-700 transition hover:border-[#1877F2] hover:text-[#1877F2]"
            >
              <svg className="h-5 w-5" fill="#1877F2" viewBox="0 0 24 24">
                <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
              </svg>
              Facebook
            </button>
            <button
              onClick={() => handleShare('linkedin')}
              className="flex flex-col items-center gap-1 rounded-lg border border-gray-200 px-2 py-3 text-xs font-medium text-gray-700 transition hover:border-[#0A66C2] hover:text-[#0A66C2]"
            >
              <svg className="h-5 w-5" fill="#0A66C2" viewBox="0 0 24 24">
                <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 01-2.063-2.065 2.064 2.064 0 112.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.225 0z" />
              </svg>
              LinkedIn
            </button>
            <button
              onClick={() => handleShare('twitter')}
              className="flex flex-col items-center gap-1 rounded-lg border border-gray-200 px-2 py-3 text-xs font-medium text-gray-700 transition hover:border-gray-900 hover:text-gray-900"
            >
              <svg className="h-5 w-5" fill="currentColor" viewBox="0 0 24 24">
                <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
              </svg>
              X
            </button>
          </div>

          {!showLink && <button
            onClick={() => handleShare('clipboard')}
            className="flex w-full items-center justify-center gap-2 rounded-lg border border-gray-200 px-4 py-2.5 text-sm font-medium text-gray-700 transition hover:bg-gray-50"
          >
            {copied ? (
              <>
                <Check className="h-4 w-4 text-emerald-600" /> Link copied
              </>
            ) : (
              <>
                <Copy className="h-4 w-4" /> Copy link
              </>
            )}
          </button>}
        </div>

        <p className="mt-1 text-center text-xs text-gray-400">
          Every colleague who joins through your link grows the PMHNP community.
        </p>
      </DialogContent>
    </Dialog>
  );
}

export default ShareMoment;
