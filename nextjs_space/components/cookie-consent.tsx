'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';

const CONSENT_KEY = 'cookie_consent';

export default function CookieConsent() {
  const [show, setShow] = useState(false);

  useEffect(() => {
    try {
      if (!localStorage.getItem(CONSENT_KEY)) {
        const t = setTimeout(() => setShow(true), 800);
        return () => clearTimeout(t);
      }
    } catch {
      // localStorage unavailable, keep the banner hidden
    }
  }, []);

  function record(choice: 'accepted' | 'declined') {
    try {
      localStorage.setItem(CONSENT_KEY, choice);
    } catch {
      // ignore write errors
    }
    setShow(false);
  }

  return (
    <AnimatePresence>
      {show && (
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 12 }}
          transition={{ duration: 0.25, ease: 'easeOut' }}
          className="fixed bottom-4 right-4 z-[60] w-[calc(100vw-2rem)] max-w-[340px] rounded-2xl border border-line bg-white px-5 py-4 shadow-lift"
          role="dialog"
          aria-label="Cookie notice"
        >
          <div className="flex items-start gap-3">
            <p className="flex-1 text-[12.5px] leading-relaxed text-ink/80">
              We use cookies to keep the site working, remember your preferences, and understand how
              it is used. You can read more in our{' '}
              <Link href="/privacy" className="font-medium text-forest underline underline-offset-2 hover:text-primary">
                Privacy Policy
              </Link>
              .
            </p>
            <button
              type="button"
              aria-label="Dismiss cookie notice"
              onClick={() => record('declined')}
              className="-mr-1 -mt-1 rounded-full p-1 text-ink-muted transition hover:bg-mist hover:text-forest"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="mt-3 flex items-center justify-end gap-1">
            <button
              type="button"
              onClick={() => record('declined')}
              className="h-8 px-4 text-[13px] font-medium text-ink/70 transition hover:text-forest"
            >
              Decline
            </button>
            <button
              type="button"
              onClick={() => record('accepted')}
              className="h-8 rounded-full border border-forest/30 px-4 text-[13px] font-semibold text-forest transition hover:border-forest/60"
            >
              Accept
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
