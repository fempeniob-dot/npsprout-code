'use client';

import { useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';

/** Keep dismissal and URL entry in sync across every landing variant. */
export function useLandingAuth() {
  const searchParams = useSearchParams();
  const [showAuth, setShowAuth] = useState(false);
  const [authTab, setAuthTab] = useState<'signup' | 'login'>('signup');
  const requestedOpen = searchParams?.get('getstarted') === '1';
  const requestedTab = searchParams?.get('tab');

  useEffect(() => {
    if (requestedOpen) {
      setAuthTab(requestedTab === 'login' ? 'login' : 'signup');
      setShowAuth(true);
    } else {
      setShowAuth(false);
    }
  }, [requestedOpen, requestedTab]);

  const closeAuth = () => {
    setShowAuth(false);
    const url = new URL(window.location.href);
    url.searchParams.delete('getstarted');
    url.searchParams.delete('tab');
    // Native history integrates with the router without a server navigation.
    // Retain the variant, intent, selected plan, return destination and hash.
    window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`);
  };

  return { showAuth, setShowAuth, authTab, setAuthTab, closeAuth };
}
