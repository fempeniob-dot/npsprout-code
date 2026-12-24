'use client';

import React from 'react';
import type { VideoBlock } from '@/lib/video-embed';

interface Props {
  block: VideoBlock;
  className?: string;
}

/**
 * Presentational, responsive 16:9 video embed. Only ever renders an iframe that
 * points at an allowlisted host (the embed URL is built/sanitized upstream).
 * Editor chrome (edit/remove controls) is layered on by the canvas, not here.
 */
export function WebsiteVideoEmbed({ block, className }: Props) {
  return (
    <div className={className}>
      <div className="relative w-full overflow-hidden rounded-xl bg-black/5 shadow-sm aspect-video">
        <iframe
          className="absolute inset-0 h-full w-full"
          src={block.embedUrl}
          title={block.title || 'Embedded video'}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen"
          allowFullScreen
          loading="lazy"
          referrerPolicy="strict-origin-when-cross-origin"
        />
      </div>
      {block.title ? (
        <p className="mt-2 text-center text-sm text-muted-foreground">{block.title}</p>
      ) : null}
    </div>
  );
}

export default WebsiteVideoEmbed;
