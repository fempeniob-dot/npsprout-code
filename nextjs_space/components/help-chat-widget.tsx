'use client';

import { useState, useEffect } from 'react';
import { MessageCircle, X } from 'lucide-react';
import { cn } from '@/lib/utils';

const CHATBOT_EMBED_URL = 'https://apps.abacus.ai/chatllm/?appId=817dee314&hideTopBar=2';

/**
 * Floating in-app help chat widget. A bottom-right launcher button opens a
 * panel that embeds the NP Sprout Help RAG chatbot, which knows what the
 * app does and how to navigate it. Rendered globally inside DashboardShell so a
 * confused user can open it from anywhere in the app.
 */
export function HelpChatWidget() {
  const [open, setOpen] = useState(false);

  // Lock body scroll on mobile while the panel is open.
  useEffect(() => {
    if (open && typeof window !== 'undefined' && window.innerWidth < 640) {
      const prev = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      return () => {
        document.body.style.overflow = prev;
      };
    }
  }, [open]);

  return (
    <>
      {/* Chat panel */}
      {open && (
        <div
          data-floating-widget
          className={cn(
            'fixed z-[60] flex flex-col overflow-hidden bg-background shadow-2xl border border-border',
            // Mobile: full screen. Desktop: anchored bottom-right card.
            'inset-0 rounded-none',
            'sm:inset-auto sm:bottom-24 sm:right-6 sm:w-[400px] sm:h-[calc(100vh-8rem)] sm:max-h-[800px] sm:rounded-2xl'
          )}
          role="dialog"
          aria-label="Help assistant"
        >
          <div className="flex items-center justify-between px-4 py-3 bg-[#23864f] text-white shrink-0">
            <div className="flex items-center gap-2">
              <MessageCircle className="w-5 h-5" />
              <div className="leading-tight">
                <p className="text-sm font-semibold">Help Assistant</p>
                <p className="text-[11px] text-white/80">Ask me how to use the app</p>
              </div>
            </div>
            <button
              onClick={() => setOpen(false)}
              aria-label="Close help assistant"
              className="rounded-full p-1.5 hover:bg-white/20 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
          <iframe
            src={CHATBOT_EMBED_URL}
            title="NP Sprout Help Assistant"
            className="flex-1 w-full border-0"
            allow="clipboard-write"
          />
        </div>
      )}

      {/* Launcher button */}
      <button
        data-floating-widget
        onClick={() => setOpen((v) => !v)}
        aria-label={open ? 'Close help assistant' : 'Open help assistant'}
        className={cn(
          'fixed bottom-6 right-6 z-[61] flex items-center justify-center rounded-full shadow-lg transition-all',
          'h-14 w-14 bg-[#23864f] text-white hover:bg-[#1c6d41] hover:scale-105 active:scale-95',
          'focus:outline-none focus:ring-4 focus:ring-[#23864f]/30'
        )}
      >
        {open ? <X className="w-6 h-6" /> : <MessageCircle className="w-6 h-6" />}
      </button>
    </>
  );
}
