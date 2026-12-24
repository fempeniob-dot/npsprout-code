'use client';

import { signOut } from 'next-auth/react';
import { LogOut } from 'lucide-react';
import { Button } from '@/components/ui/button';

export function FulfillmentSignOut() {
  return (
    <Button type="button" variant="outline" size="sm" className="gap-1.5 border-[#181e25]/15" onClick={() => signOut({ callbackUrl: '/' })}>
      <LogOut className="h-3.5 w-3.5" /> Sign out
    </Button>
  );
}
